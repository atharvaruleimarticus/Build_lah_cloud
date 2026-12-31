/* Supabase security + schema checks (live project via logged-in CLI + REST).
   Verifies RLS/policies, anon denial on tables and RPC, service-role RPC
   behavior, and the SMTP state schema. Uses synthetic rate-limit IPs only
   and removes them afterwards. Never prints keys. */
import {
  createReport,
  emitReport,
  escapeSqlString,
  fetchWithTimeout,
  getSupabaseKeys,
  getSupabaseUrl,
  pickAnonKey,
  pickServiceKey,
  supabaseSql,
} from "./_lib.mjs";

const report = createReport();
const cleanupIps = [];

const SCHEMA_SQL = `select
  (select json_agg(json_build_object('table', tablename, 'rls', rowsecurity) order by tablename)
     from pg_tables where schemaname='public'
     and tablename in ('registered_users','rate_limits','daily_email_log')) as tables,
  (select json_agg(json_build_object('table', tablename, 'name', policyname, 'cmd', cmd,
       'qual', qual, 'check', with_check, 'roles', roles::text) order by tablename, policyname)
     from pg_policies where schemaname='public') as policies,
  (select json_agg(json_build_object('schema', n.nspname, 'name', p.proname, 'secdef', p.prosecdef,
       'args', pg_get_function_identity_arguments(p.oid)))
     from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname='public' and p.proname='check_rate_limit') as functions,
  (select json_agg(json_build_object('col', column_name, 'type', data_type, 'max', character_maximum_length,
       'nullable', is_nullable, 'default', column_default) order by ordinal_position)
     from information_schema.columns where table_schema='public' and table_name='registered_users') as columns,
  (select json_agg(json_build_object('name', conname, 'def', pg_get_constraintdef(oid)) order by conname)
     from pg_constraint where conrelid='public.registered_users'::regclass) as constraints,
  json_build_object(
    'anon_exec', has_function_privilege('anon','public.check_rate_limit(text,integer,integer)','execute'),
    'authenticated_exec', has_function_privilege('authenticated','public.check_rate_limit(text,integer,integer)','execute'),
    'service_role_exec', has_function_privilege('service_role','public.check_rate_limit(text,integer,integer)','execute')
  ) as grants;`;

function randomSuffix() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

async function rpcCheck(baseUrl, key, ip, maxRequests, windowSeconds) {
  return fetchWithTimeout(
    `${baseUrl}/rest/v1/rpc/check_rate_limit`,
    {
      method: "POST",
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        p_ip: ip,
        p_max_requests: maxRequests,
        p_window_seconds: windowSeconds,
      }),
    },
    20000
  );
}

function rpcRow(response) {
  const data = response.json;
  return Array.isArray(data) ? data[0] : data;
}

try {
  const supabaseUrl = getSupabaseUrl();
  report.check("supabase URL resolved", Boolean(supabaseUrl), "set SUPABASE_URL or link the Supabase project");

  const keysResult = getSupabaseKeys();
  report.check("supabase CLI + api keys", keysResult.ok, keysResult.ok ? "" : keysResult.error);
  const keys = keysResult.ok ? keysResult.keys : [];
  const anonKey = pickAnonKey(keys);
  const serviceKey = pickServiceKey(keys);
  report.check("anon key available", Boolean(anonKey), "no anon/publishable key from CLI");
  report.check("service_role key available", Boolean(serviceKey), "no service_role key from CLI");

  /* ===== Schema inspection ===== */
  const schema = supabaseSql(SCHEMA_SQL);
  report.check("schema inspection query", schema.ok, schema.ok ? "" : schema.error);

  if (schema.ok && schema.rows[0]) {
    const info = schema.rows[0];
    const tables = info.tables || [];
    const policies = info.policies || [];
    const functions = info.functions || [];
    const columns = info.columns || [];
    const constraints = info.constraints || [];

    const expectedTables = ["registered_users", "rate_limits", "daily_email_log"];
    const rlsOk =
      expectedTables.every((t) => tables.some((x) => x.table === t)) &&
      tables.every((x) => x.rls === true);
    report.check("RLS enabled on all three tables", rlsOk, JSON.stringify(tables));

    const denyAnon = policies.filter((p) => /deny anonymous/i.test(p.name || ""));
    report.check("old Deny anonymous policy removed", denyAnon.length === 0, denyAnon.map((p) => p.name).join(", "));

    const badPolicies = policies.filter((p) => {
      const qualOk = p.qual == null ? p.check != null : /service_role/.test(p.qual);
      const checkOk = p.check == null ? true : /service_role/.test(p.check);
      const roleOk = !/\b(anon|authenticated)\b/.test(String(p.roles || ""));
      return !(qualOk && checkOk && roleOk);
    });
    report.check(
      "all policies restricted to service_role",
      policies.length >= 3 && badPolicies.length === 0,
      badPolicies.map((p) => `${p.table}.${p.name}`).join(", ") || `policies=${policies.length}`
    );

    const fn = functions.find((f) => f.name === "check_rate_limit");
    report.check("check_rate_limit RPC exists (SECURITY DEFINER)", Boolean(fn) && fn.secdef === true, JSON.stringify(functions));

    report.check(
      "check_rate_limit EXECUTE revoked from anon/authenticated",
      info.grants?.anon_exec === false && info.grants?.authenticated_exec === false,
      JSON.stringify(info.grants)
    );
    report.check(
      "check_rate_limit EXECUTE granted to service_role",
      info.grants?.service_role_exec === true,
      JSON.stringify(info.grants)
    );

    const colMap = new Map(columns.map((c) => [c.col, c]));
    report.check(
      "attempt_count integer NOT NULL default 0",
      colMap.get("attempt_count")?.type === "integer" &&
        colMap.get("attempt_count")?.nullable === "NO" &&
        String(colMap.get("attempt_count")?.default || "").includes("0"),
      JSON.stringify(colMap.get("attempt_count"))
    );
    report.check(
      "last_attempt_at timestamptz column",
      colMap.get("last_attempt_at")?.type === "timestamp with time zone",
      JSON.stringify(colMap.get("last_attempt_at"))
    );
    report.check(
      "provider_message_id VARCHAR(255)",
      colMap.get("provider_message_id")?.type === "character varying" &&
        Number(colMap.get("provider_message_id")?.max) === 255 &&
        !colMap.has("resend_message_id"),
      JSON.stringify(colMap.get("provider_message_id"))
    );

    const emailUnique = constraints.some((c) => /UNIQUE\s*\(email\)/i.test(c.def || ""));
    report.check("registered_users.email UNIQUE", emailUnique, JSON.stringify(constraints.map((c) => c.name)));
    const statusCheck = constraints.find((c) => /email_status/.test(c.def || ""))?.def || "";
    report.check(
      "email_status check allows PENDING/SENDING/SENT/FAILED",
      ["PENDING", "SENDING", "SENT", "FAILED"].every((s) => statusCheck.includes(`'${s}'`)),
      statusCheck
    );
  }

  /* ===== Anonymous REST access ===== */
  if (supabaseUrl && anonKey) {
    const base = `${supabaseUrl}/rest/v1`;
    const headers = { apikey: anonKey, Authorization: `Bearer ${anonKey}` };

    const readUsers = await fetchWithTimeout(`${base}/registered_users?select=id,email&limit=5`, { headers }, 20000);
    const usersDenied =
      [401, 403].includes(readUsers.status) ||
      (readUsers.status === 200 && Array.isArray(readUsers.json) && readUsers.json.length === 0);
    report.check(
      "anon cannot read registered_users",
      usersDenied,
      `status=${readUsers.status} rows=${Array.isArray(readUsers.json) ? readUsers.json.length : "n/a"}`
    );

    const readRates = await fetchWithTimeout(`${base}/rate_limits?select=id&limit=5`, { headers }, 20000);
    const ratesDenied =
      [401, 403].includes(readRates.status) ||
      (readRates.status === 200 && Array.isArray(readRates.json) && readRates.json.length === 0);
    report.check(
      "anon cannot read rate_limits",
      ratesDenied,
      `status=${readRates.status} rows=${Array.isArray(readRates.json) ? readRates.json.length : "n/a"}`
    );

    const anonIp = `qa-anon-${randomSuffix()}`;
    cleanupIps.push(anonIp);
    const anonRpc = await rpcCheck(supabaseUrl, anonKey, anonIp, 2, 60);
    report.check(
      "anon cannot execute check_rate_limit RPC",
      anonRpc.status < 200 || anonRpc.status >= 300,
      `status=${anonRpc.status} body=${anonRpc.text.slice(0, 120)}`
    );
  }

  /* ===== Service-role durable rate limiter (concurrent) ===== */
  if (supabaseUrl && serviceKey) {
    const rpcIp = `qa-rl-${randomSuffix()}`;
    cleanupIps.push(rpcIp);
    const responses = await Promise.all([
      rpcCheck(supabaseUrl, serviceKey, rpcIp, 2, 60),
      rpcCheck(supabaseUrl, serviceKey, rpcIp, 2, 60),
      rpcCheck(supabaseUrl, serviceKey, rpcIp, 2, 60),
      rpcCheck(supabaseUrl, serviceKey, rpcIp, 2, 60),
      rpcCheck(supabaseUrl, serviceKey, rpcIp, 2, 60),
    ]);
    const httpOk = responses.every((r) => r.status === 200);
    const rows = responses.map(rpcRow);
    const allowedCount = rows.filter((r) => r?.allowed === true).length;
    const denied = rows.filter((r) => r?.allowed === false);
    report.check(
      "service_role RPC enforces limit atomically under concurrency",
      httpOk && allowedCount === 2 && denied.length === 3 && denied.every((r) => Number(r.retry_after) >= 1),
      `httpOk=${httpOk} allowed=${allowedCount} denied=${denied.length} statuses=${responses.map((r) => r.status).join(",")}`
    );
  }
} catch (err) {
  report.check("security suite completed", false, err?.message || String(err));
} finally {
  if (cleanupIps.length) {
    const list = cleanupIps.map((ip) => `'${escapeSqlString(ip)}'`).join(", ");
    const cleanup = supabaseSql(
      `delete from public.rate_limits where ip_address in (${list}) returning ip_address;`,
      { write: true }
    );
    report.check("synthetic rate-limit rows cleaned", cleanup.ok, cleanup.ok ? "" : cleanup.error);
  }
}

emitReport(report);
