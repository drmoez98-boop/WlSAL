"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

type Supplier = { id: string; status: string; store_name: string };
type Category = { id: string; name: string };
type Product = {
  id: string;
  name: string;
  description: string | null;
  supplier_supply_price: number;
  stock: number | null;
  image_url: string | null;
  is_active: boolean | null;
  created_at: string | null;
};

const copy = {
  ar: {
    dashboard: "لوحة المورد", intro: "تابع منتجات متجرك وبياناته من مكان واحد.", signOut: "تسجيل الخروج",
    approval: "حالة اعتماد المتجر", approved: "معتمد", rejected: "غير معتمد", pending: "قيد المراجعة",
    waiting: "يمكنك متابعة بيانات المتجر، لكن إضافة المنتجات والنشر غير متاحين حتى اعتماد الإدارة.",
    add: "إضافة منتج جديد", draftNote: "سيُحفظ المنتج كمسودة غير منشورة، ولا يمكن نشره من حساب المورد.",
    productName: "اسم المنتج", price: "سعر التوريد المتفق عليه (داخلي)", category: "التصنيف", choose: "اختر التصنيف", stock: "الكمية المتاحة",
    image: "رابط صورة المنتج (اختياري)", description: "وصف المنتج (اختياري)", save: "حفظ كمسودة", saving: "جارٍ الحفظ...",
    myProducts: "منتجات متجري", item: "منتج", loading: "جارٍ تحميل المنتجات...", empty: "لا توجد منتجات مسجلة في متجرك حتى الآن.",
    published: "منشور", draft: "مسودة", db: "تعذر الاتصال بقاعدة البيانات. راجع إعدادات الموقع.",
    loadProducts: "تعذر تحميل المنتجات: ", loadCategories: "تعذر تحميل التصنيفات: ",
    addAfterApproval: "إضافة المنتجات متاحة بعد اعتماد المتجر من الإدارة.", validCategory: "يرجى اختيار تصنيف صحيح للمنتج.",
    validName: "أدخل اسم المنتج وسعرًا صحيحًا أكبر من صفر.", validStock: "أدخل كمية مخزون صحيحة لا تقل عن صفر.",
    saveError: "لم تتم إضافة المنتج: ", saved: "تم حفظ المنتج كمسودة غير منشورة. النشر من اختصاص إدارة وِصال.",
    statusApproved: "معتمد", statusRejected: "غير معتمد", statusPending: "قيد المراجعة",
  },
  zh: {
    dashboard: "供应商控制台", intro: "在一个页面管理您的店铺资料和商品。", signOut: "退出登录",
    approval: "店铺审核状态", approved: "已通过", rejected: "未通过", pending: "审核中",
    waiting: "您可以查看店铺资料。店铺通过审核后，方可添加商品；商品发布由WISAL管理团队负责。",
    add: "添加新商品", draftNote: "商品将保存为未发布的草稿，供应商账户不能直接发布商品。买家端的阿拉伯语和英语商品展示尚未完成，请先保存草稿，暂勿申请发布。",
    productName: "商品名称", price: "约定供货价（仅WISAL内部可见）", category: "商品分类", choose: "请选择分类", stock: "可售库存",
    image: "商品图片链接（选填）", description: "商品描述（选填）", save: "保存为草稿", saving: "正在保存…",
    myProducts: "我的商品", item: "件商品", loading: "正在加载商品…", empty: "您的店铺目前还没有商品。",
    published: "已发布", draft: "草稿", db: "无法连接数据库，请检查网站设置。",
    loadProducts: "加载商品失败：", loadCategories: "加载分类失败：",
    addAfterApproval: "店铺通过管理团队审核后，才能添加商品。", validCategory: "请选择有效的商品分类。",
    validName: "请输入商品名称和大于零的有效价格。", validStock: "请输入不小于零的有效库存数量。",
    saveError: "商品添加失败：", saved: "商品已保存为未发布草稿。商品发布由WISAL管理团队负责。",
    statusApproved: "已通过", statusRejected: "未通过", statusPending: "审核中",
  },
} as const;

const categoryNamesZh: Record<string, string> = {
  "الإلكترونيات": "电子产品",
  "الأزياء والملابس": "服装鞋包",
  "الأطفال": "母婴与儿童",
  "الجمال والعناية": "美妆与个人护理",
  "الرياضة": "运动与户外",
  "الكتب": "图书",
  "المستلزمات المكتبية": "办公用品",
  "المنزل والمطبخ": "家居与厨房",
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
  const t = copy[language];
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [stock, setStock] = useState("0");
  const [categoryId, setCategoryId] = useState("");
  const [imageUrl, setImageUrl] = useState("");

  const loadDashboard = useCallback(async () => {
    if (!supabase) {
      setMessage(t.db);
      setLoading(false);
      return;
    }
    setLoading(true);
    const [productResult, categoryResult] = await Promise.all([
      supabase.from("products").select("id,name,description,supplier_supply_price,stock,image_url,is_active,created_at").eq("supplier_id", supplier.id).order("created_at", { ascending: false }),
      supabase.from("categories").select("id,name").eq("is_active", true).order("name"),
    ]);
    if (productResult.error) setMessage(t.loadProducts + productResult.error.message);
    else setProducts((productResult.data ?? []) as Product[]);
    if (categoryResult.error) setMessage((current) => current || t.loadCategories + categoryResult.error.message);
    else setCategories((categoryResult.data ?? []) as Category[]);
    setLoading(false);
  }, [supplier.id, t]);

  useEffect(() => { void loadDashboard(); }, [loadDashboard]);

  async function handleAddProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    if (!supabase) { setMessage(t.db); return; }
    if (supplier.status !== "approved") { setMessage(t.addAfterApproval); return; }
    const parsedPrice = Number(price);
    const parsedStock = Number(stock);
    if (!categoryId || !categories.some((category) => category.id === categoryId)) { setMessage(t.validCategory); return; }
    if (!name.trim() || !Number.isFinite(parsedPrice) || parsedPrice <= 0) { setMessage(t.validName); return; }
    if (!Number.isInteger(parsedStock) || parsedStock < 0) { setMessage(t.validStock); return; }
    setSaving(true);
    const { error } = await supabase.from("products").insert({
      supplier_id: supplier.id, category_id: categoryId, name: name.trim(),
      description: description.trim() || null,
      // Keep the legacy NOT NULL price column populated for existing schemas.
      // Customer-facing pages read only wisal_storefront_products, never this value.
      price: parsedPrice, supplier_supply_price: parsedPrice, stock: parsedStock,
      image_url: imageUrl.trim() || null, is_active: false,
    });
    setSaving(false);
    if (error) { setMessage(t.saveError + error.message); return; }
    setName(""); setDescription(""); setPrice(""); setStock("0"); setCategoryId(""); setImageUrl("");
    setMessage(t.saved);
    await loadDashboard();
  }

  const statusText = supplier.status === "approved" ? t.statusApproved : supplier.status === "rejected" ? t.statusRejected : t.statusPending;

  return (
    <section dir={language === "zh" ? "ltr" : "rtl"} lang={language === "zh" ? "zh-CN" : "ar"} className="mt-6 rounded-2xl bg-white p-5 text-[#183b36] shadow-sm md:p-7">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm font-bold text-[#28745d]">{t.dashboard}</p>
          <h3 className="mt-1 text-2xl font-black">{supplier.store_name}</h3>
          <p className="mt-2 text-sm text-[#71817a]">{t.intro}</p>
        </div>
        <button type="button" onClick={onSignOut} className="rounded-xl border border-[#dce4de] px-4 py-2 text-sm font-bold">{t.signOut}</button>
      </div>
      <div className="mt-5 rounded-xl border border-[#e6e9e4] bg-[#f7f8f5] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-bold">{t.approval}</span>
          <span className={supplier.status === "approved" ? "rounded-full bg-[#e4f3e9] px-3 py-1 text-sm font-bold text-[#28745d]" : supplier.status === "rejected" ? "rounded-full bg-[#fcebea] px-3 py-1 text-sm font-bold text-[#a33d36]" : "rounded-full bg-[#fff3d9] px-3 py-1 text-sm font-bold text-[#8a641c]"}>{statusText}</span>
        </div>
        {supplier.status !== "approved" && <p className="mt-2 text-sm leading-6 text-[#68766f]">{t.waiting}</p>}
      </div>
      {supplier.status === "approved" && (
        <form onSubmit={handleAddProduct} className="mt-6 rounded-2xl border border-[#e6e9e4] p-4 md:p-5">
          <h4 className="text-lg font-black">{t.add}</h4>
          <p className="mt-1 text-xs leading-6 text-[#71817a]">{t.draftNote}</p>
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            <label className="text-sm font-bold">{t.productName}
              <input required value={name} onChange={(e) => setName(e.target.value)} className="mt-1 w-full rounded-xl border border-[#dce4de] px-3 py-3 font-normal outline-none focus:border-[#28745d]" />
            </label>
            <label className="text-sm font-bold">{t.price}
              <input required type="number" min="0.01" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} className="mt-1 w-full rounded-xl border border-[#dce4de] px-3 py-3 font-normal outline-none focus:border-[#28745d]" placeholder="0.00" />
            </label>
            <label className="text-sm font-bold">{t.category}
              <select required value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className="mt-1 w-full rounded-xl border border-[#dce4de] bg-white px-3 py-3 font-normal">
                <option value="" disabled>{t.choose}</option>
                {categories.map((category) => <option key={category.id} value={category.id}>{language === "zh" ? (categoryNamesZh[category.name] ?? category.name) : category.name}</option>)}
              </select>
            </label>
            <label className="text-sm font-bold">{t.stock}
              <input type="number" min="0" step="1" value={stock} onChange={(e) => setStock(e.target.value)} className="mt-1 w-full rounded-xl border border-[#dce4de] px-3 py-3 font-normal" />
            </label>
            <label className="text-sm font-bold md:col-span-2">{t.image}
              <input type="url" value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} className="mt-1 w-full rounded-xl border border-[#dce4de] px-3 py-3 font-normal" placeholder="https://" />
            </label>
            <label className="text-sm font-bold md:col-span-2">{t.description}
              <textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} className="mt-1 w-full rounded-xl border border-[#dce4de] px-3 py-3 font-normal" />
            </label>
          </div>
          <button disabled={saving} type="submit" className="mt-4 w-full rounded-xl bg-[#28745d] px-5 py-3 font-bold text-white disabled:opacity-60">{saving ? t.saving : t.save}</button>
        </form>
      )}
      <div className="mt-6">
        <div className="flex items-center justify-between gap-3">
          <h4 className="text-lg font-black">{t.myProducts}</h4>
          <span className="rounded-full bg-[#edf4f0] px-3 py-1 text-sm font-bold">{products.length} {t.item}</span>
        </div>
        {loading ? <p className="py-6 text-sm text-[#71817a]">{t.loading}</p> : products.length === 0 ? <p className="mt-3 rounded-xl bg-[#f7f8f5] p-4 text-sm text-[#71817a]">{t.empty}</p> : (
          <div className="mt-3 grid gap-3 md:grid-cols-2">
            {products.map((product) => (
              <article key={product.id} className="flex gap-3 rounded-xl border border-[#e6e9e4] p-3">
                <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-[#f1f3ef] text-2xl">
                  {product.image_url ? <img src={product.image_url} alt="" className="h-full w-full object-cover" /> : "📦"}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold">{product.name}</p>
                  <p className="mt-1 text-sm text-[#68766f]">{Number(product.supplier_supply_price).toFixed(2)} · {t.stock}: {product.stock ?? 0}</p>
                  <span className={product.is_active ? "mt-2 inline-block rounded-full bg-[#e4f3e9] px-2 py-1 text-xs font-bold text-[#28745d]" : "mt-2 inline-block rounded-full bg-[#fff3d9] px-2 py-1 text-xs font-bold text-[#8a641c]"}>{product.is_active ? t.published : t.draft}</span>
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
