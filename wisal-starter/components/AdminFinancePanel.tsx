"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

type FinancePayload = {
  readOnly: true;
  limits: Record<string, number>;
  summary: {
    ordersLoaded: number;
    paymentIntentsLoaded: number;
    paymentEventsLoaded: number;
    processedPaymentEvents: number;
    ledgerEntriesLoaded: number;
    supplierEntriesLoaded: number;
    refundsLoaded: number;
    journalEntriesLoaded: number;
    journalLinesLoaded: number;
    costSnapshotsLoaded: number;
    accountingSchemaAvailable: boolean;
    costSnapshotsAvailable: boolean;
    refundStatuses: Record<string, number>;
    orderPaymentStatuses: Record<string, number>;
    paymentStatuses: Record<string, number>;
    supplierEntryStatuses: Record<string, number>;
    ledgerByType: Record<string, { debitMinor: number | null; creditMinor: number | null; count: number; overflow: boolean }>;
  };
  paymentIntents: Array<{ id: string; order_id: string; provider: string; environment: string; currency: string; amount_minor: number; status: string; created_at: string }>;
  ledgerEntries: Array<{ id: string; payment_intent_id: string; entry_type: string; direction: string; amount_minor: number; currency: string; external_reference: string; created_at: string }>;
  supplierEntries: Array<{ id: string; supplier_id: string; entry_type: string; amount: number; currency: string; status: string; reference: string | null; description: string | null; effective_at: string }>;
  refunds: Array<{ id: string; payment_intent_id: string; provider_refund_id: string | null; amount_minor: number; currency: string; reason: string; status: string; created_at: string; updated_at: string }>;
  journalEntries: Array<{ id: string; payment_intent_id: string; external_reference: string; currency: string; total_minor: number; memo: string; posted_at: string }>;
  journalLines: Array<{ id: string; journal_entry_id: string; account_id: string; debit_minor: number; credit_minor: number; line_memo: string | null }>;
  ledgerAccounts: Array<{ id: string; account_code: string; account_name: string; account_type: string; normal_balance: string; is_active: boolean }>;
  costSnapshots: Array<{ id: string; order_item_id: string; order_id: string; supplier_id: string; product_id: string; quantity: number; supplier_supply_price: number; shipping_cost: number; customs_cost: number; other_costs: number; wisal_margin: number; customer_price: number; currency: string; created_at: string }>;
  allocationPreview: { previewOnly: true; postingPerformed: false; summary: { snapshotsReviewed: number; matched: number; mismatched: number; invalid: number; currencies: Array<{ currency: string; items: number; customerMinor: number; supplierSupplyMinor: number; shippingMinor: number; customsMinor: number; otherCostsMinor: number; wisalMarginMinor: number; componentSumMinor: number; differenceMinor: number }> }; items: Array<{ orderId: string; orderItemId: string; quantity: number | null; currency: string | null; status: "matched" | "mismatch" | "invalid"; differenceMinorPerUnit: number | null }> };
  message: string;
};

const labels: Record<string, string> = {
  customer_collection: "تحصيل العميل",
  supplier_payable: "مستحق المورد",
  wisal_retained: "رصيد وِصال",
  delivery_cost: "تكلفة التوصيل",
  tax: "الضريبة",
  provider_fee: "رسوم مزود الدفع",
  refund: "استرداد",
  chargeback: "اعتراض/استرجاع بنكي",
  payout: "تحويل مورد",
};

const statusLabels: Record<string, string> = {
  unpaid: "غير مدفوع",
  pending: "قيد الانتظار",
  paid: "مدفوع",
  failed: "فشل",
  captured: "تم التحصيل",
  initiated: "بدأت المحاولة",
  expired: "منتهي",
  partially_refunded: "مسترد جزئيًا",
  refunded: "مسترد",
  disputed: "متنازع عليه",
  available: "مستحق",
  reversed: "معكوس",
  accepted: "مقبول لدى مزود الدفع",
  declined: "مرفوض",
  restricted: "مقيّد",
  unknown: "غير محسوم",
};

function money(minor: number, currency = "SAR") {
  return new Intl.NumberFormat("ar-SA", { style: "currency", currency, maximumFractionDigits: 2 }).format(minor / 100);
}

function moneyMajor(amount: number, currency = "SAR") {
  return new Intl.NumberFormat("ar-SA", { style: "currency", currency, maximumFractionDigits: 2 }).format(amount);
}

function countLabel(values: Record<string, number>) {
  const entries = Object.entries(values);
  return entries.length ? entries.map(([key, value]) => (statusLabels[key] ?? labels[key] ?? key) + ": " + value).join(" · ") : "لا توجد سجلات";
}

export default function AdminFinancePanel() {
  const [data, setData] = useState<FinancePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("جارٍ تحميل السجل المالي...");

  const load = useCallback(async () => {
    if (!supabase) {
      setMessage("إعدادات الاتصال بقاعدة البيانات غير مكتملة.");
      setLoading(false);
      return;
    }
    const { data: session, error: sessionError } = await supabase.auth.getSession();
    const token = session.session?.access_token;
    if (sessionError || !token) {
      setMessage("انتهت جلسة الإدارة. سجّل الدخول مرة أخرى.");
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const response = await fetch("/api/admin/finance", {
        headers: { Authorization: "Bearer " + token },
        cache: "no-store",
      });
      const result = await response.json().catch(() => ({})) as FinancePayload & { error?: string };
      if (!response.ok) throw new Error(result.error || "تعذر تحميل السجل المالي.");
      setData(result);
      setMessage(result.message);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "تعذر تحميل السجل المالي.");
    } finally {
      setLoading(false);
    }
  }, []);

  // The effect starts an external authenticated read; state changes occur only after its promises resolve.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { void load(); }, [load]);

  const summary = data?.summary;
  const accountNames = new Map<string, string>((data?.ledgerAccounts ?? []).map((account) => [
    account.id,
    account.account_code + " · " + account.account_name,
  ] as [string, string]));
  return (
    <section className="mt-6 rounded-2xl bg-white p-5 shadow-sm" aria-labelledby="wisal-finance-heading">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="wisal-finance-heading" className="text-xl font-black">الرقابة المالية والمطابقة</h2>
          <p className="mt-1 text-sm leading-6 text-[#71817a]">سجل التحصيل والأحداث والقيود ومستحقات الشركاء — بيانات داخلية فقط.</p>
        </div>
        <button type="button" onClick={() => void load()} disabled={loading} className="rounded-xl border border-[#dce4de] px-4 py-2 text-sm font-bold disabled:opacity-50">
          {loading ? "جارٍ التحديث..." : "تحديث السجل"}
        </button>
      </div>
      <p role="status" className="mt-3 rounded-xl bg-[#f7f8f5] p-3 text-sm leading-6 text-[#64736c]">{message}</p>
      {summary && <>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            ["طلبات محملة", summary.ordersLoaded],
            ["محاولات دفع", summary.paymentIntentsLoaded],
            ["أحداث دفع", summary.paymentEventsLoaded],
            ["قيود دفتر الدفع", summary.ledgerEntriesLoaded],
            ["طلبات الاسترداد", summary.refundsLoaded],
            ["قيود المحاسبة المزدوجة", summary.journalEntriesLoaded],
            ["لقطات تكلفة الطلبات", summary.costSnapshotsLoaded],
          ].map(([label, value]) => <div key={String(label)} className="rounded-xl bg-[#f7f8f5] p-4">
            <p className="text-xs text-[#71817a]">{label}</p><p className="mt-1 text-2xl font-black">{value}</p>
          </div>)}
        </div>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          <div className="rounded-xl border border-[#e6e9e4] p-4">
            <h3 className="font-black">حالة الطلبات</h3>
            <p className="mt-2 text-sm leading-7 text-[#64736c]">{countLabel(summary.orderPaymentStatuses)}</p>
            <h3 className="mt-4 font-black">حالة محاولات الدفع</h3>
            <p className="mt-2 text-sm leading-7 text-[#64736c]">{countLabel(summary.paymentStatuses)}</p>
          </div>
          <div className="rounded-xl border border-[#e6e9e4] p-4">
            <h3 className="font-black">ملخص قيود دفتر الدفع</h3>
            {Object.keys(summary.ledgerByType).length === 0 ? <p className="mt-2 text-sm text-[#71817a]">لا توجد قيود مالية حتى الآن.</p> :
              <ul className="mt-2 space-y-2 text-sm">{Object.entries(summary.ledgerByType).map(([key, value]) => <li key={key} className="flex flex-wrap justify-between gap-2 border-b border-[#edf0ec] pb-2">
                <span>{labels[key] ?? key} ({value.count})</span>
                <span dir="ltr" className="font-bold">{value.creditMinor === null ? "تعذر احتساب الدائن بدقة" : money(value.creditMinor)} دائن / {value.debitMinor === null ? "تعذر احتساب المدين بدقة" : money(value.debitMinor)} مدين</span>
                {value.overflow && <span className="w-full text-xs font-bold text-[#a35b20]">تجاوز حد الدقة الرقمية؛ يلزم فحص القيود الأصلية.</span>}
              </li>)}</ul>}
            <p className="mt-3 text-xs leading-6 text-[#87928c]">المجاميع تخص أحدث القيود المحملة فقط، وليست إجماليًا تاريخيًا أو إيرادًا محاسبيًا معتمدًا.</p>
          </div>
        </div>
        <div className="mt-4 rounded-xl border border-[#e6e9e4] p-4">
          <h3 className="font-black">أحدث محاولات الدفع</h3>
          {data.paymentIntents.length === 0 ? <p className="mt-2 text-sm text-[#71817a]">لا توجد محاولات دفع.</p> :
            <div className="mt-3 space-y-2">{data.paymentIntents.slice(0, 8).map((item) => <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-[#edf0ec] pb-2 text-sm">
              <span>طلب {item.order_id.slice(0, 8)} · {item.provider} ({item.environment})</span>
              <span className="font-bold" dir="ltr">{money(Number(item.amount_minor), item.currency)} · {statusLabels[item.status] ?? item.status}</span>
            </div>)}</div>}
        </div>
        <div className="mt-4 rounded-xl border border-[#e6e9e4] p-4">
          <h3 className="font-black">أحدث قيود دفتر الدفع</h3>
          {data.ledgerEntries.length === 0 ? <p className="mt-2 text-sm text-[#71817a]">لا توجد قيود دفتر دفع بعد.</p> :
            <div className="mt-3 space-y-2">{data.ledgerEntries.slice(0, 10).map((item) => <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-[#edf0ec] pb-2 text-sm">
              <span>{labels[item.entry_type] ?? item.entry_type} · {item.direction === "credit" ? "دائن" : "مدين"}</span>
              <span className="font-bold" dir="ltr">{money(Number(item.amount_minor), item.currency)}</span>
            </div>)}</div>}
        </div>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          <div className="rounded-xl border border-[#e6e9e4] p-4">
            <h3 className="font-black">طلبات الاسترداد</h3>
            <p className="mt-1 text-xs text-[#87928c]">الحالات: {countLabel(summary.refundStatuses)}</p>
            {!summary.accountingSchemaAvailable && <p className="mt-2 text-sm text-[#87928c]">سيظهر سجل الاسترداد بعد نشر ترحيلات المحاسبة على قاعدة البيانات.</p>}
            {data.refunds.length === 0 ? <p className="mt-2 text-sm text-[#71817a]">لا توجد طلبات استرداد مسجلة.</p> :
              <div className="mt-3 space-y-2">{data.refunds.slice(0, 8).map((refund) => <div key={refund.id} className="border-b border-[#edf0ec] pb-2 text-sm">
                <div className="flex flex-wrap justify-between gap-2">
                  <span>{refund.reason === "requested_by_customer" ? "طلب العميل" : refund.reason === "duplicate" ? "عملية مكررة" : "اشتباه احتيال"}</span>
                  <strong>{statusLabels[refund.status] ?? refund.status}</strong>
                </div>
                <div className="mt-1 flex flex-wrap justify-between gap-2 text-[#71817a]">
                  <span>{refund.provider_refund_id ?? "بانتظار معرّف Tap"}</span>
                  <span dir="ltr" className="font-bold">{money(Number(refund.amount_minor), refund.currency)}</span>
                </div>
              </div>)}</div>}
          </div>
          <div className="rounded-xl border border-[#e6e9e4] p-4">
            <h3 className="font-black">دفتر الأستاذ مزدوج القيد</h3>
            <p className="mt-1 text-xs text-[#87928c]">القيود المحملة: {summary.journalEntriesLoaded} · الأسطر: {summary.journalLinesLoaded}</p>
            {!summary.accountingSchemaAvailable ? <p className="mt-2 text-sm text-[#87928c]">ترحيلات دفتر الأستاذ لم تُنشر على قاعدة البيانات بعد.</p> :
              data.journalEntries.length === 0 ? <p className="mt-2 text-sm text-[#71817a]">لا توجد قيود محاسبية بعد.</p> :
              <div className="mt-3 space-y-3">{data.journalEntries.slice(0, 6).map((journal) => {
                const lines = data.journalLines.filter((line) => line.journal_entry_id === journal.id);
                const debit = lines.reduce((sum, line) => sum + Number(line.debit_minor), 0);
                const credit = lines.reduce((sum, line) => sum + Number(line.credit_minor), 0);
                return <div key={journal.id} className="border-b border-[#edf0ec] pb-3 text-sm">
                  <div className="flex flex-wrap justify-between gap-2">
                    <strong>{journal.memo}</strong>
                    <span dir="ltr" className="font-bold">{money(Number(journal.total_minor), journal.currency)}</span>
                  </div>
                  <p className="mt-1 text-xs text-[#87928c]">{journal.external_reference}</p>
                  <ul className="mt-2 space-y-1 text-xs text-[#64736c]">
                    {lines.map((line) => <li key={line.id} className="flex flex-wrap justify-between gap-2">
                      <span>{accountNames.get(line.account_id) ?? "حساب غير معروف"} · {line.line_memo ?? ""}</span>
                      <span dir="ltr">{line.debit_minor ? "مدين " + money(Number(line.debit_minor), journal.currency) : "دائن " + money(Number(line.credit_minor), journal.currency)}</span>
                    </li>)}
                  </ul>
                  <p className="mt-2 text-xs font-bold" dir="ltr">مدين {money(debit, journal.currency)} / دائن {money(credit, journal.currency)} {debit === credit ? "· متوازن" : "· يحتاج مراجعة"}</p>
                </div>;
              })}</div>}
          </div>
        </div>
        <div className="mt-4 rounded-xl border border-[#e6e9e4] p-4">
          <h3 className="font-black">لقطات التكلفة الداخلية للطلبات</h3>
          <p className="mt-1 text-xs text-[#87928c]">سعر التوريد وتكاليف الشحن والجمارك والهامش كما كانت وقت إنشاء الطلب؛ القيم لكل وحدة، ولا تظهر للعملاء أو الموردين.</p>
          {!summary.costSnapshotsAvailable ? <p className="mt-2 text-sm text-[#87928c]">ستظهر لقطات التكلفة بعد نشر ترحيل حفظ التكلفة.</p> :
            data.costSnapshots.length === 0 ? <p className="mt-2 text-sm text-[#71817a]">لا توجد لقطات تكلفة للطلبات حتى الآن.</p> :
            <div className="mt-3 space-y-2">{data.costSnapshots.slice(0, 10).map((snapshot) => <div key={snapshot.id} className="border-b border-[#edf0ec] pb-2 text-sm">
              <div className="flex flex-wrap justify-between gap-2">
                <strong>طلب {snapshot.order_id.slice(0, 8)} · كمية {snapshot.quantity}</strong>
                <span dir="ltr" className="font-bold">سعر العميل {moneyMajor(Number(snapshot.customer_price), snapshot.currency)}</span>
              </div>
              <div className="mt-1 grid gap-1 text-xs text-[#71817a] sm:grid-cols-2">
                <span>المورد: {snapshot.supplier_id.slice(0, 8)}</span>
                <span dir="ltr">توريد {moneyMajor(Number(snapshot.supplier_supply_price), snapshot.currency)}</span>
                <span dir="ltr">شحن {moneyMajor(Number(snapshot.shipping_cost), snapshot.currency)} · جمارك {moneyMajor(Number(snapshot.customs_cost), snapshot.currency)}</span>
                <span dir="ltr">تكاليف أخرى {moneyMajor(Number(snapshot.other_costs), snapshot.currency)} · هامش وِصال {moneyMajor(Number(snapshot.wisal_margin), snapshot.currency)}</span>
              </div>
            </div>)}</div>}
        </div>
        <div className="mt-4 rounded-xl border border-[#e6e9e4] p-4">
          <h3 className="font-black">معاينة توزيع قيمة الطلب — دون ترحيل</h3>
          <p className="mt-1 text-xs leading-6 text-[#87928c]">مطابقة سعر العميل مع مجموع التوريد والشحن والجمارك والتكاليف الأخرى وهامش وِصال من لقطات التكلفة. لا تُنشأ مستحقات أو قيود دفترية.</p>
          <div className="mt-3 grid gap-2 sm:grid-cols-4">
            {[
              ["لقطات مفحوصة", data.allocationPreview.summary.snapshotsReviewed],
              ["مطابقة", data.allocationPreview.summary.matched],
              ["فروق", data.allocationPreview.summary.mismatched],
              ["بيانات غير صالحة", data.allocationPreview.summary.invalid],
            ].map(([label, value]) => <div key={String(label)} className="rounded-lg bg-[#f7f8f5] p-3">
              <p className="text-xs text-[#71817a]">{label}</p><p className="mt-1 text-xl font-black">{value}</p>
            </div>)}
          </div>
          {data.allocationPreview.summary.currencies.map((total) => <div key={total.currency} className="mt-3 rounded-lg border border-[#edf0ec] p-3">
            <strong>{total.currency}</strong>
            <div className="mt-2 grid gap-2 text-xs sm:grid-cols-2">
              <span>قيمة العميل: <b dir="ltr">{money(total.customerMinor, total.currency)}</b></span>
              <span>توريد المورد: <b dir="ltr">{money(total.supplierSupplyMinor, total.currency)}</b></span>
              <span>الشحن: <b dir="ltr">{money(total.shippingMinor, total.currency)}</b></span>
              <span>الجمارك: <b dir="ltr">{money(total.customsMinor, total.currency)}</b></span>
              <span>تكاليف أخرى: <b dir="ltr">{money(total.otherCostsMinor, total.currency)}</b></span>
              <span>هامش وِصال المسجل: <b dir="ltr">{money(total.wisalMarginMinor, total.currency)}</b></span>
              <span>فرق المطابقة الإجمالي: <b dir="ltr">{money(total.differenceMinor, total.currency)}</b></span>
            </div>
          </div>)}
          {data.allocationPreview.items.filter((item) => item.status !== "matched").slice(0, 10).map((item) => <div key={item.orderItemId} className="mt-2 flex flex-wrap justify-between gap-2 border-b border-[#edf0ec] pb-2 text-xs">
            <span>طلب {item.orderId.slice(0, 8)} · {item.status === "mismatch" ? "فرق سعر" : "بيانات غير صالحة"}</span>
            {item.differenceMinorPerUnit !== null && <b dir="ltr">{money(item.differenceMinorPerUnit, item.currency ?? "SAR")} لكل وحدة</b>}
          </div>)}
          <p className="mt-3 text-xs leading-6 text-[#87928c]">حتى عند التطابق، لا يعني ذلك اعتماد قيد محاسبي أو استحقاق دفع؛ يلزم اعتماد سياسة توزيع الضرائب والتكاليف ورسوم مزود الدفع والتسليم والمستندات الخارجية.</p>
        </div>
        <div className="mt-4 rounded-xl border border-[#e6e9e4] p-4">
          <h3 className="font-black">مستحقات الشركاء المسجلة</h3>
          <p className="mt-1 text-xs text-[#87928c]">عدد القيود المحملة: {summary.supplierEntriesLoaded} · الحالة: {countLabel(summary.supplierEntryStatuses)}</p>
          {data.supplierEntries.slice(0, 8).map((item) => <div key={item.id} className="mt-2 flex flex-wrap justify-between gap-2 border-b border-[#edf0ec] pb-2 text-sm">
            <span>{labels[item.entry_type] ?? item.entry_type} · {item.reference || "بدون مرجع"}</span>
            <span className="font-bold" dir="ltr">{new Intl.NumberFormat("ar-SA", { style: "currency", currency: item.currency }).format(Number(item.amount))}</span>
          </div>)}
        </div>
      </>}
      <p className="mt-4 text-xs leading-6 text-[#87928c]">لا تنفذ هذه اللوحة أي تحصيل أو استرداد أو تحويل. لا يُعتمد أي مبلغ كمستحق نهائي قبل مطابقة مزود الدفع وكشف البنك والفواتير والضرائب والعقد التجاري.</p>
    </section>
  );
}
