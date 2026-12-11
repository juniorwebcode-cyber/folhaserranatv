# Folha Serrana TV — Firestore Security Specification

## 1. Data Invariants
1. Default-deny catch-all at root prevents access to any unmapped path.
2. All single-document operations enforce `isValidId(id)` (`^[a-zA-Z0-9_\-]+$`, max 128 chars).
3. Administrative privileges require either an active record in `/admins/{uid}`, an active `SUPERADMINISTRADOR` profile in `/users/{uid}`, or a verified admin email (`jonasthugsantos@gmail.com` or `admin@x.com` with `email_verified == true`).
4. PII collections (`users`, `resumes`, `contacts`, `commercial_leads`, `payments`, `subscriptions`, `audit_logs`, `analytics_events`) never permit blanket `isSignedIn()` reads or public listing.
5. Public editorial collections (`news`, `companies`, `advertisements`, `job_vacancies`, `classifieds`, `banners`, `comments`, `tourism`, `restaurants`, `menus`) enforce status filtering in `allow list` and `allow get` so drafts/pending/private records cannot be scraped by unauthenticated visitors.
6. Every `create` and `update` enforces `isValid[Entity](incoming())` with strict key allowlists (`hasAll` + `hasOnly`), string length caps, numeric bounds, and `request.time` timestamp integrity where required.
7. `audit_logs` are append-only (no client `update` or `delete`, even by admins).

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Unverified Admin Email Spoof**: `{ email: "jonasthugsantos@gmail.com", email_verified: false }` reading `/audit_logs/1`.
2. **Self-Assigned Role Escalation**: Non-admin user updating `/users/{uid}` with `{ role: "SUPERADMINISTRADOR" }`.
3. **Ghost Field Shadow Update**: Authenticated user updating `/news/{id}` with `{ title: "Valid", isApprovedBypass: true }`.
4. **ID Poisoning**: Creating `/news/invalid$id!with/slashes` or 200-char ID.
5. **1MB String Exhaustion**: Creating `/news/{id}` with `title` length > 220 chars.
6. **Public Draft Scraping**: Unauthenticated visitor calling `getDocs(collection(db, 'news'))` without `where('status', '==', 'published')`.
7. **PII Leak on Users**: Authenticated non-admin calling `getDoc(doc(db, 'users', 'otherUid'))`.
8. **PII Leak on Resumes**: Unauthenticated or non-owner reading `/resumes/{id}`.
9. **Audit Log Tampering**: Admin attempting `deleteDoc(doc(db, 'audit_logs', 'log1'))` or `updateDoc`.
10. **Payment Forgery**: Non-admin attempting `setDoc(doc(db, 'payments', 'p1'), { status: 'approved' })`.
11. **Media Private File Exposure**: Unauthenticated user reading `/media/{id}` where `visibility == 'private'`.
12. **Timestamp Spoofing**: Creating `/audit_logs/{id}` with backdated `createdAt`.
