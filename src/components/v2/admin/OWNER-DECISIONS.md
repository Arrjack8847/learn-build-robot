# Consolidated admin owner decision register

Status: six principles explicitly approved by owner on 2026-11-30. Reporting retention remains pending. This is a record of owner decisions, not a production release or blanket approval of implementation details.

## Approved principles (owner wording)
- Financial reporting: Show verified collected payments, completed refunds and net cash collections separately. Exclude failed, pending and uncertain transactions.
- Operational reporting: Show active memberships, distinct students, attended bookings and no-shows separately.
- Privacy and permissions: Aggregate-only exports by default. Require explicitly authorized administrative permissions for individual records and sensitive information.
- Memberships and refunds: Require explicit administrative approval and audited reasons. Preserve existing paid-period prices. Detailed eligibility and renewal rules remain to be defined.
- Strikes and suspensions: Require audited administrative approval for strike reversals and exceptions. Suspension consequences remain subject to approved policy.
- Content, announcements and settings: Use draft, review and publish workflows with version history and rollback. Apply price changes prospectively.

Unapproved principles: none. Retention preference: pending. Additional instructions: none. Preserve security requirements and keep unspecified detailed policies blocked. RM0.

## Existing foundation (unchanged)
RM360 per individual monthly membership; immutable paid-period price; integer sen MYR; authenticated provider evidence before activation; admin-approved refunds; auditable actors, opaque versions and server-derived permissions. No production access, real provider activity or actual export permission is granted by this record.

## Implementation boundaries
- Financial reporting: net cash collections = verified collections minus completed refunds; do not label this accounting revenue. Require trustworthy settlement/refund evidence and reconciled integer-sen totals. Exact settlement recognition timestamp, reporting window/cutoff and refund-period attribution rules still require confirmed canonical definitions.
- Operational reporting: approved separate metrics only; precise active-membership cutoff, distinct-student population/window, attendance/no-show counting and reconciliation definitions remain to be confirmed. No unapproved percentages.
- Access/privacy: aggregate-only export is the default data scope, not authorization to export. Exact role/capability matrix, contact fields, report scope and individual-record exceptions require explicit authorization. No credentials, provider secrets or unapproved PII in reports.
- Membership/payment: early/late renewal, month-end boundaries, complimentary eligibility/duration, refund eligibility/amount and approval flow, abandoned/failed payment handling and receipt correction remain pending. No retroactive price change.
- Strikes: reversal/exception requires authorized actor and reason; suspension consequences, future reservations and centre cancellations remain pending.
- Publishing: draft/review/publish, version history and rollback approved in principle; exact publishing roles, approval separation, recipients/scheduling, effective dates and equipment/holiday/closure rules remain pending. Existing academic access controls stay intact.
- Retention/export: no retention duration, deletion/restoration policy or production export authorization approved. Do not implement automatic deletion or assume retention defaults. Renderer/artifact delivery requires server permission and exact scope/version binding.

Agent 3 owns same-authority canonical projections, policy-specific mutations and audit/receipt contracts. Agent 1 owns canonical dispatcher and route mounting. Agent 4 owns admin UI and report preparation. No competing service or database. Unspecified details remain POLICY_PENDING.

## Implemented preparation layer
`report-plan.mjs` validates explicit versioned definitions and scoped batches, permits count/enum/integer MYR sen only, reconciles each numeric column against supplied totals using exact BigInt, rejects duplicate records/columns, unexpected fields and formula-like labels, and emits a format-specific renderer plan with no row IDs. It does not prove scope, completeness, role, definition approval or provider acceptance; those are server responsibilities. The adapter export remains blocked and no renderer or route is mounted. Technical bounds: 32 columns, 100 enum values, 10,000 rows, labels restricted to safe ASCII; these are implementation limits, not approved business policy. Future renderer must treat every cell as literal typed data, verify server approval, avoid leaking scope metadata in output, and audit artifact generation. No new dependency or database.
