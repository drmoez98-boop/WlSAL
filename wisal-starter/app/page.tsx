"use client";

import { useEffect, useState } from "react";
import SupplierRegistration from "../components/SupplierRegistration";
import { supabase } from "../lib/supabase";

type Category = { id: string; name: string };

const categoryIcons: Record<string, string> = {
  "الإلكترونيات": "📱", "الأزياء": "👕", "المنزل والمطبخ": "🏠", "الجمال والعناية": "✨",
  "الأطفال": "🧸", "الرياضة": "⚽", "الكتب": "📚", "المستلزمات المكتبية": "🖊️",
};

type Product = {
  id: string;
  name: string;
  description: string | null;
  price: number;
  stock: number | null;
  image_url: string | null;
  created_at: string | null;
  category_id: string | null;
};

export default function HomePage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [categoriesError, setCategoriesError] = useState("");
  const [productsLoading, setProductsLoading] = useState(true);
  const [productsError, setProductsError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function loadProducts() {
      if (!supabase) {
        if (!cancelled) {
          setProductsError("تعذر الاتصال بواجهة المنتجات حاليًا.");
          setProductsLoading(false);
        }
        return;
      }

      const [productResult, categoryResult] = await Promise.all([
        supabase
          .from("products")
          .select("id,name,description,price,stock,image_url,created_at,category_id")
          .eq("is_active", true)
          .order("created_at", { ascending: false }),
        supabase.from("categories").select("id,name").eq("is_active", true).order("name"),
      ]);

      if (cancelled) return;

      if (productResult.error) {
        setProductsError("تعذر تحميل المنتجات حاليًا. يرجى المحاولة لاحقًا.");
      } else {
        setProducts((productResult.data ?? []) as Product[]);
      }
      if (categoryResult.error) {
        setCategoriesError("تعذر تحميل التصنيفات من قاعدة البيانات حاليًا.");
      } else {
        setCategories((categoryResult.data ?? []) as Category[]);
      }
      setProductsLoading(false);
    }

    void loadProducts();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <main className="min-h-screen">
      <header className="border-b border-[#e7e3da] bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4">
          <a href="/" className="text-2xl font-black text-wisal-ink">وِصال<span className="text-wisal-gold">.</span></a>
          <nav className="hidden gap-6 text-sm font-semibold text-[#52645f] md:flex">
            <a href="#categories">التصنيفات</a><a href="#how">كيف يعمل وِصال؟</a><a href="#suppliers">للموردين</a>
          </nav>
          <a href="#suppliers" className="rounded-xl bg-wisal-green px-4 py-2 text-sm font-bold text-white">انضم كمورد</a>
        </div>
      </header>

      <section className="mx-auto grid max-w-6xl gap-8 px-4 py-14 md:grid-cols-2 md:items-center md:py-20">
        <div>
          <span className="inline-flex rounded-full bg-[#e7f1ed] px-4 py-2 text-sm font-bold text-wisal-green">سوق عربي متعدد الموردين</span>
          <h1 className="mt-5 text-4xl font-black leading-tight text-wisal-ink md:text-6xl">كل ما تبحث عنه،<br/><span className="text-wisal-green">في وِصال.</span></h1>
          <p className="mt-5 max-w-xl text-lg leading-8 text-[#65736e]">منصة تجمع العملاء بالموردين في مكان واحد، لتجربة تسوق عربية بسيطة وموثوقة.</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <a href="#products" className="rounded-2xl bg-wisal-green px-6 py-3 font-bold text-white">استكشف المنتجات</a>
            <a href="#suppliers" className="rounded-2xl border border-[#cbd8d1] bg-white px-6 py-3 font-bold text-wisal-ink">اعرض منتجاتك</a>
          </div>
          <p className="mt-4 text-xs text-[#8a9690]">نسخة تأسيسية قيد التطوير — لا توجد عمليات شراء أو دفع حقيقية حاليًا.</p>
        </div>
        <div className="rounded-[2rem] bg-[#eaf1ec] p-5 md:p-8">
          <div className="rounded-3xl bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between"><span className="text-sm font-bold text-[#71817a]">WISAL marketplace</span><span className="rounded-full bg-[#f7f0df] px-3 py-1 text-xs font-bold text-[#9a742d]">قريبًا</span></div>
            <div className="mt-8 grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-[#f5f1e8] p-5"><div className="text-3xl">🛍️</div><p className="mt-3 font-bold">تسوق متنوع</p><p className="mt-1 text-xs text-[#77837d]">منتجات من موردين</p></div>
              <div className="rounded-2xl bg-[#edf4f0] p-5"><div className="text-3xl">🤝</div><p className="mt-3 font-bold">موردون</p><p className="mt-1 text-xs text-[#77837d]">فرص للتجار وأصحاب الأعمال</p></div>
              <div className="col-span-2 rounded-2xl bg-wisal-ink p-5 text-white"><p className="text-sm text-[#c8d9d2]">رؤية وِصال</p><p className="mt-2 text-2xl font-black">سوق واحد… فرص أكثر.</p></div>
            </div>
          </div>
        </div>
      </section>

      <section id="categories" className="mx-auto max-w-6xl px-4 py-10">
        <div className="mb-5"><p className="text-sm font-bold text-wisal-green">تصفح بسهولة</p><h2 className="mt-1 text-2xl font-black">تصنيفات متنوعة</h2></div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{categories.map((category) => <button type="button" key={category.id} onClick={() => { setSelectedCategory(category.id); document.getElementById("products")?.scrollIntoView({ behavior: "smooth" }); }} aria-pressed={selectedCategory === category.id} className={`rounded-2xl border p-4 text-right font-bold transition ${selectedCategory === category.id ? "border-wisal-green bg-[#edf4f0]" : "border-[#e9e5dc] bg-white"}`}><span className="mb-3 block text-2xl">{categoryIcons[category.name] ?? "🛍️"}</span>{category.name}</button>)}</div>{categoriesError && <p className="mt-3 text-sm text-[#8a641c]">{categoriesError}</p>}{!categoriesError && categories.length === 0 && <p className="mt-3 text-sm text-[#71817a]">لا توجد تصنيفات مفعّلة حاليًا.</p>}
      </section>

      <section id="products" className="mx-auto max-w-6xl px-4 py-10">
        <p className="text-sm font-bold text-wisal-green">واجهة المتجر</p>
        <h2 className="mt-1 text-2xl font-black">منتجات وِصال</h2>
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" onClick={() => setSelectedCategory("all")} aria-pressed={selectedCategory === "all"} className={`rounded-full px-4 py-2 text-sm font-bold ${selectedCategory === "all" ? "bg-wisal-green text-white" : "border border-[#dce4de] bg-white text-wisal-ink"}`}>الكل</button>
          {categories.map((category) => <button type="button" key={category.id} onClick={() => setSelectedCategory(category.id)} aria-pressed={selectedCategory === category.id} className={`rounded-full px-4 py-2 text-sm font-bold ${selectedCategory === category.id ? "bg-wisal-green text-white" : "border border-[#dce4de] bg-white text-wisal-ink"}`}>{category.name}</button>)}
        </div>
        {productsLoading ? (
          <p className="mt-5 rounded-2xl bg-[#f7f8f5] p-6 text-sm text-[#71817a]">جارٍ تحميل المنتجات المنشورة...</p>
        ) : productsError ? (
          <p role="status" className="mt-5 rounded-2xl bg-[#fff3d9] p-6 text-sm text-[#8a641c]">{productsError}</p>
        ) : products.length === 0 ? (
          <p className="mt-5 rounded-2xl bg-[#f7f8f5] p-6 text-sm text-[#71817a]">لا توجد منتجات منشورة حاليًا. ستظهر المنتجات هنا بعد اعتماد نشرها من إدارة وِصال.</p>
        ) : (
          <div className="mt-5 grid gap-4 sm:grid-cols-2 md:grid-cols-3">
            {products.filter((product) => selectedCategory === "all" || product.category_id === selectedCategory).map((product) => (
              <article key={product.id} className="overflow-hidden rounded-2xl border border-[#e9e5dc] bg-white">
                <div className="flex h-48 items-center justify-center overflow-hidden bg-[#f1f0eb] text-5xl">
                  {product.image_url ? <img src={product.image_url} alt={product.name} className="h-full w-full object-cover" /> : "📦"}
                </div>
                <div className="p-4">
                  <span className="text-xs font-bold text-wisal-green">متاح من مورد وِصال</span>
                  <h3 className="mt-2 font-bold">{product.name}</h3>
                  {product.description && <p className="mt-1 line-clamp-2 text-sm text-[#87928c]">{product.description}</p>}
                  <div className="mt-3 flex items-center justify-between gap-2">
                    <p className="font-black text-wisal-ink">{Number(product.price).toFixed(2)} ر.س</p>
                    <p className="text-xs text-[#87928c]">المخزون: {product.stock ?? 0}</p>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
        {!productsLoading && !productsError && products.length > 0 && products.filter((product) => selectedCategory === "all" || product.category_id === selectedCategory).length === 0 && <p className="mt-5 rounded-2xl bg-[#f7f8f5] p-6 text-sm text-[#71817a]">لا توجد منتجات منشورة في هذا التصنيف حاليًا.</p>}
      </section>

      <section id="how" className="mx-auto max-w-6xl px-4 py-10"><div className="rounded-3xl bg-[#edf3ef] p-7 md:p-10"><h2 className="text-2xl font-black">كيف يعمل وِصال؟</h2><div className="mt-6 grid gap-5 md:grid-cols-3"><div><b>١. المورد ينضم</b><p className="mt-2 text-sm leading-7 text-[#64736c]">يسجل المورد بياناته ويعرض منتجاته بعد اعتماد حسابه.</p></div><div><b>٢. العميل يطلب</b><p className="mt-2 text-sm leading-7 text-[#64736c]">يتصفح العميل المنتجات ويطلب من خلال المنصة عند تفعيل الطلبات والدفع.</p></div><div><b>٣. وِصال ينظم العملية</b><p className="mt-2 text-sm leading-7 text-[#64736c]">تدار الطلبات والعمولات وفق سياسات واضحة وآمنة.</p></div></div></div></section>

      <section id="suppliers" className="mx-auto max-w-6xl px-4 py-10"><div className="rounded-3xl bg-wisal-ink p-8 text-white"><SupplierRegistration /></div></section>
      <footer className="mt-10 border-t border-[#e7e3da] bg-white"><div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-7 text-sm text-[#7b8982] md:flex-row md:justify-between"><span className="font-black text-wisal-ink">وِصال WISAL</span><span>© {new Date().getFullYear()} وِصال — جميع الحقوق محفوظة</span></div></footer>
    </main>
  );
}
