"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import OrderUpdatesFeed from "./OrderUpdatesFeed";

type Line = { id: string; product_id: string; supplier_id: string; quantity: number; unit_price: number; product_name_snapshot: string | null; fulfillment_status: string };
type Order = { id: string; total_amount: number; items_subtotal: number; delivery_amount: number; tax_amount: number; status: string; payment_status: string; delivery_address: string; delivery_city: string; delivery_district: string; customer_phone: string; created_at: string; order_items: Line[] };

const orderLabels: Record<string,string> = { pending:"بانتظار الدفع", confirmed:"تم التأكيد", shipped:"خرج للتوصيل", delivered:"تم التسليم", cancelled:"ملغي" };
const paymentLabels: Record<string,string> = { unpaid:"غير مدفوع", pending:"قيد التحقق", paid:"مدفوع", failed:"فشل الدفع", refunded:"مسترد" };
const lineLabels: Record<string,string> = { pending:"بانتظار قبول المنشأة", accepted:"تم القبول", preparing:"قيد التجهيز", ready:"جاهز للاستلام", handed_to_courier:"سُلّم لشركة التوصيل", completed:"مكتمل", cancelled:"ملغي" };

export default function OrdersPanel({ mode }: { mode: "customer" | "supplier" | "admin" }) {
  const [orders,setOrders] = useState<Order[]>([]);
  const [loading,setLoading] = useState(true);
  const [message,setMessage] = useState("");
  const [busy,setBusy] = useState("");
  const token = useCallback(async () => {
    if (!supabase) return null;
    const { data } = await supabase.auth.getSession();
    return data.session?.access_token ?? null;
  }, []);
  const load = useCallback(async () => {
    await Promise.resolve();
    const accessToken = await token();
    if (!accessToken) { setMessage("سجّل الدخول لعرض الطلبات."); setLoading(false); return; }
    const response = await fetch("/api/orders",{headers:{Authorization:"Bearer "+accessToken},cache:"no-store"});
    const result = await response.json().catch(()=>({}));
    if (!response.ok) { setMessage(result.error || "تعذر تحميل الطلبات."); setLoading(false); return; }
    setOrders(Array.isArray(result.orders) ? result.orders : []);
    setMessage("");
    setLoading(false);
  },[token]);
  useEffect(()=>{ const timer=window.setTimeout(()=>{void load();},0);return()=>window.clearTimeout(timer); },[load]);

  async function update(orderId:string,status:string,lineId?:string) {
    const accessToken = await token();
    if (!accessToken) { setMessage("انتهت جلسة الدخول."); return; }
    const key = lineId || orderId;
    setBusy(key); setMessage("");
    const response = await fetch("/api/orders/status",{method:"PATCH",headers:{"Content-Type":"application/json",Authorization:"Bearer "+accessToken},body:JSON.stringify({orderId,lineId,status})});
    const result = await response.json().catch(()=>({}));
    if (!response.ok) setMessage(result.error || "تعذر تحديث الحالة.");
    else await load();
    setBusy("");
  }

  return <>
    {mode === "customer" && <OrderUpdatesFeed />}
    <section className="mt-6 rounded-2xl border border-[#e6e9e4] bg-white p-4 shadow-sm md:p-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h2 className="text-xl font-black">{mode==="customer"?"طلباتي":mode==="supplier"?"طلبات منشأتي":"إدارة الطلبات"}</h2><p className="mt-1 text-sm text-[#71817a]">{mode==="customer"?"متابعة حالة طلباتك والمدفوعات.":mode==="supplier"?"الطلبات المدفوعة التي تحتوي على أصناف منشأتك فقط.":"مراجعة الطلبات وحالاتها ومتابعة التنفيذ."}</p></div>
      <button onClick={()=>{setLoading(true);void load();}} className="rounded-xl border border-[#dce4de] px-3 py-2 text-sm font-bold">تحديث</button>
    </div>
    {loading ? <p className="py-6 text-sm text-[#71817a]">جارٍ تحميل الطلبات...</p> : orders.length===0 ? <p className="mt-4 rounded-xl bg-[#f7f8f5] p-4 text-sm text-[#71817a]">{mode==="supplier"?"لا توجد طلبات مدفوعة مخصصة لمنشأتك حاليًا.":"لا توجد طلبات مسجلة حتى الآن."}</p> :
      <div className="mt-4 space-y-3">{orders.map(order=><article key={order.id} className="rounded-xl border border-[#e6e9e4] p-4">
        <div className="flex flex-wrap items-start justify-between gap-2"><div><p className="font-black">طلب #{order.id.slice(0,8).toUpperCase()}</p><p className="mt-1 text-xs text-[#71817a]">{new Date(order.created_at).toLocaleString("ar-SA")}</p></div><div className="flex flex-wrap gap-2"><span className="rounded-full bg-[#edf4f0] px-3 py-1 text-xs font-bold">{order.status==="pending"&&order.payment_status==="paid"?"مدفوع – بانتظار التأكيد":orderLabels[order.status]||order.status}</span><span className="rounded-full bg-[#fff3d9] px-3 py-1 text-xs font-bold">{paymentLabels[order.payment_status]||order.payment_status}</span></div></div>
        {mode!=="supplier" && <div className="mt-3 text-sm text-[#52645b]"><p>{order.delivery_address} · {order.delivery_district}، {order.delivery_city}</p><p>هاتف العميل: {order.customer_phone}</p></div>}
        <div className="mt-3 divide-y divide-[#edf0ec]">{order.order_items.map(line=><div key={line.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm"><div><p className="font-bold">{line.product_name_snapshot||"صنف"}</p><p className="text-xs text-[#71817a]">الكمية: {line.quantity} · {Number(line.unit_price).toFixed(2)} ر.س</p>{mode==="supplier"&&<p className="mt-1 text-xs text-[#28745d]">{lineLabels[line.fulfillment_status]||line.fulfillment_status}</p>}</div>{mode==="supplier" && order.payment_status==="paid" && <div className="flex flex-wrap gap-1">{(line.fulfillment_status==="pending"?["accepted"]:line.fulfillment_status==="accepted"?["preparing"]:line.fulfillment_status==="preparing"?["ready"]:line.fulfillment_status==="ready"?["handed_to_courier"]:line.fulfillment_status==="handed_to_courier"?["completed"]:[]).map(next=><button key={next} disabled={busy===line.id} onClick={()=>void update(order.id,next,line.id)} className="rounded-lg border border-[#dce4de] px-2 py-1 text-xs font-bold disabled:opacity-50">{lineLabels[next]}</button>)}</div>}</div>)}</div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#edf0ec] pt-3">{mode!=="supplier" && <p className="font-black">الإجمالي: {Number(order.total_amount).toFixed(2)} ر.س</p>}{mode==="supplier" && <p className="text-xs text-[#71817a]">بنود منشأتك فقط</p>}{mode==="admin" && <div className="flex flex-wrap gap-1">{(order.status==="pending"?["confirmed","cancelled"]:order.status==="confirmed"?["shipped","cancelled"]:order.status==="shipped"?["delivered"]:[]).map(next=><button key={next} disabled={busy===order.id || (next==="cancelled"?order.payment_status==="paid":order.payment_status!=="paid")} onClick={()=>void update(order.id,next)} className="rounded-lg border border-[#dce4de] px-3 py-1.5 text-xs font-bold disabled:opacity-40">{orderLabels[next]}</button>)}</div>}</div>
      </article>)}</div>}
    {message&&<p role="status" className="mt-3 rounded-xl bg-[#fff3d9] p-3 text-sm">{message}</p>}
    </section>
  </>;
}
