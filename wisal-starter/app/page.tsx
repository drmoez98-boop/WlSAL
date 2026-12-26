"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "../lib/supabase";

type Category = { id: string; name: string };
type Product = {
  id: string;
  name: string;
  description: string | null;
  price: number;
  stock: number | null;
  image_url: string | null;
  category_id: string | null;
};

const categoryIcons = ["📱", "👕", "🏠", "✨", "🧸", "⚽", "📚", "🖊️"];

function iconForCategory(name: string, index: number) {
  const value = name.toLowerCase();
  if (value.includes("إلكتر") || value.includes("الكتر") || value.includes("elect")) return "📱";
  if (value.includes("أزياء") || value.includes("ازياء") || value.includes("fashion")) return "👕";
  if (value.includes("منزل") || value.includes("مطبخ") || value.includes("home")) return "🏠";
  if (value.includes("جمال") || value.includes("عناية") || value.includes("beauty")) return "✨";
  if (value.includes("أطفال") || value.includes("اطفال") || value.includes("children")) return "🧸";
  if (value.includes("رياض") || value.includes("sport")) return "⚽";
  if (value.includes("كتب") || value.includes("book")) return "📚";
  if (value.includes("مكتب") || value.includes("office")) return "🖊️";
  return categoryIcons[index % categoryIcons.length];
}

export default function HomePage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [cartItems, setCartItems] = useState<Array<{ productId: string; quantity: number }>>([]);
  const [cartLoaded, setCartLoaded] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("wisal-cart-v1");
      const parsed = saved ? JSON.parse(saved) : [];
      if (Array.isArray(parsed)) {
        setCartItems(parsed.filter((item) =>
          item && typeof item.productId === "string" &&
          Number.isInteger(item.quantity) && item.quantity > 0
        ));
      }
    } catch {
      setCartItems([]);
    }
    setCartLoaded(true);
  }, []);

  useEffect(() => {
    if (cartLoaded) localStorage.setItem("wisal-cart-v1", JSON.stringify(cartItems));
  }, [cartItems, cartLoaded]);

  useEffect(() => {
    let active = true;

    async function loadStore() {
      if (!supabase) {
        if (active) {
          setLoadError("المتجر غير متصل بقاعدة البيانات حاليًا.");
          setLoading(false);
        }
        return;
      }

      // Load each public storefront resource independently. A category query failure
      // must not hide products, and a product query failure must not hide categories.
      const [categoryResult, productResult] = await Promise.all([
        supabase.from("categories").select("id,name").eq("is_active", true).order("name"),
        supabase
          .from("wisal_storefront_products")
          .select("id,name,description,price,stock,image_url,category_id")
          .order("created_at", { ascending: false }),
      ]);

      if (!active) return;

      const errors = [categoryResult.error, productResult.error].filter(Boolean);
      if (!categoryResult.error) {
        setCategories((categoryResult.data ?? []) as Category[]);
      }
      if (!productResult.error) {
        setProducts((productResult.data ?? []) as Product[]);
      }
      setLoadError(
        errors.length
          ? "تعذر تحميل بعض بيانات المتجر. يرجى تحديث الصفحة لاحقًا."
          : ""
      );
      setLoading(false);
    }

    void loadStore();
    return () => {
      active = false;
    };
  }, []);

  const visibleProducts = useMemo(
    () =>
      selectedCategory
        ? products.filter((product) => product.category_id === selectedCategory)
        : products,
    [products, selectedCategory]
  );

  function chooseCategory(id: string) {
    setSelectedCategory((current) => (current === id ? null : id));
    document.getElementById("products")?.scrollIntoView({ behavior: "smooth" });
  }

  function addToCart(product: Product) {
    setCartItems((current) => {
      const existing = current.find((item) => item.productId === product.id);
      if (existing) {
        return current.map((item) => item.productId === product.id
          ? { ...item, quantity: Math.min(20, item.quantity + 1, product.stock ?? 20) }
          : item);
      }
      return [...current, { productId: product.id, quantity: 1 }];
    });
  }

  const cartCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <main className="min-h-screen">
      <header className="border-b border-[#e7e3da] bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4">
          <a href="/" className="text-2xl font-black text-wisal-ink">وِصال<span className="text-wisal-gold">.</span></a>
          <nav className="order-3 flex w-full flex-wrap gap-x-5 gap-y-2 text-xs font-semibold text-[#52645f] md:order-none md:w-auto md:gap-6 md:text-sm">
            <a href="#categories">التصنيفات</a><a href="/nearby" className="font-bold text-wisal-green">اطلب من حولك</a><a href="/how" className="rounded-lg px-1 py-2">كيف يعمل وِصال؟</a><a href="/supplier">بوابة الموردين</a>
          </nav>
          <div className="flex items-center gap-2">
            <a href="/account" className="rounded-xl border border-[#cbd8d1] px-3 py-2 text-xs font-bold text-wisal-ink">حساب العميل</a>
            <a href="/checkout" className="rounded-xl bg-wisal-green px-4 py-2 text-sm font-bold text-white">السلة ({cartCount})</a>
            <a href="/supplier" className="hidden rounded-xl border border-[#cbd8d1] px-3 py-2 text-xs font-bold text-wisal-green sm:inline-flex">انضم كمورد</a>
          </div>
        </div>
      </header>

      <section className="mx-auto grid max-w-6xl gap-8 px-4 py-14 md:grid-cols-2 md:items-center md:py-20">
        <div>
          <span className="inline-flex rounded-full bg-[#e7f1ed] px-4 py-2 text-sm font-bold text-wisal-green">سوق عربي متعدد الموردين</span>
          <h1 className="mt-5 text-4xl font-black leading-tight text-wisal-ink md:text-6xl">كل ما تبحث عنه،<br/><span className="text-wisal-green">في وِصال.</span></h1>
          <p className="mt-5 max-w-xl text-lg leading-8 text-[#65736e]">منصة تجمع العملاء بالموردين في مكان واحد، لتجربة تسوق عربية بسيطة وموثوقة.</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <a href="#products" className="rounded-2xl bg-wisal-green px-6 py-3 font-bold text-white">استكشف المنتجات</a>
            <a href="/supplier" className="rounded-2xl border border-[#cbd8d1] bg-white px-6 py-3 font-bold text-wisal-ink">اعرض منتجاتك</a>
          </div>
          <p className="mt-4 text-xs text-[#8a9690]">نسخة تأسيسية قيد التطوير — لا توجد عمليات شراء أو دفع حقيقية حاليًا.</p>
        </div>
        <div className="rounded-[2rem] bg-[#eaf1ec] p-5 md:p-8">
          <div className="rounded-3xl bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between"><span className="text-sm font-bold text-[#71817a]">WISAL marketplace</span><span className="rounded-full bg-[#f7f0df] px-3 py-1 text-xs font-bold text-[#9a742d]">متجر وِصال</span></div>
            <div className="mt-8 grid grid-cols-2 gap-3">
              <a href="#products" className="rounded-2xl bg-[#f5f1e8] p-5 transition hover:-translate-y-1 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-wisal-green"><div className="text-3xl">🛍️</div><p className="mt-3 font-bold">تسوق متنوع</p><p className="mt-1 text-xs text-[#77837d]">منتجات من موردين</p><span className="mt-3 block text-xs font-bold text-wisal-green">استكشف المنتجات ←</span></a>
              <a href="/supplier" className="rounded-2xl bg-[#edf4f0] p-5 transition hover:-translate-y-1 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-wisal-green"><div className="text-3xl">🤝</div><p className="mt-3 font-bold">موردون</p><p className="mt-1 text-xs text-[#77837d]">فرص للتجار وأصحاب الأعمال</p><span className="mt-3 block text-xs font-bold text-wisal-green">انضم كمورد ←</span></a>
              <div className="col-span-2 rounded-2xl bg-wisal-ink p-5 text-white"><p className="text-sm text-[#c8d9d2]">رؤية وِصال</p><p className="mt-2 text-2xl font-black">سوق واحد… فرص أكثر.</p></div>
            </div>
          </div>
        </div>
      </section>

      <section id="categories" className="mx-auto max-w-6xl px-4 py-10">
        <div className="mb-5"><p className="text-sm font-bold text-wisal-green">تصفح بسهولة</p><h2 className="mt-1 text-2xl font-black">تصنيفات متنوعة</h2><p className="mt-2 text-sm text-[#71817a]">اضغط على أي تصنيف لعرض منتجاته.</p></div>
        {loading ? <p className="rounded-xl bg-white p-5 text-sm text-[#71817a]">جارٍ تحميل التصنيفات...</p> : categories.length === 0 ? <p className="rounded-xl bg-white p-5 text-sm text-[#71817a]">لا توجد تصنيفات متاحة حاليًا.</p> : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {categories.map((category, index) => (
              <button
                type="button"
                key={category.id}
                onClick={() => chooseCategory(category.id)}
                aria-pressed={selectedCategory === category.id}
                className={`rounded-2xl border p-4 text-right font-bold transition hover:border-wisal-green hover:bg-[#f4f8f5] ${selectedCategory === category.id ? "border-wisal-green bg-[#e7f1ed] text-wisal-green" : "border-[#e9e5dc] bg-white"}`}
              >
                <span className="mb-3 block text-2xl">{iconForCategory(category.name, index)}</span>
                {category.name}
              </button>
            ))}
          </div>
        )}
      </section>

      <section id="products" className="mx-auto max-w-6xl px-4 py-10">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div><p className="text-sm font-bold text-wisal-green">واجهة المتجر</p><h2 className="mt-1 text-2xl font-black">{selectedCategory ? categories.find((item) => item.id === selectedCategory)?.name : "منتجات وِصال"}</h2><p className="mt-2 text-sm text-[#71817a]">المنتجات المنشورة والمعتمدة للعرض فقط.</p></div>
          {selectedCategory && <button type="button" onClick={() => setSelectedCategory(null)} className="rounded-xl border border-[#cbd8d1] px-4 py-2 text-sm font-bold text-wisal-green">عرض كل المنتجات</button>}
        </div>
        {loadError && <p role="alert" className="mt-5 rounded-xl bg-[#fff3d9] p-4 text-sm leading-6 text-[#795b20]">{loadError}</p>}
        {loading ? <p className="mt-5 rounded-xl bg-white p-5 text-sm text-[#71817a]">جارٍ تحميل المنتجات...</p> : visibleProducts.length === 0 ? (
          <p className="mt-5 rounded-xl border border-dashed border-[#dce4de] bg-white p-8 text-center text-sm leading-7 text-[#71817a]">{selectedCategory ? "لا توجد منتجات منشورة في هذا التصنيف حتى الآن." : "لا توجد منتجات منشورة حاليًا. ستظهر المنتجات هنا بعد اعتمادها ونشرها من إدارة وِصال."}</p>
        ) : (
          <div className="mt-5 grid gap-4 sm:grid-cols-2 md:grid-cols-3">
            {visibleProducts.map((product) => (
              <article key={product.id} className="overflow-hidden rounded-2xl border border-[#e9e5dc] bg-white">
                <div className="flex h-48 items-center justify-center overflow-hidden bg-[#f1f0eb] text-5xl">
                  {product.image_url ? <img src={product.image_url} alt={product.name} loading="lazy" className="h-full w-full object-cover" /> : "📦"}
                </div>
                <div className="p-4">
                  <h3 className="font-bold text-wisal-ink">{product.name}</h3>
                  {product.description && <p className="mt-2 line-clamp-2 text-sm leading-6 text-[#77837d]">{product.description}</p>}
                  <p className="mt-3 text-lg font-black text-wisal-green">{Number(product.price).toFixed(2)} ر.س</p>
                  {product.category_id && <p className="mt-1 text-xs text-[#87928c]">{categories.find((item) => item.id === product.category_id)?.name ?? ""}</p>}
                  <button type="button" onClick={() => addToCart(product)} disabled={product.stock !== null && product.stock < 1} className="mt-4 w-full rounded-xl bg-wisal-green px-4 py-2.5 text-sm font-bold text-white disabled:opacity-40">
                    {product.stock !== null && product.stock < 1 ? "غير متوفر حاليًا" : "أضف إلى السلة"}
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <section id="how" tabIndex={-1} className="mx-auto max-w-6xl scroll-mt-6 px-4 py-10"><div className="rounded-3xl bg-[#edf3ef] p-7 md:p-10"><h2 className="text-2xl font-black">كيف يعمل وِصال؟</h2><div className="mt-6 grid gap-5 md:grid-cols-3"><div><b>١. المورد ينضم</b><p className="mt-2 text-sm leading-7 text-[#64736c]">يسجل المورد بياناته ويعرض منتجاته بعد اعتماد حسابه.</p></div><div><b>٢. العميل يتصفح</b><p className="mt-2 text-sm leading-7 text-[#64736c]">يتصفح العميل المنتجات المنشورة من الموردين.</p></div><div><b>٣. وِصال ينظم العملية</b><p className="mt-2 text-sm leading-7 text-[#64736c]">تدار الطلبات والعمولات وفق سياسات واضحة وآمنة عند تفعيل الشراء.</p></div></div></div></section>

      <section id="suppliers" className="mx-auto max-w-6xl px-4 py-10"><div className="rounded-3xl bg-wisal-ink p-8 text-white"><p className="text-sm font-bold text-[#c8d9d2]">بوابة الموردين</p><h2 className="mt-2 text-2xl font-black">ابدأ شراكتك مع وِصال</h2><p className="mt-3 max-w-2xl text-sm leading-7 text-[#d1dfd9]">أنشئ حسابًا لمتجرك، أرسل بياناتك للمراجعة، ثم تابع منتجاتك من بوابة الموردين بعد اعتماد حسابك.</p><a href="/supplier" className="mt-5 inline-flex rounded-xl bg-white px-5 py-3 font-bold text-wisal-ink">الدخول إلى بوابة الموردين</a></div></section>
      <footer className="mt-10 border-t border-[#e7e3da] bg-white"><div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-7 text-sm text-[#7b8982] md:flex-row md:justify-between"><span className="font-black text-wisal-ink">وِصال WISAL</span><span>© {new Date().getFullYear()} وِصال — جميع الحقوق محفوظة</span></div></footer>
    </main>
  );
}
