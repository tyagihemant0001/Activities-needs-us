
import { randomUUID } from "node:crypto";

const BASE_URL = "http://localhost:4000/api";

// Use JWTs from three different users
const HOST_TOKEN = process.env.HOST_TOKEN;
const USER_A_TOKEN = process.env.USER_A_TOKEN;
const USER_B_TOKEN = process.env.USER_B_TOKEN;

const ROUNDS = 10;

if (!HOST_TOKEN || !USER_A_TOKEN || !USER_B_TOKEN) {
  throw new Error(
    "Set HOST_TOKEN, USER_A_TOKEN and USER_B_TOKEN first."
  );
}

// Reusable HTTP request helper
async function request(path, method, token, body) {
  const response = await fetch(`${BASE_URL}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(body ? { "Content-Type": "application/json" } : {})
    },
    ...(body ? { body: JSON.stringify(body) } : {})
  });

  const raw = await response.text();

  let data = null;

  if (raw) {
    try {
      data = JSON.parse(raw);
    } catch {
      data = { raw };
    }
  }

  return {
    status: response.status,
    body: data
  };
}

// Create a new activity for every test round
async function createActivity() {
  const result = await request(
    "/activities",
    "POST",
    HOST_TOKEN,
    {
      title: `Join Delete Race ${randomUUID().slice(0, 8)}`,
      capacity: 2
    }
  );

  const activityId =
    result.body?.data?.activity?.id ??
    result.body?.data?.id;

  if (result.status !== 201 || !activityId) {
    throw new Error(
      `Create failed: ${JSON.stringify(result)}`
    );
  }

  return activityId;
}

// JOIN API
async function joinActivity(token, activityId, user) {
  const result = await request(
    `/activities/${activityId}/join`,
    "POST",
    token
  );

  return {
    action: "JOIN",
    user,
    status: result.status,
    code: result.body?.error?.code ?? "SUCCESS"
  };
}

// DELETE API
async function deleteActivity(token, activityId) {
  const result = await request(
    `/activities/${activityId}`,
    "DELETE",
    token
  );

  return {
    action: "DELETE",
    user: "HOST",
    status: result.status,
    code: result.body?.error?.code ?? "SUCCESS"
  };
}

let busyCount = 0;
let deletedCount = 0;
let unexpectedCount = 0;

for (let round = 1; round <= ROUNDS; round++) {
  console.log(`\n========== TEST ${round} ==========`);

  const activityId = await createActivity();

  console.log("Activity:", activityId);

  // Launch 3 requests concurrently
  const results = await Promise.all([
    joinActivity(USER_A_TOKEN, activityId, "User A"),
    joinActivity(USER_B_TOKEN, activityId, "User B"),
    deleteActivity(HOST_TOKEN, activityId)
  ]);

  console.table(results);

  const joins = results.filter(r => r.action === "JOIN");
  const deletion = results.find(r => r.action === "DELETE");

  const validJoins = joins.every(
    r =>
      r.status === 201 ||
      (r.status === 404 && r.code === "ACTIVITY_NOT_FOUND")
  );

  const validDelete =
    deletion.status === 204 ||
    (deletion.status === 409 && deletion.code === "ACTIVITY_BUSY");

  // Check resulting activity state
  const check = await request(
    `/activities/${activityId}`,
    "GET",
    HOST_TOKEN
  );

  const stateValid =
    deletion.status === 204
      ? check.status === 404
      : check.status === 200;

  const passed = validJoins && validDelete && stateValid;

  if (deletion.status === 409) busyCount++;
  if (deletion.status === 204) deletedCount++;
  if (!passed) unexpectedCount++;

  console.log("Final GET status:", check.status);
  console.log(passed ? "PASS" : "CHECK RESULT");

  // Clean up if the first deletion was rejected
  if (deletion.status === 409) {
    const cleanup = await deleteActivity(HOST_TOKEN, activityId);
    console.log("Cleanup DELETE status:", cleanup.status);

    if (cleanup.status !== 204) {
      unexpectedCount++;
      console.log("Cleanup failed. Activity:", activityId);
    }
  }
}

console.log("\n========== SUMMARY ==========");
console.log("Total rounds:", ROUNDS);
console.log("DELETE succeeded:", deletedCount);
console.log("DELETE returned ACTIVITY_BUSY:", busyCount);
console.log("Unexpected outcomes:", unexpectedCount);
