import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import pg from 'pg';

/**
 * Limpa o core do banco de testes e recarrega a origem e os usuários com os
 * mesmos SQL do seed. Cada arquivo de teste chama no início: assim nenhum
 * depende do que outro aprovou ou decidiu.
 */
export async function resetDatabase(): Promise<void> {
  const connectionString = process.env['DATABASE_URL'] ?? '';
  const database = new URL(connectionString).pathname;
  if (!database.endsWith('_test')) throw new Error(`Recusei limpar ${database}: não é um banco de testes.`);

  const client = new pg.Client({ connectionString });
  await client.connect();
  try {
    const { rows } = await client.query<{ tablename: string }>(
      `SELECT tablename FROM pg_tables WHERE schemaname = 'core' AND tablename <> '_prisma_migrations'`,
    );
    if (rows.length) await client.query(`TRUNCATE ${rows.map((r) => `core."${r.tablename}"`).join(', ')} CASCADE`);

    const dir = join(import.meta.dirname, '..', '..', 'prisma', 'seed');
    for (const file of (await readdir(dir)).filter((f) => f.endsWith('.sql')).sort()) {
      await client.query(await readFile(join(dir, file), 'utf8'));
    }
  } finally {
    await client.end();
  }
}
