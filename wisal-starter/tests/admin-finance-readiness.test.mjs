import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const route = await readFile(new URL("../app/api/admin/finance/route.ts", import.meta.url), "utf8");
const costSnapshotMigration = await readFile(new URL("../supabase/migrations/20270101020000_wisal_private_order_cost_snapshots.sql", import.meta.url), "utf8");
const panel = await readFile(new URL("../components/AdminFinancePanel.tsx", import.meta.url), "utf8");
const dashboard = await readFile(new URL("../components/AdminDashboard.tsx", import.meta.url), "utf8");

test("admin finance API verifies the Supabase bearer session and admin role", () => {
  assert.match(route, /auth\.auth\.getUser\(token\)/);
  assert.match(route, /profile\?\.role !== "admin"/);
  assert.match(route, /createSupabaseAdminClient\(\)/);
  assert.match(route, /export async function GET/);
});

test("finance API is read-only and uses bounded private ledger queries", () => {
  for (const table of ["orders", "payment_intents", "payment_events", "payment_ledger_entries", "supplier_financial_entries"]) {
    assert.ok(route.includes('.from("' + table + '")'), "missing read for " + table);
  }
  assert.match(route, /\.limit\(250\)/);
  assert.match(route, /Cache-Control.*no-store/);
  assert.doesNotMatch(route, /\.insert\(|\.update\(|\.upsert\(|\.delete\(|\.rpc\(/);
});

test("admin finance panel is explicitly read-only and avoids treating recent ledger rows as lifetime revenue", () => {
  assert.match(panel, /readOnly: true/);
  assert.match(panel, /أحدث القيود المحملة فقط/);
  assert.match(panel, /لا تنفذ هذه اللوحة أي تحصيل أو استرداد أو تحويل/);
  assert.match(dashboard, /<AdminFinancePanel \/>/);
});


test("admin finance API exposes refund and double-entry journal records without breaking before migrations", () => {
  for (const table of ["payment_refunds", "wisal_journal_entries", "wisal_journal_lines", "wisal_ledger_accounts"]) {
    assert.ok(route.includes('.from("' + table + '")'), "missing read for " + table);
  }
  assert.match(route, /journalSchemaMissing/);
  assert.match(route, /costSnapshotSchemaMissing/);
  assert.match(route, /accountingSchemaAvailable/);
  assert.match(panel, /طلبات الاسترداد/);
  assert.match(panel, /دفتر الأستاذ مزدوج القيد/);
  assert.match(panel, /مدين .*دائن/);
});


test("admin finance panel reads private order cost snapshots and keeps them out of customer APIs", () => {
  assert.match(route, /wisal_order_item_cost_snapshots/);
  assert.match(route, /costSnapshotsLoaded/);
  assert.match(route, /costSnapshotsAvailable/);
  assert.match(route, /journalSchemaMissing/);
  assert.match(route, /costSnapshotSchemaMissing/);
  assert.match(panel, /لقطات التكلفة الداخلية للطلبات/);
  assert.match(panel, /لا تظهر للعملاء أو الموردين/);
});


test("admin finance cost snapshot query selects the real immutable snapshot key", () => {
  assert.ok(costSnapshotMigration.includes("order_item_id uuid primary key"));
  assert.ok(!costSnapshotMigration.includes("\n  id uuid primary key"));
  assert.ok(route.includes('.from("wisal_order_item_cost_snapshots")\n        .select("order_item_id,order_id,supplier_id,product_id,quantity,'));
  assert.ok(!route.includes('.from("wisal_order_item_cost_snapshots")\n        .select("id,order_item_id,'));
});
