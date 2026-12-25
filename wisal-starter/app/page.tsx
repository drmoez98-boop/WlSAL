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

const copy = {
  ar: {
    navShop: "تسوق",
    navHow: "كيف يعمل وِصال",
    navSuppliers: "شراكة الموردين",
    navAbout: "عن وِصال",
    supplierCta: "انضم كشريك توريد",
    eyebrow: "تجارة تربط الأسواق",
    titleA: "العالم أقرب،",
    titleB: "والاختيار أوسع مع وِصال.",
    intro: "منصة تجارة إلكترونية متعددة الموردين، تبني شبكة من الموردين والشركاء التجاريين لربط العملاء بالمنتجات من الأسواق العربية والعالمية.",
    explore: "استكشف المنتجات",
    partner: "كن شريكًا لوِصال",
    network: "شبكة توريد عربية وعالمية",
    networkText: "نوسّع شبكة الموردين والشركاء عبر أسواق متعددة.",
    choice: "خيارات من فئات متنوعة",
    choiceText: "تجربة تصفح منظمة تجمع المنتجات في مكان واحد.",
    clarity: "وضوح في كل خطوة",
    clarityText: "معلومات المنتج وسياسات الطلب والشحن والاسترجاع بوضوح قبل الشراء.",
    categories: "اكتشف عالم وِصال",
    categoriesSub: "فئات متنوعة، ومساحة أكبر للاختيار.",
    products: "منتجات مختارة",
    productsSub: "تعرّف على المنتجات المتاحة في متجر وِصال.",
    allProducts: "كل المنتجات",
    noProducts: "نعمل على تجهيز مجموعة المنتجات للعرض. عُد قريبًا لاكتشاف الجديد.",
    loading: "جارٍ تحميل المنتجات...",
    loadError: "تعذر تحميل بيانات المتجر حاليًا.",
    howTitle: "تجربة واضحة من الاختيار حتى الاستلام",
    how1: "اختر ما يناسبك",
    how1Text: "تصفح المنتجات والفئات واكتشف التفاصيل قبل اتخاذ قرار الشراء.",
    how2: "أكمل طلبك بالدفع",
    how2Text: "تُقبل الطلبات المدفوعة مسبقًا فقط عند تفعيل الشراء الإلكتروني.",
    how3: "تابع الشحن والاستلام",
    how3Text: "تُدار عملية التوريد والشحن وتحديثات الطلب وفق السياسة المعلنة.",
    supplierTitle: "هل أنت مورد أو علامة تجارية؟",
    supplierText: "انضم إلى شبكة وِصال التجارية، واعرض منتجاتك أمام فرص الوصول إلى أسواق عربية ودولية.",
    supplierButton: "تعرّف على الشراكة",
    aboutTitle: "وِصال — شبكة تجارة تتجاوز الحدود",
    aboutText: "نعمل على بناء تجربة تجارة إلكترونية تجمع تنوع الموردين مع وضوح الخدمة، وتفتح المجال لشراكات توريد عابرة للأسواق.",
    aboutButton: "اعرف المزيد عن وِصال",
    status: "تصفح المنتجات متاح. سيتم تفعيل إتمام الطلبات الإلكترونية بعد اكتمال جاهزية الدفع والتشغيل.",
    footer: "جميع الحقوق محفوظة.",
    language: "English",
    currency: "السعر المعروض بالريال السعودي",
    safe: "تجربة تسوق واضحة",
    safeText: "سياسات الطلب والدفع والشحن والاسترجاع تُعرض للعميل قبل إتمام الشراء."
  },
  en: {
    navShop: "Shop",
    navHow: "How it works",
    navSuppliers: "Supplier partnerships",
    navAbout: "About WISAL",
    supplierCta: "Become a supplier partner",
    eyebrow: "Connecting markets",
    titleA: "The world, closer.",
    titleB: "More choice with WISAL.",
    intro: "An international multi-vendor e-commerce marketplace building a network of suppliers and business partners across Arab and global markets.",
    explore: "Explore products",
    partner: "Partner with WISAL",
    network: "Cross-market supplier network",
    networkText: "Growing a network of suppliers and business partners across markets.",
    choice: "A wider range of categories",
    choiceText: "A structured shopping experience bringing product choices together.",
    clarity: "Clarity at every step",
    clarityText: "Product details and order, shipping, and return policies presented clearly before purchase.",
    categories: "Explore WISAL",
    categoriesSub: "A range of categories, more room to choose.",
    products: "Featured products",
    productsSub: "Discover products listed in the WISAL marketplace.",
    allProducts: "All products",
    noProducts: "We are preparing the product selection. Check back soon to discover what's new.",
    loading: "Loading products...",
    loadError: "Store information is temporarily unavailable.",
    howTitle: "A clear experience from selection to delivery",
    how1: "Find what you need",
    how1Text: "Browse products and categories, and review the details before deciding.",
    how2: "Place a prepaid order",
    how2Text: "Only prepaid orders will be accepted when online purchasing is activated.",
    how3: "Follow shipping and delivery",
    how3Text: "Sourcing, shipping, and order updates are managed under the published policies.",
    supplierTitle: "Are you a supplier or a brand?",
    supplierText: "Join WISAL's business network and present your products for opportunities across Arab and international markets.",
    supplierButton: "Explore partnership",
    aboutTitle: "WISAL — commerce without borders",
    aboutText: "We are building an e-commerce experience that brings supplier diversity together with service clarity and cross-market partnerships.",
    aboutButton: "Discover WISAL",
    status: "Product browsing is available. Online checkout will be enabled when payment and operational readiness are complete.",
    footer: "All rights reserved.",
    currency: "Displayed prices are in Saudi riyals",
    safe: "A clear shopping experience",
    safeText: "Order, payment, shipping, and return policies will be presented before checkout."
  }
};

export default function HomePage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [language, setLanguage] = useState<"ar" | "en">("ar");

  const t = copy[language];
  const isArabic = language === "ar";

  useEffect(() => {
    let active = true;
    async function loadStore() {
      if (!supabase) {
        if (active) {
          setLoadError(t.loadError);
          setLoading(false);
        }
        return;
      }
      const [categoryResult, productResult] = await Promise.all([
        supabase.from("categories").select("id,name").eq("is_active", true).order("name"),
        supabase.from("wisal_storefront_products")
          .select("id,name,description,price,stock,image_url,category_id")
          .eq("is_active", true)
          .order("created_at", { ascending: false })
      ]);
      if (!active) return;
      if (categoryResult.error || productResult.error) {
        setLoadError(t.loadError);
      } else {
        setCategories((categoryResult.data ?? []) as Category[]);
        setProducts((productResult.data ?? []) as Product[]);
        setLoadError("");
      }
      setLoading(false);
    }
    void loadStore();
    return () => { active = false; };
  }, [language, t.loadError]);

  const visibleProducts = useMemo(
    () => selectedCategory ? products.filter((product) => product.category_id === selectedCategory) : products,
    [products, selectedCategory]
  );

  function chooseCategory(id: string) {
    setSelectedCategory((current) => current === id ? null : id);
    document.getElementById("products")?.scrollIntoView({ behavior: "smooth" });
  }

  return (
    <main dir={isArabic ? "rtl" : "ltr"} className="min-h-screen overflow-hidden bg-[#f8f8f5] text-[#173c36]">
      <header className="sticky top-0 z-30 border-b border-[#e7ebe6] bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 md:px-8">
          <a href="/" className="flex items-center gap-2" aria-label="WISAL home">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#174b40] text-lg font-black text-white">W</span>
            <span className="leading-tight"><span className="block text-xl font-black tracking-wide text-[#173c36]">WISAL<span className="text-[#c49b4a]">.</span></span><span className="block text-[10px] font-semibold tracking-[.22em] text-[#80918a]">GLOBAL MARKETPLACE</span></span>
          </a>
          <nav className="order-3 flex w-full items-center gap-5 overflow-x-auto whitespace-nowrap text-sm font-semibold text-[#52675f] md:order-none md:w-auto">
            <a href="#products" className="transition hover:text-[#b48a3c]">{t.navShop}</a>
            <a href="#how" className="transition hover:text-[#b48a3c]">{t.navHow}</a>
            <a href="#suppliers" className="transition hover:text-[#b48a3c]">{t.navSuppliers}</a>
            <a href="#about" className="transition hover:text-[#b48a3c]">{t.navAbout}</a>
          </nav>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => setLanguage(isArabic ? "en" : "ar")} className="rounded-lg border border-[#dbe4df] px-3 py-2 text-xs font-bold text-[#315b50] hover:bg-[#f2f6f3]">{t.language}</button>
            <a href="/supplier" className="rounded-xl bg-[#174b40] px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-[#0f3d34]">{t.supplierCta}</a>
          </div>
        </div>
      </header>

      <section className="relative isolate">
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(circle_at_15%_15%,rgba(207,178,112,.20),transparent_30%),linear-gradient(125deg,#f7f8f4_0%,#edf3ef_52%,#f8f5ed_100%)]" />
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 md:grid-cols-[1.05fr_.95fr] md:items-center md:px-8 md:py-24">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-[#d7e4dc] bg-white/80 px-4 py-2 text-xs font-bold text-[#39715e] shadow-sm">
              <span className="h-2 w-2 rounded-full bg-[#c49b4a]" /> {t.eyebrow}
            </div>
            <h1 className="mt-6 max-w-3xl text-4xl font-black leading-[1.25] tracking-tight text-[#153b34] md:text-6xl">
              {t.titleA}<br /><span className="text-[#28745d]">{t.titleB}</span>
            </h1>
            <p className="mt-6 max-w-2xl text-base leading-8 text-[#64766e] md:text-lg">{t.intro}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <a href="#products" className="rounded-xl bg-[#174b40] px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-[#174b40]/15 transition hover:-translate-y-0.5 hover:bg-[#103c33]">{t.explore}</a>
              <a href="/supplier" className="rounded-xl border border-[#b9ccc1] bg-white/80 px-6 py-3.5 text-sm font-bold text-[#174b40] transition hover:bg-white">{t.partner}</a>
            </div>
            <div className="mt-9 flex flex-wrap items-center gap-x-7 gap-y-3 border-t border-[#dce5de] pt-6 text-xs font-semibold text-[#63776e]">
              <span className="flex items-center gap-2"><span className="text-[#b48a3c]">✦</span>{t.network}</span>
              <span className="flex items-center gap-2"><span className="text-[#b48a3c]">✦</span>{t.safe}</span>
            </div>
          </div>
          <div className="relative mx-auto w-full max-w-xl">
            <div className="absolute -inset-4 rounded-[2.5rem] bg-gradient-to-br from-[#d9e8df] via-[#f1ead9] to-[#e5eee8] blur-xl" />
            <div className="relative overflow-hidden rounded-[2rem] border border-white/80 bg-white p-4 shadow-2xl shadow-[#244c3d]/10 md:p-6">
              <div className="flex items-center justify-between border-b border-[#edf0eb] pb-4">
                <div><p className="text-xs font-bold uppercase tracking-[.2em] text-[#8b9a91]">WISAL / DISCOVER</p><p className="mt-1 text-lg font-black text-[#173c36]">{isArabic ? "اكتشف خيارات أوسع" : "Discover more choices"}</p></div>
                <span className="rounded-full bg-[#f6f1e5] px-3 py-1.5 text-[10px] font-bold text-[#98743a]">MULTI-VENDOR</span>
              </div>
              <div className="grid grid-cols-2 gap-3 py-4">
                <div className="rounded-2xl bg-[#eef4ef] p-5"><span className="text-3xl">🌍</span><p className="mt-4 text-sm font-black">{isArabic ? "أسواق متعددة" : "Multiple markets"}</p><p className="mt-1 text-xs leading-5 text-[#74867c]">{isArabic ? "شبكة توريد تتوسع عبر الحدود" : "A supplier network across borders"}</p></div>
                <div className="rounded-2xl bg-[#f7f3e9] p-5"><span className="text-3xl">🛍️</span><p className="mt-4 text-sm font-black">{isArabic ? "اختيارات متنوعة" : "More variety"}</p><p className="mt-1 text-xs leading-5 text-[#8b8069]">{isArabic ? "منتجات من فئات متعددة" : "Products across categories"}</p></div>
                <div className="col-span-2 rounded-2xl bg-[#173f37] p-5 text-white">
                  <p className="text-[10px] font-bold tracking-[.2em] text-[#c7d9ce]">ONE MARKETPLACE · MANY POSSIBILITIES</p>
                  <p className="mt-2 text-2xl font-black">{isArabic ? "وِصال يقرّب المسافات التجارية." : "WISAL brings markets closer."}</p>
                  <p className="mt-2 text-xs leading-6 text-[#d0dfd7]">{isArabic ? "نبني روابط توريد وتجربة شراء أكثر وضوحًا للعملاء والشركاء." : "Building supplier connections and a clearer experience for customers and partners."}</p>
                </div>
              </div>
              <div className="flex items-center justify-between rounded-xl bg-[#f8faf7] px-4 py-3 text-[11px] font-semibold text-[#74867c]"><span>WISAL Marketplace</span><span>Arab & Global Markets</span></div>
            </div>
          </div>
        </div>
      </section>

      <section className="border-y border-[#e8ece7] bg-white">
        <div className="mx-auto grid max-w-7xl gap-5 px-4 py-8 md:grid-cols-3 md:px-8">
          <div className="flex gap-4"><span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#edf4ef] text-xl">🌐</span><div><h2 className="font-black">{t.network}</h2><p className="mt-1 text-sm leading-6 text-[#77877f]">{t.networkText}</p></div></div>
          <div className="flex gap-4"><span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#f7f2e7] text-xl">✧</span><div><h2 className="font-black">{t.choice}</h2><p className="mt-1 text-sm leading-6 text-[#77877f]">{t.choiceText}</p></div></div>
          <div className="flex gap-4"><span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#edf4ef] text-xl">✓</span><div><h2 className="font-black">{t.clarity}</h2><p className="mt-1 text-sm leading-6 text-[#77877f]">{t.clarityText}</p></div></div>
        </div>
      </section>

      <section id="categories" className="mx-auto max-w-7xl px-4 py-14 md:px-8 md:py-20">
        <div className="mb-7"><p className="text-xs font-black tracking-[.18em] text-[#b18a43]">DISCOVER BY CATEGORY</p><h2 className="mt-2 text-3xl font-black">{t.categories}</h2><p className="mt-2 text-sm text-[#78877f]">{t.categoriesSub}</p></div>
        {loading ? <p className="rounded-2xl bg-white p-5 text-sm text-[#71817a]">{t.loading}</p> : categories.length === 0 ? <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{(isArabic ? ["الإلكترونيات","الأزياء","المنزل والمطبخ","الجمال والعناية","الأطفال","الرياضة","الكتب","المستلزمات المكتبية"] : ["Electronics","Fashion","Home & Kitchen","Beauty & Care","Children","Sports","Books","Office Supplies"]).map((name,index)=><div key={name} className="rounded-2xl border border-[#e6ebe5] bg-white p-5"><span className="text-2xl">{categoryIcons[index]}</span><p className="mt-3 text-sm font-bold">{name}</p></div>)}</div> : <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{categories.map((category,index)=><button type="button" key={category.id} onClick={()=>chooseCategory(category.id)} aria-pressed={selectedCategory===category.id} className={`rounded-2xl border p-5 text-start transition hover:-translate-y-0.5 hover:border-[#8aab98] hover:shadow-md ${selectedCategory===category.id ? "border-[#28745d] bg-[#edf4ef]" : "border-[#e6ebe5] bg-white"}`}><span className="text-2xl">{iconForCategory(category.name,index)}</span><p className="mt-3 text-sm font-bold">{category.name}</p></button>)}</div>}
      </section>

      <section id="products" className="bg-[#f0f4f0] py-14 md:py-20">
        <div className="mx-auto max-w-7xl px-4 md:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-black tracking-[.18em] text-[#b18a43]">THE WISAL SELECTION</p><h2 className="mt-2 text-3xl font-black">{t.products}</h2><p className="mt-2 text-sm text-[#71817a]">{t.productsSub}</p></div>{selectedCategory && <button type="button" onClick={()=>setSelectedCategory(null)} className="rounded-xl border border-[#cbd8d1] bg-white px-4 py-2 text-sm font-bold text-[#28745d]">{t.allProducts}</button>}</div>
          {loadError && <p role="alert" className="mt-6 rounded-xl bg-[#fff3d9] p-4 text-sm text-[#795b20]">{loadError}</p>}
          {loading ? <p className="mt-6 rounded-xl bg-white p-5 text-sm text-[#71817a]">{t.loading}</p> : visibleProducts.length===0 ? <p className="mt-6 rounded-2xl border border-dashed border-[#cbd8d1] bg-white p-10 text-center text-sm leading-7 text-[#71817a]">{t.noProducts}</p> : <div className="mt-7 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">{visibleProducts.map(product=><article key={product.id} className="overflow-hidden rounded-2xl border border-[#e2e9e3] bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-lg"><div className="flex h-52 items-center justify-center overflow-hidden bg-[#f1f3ef]">{product.image_url ? <img src={product.image_url} alt={product.name} loading="lazy" className="h-full w-full object-cover"/> : <span className="text-5xl">📦</span>}</div><div className="p-5"><h3 className="font-bold text-[#173c36]">{product.name}</h3>{product.description && <p className="mt-2 line-clamp-2 text-sm leading-6 text-[#78877f]">{product.description}</p>}<p className="mt-4 text-lg font-black text-[#28745d]">{Number(product.price).toFixed(2)} ر.س</p><p className="mt-1 text-[11px] text-[#8b9891]">{t.currency}</p></div></article>)}</div>}
          <p className="mt-6 rounded-xl border border-[#dce7de] bg-white/70 px-4 py-3 text-xs leading-6 text-[#71817a]">{t.status}</p>
        </div>
      </section>

      <section id="how" className="mx-auto max-w-7xl px-4 py-14 md:px-8 md:py-20">
        <div className="max-w-2xl"><p className="text-xs font-black tracking-[.18em] text-[#b18a43]">SIMPLE BY DESIGN</p><h2 className="mt-2 text-3xl font-black">{t.howTitle}</h2></div>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {[[ "01",t.how1,t.how1Text,"⌕"],["02",t.how2,t.how2Text,"↗"],["03",t.how3,t.how3Text,"◇"]].map(([num,title,body,icon])=><article key={num} className="rounded-2xl border border-[#e5ebe5] bg-white p-7"><div className="flex items-center justify-between"><span className="text-xs font-black tracking-widest text-[#b48a3c]">{num}</span><span className="text-2xl text-[#28745d]">{icon}</span></div><h3 className="mt-6 text-xl font-black">{title}</h3><p className="mt-3 text-sm leading-7 text-[#74847b]">{body}</p></article>)}
        </div>
      </section>

      <section id="suppliers" className="mx-auto max-w-7xl px-4 pb-14 md:px-8 md:pb-20">
        <div className="relative overflow-hidden rounded-[2rem] bg-[#173f37] p-7 text-white md:p-12">
          <div className="absolute -right-20 -top-28 h-72 w-72 rounded-full border border-white/10" /><div className="absolute -right-8 -top-16 h-48 w-48 rounded-full border border-white/10" />
          <div className="relative max-w-3xl"><p className="text-xs font-black tracking-[.2em] text-[#d9bd82]">WISAL SUPPLIER NETWORK</p><h2 className="mt-3 text-3xl font-black md:text-4xl">{t.supplierTitle}</h2><p className="mt-4 text-sm leading-8 text-[#d2e0d8] md:text-base">{t.supplierText}</p><a href="/supplier" className="mt-7 inline-flex rounded-xl bg-[#d8b66f] px-6 py-3.5 text-sm font-black text-[#173f37] transition hover:bg-[#e5c989]">{t.supplierButton}</a></div>
        </div>
      </section>

      <section id="about" className="border-y border-[#e5ebe5] bg-white">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-14 md:grid-cols-2 md:items-center md:px-8 md:py-16">
          <div><p className="text-xs font-black tracking-[.18em] text-[#b18a43]">ABOUT WISAL</p><h2 className="mt-2 text-3xl font-black">{t.aboutTitle}</h2></div>
          <div><p className="text-sm leading-8 text-[#687970]">{t.aboutText}</p><p className="mt-4 text-xs leading-6 text-[#8a9890]">{t.safeText}</p></div>
        </div>
      </section>

      <footer className="bg-[#102f29] text-white">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 md:grid-cols-[1.4fr_1fr_1fr] md:px-8">
          <div><p className="text-2xl font-black tracking-wide">WISAL<span className="text-[#d8b66f]">.</span></p><p className="mt-3 max-w-sm text-sm leading-7 text-[#bdcec4]">{t.intro}</p></div>
          <div><p className="font-bold">{t.navShop}</p><div className="mt-3 flex flex-col gap-2 text-sm text-[#bdcec4]"><a href="#categories" className="hover:text-white">{t.categories}</a><a href="#products" className="hover:text-white">{t.products}</a></div></div>
          <div><p className="font-bold">{t.navSuppliers}</p><div className="mt-3 flex flex-col gap-2 text-sm text-[#bdcec4]"><a href="/supplier" className="hover:text-white">{t.supplierCta}</a><a href="mailto:wisalmarketplace@gmail.com" className="hover:text-white">wisalmarketplace@gmail.com</a></div></div>
        </div>
        <div className="border-t border-white/10"><div className="mx-auto flex max-w-7xl flex-wrap justify-between gap-2 px-4 py-5 text-xs text-[#a8bdb2] md:px-8"><span>© {new Date().getFullYear()} WISAL. {t.footer}</span><span>Arab & Global Markets</span></div></div>
      </footer>
    </main>
  );
}
