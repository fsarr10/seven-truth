import 'dotenv/config';
import { eq } from 'drizzle-orm';
import { closePool, getDb, schema } from '../lib/db';
import { hashPassword } from '../lib/auth/password';

export async function runSeed(): Promise<{ adminCreated: boolean; adminEmail: string }> {
  const adminEmailRaw = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
  const adminPassword = process.env.SEED_ADMIN_PASSWORD;

  if (!adminEmailRaw || !adminPassword) {
    throw new Error(
      'SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD must be set in environment variables.'
    );
  }

  const db = getDb();

  return db.transaction(async (tx) => {
    // 1. Singleton settings
    await tx
      .insert(schema.appSettings)
      .values({
        id: 'default',
        companyName: 'Seven Truth',
        companyLocation: 'Thiès, Sénégal',
        openingHour: 10,
        closingHour: 19,
        closedWeekdays: [0],
        defaultDepositPercent: 50,
      })
      .onConflictDoNothing();

    // 2. Initial unique admin (created ONLY ONCE if no admin exists yet)
    const existingAdmins = await tx
      .select({ id: schema.users.id, email: schema.users.email })
      .from(schema.users)
      .where(eq(schema.users.role, 'admin'))
      .limit(1);

    let adminCreated = false;
    let adminId = existingAdmins[0]?.id;

    if (!adminId) {
      const passwordHash = await hashPassword(adminPassword);
      const [insertedAdmin] = await tx
        .insert(schema.users)
        .values({
          email: adminEmailRaw,
          name: 'Fondateur Seven Truth',
          passwordHash,
          role: 'admin',
          active: true,
        })
        .returning({ id: schema.users.id });

      adminId = insertedAdmin!.id;
      adminCreated = true;

      await tx.insert(schema.auditLog).values({
        actorId: adminId,
        action: 'user.seed_admin',
        entity: 'users',
        entityId: adminId,
        beforeData: null,
        afterData: { email: adminEmailRaw, role: 'admin' },
      });
    }

    // 3. Default rooms (3 workspaces of Seven Truth in Thiès)
    const defaultRooms = [
      {
        slug: 'studio-son',
        name: 'Studio son',
        description: 'Prise de voix, mixage, mastering et production musicale.',
        hourlyRateFcfa: 15000,
      },
      {
        slug: 'plateau-tv-podcast',
        name: 'Plateau TV / Podcast',
        description: 'Plateau multi-caméras insonorisé pour podcasts, interviews et émissions.',
        hourlyRateFcfa: 25000,
      },
      {
        slug: 'salle-shooting',
        name: 'Salle shooting',
        description: 'Cyclorama, fonds studio et éclairages pour photo & vidéo publicitaire.',
        hourlyRateFcfa: 20000,
      },
    ];

    for (const r of defaultRooms) {
      await tx.insert(schema.rooms).values(r).onConflictDoNothing();
    }

    // 4. Default packages (formules / packs)
    const existingPackages = await tx.select({ id: schema.roomPackages.id }).from(schema.roomPackages).limit(1);
    if (existingPackages.length === 0) {
      const studioRoom = await tx.query.rooms.findFirst({
        where: eq(schema.rooms.slug, 'studio-son'),
      });
      const plateauRoom = await tx.query.rooms.findFirst({
        where: eq(schema.rooms.slug, 'plateau-tv-podcast'),
      });
      const shootingRoom = await tx.query.rooms.findFirst({
        where: eq(schema.rooms.slug, 'salle-shooting'),
      });

      await tx.insert(schema.roomPackages).values([
        {
          roomId: studioRoom?.id ?? null,
          name: 'Pack Session Studio 4h',
          description: '4 heures de prise de voix + pré-mixage ingénieur son',
          durationMinutes: 240,
          priceFcfa: 50000,
        },
        {
          roomId: studioRoom?.id ?? null,
          name: 'Session Journée EP / Single 8h',
          description: '8 heures de prise voix, direction artistique et export multipiste',
          durationMinutes: 480,
          priceFcfa: 95000,
        },
        {
          roomId: plateauRoom?.id ?? null,
          name: 'Pack Podcast Épisode 2h',
          description: '2 heures plateau TV/Podcast avec 3 micros et captation vidéo',
          durationMinutes: 120,
          priceFcfa: 45000,
        },
        {
          roomId: shootingRoom?.id ?? null,
          name: 'Pack Demi-journée Shooting 4h',
          description: '4 heures salle shooting avec éclairage complet',
          durationMinutes: 240,
          priceFcfa: 70000,
        },
      ]);
    }

    // 5. Default finance categories
    const defaultCategories = [
      { slug: 'location_salle', label: 'Location salle', directionHint: 'in', isSystem: true },
      { slug: 'location_materiel', label: 'Location matériel', directionHint: 'in', isSystem: true },
      { slug: 'formation', label: 'Formation', directionHint: 'in', isSystem: false },
      { slug: 'cachet', label: 'Cachet', directionHint: 'out', isSystem: false },
      { slug: 'achat', label: 'Achat', directionHint: 'out', isSystem: false },
      { slug: 'charge_fixe', label: 'Charge fixe', directionHint: 'out', isSystem: true },
      { slug: 'publicite', label: 'Publicité', directionHint: 'out', isSystem: false },
      { slug: 'autre', label: 'Autre', directionHint: 'both', isSystem: true },
    ];

    for (const c of defaultCategories) {
      await tx.insert(schema.financeCategories).values(c).onConflictDoNothing();
    }

    // 6. Default recurring expenses templates (charges fixes récurrentes)
    const existingRecurring = await tx
      .select({ id: schema.recurringExpenses.id })
      .from(schema.recurringExpenses)
      .limit(1);

    if (existingRecurring.length === 0) {
      await tx.insert(schema.recurringExpenses).values([
        {
          label: 'Loyer local Seven Truth (Thiès)',
          amountFcfa: 150000,
          category: 'Charge fixe',
          method: 'cash',
          dayOfMonth: 5,
          active: true,
        },
        {
          label: 'Électricité Senelec',
          amountFcfa: 45000,
          category: 'Charge fixe',
          method: 'cash',
          dayOfMonth: 10,
          active: true,
        },
        {
          label: "Eau Sen'Eau",
          amountFcfa: 12000,
          category: 'Charge fixe',
          method: 'cash',
          dayOfMonth: 10,
          active: true,
        },
        {
          label: 'Fibre Wifi Studio',
          amountFcfa: 25000,
          category: 'Charge fixe',
          method: 'cash',
          dayOfMonth: 5,
          active: true,
        },
        {
          label: 'Budget Publicité mensuel',
          amountFcfa: 30000,
          category: 'Publicité',
          method: 'cash',
          dayOfMonth: 15,
          active: true,
        },
      ]);
    }

    // 7. Default public-rentable studio equipment catalog
    const existingEquipment = await tx
      .select({ id: schema.equipment.id })
      .from(schema.equipment)
      .limit(1);

    if (existingEquipment.length === 0) {
      await tx.insert(schema.equipment).values([
        {
          name: 'Sony FX3 Cinéma + Poignée XLR',
          category: 'Caméra',
          photoUrl: '/images/gear-cinema-pack.webp',
          serialNumber: 'ST-CAM-FX3-01',
          purchaseCostFcfa: 2400000,
          dailyRateFcfa: 35000,
          depositFcfa: 100000,
          status: 'available',
          publicRentable: true,
        },
        {
          name: 'Couple Micros Studio Neumann TLM 103',
          category: 'Audio',
          photoUrl: '/images/room-studio-son.webp',
          serialNumber: 'ST-AUD-TLM-02',
          purchaseCostFcfa: 1350000,
          dailyRateFcfa: 20000,
          depositFcfa: 60000,
          status: 'available',
          publicRentable: true,
        },
        {
          name: 'Projecteur Aputure LS 600d Pro + Dôme',
          category: 'Éclairage',
          photoUrl: '/images/room-salle-shooting.webp',
          serialNumber: 'ST-LGT-600D-01',
          purchaseCostFcfa: 1150000,
          dailyRateFcfa: 25000,
          depositFcfa: 75000,
          status: 'available',
          publicRentable: true,
        },
        {
          name: 'Enregistreur multipiste Zoom F8n Pro + Perche',
          category: 'Audio',
          photoUrl: '/images/room-plateau-podcast.webp',
          serialNumber: 'ST-AUD-F8N-01',
          purchaseCostFcfa: 780000,
          dailyRateFcfa: 15000,
          depositFcfa: 50000,
          status: 'available',
          publicRentable: true,
        },
      ]);
    }

    return {
      adminCreated,
      adminEmail: existingAdmins[0]?.email ?? adminEmailRaw,
    };
  });
}

if (require.main === module) {
  runSeed()
    .then(async (res) => {
      await closePool();
      process.stdout.write(
        res.adminCreated
          ? `Seed complete: initial admin created (${res.adminEmail}).\n`
          : `Seed complete: initial admin already existed (${res.adminEmail}), skipped admin creation.\n`
      );
    })
    .catch(async (err) => {
      await closePool();
      process.stderr.write(`Seed failed: ${String(err)}\n`);
      process.exit(1);
    });
}
