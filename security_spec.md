# Security Specification — KVK Pulwama MPR Portal

## 1. Data Invariants
1. **Master Admin Authority**: Only verified `pcpulwama@gmail.com` (`email_verified == true`) or UIDs present in `/admins/{uid}` possess coordinator privileges across reports, roster management, reminder configs, and reminder logs.
2. **PII Isolation**: `/users/{userId}` and `/scientists/{scientistId}` store email/phone details. Non-admins may only read their own user profile or their own matched verified scientist entry; blanket list reads are strictly denied.
3. **Report Ownership & Terminal Locking**: Every `/reports/{reportId}` must carry `ownerId == request.auth.uid`, valid `year` (2020–2100), valid `month` (1–12), `periodKey` matching `YYYY-MM`, and server timestamps (`request.time`). Once a report transitions to `submitted` or `reviewed`, the owning scientist cannot modify or delete it unless the admin sets status back to `returned`.
4. **Immutable Audit Fields**: `ownerId` and `createdAt` can never be mutated on update.
5. **Strict Schema Enforcement**: Every write verifies `hasAll` + `hasOnly` allowed keys, explicit primitive types, and `.size()` limits on every string to block shadow-field injection and resource exhaustion.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Spoofed Admin Email (unverified)**: `request.auth.token.email = "pcpulwama@gmail.com"`, `email_verified = false` attempting `LIST /reports`. Expected: `PERMISSION_DENIED`.
2. **Self-Assigned Admin Role**: Scientist creates `/users/{uid}` with `role: "admin"`. Expected: `PERMISSION_DENIED`.
3. **Forged Report Owner**: User A creates `/reports/2026-11-uB` with `ownerId: "userB"`. Expected: `PERMISSION_DENIED`.
4. **Shadow Field Injection on Report**: Valid report payload + `isVerified: true`. Expected: `PERMISSION_DENIED`.
5. **Post-Submission Tampering**: Scientist attempts `UPDATE` on a report with `status: "submitted"`. Expected: `PERMISSION_DENIED`.
6. **Scientist Approving Own Report**: Scientist sends `UPDATE` changing `status` to `"reviewed"` or adding `adminRemark`. Expected: `PERMISSION_DENIED`.
7. **Timestamp Forgery**: Create report with `createdAt: Timestamp("2020-01-01")`. Expected: `PERMISSION_DENIED`.
8. **ID Poisoning**: Create report with document ID length > 128 or containing `$` / spaces. Expected: `PERMISSION_DENIED`.
9. **Blanket Roster Scraping**: Non-admin executes `LIST /scientists` without email filter. Expected: `PERMISSION_DENIED`.
10. **Other Scientist's Draft Read**: User A executes `GET /reports/2026-11-userB`. Expected: `PERMISSION_DENIED`.
11. **Reminder Log Injection**: Non-admin creates `/reminderLogs/log1`. Expected: `PERMISSION_DENIED`.
12. **Corrupted Period Key / Value Poisoning**: Report with `periodKey: "November"` or `scientistName` > 120 chars. Expected: `PERMISSION_DENIED`.
