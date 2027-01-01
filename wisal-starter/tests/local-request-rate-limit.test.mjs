import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migrationUrl = new URL("../supabase/migrations/20270101054512_local_request_rate_limit.sql", import.meta.url);

test("local request rate-limit state is private and service-role only", async () => {
  const sql = await readFile(migrationUrl, "utf8");
  assert.match(sql, /enable row level security/i);
  assert.match(sql, /revoke all on public\.wisal_local_request_rate_limits from public, anon, authenticated/i);
  assert.match(sql, /grant all on public\.wisal_local_request_rate_limits to service_role/i);
  assert.match(sql, /revoke all on function public\.wisal_consume_local_request_quota\(uuid, integer, integer\) from public, anon, authenticated/i);
  assert.match(sql, /grant execute on function public\.wisal_consume_local_request_quota\(uuid, integer, integer\) to service_role/i);
});

test("quota consumption is atomic per customer and resets only after the window expires", async () => {
  const sql = await readFile(migrationUrl, "utf8");
  assert.match(sql, /insert into public\.wisal_local_request_rate_limits as current_quota/i);
  assert.match(sql, /on conflict \(user_id\) do update/i);
  assert.match(sql, /current_quota\.request_count \+ 1/i);
  assert.match(sql, /make_interval\(secs => p_window_seconds\)/i);
  assert.match(sql, /return v_count <= p_limit/i);
  assert.match(sql, /set search_path = ''/i);
  assert.match(sql, /p_limit > 100/);
  assert.match(sql, /p_window_seconds > 86400/);
});
