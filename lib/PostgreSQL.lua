-- Consumer-side wrapper for hgpostgresql.
-- Load it from another resource's fxmanifest with:
--   server_script '@hgpostgresql/lib/PostgreSQL.lua'
--
-- Callback style:
--   PostgreSQL.query('SELECT * FROM players WHERE identifier = $1', { identifier }, function(rows) ... end)
-- Await style (must be called from a coroutine-capable context, which all
-- FiveM event handlers and threads are):
--   local rows = PostgreSQL.query.await('SELECT * FROM players WHERE identifier = $1', { identifier })

local hgpostgresql = exports.hgpostgresql

local function callAsync(method, sql, params, cb)
    return hgpostgresql[method](nil, sql, params, cb)
end

local function callAwait(method, sql, params)
    local p = promise.new()
    hgpostgresql[method](nil, sql, params, function(result)
        p:resolve(result)
    end)
    return Citizen.Await(p)
end

local function makeMethod(method)
    return setmetatable({
        await = function(sql, params)
            return callAwait(method, sql, params)
        end,
    }, {
        __call = function(_, sql, params, cb)
            return callAsync(method, sql, params, cb)
        end,
    })
end

PostgreSQL = {
    -- All rows.
    query = makeMethod('query'),
    -- First row only.
    single = makeMethod('single'),
    -- First column of the first row.
    scalar = makeMethod('scalar'),
    -- Affected row count (INSERT/UPDATE/DELETE).
    update = makeMethod('update'),
    -- Returned id from INSERT ... RETURNING id.
    insert = makeMethod('insert'),
    -- List of { sql, params } pairs in one transaction; true on commit.
    transaction = makeMethod('transaction'),
}
