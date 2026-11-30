// Fictional UI data only. No HTTP, storage, real payment or provider acceptance.
import { modules, type AdminAdapter, type Snapshot, type Row, type Action, type Module } from "./model";
const row = (id: string, title: string, detail: string, status: string, allowedActions: Action[] = []): Row => ({ id, title, detail, status, allowedActions, version: 1 });
const data: Partial<Record<Module, readonly Row[]>> = {
  overview: [row("fixture-overview", "Centre overview", "Operational metrics await approved reporting definitions.", "Policy pending")],
  students: [row("fixture-student", "DemoBuilder", "Fictional student · Level 2 · history and progress projection pending", "Illustrative")],
  bookings: [row("fixture-booking", "DemoBuilder · Robotics", "30 Nov · 14:00 MYT · fictional reservation", "Booked", ["checkIn","cancelBooking"]), row("fixture-walkin", "Example walk-in", "Eligibility and capacity require server verification.", "Pending", ["walkIn"])],
  sessions: [row("fixture-session", "Sample learning grant", "Server timer and device binding integration pending.", "Illustrative", ["extend","shorten","terminate"])],
  memberships: [row("fixture-period", "DemoBuilder · monthly membership", "RM360 illustrative price; existing paid-period price immutable.", "Illustrative", ["complimentary"])],
  payments: [row("fixture-payment", "Sample payment & receipt", "No provider evidence; no actual receipt or refund.", "Unverified fixture", ["refund"])],
  violations: [row("fixture-strike", "Sample attendance strike", "Paid-period strike history; no real suspension.", "Illustrative", ["excuse"])],
  assessments: [row("fixture-attempt", "Level 2 · sample Final Build", "Physical inspection required; no automatic approval.", "Awaiting inspection", ["pass","fail"])],
  content: [row("fixture-content", "Levels 1–6 · materials / quizzes / variants", "Existing curriculum preserved; versioned content API pending.", "Not published", ["publishContent"])],
  announcements: [row("fixture-announcement", "Draft announcement", "Student/group delivery requires approved recipient scope.", "Not sent", ["announce"])],
  reports: [row("fixture-report", "Excel and PDF exports", "Definitions, reconciliation and privacy scope pending.", "Not available")],
  settings: [row("fixture-settings", "Centre settings", "Schedule, capacity, pricing, promotions and booking permissions; server versions pending.", "Not published", ["publishSettings"])],
};
export function fixtureSnapshot(): Snapshot {
  return { mode: "fixture", version: 1, serverTime: "2026-11-30T06:00:00Z", actorLabel: "Fictional operator (not authenticated)", readable: modules.map(([key]) => key), rows: structuredClone(data) };
}
export const fixtureAdapter: AdminAdapter = {
  async read() { return { ok: true, value: fixtureSnapshot() }; },
  async execute() { return { ok: false, code: "POLICY_PENDING" }; },
  async exportReport() { return { ok: false, code: "POLICY_PENDING" }; },
};
