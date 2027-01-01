"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import OrdersPanel from "./OrdersPanel";

type Supplier = { id: string; status: string; store_name: string; business_type: "marketplace_supplier" | "restaurant" | "cafe" | "grocery"; city?: string | null; country?: string | null; phone?: string | null; description?: string | null };
type Category = { id: string; name: string };
type Product = {
  id: string;
  name: string;
  description: string | null;
  price: number;
  stock: number | null;
  image_url: string | null;
  category_id?: string | null;
  is_active: boolean | null;
  created_at: string | null;
};

export default function SupplierDashboard({
  supplier,
  onSignOut,
}: {
  supplier: Supplier;
  onSignOut: () => void;
}) {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [stock, setStock] = useState("0");
  const [categoryId, setCategoryId] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [profileName, setProfileName] = useState(supplier.store_name);
  const [profilePhone, setProfilePhone] = useState(supplier.phone ?? "");
  const [profileCity, setProfileCity] = useState(supplier.city ?? "");
  const [profileCountry, setProfileCountry] = useState(supplier.country ?? "");
  const [profileDescription, setProfileDescription] = useState(supplier.description ?? "");
  const [savingProfile, setSavingProfile] = useState(false);

  const loadDashboard = useCallback(async () => {
    if (!supabase) {
      setMessage("تعذر الاتصال بقاعدة البيانات. راجع إعدادات الموقع.");
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      const accessToken = sessionData.session?.access_token;
      if (sessionError || !accessToken) {
        setMessage("انتهت جلسة الدخول. سجّل الدخول مرة أخرى.");
        return;
      }
      const [productResponse, categoryResult] = await Promise.all([
        fetch("/api/supplier/products", {
          headers: { Authorization: "Bearer " + accessToken },
          cache: "no-store",
        }),
        supabase.from("categories").select("id,name").eq("is_active", true).order("name"),
      ]);
      const productPayload = await productResponse.json().catch(() => ({}));
      if (!productResponse.ok) {
        setMessage(typeof productPayload.error === "string" ? productPayload.error : "تعذر تحميل المنتجات.");
      } else {
        setProducts((Array.isArray(productPayload.products) ? productPayload.products : []) as Product[]);
      }
      if (categoryResult.error) {
        setMessage((current) => current || "تعذر تحميل التصنيفات: " + categoryResult.error.message);
      } else {
        setCategories((categoryResult.data ?? []) as Category[]);
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "تعذر تحميل بيانات المتجر حاليًا.");
    } finally {
      setLoading(false);
    }
  }, [supplier.id]);

  useEffect(() => {
    // Dashboard state is populated after the Supabase requests resolve.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadDashboard();
  }, [loadDashboard]);

  async function handleSaveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    if (!supabase) {
      setMessage("إعدادات الاتصال بقاعدة البيانات غير مكتملة.");
      return;
    }
    if (!profileName.trim() || !profilePhone.trim()) {
      setMessage("اسم النشاط ورقم الهاتف مطلوبان.");
      return;
    }
    setSavingProfile(true);
    const { error } = await supabase.from("suppliers").update({
      store_name: profileName.trim(),
      phone: profilePhone.trim(),
      city: profileCity.trim() || null,
      country: profileCountry.trim() || null,
      description: profileDescription.trim() || null,
    }).eq("id", supplier.id);
    setSavingProfile(false);
    if (error) {
      setMessage("تعذر حفظ بيانات النشاط: " + error.message);
      return;
    }
    setMessage("تم حفظ بيانات النشاط بنجاح.");
  }

  async function handleAddProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    if (!supabase) {
      setMessage("إعدادات الاتصال بقاعدة البيانات غير مكتملة.");
      return;
    }
    if (supplier.status !== "approved") {
      setMessage("إضافة المنتجات متاحة بعد اعتماد المتجر من الإدارة.");
      return;
    }
    const parsedPrice = Number(price);
    const parsedStock = Number(stock);
    if (supplier.business_type === "marketplace_supplier" && (!categoryId || !categories.some((category) => category.id === categoryId))) {
      setMessage("يرجى اختيار تصنيف صحيح للمنتج.");
      return;
    }
    if (!name.trim() || !Number.isFinite(parsedPrice) || parsedPrice <= 0) {
      setMessage("أدخل اسم المنتج وسعرًا صحيحًا أكبر من صفر.");
      return;
    }
    if (!Number.isInteger(parsedStock) || parsedStock < 0) {
      setMessage("أدخل كمية مخزون صحيحة لا تقل عن صفر.");
      return;
    }
    setSaving(true);
    try {
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      const accessToken = sessionData.session?.access_token;
      if (sessionError || !accessToken) {
        setMessage("انتهت جلسة الدخول. سجّل الدخول مرة أخرى.");
        return;
      }

      const response = await fetch(editingProductId ? "/api/supplier/products/update" : "/api/supplier/products", {
        method: editingProductId ? "PATCH" : "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          ...(editingProductId ? { productId: editingProductId } : {}),
          categoryId: categoryId || null,
          name: name.trim(),
          description: description.trim(),
          price: parsedPrice,
          stock: parsedStock,
          imageUrl: imageUrl.trim(),
        }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        setMessage(typeof result.error === "string" ? result.error : "لم تتم إضافة المنتج.");
        return;
      }
      const wasEditing = Boolean(editingProductId);
      let imageMessage = "";
      if (imageFile && typeof result.product?.id === "string") {
        const formData = new FormData();
        formData.set("productId", result.product.id);
        formData.set("image", imageFile);
        const imageResponse = await fetch("/api/supplier/products/image", {
          method: "POST",
          headers: { Authorization: "Bearer " + accessToken },
          body: formData,
        });
        const imageResult = await imageResponse.json().catch(() => ({}));
        if (!imageResponse.ok) {
          imageMessage = typeof imageResult.error === "string"
            ? " تم حفظ المنتج، لكن تعذر رفع الصورة: " + imageResult.error
            : " تم حفظ المنتج، لكن تعذر رفع الصورة.";
        } else {
          imageMessage = " تم رفع الصورة للمراجعة الخاصة.";
        }
      }
      setEditingProductId(null);
      setName("");
      setDescription("");
      setPrice("");
      setStock("0");
      setCategoryId("");
      setImageUrl("");
      setImageFile(null);
      setMessage((wasEditing ? "تم تحديث المنتج وإعادته للمراجعة؛ لن يظهر حتى اعتماد الإدارة وإعادة التسعير." : supplier.business_type === "marketplace_supplier" ? "تم حفظ المنتج كمسودة غير منشورة. النشر من اختصاص إدارة وِصال." : "تم حفظ الصنف كمسودة غير منشورة. ستراجعه الإدارة قبل إتاحته للعملاء.") + imageMessage);
      await loadDashboard();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "تعذر إضافة المنتج حاليًا.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="mt-6 rounded-2xl bg-white p-5 text-[#183b36] shadow-sm md:p-7">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm font-bold text-[#28745d]">لوحة المورد</p>
          <h3 className="mt-1 text-2xl font-black">{profileName}</h3>
          <p className="mt-2 text-sm text-[#71817a]">{({ marketplace_supplier: "مورد منتجات", restaurant: "مطعم ووجبات", cafe: "نشاط سابق غير متاح", grocery: "بقالة واحتياجات يومية" } as Record<string, string>)[supplier.business_type] ?? "شريك وِصال"} · {[profileCity, profileCountry].filter(Boolean).join("، ")}</p>
        </div>
        <button type="button" onClick={onSignOut} className="rounded-xl border border-[#dce4de] px-4 py-2 text-sm font-bold">تسجيل الخروج</button>
      </div>

      <form onSubmit={handleSaveProfile} className="mt-5 rounded-2xl border border-[#e6e9e4] bg-white p-4">
        <h4 className="font-black">بيانات النشاط ووسائل التواصل</h4>
        <p className="mt-1 text-xs leading-6 text-[#71817a]">يمكنك تحديث بيانات منشأتك. لا تغيّر هذه البيانات حالة الاعتماد أو تمنح صلاحية النشر.</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="text-sm font-bold">اسم المنشأة
            <input required value={profileName} onChange={(e) => setProfileName(e.target.value)} className="mt-1 w-full rounded-xl border border-[#dce4de] px-3 py-3 font-normal" />
          </label>
          <label className="text-sm font-bold">رقم الهاتف
            <input required type="tel" value={profilePhone} onChange={(e) => setProfilePhone(e.target.value)} className="mt-1 w-full rounded-xl border border-[#dce4de] px-3 py-3 font-normal" />
          </label>
          <label className="text-sm font-bold">المدينة
            <input value={profileCity} onChange={(e) => setProfileCity(e.target.value)} className="mt-1 w-full rounded-xl border border-[#dce4de] px-3 py-3 font-normal" />
          </label>
          <label className="text-sm font-bold">الدولة
            <input value={profileCountry} onChange={(e) => setProfileCountry(e.target.value)} className="mt-1 w-full rounded-xl border border-[#dce4de] px-3 py-3 font-normal" />
          </label>
          <label className="text-sm font-bold sm:col-span-2">نبذة عن النشاط
            <textarea rows={3} value={profileDescription} onChange={(e) => setProfileDescription(e.target.value)} className="mt-1 w-full rounded-xl border border-[#dce4de] px-3 py-3 font-normal" />
          </label>
        </div>
        <button type="submit" disabled={savingProfile} className="mt-3 rounded-xl bg-[#28745d] px-5 py-3 text-sm font-bold text-white disabled:opacity-60">{savingProfile ? "جارٍ الحفظ..." : "حفظ بيانات النشاط"}</button>
      </form>

      <div className="mt-5 rounded-xl border border-[#e6e9e4] bg-[#f7f8f5] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-bold">حالة اعتماد المتجر</span>
          <span className={supplier.status === "approved" ? "rounded-full bg-[#e4f3e9] px-3 py-1 text-sm font-bold text-[#28745d]" : supplier.status === "rejected" ? "rounded-full bg-[#fcebea] px-3 py-1 text-sm font-bold text-[#a33d36]" : "rounded-full bg-[#fff3d9] px-3 py-1 text-sm font-bold text-[#8a641c]"}>
            {supplier.status === "approved" ? "معتمد" : supplier.status === "rejected" ? "غير معتمد" : "قيد المراجعة"}
          </span>
        </div>
        {supplier.status !== "approved" && <p className="mt-2 text-sm leading-6 text-[#68766f]">يمكنك متابعة بيانات المتجر، لكن إضافة المنتجات والنشر غير متاحين حتى اعتماد الإدارة.</p>}{(supplier.business_type === "cafe" || supplier.business_type === "grocery") && <p className="mt-2 text-sm leading-6 text-[#68766f]">هذا النشاط مؤجل حاليًا خارج نطاق إطلاق وِصال. تم الاحتفاظ ببيانات الحساب السابقة دون إتاحة إضافة أصناف جديدة.</p>}
      </div>

      {supplier.status === "approved" && supplier.business_type !== "cafe" && supplier.business_type !== "grocery" && (
        <form onSubmit={handleAddProduct} className="mt-6 rounded-2xl border border-[#e6e9e4] p-4 md:p-5">
          <h4 className="text-lg font-black">{editingProductId ? "تعديل المنتج وإرساله للمراجعة" : supplier.business_type === "restaurant" ? "إضافة صنف إلى قائمة الطعام" : supplier.business_type === "grocery" ? "إضافة صنف إلى كتالوج البقالة" : "إضافة منتج جديد"}</h4>
          <p className="mt-1 text-xs leading-6 text-[#71817a]">هذا هو السعر الأساسي الذي يقدمه الشريك؛ السعر النهائي للعميل يُحدد بعد مراجعة الإدارة وإضافة التكاليف والهامش المعتمد. سيُحفظ الصنف كمسودة غير منشورة، ولا توجد طلبات أو مدفوعات مفعّلة.</p>
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            <label className="text-sm font-bold">{supplier.business_type === "marketplace_supplier" ? "اسم المنتج" : "اسم الصنف"}
              <input required value={name} onChange={(e) => setName(e.target.value)} className="mt-1 w-full rounded-xl border border-[#dce4de] px-3 py-3 font-normal outline-none focus:border-[#28745d]" />
            </label>
            <label className="text-sm font-bold">{supplier.business_type === "marketplace_supplier" ? "سعر التوريد لوِصال" : "السعر الأساسي للصنف قبل تكاليف وِصال"}
              <input required type="number" min="0.01" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} className="mt-1 w-full rounded-xl border border-[#dce4de] px-3 py-3 font-normal outline-none focus:border-[#28745d]" placeholder="0.00" />
            </label>
            {supplier.business_type === "marketplace_supplier" && <label className="text-sm font-bold">التصنيف
              <select required value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className="mt-1 w-full rounded-xl border border-[#dce4de] bg-white px-3 py-3 font-normal">
                <option value="" disabled>اختر التصنيف</option>
                {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
              </select>
            </label>}
            <label className="text-sm font-bold">الكمية المتاحة
              <input type="number" min="0" step="1" value={stock} onChange={(e) => setStock(e.target.value)} className="mt-1 w-full rounded-xl border border-[#dce4de] px-3 py-3 font-normal" />
            </label>
            <label className="text-sm font-bold md:col-span-2">رفع صورة المنتج (اختياري، JPEG أو PNG أو WebP، بحد أقصى 5 ميجابايت)
              <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => setImageFile(e.target.files?.[0] ?? null)} className="mt-1 w-full rounded-xl border border-[#dce4de] px-3 py-3 font-normal" />
            </label>
            <label className="text-sm font-bold md:col-span-2">أو رابط صورة خارجي (اختياري)
              <input type="url" value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} className="mt-1 w-full rounded-xl border border-[#dce4de] px-3 py-3 font-normal" placeholder="https://" />
            </label>
            <label className="text-sm font-bold md:col-span-2">وصف المنتج (اختياري)
              <textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} className="mt-1 w-full rounded-xl border border-[#dce4de] px-3 py-3 font-normal" />
            </label>
          </div>
          <button disabled={saving} type="submit" className="mt-4 w-full rounded-xl bg-[#28745d] px-5 py-3 font-bold text-white disabled:opacity-60">{saving ? "جارٍ الحفظ..." : editingProductId ? "حفظ التعديلات وإعادة المراجعة" : "حفظ كمسودة"}</button>
        </form>
      )}

      <OrdersPanel mode="supplier" />

      <div className="mt-6">
          <div className="flex items-center justify-between gap-3">
              <h4 className="text-lg font-black">{supplier.business_type === "restaurant" ? "أصناف قائمة الطعام" : supplier.business_type === "grocery" ? "أصناف كتالوج البقالة" : "منتجات متجري"}</h4>
              <span className="rounded-full bg-[#edf4f0] px-3 py-1 text-sm font-bold">{products.length} منتج</span>
            </div>
            {loading ? <p className="py-6 text-sm text-[#71817a]">جارٍ تحميل المنتجات...</p> : products.length === 0 ? <p className="mt-3 rounded-xl bg-[#f7f8f5] p-4 text-sm text-[#71817a]">لا توجد منتجات مسجلة في متجرك حتى الآن.</p> : (
              <div className="mt-3 grid gap-3 md:grid-cols-2">
                {products.map((product) => (
                  <article key={product.id} className="flex gap-3 rounded-xl border border-[#e6e9e4] p-3">
                    <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-[#f1f3ef] text-2xl">
                      {product.image_url ? <img src={product.image_url} alt="" className="h-full w-full object-cover" /> : "📦"}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-bold">{product.name}</p>
                      <p className="mt-1 text-sm text-[#68766f]">{Number(product.price).toFixed(2)} · المخزون: {product.stock ?? 0}</p>
                      <button type="button" onClick={() => { setEditingProductId(product.id); setName(product.name); setDescription(product.description ?? ""); setPrice(String(product.price)); setStock(String(product.stock ?? 0)); setImageUrl(product.image_url ?? ""); setCategoryId(product.category_id ?? ""); setImageFile(null); setMessage("عدّل البيانات ثم احفظها؛ سيعود المنتج للمراجعة ولن يبقى منشورًا أثناء مراجعة التعديل."); window.scrollTo({ top: 0, behavior: "smooth" }); }} className="mt-2 rounded-lg border border-[#28745d] px-3 py-1 text-xs font-bold text-[#28745d]">تعديل وإعادة للمراجعة</button>
                      <span className={product.is_active ? "mt-2 inline-block rounded-full bg-[#e4f3e9] px-2 py-1 text-xs font-bold text-[#28745d]" : "mt-2 inline-block rounded-full bg-[#fff3d9] px-2 py-1 text-xs font-bold text-[#8a641c]"}>
                        {product.is_active ? "منشور" : "مسودة"}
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
