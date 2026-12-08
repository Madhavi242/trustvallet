# TrustVault – Threat model

TrustVault stores confidential files. The attacker we care most about is an
**ordinary logged-in user** trying to reach documents they were never given,
keep access after it is revoked, or hide what they did. Every defence below is
enforced **on the server or in the database**. The UI hides buttons for
convenience only; no rule depends on it.

The tests in `tests/` run against a real running server over HTTP, the same way
a tester with a browser or `curl` would.

## How access is decided

Every route that touches a document calls one function,
`authorize(user, documentId, action)` in `lib/authorize.ts`, which reads the
`documents` and `shares` tables on **every request**:

| Action | Allowed for |
| --- | --- |
| view | owner, admin, or a share of `view` or `download` |
| download | owner, admin, or a share of `download` |
| share, revoke, delete, read audit | owner or admin only |

Anything else gets **404 Not found**, the same answer as a document that does
not exist, and a `denied` row in the audit log.

## Threats

| # | Threat | How TrustVault stops it | Tests |
| --- | --- | --- | --- |
| 1 | **Changing the id in the URL** (IDOR): `/documents/<someone else's id>` | `authorize()` checks owner/share for that exact user and document on every request. Ids are random UUIDs, but security does not depend on that. | T1 |
| 2 | **Calling the API directly** (curl, Postman), skipping the UI | The same check runs inside every API route; pages and API share `authorize()`. | T1, T4 |
| 3 | **Learning which ids exist** | "Not yours" and "does not exist" both return 404 with the same body. Malformed ids are rejected before any query. | T1, T4 |
| 4 | **No session, expired session or forged cookie** | The cookie holds a random 32-byte token; the database stores only its SHA-256 hash and an expiry. Unknown or expired tokens are 401. | T3 |
| 5 | **Keeping access after revoke** via an old link, an open page, or a refresh | Revoke deletes the `shares` row. Nothing is cached: no signed URLs, no permission cache, file responses are `Cache-Control: private, no-store`. The next request re-reads `shares` and is refused. | T5, T6 |
| 6 | **Access to a deleted document** | Delete removes every share, wipes the bytes and marks the row deleted; `authorize()` ignores deleted documents. | T6 |
| 7 | **A view-only user downloading** | `/download` requires `level = 'download'`. `/view` only serves types a browser can show safely. | T7, T8 |
| 8 | **A shared user re-sharing, revoking or deleting** | Share, revoke, delete and audit are owner/admin-only inside `authorize()`; the owner comes from the database, never from the request body. | T9, T10 |
| 9 | **A stranger naming someone else's document id** in a share/revoke/delete request | `authorize()` runs before the request body is even read. | T11 |
| 10 | **Editing or deleting audit entries** | Database triggers raise an error on every `UPDATE`, `DELETE` and `TRUNCATE` of `audit_log`, even for the app's own database user. There is no API to change entries (`PUT`/`DELETE` → 405). | T13 |
| 11 | **Quietly removing or rewriting an entry** with direct database access (e.g. dropping the trigger first) | Each row stores `hash = SHA-256(previous hash + its own fields)`, computed by the database. `/api/audit/verify` recomputes the chain and reports the first broken entry. | T14 |
| 12 | **Gaps in the trail** (an action that happened but was not logged) | Each change and its audit row are written in the same database transaction: both are saved or neither is. Refused attempts are logged too. | T12, T15 |
| 13 | **Cross-site request forgery** | Every changing request must carry our own `Origin`; session cookies are `SameSite=Lax`; JSON endpoints require `Content-Type: application/json`. | T4 |
| 14 | **Password guessing** | bcrypt (cost 12); after 5 failures in 15 minutes for an email, login is blocked. Same error for unknown email and wrong password, with a dummy bcrypt check so timing does not leak which. | T16 |
| 15 | **Session theft from the database** | Only token hashes are stored, so a leaked `sessions` table cannot be used to log in. Cookies are `HttpOnly` and `Secure` in production. | manual |
| 16 | **Malicious uploads** (an HTML or SVG file that runs script on our site) | Only PDF, PNG, JPEG, GIF, WebP and plain text are shown inline. Everything else is sent as `application/octet-stream` + `attachment`, with `nosniff` and a locked-down CSP. | T7 |
| 17 | **SQL injection** | Every query is parameterised (`$1, $2…`); no SQL is built from user input. | T4 |
| 18 | **Oversized uploads** | 4 MB limit, checked from `Content-Length` before reading and again on the file. | manual |
| 19 | **Clickjacking** | `X-Frame-Options: SAMEORIGIN` (only our own preview iframe). | manual |

## Known limits

- **Admins are trusted.** An admin can read every document and the whole trail. Admin is granted only from the command line (`npm run make-admin`), never through the website.
- **Database superuser.** Someone with full control of the database can drop the triggers. They still cannot rewrite history without breaking the hash chain, unless they recompute every later hash. Anchoring the latest hash outside the database (for example in a daily email) would close that gap.
- **Audit ids may skip numbers.** Postgres sequences skip values after a restart or a rolled-back transaction. The chain, not the id, proves nothing is missing.
- **A file already downloaded stays downloaded.** Revoke stops all future access; it cannot reach into someone's computer.
- **Brute-force limit is per email**, not per IP, so one attacker could slowly try many emails. A per-IP limit would need a shared store across serverless instances.
