/**
 * Folha Serrana TV — Security Rules Verification Specification (Dirty Dozen)
 * Run with Firebase Emulator Suite when testing locally.
 */
export const dirtyDozenPayloads = [
  { name: 'Unverified admin email spoof', path: '/audit_logs/log1', auth: { email: 'jonasthugsantos@gmail.com', email_verified: false }, expected: 'PERMISSION_DENIED' },
  { name: 'Self-assigned SUPERADMINISTRADOR role', path: '/users/user1', auth: { uid: 'user1', email_verified: true }, payload: { role: 'SUPERADMINISTRADOR' }, expected: 'PERMISSION_DENIED' },
  { name: 'Shadow update ghost field on news', path: '/news/n1', payload: { title: 'Updated', ghostField: true }, expected: 'PERMISSION_DENIED' },
  { name: 'ID poisoning with invalid characters', path: '/news/bad$id', expected: 'PERMISSION_DENIED' },
  { name: 'Title length overflow (>220 chars)', path: '/news/n2', payload: { title: 'A'.repeat(250) }, expected: 'PERMISSION_DENIED' },
  { name: 'Public draft scraping on news', path: '/news', auth: null, query: 'all', expected: 'PERMISSION_DENIED' },
  { name: 'Cross-user PII read on users', path: '/users/otherUser', auth: { uid: 'user1' }, expected: 'PERMISSION_DENIED' },
  { name: 'Unauthorized PII read on resumes', path: '/resumes/r1', auth: null, expected: 'PERMISSION_DENIED' },
  { name: 'Audit log deletion attempt', path: '/audit_logs/log1', op: 'delete', expected: 'PERMISSION_DENIED' },
  { name: 'Non-admin payment forgery', path: '/payments/p1', auth: { uid: 'user1', email_verified: true }, payload: { status: 'approved' }, expected: 'PERMISSION_DENIED' },
  { name: 'Private media exposure', path: '/media/m1', auth: null, doc: { visibility: 'private', status: 'active' }, expected: 'PERMISSION_DENIED' },
  { name: 'Orphan menu item without valid restaurant', path: '/menus/menu1', payload: { restaurantId: 'nonexistent' }, expected: 'PERMISSION_DENIED' }
];
