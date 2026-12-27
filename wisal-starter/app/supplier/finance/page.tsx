"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { supabase } from "../../../lib/supabase";

type Entry = {
  id: string;
  entry_type: "sale" | "wisal_fee" | "refund" | "payout" | "adjustment";
  amount: number | string;
  currency: string;
  status: "pending" | "available" | "paid" | "reversed";
  reference: string | null;
  description: string | null;
  effective_at: string;
};

const labels: Record<Entry["entry_type"], string> = {
  sale: "مبيعات",
  wisal_fee: "رسوم وِصال",
  refund: "مبالغ مستردة",
  payout: "تحويلات للتاجر",
  adjustment: "تسوية",
};

const statusLabels: Record<Entry["status"], string> = {
  pending: "قيد المراجعة",
  available: "مستحق",
  paid: "تم التحويل",
  reversed: "معكوس",
};

const money = (value: number) =>
  new Intl.NumberFormat("ar-SA", { style: "currency", currency: "SAR" }).format(value);

export default function SupplierFinancePage() {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("جارٍ تحميل كشف الحساب...");
  const [storeName, setStoreName] = useState("متجرك");

  useEffect(() => {
    let active = true;
    async function load() {
      if (!supabase) {
        setMessage("إعدادات الاتصال بقاعدة البيانات غير مكتملة.");
        setLoading(false);
        return;
      }
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) {
        setMessage("يرجى تسجيل الدخول بحساب المورد لعرض البيانات المالية.");
        setLoading(false);
        return;
      }
      const { data: supplier, error: supplierError } = await supabase
        .from("suppliers")
        .select("id, store_name, status")
        .eq("user_id", auth.user.id)
        .maybeSingle();
      if (supplierError || !supplier) {
        setMessage("لم نعثر على ملف مورد مرتبط بهذا الحساب.");
        setLoading(false);
        return;
      }
      if (active) setStoreName(supplier.store_name || "متجرك");
      if (supplier.status !== "approved") {
        setMessage("تظهر البيانات المالية بعد اعتماد حساب المورد.");
        setLoading(false);
        return;
      }
      const { data, error } = await supabase
        .from("supplier_financial_entries")
        .select("id, entry_type, amount, currency, status, reference, description, effective_at")
        .eq("supplier_id", supplier.id)
        .order("effective_at", { ascending: false });
      if (!active) return;
      if (error) setMessage("تعذر تحميل كشف الحساب. حاول مرة أخرى لاحقًا.");
      else {
        setEntries((data || []) as Entry[]);
        setMessage(data?.length ? "" : "لا توجد حركات مالية مسجلة حتى الآن.");
      }
      setLoading(false);
    }
    load();
    return () => { active = false; };
  }, []);

  const totals = useMemo(() => {
    const sum = (status: Entry["status"]) =>
      entries.filter((e) => e.status === status).reduce((n, e) => n + Number(e.amount), 0);
    return { pending: sum("pending"), available: sum("available"), paid: sum("paid") };
  }, [entries]);

  return (
    <main dir="rtl" className="min-h-screen bg-[#f5f7f4] text-[#183b36]">
      <header className="border-b border-[#e7e3da] bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4">
          <Link href="/" className="text-2xl font-black">وِصال<span className="text-[#b99752]">.</span></Link>
          <Link href="/supplier" className="rounded-xl border border-[#dce4de] px-4 py-2 text-sm font-bold">بوابة الموردين</Link>
        </div>
      </header>
      <section className="mx-auto max-w-5xl px-4 py-8">
        <p className="text-sm font-bold text-[#8a7650]">الحسابات والمستحقات</p>
        <h1 className="mt-2 text-3xl font-black">الجانب المالي للتاجر</h1>
        <p className="mt-2 text-[#64746d]">{storeName} — كشف حسابك وحركاتك المالية بالريال السعودي.</p>

        <div className="mt-7 grid gap-4 sm:grid-cols-3">
          {[
            ["مستحقات قيد المراجعة", totals.pending],
            ["مستحقات متاحة", totals.available],
            ["مبالغ تم تحويلها", totals.paid],
          ].map(([label, value]) => (
            <div key={String(label)} className="rounded-2xl border border-[#e4e9e4] bg-white p-5 shadow-sm">
              <p className="text-sm text-[#718078]">{label}</p>
              <p className="mt-3 text-2xl font-black" dir="ltr">{money(Number(value))}</p>
            </div>
          ))}
        </div>

        <section className="mt-7 rounded-2xl border border-[#e4e9e4] bg-white p-5 shadow-sm">
          <h2 className="text-xl font-black">كشف الحركات المالية</h2>
          <p className="mt-1 text-sm leading-6 text-[#718078]">يعرض هذا الكشف القيود التي تسجلها إدارة وِصال بعد مراجعة الطلبات والتسويات. لا تُعد الأرقام طلب تحويل أو إثبات دفع بنكي.</p>
          {loading ? <p className="py-8 text-center text-[#718078]">{message}</p> : entries.length === 0 ? (
            <div className="my-5 rounded-xl bg-[#f7f8f5] p-6 text-center text-sm text-[#718078]">{message}</div>
          ) : (
            <div className="mt-5 overflow-x-auto">
              <table className="w-full min-w-[650px] text-right text-sm">
                <thead className="bg-[#f5f7f4] text-[#64746d]"><tr><th className="p-3">التاريخ</th><th className="p-3">البيان</th><th className="p-3">المرجع</th><th className="p-3">الحالة</th><th className="p-3">المبلغ</th></tr></thead>
                <tbody>{entries.map((entry) => (
                  <tr key={entry.id} className="border-t border-[#edf0ec]">
                    <td className="p-3 whitespace-nowrap">{new Date(entry.effective_at).toLocaleDateString("ar-SA")}</td>
                    <td className="p-3">{entry.description || labels[entry.entry_type]}</td>
                    <td className="p-3">{entry.reference || "—"}</td>
                    <td className="p-3">{statusLabels[entry.status]}</td>
                    <td className="p-3 font-bold whitespace-nowrap" dir="ltr">{money(Number(entry.amount))}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          )}
        </section>

        <section className="mt-5 rounded-2xl border border-[#e4e9e4] bg-white p-5">
          <h2 className="font-black">ملاحظات التسوية</h2>
          <ul className="mt-3 list-disc space-y-2 pr-5 text-sm leading-6 text-[#64746d]">
            <li>تُسجل المبيعات والرسوم والمبالغ المستردة والتحويلات كبنود منفصلة.</li>
            <li>لا يتم اعتماد مستحق نهائي إلا بعد مطابقة الطلب والتحصيل وأي استرداد مرتبط به.</li>
            <li>طريقة التحويل ودوريتها ورسومها تُعرض بعد اعتماد اتفاق التسوية مع التاجر ومزود الدفع.</li>
          </ul>
        </section>
      </section>
    </main>
  );
}
