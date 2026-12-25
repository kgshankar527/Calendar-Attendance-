# Security Specification — Haaziri Attendance Calendar

## 1. Data Invariants

1. **Strict Ownership**: Every document under `/users/{userId}`, `/users/{userId}/attendance/{dateKey}`, and `/users/{userId}/monthlySummaries/{monthKey}` belongs exclusively to the authenticated, email-verified user whose `request.auth.uid == userId`.
2. **No Cross-User Access**: Users can never read, list, create, update, or delete another user's profile, attendance entries, or monthly summaries.
3. **Immutable Ownership & Timestamps**: `userId` and `createdAt` can never be altered after document creation. `date` and `monthKey` must match the document ID path variables and remain immutable.
4. **Strict Timestamp Integrity**: `createdAt` on create and `updatedAt` on create/update must equal `request.time`.
5. **Bounded Values & Enum Safety**:
   - `status` must be one of `'full_day'`, `'half_day'`, `'absent'`, `'holiday'`.
   - `dailyRate` must be between `0` and `1000000`.
   - `weeklyOffDay` must be an integer between `-1` and `6`.
   - `overtimeHours` on a day must be between `0` and `16`; monthly total between `0` and `500`.
   - Monthly day counts (`fullDays`, `halfDays`, `absentDays`, `holidayDays`) must each be integers between `0` and `31`, and their sum must be `<= 31`.
   - Every string field has strict `.size()` limits matching `firebase-blueprint.json`.
6. **Zero Shadow Fields**: `keys().hasAll(...)` + `keys().hasOnly(...)` on create, and `diff(existing()).affectedKeys().hasOnly(...)` on update.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)

1. **Cross-Tenant Read**: User B attempts `get('/users/userA/attendance/2026-12-25')`.
2. **Spoofed Owner Create**: User A attempts to create `/users/userA/attendance/2026-12-25` with `userId: "userB"`.
3. **Unverified Email Write**: User with `email_verified: false` attempts to write `/users/userA/attendance/2026-12-25`.
4. **Shadow Field Injection**: User A creates `/users/userA` with extra field `isAdmin: true`.
5. **Invalid Status Enum**: User A marks `2026-12-25` with `status: "double_day"`.
6. **Date / Path Mismatch**: User A writes `/users/userA/attendance/2026-12-25` with `date: "2026-12-01"`.
7. **MonthKey Mismatch**: User A writes `/users/userA/attendance/2026-12-25` with `monthKey: "2025-01"`.
8. **Poisoned Document ID**: User A writes `/users/userA/attendance/not-a-date-or-1kb-junk`.
9. **Client-Forged Timestamp**: User A creates attendance record with `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time`.
10. **Immutable Field Mutation**: User A updates `2026-12-25` attempting to modify `createdAt` or `date`.
11. **Oversized Note / Value Poisoning**: User A submits `note` with length > 240 characters or `overtimeHours: 99`.
12. **Corrupted Monthly Summary**: User A writes `/users/userA/monthlySummaries/2026-12` with `fullDays: 40` or `fullDays + halfDays + absentDays + holidayDays > 31`.
