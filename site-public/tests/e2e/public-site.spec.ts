import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { spawn, type ChildProcess } from 'node:child_process';
import { expect, test } from '@playwright/test';

let serverProc: ChildProcess | null = null;
let baseUrl = '';
const capturesDir = path.resolve(__dirname, '../../docs/captures');

function findFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      if (!addr || typeof addr === 'string') {
        srv.close();
        reject(new Error('No port'));
        return;
      }
      const p = addr.port;
      srv.close(() => resolve(p));
    });
  });
}

async function waitForReady(url: string, timeoutMs = 40000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`Public server did not start at ${url}`);
}

test.describe.serial('Seven Truth Public Site — Editorial Red & White + 3D Scroll', () => {
  test.beforeAll(async () => {
    fs.mkdirSync(capturesDir, { recursive: true });
    const port = await findFreePort();
    baseUrl = `http://127.0.0.1:${port}`;
    const nextBin = path.resolve(__dirname, '../../node_modules/.bin/next');

    serverProc = spawn(nextBin, ['start', '-H', '127.0.0.1', '-p', String(port)], {
      cwd: path.resolve(__dirname, '../..'),
      env: { ...process.env, NODE_ENV: 'production' },
      stdio: 'pipe',
    });

    await waitForReady(baseUrl);
  });

  test.afterAll(async () => {
    if (serverProc) serverProc.kill('SIGTERM');
  });

  test('10 sections, strict copy rules (no em-dash, no invented prices), WhatsApp disabled, quote prefill & SEO', async ({
    page,
  }) => {
    test.setTimeout(120000);
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
    });

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(baseUrl);

    // 1. Single H1, immediate visibility, badge & CTA
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(
      page.getByText('Seven Truth Entertainment · Thiès')
    ).toBeVisible();
    await expect(page.getByTestId('hero-contact-cta')).toBeVisible();

    // 2. Strict copy rules: NO em-dashes or double-hyphens, NO invented prices
    const bodyText = await page.locator('body').innerText();
    expect(bodyText).not.toContain('—');
    expect(bodyText).not.toContain('--');
    expect(bodyText).not.toMatch(/\d+\s*FCFA/);

    // 3. Metrics tiles show real Seven Truth Entertainment figures
    await expect(page.getByTestId('metric-tile-projects')).toContainText('2019');

    // 4. Services accordion switches active service
    const secondService = page.getByRole('button', {
      name: /Montage et post-production/i,
    });
    await secondService.click();
    await expect(secondService).toHaveAttribute('aria-expanded', 'true');

    // 5. Testimonials: omitted completely until real testimonials exist
    await expect(page.getByLabel('Témoignages clients')).toHaveCount(0);

    // 6. Equipment filter & quote button pre-fills contact form
    await page.getByRole('tab', { name: 'Son', exact: true }).click();
    await expect(
      page.getByText('Couple microphones électrostatiques studio')
    ).toBeVisible();
    await page.getByRole('button', { name: 'Demander un devis' }).first().click();
    await expect(page.locator('#ct-type')).toHaveValue('Location de matériel');
    await expect(page.locator('#ct-msg')).toHaveValue(
      /Couple microphones électrostatiques studio/
    );

    // 7B. Seven Truth Digital & Senludo block
    await expect(
      page.getByRole('heading', { name: 'Seven Truth Digital' })
    ).toBeVisible();
    await expect(page.getByTestId('senludo-block')).toBeVisible();
    await expect(page.getByTestId('senludo-appstore-btn')).toBeDisabled();
    await expect(page.getByTestId('senludo-play-btn')).toBeDisabled();

    // 7. FAQ single-open accordion
    const faq2 = page.getByRole('button', {
      name: /L’équipe se déplace-t-elle sur site/i,
    });
    await faq2.click();
    await expect(faq2).toHaveAttribute('aria-expanded', 'true');

    // 8. WhatsApp button is active with official number
    await expect(page.getByTestId('whatsapp-cta-btn')).toHaveAttribute(
      'href',
      'https://wa.me/221765893128'
    );

    // 9. Contact form submission with explicit consent
    await page.locator('#ct-name').fill('Aminata Ndiaye');
    await page.locator('#ct-phone').fill('+221 77 123 45 67');
    await page.locator('input[name="consent"]').check();
    await page.getByTestId('contact-submit-btn').click();
    await expect(page.getByTestId('contact-confirmation')).toBeVisible();

    // 10. Mentions légales & SEO endpoints
    await page
      .getByRole('link', { name: /Mentions légales et politique de confidentialité/i })
      .click();
    await page.waitForURL('**/mentions-legales');
    await expect(page.getByText('Seven Truth Digital')).toBeVisible();

    const sitemapRes = await page.request.get(`${baseUrl}/sitemap.xml`);
    expect(sitemapRes.status()).toBe(200);
    const robotsRes = await page.request.get(`${baseUrl}/robots.txt`);
    expect(robotsRes.status()).toBe(200);
    const ogRes = await page.request.get(`${baseUrl}/opengraph-image`);
    expect(ogRes.status()).toBe(200);

    expect(errors).toEqual([]);
  });

  test('visual captures at 375, 768, 1024, and 1440 px with zero horizontal overflow', async ({
    page,
  }) => {
    test.setTimeout(240000);
    const widths = [375, 768, 1024, 1440];
    for (const width of widths) {
      await page.setViewportSize({
        width,
        height: width < 768 ? 812 : 900,
      });
      await page.goto(baseUrl);
      await page.evaluate(async () => {
        for (let y = 0; y <= document.body.scrollHeight; y += 800) {
          window.scrollTo(0, y);
          await new Promise((r) => setTimeout(r, 40));
        }
        window.scrollTo(0, 0);
      });
      await page.waitForTimeout(300);

      const hasOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 1
      );
      expect(hasOverflow).toBe(false);

      await page.screenshot({
        path: path.join(capturesDir, `site-public-${width}w.png`),
        fullPage: true,
        animations: 'disabled',
      });

      if (width === 375 || width === 1440) {
        await page
          .locator('#digital')
          .screenshot({
            path: path.join(capturesDir, `digital-${width}w.png`),
            animations: 'disabled',
          });
      }
    }
  });

  test('prefers-reduced-motion: complete, readable, and animations disabled', async ({
    browser,
  }) => {
    const context = await browser.newContext({
      reducedMotion: 'reduce',
      viewport: { width: 1280, height: 800 },
    });
    const page = await context.newPage();
    await page.goto(baseUrl);

    await expect(page.locator('h1')).toBeVisible();
    await expect(page.locator('canvas')).toHaveCount(0);
    await context.close();
  });

  test('works completely with JavaScript disabled (SSR content + native contact POST)', async ({
    browser,
  }) => {
    const context = await browser.newContext({
      javaScriptEnabled: false,
      viewport: { width: 375, height: 812 },
    });
    const page = await context.newPage();
    await page.goto(baseUrl);

    await expect(page.locator('h1')).toBeVisible();
    await expect(page.getByText('Tournage et photo').first()).toBeVisible();

    const formPost = await page.request.post(`${baseUrl}/api/contact`, {
      form: {
        name: 'Client Sans JS',
        phone: '+221779998877',
        projectType: 'Tournage et photo',
        message: 'Demande de test sans JavaScript',
        consent: 'on',
      },
      maxRedirects: 0,
    });
    expect(formPost.status()).toBe(303);
    expect(formPost.headers()['location']).toContain('contactSent=ST-');

    await context.close();
  });
});
