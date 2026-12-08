
import { randomUUID } from "node:crypto";

const BASE_URL = "http://localhost:4000/api";
const TOTAL_USERS = 6;
const PASSWORD = "TestPassword@123";

// Unique emails on every run
const runId = randomUUID().slice(0, 8);

async function apiRequest(path, options = {}) {
  const response = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...options.headers
    }
  });

  const body = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(
      `${response.status}: ${JSON.stringify(body)}`
    );
  }

  return body;
}

// Register a new user and obtain their JWT
async function createUser(number) {
  const email = `test-${runId}-${number}@example.com`;

  await apiRequest("/auth/register", {
    method: "POST",
    body: JSON.stringify({
      name: `Test User ${number}`,
      email,
      password: PASSWORD
    })
  });

  const login = await apiRequest("/auth/login", {
    method: "POST",
    body: JSON.stringify({
      email,
      password: PASSWORD
    })
  });

  const token =
    login.data?.accessToken ??
    login.data?.token ??
    login.accessToken ??
    login.token;

  if (!token) {
    throw new Error(
      `Login succeeded, but JWT was not found for ${email}`
    );
  }

  console.log(`User ${number} registered and logged in`);

  return token;
}

// Create a new activity with capacity 1
async function createActivity(hostToken) {
  const result = await apiRequest("/activities", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${hostToken}`
    },
    body: JSON.stringify({
      title: `Concurrency Test ${runId}`,
      capacity: 1
    })
  });

  return result.data.activity.id;
}

// Make one Join request
async function joinActivity(token, activityId, number) {
  try {
    const response = await fetch(
      `${BASE_URL}/activities/${activityId}/join`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`
        }
      }
    );

    const body = await response.json().catch(() => null);

    return {
      user: number,
      status: response.status,
      code: body?.error?.code ?? "JOINED"
    };
  } catch (error) {
    return {
      user: number,
      status: "NETWORK_ERROR",
      code: error.message
    };
  }
}

async function main() {
  console.log("Creating host account...");

  const hostToken = await createUser("host");

  console.log("\nCreating six participants...");

  const tokens = await Promise.all(
    Array.from(
      { length: TOTAL_USERS },
      (_, i) => createUser(i + 1)
    )
  );

  console.log("\nCreating activity with capacity 1...");

  const activityId = await createActivity(hostToken);

  console.log("Activity ID:", activityId);

  console.log("\nSending six concurrent requests...\n");

  // All six requests start without awaiting each other
  const results = await Promise.all(
    tokens.map((token, index) =>
      joinActivity(token, activityId, index + 1)
    )
  );

  console.table(results);

  const successful = results.filter(
    (r) => r.status === 201
  ).length;

  const full = results.filter(
    (r) =>
      r.status === 409 &&
      r.code === "ACTIVITY_FULL"
  ).length;

  console.log(`Successful joins: ${successful}`);
  console.log(`Activity full responses: ${full}`);

  if (successful === 1 && full === 5) {
    console.log("\nPASS: No overbooking detected!");
  } else {
    console.log("\nFAIL: Check the results and backend logs.");
    process.exitCode = 1;
  }

  console.log("\nActivity ID for database verification:");
  console.log(activityId);
}

main().catch((error) => {
  console.error("Test setup failed:", error.message);
  process.exitCode = 1;
});
