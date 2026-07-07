# hgpostgresql

PostgreSQL wrapper resource for FXServer — the Postgres equivalent of oxmysql, for the Hirogi Games framework.

## Setup

1. Install dependencies and build:

   ```bash
   bun install
   bun run build
   ```

2. Configure the connection in `server.cfg` (before the resource starts), either as one connection string:

   ```
   set postgres_connection_string "postgresql://user:password@host:5432/database?sslmode=require"
   ```

   or as individual convars:

   ```
   set postgres_host "localhost"
   set postgres_port "5432"
   set postgres_database "hgcore"
   set postgres_user "postgres"
   set postgres_password "password"
   ```

3. `ensure hgpostgresql` before any resource that uses it.

## Usage from Lua

Add the wrapper to a consuming resource's `fxmanifest.lua`:

```lua
server_script '@hgpostgresql/lib/PostgreSQL.lua'
```

Then, using Postgres-style `$1, $2, ...` placeholders:

```lua
-- await style (inside any event handler or thread)
local rows = PostgreSQL.query.await('SELECT * FROM players WHERE identifier = $1', { identifier })
local player = PostgreSQL.single.await('SELECT * FROM players WHERE identifier = $1', { identifier })
local count = PostgreSQL.scalar.await('SELECT count(*) FROM players', {})
local affected = PostgreSQL.update.await('UPDATE players SET money = $2 WHERE identifier = $1', { identifier, money })
local id = PostgreSQL.insert.await('INSERT INTO vehicles (plate, model) VALUES ($1, $2) RETURNING id', { plate, model })
local ok = PostgreSQL.transaction.await({
    { 'UPDATE players SET money = money - $2 WHERE identifier = $1', { buyer, price } },
    { 'UPDATE players SET money = money + $2 WHERE identifier = $1', { seller, price } },
})

-- callback style
PostgreSQL.query('SELECT * FROM players', {}, function(rows)
    print(#rows)
end)
```

## Exports

| Export | Returns |
|---|---|
| `query(sql, params)` | all rows |
| `single(sql, params)` | first row or `nil` |
| `scalar(sql, params)` | first column of the first row |
| `update(sql, params)` | affected row count |
| `insert(sql, params)` | id from `RETURNING id` |
| `transaction(queries)` | `true` on commit, `false` on rollback |

Errors are logged to the server console and resolve as `nil`/`false` rather than throwing across the export boundary.

## Stack

TypeScript compiled to CommonJS (`dist/index.js`, the `server_script`), [node-postgres](https://node-postgres.com/) (`pg`) with a connection pool, Bun for package management.
