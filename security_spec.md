# Maraki Security Specification (Phase 1)

## 1. Data Invariants
- Users cannot assign themselves the `admin` role during registration or update their own `role`.
- `workerProfiles` contain private phone numbers and moderation notes; only the owning `userId` and verified administrators may read or list them.
- `publicWorkers` contain zero PII (no phone numbers, emails, street addresses, or CV links); only administrators may create, update, or delete public listings.
- `workerProfiles` created by non-admins must start with `approvalStatus == 'pending'` and `verificationStatus == 'unverified'`.
- `jobApplications` contain private contact details and CV references; only the owning applicant (`userId`) and verified administrators may read or list them.
- `contactInquiries` are write-only for authenticated submitters (and validated via the Express API for guests); only verified administrators may read, list, update, or delete them.
- `verificationRecords`, `serviceCategories` mutations, `siteContent` mutations, and `admins` are strictly restricted to verified administrators.
- All timestamps (`createdAt`, `updatedAt`) on writes must equal `request.time`.
- All single-document path IDs must match `^[a-zA-Z0-9_-]+$` and be <= 128 characters.

## 2. Dirty Dozen Adversarial Payloads
1. Self-assigned admin role on `users/{uid}` create (`role: "admin"`).
2. Privilege escalation updating own `users/{uid}` `role` from `"worker"` to `"admin"`.
3. Spoofed unverified admin email (`email: "siseman01@gmail.com"`, `email_verified: false`).
4. Cross-user `get` on `workerProfiles/{otherWorkerId}` reading another worker's phone number.
5. Worker self-approving own profile (`approvalStatus: "approved"` or `verificationStatus: "verified"`).
6. Shadow/ghost field injection (`isVerified: true`) on `workerProfiles` create or update.
7. Non-admin creating a `publicWorkers` entry with unverified claims.
8. Cross-user `list` on `jobApplications` without scoping `userId == request.auth.uid`.
9. Non-admin reading `contactInquiries` containing employer phone numbers.
10. Forged client timestamp (`createdAt: "2020-01-01T00:00:00Z"`) on `jobApplications` create.
11. Resource poisoning with oversized `bio` (>1000 chars) or oversized document ID (>128 chars).
12. Non-admin updating `verificationRecords` or `serviceCategories`.
