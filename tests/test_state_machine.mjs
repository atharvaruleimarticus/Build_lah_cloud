/* Offline state-machine tests for api/supabase.mjs using an in-memory fake
   Supabase client. Covers new insert, fresh/stale SENDING, FAILED retry,
   SENT dedupe, concurrent claim atomicity, daily cap, and rate limit RPC
   plus in-memory fallback. No network or real database is touched. */
import {
  claimRegistration,
  updateRegistrationStatus,
  checkRateLimit,
  checkDailyEmailLimit,
} from "../api/supabase.mjs";
import { createReport, emitReport } from "./_lib.mjs";

const report = createReport();
const clone = (value) => (value == null ? value : JSON.parse(JSON.stringify(value)));

function createFakeSupabase(initialRows = [], options = {}) {
  const rows = initialRows.map(clone);
  let nextId = rows.reduce((max, row) => Math.max(max, Number(row.id) || 0), 0) + 1;
  const stats = { inserts: 0, updates: 0, selects: 0, rpcCalls: 0 };

  function applyFilters(list, filters) {
    return list.filter((row) =>
      filters.every((f) => {
        if (f.type === "eq") return row[f.col] === f.val;
        if (f.type === "in") return f.vals.includes(row[f.col]);
        if (f.type === "gte") {
          const rowTime = row[f.col] == null ? NaN : new Date(row[f.col]).getTime();
          return Number.isFinite(rowTime) && rowTime >= new Date(f.val).getTime();
        }
        return false;
      })
    );
  }

  function from(table) {
    const state = {
      mode: "select",
      payload: null,
      filters: [],
      selectOpts: {},
    };

    function execute(kind) {
      if (table !== "registered_users") {
        return { data: null, error: { message: `unexpected table ${table}` }, count: null };
      }

      if (state.mode === "select") {
        stats.selects += 1;
        if (options.errorOnSelect) {
          return { data: null, count: null, error: { message: options.errorOnSelect } };
        }
        const matched = applyFilters(rows, state.filters);
        if (state.selectOpts.head) {
          return { data: null, count: matched.length, error: null };
        }
        if (kind === "single") {
          if (!matched.length) {
            return { data: null, error: { code: "PGRST116", message: "no rows" } };
          }
          return { data: clone(matched[0]), error: null };
        }
        if (kind === "maybeSingle") {
          return { data: matched.length ? clone(matched[0]) : null, error: null };
        }
        return { data: clone(matched), error: null };
      }

      if (state.mode === "update") {
        const matched = applyFilters(rows, state.filters);
        for (const row of matched) {
          Object.assign(row, clone(state.payload));
        }
        stats.updates += 1;
        if (kind === "single") {
          if (!matched.length) {
            return { data: null, error: { code: "PGRST116", message: "no rows" } };
          }
          return { data: clone(matched[0]), error: null };
        }
        if (kind === "maybeSingle") {
          return { data: matched.length ? clone(matched[0]) : null, error: null };
        }
        return { data: clone(matched), error: null };
      }

      if (state.mode === "insert") {
        const incoming = Array.isArray(state.payload) ? state.payload : [state.payload];
        for (const item of incoming) {
          if (rows.some((row) => row.email === item.email)) {
            return { data: null, error: { code: "23505", message: "duplicate key value" } };
          }
          const row = { id: nextId++, ...clone(item) };
          rows.push(row);
        }
        stats.inserts += 1;
        const last = rows[rows.length - 1];
        if (kind === "single") return { data: clone(last), error: null };
        return { data: clone(incoming.length === 1 ? last : incoming), error: null };
      }

      return { data: null, error: { message: "unsupported query" } };
    }

    const builder = {
      select(_columns, opts) {
        if (state.mode === "select") state.selectOpts = opts || {};
        return builder;
      },
      update(payload) {
        state.mode = "update";
        state.payload = clone(payload);
        return builder;
      },
      insert(payload) {
        state.mode = "insert";
        state.payload = clone(payload);
        return builder;
      },
      eq(col, val) {
        state.filters.push({ type: "eq", col, val });
        return builder;
      },
      in(col, vals) {
        state.filters.push({ type: "in", col, vals });
        return builder;
      },
      gte(col, val) {
        state.filters.push({ type: "gte", col, val });
        return builder;
      },
      maybeSingle() {
        return Promise.resolve(execute("maybeSingle"));
      },
      single() {
        return Promise.resolve(execute("single"));
      },
      then(onFulfilled, onRejected) {
        return Promise.resolve(execute("many")).then(onFulfilled, onRejected);
      },
    };

    return builder;
  }

  async function rpc(name, params) {
    stats.rpcCalls += 1;
    if (options.rpc) return options.rpc(name, params);
    return { data: null, error: { message: "rpc unavailable" } };
  }

  return { from, rpc, _rows: rows, _stats: stats };
}

function baseRow(overrides = {}) {
  return {
    id: 1,
    name: "Old Name",
    email: "user@example.com",
    phone: null,
    page_link: "https://example.com/old",
    registration_timestamp: "2026-12-19T00:00:00.000Z",
    email_status: "FAILED",
    email_sent_timestamp: null,
    delivery_error: "old delivery error",
    provider_message_id: null,
    attempt_count: 1,
    last_attempt_at: "2026-12-19T00:00:00.000Z",
    ...overrides,
  };
}

try {
  /* 1. New registration inserts as SENDING, attempt_count 1, normalized email */
  {
    const db = createFakeSupabase([]);
    const result = await claimRegistration(db, {
      name: " Alice ",
      email: "Alice@Example.com ",
      phone: "",
      pageLink: "https://example.com/new-page",
    });
    const row = db._rows[0];
    report.check(
      "new registration inserts SENDING attempt_count=1",
      result.success === true &&
        result.retried === false &&
        row?.email === "alice@example.com" &&
        row?.name === "Alice" &&
        row?.email_status === "SENDING" &&
        row?.attempt_count === 1 &&
        row?.phone === null &&
        row?.delivery_error === null &&
        Boolean(row?.last_attempt_at) &&
        db._stats.inserts === 1,
      JSON.stringify({ result: result.success, row })
    );
  }

  /* 2. Fresh SENDING is rejected as IN_PROGRESS (no second send) */
  {
    const db = createFakeSupabase([
      baseRow({
        email_status: "SENDING",
        attempt_count: 1,
        delivery_error: null,
        last_attempt_at: new Date().toISOString(),
      }),
    ]);
    const result = await claimRegistration(db, {
      name: "New",
      email: "user@example.com",
      phone: "",
      pageLink: "https://example.com/new",
    });
    report.check(
      "fresh SENDING returns 409 IN_PROGRESS",
      result.success === false &&
        result.status === 409 &&
        result.reason === "IN_PROGRESS" &&
        db._stats.updates === 0 &&
        db._rows[0].attempt_count === 1 &&
        db._rows[0].page_link === "https://example.com/old",
      JSON.stringify({ result, stats: db._stats })
    );
  }

  /* 3. Stale SENDING (>2 min) is claimable again */
  {
    const db = createFakeSupabase([
      baseRow({
        email_status: "SENDING",
        attempt_count: 2,
        delivery_error: null,
        last_attempt_at: new Date(Date.now() - 3 * 60 * 1000).toISOString(),
        email_sent_timestamp: "2026-12-19T00:00:01.000Z",
        provider_message_id: "old-id",
      }),
    ]);
    const result = await claimRegistration(db, {
      name: "Retry User",
      email: "user@example.com",
      phone: "91234567",
      pageLink: "https://example.com/new-retry",
    });
    const row = db._rows[0];
    report.check(
      "stale SENDING is re-claimed for retry",
      result.success === true &&
        result.retried === true &&
        row.email_status === "SENDING" &&
        row.attempt_count === 3 &&
        row.page_link === "https://example.com/new-retry" &&
        row.phone === "91234567" &&
        row.email_sent_timestamp === null &&
        row.provider_message_id === null &&
        row.delivery_error === null,
      JSON.stringify({ result: result.success, row })
    );
  }

  /* 4. FAILED -> SENDING -> SENT -> duplicate 409 ALREADY_SENT */
  {
    const db = createFakeSupabase([baseRow()]);
    const claim = await claimRegistration(db, {
      name: "New Name",
      email: "user@example.com",
      phone: "",
      pageLink: "https://example.com/retry-page",
    });
    const afterClaim = { ...db._rows[0] };
    const sent = await updateRegistrationStatus(db, afterClaim.id, "SENT", {
      messageId: "<abc123@gmail.com>",
    });
    const afterSent = { ...db._rows[0] };
    const duplicate = await claimRegistration(db, {
      name: "Third Try",
      email: "user@example.com",
      phone: "",
      pageLink: "https://example.com/another",
    });
    report.check(
      "FAILED is claimed and becomes retry SENDING attempt_count+1",
      claim.success === true &&
        claim.retried === true &&
        afterClaim.email_status === "SENDING" &&
        afterClaim.attempt_count === 2 &&
        afterClaim.delivery_error === null &&
        afterClaim.email_sent_timestamp === null &&
        afterClaim.provider_message_id === null,
      JSON.stringify(afterClaim)
    );
    report.check(
      "updateRegistrationStatus SENT populates message id + timestamp",
      sent?.email_status === "SENT" &&
        afterSent.email_status === "SENT" &&
        afterSent.provider_message_id === "<abc123@gmail.com>" &&
        Boolean(afterSent.email_sent_timestamp) &&
        afterSent.delivery_error === null,
      JSON.stringify(afterSent)
    );
    report.check(
      "SENT row is never re-claimed (409 ALREADY_SENT)",
      duplicate.success === false &&
        duplicate.status === 409 &&
        duplicate.reason === "ALREADY_SENT" &&
        db._rows[0].email_status === "SENT" &&
        db._rows[0].attempt_count === 2 &&
        db._rows[0].page_link === "https://example.com/retry-page",
      JSON.stringify({ duplicate, row: db._rows[0] })
    );
  }

  /* 5. updateRegistrationStatus FAILED truncates error + clears sent fields */
  {
    const db = createFakeSupabase([baseRow({ email_status: "SENT", provider_message_id: "<x>" })]);
    const longError = "E".repeat(700);
    await updateRegistrationStatus(db, 1, "FAILED", { errorMessage: longError });
    const row = db._rows[0];
    report.check(
      "FAILED state clears sent time and caps error at 500 chars",
      row.email_status === "FAILED" &&
        row.email_sent_timestamp === null &&
        row.delivery_error.length === 500 &&
        row.delivery_error === "E".repeat(500),
      JSON.stringify({ status: row.email_status, len: row.delivery_error.length })
    );
  }

  /* 6. Two concurrent claims on the same FAILED row: only one wins */
  {
    const db = createFakeSupabase([baseRow()]);
    const [a, b] = await Promise.all([
      claimRegistration(db, {
        name: "First",
        email: "user@example.com",
        phone: "",
        pageLink: "https://example.com/first",
      }),
      claimRegistration(db, {
        name: "Second",
        email: "user@example.com",
        phone: "",
        pageLink: "https://example.com/second",
      }),
    ]);
    const successes = [a, b].filter((r) => r.success === true).length;
    const inProgress = [a, b].filter((r) => r.success === false && r.reason === "IN_PROGRESS").length;
    report.check(
      "concurrent claims allow exactly one SENDING winner",
      successes === 1 &&
        inProgress === 1 &&
        db._rows[0].email_status === "SENDING" &&
        db._rows[0].attempt_count === 2,
      JSON.stringify({ successes, inProgress, row: db._rows[0] })
    );
  }

  /* 7. Daily cap counts SENT rows sent today (UTC) only */
  {
    const now = new Date().toISOString();
    const old = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString();
    const db = createFakeSupabase([
      baseRow({ id: 1, email: "a@example.com", email_status: "SENT", email_sent_timestamp: now }),
      baseRow({ id: 2, email: "b@example.com", email_status: "SENT", email_sent_timestamp: now }),
      baseRow({ id: 3, email: "c@example.com", email_status: "FAILED", email_sent_timestamp: null }),
      baseRow({ id: 4, email: "d@example.com", email_status: "SENT", email_sent_timestamp: old }),
    ]);
    const blocked = await checkDailyEmailLimit(db, 2);
    const allowed = await checkDailyEmailLimit(db, 3);
    report.check(
      "daily limit blocks at cap and ignores old/failed rows",
      blocked.allowed === false && blocked.count === 2 && allowed.allowed === true && allowed.count === 2,
      JSON.stringify({ blocked, allowed })
    );

    const failing = createFakeSupabase([], { errorOnSelect: "database unavailable" });
    let rejected = false;
    try {
      await checkDailyEmailLimit(failing, 10);
    } catch {
      rejected = true;
    }
    report.check("daily limit fails closed on read error", rejected === true, "did not throw");
  }

  /* 8. Rate limit: RPC result is used when available */
  {
    const db = createFakeSupabase([], {
      rpc: async (name, params) => {
        if (name !== "check_rate_limit") return { data: null, error: { message: "wrong rpc" } };
        return { data: [{ allowed: false, retry_after: 42 }], error: null };
      },
    });
    const result = await checkRateLimit(db, "203.0.113.1", 12, 60);
    report.check(
      "rate limit uses Supabase RPC result",
      result.allowed === false && result.retryAfter === 42 && db._stats.rpcCalls === 1,
      JSON.stringify({ result, rpcCalls: db._stats.rpcCalls })
    );
  }

  /* 9. Rate limit: in-memory fallback when RPC fails */
  {
    const db = createFakeSupabase([], {
      rpc: async () => ({ data: null, error: { message: "rpc offline" } }),
    });
    const ip = `fallback-${Date.now()}`;
    const first = await checkRateLimit(db, ip, 2, 60);
    const second = await checkRateLimit(db, ip, 2, 60);
    const third = await checkRateLimit(db, ip, 2, 60);
    report.check(
      "rate limit falls back to in-memory limiter when RPC fails",
      first.allowed === true &&
        second.allowed === true &&
        third.allowed === false &&
        third.retryAfter >= 1 &&
        third.retryAfter <= 60,
      JSON.stringify({ first, second, third })
    );
  }
} catch (err) {
  report.check("state machine suite completed", false, err?.message || String(err));
}

emitReport(report);
