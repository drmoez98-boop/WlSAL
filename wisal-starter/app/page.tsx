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
    language: "العربية",
    currency: "Displayed prices are in Saudi riyals",
    safe: "A clear shopping experience",
    safeText: "Order, payment, shipping, and return policies will be presented before checkout."
  },
  zh: {
    navShop: "开始选购",
    navHow: "如何运作",
    navSuppliers: "供应商合作",
    navAbout: "关于 WISAL",
    supplierCta: "加入供应商网络",
    eyebrow: "连接世界市场",
    titleA: "让世界更近，",
    titleB: "让选择因 WISAL 而更广阔。",
    intro: "WISAL 是一个国际多供应商电子商务平台，致力于连接阿拉伯地区及全球市场的供应商、商业伙伴与消费者，让优质商品跨越市场边界，触达更多客户。",
    explore: "探索精选商品",
    partner: "成为 WISAL 合作伙伴",
    network: "连接阿拉伯与全球供应网络",
    networkText: "持续拓展跨市场供应商与商业伙伴网络。",
    choice: "多元品类与丰富选择",
    choiceText: "在一个精心组织的平台中发现不同品类与商品。",
    clarity: "每一步都清晰透明",
    clarityText: "购买前清楚了解商品信息、订单、配送及退货政策。",
    categories: "探索 WISAL 的世界",
    categoriesSub: "多元品类，发现更多灵感与选择。",
    products: "精选商品",
    productsSub: "探索 WISAL 市场中的精选商品。",
    allProducts: "全部商品",
    noProducts: "我们正在准备首批精选商品，敬请期待。",
    loading: "正在加载商品……",
    loadError: "商店信息暂时无法加载。",
    howTitle: "从挑选到收货，体验简单清晰",
    how1: "发现心仪好物",
    how1Text: "浏览商品与分类，在决定购买前了解商品详情。",
    how2: "完成预付款订单",
    how2Text: "在线购物启用后，平台仅接受预付款订单。",
    how3: "跟踪配送与收货",
    how3Text: "供应、配送及订单更新均按照公布的服务政策进行。",
    supplierTitle: "您是供应商或品牌方吗？",
    supplierText: "加入 WISAL 商业网络，展示您的商品，拓展进入阿拉伯及国际市场的合作机会。",
    supplierButton: "了解合作方式",
    aboutTitle: "WISAL——连接世界市场的商业平台",
    aboutText: "我们正在打造一个国际电子商务体验，将多元供应资源与清晰可靠的服务相结合，推动跨市场商业合作，让商品与机会连接更广阔的世界。",
    aboutButton: "了解 WISAL",
    status: "目前可浏览商品。待支付与运营服务准备就绪后，将开放在线下单。",
    footer: "版权所有。",
    language: "语言",
    currency: "显示价格以沙特里亚尔计价",
    safe: "清晰安心的购物体验",
    safeText: "订单、支付、配送及退货政策将在结账前向客户清楚展示。"
  }
};

export default function Home() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [language, setLanguage] = useState<"ar" | "en" | "zh">("ar");

  const t = copy[language];
  const isArabic = language === "ar";
  const isChinese = language === "zh";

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
    <main lang={language === "zh" ? "zh-CN" : language} dir={isArabic ? "rtl" : "ltr"} className="min-h-screen overflow-hidden bg-[#f5f1e8] text-[#173c36]">
      <header className="relative z-30 border-b border-[#ded8cc] bg-[#faf8f3]">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4 px-5 py-4 md:px-10 lg:px-14">
          <a href="/" className="group flex items-center gap-3" aria-label="WISAL home">
            <span className="flex h-12 w-12 items-center justify-center rounded-full border border-[#c9ad73] bg-[#173d35] font-serif text-2xl text-[#e8d4a5] shadow-[0_8px_24px_rgba(23,61,53,.16)]">W</span>
            <span className="leading-none"><span className="block font-serif text-[27px] tracking-[.12em] text-[#173d35]">WISAL<span className="text-[#b48d4d]">.</span></span><span className="mt-1.5 block text-[8px] font-semibold tracking-[.34em] text-[#7d8177]">THE WORLD, CONNECTED</span></span>
          </a>
          <nav className="order-3 flex w-full items-center justify-center gap-7 overflow-x-auto whitespace-nowrap border-t border-[#e7e1d7] pt-3 text-[11px] font-semibold tracking-[.08em] text-[#555e55] md:order-none md:w-auto md:border-0 md:pt-0">
            <a href="#products" className="transition-colors hover:text-[#b48d4d]">{t.navShop}</a>
            <a href="#categories" className="transition-colors hover:text-[#b48d4d]">{t.categories}</a>
            <a href="#how" className="transition-colors hover:text-[#b48d4d]">{t.navHow}</a>
            <a href="#suppliers" className="transition-colors hover:text-[#b48d4d]">{t.navSuppliers}</a>
            <a href="#about" className="transition-colors hover:text-[#b48d4d]">{t.navAbout}</a>
          </nav>
          <div className="flex items-center gap-2.5">
            <div className="flex items-center gap-1 border border-[#e4ded2] p-1" aria-label="Language">
              {([["ar","العربية"],["en","EN"],["zh","中文"]] as const).map(([code,label]) => <button key={code} type="button" onClick={() => setLanguage(code)} aria-pressed={language===code} className={`px-2 py-1.5 text-[9px] font-bold transition ${language===code ? "bg-[#173d35] text-white" : "text-[#59685f] hover:text-[#b48d4d]"}`}>{label}</button>)}
            </div>
            <a href="/supplier" className="border border-[#173d35] bg-[#173d35] px-4 py-3 text-[10px] font-bold tracking-[.08em] text-[#fffdf7] transition hover:bg-[#b48d4d] hover:border-[#b48d4d]">{t.supplierCta}</a>
          </div>
        </div>
      </header>

      <section className="relative overflow-hidden border-b border-[#e5dfd3] bg-[#f2eee5]">
        <div className="pointer-events-none absolute inset-0 opacity-60" style={{backgroundImage:"radial-gradient(#c7b991 0.65px, transparent 0.65px)",backgroundSize:"17px 17px"}} />
        <div className="relative mx-auto grid max-w-[1440px] gap-10 px-5 py-12 md:px-10 md:py-16 lg:grid-cols-[.92fr_1.08fr] lg:items-center lg:gap-16 lg:px-14 lg:py-20">
          <div className="relative z-10 max-w-2xl">
            <div className="mb-7 flex items-center gap-3 text-[9px] font-bold tracking-[.3em] text-[#a27d42]"><span className="h-px w-10 bg-[#b48d4d]" /> {isChinese ? "WISAL · 全球精选" : isArabic ? "وِصال · الإصدار العالمي" : "WISAL · GLOBAL EDITION"} <span className="h-px w-10 bg-[#b48d4d]" /></div>
            <h1 className="font-serif text-[3.25rem] font-medium leading-[1.17] tracking-[-.045em] text-[#173d35] sm:text-6xl lg:text-[5.3rem] xl:text-[6.1rem]">
              {t.titleA}<br /><span className="italic text-[#a98245]">{t.titleB}</span>
            </h1>
            <p className="mt-7 max-w-lg border-r border-[#b48d4d] pr-5 text-[15px] leading-8 text-[#62675e] md:text-base md:leading-9">{t.intro}</p>
            <div className="mt-9 flex flex-wrap items-center gap-3">
              <a href="#products" className="group inline-flex items-center gap-5 bg-[#173d35] px-7 py-4 text-[11px] font-bold tracking-[.08em] text-white transition hover:bg-[#a98245]">{t.explore}<span className="text-lg transition-transform group-hover:-translate-x-1">←</span></a>
              <a href="/supplier" className="border-b border-[#b48d4d] px-3 py-4 text-[11px] font-bold text-[#6d6049] transition hover:text-[#a98245]">{t.partner}</a>
            </div>
            <div className="mt-12 flex flex-wrap gap-x-8 gap-y-3 border-t border-[#d9d0c0] pt-5 text-[9px] font-semibold tracking-[.12em] text-[#77796f]">
              <span className="flex items-center gap-2"><span className="text-[#b48d4d]">✳</span>{t.network}</span>
              <span className="flex items-center gap-2"><span className="text-[#b48d4d]">✳</span>{t.safe}</span>
            </div>
          </div>
          <div className="relative mx-auto w-full max-w-[760px]">
            <div className="absolute -inset-5 bg-[#d9c9a8]/35 blur-3xl" />
            <div className="relative grid h-[430px] grid-cols-[1.1fr_.9fr] gap-3 sm:h-[550px] lg:h-[610px]">
              <div className="relative row-span-2 overflow-hidden bg-[#d8d0c2]">
                <img src="https://images.unsplash.com/photo-1529139574466-a303027c1d8b?auto=format&fit=crop&w=1100&q=88" alt="Contemporary fashion editorial" className="h-full w-full object-cover object-center" />
                <div className="absolute inset-0 bg-gradient-to-t from-[#172f29]/55 via-transparent to-transparent" />
                <div className="absolute bottom-6 right-6 text-white"><p className="text-[9px] font-semibold tracking-[.28em]">{isChinese ? "WISAL 精选" : isArabic ? "اختيارات وِصال" : "THE WISAL EDIT"}</p><p className="mt-2 font-serif text-3xl sm:text-4xl">{isArabic ? "ذوقٌ بلا حدود" : isChinese ? "品味无界" : "Beyond borders"}</p></div>
              </div>
              <div className="relative overflow-hidden bg-[#e1d8c9]">
                <img src="https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=800&q=88" alt="Refined contemporary interior" className="h-full w-full object-cover" />
                <div className="absolute inset-0 bg-[#263c32]/10" />
              </div>
              <div className="relative overflow-hidden bg-[#d8d0c2]">
                <img src="https://images.unsplash.com/photo-1541643600914-78b084683601?auto=format&fit=crop&w=800&q=88" alt="Luxury fragrance still life" className="h-full w-full object-cover" />
                <div className="absolute inset-0 bg-gradient-to-t from-[#172f29]/35 to-transparent" />
                <span className="absolute bottom-4 left-4 border border-white/70 px-3 py-2 text-[8px] font-semibold tracking-[.25em] text-white">{isChinese ? "探索更多" : isArabic ? "اكتشف المزيد" : "DISCOVER MORE"}</span>
              </div>
              <div className="absolute -left-4 top-8 hidden border border-[#b48d4d] bg-[#f8f5ee] px-5 py-4 shadow-xl sm:block"><p className="font-serif text-2xl text-[#173d35]">W.</p><p className="mt-1 text-[7px] font-bold tracking-[.22em] text-[#a27d42]">A WORLD OF CHOICE</p></div>
            </div>
            <div className="mt-4 flex items-center justify-between text-[8px] font-semibold tracking-[.2em] text-[#8b877b]"><span>{isChinese ? "风格 · 生活 · 发现" : isArabic ? "الأناقة · الحياة · الاكتشاف" : "STYLE · LIVING · DISCOVERY"}</span><span>WISAL / 001</span></div>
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
        {loading ? <p className="rounded-2xl bg-white p-5 text-sm text-[#71817a]">{t.loading}</p> : categories.length === 0 ? <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{(isArabic ? ["الإلكترونيات","الأزياء","المنزل والمطبخ","الجمال والعناية","الأطفال","الرياضة","الكتب","المستلزمات المكتبية"] : isChinese ? ["电子产品","时尚服饰","家居与厨房","美容与护理","儿童用品","运动户外","图书","办公用品"] : ["Electronics","Fashion","Home & Kitchen","Beauty & Care","Children","Sports","Books","Office Supplies"]).map((name,index)=><div key={name} className="border border-[#e1d8c6] bg-[#fffdf8] p-5 shadow-sm"><span className="text-2xl">{categoryIcons[index]}</span><p className="mt-3 text-sm font-bold">{name}</p></div>)}</div> : <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{categories.map((category,index)=><button type="button" key={category.id} onClick={()=>chooseCategory(category.id)} aria-pressed={selectedCategory===category.id} className={`rounded-2xl border p-5 text-start transition hover:-translate-y-0.5 hover:border-[#8aab98] hover:shadow-md ${selectedCategory===category.id ? "border-[#28745d] bg-[#edf4ef]" : "border-[#e6ebe5] bg-white"}`}><span className="text-2xl">{iconForCategory(category.name,index)}</span><p className="mt-3 text-sm font-bold">{category.name}</p></button>)}</div>}
      </section>

      <section id="products" className="bg-[#f0f4f0] py-14 md:py-20">
        <div className="mx-auto max-w-7xl px-4 md:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-black tracking-[.18em] text-[#b18a43]">THE WISAL SELECTION</p><h2 className="mt-2 text-3xl font-black">{t.products}</h2><p className="mt-2 text-sm text-[#71817a]">{t.productsSub}</p></div>{selectedCategory && <button type="button" onClick={()=>setSelectedCategory(null)} className="rounded-xl border border-[#cbd8d1] bg-white px-4 py-2 text-sm font-bold text-[#28745d]">{t.allProducts}</button>}</div>
          {loadError && <p role="alert" className="mt-6 rounded-xl bg-[#fff3d9] p-4 text-sm text-[#795b20]">{loadError}</p>}
          {loading ? <p className="mt-6 rounded-xl bg-white p-5 text-sm text-[#71817a]">{t.loading}</p> : visibleProducts.length===0 ? <p className="mt-6 rounded-2xl border border-dashed border-[#cbd8d1] bg-white p-10 text-center text-sm leading-7 text-[#71817a]">{t.noProducts}</p> : <div className="mt-7 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">{visibleProducts.map(product=><article key={product.id} className="group overflow-hidden border border-[#e1d8c6] bg-[#fffdf8] shadow-[0_10px_35px_-24px_rgba(34,52,43,.4)] transition duration-500 hover:-translate-y-1 hover:shadow-[0_25px_55px_-25px_rgba(34,52,43,.5)]"><div className="flex aspect-[4/5] items-center justify-center overflow-hidden bg-[#eee9dd]">{product.image_url ? <img src={product.image_url} alt={product.name} loading="lazy" className="h-full w-full object-cover transition duration-700 group-hover:scale-[1.04]"/> : <span className="text-5xl">📦</span>}</div><div className="p-5 md:p-6"><h3 className="font-bold tracking-wide text-[#173c36]">{product.name}</h3>{product.description && <p className="mt-2 line-clamp-2 text-sm leading-6 text-[#78877f]">{product.description}</p>}<p className="mt-4 text-lg font-black text-[#28745d]">{Number(product.price).toFixed(2)} {isArabic ? "ر.س" : "SAR"}</p><p className="mt-1 text-[11px] text-[#8b9891]">{t.currency}</p></div></article>)}</div>}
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
        <div className="border-t border-white/10"><div className="mx-auto flex max-w-7xl flex-wrap justify-between gap-2 px-4 py-5 text-xs text-[#a8bdb2] md:px-8"><span>© {new Date().getFullYear()} WISAL. {t.footer}</span><span>{isChinese ? "连接阿拉伯市场与全球市场" : isArabic ? "الأسواق العربية والعالمية" : "Arab & Global Markets"}</span></div></div>
      </footer>
    </main>
  );
}
