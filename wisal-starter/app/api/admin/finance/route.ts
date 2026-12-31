import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { createSupabaseAdminClient } from "../../../../lib/supabase-admin";
import { buildOrderCostAllocationPreview } from "../../../../lib/payments/order-cost-allocation-preview.mjs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const fail = (message: string, status: number) =>
  NextResponse.json({ error: message }, { status, headers: { "Cache-Control": "no-store" } });

async function getAdmin(request: NextRequest) {
  const authorization = request.headers.get("authorization") ?? "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7).trim() : "";
  if (!token) return { response: fail("سجّل الدخول بحساب الإدارة.", 401) } as const;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) return { response: fail("الخدمة غير متاحة مؤقتًا.", 503) } as const;

  const auth = createClient(url, anon, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data, error } = await auth.auth.getUser(token);
  if (error || !data.user) return { response: fail("جلسة الدخول غير صالحة.", 401) } as const;

  try {
    const admin = createSupabaseAdminClient();
    const { data: profile, error: profileError } = await admin
      .from("profiles").select("role").eq("id", data.user.id).maybeSingle();
    if (profileError) return { response: fail("تعذر التحقق من صلاحية الحساب.", 503) } as const;
    if (profile?.role !== "admin") return { response: fail("غير مصرح لك بعرض البيانات المالية.", 403) } as const;
    return { admin } as const;
  } catch (error) {
    console.error("WISAL admin finance: service configuration failed", error);
    return { response: fail("الخدمة غير متاحة مؤقتًا.", 503) } as const;
  }
}

export async function GET(request: NextRequest) {
  const auth = await getAdmin(request);
  if ("response" in auth) return auth.response;

  try {
    const [orders, intents, events, ledger, supplierEntries, refunds, journals, journalLines, accounts, costSnapshots] = await Promise.all([
      auth.admin.from("orders")
        .select("id,total_amount,items_subtotal,delivery_amount,tax_amount,status,payment_status,created_at")
        .order("created_at", { ascending: false }).limit(100),
      auth.admin.from("payment_intents")
        .select("id,order_id,provider,environment,currency,amount_minor,status,provider_charge_id,created_at,updated_at")
        .order("created_at", { ascending: false }).limit(100),
      auth.admin.from("payment_events")
        .select("id,payment_intent_id,provider_event_id,event_type,processed_at,received_at")
        .order("received_at", { ascending: false }).limit(100),
      auth.admin.from("payment_ledger_entries")
        .select("id,payment_intent_id,entry_type,direction,amount_minor,currency,external_reference,created_at")
        .order("created_at", { ascending: false }).limit(250),
      auth.admin.from("supplier_financial_entries")
        .select("id,supplier_id,entry_type,amount,currency,status,reference,description,effective_at")
        .order("effective_at", { ascending: false }).limit(100),
      auth.admin.from("payment_refunds")
        .select("id,payment_intent_id,provider_refund_id,amount_minor,currency,reason,status,created_at,updated_at")
        .order("created_at", { ascending: false }).limit(100),
      auth.admin.from("wisal_journal_entries")
        .select("id,payment_intent_id,idempotency_key,external_reference,currency,total_minor,memo,posted_at")
        .order("posted_at", { ascending: false }).limit(100),
      auth.admin.from("wisal_journal_lines")
        .select("id,journal_entry_id,account_id,debit_minor,credit_minor,line_memo,created_at")
        .order("created_at", { ascending: false }).limit(500),
      auth.admin.from("wisal_ledger_accounts")
        .select("id,account_code,account_name,account_type,normal_balance,is_active")
        .order("account_code", { ascending: true }).limit(100),
      auth.admin.from("wisal_order_item_cost_snapshots")
        .select("id,order_item_id,order_id,supplier_id,product_id,quantity,supplier_supply_price,shipping_cost,customs_cost,other_costs,wisal_margin,customer_price,currency,created_at")
        .order("created_at", { ascending: false }).limit(500),
    ]);

    const legacyFailed = [orders.error, intents.error, events.error, ledger.error, supplierEntries.error].find(Boolean);
    if (legacyFailed) {
      console.error("WISAL admin finance: read failed", legacyFailed);
      return fail("تعذر تحميل السجل المالي. لم تُنفذ أي عملية مالية.", 503);
    }

    const isMissingTable = (error: { code?: string; message?: string } | null) =>
      Boolean(error && (
        error.code === "42P01" ||
        error.code === "PGRST205" ||
        /does not exist|could not find the table|schema cache/i.test(error.message ?? "")
      ));
    const journalSchemaMissing = [refunds, journals, journalLines, accounts].some((result) => isMissingTable(result.error));
    const costSnapshotSchemaMissing = isMissingTable(costSnapshots.error);
    const optionalResults = [refunds, journals, journalLines, accounts, costSnapshots];
    const optionalFailure = optionalResults.find((result) => result.error && !isMissingTable(result.error));
    if (optionalFailure) {
      console.error("WISAL admin finance: accounting extension read failed", optionalFailure.error);
      return fail("تعذر تحميل دفتر القيود أو الاستردادات.", 503);
    }

    const intentRows = intents.data ?? [];
    const ledgerRows = ledger.data ?? [];
    const supplierRows = supplierEntries.data ?? [];
    const eventRows = events.data ?? [];
    const orderRows = orders.data ?? [];
    const refundRows = journalSchemaMissing ? [] : (refunds.data ?? []);
    const journalRows = journalSchemaMissing ? [] : (journals.data ?? []);
    const journalLineRows = journalSchemaMissing ? [] : (journalLines.data ?? []);
    const accountRows = journalSchemaMissing ? [] : (accounts.data ?? []);
    const costSnapshotRows = costSnapshotSchemaMissing ? [] : (costSnapshots.data ?? []);
    const accountingSchemaAvailable = !journalSchemaMissing;
    const costSnapshotsAvailable = !costSnapshotSchemaMissing;
    const allocationPreview = buildOrderCostAllocationPreview(costSnapshotRows);

    const countBy = (rows: Array<Record<string, unknown>>, key: string) =>
      rows.reduce<Record<string, number>>((acc, row) => {
        const value = String(row[key] ?? "unknown");
        acc[value] = (acc[value] ?? 0) + 1;
        return acc;
      }, {});

    const ledgerByType = ledgerRows.reduce<Record<string, { debitMinor: number | null; creditMinor: number | null; count: number; overflow: boolean }>>((acc, row) => {
      const type = String(row.entry_type);
      const current = acc[type] ?? { debitMinor: 0, creditMinor: 0, count: 0, overflow: false };
      const amount = Number(row.amount_minor);
      if (!Number.isSafeInteger(amount) || amount <= 0) {
        current.overflow = true;
        if (row.direction === "debit") current.debitMinor = null;
        if (row.direction === "credit") current.creditMinor = null;
      } else if (row.direction === "debit" || row.direction === "credit") {
        const key = row.direction === "debit" ? "debitMinor" : "creditMinor";
        const prior = current[key];
        const total = prior === null ? null : prior + amount;
        if (total === null || !Number.isSafeInteger(total)) {
          current[key] = null;
          current.overflow = true;
        } else {
          current[key] = total;
        }
      }
      current.count += 1;
      acc[type] = current;
      return acc;
    }, {});

    return NextResponse.json({
      readOnly: true,
      limits: { orders: 100, paymentIntents: 100, paymentEvents: 100, ledgerEntries: 250, supplierEntries: 100, refunds: 100, journals: 100, journalLines: 500, accounts: 100, costSnapshots: 500 },
      summary: {
        ordersLoaded: orderRows.length,
        paymentIntentsLoaded: intentRows.length,
        paymentEventsLoaded: eventRows.length,
        processedPaymentEvents: eventRows.filter((row) => row.processed_at !== null).length,
        ledgerEntriesLoaded: ledgerRows.length,
        supplierEntriesLoaded: supplierRows.length,
        refundsLoaded: refundRows.length,
        journalEntriesLoaded: journalRows.length,
        journalLinesLoaded: journalLineRows.length,
        costSnapshotsLoaded: costSnapshotRows.length,
        accountingSchemaAvailable,
        costSnapshotsAvailable,
        refundStatuses: countBy(refundRows as Array<Record<string, unknown>>, "status"),
        orderPaymentStatuses: countBy(orderRows as Array<Record<string, unknown>>, "payment_status"),
        paymentStatuses: countBy(intentRows as Array<Record<string, unknown>>, "status"),
        ledgerByType,
        supplierEntryStatuses: countBy(supplierRows as Array<Record<string, unknown>>, "status"),
      },
      orders: orderRows,
      paymentIntents: intentRows,
      paymentEvents: eventRows,
      ledgerEntries: ledgerRows,
      supplierEntries: supplierRows,
      refunds: refundRows,
      journalEntries: journalRows,
      journalLines: journalLineRows,
      ledgerAccounts: accountRows,
      costSnapshots: costSnapshotRows,
      allocationPreview,
      message: !accountingSchemaAvailable || !costSnapshotsAvailable
        ? "عرض داخلي للقراءة فقط؛ بعض جداول المحاسبة أو لقطات التكلفة لم تُنشر على قاعدة البيانات بعد."
        : "عرض داخلي للقراءة فقط؛ لا ينفذ تحصيلًا أو استردادًا أو تحويلًا للموردين.",
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("WISAL admin finance: unexpected error", error);
    return fail("حدث خطأ أثناء تحميل السجل المالي.", 500);
  }
}
