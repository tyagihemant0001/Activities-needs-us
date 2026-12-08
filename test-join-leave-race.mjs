
import { randomUUID } from "node:crypto";

const BASE_URL = "http://localhost:4000/api";
const PASSWORD = "TestPassword@123";
const RUN_ID = randomUUID().slice(0, 8);

async function request(path, method = "GET", token, data) {
  const response = await fetch(`${BASE_URL}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    },
    ...(data ? { body: JSON.stringify(data) } : {})
  });

  const body = await response.json().catch(() => null);

  return {
    status: response.status,
    body
  };
}

async function createUser(number) {
  const email = `race-${RUN_ID}-${number}@example.com`;

  const registration = await request(
    "/auth/register",
    "POST",
    undefined,
    {
      name: `Test User ${number}`,
      email,
      password: PASSWORD
    }
  );

  if (registration.status !== 201) {
    throw new Error(
      `Registration failed: ${JSON.stringify(registration)}`
    );
  }

  const login = await request(
    "/auth/login",
    "POST",
    undefined,
    { email, password: PASSWORD }
  );

  const token =
    login.body?.data?.accessToken ??
    login.body?.data?.token ??
    login.body?.accessToken ??
    login.body?.token;

  if (!token) {
    throw new Error(`Login failed for User ${number}`);
  }

  return token;
}

async function joinActivity(token, activityId, user) {
  const result = await request(
    `/activities/${activityId}/join`,
    "POST",
    token
  );

  return {
    user,
    action: "JOIN",
    status: result.status,
    code: result.body?.error?.code ?? "SUCCESS"
  };
}

async function leaveActivity(token, activityId) {
  const result = await request(
    `/activities/${activityId}/leave`,
    "DELETE",
    token
  );

  return {
    action: "LEAVE",
    status: result.status,
    code: result.body?.error?.code ?? "SUCCESS"
  };
}

async function main() {
  console.log("Creating 8 test accounts...");

  // One host, one existing participant, six new users
  const tokens = await Promise.all(
    Array.from({ length: 8 }, (_, i) => createUser(i))
  );

  const [hostToken, existingToken, ...joinTokens] = tokens;

  const created = await request(
    "/activities",
    "POST",
    hostToken,
    {
      title: `Join Leave Race ${RUN_ID}`,
      capacity: 1
    }
  );

  if (created.status !== 201) {
    throw new Error(
      `Activity creation failed: ${JSON.stringify(created)}`
    );
  }

  const activityId = created.body.data.activity.id;

  console.log("Activity ID:", activityId);

  // Fill the only spot
  const firstJoin = await joinActivity(
    existingToken,
    activityId,
    "Existing participant"
  );

  if (firstJoin.status !== 201) {
    throw new Error("Could not fill initial spot");
  }

  console.log("Initial capacity: 1/1");
  console.log("Launching 1 LEAVE and 6 JOIN requests...\n");

  // Launch all seven requests concurrently
  const results = await Promise.all([
    leaveActivity(existingToken, activityId),
    ...joinTokens.map((token, index) =>
      joinActivity(token, activityId, index + 1)
    )
  ]);

  console.table(results);

  const joins = results.filter(
    (r) => r.action === "JOIN" && r.status === 201
  );

  const full = results.filter(
    (r) =>
      r.action === "JOIN" &&
      r.status === 409 &&
      r.code === "ACTIVITY_FULL"
  );

  const leave = results.find((r) => r.action === "LEAVE");

  const valid =
    leave?.status === 204 &&
    joins.length <= 1 &&
    joins.length + full.length === 6;

  console.log("Successful joins:", joins.length);
  console.log("Full responses:", full.length);
  console.log("Leave status:", leave?.status);

  if (valid) {
    console.log("\nPASS: Responses are consistent with capacity 1.");
  } else {
    console.log("\nCHECK: Unexpected result. Review backend logs.");
    process.exitCode = 1;
  }

  console.log("\nVerify final count in Neon for activity:");
  console.log(activityId);
}

main().catch((error) => {
  console.error("Test failed:", error.message);
  process.exitCode = 1;
});
