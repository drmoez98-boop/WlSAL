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
    <main dir={isArabic ? "rtl" : "ltr"} className="min-h-screen overflow-hidden bg-[#f5f1e8] text-[#173c36]">
      <header className="sticky top-0 z-30 border-b border-[#d8d0bf] bg-[#fbf8f1]/95 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 md:px-8">
          <a href="/" className="flex items-center gap-2" aria-label="WISAL home">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#173f37] text-lg font-black text-[#e4c783] shadow-lg shadow-[#173f37]/20">W</span>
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

      <section className="relative isolate border-b border-[#d8cfbd]">
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_78%_18%,rgba(207,178,112,.28),transparent_32%),radial-gradient(ellipse_at_12%_88%,rgba(23,63,55,.10),transparent_34%),linear-gradient(118deg,#f7f2e8_0%,#eee8d9_48%,#f8f5ed_100%)]" />
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 md:grid-cols-[1.05fr_.95fr] md:items-center md:px-8 md:py-28">
          <div>
            <div className="inline-flex items-center gap-3 border-y border-[#b99b60] bg-[#fffaf0]/70 px-4 py-2.5 text-[10px] font-black tracking-[.24em] text-[#8c6a32]">
              <span className="h-2 w-2 rounded-full bg-[#c49b4a]" /> {t.eyebrow}
            </div>
            <h1 className="mt-7 max-w-3xl text-5xl font-black leading-[1.18] tracking-[-.045em] text-[#123b32] md:text-7xl lg:text-[5.6rem]">
              {t.titleA}<br /><span className="relative inline-block text-[#a57d3e]">{t.titleB}<span className="absolute -bottom-2 right-0 h-[3px] w-2/3 bg-gradient-to-l from-[#c9a45e] to-transparent" /></span>
            </h1>
            <p className="mt-7 max-w-xl border-r-2 border-[#c8a45e] pr-5 text-base leading-9 text-[#5d6b61] md:text-lg">{t.intro}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <a href="#products" className="rounded-full bg-[#173f37] px-8 py-4 text-sm font-black text-[#fffaf0] shadow-xl shadow-[#173f37]/20 transition hover:-translate-y-1 hover:bg-[#0f332c]">{t.explore}</a>
              <a href="/supplier" className="rounded-full border border-[#b99b60] bg-[#fffaf0]/70 px-8 py-4 text-sm font-bold text-[#765a2d] transition hover:bg-white">{t.partner}</a>
            </div>
            <div className="mt-10 flex flex-wrap items-center gap-x-7 gap-y-3 border-t border-[#cfc4ae] pt-6 text-[11px] font-bold tracking-wide text-[#68776d]">
              <span className="flex items-center gap-2"><span className="text-[#b48a3c]">✦</span>{t.network}</span>
              <span className="flex items-center gap-2"><span className="text-[#b48a3c]">✦</span>{t.safe}</span>
            </div>
          </div>
          <div className="relative mx-auto w-full max-w-xl">
            <div className="absolute -inset-5 rounded-[3rem] bg-gradient-to-br from-[#d8c18d]/70 via-[#e7dfcb] to-[#9fb8a8]/60 blur-2xl" />
            <div className="relative min-h-[480px] overflow-hidden border border-[#fff9e9]/80 bg-[#173f37] p-6 text-[#fffaf0] shadow-[0_35px_90px_-30px_rgba(21,53,44,.55)] md:min-h-[570px] md:p-9">
              <div className="absolute -left-20 -top-16 h-72 w-72 rounded-full border border-[#e6cf98]/25" />
              <div className="absolute -left-8 -top-4 h-48 w-48 rounded-full border border-[#e6cf98]/20" />
              <div className="absolute -bottom-24 -right-16 h-80 w-80 rounded-full bg-[radial-gradient(circle,rgba(213,180,111,.34),rgba(213,180,111,0)_68%)]" />
              <div className="relative flex items-center justify-between border-b border-white/20 pb-5">
                <div><p className="text-[10px] font-black tracking-[.32em] text-[#d9bd82]">WISAL · THE WORLD EDITION</p><p className="mt-2 text-xs text-[#d7e1d9]">{isArabic ? "اختيارات تعكس ذوقك" : "A world of considered choices"}</p></div>
                <span className="flex h-12 w-12 items-center justify-center rounded-full border border-[#d9bd82]/70 text-xl font-black text-[#e6cf98]">W.</span>
              </div>
              <div className="relative mt-12">
                <p className="text-[10px] font-bold tracking-[.3em] text-[#d9bd82]">CURATED · DISTINCTIVE · WISAL</p>
                <p className="mt-5 text-5xl font-black leading-[1.2] tracking-tight md:text-6xl">{isArabic ? "العالم بين يديك." : "The world, in your hands."}</p>
                <p className="mt-5 max-w-xs text-sm leading-8 text-[#d4e0d7]">{isArabic ? "نختار، نعيد تقديم، ونمنح كل منتج مساحة تليق به." : "Selected, reimagined and presented with intention."}</p>
              </div>
              <div className="relative mt-14 grid grid-cols-[1fr_auto] items-end gap-4 border-t border-white/20 pt-6">
                <div><p className="text-[9px] font-black tracking-[.25em] text-[#d9bd82]">A NEW PERSPECTIVE</p><p className="mt-2 text-lg font-bold">{isArabic ? "تجربة تسوّق بطابع مختلف" : "A different way to discover"}</p></div>
                <span className="text-5xl font-extralight text-[#d9bd82]">✳</span>
              </div>
              <div className="absolute bottom-5 left-6 text-[9px] tracking-[.25em] text-[#a9c1b4] md:left-9">WISALMARKETPLACE.COM</div>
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

      <section id="categories" className="mx-auto max-w-7xl px-4 py-16 md:px-8 md:py-24">
        <div className="mb-7"><p className="text-xs font-black tracking-[.18em] text-[#b18a43]">DISCOVER BY CATEGORY</p><h2 className="mt-2 text-3xl font-black">{t.categories}</h2><p className="mt-2 text-sm text-[#78877f]">{t.categoriesSub}</p></div>
        {loading ? <p className="rounded-2xl bg-white p-5 text-sm text-[#71817a]">{t.loading}</p> : categories.length === 0 ? <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{(isArabic ? ["الإلكترونيات","الأزياء","المنزل والمطبخ","الجمال والعناية","الأطفال","الرياضة","الكتب","المستلزمات المكتبية"] : ["Electronics","Fashion","Home & Kitchen","Beauty & Care","Children","Sports","Books","Office Supplies"]).map((name,index)=><div key={name} className="border border-[#e1d8c6] bg-[#fffdf8] p-5 shadow-sm"><span className="text-2xl">{categoryIcons[index]}</span><p className="mt-3 text-sm font-bold">{name}</p></div>)}</div> : <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{categories.map((category,index)=><button type="button" key={category.id} onClick={()=>chooseCategory(category.id)} aria-pressed={selectedCategory===category.id} className={`rounded-2xl border p-5 text-start transition hover:-translate-y-0.5 hover:border-[#8aab98] hover:shadow-md ${selectedCategory===category.id ? "border-[#28745d] bg-[#edf4ef]" : "border-[#e6ebe5] bg-white"}`}><span className="text-2xl">{iconForCategory(category.name,index)}</span><p className="mt-3 text-sm font-bold">{category.name}</p></button>)}</div>}
      </section>

      <section id="products" className="bg-[#f0f4f0] py-14 md:py-20">
        <div className="mx-auto max-w-7xl px-4 md:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-black tracking-[.18em] text-[#b18a43]">THE WISAL SELECTION</p><h2 className="mt-2 text-3xl font-black">{t.products}</h2><p className="mt-2 text-sm text-[#71817a]">{t.productsSub}</p></div>{selectedCategory && <button type="button" onClick={()=>setSelectedCategory(null)} className="rounded-xl border border-[#cbd8d1] bg-white px-4 py-2 text-sm font-bold text-[#28745d]">{t.allProducts}</button>}</div>
          {loadError && <p role="alert" className="mt-6 rounded-xl bg-[#fff3d9] p-4 text-sm text-[#795b20]">{loadError}</p>}
          {loading ? <p className="mt-6 rounded-xl bg-white p-5 text-sm text-[#71817a]">{t.loading}</p> : visibleProducts.length===0 ? <p className="mt-6 rounded-2xl border border-dashed border-[#cbd8d1] bg-white p-10 text-center text-sm leading-7 text-[#71817a]">{t.noProducts}</p> : <div className="mt-7 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">{visibleProducts.map(product=><article key={product.id} className="group overflow-hidden border border-[#e1d8c6] bg-[#fffdf8] shadow-[0_10px_35px_-24px_rgba(34,52,43,.4)] transition duration-500 hover:-translate-y-1 hover:shadow-[0_25px_55px_-25px_rgba(34,52,43,.5)]"><div className="flex aspect-[4/5] items-center justify-center overflow-hidden bg-[#eee9dd]">{product.image_url ? <img src={product.image_url} alt={product.name} loading="lazy" className="h-full w-full object-cover transition duration-700 group-hover:scale-[1.04]"/> : <span className="text-5xl">📦</span>}</div><div className="p-5 md:p-6"><h3 className="font-bold tracking-wide text-[#173c36]">{product.name}</h3>{product.description && <p className="mt-2 line-clamp-2 text-sm leading-6 text-[#78877f]">{product.description}</p>}<p className="mt-4 text-lg font-black text-[#28745d]">{Number(product.price).toFixed(2)} ر.س</p><p className="mt-1 text-[11px] text-[#8b9891]">{t.currency}</p></div></article>)}</div>}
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
