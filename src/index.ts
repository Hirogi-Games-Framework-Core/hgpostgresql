import { Pool, PoolConfig } from 'pg';

// Connection is configured in server.cfg, either as a single connection
// string or individual convars:
//   set postgres_connection_string "postgresql://user:password@host:5432/database"
// or:
//   set postgres_host "localhost"
//   set postgres_port "5432"
//   set postgres_database "hgcore"
//   set postgres_user "postgres"
//   set postgres_password "password"
function buildPoolConfig(): PoolConfig {
  const connectionString = GetConvar('postgres_connection_string', '');
  if (connectionString !== '') {
    return { connectionString };
  }
  return {
    host: GetConvar('postgres_host', 'localhost'),
    port: Number(GetConvar('postgres_port', '5432')),
    database: GetConvar('postgres_database', 'hgcore'),
    user: GetConvar('postgres_user', 'postgres'),
    password: GetConvar('postgres_password', ''),
  };
}

const pool = new Pool(buildPoolConfig());

pool.on('error', (err) => {
  console.error(`^1[hgpostgresql]^7 idle client error: ${err.message}`);
});

type Callback<T> = (result: T) => void;
type Params = unknown[] | null | undefined;

function logError(sql: string, err: unknown): void {
  const message = err instanceof Error ? err.message : String(err);
  console.error(`^1[hgpostgresql]^7 ${message}\n^3query:^7 ${sql}`);
}

async function rawQuery(sql: string, params: Params) {
  return pool.query(sql, (params ?? []) as unknown[]);
}

// Runs a query and resolves/calls back with every row.
async function query(sql: string, params: Params, cb?: Callback<unknown[] | null>) {
  try {
    const result = await rawQuery(sql, params);
    cb?.(result.rows);
    return result.rows;
  } catch (err) {
    logError(sql, err);
    cb?.(null);
    return null;
  }
}

// Resolves with the first row only.
async function single(sql: string, params: Params, cb?: Callback<unknown | null>) {
  try {
    const result = await rawQuery(sql, params);
    const row = result.rows[0] ?? null;
    cb?.(row);
    return row;
  } catch (err) {
    logError(sql, err);
    cb?.(null);
    return null;
  }
}

// Resolves with the first column of the first row.
async function scalar(sql: string, params: Params, cb?: Callback<unknown | null>) {
  try {
    const result = await rawQuery(sql, params);
    const row: Record<string, unknown> | undefined = result.rows[0];
    const value = row ? Object.values(row)[0] ?? null : null;
    cb?.(value);
    return value;
  } catch (err) {
    logError(sql, err);
    cb?.(null);
    return null;
  }
}

// For INSERT/UPDATE/DELETE: resolves with the affected row count.
async function update(sql: string, params: Params, cb?: Callback<number | null>) {
  try {
    const result = await rawQuery(sql, params);
    cb?.(result.rowCount ?? 0);
    return result.rowCount ?? 0;
  } catch (err) {
    logError(sql, err);
    cb?.(null);
    return null;
  }
}

// For INSERT ... RETURNING id: resolves with the returned id (falls back to
// the first returned column when the column isn't literally named "id").
async function insert(sql: string, params: Params, cb?: Callback<unknown | null>) {
  try {
    const result = await rawQuery(sql, params);
    const row: Record<string, unknown> | undefined = result.rows[0];
    const id = row ? row.id ?? Object.values(row)[0] ?? null : null;
    cb?.(id);
    return id;
  } catch (err) {
    logError(sql, err);
    cb?.(null);
    return null;
  }
}

// Runs a list of [sql, params] pairs in a single transaction. Resolves true
// on commit, false on rollback.
async function transaction(queries: [string, Params][], cb?: Callback<boolean>) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    for (const [sql, params] of queries) {
      await client.query(sql, (params ?? []) as unknown[]);
    }
    await client.query('COMMIT');
    cb?.(true);
    return true;
  } catch (err) {
    await client.query('ROLLBACK');
    logError('transaction', err);
    cb?.(false);
    return false;
  } finally {
    client.release();
  }
}

// `exports` inside a CommonJS module is the module's own exports object, not
// FiveM's export-registration global, so reach the latter via globalThis.
const registerExport = (globalThis as unknown as { exports: RegisterExport }).exports;

registerExport('query', query);
registerExport('single', single);
registerExport('scalar', scalar);
registerExport('update', update);
registerExport('insert', insert);
registerExport('transaction', transaction);

(async () => {
  try {
    const result = await pool.query('SELECT version()');
    console.log(`^2[hgpostgresql]^7 connected - ${result.rows[0].version}`);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`^1[hgpostgresql]^7 failed to connect: ${message}`);
  }
})();
