// Executa, em ordem alfabética e numa única transação, os arquivos .sql de uma
// pasta de prisma/. Se um arquivo falhar, nada é aplicado.
//   pnpm api db:source  -> prisma/source (cria as tabelas de origem)
//   pnpm api db:seed    -> prisma/seed   (recarrega os dados de exemplo)
// Com --dry-run, executa tudo e desfaz no fim: serve para validar o SQL.
import 'dotenv/config';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import pg from 'pg';

const folder = process.argv[2];
const dryRun = process.argv.includes('--dry-run');
if (!folder) {
  console.error('Uso: node scripts/run-sql.ts <pasta dentro de prisma/>');
  process.exit(1);
}

const connectionString = process.env['DATABASE_URL'];
if (!connectionString) {
  console.error('DATABASE_URL não definida. Copie apps/api/.env.example para apps/api/.env.');
  process.exit(1);
}

const dir = join(import.meta.dirname, '..', 'prisma', folder);
const files = (await readdir(dir)).filter((name) => name.endsWith('.sql')).sort();

const client = new pg.Client({ connectionString });
await client.connect();
try {
  await client.query('BEGIN');
  for (const file of files) {
    await client.query(await readFile(join(dir, file), 'utf8'));
    console.log(`aplicado: ${folder}/${file}`);
  }
  await client.query(dryRun ? 'ROLLBACK' : 'COMMIT');
  if (dryRun) console.log('dry-run: nada foi gravado.');
} catch (error) {
  await client.query('ROLLBACK');
  throw error;
} finally {
  await client.end();
}
