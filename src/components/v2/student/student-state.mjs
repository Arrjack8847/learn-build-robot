// The explicit isolated-fixture scope changes only QA UI eligibility, never server authorization.
export function studentSourceMatches(source,mode="verified"){return mode==="verified"?source==="verified":mode==="isolated-fixture"?source==="fixture":false;}
export function learningAction(view, expectedStudentId, mode="verified") {
  if (!view || !expectedStudentId || view.studentId !== expectedStudentId) return "unavailable";
  if (view.membership !== "active") return "membership";
  if (view.grant === "policy-pending") return "pending";
  if (view.grant === "none" || view.grant === "expired") return "book";
  if (view.grant === "other-device") return "device";
  if (!studentSourceMatches(view.source,mode)) return "fixture";
  if (view.grant === "authorized") return "start";
  if (view.grant === "active") return "continue";
  return "unavailable";
}

export function bookingAction(view, expectedStudentId, offer, mode="verified") {
  if (!view || !expectedStudentId || view.studentId !== expectedStudentId || view.membership !== "active" || view.bookingPolicy !== "ready") return false;
  if (offer && (offer.studentId !== expectedStudentId || offer.status !== "offered" || !Number.isFinite(view.serverNow) || !Number.isFinite(offer.expiresAt) || offer.expiresAt <= view.serverNow)) return false;
  return studentSourceMatches(view.source,mode);
}

export function registrationStep(attempt, expectedAttemptId) {
  if (!attempt || !expectedAttemptId || attempt.id !== expectedAttemptId) return "unavailable";
  if (attempt.state === "expired" || attempt.state === "review") return attempt.state;
  if (attempt.consent !== "verified") return "consent";
  if (attempt.payment !== "verified") return attempt.payment === "pending" ? "payment-pending" : "payment";
  if (attempt.source !== "verified") return "fixture";
  return attempt.state === "complete" ? "complete" : "student-details";
}

export function credentials(nickname,pin) {
  if (typeof nickname !== "string" || !nickname.trim() || typeof pin !== "string" || !/^[0-9]{6}$/.test(pin)) return null;
  return {nickname:nickname.trim(),pin};
}
