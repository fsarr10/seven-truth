import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const targetUrl = process.argv[2] || 'http://127.0.0.1:3000/login';
const outJson = path.resolve(process.cwd(), 'docs', 'lighthouse-report.json');
fs.mkdirSync(path.dirname(outJson), { recursive: true });

execFileSync(
  'pnpm',
  [
    'dlx',
    'lighthouse',
    targetUrl,
    '--preset=desktop',
    '--chrome-flags=--headless=new --no-sandbox --disable-gpu',
    '--only-categories=performance,accessibility,best-practices',
    '--output=json',
    `--output-path=${outJson}`,
    '--quiet',
  ],
  {
    stdio: 'inherit',
    env: {
      ...process.env,
      CHROME_PATH: process.env.CHROME_PATH || '/usr/bin/google-chrome',
    },
  }
);

const report = JSON.parse(fs.readFileSync(outJson, 'utf8'));
const scores = {
  performance: Math.round((report.categories.performance?.score ?? 0) * 100),
  accessibility: Math.round((report.categories.accessibility?.score ?? 0) * 100),
  bestPractices: Math.round(
    (report.categories['best-practices']?.score ?? 0) * 100
  ),
};

process.stdout.write(`Lighthouse scores for ${targetUrl}: ${JSON.stringify(scores)}\n`);
