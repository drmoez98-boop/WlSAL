"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

type Supplier = { id: string; status: string; store_name: string };
type Category = { id: string; name: string };
function categoryLabel(name: string, zh: boolean) {\n  if (!zh) return name;\n  const translations: Record<string, string> = {\n    "الإلكترونيات": "电子产品", "الكترونيات": "电子产品", "Electronics": "电子产品",\n    "الأزياء": "时尚服饰", "ازياء": "时尚服饰", "Fashion": "时尚服饰",\n    "المنزل والمطبخ": "家居与厨房", "Home & Kitchen": "家居与厨房",\n    "الجمال والعناية": "美容与护理", "Beauty & Care": "美容与护理",\n    "الأطفال": "儿童用品", "Children": "儿童用品",\n    "الرياضة": "运动户外", "Sports": "运动户外",\n    "الكتب": "图书", "Books": "图书",\n    "المستلزمات المكتبية": "办公用品", "Office Supplies": "办公用品",\n  };\n  return translations[name] ?? name;\n}\n\ntype Product = {
  id: string;
  name: string;
  description: string | null;
  supplier_supply_price: number;
  stock: number | null;
  image_url: string | null;
  is_active: boolean | null;
  created_at: string | null;
};

export default function SupplierDashboard({
  supplier,
  onSignOut,
  language = "ar",
}: {
  supplier: Supplier;
  onSignOut: () => void;
  language?: "ar" | "zh";
}) {
  const zh = language === "zh";
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [supplyPrice, setSupplyPrice] = useState("");
  const [stock, setStock] = useState("0");
  const [categoryId, setCategoryId] = useState("");
  const [imageUrl, setImageUrl] = useState("");

  const loadDashboard = useCallback(async () => {
    if (!supabase) {
      setMessage(zh ? "无法连接数据库，请检查网站配置。" : "تعذر الاتصال بقاعدة البيانات. راجع إعدادات الموقع.");
      setLoading(false);
      return;
    }
    setLoading(true);
    const [productResult, categoryResult] = await Promise.all([
      supabase
        .from("products")
        .select("id,name,description,supplier_supply_price,stock,image_url,is_active,created_at")
        .eq("supplier_id", supplier.id)
        .order("created_at", { ascending: false }),
      supabase.from("categories").select("id,name").eq("is_active", true).order("name"),
    ]);
    if (productResult.error) {
      setMessage((zh ? "无法加载产品：" : "تعذر تحميل المنتجات: ") + productResult.error.message);
    } else {
      setProducts((productResult.data ?? []) as Product[]);
    }
    if (categoryResult.error) {
      setMessage((current) => current || (zh ? "无法加载分类：" : "تعذر تحميل التصنيفات: ") + categoryResult.error.message);
    } else {
      setCategories((categoryResult.data ?? []) as Category[]);
    }
    setLoading(false);
  }, [supplier.id, zh]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  async function handleAddProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    if (!supabase) {
      setMessage(zh ? "数据库连接配置不完整。" : "إعدادات الاتصال بقاعدة البيانات غير مكتملة.");
      return;
    }
    if (supplier.status !== "approved") {
      setMessage(zh ? "店铺获批后方可添加产品。" : "إضافة المنتجات متاحة بعد اعتماد المتجر من الإدارة.");
      return;
    }
    const parsedPrice = Number(supplyPrice);
    const parsedStock = Number(stock);
    if (!categoryId || !categories.some((category) => category.id === categoryId)) {
      setMessage(zh ? "请选择有效的产品分类。" : "يرجى اختيار تصنيف صحيح للمنتج.");
      return;
    }
    if (!name.trim() || !Number.isFinite(parsedPrice) || parsedPrice <= 0) {
      setMessage(zh ? "请输入产品名称及大于零的有效价格。" : "أدخل اسم المنتج وسعرًا صحيحًا أكبر من صفر.");
      return;
    }
    if (!Number.isInteger(parsedStock) || parsedStock < 0) {
      setMessage(zh ? "请输入不小于零的有效库存数量。" : "أدخل كمية مخزون صحيحة لا تقل عن صفر.");
      return;
    }
    setSaving(true);
    const { error } = await supabase.from("products").insert({
      supplier_id: supplier.id,
      category_id: categoryId,
      name: name.trim(),
      description: description.trim() || null,
      supplier_supply_price: parsedPrice,
      price: parsedPrice,
      stock: parsedStock,
      image_url: imageUrl.trim() || null,
      is_active: false,
    });
    setSaving(false);
    if (error) {
      setMessage((zh ? "产品添加失败：" : "لم تتم إضافة المنتج: ") + error.message);
      return;
    }
    setName("");
    setDescription("");
    setSupplyPrice("");
    setStock("0");
    setCategoryId("");
    setImageUrl("");
    setMessage(zh ? "产品已保存为未发布草稿。产品发布由 WISAL 管理团队负责。" : "تم حفظ المنتج كمسودة غير منشورة. النشر من اختصاص إدارة وِصال.");
    await loadDashboard();
  }

  return (
    <section lang={zh ? "zh-CN" : "ar"} dir={zh ? "ltr" : "rtl"} className="mt-6 rounded-2xl bg-white p-5 text-[#183b36] shadow-sm md:p-7">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm font-bold text-[#28745d]">{zh ? "供应商控制台" : "لوحة المورد"}</p>
          <h3 className="mt-1 text-2xl font-black">{supplier.store_name}</h3>
          <p className="mt-2 text-sm text-[#71817a]">{zh ? "在此统一管理店铺资料和产品。" : "تابع منتجات متجرك وبياناته من مكان واحد."}</p>
        </div>
        <button type="button" onClick={onSignOut} className="rounded-xl border border-[#dce4de] px-4 py-2 text-sm font-bold">{zh ? "退出登录" : "تسجيل الخروج"}</button>
      </div>

      <div className="mt-5 rounded-xl border border-[#e6e9e4] bg-[#f7f8f5] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-bold">{zh ? "店铺审核状态" : "حالة اعتماد المتجر"}</span>
          <span className={supplier.status === "approved" ? "rounded-full bg-[#e4f3e9] px-3 py-1 text-sm font-bold text-[#28745d]" : supplier.status === "rejected" ? "rounded-full bg-[#fcebea] px-3 py-1 text-sm font-bold text-[#a33d36]" : "rounded-full bg-[#fff3d9] px-3 py-1 text-sm font-bold text-[#8a641c]"}>
            {supplier.status === "approved" ? (zh ? "已批准" : "معتمد") : supplier.status === "rejected" ? (zh ? "未获批准" : "غير معتمد") : (zh ? "审核中" : "قيد المراجعة")}
          </span>
        </div>
        {supplier.status !== "approved" && <p className="mt-2 text-sm leading-6 text-[#68766f]">{zh ? "您可以查看店铺资料，但在管理团队批准前无法添加或发布产品。" : "يمكنك متابعة بيانات المتجر، لكن إضافة المنتجات والنشر غير متاحين حتى اعتماد الإدارة."}</p>}
      </div>

      {supplier.status === "approved" && (
        <form onSubmit={handleAddProduct} className="mt-6 rounded-2xl border border-[#e6e9e4] p-4 md:p-5">
          <h4 className="text-lg font-black">{zh ? "添加新产品" : "إضافة منتج جديد"}</h4>
          <p className="mt-1 text-xs leading-6 text-[#71817a]">{zh ? "产品将保存为未发布草稿，供应商账户无法发布产品。" : "سيُحفظ المنتج كمسودة غير منشورة، ولا يمكن نشره من حساب المورد."}</p>
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            <label className="text-sm font-bold">{zh ? "产品名称" : "اسم المنتج"}
              <input required value={name} onChange={(e) => setName(e.target.value)} className="mt-1 w-full rounded-xl border border-[#dce4de] px-3 py-3 font-normal outline-none focus:border-[#28745d]" />
            </label>
            <label className="text-sm font-bold">{zh ? "约定供货价（客户不可见）" : "سعر التوريد المتفق عليه (لا يظهر للعملاء)"}
              <input required type="number" min="0.01" step="0.01" value={supplyPrice} onChange={(e) => setSupplyPrice(e.target.value)} className="mt-1 w-full rounded-xl border border-[#dce4de] px-3 py-3 font-normal outline-none focus:border-[#28745d]" placeholder="0.00" />
            </label>
            <label className="text-sm font-bold">{zh ? "产品分类" : "التصنيف"}
              <select required value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className="mt-1 w-full rounded-xl border border-[#dce4de] bg-white px-3 py-3 font-normal">
                <option value="" disabled>{zh ? "选择分类" : "اختر التصنيف"}</option>
                {categories.map((category) => <option key={category.id} value={category.id}>{categoryLabel(category.name, zh)}</option>)}
              </select>
            </label>
            <label className="text-sm font-bold">{zh ? "可供数量" : "الكمية المتاحة"}
              <input type="number" min="0" step="1" value={stock} onChange={(e) => setStock(e.target.value)} className="mt-1 w-full rounded-xl border border-[#dce4de] px-3 py-3 font-normal" />
            </label>
            <label className="text-sm font-bold md:col-span-2">{zh ? "产品图片链接（选填）" : "رابط صورة المنتج (اختياري)"}
              <input type="url" value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} className="mt-1 w-full rounded-xl border border-[#dce4de] px-3 py-3 font-normal" placeholder="https://" />
            </label>
            <label className="text-sm font-bold md:col-span-2">{zh ? "产品介绍（选填）" : "وصف المنتج (اختياري)"}
              <textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} className="mt-1 w-full rounded-xl border border-[#dce4de] px-3 py-3 font-normal" />
            </label>
          </div>
          <button disabled={saving} type="submit" className="mt-4 w-full rounded-xl bg-[#28745d] px-5 py-3 font-bold text-white disabled:opacity-60">{saving ? (zh ? "正在保存..." : "جارٍ الحفظ...") : (zh ? "保存为草稿" : "حفظ كمسودة")}</button>
        </form>
      )}

      <div className="mt-6">
        <div className="flex items-center justify-between gap-3">
          <h4 className="text-lg font-black">{zh ? "我的产品" : "منتجات متجري"}</h4>
          <span className="rounded-full bg-[#edf4f0] px-3 py-1 text-sm font-bold">{products.length} {zh ? "件产品" : "منتج"}</span>
        </div>
        {loading ? <p className="py-6 text-sm text-[#71817a]">{zh ? "正在加载产品..." : "جارٍ تحميل المنتجات..."}</p> : products.length === 0 ? <p className="mt-3 rounded-xl bg-[#f7f8f5] p-4 text-sm text-[#71817a]">{zh ? "您的店铺目前还没有登记产品。" : "لا توجد منتجات مسجلة في متجرك حتى الآن."}</p> : (
          <div className="mt-3 grid gap-3 md:grid-cols-2">
            {products.map((product) => (
              <article key={product.id} className="flex gap-3 rounded-xl border border-[#e6e9e4] p-3">
                <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-[#f1f3ef] text-2xl">
                  {product.image_url ? <img src={product.image_url} alt="" className="h-full w-full object-cover" /> : "📦"}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold">{product.name}</p>
                  <p className="mt-1 text-sm text-[#68766f]">{Number(product.supplier_supply_price).toFixed(2)} · {zh ? "库存：" : "المخزون: "}{product.stock ?? 0}</p>
                  <span className={product.is_active ? "mt-2 inline-block rounded-full bg-[#e4f3e9] px-2 py-1 text-xs font-bold text-[#28745d]" : "mt-2 inline-block rounded-full bg-[#fff3d9] px-2 py-1 text-xs font-bold text-[#8a641c]"}>
                    {product.is_active ? (zh ? "已发布" : "منشور") : (zh ? "草稿" : "مسودة")}
                  </span>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
      {message && <p role="status" className="mt-4 rounded-xl bg-[#edf4f0] p-3 text-sm leading-6">{message}</p>}
    </section>
  );
}
