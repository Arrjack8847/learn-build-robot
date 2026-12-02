import { test } from "node:test";
import assert from "node:assert/strict";
import { createStudentAuthCrypto } from "../../student-auth/crypto.mjs";
import { prepareWixStudentAuthRequest } from "./auth-runtime.mjs";
import { createStudentClient } from "../../../src/components/v2/student/student-api.mjs";

test("request-scoped Wix admission composes with the real auth handler and storage", async () => {
  const env = {
    VERCEL_ENV: "preview",
    VERCEL_URL: "preview.example",
    STUDENT_AUTH_SECRET: "0123456789abcdef".repeat(4),
    V2_REQUEST_AUTH_SECRET: "fedcba9876543210".repeat(4),
  };
  const origin = "https://preview.example",
    clock = () => 1700000000000;
  const crypto = createStudentAuthCrypto(env),
    state = Object.fromEntries(
      "attempts students periods payments outbox rates sessions refunds audit bookings strikes commands waitlist offers attendance grants"
        .split(" ")
        .map((k) => [k, []]),
    );
  state.students.push({
    id: "student",
    normalizedNickname: "robot",
    credentialVersion: "version1",
    pinHash: await crypto.hashPin("student", "123456"),
  });
  let row = { schemaVersion: 1, stateVersion: "initial", stateJson: JSON.stringify(state) };
  const transport = {
    readStrong: async () => structuredClone(row),
    conditionalReplace: async ({ expected, next }) => {
      if (row.stateVersion !== expected) return { status: "conflict" };
      row = structuredClone(next);
      return { status: "committed", version: next.stateVersion };
    },
  };
  const missing = async () => null;
  const options = {
    env,
    origin,
    clock,
    storageOptions: {
      transport,
      collection: "fixture",
      recordId: "fictional",
      scope: "isolated-wix-preview",
    },
    limits: { global: 40, nickname: 4, windowMs: 60000, sessionMs: 120000 },
    resolveParentProof: missing,
    resolveParentProofSnapshot: () => null,
    resolveRecoverySnapshot: () => null,
    resolveDeviceSnapshot: () => null,
    observePayment: missing,
    resolvePeriod: missing,
    resolveAdmin: missing,
    initializeAcademic: () => null,
    requireCheckoutReceipt: true,
    requireVerifiedPaymentEvent: true,
  };
  const request = (op, id, body, cookie) =>
    new Request(origin + "/api/v2/auth/" + op, {
      method: "POST",
      headers: {
        origin,
        "sec-fetch-site": "same-origin",
        "x-stem-student-auth": "1",
        "content-type": "application/json",
        "idempotency-key": id,
        ...(cookie ? { cookie } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
  const call = async (req) =>
    (await prepareWixStudentAuthRequest({ ...options, request: req })).handle(req);
  const login = await call(request("sign-in", "login1", { nickname: "Robot", pin: "123456" }));
  assert.equal(login.status, 200);
  const cookie = login.headers.get("set-cookie").split(";")[0];
  assert.equal((await login.json()).source, "verified");
  assert.match(login.headers.get("set-cookie"), /Secure; HttpOnly; SameSite=Strict/);
  const replay = await call(request("sign-in", "login1", { nickname: "Robot", pin: "123456" }));
  assert.equal(replay.status, 200);
  assert.equal(replay.headers.get("set-cookie").split(";")[0], cookie);
  const reused = await call(request("sign-in", "login1", { nickname: "Robot", pin: "999999" }));
  assert.notEqual(reused.status, 200);
  assert.equal(JSON.parse(row.stateJson).rates.find((entry) => entry.count > 0).count, 1);
  assert.equal((await call(request("sign-out", "logout1", null, cookie))).status, 200);
  const after = await call(request("sign-in", "login1", { nickname: "Robot", pin: "123456" }));
  assert.notEqual(after.status, 200);
  assert.equal(JSON.parse(row.stateJson).sessions.length, 1);
  let browserCookie = "",
    ids = 0;
  const client = createStudentClient(
    async (path, init) => {
      const headers = new Headers(init.headers);
      headers.set("origin", origin);
      headers.set("sec-fetch-site", "same-origin");
      if (browserCookie) headers.set("cookie", browserCookie);
      const result = await call(new Request(origin + path, { ...init, headers }));
      if (result.headers.has("set-cookie"))
        browserCookie = result.headers.get("set-cookie").split(";")[0];
      return result;
    },
    () => `browser-${++ids}`,
  );
  assert.equal((await client.signIn("Robot", "123456")).value.status, "signed-in");
  assert.equal((await client.signOut()).value.status, "signed-out");
  await assert.rejects(
    prepareWixStudentAuthRequest({
      ...options,
      env: { ...env, VERCEL_ENV: "production" },
      request: request("sign-in", "x", { nickname: "Robot", pin: "123456" }),
    }),
    /PREVIEW_SCOPE_REQUIRED/,
  );
  await assert.rejects(
    prepareWixStudentAuthRequest({
      ...options,
      env: { ...env, V2_REQUEST_AUTH_SECRET: "" },
      request: request("sign-in", "x", { nickname: "Robot", pin: "123456" }),
    }),
    /REQUEST_AUTH_SECRET_REQUIRED/,
  );
});
