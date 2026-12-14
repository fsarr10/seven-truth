import {
  bigint,
  boolean,
  check,
  customType,
  date,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  type AnyPgColumn,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

export const tstzrange = customType<{ data: string; driverData: string }>({
  dataType() {
    return 'tstzrange';
  },
});

export const inet = customType<{ data: string; driverData: string }>({
  dataType() {
    return 'inet';
  },
});

export const intArray = customType<{ data: number[]; driverData: number[] | string }>({
  dataType() {
    return 'integer[]';
  },
  toDriver(value: number[]): string {
    return `{${value.join(',')}}`;
  },
  fromDriver(value: number[] | string): number[] {
    if (Array.isArray(value)) return value.map(Number);
    const trimmed = value.replace(/^\{|\}$/g, '');
    if (!trimmed) return [];
    return trimmed.split(',').map((n) => Number(n));
  },
});

export const roleEnum = pgEnum('role', [
  'admin',
  'patron',
  'influenceur',
  'photo_video',
  'monteur',
  'infographe',
]);

export const paymentMethodEnum = pgEnum('payment_method', [
  'cash',
  'wave',
  'orange_money',
  'other',
]);

export const moneyDirectionEnum = pgEnum('money_direction', ['in', 'out']);

export const reservationStatusEnum = pgEnum('reservation_status', [
  'pending',
  'confirmed',
  'done',
  'cancelled',
]);

export const equipmentStatusEnum = pgEnum('equipment_status', [
  'available',
  'rented',
  'maintenance',
  'lost',
]);

export const projectDomainEnum = pgEnum('project_domain', [
  'influence',
  'photo_video',
  'montage',
  'graphisme',
]);

export const taskStatusEnum = pgEnum('task_status', [
  'todo',
  'doing',
  'review',
  'delivered',
]);

export const postStatusEnum = pgEnum('post_status', [
  'draft',
  'scheduled',
  'published',
]);

// ---------------------------------------------------------------------------
// Users, Auth.js Database Sessions, Invitations, Password Resets, Rate Limits
// ---------------------------------------------------------------------------

export const users = pgTable('users', {
  id: uuid('id').defaultRandom().primaryKey(),
  email: text('email').notNull().unique(),
  name: text('name').notNull(),
  emailVerified: timestamp('email_verified', { withTimezone: true }),
  image: text('image'),
  passwordHash: text('password_hash').notNull(),
  role: roleEnum('role').notNull(),
  active: boolean('active').notNull().default(true),
  failedLogins: integer('failed_logins').notNull().default(0),
  lockedUntil: timestamp('locked_until', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const accounts = pgTable(
  'accounts',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    type: text('type').notNull(),
    provider: text('provider').notNull(),
    providerAccountId: text('provider_account_id').notNull(),
    refresh_token: text('refresh_token'),
    access_token: text('access_token'),
    expires_at: integer('expires_at'),
    token_type: text('token_type'),
    scope: text('scope'),
    id_token: text('id_token'),
    session_state: text('session_state'),
  },
  (account) => [
    primaryKey({
      columns: [account.provider, account.providerAccountId],
    }),
  ]
);

export const sessions = pgTable('sessions', {
  sessionToken: text('session_token').primaryKey(),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  expires: timestamp('expires', { withTimezone: true }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const verificationTokens = pgTable(
  'verification_tokens',
  {
    identifier: text('identifier').notNull(),
    token: text('token').notNull(),
    expires: timestamp('expires', { withTimezone: true }).notNull(),
  },
  (vt) => [primaryKey({ columns: [vt.identifier, vt.token] })]
);

export const passwordResetTokens = pgTable('password_reset_tokens', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  tokenHash: text('token_hash').notNull().unique(),
  purpose: text('purpose').notNull().default('reset'), // 'reset' | 'invite'
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  usedAt: timestamp('used_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const rateLimits = pgTable('rate_limits', {
  key: text('key').primaryKey(),
  count: integer('count').notNull().default(0),
  windowStartsAt: timestamp('window_starts_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
  blockedUntil: timestamp('blocked_until', { withTimezone: true }),
});

// ---------------------------------------------------------------------------
// Application Settings, Rooms, Packages, Categories (Vitrine-ready catalog)
// ---------------------------------------------------------------------------

export const appSettings = pgTable('app_settings', {
  id: text('id').primaryKey().default('default'),
  companyName: text('company_name').notNull().default('Seven Truth'),
  companyLocation: text('company_location').notNull().default('Thiès, Sénégal'),
  logoUrl: text('logo_url'),
  openingHour: integer('opening_hour').notNull().default(10),
  closingHour: integer('closing_hour').notNull().default(19),
  closedWeekdays: intArray('closed_weekdays')
    .notNull()
    .default(sql`'{0}'::integer[]`),
  defaultDepositPercent: integer('default_deposit_percent').notNull().default(50),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const rooms = pgTable(
  'rooms',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    slug: text('slug').notNull().unique(),
    name: text('name').notNull(),
    description: text('description'),
    hourlyRateFcfa: integer('hourly_rate_fcfa').notNull(),
    publicVisible: boolean('public_visible').notNull().default(true),
    active: boolean('active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [check('rooms_hourly_rate_non_neg', sql`${t.hourlyRateFcfa} >= 0`)]
);

export const roomPackages = pgTable(
  'room_packages',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    roomId: uuid('room_id').references(() => rooms.id, { onDelete: 'set null' }),
    name: text('name').notNull(),
    description: text('description'),
    durationMinutes: integer('duration_minutes').notNull(),
    priceFcfa: integer('price_fcfa').notNull(),
    publicVisible: boolean('public_visible').notNull().default(true),
    active: boolean('active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check('room_packages_duration_pos', sql`${t.durationMinutes} > 0`),
    check('room_packages_price_non_neg', sql`${t.priceFcfa} >= 0`),
  ]
);

export const financeCategories = pgTable('finance_categories', {
  id: uuid('id').defaultRandom().primaryKey(),
  slug: text('slug').notNull().unique(),
  label: text('label').notNull(),
  directionHint: text('direction_hint').notNull().default('both'), // 'in' | 'out' | 'both'
  isSystem: boolean('is_system').notNull().default(false),
  active: boolean('active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

// ---------------------------------------------------------------------------
// Room Reservations (with PostgreSQL GiST exclusion constraint in migration)
// ---------------------------------------------------------------------------

export const reservations = pgTable(
  'reservations',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    roomId: uuid('room_id')
      .notNull()
      .references(() => rooms.id),
    packageId: uuid('package_id').references(() => roomPackages.id),
    clientName: text('client_name').notNull(),
    clientPhone: text('client_phone'),
    startsAt: timestamp('starts_at', { withTimezone: true }).notNull(),
    endsAt: timestamp('ends_at', { withTimezone: true }).notNull(),
    period: tstzrange('period').notNull(),
    status: reservationStatusEnum('status').notNull().default('pending'),
    totalFcfa: integer('total_fcfa').notNull(),
    depositFcfa: integer('deposit_fcfa').notNull().default(0),
    notes: text('notes'),
    source: text('source').notNull().default('internal'), // 'internal' | 'public_site'
    createdBy: uuid('created_by').references(() => users.id),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check('reservations_total_non_neg', sql`${t.totalFcfa} >= 0`),
    check('reservations_deposit_non_neg', sql`${t.depositFcfa} >= 0`),
    check('reservations_ends_after_starts', sql`${t.endsAt} > ${t.startsAt}`),
  ]
);

// ---------------------------------------------------------------------------
// Equipment, Rentals, and Monthly Inventory Audits
// ---------------------------------------------------------------------------

export const equipment = pgTable(
  'equipment',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    name: text('name').notNull(),
    category: text('category').notNull(),
    photoUrl: text('photo_url'),
    serialNumber: text('serial_number'),
    purchasedAt: date('purchased_at'),
    purchaseCostFcfa: integer('purchase_cost_fcfa'),
    dailyRateFcfa: integer('daily_rate_fcfa').notNull().default(0),
    depositFcfa: integer('deposit_fcfa').notNull().default(0),
    isConsumable: boolean('is_consumable').notNull().default(false),
    quantity: integer('quantity').notNull().default(1),
    minQuantity: integer('min_quantity').notNull().default(0),
    status: equipmentStatusEnum('status').notNull().default('available'),
    publicRentable: boolean('public_rentable').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check(
      'equipment_purchase_cost_non_neg',
      sql`${t.purchaseCostFcfa} IS NULL OR ${t.purchaseCostFcfa} >= 0`
    ),
    check('equipment_daily_rate_non_neg', sql`${t.dailyRateFcfa} >= 0`),
    check('equipment_deposit_non_neg', sql`${t.depositFcfa} >= 0`),
  ]
);

export const equipmentRentals = pgTable(
  'equipment_rentals',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    equipmentId: uuid('equipment_id')
      .notNull()
      .references(() => equipment.id),
    reservationId: uuid('reservation_id').references(() => reservations.id),
    renterName: text('renter_name').notNull(),
    renterPhone: text('renter_phone'),
    outAt: timestamp('out_at', { withTimezone: true }).notNull().defaultNow(),
    dueAt: timestamp('due_at', { withTimezone: true }).notNull(),
    returnedAt: timestamp('returned_at', { withTimezone: true }),
    outCondition: text('out_condition'),
    returnCondition: text('return_condition'),
    rentalFeeFcfa: integer('rental_fee_fcfa').notNull().default(0),
    depositFcfa: integer('deposit_fcfa').notNull().default(0),
    depositSettled: boolean('deposit_settled').notNull().default(false),
    depositWithheldFcfa: integer('deposit_withheld_fcfa').notNull().default(0),
    withheldReason: text('withheld_reason'),
    conditionNote: text('condition_note'),
    createdBy: uuid('created_by').references(() => users.id),
  },
  (t) => [
    check('rentals_deposit_non_neg', sql`${t.depositFcfa} >= 0`),
    check('rentals_withheld_non_neg', sql`${t.depositWithheldFcfa} >= 0`),
    check(
      'rentals_withheld_reason_required',
      sql`${t.depositWithheldFcfa} = 0 OR (${t.withheldReason} IS NOT NULL AND length(trim(${t.withheldReason})) > 0)`
    ),
  ]
);

export const inventoryAudits = pgTable('inventory_audits', {
  id: uuid('id').defaultRandom().primaryKey(),
  month: date('month').notNull(),
  auditedBy: uuid('audited_by')
    .notNull()
    .references(() => users.id),
  notes: text('notes'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const inventoryAuditItems = pgTable('inventory_audit_items', {
  id: uuid('id').defaultRandom().primaryKey(),
  auditId: uuid('audit_id')
    .notNull()
    .references(() => inventoryAudits.id, { onDelete: 'cascade' }),
  equipmentId: uuid('equipment_id')
    .notNull()
    .references(() => equipment.id),
  expectedStatus: equipmentStatusEnum('expected_status').notNull(),
  observedStatus: equipmentStatusEnum('observed_status').notNull(),
  expectedQuantity: integer('expected_quantity').notNull(),
  observedQuantity: integer('observed_quantity').notNull(),
  hasDiscrepancy: boolean('has_discrepancy').notNull().default(false),
  discrepancyNote: text('discrepancy_note'),
});

// ---------------------------------------------------------------------------
// Finances: Recurring Expenses, Closed Months, Immutable Transactions, Webhooks
// ---------------------------------------------------------------------------

export const recurringExpenses = pgTable(
  'recurring_expenses',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    label: text('label').notNull(),
    amountFcfa: integer('amount_fcfa').notNull(),
    category: text('category').notNull(),
    method: paymentMethodEnum('method').notNull().default('cash'),
    dayOfMonth: integer('day_of_month').notNull(),
    active: boolean('active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check('recurring_amount_pos', sql`${t.amountFcfa} > 0`),
    check('recurring_day_range', sql`${t.dayOfMonth} BETWEEN 1 AND 28`),
  ]
);

export const closedMonths = pgTable('closed_months', {
  month: date('month').primaryKey(), // YYYY-MM-01
  closedBy: uuid('closed_by')
    .notNull()
    .references(() => users.id),
  note: text('note'),
  closedAt: timestamp('closed_at', { withTimezone: true }).notNull().defaultNow(),
});

export const transactions = pgTable(
  'transactions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    occurredAt: timestamp('occurred_at', { withTimezone: true }).notNull().defaultNow(),
    direction: moneyDirectionEnum('direction').notNull(),
    amountFcfa: integer('amount_fcfa').notNull(),
    category: text('category').notNull(),
    method: paymentMethodEnum('method').notNull(),
    reference: text('reference'),
    reservationId: uuid('reservation_id').references(() => reservations.id),
    rentalId: uuid('rental_id').references(() => equipmentRentals.id),
    recurringExpenseId: uuid('recurring_expense_id').references(
      () => recurringExpenses.id
    ),
    recurringPeriod: date('recurring_period'),
    reversesId: uuid('reverses_id')
      .unique()
      .references((): AnyPgColumn => transactions.id),
    proofUrl: text('proof_url'),
    proofPending: boolean('proof_pending').notNull().default(false),
    note: text('note'),
    recordedBy: uuid('recorded_by')
      .notNull()
      .references(() => users.id),
    recordedAt: timestamp('recorded_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check('transactions_amount_pos', sql`${t.amountFcfa} > 0`),
    check(
      'transactions_mobile_money_ref_required',
      sql`${t.method} NOT IN ('wave','orange_money') OR (${t.reference} IS NOT NULL AND length(trim(${t.reference})) > 0)`
    ),
    uniqueIndex('transactions_method_reference_uq')
      .on(t.method, t.reference)
      .where(sql`${t.reference} IS NOT NULL`),
    uniqueIndex('transactions_recurring_period_uq')
      .on(t.recurringExpenseId, t.recurringPeriod)
      .where(sql`${t.recurringExpenseId} IS NOT NULL AND ${t.reversesId} IS NULL`),
  ]
);

export const paymentWebhookEvents = pgTable('payment_webhook_events', {
  id: uuid('id').defaultRandom().primaryKey(),
  provider: text('provider').notNull(), // 'wave' | 'orange_money'
  externalEventId: text('external_event_id'),
  payload: jsonb('payload').notNull(),
  signatureValid: boolean('signature_valid').notNull().default(false),
  processedAt: timestamp('processed_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

// ---------------------------------------------------------------------------
// Projects, Tasks, Deliverables, Content Calendar
// ---------------------------------------------------------------------------

export const projects = pgTable(
  'projects',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    domain: projectDomainEnum('domain').notNull(),
    title: text('title').notNull(),
    description: text('description'),
    ownerId: uuid('owner_id').references(() => users.id),
    dueDate: date('due_date'),
    budgetFcfa: integer('budget_fcfa'),
    deliveredAt: timestamp('delivered_at', { withTimezone: true }),
    publicShowcase: boolean('public_showcase').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check(
      'projects_budget_non_neg',
      sql`${t.budgetFcfa} IS NULL OR ${t.budgetFcfa} >= 0`
    ),
  ]
);

export const tasks = pgTable('tasks', {
  id: uuid('id').defaultRandom().primaryKey(),
  projectId: uuid('project_id')
    .notNull()
    .references(() => projects.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  description: text('description'),
  assigneeId: uuid('assignee_id').references(() => users.id),
  dueDate: date('due_date'),
  status: taskStatusEnum('status').notNull().default('todo'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const projectDeliverables = pgTable('project_deliverables', {
  id: uuid('id').defaultRandom().primaryKey(),
  projectId: uuid('project_id')
    .notNull()
    .references(() => projects.id, { onDelete: 'cascade' }),
  taskId: uuid('task_id').references(() => tasks.id, { onDelete: 'set null' }),
  label: text('label').notNull(),
  url: text('url').notNull(),
  createdBy: uuid('created_by').references(() => users.id),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const contentPosts = pgTable('content_posts', {
  id: uuid('id').defaultRandom().primaryKey(),
  projectId: uuid('project_id').references(() => projects.id, { onDelete: 'set null' }),
  platform: text('platform').notNull(), // 'tiktok' | 'youtube' | 'autre'
  title: text('title').notNull(),
  notes: text('notes'),
  scheduledAt: timestamp('scheduled_at', { withTimezone: true }),
  publishedUrl: text('published_url'),
  status: postStatusEnum('status').notNull().default('draft'),
  ownerId: uuid('owner_id').references(() => users.id),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

// ---------------------------------------------------------------------------
// Immutable Audit Log
// ---------------------------------------------------------------------------

export const auditLog = pgTable('audit_log', {
  id: bigint('id', { mode: 'number' }).primaryKey().generatedByDefaultAsIdentity(),
  actorId: uuid('actor_id').references(() => users.id),
  action: text('action').notNull(),
  entity: text('entity').notNull(),
  entityId: text('entity_id').notNull(),
  beforeData: jsonb('before_data'),
  afterData: jsonb('after_data'),
  ip: inet('ip'),
  at: timestamp('at', { withTimezone: true }).notNull().defaultNow(),
});
