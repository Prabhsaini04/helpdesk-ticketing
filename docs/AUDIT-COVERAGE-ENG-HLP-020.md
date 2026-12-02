# Audit logging coverage — ENG-HLP-020

Traceability checklist cross-referencing REQ-020's required event
categories against the implemented routes/services and their audit call
sites. Not new logging logic — every task above already wires its own
`writeAuditLog`/`tx.auditLog.create` call; this is the verification pass.

| REQ-020 event category | Action(s) | Route / service | Call site |
|---|---|---|---|
| Authentication (success + denied) | `SIGN_IN_SUCCESS`, `SIGN_IN_DENIED` | `auth.ts` `signIn`/`jwt` callbacks | `auth.ts` |
| Profile provisioning/sync | `PROFILE_PROVISIONED`, `PROFILE_SYNCED` | JIT provisioning | `lib/auth/jit.ts` |
| Asset create/edit | `ASSET_CREATED`, `ASSET_UPDATED` | `POST/PATCH /api/assets` | `lib/services/assets.ts` |
| Asset status-change/assignment | `ASSET_ASSIGNED`, `ASSET_CHECKED_IN` | `POST /api/assets/:id/assign`, `/checkin` | `lib/services/assets.ts` |
| Asset CSV import | `ASSET_IMPORTED` | `POST /api/assets/import` | `lib/services/assetCsv.ts` |
| Ticket creation | `TICKET_CREATED` | `POST /api/tickets` | `lib/services/tickets.ts` |
| Ticket status-change | `TICKET_STATUS_CHANGED` | `PATCH /api/tickets/:id/status`, auto-reopen | `lib/services/tickets.ts`, `lib/services/comments.ts` |
| Ticket reassignment | `TICKET_REASSIGNED` | `PATCH /api/tickets/:id/reassign` | `lib/services/tickets.ts` |
| Comment events | `COMMENT_POSTED` | `POST /api/tickets/:id/comments` | `lib/services/comments.ts` |
| Notification delivery attempts/outcomes | `NotificationLog` rows (dedicated append-only table, not `AuditLog` — per the schema's own design, REQ-010's "records which channel(s) succeeded") | every attempted channel | `lib/notifications/notify.ts` |
| Routing rule changes (not REQ-020-listed, added for completeness) | `ROUTING_RULE_CREATED/UPDATED/DELETED` | `/api/admin/routing-rules` | `lib/services/routingRules.ts` |
| User role changes (privilege elevation) | `USER_ROLE_CHANGED` | `PATCH /api/admin/users/:id/role` | `lib/services/users.ts` |

## Gaps / not covered

None identified against REQ-020's literal event list. Not yet covered,
flagged for a future pass if the scope ever expands: attachment
upload/download events are not separately audit-logged (the `Attachment`
row itself, with `uploadedById`/`createdAt`, is the record; no explicit
`AuditLog` row is written per upload or per download). REQ-020 does not
list attachment access as a required event category, so this is a
deliberate scope boundary, not a gap against the stated requirement —
flag to the CTO/owner if attachment-access auditing is wanted later.

## Defense-in-depth verification

The `audit_log_immutability` migration's `BEFORE UPDATE/DELETE` triggers
on `AuditLog`/`NotificationLog` and `BEFORE DELETE` on `AssetCustodyLog`
were exercised (not just written) during testing — see `__tests__/jit.test.ts`'s
comment on the blocked `DELETE FROM "AuditLog"` attempt, encountered while
preparing test evidence, which confirmed the trigger actually fires.
