import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { eq, sql } from 'drizzle-orm';
import { startLocalPgCluster, type LocalPgCluster } from '@/scripts/local-pg';
import { runMigrations } from '@/scripts/migrate';
import { runSeed } from '@/scripts/seed';
import { closePool, getDb, getPool, schema } from '@/lib/db';
import { ForbiddenError } from '@/lib/permissions';
import { parseDakarDateTime, resolvePeriod } from '@/lib/format';
import {
  closeMonthByAdmin,
  generateMonthlyRecurringExpenses,
  getPeriodFinancialReport,
  recordTransaction,
  reverseTransaction,
} from '@/lib/finance';
import {
  createReservation,
  listReservationsInWindow,
  updateReservationStatus,
} from '@/lib/reservations';
import {
  checkoutEquipment,
  returnEquipment,
  submitMonthlyInventoryAudit,
  upsertEquipmentByAdmin,
} from '@/lib/equipment';
import { createProject, createTask, listProjectsForUser } from '@/lib/projects';
import { getPatronPeriodBundle } from '@/lib/patron-report';
import { buildTransactionsCsv } from '@/lib/exports/csv';
import { renderPatronPeriodPdf } from '@/lib/exports/pdf';
import {
  AccountLockedError,
  authenticateCredentials,
} from '@/lib/auth/credentials';
import {
  changeUserRoleByAdmin,
  inviteUserByAdmin,
  setUserActiveByAdmin,
} from '@/lib/auth/users';
import { consumePasswordTokenAndSetPassword } from '@/lib/auth/tokens';

describe('Seven Truth Neon Pool database constraints, triggers, accounting & RBAC invariants', () => {
  let cluster: LocalPgCluster;
  let adminUser: { id: string; role: 'admin'; active: boolean };
  let patronUser: { id: string; role: 'patron'; active: boolean };
  let influenceurUser: { id: string; role: 'influenceur'; active: boolean };
  let photoVideoUser: { id: string; role: 'photo_video'; active: boolean };
  let monteurUser: { id: string; role: 'monteur'; active: boolean };

  beforeAll(async () => {
    cluster = await startLocalPgCluster({
      dataDir: path.resolve(process.cwd(), '.local-pg', 'vitest-db'),
      dbName: 'seven_truth_test',
      fresh: true,
    });
    process.env.DATABASE_URL = cluster.databaseUrl;
    process.env.NEON_WS_PROXY = cluster.wsProxy.proxyAddress;
    process.env.AUTH_SECRET = 'vitest-strong-32-character-secret-key-2026';
    process.env.SEED_ADMIN_EMAIL = 'admin@seventruth.sn';
    process.env.SEED_ADMIN_PASSWORD = 'AdminPassword2026!';

    await runMigrations();
    await runSeed();

    const db = getDb();
    const [adminRow] = await db
      .select()
      .from(schema.users)
      .where(eq(schema.users.role, 'admin'))
      .limit(1);

    adminUser = { id: adminRow!.id, role: 'admin', active: true };

    // Invite team members via official admin flow
    const patronInv = await inviteUserByAdmin({
      actor: adminUser,
      input: { email: 'patron@seventruth.sn', name: 'Patron Seven Truth', role: 'patron' },
    });
    const infInv = await inviteUserByAdmin({
      actor: adminUser,
      input: { email: 'inf@seventruth.sn', name: 'Awa Influence', role: 'influenceur' },
    });
    const pvInv = await inviteUserByAdmin({
      actor: adminUser,
      input: { email: 'pv@seventruth.sn', name: 'Moussa Caméra', role: 'photo_video' },
    });
    const monInv = await inviteUserByAdmin({
      actor: adminUser,
      input: { email: 'monteur@seventruth.sn', name: 'Ibra Montage', role: 'monteur' },
    });

    patronUser = { id: patronInv.user.id, role: 'patron', active: true };
    influenceurUser = { id: infInv.user.id, role: 'influenceur', active: true };
    photoVideoUser = { id: pvInv.user.id, role: 'photo_video', active: true };
    monteurUser = { id: monInv.user.id, role: 'monteur', active: true };

    // Activate invited user's password via the one-time token
    const tokenParam = new URL(infInv.inviteUrl).searchParams.get('token')!;
    await consumePasswordTokenAndSetPassword({
      rawToken: tokenParam,
      newPassword: 'InfluencePassword2026!',
    });
  });

  afterAll(async () => {
    await closePool();
    if (cluster) {
      await cluster.stop();
    }
  });

  it('rejects direct SQL UPDATE and DELETE on transactions and audit_log via PostgreSQL triggers', async () => {
    const tx = await recordTransaction({
      actor: adminUser,
      input: {
        occurredAt: parseDakarDateTime('2026-12-02', '11:00'),
        direction: 'in',
        amountFcfa: 100000,
        category: 'Formation',
        method: 'wave',
        reference: 'WAVE-IMMUTABLE-001',
        proofPending: false,
        note: 'Inscription masterclass son',
      },
    });

    const pool = getPool();
    await expect(
      pool.query('UPDATE transactions SET amount_fcfa = 1 WHERE id = $1', [tx.id])
    ).rejects.toThrow(/lecture seule/i);

    await expect(
      pool.query('DELETE FROM transactions WHERE id = $1', [tx.id])
    ).rejects.toThrow(/lecture seule/i);

    await expect(
      pool.query('DELETE FROM audit_log')
    ).rejects.toThrow(/lecture seule/i);
  });

  it('enforces Wave/Orange Money reference uniqueness and supports accounting reversal (reverses_id)', async () => {
    const first = await recordTransaction({
      actor: adminUser,
      input: {
        occurredAt: parseDakarDateTime('2026-12-03', '15:00'),
        direction: 'in',
        amountFcfa: 45000,
        category: 'Location salle',
        method: 'wave',
        reference: 'WAVE-UNIQUE-777',
        proofPending: false,
      },
    });

    // Duplicate Wave reference rejected
    await expect(
      recordTransaction({
        actor: adminUser,
        input: {
          occurredAt: parseDakarDateTime('2026-12-03', '16:00'),
          direction: 'in',
          amountFcfa: 20000,
          category: 'Location salle',
          method: 'wave',
          reference: 'WAVE-UNIQUE-777',
          proofPending: false,
        },
      })
    ).rejects.toThrow(/déjà été utilisée/i);

    // Accounting reversal succeeds and references original
    const rev = await reverseTransaction({
      actor: adminUser,
      input: {
        transactionId: first.id,
        reason: 'Erreur de saisie du montant client',
        occurredAt: parseDakarDateTime('2026-12-03', '16:30'),
      },
    });
    expect(rev.reversesId).toBe(first.id);
    expect(rev.direction).toBe('out');
    expect(rev.amountFcfa).toBe(45000);

    // Cannot reverse the same transaction twice
    await expect(
      reverseTransaction({
        actor: adminUser,
        input: {
          transactionId: first.id,
          reason: 'Tentative en double',
        },
      })
    ).rejects.toThrow(/déjà fait l’objet d’une annulation/i);
  });

  it('blocks any new transaction in a closed month (both via server logic and direct SQL trigger)', async () => {
    await closeMonthByAdmin({
      actor: adminUser,
      input: { month: '2026-10', note: 'Clôture comptable octobre 2026' },
    });

    await expect(
      recordTransaction({
        actor: adminUser,
        input: {
          occurredAt: parseDakarDateTime('2026-10-15', '12:00'),
          direction: 'out',
          amountFcfa: 15000,
          category: 'Achat',
          method: 'cash',
          proofPending: false,
        },
      })
    ).rejects.toThrow(/clôturé/i);

    // Direct SQL insert bypassing application layer MUST ALSO be blocked by Postgres trigger
    const pool = getPool();
    await expect(
      pool.query(
        `INSERT INTO transactions (occurred_at, direction, amount_fcfa, category, method, recorded_by)
         VALUES ('2026-10-20T10:00:00Z', 'in', 10000, 'Autre', 'cash', $1)`,
        [adminUser.id]
      )
    ).rejects.toThrow(/clôturé/i);
  });

  it('prevents overlapping reservations on the same room via GiST exclusion and emits refund on cancellation after deposit', async () => {
    const db = getDb();
    const [studio] = await db
      .select()
      .from(schema.rooms)
      .where(eq(schema.rooms.slug, 'studio-son'))
      .limit(1);

    const booking = await createReservation({
      actor: adminUser,
      input: {
        roomId: studio!.id,
        clientName: 'Artiste Thiès Records',
        clientPhone: '+221770001122',
        startsAt: parseDakarDateTime('2026-12-15', '11:00'),
        endsAt: parseDakarDateTime('2026-12-15', '15:00'),
        status: 'confirmed',
        collectDepositNow: true,
        depositMethod: 'orange_money',
        depositReference: 'OM-RES-2026-01',
      },
    });

    // 4h * 15 000 = 60 000 FCFA, 50% deposit = 30 000 FCFA
    expect(booking.totalFcfa).toBe(60000);
    expect(booking.depositFcfa).toBe(30000);

    // Overlapping reservation 13:00-16:00 on same room MUST fail
    await expect(
      createReservation({
        actor: adminUser,
        input: {
          roomId: studio!.id,
          clientName: 'Autre Client Conflit',
          startsAt: parseDakarDateTime('2026-12-15', '13:00'),
          endsAt: parseDakarDateTime('2026-12-15', '16:00'),
          status: 'pending',
          collectDepositNow: false,
          depositMethod: 'cash',
        },
      })
    ).rejects.toThrow(/Conflit de réservation/i);

    // Direct SQL overlapping insert MUST also be rejected by PostgreSQL GiST exclusion constraint
    const pool = getPool();
    await expect(
      pool.query(
        `INSERT INTO reservations (room_id, client_name, starts_at, ends_at, period, status, total_fcfa, deposit_fcfa)
         VALUES ($1, 'SQL Overlap', '2026-12-15T14:00:00Z', '2026-12-15T17:00:00Z',
                 '[2026-12-15T14:00:00Z,2026-12-15T17:00:00Z)', 'pending', 45000, 0)`,
        [studio!.id]
      )
    ).rejects.toThrow(/reservations_no_overlap/);

    // Photo_video reads the reservation window WITHOUT any financial fields
    const pvList = await listReservationsInWindow(photoVideoUser, {
      from: parseDakarDateTime('2026-12-15', '00:00'),
      to: parseDakarDateTime('2026-12-16', '00:00'),
    });
    expect(pvList.length).toBe(1);
    expect(pvList[0]).not.toHaveProperty('totalFcfa');
    expect(pvList[0]).not.toHaveProperty('depositFcfa');

    // Cancel after deposit -> generates automatic refund transaction of 30 000 FCFA
    await updateReservationStatus({
      actor: adminUser,
      input: {
        reservationId: booking.id,
        status: 'cancelled',
        refundMethod: 'orange_money',
        refundReference: 'OM-REFUND-2026-01',
        reason: 'Report session artiste',
      },
    });

    const linkedTxs = await db
      .select()
      .from(schema.transactions)
      .where(eq(schema.transactions.reservationId, booking.id));
    expect(linkedTxs).toHaveLength(2);
    expect(linkedTxs.find((t) => t.direction === 'out')?.amountFcfa).toBe(30000);
  });

  it('enforces equipment deposit withholding justification, monthly inventory audits, and idempotent recurring charges', async () => {
    const cam = await upsertEquipmentByAdmin({
      actor: adminUser,
      input: {
        name: 'Sony FX3 Cinéma',
        category: 'Caméra',
        serialNumber: 'SN-FX3-9981',
        purchaseCostFcfa: 2400000,
        dailyRateFcfa: 35000,
        depositFcfa: 100000,
        isConsumable: false,
        quantity: 1,
        minQuantity: 1,
        status: 'available',
      },
    });

    const rental = await checkoutEquipment({
      actor: adminUser,
      input: {
        equipmentId: cam.id,
        renterName: 'Production Clip Dakar',
        outAt: parseDakarDateTime('2026-12-05', '10:00'),
        dueAt: parseDakarDateTime('2026-12-07', '18:00'),
        outCondition: 'Parfait état, batterie chargée',
        collectDepositFcfa: 100000,
        rentalFeeFcfa: 70000,
        paymentMethod: 'cash',
      },
    });

    // Withholding deposit WITHOUT reason must fail
    await expect(
      returnEquipment({
        actor: adminUser,
        input: {
          rentalId: rental.id,
          returnCondition: 'Cache objectif rayé',
          nextEquipmentStatus: 'available',
          depositWithheldFcfa: 15000,
          withheldReason: '',
        },
      })
    ).rejects.toThrow(/justifiée/i);

    // Return WITH valid justification refunds 85 000 FCFA
    const returned = await returnEquipment({
      actor: adminUser,
      input: {
        rentalId: rental.id,
        returnedAt: parseDakarDateTime('2026-12-07', '17:00'),
        returnCondition: 'Cache objectif remplacé',
        nextEquipmentStatus: 'available',
        depositWithheldFcfa: 15000,
        withheldReason: 'Remplacement cache objectif endommagé',
        refundDepositNow: true,
        refundMethod: 'cash',
      },
    });
    expect(returned.depositSettled).toBe(true);

    // Monthly inventory audit records discrepancy
    const auditRes = await submitMonthlyInventoryAudit({
      actor: adminUser,
      input: {
        month: '2026-12',
        notes: 'Inventaire mensuel décembre',
        items: [
          {
            equipmentId: cam.id,
            observedStatus: 'maintenance',
            observedQuantity: 1,
            discrepancyNote: 'Nettoyage capteur programmé',
          },
        ],
      },
    });
    expect(auditRes.discrepanciesCount).toBe(1);

    // Idempotent recurring charges generation for 2026-12
    const firstGen = await generateMonthlyRecurringExpenses({
      actorId: adminUser.id,
      month: '2026-12',
    });
    expect(firstGen.generatedCount).toBe(5); // Loyer 150k + Senelec + Sen'Eau + Wifi + Pub
    const secondGen = await generateMonthlyRecurringExpenses({
      actorId: adminUser.id,
      month: '2026-12',
    });
    expect(secondGen.generatedCount).toBe(0);
    expect(secondGen.skippedCount).toBe(5);
  });

  it('guarantees Patron dashboard totals equal exact sum of period transactions and exports valid CSV & PDF', async () => {
    const period = resolvePeriod('month', new Date('2026-12-14T10:00:00Z'));
    const bundle = await getPatronPeriodBundle(patronUser, period);

    const db = getDb();
    const [rawSums] = await db
      .select({
        sumIn: sql<number>`COALESCE(SUM(CASE WHEN direction = 'in' THEN amount_fcfa ELSE 0 END), 0)::int`,
        sumOut: sql<number>`COALESCE(SUM(CASE WHEN direction = 'out' THEN amount_fcfa ELSE 0 END), 0)::int`,
      })
      .from(schema.transactions)
      .where(
        sql`${schema.transactions.occurredAt} >= ${period.from} AND ${schema.transactions.occurredAt} < ${period.to}`
      );

    expect(bundle.finance.totalInFcfa).toBe(rawSums!.sumIn);
    expect(bundle.finance.totalOutFcfa).toBe(rawSums!.sumOut);
    expect(bundle.finance.netBalanceFcfa).toBe(rawSums!.sumIn - rawSums!.sumOut);

    const sumByMethod = bundle.finance.byMethod.reduce(
      (acc, m) => acc + m.amountFcfa,
      0
    );
    expect(sumByMethod).toBe(bundle.finance.totalInFcfa);

    // CSV & PDF exports
    const csv = buildTransactionsCsv(bundle.finance);
    expect(csv).toContain('TOTAL RECETTES (FCFA)');
    expect(csv).toContain(String(bundle.finance.totalInFcfa));

    const pdfBuf = await renderPatronPeriodPdf(bundle);
    expect(pdfBuf.subarray(0, 5).toString('ascii')).toBe('%PDF-');
    expect(pdfBuf.length).toBeGreaterThan(1000);
  });

  it('enforces server-side 403 for influenceur on finance, patron read-only, domain isolation, 5-attempt lockout, self-demotion guard, and immediate session revocation', async () => {
    const period = resolvePeriod('month', new Date('2026-12-14T10:00:00Z'));

    // Influenceur calling finance -> 403 ForbiddenError
    await expect(
      getPeriodFinancialReport(influenceurUser, period)
    ).rejects.toThrow(ForbiddenError);

    // Patron attempting any mutation -> 403 ForbiddenError
    await expect(
      recordTransaction({
        actor: patronUser,
        input: {
          direction: 'in',
          amountFcfa: 5000,
          category: 'Autre',
          method: 'cash',
          proofPending: false,
        },
      })
    ).rejects.toThrow(ForbiddenError);

    // Monteur creates montage project, cannot create or read influence project
    const montageProj = await createProject({
      actor: monteurUser,
      input: {
        domain: 'montage',
        title: 'Montage Podcast Épisode 12',
        budgetFcfa: 999999, // silently ignored & stripped for non-finance role
      },
    });
    expect(montageProj).not.toHaveProperty('budgetFcfa');

    await createTask({
      actor: monteurUser,
      input: {
        projectId: montageProj.id,
        title: 'Étalonnage multicam',
      },
    });

    await expect(
      createProject({
        actor: monteurUser,
        input: { domain: 'influence', title: 'Intrusion domaine' },
      })
    ).rejects.toThrow(ForbiddenError);

    await expect(
      listProjectsForUser(monteurUser, 'influence')
    ).rejects.toThrow(ForbiddenError);

    // Admin self-demotion & self-deactivation guardrails
    await expect(
      changeUserRoleByAdmin({
        actor: adminUser,
        input: { userId: adminUser.id, role: 'patron' },
      })
    ).rejects.toThrow(ForbiddenError);

    await expect(
      setUserActiveByAdmin({
        actor: adminUser,
        input: { userId: adminUser.id, active: false },
      })
    ).rejects.toThrow(ForbiddenError);

    // 5 failed logins lock account for 15 minutes
    for (let i = 1; i <= 4; i += 1) {
      const res = await authenticateCredentials(
        'inf@seventruth.sn',
        'WrongPassword!',
        '127.0.0.1'
      );
      expect(res).toBeNull();
    }
    await expect(
      authenticateCredentials('inf@seventruth.sn', 'WrongPassword!', '127.0.0.1')
    ).rejects.toThrow(AccountLockedError);

    // Even with the right password immediately after, account remains locked
    await expect(
      authenticateCredentials(
        'inf@seventruth.sn',
        'InfluencePassword2026!',
        '127.0.0.1'
      )
    ).rejects.toThrow(AccountLockedError);

    // Deactivating a user deletes their database sessions immediately
    const db = getDb();
    await db.insert(schema.sessions).values({
      sessionToken: 'active-test-session-token',
      userId: monteurUser.id,
      expires: new Date(Date.now() + 3600_000),
    });

    await setUserActiveByAdmin({
      actor: adminUser,
      input: { userId: monteurUser.id, active: false },
    });

    const remainingSessions = await db
      .select()
      .from(schema.sessions)
      .where(eq(schema.sessions.userId, monteurUser.id));
    expect(remainingSessions).toHaveLength(0);
  });
});
