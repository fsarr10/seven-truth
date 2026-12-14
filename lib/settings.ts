import { asc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { getDb, schema } from './db';
import { assertCan, sanitizeForRole, type PermissionUser } from './permissions';
import { recordAudit } from './audit';

export const updateSettingsSchema = z
  .object({
    companyName: z.string().trim().min(2).max(120),
    companyLocation: z.string().trim().min(2).max(120),
    logoUrl: z.string().trim().max(500).nullable().optional(),
    openingHour: z.number().int().min(0).max(23),
    closingHour: z.number().int().min(1).max(24),
    closedWeekdays: z.array(z.number().int().min(0).max(6)),
    defaultDepositPercent: z.number().int().min(0).max(100),
  })
  .refine((d) => d.closingHour > d.openingHour, {
    message: "L'heure de fermeture doit être postérieure à l'heure d'ouverture.",
    path: ['closingHour'],
  });

export const upsertRoomSchema = z.object({
  id: z.string().uuid().optional(),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(80)
    .regex(/^[a-z0-9-]+$/, 'Slug invalide (minuscules, chiffres, tirets).'),
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().max(400).nullable().optional(),
  hourlyRateFcfa: z.number().int().min(0),
  active: z.boolean().default(true),
});

export const upsertPackageSchema = z.object({
  id: z.string().uuid().optional(),
  roomId: z.string().uuid().nullable().optional(),
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(400).nullable().optional(),
  durationMinutes: z.number().int().min(30).max(24 * 60),
  priceFcfa: z.number().int().min(0),
  active: z.boolean().default(true),
});

export const createCategorySchema = z.object({
  label: z.string().trim().min(2).max(80),
  directionHint: z.enum(['in', 'out', 'both']).default('both'),
});

export async function getAppSettings() {
  const db = getDb();
  const rows = await db
    .select()
    .from(schema.appSettings)
    .where(eq(schema.appSettings.id, 'default'))
    .limit(1);

  if (rows[0]) return rows[0];

  const [created] = await db
    .insert(schema.appSettings)
    .values({ id: 'default' })
    .onConflictDoNothing()
    .returning();

  if (created) return created;
  const retry = await db.select().from(schema.appSettings).limit(1);
  return retry[0]!;
}

export async function updateAppSettings(opts: {
  actor: PermissionUser;
  input: z.input<typeof updateSettingsSchema>;
  ip?: string | null;
}) {
  assertCan(opts.actor, 'manage_settings', 'settings');
  const parsed = updateSettingsSchema.parse(opts.input);
  const db = getDb();

  return db.transaction(async (tx) => {
    const beforeRows = await tx
      .select()
      .from(schema.appSettings)
      .where(eq(schema.appSettings.id, 'default'))
      .limit(1);

    const [updated] = await tx
      .insert(schema.appSettings)
      .values({
        id: 'default',
        companyName: parsed.companyName,
        companyLocation: parsed.companyLocation,
        logoUrl: parsed.logoUrl ?? beforeRows[0]?.logoUrl ?? null,
        openingHour: parsed.openingHour,
        closingHour: parsed.closingHour,
        closedWeekdays: parsed.closedWeekdays,
        defaultDepositPercent: parsed.defaultDepositPercent,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: schema.appSettings.id,
        set: {
          companyName: parsed.companyName,
          companyLocation: parsed.companyLocation,
          logoUrl:
            parsed.logoUrl === undefined
              ? beforeRows[0]?.logoUrl ?? null
              : parsed.logoUrl,
          openingHour: parsed.openingHour,
          closingHour: parsed.closingHour,
          closedWeekdays: parsed.closedWeekdays,
          defaultDepositPercent: parsed.defaultDepositPercent,
          updatedAt: new Date(),
        },
      })
      .returning();

    await recordAudit(
      {
        actorId: opts.actor.id,
        action: 'settings.update',
        entity: 'app_settings',
        entityId: 'default',
        beforeData: beforeRows[0] ?? null,
        afterData: updated,
        ip: opts.ip,
      },
      tx
    );

    return updated!;
  });
}

export async function listRoomsForUser(actor: PermissionUser) {
  assertCan(actor, 'read', 'rooms');
  const db = getDb();
  const rows = await db
    .select()
    .from(schema.rooms)
    .orderBy(asc(schema.rooms.name));
  return sanitizeForRole(actor, rows);
}

export async function listPackagesForUser(actor: PermissionUser) {
  assertCan(actor, 'read', 'rooms');
  const db = getDb();
  const rows = await db
    .select()
    .from(schema.roomPackages)
    .orderBy(asc(schema.roomPackages.name));
  return sanitizeForRole(actor, rows);
}

export async function upsertRoomByAdmin(opts: {
  actor: PermissionUser;
  input: z.input<typeof upsertRoomSchema>;
  ip?: string | null;
}) {
  assertCan(opts.actor, 'manage_settings', 'settings');
  const parsed = upsertRoomSchema.parse(opts.input);
  const db = getDb();

  return db.transaction(async (tx) => {
    if (parsed.id) {
      const before = await tx
        .select()
        .from(schema.rooms)
        .where(eq(schema.rooms.id, parsed.id))
        .limit(1);

      const [updated] = await tx
        .update(schema.rooms)
        .set({
          slug: parsed.slug,
          name: parsed.name,
          description: parsed.description ?? null,
          hourlyRateFcfa: parsed.hourlyRateFcfa,
          active: parsed.active,
        })
        .where(eq(schema.rooms.id, parsed.id))
        .returning();

      await recordAudit(
        {
          actorId: opts.actor.id,
          action: 'room.update',
          entity: 'rooms',
          entityId: parsed.id,
          beforeData: before[0] ?? null,
          afterData: updated,
          ip: opts.ip,
        },
        tx
      );
      return updated!;
    }

    const [created] = await tx
      .insert(schema.rooms)
      .values({
        slug: parsed.slug,
        name: parsed.name,
        description: parsed.description ?? null,
        hourlyRateFcfa: parsed.hourlyRateFcfa,
        active: parsed.active,
      })
      .returning();

    await recordAudit(
      {
        actorId: opts.actor.id,
        action: 'room.create',
        entity: 'rooms',
        entityId: created!.id,
        beforeData: null,
        afterData: created,
        ip: opts.ip,
      },
      tx
    );
    return created!;
  });
}

export async function upsertPackageByAdmin(opts: {
  actor: PermissionUser;
  input: z.input<typeof upsertPackageSchema>;
  ip?: string | null;
}) {
  assertCan(opts.actor, 'manage_settings', 'settings');
  const parsed = upsertPackageSchema.parse(opts.input);
  const db = getDb();

  return db.transaction(async (tx) => {
    if (parsed.id) {
      const before = await tx
        .select()
        .from(schema.roomPackages)
        .where(eq(schema.roomPackages.id, parsed.id))
        .limit(1);

      const [updated] = await tx
        .update(schema.roomPackages)
        .set({
          roomId: parsed.roomId ?? null,
          name: parsed.name,
          description: parsed.description ?? null,
          durationMinutes: parsed.durationMinutes,
          priceFcfa: parsed.priceFcfa,
          active: parsed.active,
        })
        .where(eq(schema.roomPackages.id, parsed.id))
        .returning();

      await recordAudit(
        {
          actorId: opts.actor.id,
          action: 'package.update',
          entity: 'room_packages',
          entityId: parsed.id,
          beforeData: before[0] ?? null,
          afterData: updated,
          ip: opts.ip,
        },
        tx
      );
      return updated!;
    }

    const [created] = await tx
      .insert(schema.roomPackages)
      .values({
        roomId: parsed.roomId ?? null,
        name: parsed.name,
        description: parsed.description ?? null,
        durationMinutes: parsed.durationMinutes,
        priceFcfa: parsed.priceFcfa,
        active: parsed.active,
      })
      .returning();

    await recordAudit(
      {
        actorId: opts.actor.id,
        action: 'package.create',
        entity: 'room_packages',
        entityId: created!.id,
        beforeData: null,
        afterData: created,
        ip: opts.ip,
      },
      tx
    );
    return created!;
  });
}

export async function listFinanceCategories(actor: PermissionUser) {
  assertCan(actor, 'read', 'finance');
  const db = getDb();
  return db
    .select()
    .from(schema.financeCategories)
    .orderBy(asc(schema.financeCategories.label));
}

export async function createFinanceCategoryByAdmin(opts: {
  actor: PermissionUser;
  input: z.input<typeof createCategorySchema>;
  ip?: string | null;
}) {
  assertCan(opts.actor, 'manage_settings', 'settings');
  const parsed = createCategorySchema.parse(opts.input);
  const slug = parsed.label
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');

  const db = getDb();
  return db.transaction(async (tx) => {
    const [created] = await tx
      .insert(schema.financeCategories)
      .values({
        slug: slug || `cat_${Date.now()}`,
        label: parsed.label,
        directionHint: parsed.directionHint,
        isSystem: false,
        active: true,
      })
      .returning();

    await recordAudit(
      {
        actorId: opts.actor.id,
        action: 'finance_category.create',
        entity: 'finance_categories',
        entityId: created!.id,
        afterData: created,
        ip: opts.ip,
      },
      tx
    );
    return created!;
  });
}
