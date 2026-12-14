export const ROLES = [
  'admin',
  'patron',
  'influenceur',
  'photo_video',
  'monteur',
  'infographe',
] as const;

export type Role = (typeof ROLES)[number];

export const PROJECT_DOMAINS = [
  'influence',
  'photo_video',
  'montage',
  'graphisme',
] as const;

export type ProjectDomain = (typeof PROJECT_DOMAINS)[number];

export const ROLE_LABELS: Record<Role, string> = {
  admin: 'Administrateur',
  patron: 'Patron',
  influenceur: 'Influenceur',
  photo_video: 'Photographe / Vidéaste',
  monteur: 'Monteur',
  infographe: 'Infographe',
};

export const DOMAIN_LABELS: Record<ProjectDomain, string> = {
  influence: 'Influence & Réseaux',
  photo_video: 'Photo & Vidéo',
  montage: 'Montage',
  graphisme: 'Graphisme',
};

export interface PermissionUser {
  id: string;
  role: Role;
  active?: boolean;
}

export type PermissionAction =
  | 'read'
  | 'read_prices'
  | 'create'
  | 'update'
  | 'cancel'
  | 'reverse'
  | 'close_month'
  | 'checkout'
  | 'return'
  | 'inventory_audit'
  | 'export'
  | 'manage_users'
  | 'manage_settings';

export type ResourceKind =
  | 'admin_dashboard'
  | 'patron_dashboard'
  | 'users'
  | 'settings'
  | 'audit_log'
  | 'finance'
  | 'exports'
  | 'reservations'
  | 'rooms'
  | 'equipment'
  | 'equipment_rentals'
  | 'projects'
  | 'tasks'
  | 'deliverables'
  | 'content_posts';

export interface PermissionResource {
  kind: ResourceKind;
  domain?: ProjectDomain;
  ownerId?: string | null;
  assigneeId?: string | null;
  targetUserId?: string;
  newRole?: Role;
}

export function getRoleDomain(role: Role): ProjectDomain | null {
  switch (role) {
    case 'influenceur':
      return 'influence';
    case 'photo_video':
      return 'photo_video';
    case 'monteur':
      return 'montage';
    case 'infographe':
      return 'graphisme';
    default:
      return null;
  }
}

export class ForbiddenError extends Error {
  public readonly statusCode = 403;

  constructor(message = 'Accès refusé : vous ne disposez pas des droits nécessaires.') {
    super(message);
    this.name = 'ForbiddenError';
  }
}

export class UnauthorizedError extends Error {
  public readonly statusCode = 401;

  constructor(message = 'Session requise. Veuillez vous connecter.') {
    super(message);
    this.name = 'UnauthorizedError';
  }
}

/**
 * Central RBAC authorization function.
 * Enforces every permission rule across routes, Server Actions, and data serializers.
 */
export function can(
  user: PermissionUser | null | undefined,
  action: PermissionAction,
  resource: ResourceKind | PermissionResource
): boolean {
  if (!user || user.active === false) {
    return false;
  }

  const res: PermissionResource =
    typeof resource === 'string' ? { kind: resource } : resource;
  const role = user.role;

  // Guardrail: an admin cannot strip their own admin role or deactivate themselves
  if (
    res.kind === 'users' &&
    res.targetUserId &&
    res.targetUserId === user.id &&
    res.newRole &&
    res.newRole !== 'admin'
  ) {
    return false;
  }

  // 1. Admin has full permissions across all resources (except self-demotion guarded above)
  if (role === 'admin') {
    return true;
  }

  // 2. Patron: strictly read-only across finance, patron dashboard, reservations, rooms, equipment, projects, tasks, content, plus exports
  if (role === 'patron') {
    if (action === 'export') {
      return res.kind === 'exports' || res.kind === 'finance' || res.kind === 'patron_dashboard';
    }
    if (action === 'read' || action === 'read_prices') {
      return (
        res.kind === 'patron_dashboard' ||
        res.kind === 'finance' ||
        res.kind === 'exports' ||
        res.kind === 'reservations' ||
        res.kind === 'rooms' ||
        res.kind === 'equipment' ||
        res.kind === 'equipment_rentals' ||
        res.kind === 'projects' ||
        res.kind === 'tasks' ||
        res.kind === 'deliverables' ||
        res.kind === 'content_posts'
      );
    }
    // Patron CANNOT create, update, cancel, reverse, close_month, checkout, return, manage_users, manage_settings, or read audit_log/admin_dashboard
    return false;
  }

  // 3. Non-admin, non-patron team roles NEVER have access to finance, prices, exports, users, settings, audit_log, admin_dashboard, or patron_dashboard
  if (
    action === 'read_prices' ||
    action === 'export' ||
    action === 'reverse' ||
    action === 'close_month' ||
    action === 'inventory_audit' ||
    action === 'manage_users' ||
    action === 'manage_settings'
  ) {
    return false;
  }

  if (
    res.kind === 'finance' ||
    res.kind === 'exports' ||
    res.kind === 'users' ||
    res.kind === 'settings' ||
    res.kind === 'audit_log' ||
    res.kind === 'admin_dashboard' ||
    res.kind === 'patron_dashboard'
  ) {
    return false;
  }

  const userDomain = getRoleDomain(role);

  // 4. Projects, tasks, deliverables: team members can read, create, and update within their own domain ONLY
  if (res.kind === 'projects' || res.kind === 'tasks' || res.kind === 'deliverables') {
    if (!userDomain) return false;
    if (action !== 'read' && action !== 'create' && action !== 'update') {
      return false;
    }
    // If a specific domain is attached to the resource, it MUST match the user's domain
    if (res.domain && res.domain !== userDomain) {
      return false;
    }
    return true;
  }

  // 5. Content publication calendar (TikTok, YouTube, etc.): exclusive to influenceur (plus admin, and patron read-only handled above)
  if (res.kind === 'content_posts') {
    if (role !== 'influenceur') {
      return false;
    }
    return action === 'read' || action === 'create' || action === 'update';
  }

  // 6. Rooms, room calendar reservations (without prices!), equipment checkout & return: photo_video role
  if (res.kind === 'rooms') {
    return role === 'photo_video' && action === 'read';
  }

  if (res.kind === 'reservations') {
    if (role !== 'photo_video') {
      return false;
    }
    // photo_video can view room schedule and book/update shooting sessions (never seeing prices)
    return (
      action === 'read' ||
      action === 'create' ||
      action === 'update' ||
      action === 'cancel'
    );
  }

  if (res.kind === 'equipment') {
    return role === 'photo_video' && action === 'read';
  }

  if (res.kind === 'equipment_rentals') {
    if (role !== 'photo_video') {
      return false;
    }
    return action === 'read' || action === 'checkout' || action === 'return';
  }

  return false;
}

export function assertCan(
  user: PermissionUser | null | undefined,
  action: PermissionAction,
  resource: ResourceKind | PermissionResource
): void {
  if (!user) {
    throw new UnauthorizedError();
  }
  if (!can(user, action, resource)) {
    throw new ForbiddenError();
  }
}

export function canSeeFinancialAmounts(user: PermissionUser | null | undefined): boolean {
  return can(user, 'read_prices', 'finance');
}

/**
 * Server-side sanitizer: strips all financial/price fields from records before returning
 * data to roles without financial visibility (influenceur, photo_video, monteur, infographe).
 */
const FINANCIAL_KEYS = new Set([
  'amountFcfa',
  'amount_fcfa',
  'totalFcfa',
  'total_fcfa',
  'depositFcfa',
  'deposit_fcfa',
  'depositWithheldFcfa',
  'deposit_withheld_fcfa',
  'hourlyRateFcfa',
  'hourly_rate_fcfa',
  'dailyRateFcfa',
  'daily_rate_fcfa',
  'purchaseCostFcfa',
  'purchase_cost_fcfa',
  'budgetFcfa',
  'budget_fcfa',
  'priceFcfa',
  'price_fcfa',
  'rentalFeeFcfa',
  'rental_fee_fcfa',
]);

export function sanitizeForRole<T>(user: PermissionUser, payload: T): T {
  if (canSeeFinancialAmounts(user)) {
    return payload;
  }
  return stripFinancialDeep(payload) as T;
}

function stripFinancialDeep(value: unknown): unknown {
  if (value === null || value === undefined) {
    return value;
  }
  if (value instanceof Date) {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => stripFinancialDeep(item));
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (FINANCIAL_KEYS.has(k)) {
        continue;
      }
      out[k] = stripFinancialDeep(v);
    }
    return out;
  }
  return value;
}

export function getDefaultHomePath(role: Role): string {
  switch (role) {
    case 'admin':
      return '/admin';
    case 'patron':
      return '/patron';
    default:
      return '/my';
  }
}
