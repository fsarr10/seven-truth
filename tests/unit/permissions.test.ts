import { describe, expect, it } from 'vitest';
import {
  assertCan,
  can,
  canSeeFinancialAmounts,
  ForbiddenError,
  getDefaultHomePath,
  ROLES,
  sanitizeForRole,
  UnauthorizedError,
  type PermissionAction,
  type PermissionUser,
  type ResourceKind,
  type Role,
} from '@/lib/permissions';

function makeUser(role: Role, id = `${role}-id`, active = true): PermissionUser {
  return { id, role, active };
}

describe('RBAC permissions matrix — can(user, action, resource)', () => {
  it('denies every action when user is unauthenticated or deactivated', () => {
    expect(can(null, 'read', 'projects')).toBe(false);
    expect(can(undefined, 'read', 'finance')).toBe(false);
    expect(can(makeUser('admin', 'adm-1', false), 'read', 'finance')).toBe(false);
    expect(() => assertCan(null, 'read', 'projects')).toThrow(UnauthorizedError);
    expect(() => assertCan(makeUser('influenceur'), 'read', 'finance')).toThrow(
      ForbiddenError
    );
  });

  it('grants admin full permissions everywhere EXCEPT self-demotion from admin', () => {
    const admin = makeUser('admin', 'admin-founder');
    const resources: ResourceKind[] = [
      'admin_dashboard',
      'patron_dashboard',
      'users',
      'settings',
      'audit_log',
      'finance',
      'exports',
      'reservations',
      'rooms',
      'equipment',
      'equipment_rentals',
      'projects',
      'tasks',
      'deliverables',
      'content_posts',
    ];
    for (const res of resources) {
      expect(can(admin, 'read', res)).toBe(true);
      expect(can(admin, 'create', res)).toBe(true);
      expect(can(admin, 'update', res)).toBe(true);
    }

    // Can promote or demote OTHER users
    expect(
      can(admin, 'manage_users', {
        kind: 'users',
        targetUserId: 'other-user-id',
        newRole: 'monteur',
      })
    ).toBe(true);

    // Guardrail: cannot remove own admin role
    expect(
      can(admin, 'manage_users', {
        kind: 'users',
        targetUserId: 'admin-founder',
        newRole: 'patron',
      })
    ).toBe(false);
  });

  it('enforces patron strictly read-only + export (no writes, no users/settings/audit_log)', () => {
    const patron = makeUser('patron');

    // Allowed reads & exports
    expect(can(patron, 'read', 'patron_dashboard')).toBe(true);
    expect(can(patron, 'read', 'finance')).toBe(true);
    expect(can(patron, 'read_prices', 'finance')).toBe(true);
    expect(can(patron, 'export', 'exports')).toBe(true);
    expect(can(patron, 'export', 'finance')).toBe(true);
    expect(can(patron, 'read', 'reservations')).toBe(true);
    expect(can(patron, 'read', 'equipment')).toBe(true);
    expect(can(patron, 'read', 'projects')).toBe(true);

    // Forbidden writes for patron across every mutable resource
    const writeActions: PermissionAction[] = [
      'create',
      'update',
      'cancel',
      'reverse',
      'close_month',
      'checkout',
      'return',
      'inventory_audit',
      'manage_users',
      'manage_settings',
    ];
    for (const act of writeActions) {
      expect(can(patron, act, 'finance')).toBe(false);
      expect(can(patron, act, 'reservations')).toBe(false);
      expect(can(patron, act, 'equipment')).toBe(false);
      expect(can(patron, act, 'equipment_rentals')).toBe(false);
      expect(can(patron, act, 'projects')).toBe(false);
      expect(can(patron, act, 'tasks')).toBe(false);
      expect(can(patron, act, 'users')).toBe(false);
      expect(can(patron, act, 'settings')).toBe(false);
    }

    // Admin-exclusive modules forbidden even in read mode for patron
    expect(can(patron, 'read', 'audit_log')).toBe(false);
    expect(can(patron, 'read', 'users')).toBe(false);
    expect(can(patron, 'read', 'settings')).toBe(false);
    expect(can(patron, 'read', 'admin_dashboard')).toBe(false);
  });

  it.each([
    ['influenceur', 'influence'],
    ['photo_video', 'photo_video'],
    ['monteur', 'montage'],
    ['infographe', 'graphisme'],
  ] as const)(
    'denies %s all finance, prices, exports, patron/admin dashboards, users, settings, and cross-domain projects',
    (role, ownDomain) => {
      const user = makeUser(role);
      expect(canSeeFinancialAmounts(user)).toBe(false);
      expect(can(user, 'read', 'finance')).toBe(false);
      expect(can(user, 'read_prices', 'finance')).toBe(false);
      expect(can(user, 'create', 'finance')).toBe(false);
      expect(can(user, 'export', 'exports')).toBe(false);
      expect(can(user, 'read', 'patron_dashboard')).toBe(false);
      expect(can(user, 'read', 'admin_dashboard')).toBe(false);
      expect(can(user, 'read', 'audit_log')).toBe(false);
      expect(can(user, 'read', 'users')).toBe(false);
      expect(can(user, 'read', 'settings')).toBe(false);

      // Own domain projects & tasks allowed
      expect(can(user, 'read', { kind: 'projects', domain: ownDomain })).toBe(true);
      expect(can(user, 'create', { kind: 'projects', domain: ownDomain })).toBe(true);
      expect(can(user, 'update', { kind: 'tasks', domain: ownDomain })).toBe(true);

      // Other domains forbidden
      const otherDomain = ownDomain === 'montage' ? 'graphisme' : 'montage';
      expect(can(user, 'read', { kind: 'projects', domain: otherDomain })).toBe(false);
      expect(can(user, 'create', { kind: 'tasks', domain: otherDomain })).toBe(false);
    }
  );

  it('restricts content calendar to influenceur (plus admin/patron read) and rooms/equipment checkout to photo_video', () => {
    const inf = makeUser('influenceur');
    const pv = makeUser('photo_video');
    const monteur = makeUser('monteur');
    const infographe = makeUser('infographe');

    // Content posts
    expect(can(inf, 'create', 'content_posts')).toBe(true);
    expect(can(pv, 'read', 'content_posts')).toBe(false);
    expect(can(monteur, 'read', 'content_posts')).toBe(false);
    expect(can(infographe, 'read', 'content_posts')).toBe(false);

    // Room calendar & equipment rentals
    expect(can(pv, 'read', 'rooms')).toBe(true);
    expect(can(pv, 'read', 'reservations')).toBe(true);
    expect(can(pv, 'create', 'reservations')).toBe(true);
    expect(can(pv, 'read', 'equipment')).toBe(true);
    expect(can(pv, 'checkout', 'equipment_rentals')).toBe(true);
    expect(can(pv, 'return', 'equipment_rentals')).toBe(true);
    expect(can(pv, 'create', 'equipment')).toBe(false); // inventory catalog management is admin-only

    expect(can(inf, 'read', 'reservations')).toBe(false);
    expect(can(monteur, 'checkout', 'equipment_rentals')).toBe(false);
    expect(can(infographe, 'read', 'equipment')).toBe(false);
  });

  it('strips all financial fields deeply for non-finance roles while keeping them for admin and patron', () => {
    const sample = {
      id: 'res-1',
      clientName: 'Studio Session',
      totalFcfa: 60000,
      depositFcfa: 30000,
      room: {
        name: 'Studio son',
        hourlyRateFcfa: 15000,
      },
      projects: [{ title: 'Clip Thiès', budgetFcfa: 250000 }],
    };

    const forPhotoVideo = sanitizeForRole(makeUser('photo_video'), sample) as Record<
      string,
      unknown
    >;
    expect(forPhotoVideo).not.toHaveProperty('totalFcfa');
    expect(forPhotoVideo).not.toHaveProperty('depositFcfa');
    expect(forPhotoVideo.room).toEqual({ name: 'Studio son' });
    expect(forPhotoVideo.projects).toEqual([{ title: 'Clip Thiès' }]);

    const forPatron = sanitizeForRole(makeUser('patron'), sample);
    expect(forPatron.totalFcfa).toBe(60000);
    expect(forPatron.room.hourlyRateFcfa).toBe(15000);
  });

  it('routes each role to its dedicated default home screen', () => {
    for (const r of ROLES) {
      const dest = getDefaultHomePath(r);
      if (r === 'admin') expect(dest).toBe('/admin');
      else if (r === 'patron') expect(dest).toBe('/patron');
      else expect(dest).toBe('/my');
    }
  });
});
