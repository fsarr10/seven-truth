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
import { createProject, createTask } from '@/lib/projects';
import { parseDakarDateTime } from '@/lib/format';

const ADMIN_EMAIL = 'admin@seventruth.sn';
const ADMIN_PASS = 'SevenTruthAdmin2026!';
const ROLE_PASS = 'SevenTruthRole2026!';
const VIEWPORTS = [
  { width: 375, height: 812, tag: '375w' },
  { width: 768, height: 1024, tag: '768w' },
  { width: 1440, height: 900, tag: '1440w' },
];

let cluster: LocalPgCluster;
let serverProc: ChildProcess | null = null;
let baseUrl = '';
const capturesDir = path.resolve(process.cwd(), 'docs', 'captures');

async function waitForServer(url: string, timeoutMs = 45000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${url}/login`);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error('Server did not start in time');
}

async function loginAs(page: Page, email: string, password: string) {
  await page.goto(`${baseUrl}/login`);
  await page.getByLabel('Adresse email professionnelle').fill(email);
  await page.getByLabel('Mot de passe').fill(password);
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await page.waitForURL((u) => !u.pathname.startsWith('/login'));
}

test.describe.serial('Visual regression captures (375/768/1440px) & responsive/a11y verification', () => {
  test.beforeAll(async () => {
    fs.mkdirSync(capturesDir, { recursive: true });
    cluster = await startLocalPgCluster({
      dataDir: path.resolve(process.cwd(), '.local-pg', 'visual'),
      dbName: 'seven_truth_visual',
      fresh: true,
    });

    process.env.DATABASE_URL = cluster.databaseUrl;
    process.env.NEON_WS_PROXY = cluster.wsProxy.proxyAddress;
    process.env.AUTH_SECRET = 'visual-test-strong-secret-key-2026-32chars';
    process.env.SEED_ADMIN_EMAIL = ADMIN_EMAIL;
    process.env.SEED_ADMIN_PASSWORD = ADMIN_PASS;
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

    for (const role of ['patron', 'influenceur'] as const) {
      const inv = await inviteUserByAdmin({
        actor: adminActor,
        input: { email: `${role}@seventruth.sn`, name: `Samba ${role}`, role },
      });
      const token = new URL(inv.inviteUrl).searchParams.get('token')!;
      await consumePasswordTokenAndSetPassword({
        rawToken: token,
        newPassword: ROLE_PASS,
      });
    }

    const now = new Date();
    const y = now.getUTCFullYear();
    const m = String(now.getUTCMonth() + 1).padStart(2, '0');
    await recordTransaction({
      actor: adminActor,
      input: {
        occurredAt: parseDakarDateTime(`${y}-${m}-03`, '11:00'),
        direction: 'in',
        amountFcfa: 185000,
        category: 'Location salle',
        method: 'wave',
        reference: 'WAVE-VIS-101',
        proofPending: false,
        note: 'Session EP Thiès',
      },
    });
    await recordTransaction({
      actor: adminActor,
      input: {
        occurredAt: parseDakarDateTime(`${y}-${m}-05`, '15:30'),
        direction: 'in',
        amountFcfa: 95000,
        category: 'Location salle',
        method: 'orange_money',
        reference: 'OM-VIS-102',
        proofPending: false,
        note: 'Captation Podcast Face B',
      },
    });
    await recordTransaction({
      actor: adminActor,
      input: {
        occurredAt: parseDakarDateTime(`${y}-${m}-06`, '10:00'),
        direction: 'out',
        amountFcfa: 150000,
        category: 'Charge fixe',
        method: 'cash',
        proofPending: true,
        note: 'Loyer studio Thiès',
      },
    });

    const [infUser] = await db
      .select()
      .from(schema.users)
      .where(eq(schema.users.email, 'influenceur@seventruth.sn'))
      .limit(1);

    const proj = await createProject({
      actor: { id: infUser!.id, role: 'influenceur', active: true },
      input: {
        domain: 'influence',
        title: 'Série Podcast Voix de Thiès — Saison 2',
        description: '4 épisodes tournés au Plateau B',
      },
    });
    await createTask({
      actor: { id: infUser!.id, role: 'influenceur', active: true },
      input: {
        projectId: proj.id,
        title: 'Préparer conducteur invité Épisode 1',
        assigneeId: infUser!.id,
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
        AUTH_SECRET: 'visual-test-strong-secret-key-2026-32chars',
        NEXT_PUBLIC_APP_URL: baseUrl,
        COOKIE_SECURE: 'false',
      },
      stdio: 'pipe',
    });

    await waitForServer(baseUrl);
  });

  test.afterAll(async () => {
    if (serverProc) serverProc.kill('SIGTERM');
    await closePool();
    if (cluster) await cluster.stop();
  });

  test('captures Login, Patron, Admin, and Team screens at 375/768/1440px with zero horizontal overflow', async ({
    page,
  }) => {
    test.setTimeout(120000);
    // 1. Login screen captures
    for (const vp of VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto(`${baseUrl}/login`);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 1
      );
      expect(overflow).toBe(false);
      await page.screenshot({
        path: path.join(capturesDir, `login-${vp.tag}.png`),
        fullPage: true,
      });
    }

    // 2. Dashboard Patron captures + mobile card / desktop table responsive switch
    await page.setViewportSize({ width: 1440, height: 900 });
    await loginAs(page, 'patron@seventruth.sn', ROLE_PASS);
    for (const vp of VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto(`${baseUrl}/patron`);
      await expect(page.getByTestId('patron-dashboard')).toBeVisible();
      if (vp.width === 375) {
        await expect(page.getByTestId('transactions-cards-mobile')).toBeVisible();
      } else if (vp.width === 1440) {
        await expect(page.getByTestId('transactions-table')).toBeVisible();
      }
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 1
      );
      expect(overflow).toBe(false);
      await page.screenshot({
        path: path.join(capturesDir, `dashboard-patron-${vp.tag}.png`),
        fullPage: true,
      });
    }
    await page.getByRole('button', { name: 'Déconnexion' }).click();
    await page.waitForURL('**/login');

    // 3. Dashboard Admin captures
    await page.setViewportSize({ width: 1440, height: 900 });
    await loginAs(page, ADMIN_EMAIL, ADMIN_PASS);
    for (const vp of VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto(`${baseUrl}/admin`);
      await expect(page.getByTestId('admin-dashboard')).toBeVisible();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 1
      );
      expect(overflow).toBe(false);
      await page.screenshot({
        path: path.join(capturesDir, `dashboard-admin-${vp.tag}.png`),
        fullPage: true,
      });
    }
    await page.getByRole('button', { name: 'Déconnexion' }).click();
    await page.waitForURL('**/login');

    // 4. Espace Équipe (/my) captures — zero financial figures
    await page.setViewportSize({ width: 1440, height: 900 });
    await loginAs(page, 'influenceur@seventruth.sn', ROLE_PASS);
    for (const vp of VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto(`${baseUrl}/my`);
      await expect(page.getByTestId('my-workspace')).toBeVisible();
      await expect(page.locator('main')).not.toContainText('FCFA');
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 1
      );
      expect(overflow).toBe(false);
      await page.screenshot({
        path: path.join(capturesDir, `espace-equipe-${vp.tag}.png`),
        fullPage: true,
      });
    }
  });
});
