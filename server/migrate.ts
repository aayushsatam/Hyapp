import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import pg from 'pg';

/**
 * Usage:
 *   npm run db:check     -> test the connection and list existing tables (read-only)
 *   npm run db:migrate   -> apply server/sql/*.sql in order (additive migrations)
 */
const url = process.env.DATABASE_URL;
if (!url || url.includes('YOUR_DB_PASSWORD')) {
  console.error('Set your real database password in .env (DATABASE_URL) first.');
  process.exit(1);
}

const client = new pg.Client({ connectionString: url, ssl: { rejectUnauthorized: false } });

async function main() {
  await client.connect();
  const mode = process.argv[2];

  if (mode === 'check') {
    const t = await client.query(
      "select table_name from information_schema.tables where table_schema='public' order by 1",
    );
    console.log('Connected. Public tables:', t.rows.map((r) => r.table_name).join(', '));
    const u = await client.query('select count(*)::int as n from public.users');
    console.log('users rows:', u.rows[0].n);
    return;
  }

  const dir = path.resolve('server/sql');
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();
  for (const f of files) {
    process.stdout.write(`Applying ${f} ... `);
    await client.query('begin');
    try {
      await client.query(fs.readFileSync(path.join(dir, f), 'utf8'));
      await client.query('commit');
      console.log('done');
    } catch (e) {
      await client.query('rollback');
      throw e;
    }
  }
}

main()
  .catch((e) => {
    console.error('Failed:', e.message);
    process.exitCode = 1;
  })
  .finally(() => client.end());
