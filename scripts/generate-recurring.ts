import 'dotenv/config';
import { eq } from 'drizzle-orm';
import { closePool, getDb, schema } from '../lib/db';
import { generateMonthlyRecurringExpenses } from '../lib/finance';

async function main() {
  const db = getDb();
  const admins = await db
    .select({ id: schema.users.id })
    .from(schema.users)
    .where(eq(schema.users.role, 'admin'))
    .limit(1);

  if (!admins[0]) {
    throw new Error('No admin user found. Run pnpm db:seed first.');
  }

  const targetMonth = process.argv[2]; // optional YYYY-MM
  const res = await generateMonthlyRecurringExpenses({
    actorId: admins[0].id,
    month: targetMonth,
  });

  await closePool();
  process.stdout.write(
    `Recurring expenses for ${res.monthFirstDay}: ${res.generatedCount} generated, ${res.skippedCount} skipped.\n`
  );
}

main().catch(async (err) => {
  await closePool();
  process.stderr.write(`Recurring generation failed: ${String(err)}\n`);
  process.exit(1);
});
