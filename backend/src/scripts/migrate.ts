/**
 * Database bootstrap, seed, and interactive admin creation runner.
 *
 * Run inside the deployed backend container:
 *   npm run db:schema   # drops & recreates tables (fresh setup only)
 *   npm run db:seed     # seeds catalog structure, CMS sections, FAQs & prompts for admin credentials
 *   npm run db:admin    # creates or updates an admin user interactively (or via ADMIN_EMAIL / ADMIN_PASSWORD)
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import bcrypt from 'bcryptjs';
import { pool } from '../config/db.js';
import { isValidEmail } from '../utils/validation.js';

const args = process.argv.slice(2);
const wantSchema = args.includes('--schema');
const wantSeed = args.includes('--seed');
const wantAdmin = args.includes('--admin');
const acknowledged = args.includes('--i-know-this-drops-tables');

function fail(message: string): never {
  console.error(`✖ ${message}`);
  process.exit(1);
}

async function runSqlFile(label: string, file: string): Promise<void> {
  const full = path.resolve(process.cwd(), 'src', 'database', file);
  let sql: string;
  try {
    sql = readFileSync(full, 'utf8');
  } catch {
    fail(`Could not read ${full}`);
  }

  console.log(`→ Applying ${label} (${file}) ...`);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(sql);
    await client.query('COMMIT');
    console.log(`✔ ${label} applied`);
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

async function promptHidden(rl: readline.Interface, promptText: string): Promise<string> {
  if (!input.isTTY || !output.isTTY) {
    return (await rl.question(promptText)).trim();
  }

  return await new Promise<string>((resolve) => {
    const stdin = input;
    output.write(promptText);
    const onData = (charBuf: Buffer) => {
      const ch = charBuf.toString('utf8');
      if (ch === '\n' || ch === '\r' || ch === '\u0004') {
        stdin.setRawMode?.(false);
        stdin.pause();
        stdin.removeListener('data', onData);
        output.write('\n');
        resolve(password);
      } else if (ch === '\u0003') {
        stdin.setRawMode?.(false);
        process.exit(1);
      } else if (ch === '\u007f' || ch === '\b') {
        password = password.slice(0, -1);
      } else {
        password += ch;
      }
    };
    let password = '';
    rl.pause();
    stdin.setRawMode?.(true);
    stdin.resume();
    stdin.on('data', onData);
  });
}

async function ensureAdminInteractive(requireIfMissingOnly = false): Promise<void> {
  if (requireIfMissingOnly) {
    const existing = await pool.query(`SELECT COUNT(*)::int AS cnt FROM users WHERE role = 'admin'`);
    if (Number(existing.rows[0]?.cnt || 0) > 0) {
      console.log('✔ Admin user already exists (run `npm run db:admin` anytime to create/update one)');
      return;
    }
  }

  let name = (process.env.ADMIN_NAME || '').trim();
  let email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  let password = process.env.ADMIN_PASSWORD || '';

  if (!email || !password) {
    if (!input.isTTY) {
      console.log(
        'ℹ No interactive TTY and ADMIN_EMAIL/ADMIN_PASSWORD not set. Run `npm run db:admin` interactively to create your admin login.'
      );
      return;
    }

    const rl = readline.createInterface({ input, output });
    try {
      console.log('\n── Create / Update Admin Account ──');
      if (!name) {
        const enteredName = await rl.question('Admin Name [Store Admin]: ');
        name = enteredName.trim() || 'Store Admin';
      }
      while (!email || !isValidEmail(email)) {
        email = (await rl.question('Admin Email: ')).trim().toLowerCase();
        if (!isValidEmail(email)) {
          console.log('  Please enter a valid email address.');
        }
      }
      while (!password || password.length < 8) {
        password = await promptHidden(rl, 'Admin Password (min 8 chars): ');
        if (password.length < 8) {
          console.log('  Password must be at least 8 characters.');
        }
      }
    } finally {
      rl.close();
    }
  } else {
    if (!name) name = 'Store Admin';
    if (!isValidEmail(email)) fail('ADMIN_EMAIL is invalid.');
    if (password.length < 8) fail('ADMIN_PASSWORD must be at least 8 characters.');
  }

  const hash = await bcrypt.hash(password, 12);
  await pool.query(
    `
    INSERT INTO users (name, email, password_hash, role)
    VALUES ($1, $2, $3, 'admin')
    ON CONFLICT (email) DO UPDATE SET
      name = EXCLUDED.name,
      password_hash = EXCLUDED.password_hash,
      role = 'admin'
    `,
    [name, email, hash]
  );
  console.log(`✔ Admin user ready for ${email}`);
}

async function main(): Promise<void> {
  if (!wantSchema && !wantSeed && !wantAdmin) {
    fail('Nothing to do. Pass --schema, --seed, and/or --admin.');
  }
  if (wantSchema && !acknowledged) {
    fail(
      'Refusing to run schema.sql: it drops every table first.\n' +
        '  Re-run with --i-know-this-drops-tables if that is really what you want.'
    );
  }

  if (wantSchema) await runSqlFile('schema', 'schema.sql');
  if (wantSeed) {
    await runSqlFile('seed', 'seed.sql');
    await ensureAdminInteractive(!wantAdmin);
  } else if (wantAdmin) {
    await ensureAdminInteractive(false);
  }

  await pool.end();
  console.log('✔ Done');
}

main().catch(async (error: unknown) => {
  console.error('✖ Migration failed:', error instanceof Error ? error.message : error);
  await pool.end().catch(() => {});
  process.exit(1);
});
