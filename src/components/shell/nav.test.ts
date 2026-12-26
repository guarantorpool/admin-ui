import { allScreens, findScreen, homePath, safeNext, visibleNav } from './nav';

const labels = (grants: Parameters<typeof visibleNav>[0]) =>
  visibleNav(grants).map((e) => (e.kind === 'direct' ? e.screen.label : `${e.group.label}: ${e.group.items.map((s) => s.label).join(', ')}`));

describe('menu', () => {
  it('hides what a narrow role cannot open, and empty groups', () => {
    expect(labels({ role: 'KYC', permissions: ['MEMBERS.READ', 'MEMBERS.KYC'] })).toEqual(['Dashboard', 'Approvals inbox', 'Members: All members, KYC and address review', 'Pool: Backing assets and prices']);
    // the review queue is a list of members, so it needs MEMBERS.READ as well
    expect(labels({ role: 'KYC', permissions: ['MEMBERS.KYC'] })).toEqual(['Dashboard', 'Approvals inbox']);
  });

  it('shows the KYC key only to the system admin role', () => {
    const all = ['ADMINS.READ', 'SERVICE_KEYS.READ', 'AUDIT.READ'];
    expect(labels({ role: 'Ops', permissions: all }).at(-1)).toBe('Administration: Admins and roles, Service keys, Audit log');
    expect(labels({ role: 'ROLE_SYSTEM_ADMIN', permissions: all }).at(-1)).toBe('Administration: Admins and roles, Service keys, KYC encryption key, Audit log');
  });

  it('gives every screen a unique path, and each one not built yet a slice or phase', () => {
    const screens = allScreens();
    expect(new Set(screens.map((s) => s.path)).size).toBe(screens.length);
    screens.filter((s) => s.comingIn !== undefined).forEach((s) => expect(s.comingIn).toMatch(/^(slice \d+|Phase [A-E])$/));
    expect(findScreen('/members')?.screen.comingIn).toBeUndefined();
  });

  it('shows Backups to admins who can read the settings', () => {
    expect(labels({ role: 'Ops', permissions: ['PARAMETERS.READ'] })).toContain('Administration: Backups');
    expect(labels({ role: 'Ops', permissions: ['AUDIT.READ'] })).toContain('Administration: Audit log');
  });

  it('puts Investments NAV in the Pool group after Pool health, for POOL.READ', () => {
    expect(labels({ role: 'Treasury', permissions: ['POOL.READ'] })).toContain('Pool: Pool health, Investments NAV, Pool wallets, Reconciliation');
    expect(findScreen('/pool/investments')?.group?.label).toBe('Pool');
  });

  it('finds the breadcrumb group, for a screen and for one of its records', () => {
    expect(findScreen('/pool/settings')?.group?.label).toBe('Pool');
    expect(findScreen('/members/0b8f')?.screen.label).toBe('All members');
    expect(findScreen('/kyc/address/0b8f')?.screen.label).toBe('KYC and address review');
    expect(findScreen('/kyc-key')?.screen.label).toBe('KYC encryption key');
    expect(findScreen('/backups')?.group?.label).toBe('Administration');
    expect(findScreen('/membersx')).toBeNull();
    expect(findScreen('/alerts')?.group).toBeNull();
    expect(findScreen('/nowhere')).toBeNull();
  });
});

describe('where sign-in lands', () => {
  it('is the dashboard, which every admin can open', () => {
    expect(homePath({ role: 'x', permissions: ['ALERTS.READ', 'MEMBERS.READ'] })).toBe('/dashboard');
    expect(homePath({ role: 'x', permissions: [] })).toBe('/dashboard');
  });

  it('only follows a next inside the portal', () => {
    expect(safeNext('/members?q=1')).toBe('/members?q=1');
    expect(safeNext('https://evil.example')).toBeNull();
    expect(safeNext('//evil.example')).toBeNull();
    expect(safeNext('/\\evil.example')).toBeNull();
    expect(safeNext('/sign-in')).toBeNull();
    expect(safeNext(null)).toBeNull();
  });

  it('refuses control characters and backslashes, which browsers drop or read as slashes (#255)', () => {
    // /sign-in?next=%2F%09%2Fevil.example
    expect(safeNext('/\t/evil.example')).toBeNull();
    expect(safeNext('/\n/evil.example')).toBeNull();
    expect(safeNext('/\r\n/evil.example')).toBeNull();
    expect(safeNext('/\u0000/evil.example')).toBeNull();
    expect(safeNext('/\u007f/evil.example')).toBeNull();
    expect(safeNext('/members\\evil')).toBeNull();
    expect(safeNext('/\\/evil.example')).toBeNull();
    // still a path on the portal once resolved
    expect(safeNext('/members/../sign-in')).toBeNull();
    expect(safeNext('/members/./1?tab=kyc#top')).toBe('/members/1?tab=kyc#top');
  });
});
