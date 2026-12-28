"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "../../lib/supabase";

type Category = { id: string; name: string };
type Product = {
  id: string;
  storefront_name: string;
  storefront_description: string | null;
  customer_price: number;
  stock: number | null;
  storefront_image_url: string | null;
  category_id: string | null;
};

export default function MarketplacePage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [categoryId, setCategoryId] = useState("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function loadCatalog() {
      if (!supabase) {
        setError("كتالوج المنتجات غير متصل بقاعدة البيانات حاليًا.");
        setLoading(false);
        return;
      }
      const [categoryResult, productResult] = await Promise.all([
        supabase.from("categories").select("id,name").eq("is_active", true).order("name"),
        supabase
          .from("products")
          .select("id,storefront_name,storefront_description,customer_price,stock,storefront_image_url,category_id,is_active,created_at")
          .eq("is_active", true)
          .not("customer_price", "is", null)
          .order("created_at", { ascending: false }),
      ]);
      if (!active) return;
      if (categoryResult.error || productResult.error) {
        setError("تعذر تحميل كتالوج وِصال. يرجى المحاولة لاحقًا.");
      } else {
        setCategories((categoryResult.data ?? []) as Category[]);
        setProducts((productResult.data ?? []) as Product[]);
      }
      setLoading(false);
    }
    void loadCatalog();
    return () => { active = false; };
  }, []);

  const visibleProducts = useMemo(() => {
    const term = search.trim().toLocaleLowerCase();
    return products.filter((product) => {
      const matchesCategory = categoryId === "all" || product.category_id === categoryId;
      const matchesSearch = !term || [product.storefront_name, product.storefront_description ?? ""]
        .join(" ").toLocaleLowerCase().includes(term);
      return matchesCategory && matchesSearch;
    });
  }, [products, categoryId, search]);

  return (
    <main dir="rtl" className="min-h-screen bg-[#faf9f6] text-[#20342d]">
      <header className="border-b border-[#e7e3da] bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-5">
          <Link href="/" className="text-2xl font-black">وِصال<span className="text-[#b58b45]">.</span></Link>
          <nav className="flex flex-wrap items-center gap-4 text-sm font-bold text-[#52645f]">
            <Link href="/#services">خدمات الشبكة</Link>
            <Link href="/restaurants">المطاعم</Link>
            <Link href="/cafes">المقاهي</Link>
            <Link href="/supplier">بوابة الشركاء</Link>
          </nav>
        </div>
      </header>

      <section className="bg-[#eaf1ec]">
        <div className="mx-auto max-w-6xl px-4 py-12 md:py-16">
          <span className="inline-flex rounded-full bg-white px-4 py-2 text-sm font-bold text-[#28634f]">السوق الإلكتروني متعدد الموردين</span>
          <h1 className="mt-5 text-4xl font-black leading-tight md:text-6xl">سوق وِصال،<br /><span className="text-[#28634f]">خيارات تجمعها شبكة واحدة.</span></h1>
          <p className="mt-5 max-w-2xl text-lg leading-8 text-[#66756e]">تصفح منتجات متنوعة ضمن واجهة وِصال الموحدة. يتعامل العميل مع وِصال، بينما تتم إدارة التوريد من خلال شبكة الموردين.</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <a href="#catalog" className="rounded-xl bg-[#28634f] px-6 py-3 font-bold text-white">تصفح الكتالوج</a>
            <Link href="/supplier" className="rounded-xl border border-[#cbd8d1] bg-white px-6 py-3 font-bold">انضم كمورد</Link>
          </div>
          <p className="mt-4 text-sm text-[#8a6a32]">الكتالوج للعرض حاليًا؛ الشراء والدفع وتأكيد التوفر غير مفعّلة بعد.</p>
        </div>
      </section>

      <section id="catalog" className="mx-auto max-w-6xl px-4 py-10 md:py-14">
        <div className="mb-6">
          <p className="text-sm font-bold text-[#28634f]">كتالوج المنتجات</p>
          <h2 className="mt-1 text-2xl font-black">اكتشف المنتجات</h2>
        </div>
        <div className="grid gap-3 md:grid-cols-[1fr_260px]">
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="ابحث عن منتج أو وصف..."
            aria-label="ابحث عن منتج"
            className="w-full rounded-xl border border-[#dce4de] bg-white px-4 py-3 outline-none focus:border-[#28634f]"
          />
          <select
            value={categoryId}
            onChange={(event) => setCategoryId(event.target.value)}
            aria-label="تصفية حسب التصنيف"
            className="w-full rounded-xl border border-[#dce4de] bg-white px-4 py-3 outline-none focus:border-[#28634f]"
          >
            <option value="all">كل التصنيفات</option>
            {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
          </select>
        </div>

        {error && <p role="alert" className="mt-5 rounded-xl bg-[#fff3d9] p-4 text-sm text-[#795b20]">{error}</p>}
        {loading ? (
          <p className="mt-6 rounded-xl bg-white p-8 text-center text-[#71817a]">جارٍ تحميل المنتجات...</p>
        ) : visibleProducts.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-dashed border-[#dce4de] bg-white p-10 text-center">
            <div className="text-4xl">🛍️</div>
            <h3 className="mt-4 text-lg font-black">لا توجد منتجات مطابقة حاليًا</h3>
            <p className="mt-2 text-sm leading-7 text-[#71817a]">ستظهر هنا المنتجات التي تعتمدها إدارة وِصال وتنشرها في السوق.</p>
            {(search || categoryId !== "all") && <button onClick={() => { setSearch(""); setCategoryId("all"); }} className="mt-4 rounded-xl bg-[#28634f] px-5 py-3 text-sm font-bold text-white">مسح عوامل التصفية</button>}
          </div>
        ) : (
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {visibleProducts.map((product) => (
              <article key={product.id} className="overflow-hidden rounded-2xl border border-[#e7e3da] bg-white">
                <div className="flex h-52 items-center justify-center bg-[#f1f3ee]">
                  {product.storefront_image_url ? <img src={product.storefront_image_url} alt={product.storefront_name} className="h-full w-full object-cover" /> : <span className="text-5xl">📦</span>}
                </div>
                <div className="p-5">
                  <h3 className="font-black">{product.storefront_name}</h3>
                  {product.storefront_description && <p className="mt-2 line-clamp-2 text-sm leading-6 text-[#71817a]">{product.storefront_description}</p>}
                  <div className="mt-4 flex items-center justify-between gap-3">
                    <span className="text-lg font-black text-[#28634f]">{Number(product.customer_price).toLocaleString("ar-SA")} ر.س</span>
                    <span className="rounded-full bg-[#f5f1e8] px-3 py-1 text-xs font-bold text-[#8a6a32]">للعرض حاليًا</span>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-14">
        <div className="rounded-3xl bg-[#203b32] p-7 text-white md:flex md:items-center md:justify-between md:gap-8 md:p-10">
          <div>
            <h2 className="text-2xl font-black">هل أنت مورد أو تاجر؟</h2>
            <p className="mt-3 max-w-2xl text-sm leading-7 text-[#e1e9e4]">انضم إلى شبكة وِصال وقدّم منتجاتك للمراجعة تمهيدًا لإتاحتها في السوق بعد استكمال إجراءات الاعتماد والتشغيل.</p>
          </div>
          <Link href="/supplier" className="mt-5 inline-flex shrink-0 rounded-xl bg-white px-5 py-3 font-bold text-[#203b32] md:mt-0">بوابة الموردين</Link>
        </div>
      </section>
      <footer className="border-t border-[#e7e3da] bg-white px-4 py-7 text-center text-sm text-[#7b8982]">© {new Date().getFullYear()} وِصال WISAL</footer>
    </main>
  );
}
