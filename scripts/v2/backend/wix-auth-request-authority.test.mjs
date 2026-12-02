import { test } from "node:test";
import assert from "node:assert/strict";
import { createWixAuthRequestAuthority } from "./wix-auth-request-authority.mjs";

test("request-scoped authentication authority binds login, credentials and session cleanup", async () => {
  const old = "a".repeat(43),
    other = "b".repeat(43);
  const crypto = {
    sessionDigest: (t) => "digest-" + t,
    verifyPin: async (id, pin, hash) => id === "student" && pin === "123456" && hash === "valid",
  };
  const a = createWixAuthRequestAuthority({
    requestId: "req-1",
    key: Buffer.alloc(32, 4),
    crypto,
    path: "/api/v2/auth/sign-in",
    body: { nickname: " Learner ", pin: "123456" },
    sessionToken: old,
  });
  const state = {
    students: [
      { id: "student", credentialVersion: "v1", normalizedNickname: "learner", pinHash: "valid" },
    ],
    sessions: [
      {
        digest: "digest-" + old,
        studentId: "student",
        credentialVersion: "v1",
        expiresAt: 200,
        revoked: false,
      },
    ],
  };
  const admission = async (c) =>
    a.authorizeAdmission({
      identity: c.identity,
      operation: c.operation,
      snapshot: { version: "one", state },
      now: 100,
    });
  const rate = await a.resolveAccountMutation({
    operation: "sign-in-rate",
    args: ["learner", "123456"],
  });
  assert.equal(await admission(rate), true);
  assert.equal(
    await a.resolveAccountMutation({ operation: "sign-in-rate", args: ["learner", "999999"] }),
    null,
  );
  const login = await a.resolveAccountMutation({
    operation: "sign-in-session",
    args: ["student", "v1", "learner", "123456"],
  });
  assert.equal(await admission(login), true);
  state.students[0].credentialVersion = "v2";
  assert.equal(await admission(login), false);
  state.students[0].credentialVersion = "v1";
  const logout = await a.resolveAccountMutation({ operation: "sign-out", args: [old] });
  assert.equal(await admission(logout), true);
  assert.equal(await a.resolveAccountMutation({ operation: "sign-out", args: [other] }), null);
  state.sessions[0].revoked = true;
  assert.equal(await admission(logout), false);
  assert.equal(
    await a.authorizeAdmission({
      identity: logout.identity,
      operation: "sign-in-session",
      snapshot: { state },
      now: 100,
    }),
    false,
  );
});
