"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "../lib/supabase";

type Product = { id:string; name:string; price:number; stock:number|null; image_url:string|null };
type CartLine = { product:Product; quantity:number };

export default function CustomerOrderCreate() {
  const [products,setProducts]=useState<Product[]>([]);
  const [cart,setCart]=useState<CartLine[]>([]);
  const [city,setCity]=useState("الرياض");
  const [district,setDistrict]=useState("");
  const [address,setAddress]=useState("");
  const [phone,setPhone]=useState("");
  const [loading,setLoading]=useState(true);
  const [saving,setSaving]=useState(false);
  const [message,setMessage]=useState("");
  const requestKey=useRef<string|null>(null);
  const load=useCallback(async()=>{
    await Promise.resolve();
    if(!supabase){setMessage("المتجر غير متصل بقاعدة البيانات.");setLoading(false);return;}
    const {data,error}=await supabase.from("wisal_storefront_products")
      .select("id,name,price,stock,image_url").order("created_at",{ascending:false}).limit(80);
    if(error)setMessage("تعذر تحميل المنتجات المتاحة.");
    else setProducts((data??[]) as Product[]);
    setLoading(false);
  },[]);
  useEffect(()=>{const timer=window.setTimeout(()=>{void load();},0);return()=>window.clearTimeout(timer);},[load]);
  function add(product:Product){
    setCart(current=>{const found=current.find(x=>x.product.id===product.id);if(found)return current.map(x=>x.product.id===product.id?{...x,quantity:Math.min(x.quantity+1,Number(product.stock??0))}:x);return [...current,{product,quantity:1}];});
  }
  function setQuantity(id:string,quantity:number){
    if(quantity<1){setCart(current=>current.filter(x=>x.product.id!==id));return;}
    setCart(current=>current.map(x=>x.product.id===id?{...x,quantity:Math.min(quantity,Number(x.product.stock??0))}:x));
  }
  async function submit(){
    setMessage("");
    const access=await supabase?.auth.getSession();
    const token=access?.data.session?.access_token;
    if(!token){setMessage("سجّل الدخول أولًا لإرسال الطلب.");return;}
    if(!cart.length||!district.trim()||!address.trim()||!/^\\+?[0-9]{8,15}$/.test(phone.trim())){setMessage("أكمل المنتجات والحي والعنوان ورقم الجوال.");return;}
    if(!requestKey.current)requestKey.current=crypto.randomUUID();
    setSaving(true);
    try{
      const response=await fetch("/api/orders",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify({requestKey:requestKey.current,items:cart.map(x=>({productId:x.product.id,quantity:x.quantity})),city,district,deliveryAddress:address,phone})});
      const result=await response.json().catch(()=>({}));
      if(!response.ok){setMessage(result.error||"تعذر إنشاء الطلب.");return;}
      requestKey.current=null;setCart([]);
      setMessage("تم إنشاء الطلب رقم "+String(result.orderId).slice(0,8)+". حُجز المخزون، والطلب غير مدفوع وغير مؤكد.");
      await load();
    }catch{setMessage("تعذر تأكيد استجابة الخادم. أعد المحاولة بنفس الجلسة لتجنب إنشاء طلب مكرر.");}
    finally{setSaving(false);}
  }
  const total=cart.reduce((sum,line)=>sum+Number(line.product.price)*line.quantity,0);
  return <section className="mt-6 rounded-2xl border border-[#e6e9e4] bg-white p-4 shadow-sm md:p-5">
    <h2 className="text-xl font-black">إنشاء طلب جديد</h2>
    <p className="mt-1 text-sm leading-6 text-[#71817a]">اختر المنتجات المتاحة وأرسل طلبًا غير مدفوع. تُثبت الأسعار من قاعدة البيانات ويُحجز المخزون داخل معاملة واحدة. لا يتم تحصيل أي مبلغ.</p>
    {loading?<p className="py-5 text-sm">جارٍ تحميل المنتجات...</p>:products.length===0?<p className="mt-3 rounded-xl bg-[#f7f8f5] p-3 text-sm">لا توجد منتجات منشورة متاحة حاليًا.</p>:
      <div className="mt-4 grid gap-2 sm:grid-cols-2">{products.filter(p=>Number(p.stock??0)>0).map(product=><article key={product.id} className="flex items-center gap-3 rounded-xl border border-[#e6e9e4] p-3">
        {product.image_url?<img src={product.image_url} alt="" className="h-14 w-14 rounded-lg object-cover"/>:<div className="flex h-14 w-14 items-center justify-center rounded-lg bg-[#f2f4f0]">📦</div>}
        <div className="min-w-0 flex-1"><p className="truncate text-sm font-bold">{product.name}</p><p className="text-xs text-[#71817a]">{Number(product.price).toFixed(2)} ر.س · المتاح {product.stock}</p></div>
        <button onClick={()=>add(product)} className="rounded-lg bg-[#28745d] px-3 py-2 text-xs font-bold text-white">إضافة</button>
      </article>)}</div>}
    {cart.length>0&&<div className="mt-4 rounded-xl bg-[#f7f8f5] p-3"><h3 className="font-black">سلة الطلب</h3>{cart.map(line=><div key={line.product.id} className="flex items-center justify-between gap-2 border-b border-[#e6e9e4] py-2 text-sm"><span className="min-w-0 flex-1 truncate">{line.product.name}</span><input aria-label="الكمية" type="number" min="0" max={line.product.stock??0} value={line.quantity} onChange={e=>setQuantity(line.product.id,Number(e.target.value))} className="w-16 rounded-lg border border-[#dce4de] bg-white p-2 text-center"/><span>{(Number(line.product.price)*line.quantity).toFixed(2)} ر.س</span></div>)}<p className="mt-3 text-left font-black">المجموع المبدئي: {total.toFixed(2)} ر.س</p></div>}
    <div className="mt-4 grid gap-3 sm:grid-cols-2">
      <label className="text-sm font-bold">المدينة<input value={city} onChange={e=>setCity(e.target.value)} className="mt-1 w-full rounded-xl border border-[#dce4de] p-3 font-normal"/></label>
      <label className="text-sm font-bold">الحي<input value={district} onChange={e=>setDistrict(e.target.value)} className="mt-1 w-full rounded-xl border border-[#dce4de] p-3 font-normal"/></label>
      <label className="text-sm font-bold sm:col-span-2">العنوان بالتفصيل<textarea value={address} onChange={e=>setAddress(e.target.value)} className="mt-1 w-full rounded-xl border border-[#dce4de] p-3 font-normal"/></label>
      <label className="text-sm font-bold">رقم الجوال<input value={phone} onChange={e=>setPhone(e.target.value)} inputMode="tel" className="mt-1 w-full rounded-xl border border-[#dce4de] p-3 font-normal"/></label>
    </div>
    <button disabled={saving||cart.length===0} onClick={()=>void submit()} className="mt-4 w-full rounded-xl bg-[#28745d] px-5 py-3 font-bold text-white disabled:opacity-50">{saving?"جارٍ إنشاء الطلب وحجز المخزون...":"إرسال الطلب وحجز المخزون"}</button>
    {message&&<p role="status" className="mt-3 rounded-xl bg-[#edf4f0] p-3 text-sm leading-6">{message}</p>}
  </section>;
}
