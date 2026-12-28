"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "../lib/supabase";

type Category = { id: string; name: string };
type Product = { id: string; storefront_name: string; storefront_description: string | null; customer_price: number; storefront_image_url: string | null; category_id: string | null };

const services = [
  { title: "المطاعم والوجبات", subtitle: "مساحة مخصصة للمطاعم", href: "/restaurants", tone: "food", art: "🍽️" },
  { title: "السوق الإلكتروني", subtitle: "اكتشف المنتجات من موردين", href: "/marketplace", tone: "market", art: "🛍️" },
  { title: "البقالة والاحتياجات اليومية", subtitle: "احتياجات يومية بوضوح", href: "/grocery", tone: "grocery", art: "🧺" },
  { title: "المقاهي", subtitle: "وجهة للقهوة والمشروبات", href: "/cafes", tone: "cafe", art: "☕" },
];
const categoryOrder = [
  ["الكتر", "elect", "إلكترونيات"],
  ["ازياء", "ملابس", "fashion"],
  ["منزل", "مطبخ", "home"],
  ["جمال", "عناي", "beauty"],
  ["اطفال", "أطفال", "children"],
  ["رياض", "sport"],
  ["كتب", "book"],
  ["مكتب", "office"],
];
const categoryIcons = ["📱", "👕", "🏠", "✨", "🧸", "⚽", "📚", "🖊️"];
function normalizedCategory(name: string) {
  return name.toLocaleLowerCase().replace(/[أإآ]/g, "ا").replace(/ة/g, "ه");
}
function categoryRank(name: string) {
  const value = normalizedCategory(name);
  const index = categoryOrder.findIndex((keys) => keys.some((key) => value.includes(normalizedCategory(key))));
  return index < 0 ? categoryOrder.length : index;
}
function iconForCategory(name: string, index: number) {
  const rank = categoryRank(name);
  return categoryIcons[rank < categoryIcons.length ? rank : index % categoryIcons.length];
}

function HeroArt() {
  return <div className="hero-artwork" aria-label="عربة تسوق ومنتجات وأفق الرياض" role="img">
    <div className="city-skyline"><i/><i/><i/><i/><i/><i/></div>
    <div className="orbit orbit-a"/><div className="orbit orbit-b"/>
    <div className="floating-goods"><span>👕</span><span>💻</span><span>🏠</span><span>🍴</span></div>
    <div className="shopping-cart"><div className="cart-handle"/><div className="cart-basket"><b>🛍️</b><b>🎁</b><b>🛒</b></div><div className="cart-wheel one"/><div className="cart-wheel two"/></div>
    <span className="spark spark-a">✦</span><span className="spark spark-b">✦</span>
  </div>;
}

export default function HomePage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    let active = true;
    async function loadStore() {
      if (!supabase) { if (active) { setLoadError("المتجر غير متصل بقاعدة البيانات حاليًا."); setLoading(false); } return; }
      const [c, p] = await Promise.all([
        supabase.from("categories").select("id,name").eq("is_active", true).order("name"),
        supabase.from("products").select("id,storefront_name,storefront_description,customer_price,storefront_image_url,category_id,created_at").eq("is_active", true).not("customer_price", "is", null).order("created_at", { ascending: false }),
      ]);
      if (!active) return;
      if (c.error || p.error) setLoadError("تعذر تحميل بيانات المتجر حاليًا.");
      else { setCategories((c.data ?? []) as Category[]); setProducts((p.data ?? []) as Product[]); setLoadError(""); }
      setLoading(false);
    }
    void loadStore();
    return () => { active = false; };
  }, []);

  const orderedCategories = useMemo(() => [...categories].sort((a, b) => {
    const rank = categoryRank(a.name) - categoryRank(b.name);
    return rank || a.name.localeCompare(b.name, "ar");
  }), [categories]);
  const visibleProducts = useMemo(() => selectedCategory ? products.filter(p => p.category_id === selectedCategory) : products, [products, selectedCategory]);
  function chooseCategory(id: string) {
    setSelectedCategory(current => current === id ? null : id);
    document.getElementById("products")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return <main className="wisal-page" dir="rtl">
    <header className="topbar">
      <a className="brand" href="/" aria-label="وِصال الصفحة الرئيسية"><img src="/brand/wisal-horizontal.svg" alt="وِصال WISAL" className="brand-logo" /></a>
      <nav aria-label="التنقل الرئيسي"><a href="#services">الخدمات</a><a href="#categories">التصنيفات</a><a href="#how">كيف يعمل وِصال؟</a><a href="/about">من نحن</a><a href="/partners">الشراكات</a><a href="/contact">تواصل</a><a href="/supplier">بوابة الموردين</a></nav>
      <a className="supplier-cta" href="/supplier">انضم كمورد　♟</a>
    </header>

    <section className="hero-banner">
      <div className="hero-copy"><span className="hero-kicker">سوق عربي متعدد الموردين</span><h1>كل ما تبحث عنه،<br/><em>في وِصال.</em></h1><p>شبكة وِصال تربط العملاء بالتجار والموردين ومقدمي الخدمات،<br/>عبر واجهة عربية موحدة وتجربة واضحة وموثوقة.</p><div className="hero-actions"><a href="#services" className="hero-primary">استكشف شبكة وِصال　➜</a><a href="/supplier" className="hero-secondary">اعرض منتجاتك　▣</a></div></div>
      <HeroArt/>
    </section>

    <div className="development-notice"><span>📢</span> نسخة تأسيسية قيد التطوير — لا توجد عمليات شراء أو دفع حقيقية حاليًا.</div>

    <section id="services" className="service-grid" aria-label="خدمات وِصال">
      {services.map(service => <a href={service.href} key={service.href} className={"service-card " + service.tone}><div className="service-text"><h2>{service.title}</h2><p>{service.subtitle}</p><b>{service.tone === "market" ? "تصفح المنتجات" : "اكتشف الخدمة"}　←</b></div><span className="service-art" aria-hidden="true">{service.art}</span></a>)}
    </section>

    <section id="categories" className="categories-section">
      <div className="section-title"><span/><h2>تصفح بسهولة .. تصنيفات متنوعة</h2><span/></div>
      {loading ? <p className="state-message">جارٍ تحميل التصنيفات...</p> : categories.length === 0 ? <div className="category-grid">{["الإلكترونيات","الأزياء والملابس","المنزل والمطبخ","الجمال والعناية","الأطفال","الرياضة","الكتب","المستلزمات المكتبية"].map((name,i)=><a href="/marketplace" className={"category-card cat-"+i} key={name}><span>{iconForCategory(name,i)}</span><b>{name}</b></a>)}</div> : <div className="category-grid">{orderedCategories.map((c,i)=><button type="button" key={c.id} onClick={()=>chooseCategory(c.id)} aria-pressed={selectedCategory===c.id} className={"category-card cat-"+(i%8)+(selectedCategory===c.id?" selected":"")}><span>{iconForCategory(c.name,i)}</span><b>{c.name}</b></button>)}</div>}
    </section>

    <section id="how" className="how-section"><div className="how-heading"><h2>كيف يعمل وِصال؟</h2><span/></div><div className="how-step"><b className="step-no">1</b><span className="step-art">🏬</span><div><h3>المورد ينضم</h3><p>يسجل المورد بياناته ويعرض منتجاته بعد اعتماد حسابه.</p></div></div><i className="step-arrow">←</i><div className="how-step"><span className="step-art">💻</span><div><h3>العميل يتصفح</h3><p>يتصفح العميل المنتجات المنشورة من الموردين.</p></div></div><i className="step-arrow">←</i><div className="how-step"><span className="step-art">🟢</span><div><h3>وِصال ينظم العملية</h3><p>تدار الطلبات وتسعير المنتجات وفق آليات وِصال المعتمدة.</p></div></div></section>

    <section id="products" className="products-section"><div className="products-heading"><h2>{selectedCategory ? categories.find(c=>c.id===selectedCategory)?.name : "منتجات وِصال"}</h2><a href="/marketplace">استكشف السوق الإلكتروني ←</a></div>{selectedCategory&&<button className="clear-filter" onClick={()=>setSelectedCategory(null)}>عرض جميع المنتجات</button>}{loadError&&<p role="alert" className="state-message">{loadError}</p>}{loading?<p className="state-message">جارٍ تحميل المنتجات...</p>:visibleProducts.length===0?<p className="state-message">لا توجد منتجات منشورة حاليًا. ستظهر المنتجات هنا بعد اعتمادها ونشرها.</p>:<div className="product-grid">{visibleProducts.map(p=><article className="product-card" key={p.id}>{p.storefront_image_url?<img src={p.storefront_image_url} alt={p.storefront_name} loading="lazy"/>:<div className="product-placeholder">وِصال</div>}<div><h3>{p.storefront_name}</h3>{p.storefront_description&&<p>{p.storefront_description}</p>}<b>{Number(p.customer_price).toFixed(2)} ر.س</b></div></article>)}</div>}</section>

    <footer className="site-footer"><a href="/" className="footer-brand"><img src="/brand/wisal-mark.svg" alt="" /> وِصال WISAL</a><nav><a href="/about">من نحن</a><a href="/partners">الشراكات</a><a href="/contact">تواصل معنا</a><a href="/privacy">الخصوصية</a><a href="/terms">الشروط والأحكام</a></nav><span>© {new Date().getFullYear()} وِصال — جميع الحقوق محفوظة</span></footer>
  </main>;
}
