import { readdir, readFile } from 'node:fs/promises'
import { Client } from 'pg'

const connectionString = process.env.POSTGRES_URL_NON_POOLING
if (!connectionString) {
  throw new Error('POSTGRES_URL_NON_POOLING is required to apply the Supabase migration.')
}

const migrationsUrl = new URL('../supabase/migrations/', import.meta.url)
const migrationFiles = (await readdir(migrationsUrl))
  .filter((file) => /^\d+_.+\.sql$/.test(file))
  .sort()
if (migrationFiles.length === 0) {
  throw new Error('No Supabase SQL migrations were found.')
}

const client = new Client({ connectionString })

try {
  await client.connect()
  await client.query('begin')
  try {
    for (const file of migrationFiles) {
      const migration = await readFile(new URL(file, migrationsUrl), 'utf8')
      await client.query(migration)
    }
    await client.query('commit')
  } catch (error) {
    await client.query('rollback')
    throw error
  }
  console.log(`Applied ${migrationFiles.length} Supabase migrations.`)
} finally {
  await client.end()
}
