"use client";

import { FormEvent, useState } from "react";

type Product = {
  id: string;
  name: string;
  description: string | null;
  supplier_supply_price: number;
  shipping_cost: number;
  customs_cost: number;
  other_costs: number;
  wisal_margin: number;
  customer_price: number | null;
  storefront_name: string | null;
  storefront_description: string | null;
  storefront_image_url: string | null;
  draft_image_path: string | null;
  draft_image_preview_url?: string | null;
  stock: number | null;
  is_active: boolean | null;
};

type PricingValues = {
  shipping_cost: number;
  customs_cost: number;
  other_costs: number;
  wisal_margin: number;
  storefront_name: string;
  storefront_description: string;
  storefront_image_url: string;
};

export default function AdminProductPricing({
  product,
  busy,
  onSave,
  onToggle,
  onPublishImage,
}: {
  product: Product;
  busy: boolean;
  onSave: (values: PricingValues) => Promise<void>;
  onToggle: () => void;
  onPublishImage: () => void;
}) {
  const [shipping, setShipping] = useState(String(product.shipping_cost ?? 0));
  const [customs, setCustoms] = useState(String(product.customs_cost ?? 0));
  const [other, setOther] = useState(String(product.other_costs ?? 0));
  const [margin, setMargin] = useState(String(product.wisal_margin ?? 0));
  const [storeName, setStoreName] = useState(product.storefront_name || product.name);
  const [storeDescription, setStoreDescription] = useState(product.storefront_description || product.description || "");
  const [storeImage, setStoreImage] = useState(product.storefront_image_url || "");

  const values = [shipping, customs, other, margin].map(Number);
  const valid = values.every((value) => Number.isFinite(value) && value >= 0) && storeName.trim().length > 0;
  const total = Math.round((Number(product.supplier_supply_price) + values.reduce((sum, value) => sum + value, 0)) * 100) / 100;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!valid) return;
    await onSave({
      shipping_cost: values[0],
      customs_cost: values[1],
      other_costs: values[2],
      wisal_margin: values[3],
      storefront_name: storeName.trim(),
      storefront_description: storeDescription.trim(),
      storefront_image_url: storeImage.trim(),
    });
  }

  return (
    <article className="rounded-xl border border-[#e6e9e4] p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-bold">{product.name}</h3>
          <p className="mt-1 text-sm text-[#71817a]">تكلفة التوريد: {Number(product.supplier_supply_price).toFixed(2)} · المخزون: {product.stock ?? 0}</p>
          <p className="mt-1 text-sm font-bold text-[#28745d]">سعر العميل المحسوب: {total.toFixed(2)}</p>
        </div>
        <span className="rounded-full bg-[#f5f1e8] px-3 py-1 text-xs font-bold">{product.is_active ? "منشور" : "مسودة"}</span>
      </div>
      <form onSubmit={submit} className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="text-sm font-bold">تكلفة الشحن
          <input type="number" min="0" step="0.01" required value={shipping} onChange={(event) => setShipping(event.target.value)} className="mt-1 w-full rounded-lg border border-[#dce4de] px-3 py-2 font-normal" />
        </label>
        <label className="text-sm font-bold">التكاليف الجمركية
          <input type="number" min="0" step="0.01" required value={customs} onChange={(event) => setCustoms(event.target.value)} className="mt-1 w-full rounded-lg border border-[#dce4de] px-3 py-2 font-normal" />
        </label>
        <label className="text-sm font-bold">تكاليف أخرى
          <input type="number" min="0" step="0.01" required value={other} onChange={(event) => setOther(event.target.value)} className="mt-1 w-full rounded-lg border border-[#dce4de] px-3 py-2 font-normal" />
        </label>
        <label className="text-sm font-bold">هامش وِصال
          <input type="number" min="0" step="0.01" required value={margin} onChange={(event) => setMargin(event.target.value)} className="mt-1 w-full rounded-lg border border-[#dce4de] px-3 py-2 font-normal" />
        </label>
        <label className="text-sm font-bold sm:col-span-2">اسم المنتج في واجهة العميل
          <input required value={storeName} onChange={(event) => setStoreName(event.target.value)} className="mt-1 w-full rounded-lg border border-[#dce4de] px-3 py-2 font-normal" />
        </label>
        <label className="text-sm font-bold sm:col-span-2">وصف واجهة العميل
          <textarea rows={2} value={storeDescription} onChange={(event) => setStoreDescription(event.target.value)} className="mt-1 w-full rounded-lg border border-[#dce4de] px-3 py-2 font-normal" />
        </label>
        <label className="text-sm font-bold sm:col-span-2">صورة واجهة العميل
          <input type="url" value={storeImage} onChange={(event) => setStoreImage(event.target.value)} placeholder="https://" className="mt-1 w-full rounded-lg border border-[#dce4de] px-3 py-2 font-normal" />
        </label>
        {product.draft_image_path && (
          <div className="rounded-lg border border-[#f0dfb8] bg-[#fff9ed] p-3 sm:col-span-2">
            <p className="text-sm font-bold text-[#8a641c]">توجد صورة مرفوعة من الشريك تنتظر مراجعة الإدارة.</p>
            {product.draft_image_preview_url ? (
              <img src={product.draft_image_preview_url} alt="معاينة صورة المنتج قيد المراجعة" className="mt-3 max-h-56 w-full rounded-lg border border-[#e6e9e4] object-contain" />
            ) : (
              <p className="mt-2 text-xs text-[#9a5b25]">تعذرت معاينة الصورة الآن؛ أعد تحميل لوحة الإدارة قبل اعتمادها.</p>
            )}
            <button type="button" disabled={busy || !product.draft_image_preview_url} onClick={onPublishImage} className="mt-3 rounded-lg bg-[#28745d] px-4 py-2 text-sm font-bold text-white disabled:opacity-60">اعتماد الصورة ونشرها</button>
          </div>
        )}
        <div className="flex flex-wrap gap-2 sm:col-span-2">
          <button type="submit" disabled={busy || !valid} className="rounded-lg bg-[#28745d] px-4 py-2 text-sm font-bold text-white disabled:opacity-60">{busy ? "جارٍ الحفظ..." : "حفظ التسعير"}</button>
          <button type="button" disabled={busy || product.customer_price === null} onClick={onToggle} className="rounded-lg border border-[#dce4de] px-4 py-2 text-sm font-bold disabled:opacity-50">{product.is_active ? "إيقاف النشر" : "نشر للعميل"}</button>
        </div>
        {product.customer_price !== null && <p className="text-xs text-[#71817a] sm:col-span-2">السعر المحفوظ للعميل: {Number(product.customer_price).toFixed(2)}</p>}
      </form>
    </article>
  );
}
