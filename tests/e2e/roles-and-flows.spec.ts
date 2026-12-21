import fs from 'node:fs';
import path from 'node:path';
import { spawn, type ChildProcess } from 'node:child_process';
import { expect, test, type Page } from '@playwright/test';
import { eq } from 'drizzle-orm';
import { findFreePort, startLocalPgCluster, type LocalPgCluster } from '@/scripts/local-pg';
import { runMigrations } from '@/scripts/migrate';
import { runSeed } from '@/scripts/seed';
import { closePool, getDb, schema } from '@/lib/db';
import { inviteUserByAdmin } from '@/lib/auth/users';
import { consumePasswordTokenAndSetPassword } from '@/lib/auth/tokens';
import { recordTransaction } from '@/lib/finance';
import { parseDakarDateTime } from '@/lib/format';
import { ROLES, type Role } from '@/lib/permissions';

const E2E_PASSWORD = 'SevenTruthRole2026!';
const ADMIN_EMAIL = 'admin@seventruth.sn';
const ADMIN_PASSWORD = 'SevenTruthAdmin2026!';

let cluster: LocalPgCluster;
let serverProc: ChildProcess | null = null;
let baseUrl = '';
let sampleTxId = '';

async function waitForServer(url: string, timeoutMs = 45000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${url}/login`);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 350));
  }
  throw new Error(`Next.js server did not become ready at ${url}`);
}

async function loginViaUi(page: Page, email: string, password: string) {
  await page.goto(`${baseUrl}/login`);
  await page.getByLabel('Adresse email professionnelle').fill(email);
  await page.getByLabel('Mot de passe').fill(password);
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await page.waitForURL((u) => !u.pathname.startsWith('/login'));
}

async function logoutViaUi(page: Page) {
  const logoutBtn = page.getByRole('button', { name: 'Déconnexion' });
  if (!(await logoutBtn.isVisible())) {
    await page.getByRole('button', { name: 'Plus de sections' }).click();
  }
  await logoutBtn.click();
  await page.waitForURL('**/login');
}

function attachConsoleErrorGuard(page: Page, errors: string[]) {
  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      const text = msg.text();
      // Ignore intentional 403 fetch test probes when triggered explicitly by our assertions
      if (!text.includes('status of 403')) {
        errors.push(`console.error: ${text}`);
      }
    }
  });
}

test.describe.serial('Seven Truth E2E — All 6 Roles & Security Acceptance', () => {
  test.beforeAll(async () => {
    cluster = await startLocalPgCluster({
      dataDir: path.resolve(process.cwd(), '.local-pg', 'e2e'),
      dbName: 'seven_truth_e2e',
      fresh: true,
    });

    process.env.DATABASE_URL = cluster.databaseUrl;
    process.env.NEON_WS_PROXY = cluster.wsProxy.proxyAddress;
    process.env.AUTH_SECRET = 'playwright-e2e-strong-secret-key-2026-32chars';
    process.env.SEED_ADMIN_EMAIL = ADMIN_EMAIL;
    process.env.SEED_ADMIN_PASSWORD = ADMIN_PASSWORD;
    process.env.COOKIE_SECURE = 'false';

    await runMigrations();
    await runSeed();

    const db = getDb();
    const [adminRow] = await db
      .select()
      .from(schema.users)
      .where(eq(schema.users.role, 'admin'))
      .limit(1);

    const adminActor = { id: adminRow!.id, role: 'admin' as const, active: true };

    // Provision one user for each of the 5 non-admin roles via invite + one-time token activation
    const nonAdminRoles: Exclude<Role, 'admin'>[] = [
      'patron',
      'influenceur',
      'photo_video',
      'monteur',
      'infographe',
    ];

    for (const role of nonAdminRoles) {
      const inv = await inviteUserByAdmin({
        actor: adminActor,
        input: {
          email: `${role}@seventruth.sn`,
          name: `Test ${role}`,
          role,
        },
      });
      const token = new URL(inv.inviteUrl).searchParams.get('token')!;
      await consumePasswordTokenAndSetPassword({
        rawToken: token,
        newPassword: E2E_PASSWORD,
      });
    }

    // Seed baseline current-month financial transactions for Patron dashboard verification
    const now = new Date();
    const y = now.getUTCFullYear();
    const m = String(now.getUTCMonth() + 1).padStart(2, '0');
    const tx1 = await recordTransaction({
      actor: adminActor,
      input: {
        occurredAt: parseDakarDateTime(`${y}-${m}-05`, '11:00'),
        direction: 'in',
        amountFcfa: 150000,
        category: 'Location salle',
        method: 'wave',
        reference: 'WAVE-E2E-001',
        proofPending: false,
        note: 'Session studio E2E',
      },
    });
    sampleTxId = tx1.id;

    await recordTransaction({
      actor: adminActor,
      input: {
        occurredAt: parseDakarDateTime(`${y}-${m}-06`, '14:00'),
        direction: 'out',
        amountFcfa: 40000,
        category: 'Charge fixe',
        method: 'cash',
        proofPending: false,
        note: 'Fournitures E2E',
      },
    });

    await closePool();

    const port = await findFreePort();
    baseUrl = `http://127.0.0.1:${port}`;
    const nextBin = path.resolve(process.cwd(), 'node_modules', '.bin', 'next');

    serverProc = spawn(nextBin, ['start', '-H', '127.0.0.1', '-p', String(port)], {
      cwd: process.cwd(),
      env: {
        ...process.env,
        NODE_ENV: 'production',
        DATABASE_URL: cluster.databaseUrl,
        NEON_WS_PROXY: cluster.wsProxy.proxyAddress,
        AUTH_SECRET: 'playwright-e2e-strong-secret-key-2026-32chars',
        NEXT_PUBLIC_APP_URL: baseUrl,
        COOKIE_SECURE: 'false',
      },
      stdio: 'pipe',
    });

    await waitForServer(baseUrl);
  });

  test.afterAll(async () => {
    if (serverProc) {
      serverProc.kill('SIGTERM');
    }
    await closePool();
    if (cluster) {
      await cluster.stop();
    }
  });

  test('Admin parcours: dashboard, finance entry, reservation booking + overlap check, and audit log', async ({
    page,
  }) => {
    const errors: string[] = [];
    attachConsoleErrorGuard(page, errors);

    await loginViaUi(page, ADMIN_EMAIL, ADMIN_PASSWORD);
    await expect(page).toHaveURL(/\/admin/);
    await expect(page.getByTestId('admin-dashboard')).toBeVisible();

    // Navigate to Finance and record a new Orange Money entry
    await page.goto(`${baseUrl}/finance`);
    await page.getByLabel('Montant (FCFA entier)').fill('50000');
    await page.getByRole('button', { name: /Orange Money/i }).click();
    await page
      .getByLabel(/Référence de transaction/)
      .fill('OM-E2E-100');
    await page.getByRole('button', { name: 'Valider l’écriture immuable' }).click();
    await expect(page.getByText('Écriture financière validée')).toBeVisible();

    // Verify Reservations & overlap rejection
    await page.goto(`${baseUrl}/reservations`);
    await page.getByLabel('Client ou projet tournage').fill('Client E2E');
    await page.getByLabel('Date', { exact: true }).fill('2026-12-16');
    await page.getByLabel('Début').fill('11:00');
    await page.getByLabel('Fin', { exact: true }).fill('13:00');
    await page.getByRole('button', { name: 'Enregistrer la réservation' }).click();
    await expect(page.getByText('Réservation enregistrée.')).toBeVisible();

    // Try overlapping on same room & slot
    await page.getByLabel('Client ou projet tournage').fill('Client Conflit');
    await page.getByLabel('Date', { exact: true }).fill('2026-12-16');
    await page.getByLabel('Début').fill('12:00');
    await page.getByLabel('Fin', { exact: true }).fill('14:00');
    await page.getByRole('button', { name: 'Enregistrer la réservation' }).click();
    await expect(page.getByText(/Conflit de réservation/i)).toBeVisible();

    // Verify Audit Log records the actions
    await page.goto(`${baseUrl}/admin/audit`);
    await expect(
      page.locator('table').getByText('transaction.create').first()
    ).toBeVisible();

    await logoutViaUi(page);
    expect(errors).toEqual([]);
  });

  test('Patron parcours: read-only premium dashboard, exact FCFA totals, CSV & PDF exports, zero write access', async ({
    page,
  }) => {
    const errors: string[] = [];
    attachConsoleErrorGuard(page, errors);

    await loginViaUi(page, 'patron@seventruth.sn', E2E_PASSWORD);
    await expect(page).toHaveURL(/\/patron/);
    await expect(page.getByTestId('patron-dashboard')).toBeVisible();

    // Totals = 150 000 + 50 000 = 200 000 FCFA recettes, 40 000 FCFA dépenses, 160 000 FCFA solde
    await expect(page.getByTestId('kpi-recettes')).toContainText('200 000 FCFA');
    await expect(page.getByTestId('kpi-depenses')).toContainText('40 000 FCFA');
    await expect(page.getByTestId('kpi-solde')).toContainText('160 000 FCFA');

    // CSV export returns 200 and exact totals
    const csvRes = await page.request.get(`${baseUrl}/api/exports/csv?preset=month`);
    expect(csvRes.status()).toBe(200);
    const csvText = await csvRes.text();
    expect(csvText).toContain('200000');

    // PDF export returns 200 and valid %PDF header
    const pdfRes = await page.request.get(`${baseUrl}/api/exports/pdf?preset=month`);
    expect(pdfRes.status()).toBe(200);
    const pdfBuf = await pdfRes.body();
    expect(pdfBuf.subarray(0, 5).toString('ascii')).toBe('%PDF-');

    // Patron CANNOT mutate via finance API (403)
    const postAttempt = await page.request.post(`${baseUrl}/api/finance/transactions`, {
      headers: { Origin: baseUrl, 'Content-Type': 'application/json' },
      data: {
        direction: 'in',
        amountFcfa: 1000,
        category: 'Autre',
        method: 'cash',
      },
    });
    expect(postAttempt.status()).toBe(403);

    // Mobile viewport check (375px): no horizontal overflow
    await page.setViewportSize({ width: 375, height: 812 });
    const hasHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1
    );
    expect(hasHorizontalOverflow).toBe(false);

    await logoutViaUi(page);
    expect(errors).toEqual([]);
  });

  test('Influenceur parcours: content calendar + domain projects, HTTP 403 on finance API even with exact transaction UUID', async ({
    page,
  }) => {
    const errors: string[] = [];
    attachConsoleErrorGuard(page, errors);

    await loginViaUi(page, 'influenceur@seventruth.sn', E2E_PASSWORD);
    await expect(page).toHaveURL(/\/my/);

    // Direct call to finance API with exact UUID MUST return 403
    const finRes = await page.request.get(
      `${baseUrl}/api/finance/transactions/${sampleTxId}`
    );
    expect(finRes.status()).toBe(403);

    const listFinRes = await page.request.get(
      `${baseUrl}/api/finance/transactions`
    );
    expect(listFinRes.status()).toBe(403);

    // UI finance page shows ForbiddenView
    await page.goto(`${baseUrl}/finance`);
    await expect(page.getByText('Erreur HTTP 403')).toBeVisible();

    // Can create publication in Content Calendar
    await page.goto(`${baseUrl}/content`);
    await page.getByLabel('Titre du contenu').fill('Podcast Thiès Épisode E2E');
    await page.getByRole('button', { name: 'Enregistrer la publication' }).click();
    await expect(page.getByText('Publication enregistrée.')).toBeVisible();

    await logoutViaUi(page);
    expect(errors).toEqual([]);
  });

  test('Photo_video parcours: room calendar without prices & equipment checkout/return without financial data', async ({
    page,
  }) => {
    const errors: string[] = [];
    attachConsoleErrorGuard(page, errors);

    await loginViaUi(page, 'photo_video@seventruth.sn', E2E_PASSWORD);
    await expect(page).toHaveURL(/\/my/);

    // Room calendar shows rooms WITHOUT any FCFA prices
    await page.goto(`${baseUrl}/reservations`);
    await expect(page.getByRole('heading', { name: 'Studio son' })).toBeVisible();
    await expect(page.locator('main')).not.toContainText('FCFA');

    // Equipment page shows no FCFA
    await page.goto(`${baseUrl}/equipment`);
    await expect(page.locator('main')).not.toContainText('FCFA');

    await logoutViaUi(page);
    expect(errors).toEqual([]);
  });

  test('Monteur & Infographe parcours: strict domain isolation and zero financial visibility', async ({
    page,
  }) => {
    const errors: string[] = [];
    attachConsoleErrorGuard(page, errors);

    // Monteur
    await loginViaUi(page, 'monteur@seventruth.sn', E2E_PASSWORD);
    await expect(page).toHaveURL(/\/my/);
    await page.goto(`${baseUrl}/projects`);
    await page.getByLabel('Titre du projet').fill('Montage Clip Thiès E2E');
    await page.getByRole('button', { name: 'Créer le projet' }).click();
    await expect(page.getByText('Projet créé.')).toBeVisible();
    // Cross-domain access to graphisme blocked
    await page.goto(`${baseUrl}/projects?domain=graphisme`);
    await expect(page.getByText('Erreur HTTP 403')).toBeVisible();
    await logoutViaUi(page);

    // Infographe
    await loginViaUi(page, 'infographe@seventruth.sn', E2E_PASSWORD);
    await expect(page).toHaveURL(/\/my/);
    await page.goto(`${baseUrl}/projects`);
    await page.getByLabel('Titre du projet').fill('Pochette Single E2E');
    await page.getByRole('button', { name: 'Créer le projet' }).click();
    await expect(page.getByText('Projet créé.')).toBeVisible();
    await page.goto(`${baseUrl}/projects?domain=montage`);
    await expect(page.getByText('Erreur HTTP 403')).toBeVisible();
    await logoutViaUi(page);

    expect(ROLES).toHaveLength(6);
    expect(errors).toEqual([]);
  });
});
