# Security Specification — جامعۃ القریش Attendance

## 1. Data Invariants
1. Only Super Admins (verified Google owner `shahbazdawateislami@gmail.com` or UID present in `/admins/{uid}`) can create/modify/delete classes, assign teachers, or create other Super Admin accounts.
2. Teachers can read/list only their own assigned class (`classId == getUser().classId`), students in that class, attendance records in that class, and daily sessions for that class.
3. Teachers can add students only to their own assigned class, and may create `/users/{parentUid}` only with `role == 'parent'` and matching `classId`.
4. Parents are strictly view-only and can read only their own linked student record (`studentId == getUser().studentId && parentUid == auth.uid`) and attendance records matching both `parentUid` and `studentId`.
5. Double attendance on the same day is blocked at the database layer using deterministic document IDs (`YYYY-MM-DD_studentId`) and `allow create` (never overwriting an existing record).
6. Student photos live in `/students/{studentId}/photo/portrait` with a strict size limit (<= 45,000 chars) so list queries never pull image blobs.
7. Timestamps (`createdAt`, `updatedAt`, `markedAt`, `closedAt`) are enforced to match `request.time`.
8. Document IDs are hardened against poisoning (`^[a-zA-Z0-9_\-]+$`, max 128 chars).
9. Once an attendance session is marked `closed`, teachers cannot revert it to `open`; only Super Admin can override.
10. No password or PIN is stored in plaintext inside any Firestore document; authentication is handled by Firebase Auth.

## 2. The "Dirty Dozen" Attack Payloads (Expected: PERMISSION_DENIED)
1. **Privilege Escalation**: Teacher writes `/users/{uid}` with `{ "role": "super_admin", "classId": "darja-1-makki" }` -> DENIED (`role` immutable / teacher create limited to `role == 'parent'`).
2. **Cross-Class Read**: Teacher of `darja-1-makki` queries `/students` with `where('classId', '==', 'darja-2-madni')` -> DENIED (`resource.data.classId == myClassId()`).
3. **Cross-Student Parent Read**: Parent of `JQ-2026-001` calls `getDoc(doc(db, 'students', 'JQ-2026-002'))` -> DENIED (`parentUid == auth.uid && studentId == myStudentId()`).
4. **Parent Write Attempt**: Parent tries `updateDoc` on `/attendance/2026-12-31_JQ-2026-001` setting `status: 'present'` -> DENIED (parent has zero write rules).
5. **Shadow Field Injection**: Teacher creates student with extra ghost field `"isVerified": true` -> DENIED (`hasOnly` key allowlist).
6. **Spoofed Email Super Admin**: Unverified token claiming `email: 'shahbazdawateislami@gmail.com', email_verified: false` reads `/users` -> DENIED (`email_verified == true` gate).
7. **Double Attendance Overwrite**: Teacher calls `setDoc` on existing `/attendance/2026-12-31_JQ-2026-001` -> DENIED (`create` fails when doc exists; `update` allows only correction fields).
8. **Malformed Deterministic ID**: Teacher creates `/attendance/random-id-123` with `date: '2026-12-31', studentId: 'JQ-2026-001'` -> DENIED (`recordId == date + '_' + studentId`).
9. **ID Poisoning**: Creating `/classes/${'a'.repeat(300)}` -> DENIED (`isValidId` <= 64 chars + regex).
10. **Photo Bomb**: Writing `/students/JQ-2026-001/photo/portrait` with `dataUrl` of length 500,000 -> DENIED (`dataUrl.size() <= 45000`).
11. **Timestamp Forgery**: Creating attendance with client timestamp from yesterday -> DENIED (`markedAt == request.time`).
12. **Teacher Reopening Closed Session**: Teacher updates `/attendanceSessions/2026-12-31_darja-1-makki` from `status: 'closed'` to `status: 'open'` -> DENIED (terminal state lock; only `isSuperAdmin()` may reopen).
