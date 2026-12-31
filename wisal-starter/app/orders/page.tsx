import { redirect } from "next/navigation";
import Link from "next/link";
import { createSupabaseServerClient } from "../../lib/supabase/server";
import OrdersPanel from "../../components/OrdersPanel";
import CustomerOrderCreate from "../../components/CustomerOrderCreate";

export default async function CustomerOrdersPage() {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/");
  const { data: profile, error } = await supabase.from("profiles")
    .select("role").eq("id", user.id).maybeSingle();
  if (error || profile?.role !== "customer") redirect("/");
  return <main dir="rtl" className="min-h-screen bg-[#f5f7f4] px-4 py-8 text-[#183b36]">
    <div className="mx-auto max-w-5xl">
      <header className="flex items-center justify-between rounded-2xl bg-white p-5 shadow-sm">
        <div><p className="text-sm font-bold text-[#28745d]">WISAL</p><h1 className="mt-1 text-2xl font-black">متابعة طلباتي</h1></div>
        <Link href="/" className="rounded-xl border border-[#dce4de] px-4 py-2 text-sm font-bold">العودة للمتجر</Link>
      </header>
      <CustomerOrderCreate />
      <OrdersPanel mode="customer" />
      <p className="mt-4 text-center text-xs text-[#87928c]">لا يتم تأكيد الطلب أو تحصيل أي مبلغ قبل استكمال متطلبات التشغيل والدفع النظامي.</p>
    </div>
  </main>;
}
