# Security Specification & Payload-First TDD (`Habit Tracker`)

## 1. Data Invariants
1. **Strict Ownership**: Every document under `/users/{userId}` (profile, `habits`, `checkins`) is readable and writable exclusively by the authenticated, email-verified user whose `request.auth.uid == userId`.
2. **Identity Integrity**: `UserProfile.uid`, `Habit.ownerId`, and `Checkin.ownerId` must equal `request.auth.uid` on create and remain immutable on update.
3. **Referential Integrity**: A `Checkin` document under `/users/{userId}/checkins/{checkinId}` cannot be created unless the referenced parent `/users/{userId}/habits/{habitId}` exists and `checkinId == habitId + '_' + dateKey`.
4. **No Shadow Fields**: Exact allowlists (`keys().hasAll(...)` + `keys().hasOnly(...)` on create; `affectedKeys().hasOnly(...)` on update) reject unpermitted or injected fields.
5. **Bounded Inputs & Timestamps**: All strings enforce explicit `.size()` bounds and regex patterns (`HH:mm`, `YYYY-MM-DD`, IDs); `createdAt`, `updatedAt`, and `completedAt` must equal `request.time`.
6. **PII Isolation**: `email` resides strictly inside `/users/{userId}` where `get` is owner-only and `list` is denied.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Read/Write**: Read `/users/alice/habits` with `auth == null` -> `PERMISSION_DENIED`.
2. **Cross-Tenant Habit Read/List**: User `bob` lists `/users/alice/habits` -> `PERMISSION_DENIED`.
3. **Cross-Tenant Owner Spoof**: User `bob` creates `/users/bob/habits/h1` with `ownerId: "alice"` -> `PERMISSION_DENIED`.
4. **Unverified Email Bypass**: User with `email_verified: false` attempts to create a habit -> `PERMISSION_DENIED`.
5. **Shadow Field Injection**: User `alice` creates a habit including `isAdmin: true` -> `PERMISSION_DENIED`.
6. **Orphaned Check-In**: User `alice` creates check-in for non-existent `habitId: "ghost_habit"` -> `PERMISSION_DENIED`.
7. **Oversized Title Poisoning**: User `alice` creates a habit with a 500-char `title` (max 80) -> `PERMISSION_DENIED`.
8. **Invalid ID Poisoning**: User `alice` writes to `/users/alice/habits/bad$id!` -> `PERMISSION_DENIED`.
9. **Array Type/Size Poisoning**: User `alice` creates a habit with `targetDays: [0, 1, 2, 3, 4, 5, 6, 7]` or `["Mon"]` -> `PERMISSION_DENIED`.
10. **Immutable Field Mutation**: User `alice` updates `habit.ownerId` or `habit.createdAt` -> `PERMISSION_DENIED`.
11. **Client-Forged Timestamp**: User `alice` creates a check-in with a backdated `completedAt` instead of `request.time` -> `PERMISSION_DENIED`.
12. **PII Directory Scraping**: User `bob` lists `/users` or reads `/users/alice` -> `PERMISSION_DENIED`.
