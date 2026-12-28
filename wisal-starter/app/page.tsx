"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "../lib/supabase";

type Category = { id: string; name: string };
type Product = {
  id: string;
  storefront_name: string;
  storefront_description: string | null;
  customer_price: number;
  storefront_image_url: string | null;
  category_id: string | null;
};

const services = [
  { title: "المطاعم والوجبات", subtitle: "وجباتك المفضلة في مكان واحد", href: "/restaurants", tone: "coral", icon: "restaurant" },
  { title: "السوق الإلكتروني", subtitle: "منتجات متنوعة من شبكة وِصال", href: "/marketplace", tone: "violet", icon: "market" },
  { title: "البقالة والاحتياجات", subtitle: "كل احتياجات يومك بسهولة", href: "/grocery", tone: "gold", icon: "grocery" },
  { title: "المقاهي", subtitle: "قهوة ومشروبات بمذاقك", href: "/cafes", tone: "teal", icon: "cafe" },
];

const categoryIcons = ["▣", "✦", "⌂", "✧", "♡", "◉", "▤", "✎"];

function ServiceIcon({ name }: { name: string }) {
  if (name === "restaurant") return <svg viewBox="0 0 100 100" aria-hidden="true"><path d="M18 15v27M28 15v27M38 15v27M28 42v43M64 15c-13 14-13 33 0 42v28M64 15v70M78 15v70" fill="none" stroke="currentColor" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round"/><circle cx="28" cy="48" r="5" fill="currentColor"/></svg>;
  if (name === "market") return <svg viewBox="0 0 100 100" aria-hidden="true"><path d="M13 40h74l-7-24H20zM20 42v42h60V42M39 84V58h22v26M13 40c0 11 17 13 21 2 4 12 19 12 24 0 4 12 25 11 29-2" fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round"/><path d="M34 16v22M51 16v22M68 16v22" stroke="currentColor" strokeWidth="5"/></svg>;
  if (name === "grocery") return <svg viewBox="0 0 100 100" aria-hidden="true"><path d="M17 37h66l-6 47H23zM12 37l10-21h56l10 21M36 37c0-13 5-21 14-21s14 8 14 21" fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round"/><path d="M38 55v14M51 55v14M64 55v14" stroke="currentColor" strokeWidth="6" strokeLinecap="round"/></svg>;
  return <svg viewBox="0 0 100 100" aria-hidden="true"><path d="M26 35h48l-5 49H31zM20 35h60M35 18c-7 7 7 10 0 17M51 13c-7 8 7 12 0 22M67 18c-7 7 7 10 0 17" fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round"/><path d="M40 52h20" stroke="currentColor" strokeWidth="5" strokeLinecap="round"/></svg>;
}

function HeroArtwork() {
  return <svg className="hero-art" viewBox="0 0 620 390" role="img" aria-label="عربة تسوق ومنتجات وأفق مدينة الرياض"><defs><linearGradient id="cartBody" x1="0" x2="1"><stop stopColor="#ffb02e"/><stop offset="1" stopColor="#ff6b46"/></linearGradient><linearGradient id="sky" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#f9d7ff"/><stop offset="1" stopColor="#b9e9ff"/></linearGradient><filter id="shadow"><feDropShadow dx="0" dy="12" stdDeviation="10" floodColor="#3b1766" floodOpacity=".2"/></filter></defs>
    <circle cx="300" cy="180" r="165" fill="#fff" opacity=".18"/><circle cx="300" cy="180" r="128" fill="#fff" opacity=".2"/>
    <path d="M420 320V180h26v140m12 0V132h30v188m12 0V206h24v114m10 0V158h30v162m-188 0V225h20v95" fill="url(#sky)" stroke="#fff" strokeWidth="4" opacity=".95"/>
    <path d="M484 132l-22 0 22-52 22 52z" fill="#fff"/><path d="M20 320h580" stroke="#fff" strokeWidth="7" strokeLinecap="round" opacity=".75"/>
    <g filter="url(#shadow)"><path d="M86 116h46l38 158h207l39-119H157" fill="none" stroke="#51228e" strokeWidth="15" strokeLinecap="round" strokeLinejoin="round"/><path d="M174 163h222l-28 94H196z" fill="url(#cartBody)" stroke="#fff" strokeWidth="5"/><path d="M203 176v65m48-65v65m48-65v65m48-65v65" stroke="#fff" strokeWidth="6" opacity=".65"/><circle cx="221" cy="294" r="19" fill="#51228e" stroke="#fff" strokeWidth="6"/><circle cx="357" cy="294" r="19" fill="#51228e" stroke="#fff" strokeWidth="6"/>
      <path d="M190 151l-4-48 44-24 36 25-5 49z" fill="#fff" stroke="#6e31b0" strokeWidth="5"/><path d="M265 145l10-64 54-10 25 31-13 46z" fill="#ffdc61" stroke="#6e31b0" strokeWidth="5"/><path d="M330 147l22-54 43 3 20 51z" fill="#57d6c1" stroke="#6e31b0" strokeWidth="5"/>
    </g>
    <g fill="#fff" opacity=".95"><path d="M77 58l7 18 18 7-18 7-7 18-7-18-18-7 18-7z"/><path d="M435 53l6 15 15 6-15 6-6 15-6-15-15-6 15-6z"/></g><g fill="#ffdf65"><circle cx="118" cy="218" r="9"/><circle cx="438" cy="245" r="8"/><circle cx="390" cy="65" r="7"/></g>
  </svg>;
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
      if (!supabase) {
        if (active) { setLoadError("المتجر غير متصل بقاعدة البيانات حاليًا."); setLoading(false); }
        return;
      }
      const [categoryResult, productResult] = await Promise.all([
        supabase.from("categories").select("id,name").eq("is_active", true).order("name"),
        supabase.from("products").select("id,storefront_name,storefront_description,customer_price,storefront_image_url,category_id,created_at").eq("is_active", true).not("customer_price", "is", null).order("created_at", { ascending: false }),
      ]);
      if (!active) return;
      if (categoryResult.error || productResult.error) {
        setLoadError("تعذر تحميل بيانات المتجر حاليًا.");
      } else {
        setCategories((categoryResult.data ?? []) as Category[]);
        setProducts((productResult.data ?? []) as Product[]);
        setLoadError("");
      }
      setLoading(false);
    }
    void loadStore();
    return () => { active = false; };
  }, []);

  const visibleProducts = useMemo(() => selectedCategory ? products.filter(p => p.category_id === selectedCategory) : products, [products, selectedCategory]);

  function selectCategory(id: string) {
    setSelectedCategory(current => current === id ? null : id);
    document.getElementById("products")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return <main className="wisal-home" dir="rtl">
    <header className="wisal-header">
      <a className="wisal-brand" href="/" aria-label="وِصال الصفحة الرئيسية"><img src="/brand/wisal-horizontal.svg" alt="وِصال WISAL"/></a>
      <nav className="wisal-nav" aria-label="التنقل الرئيسي">
        <a href="#services">الخدمات</a><a href="#categories">التصنيفات</a><a href="#how">كيف يعمل وِصال؟</a><a href="/supplier">بوابة الموردين</a>
      </nav>
      <a className="wisal-join" href="/supplier">انضم كمورد <span>←</span></a>
    </header>

    <section className="wisal-hero">
      <div className="hero-copy"><span className="hero-kicker"><i/> سوق عربي متعدد الموردين</span><h1>كل ما تبحث عنه،<br/><em>في وِصال</em></h1><p>شبكة واحدة تجمع احتياجاتك اليومية، والمنتجات المتنوعة، والمطاعم والمقاهي؛ بتجربة عربية واضحة وسهلة.</p><div className="hero-actions"><a className="action-primary" href="#services">استكشف شبكة وِصال <span>←</span></a><a className="action-secondary" href="/supplier">اعرض منتجاتك</a></div></div>
      <div className="hero-visual"><div className="visual-glow"/><HeroArtwork/><span className="floating-chip chip-one">كل احتياجاتك</span><span className="floating-chip chip-two">تجربة واحدة</span></div>
      <div className="hero-side-note"><span>WISAL</span><b>وِصال<br/>يجمعنا</b><i/></div>
    </section>

    <div className="wisal-notice"><span className="notice-dot"/> نسخة تأسيسية قيد التطوير — لا توجد عمليات شراء أو دفع حقيقية حاليًا.</div>

    <section id="services" className="wisal-services" aria-label="خدمات وِصال">
      {services.map(service => <a key={service.href} href={service.href} className={"wisal-service " + service.tone}><div className="service-copy"><span className="service-overline">اكتشف وِصال</span><h2>{service.title}</h2><p>{service.subtitle}</p><b>اكتشف الخدمة <span>←</span></b></div><div className="service-icon"><ServiceIcon name={service.icon}/></div><span className="service-orbit"/></a>)}
    </section>

    <section id="categories" className="wisal-categories">
      <div className="section-heading"><div><span>تصفح بسهولة</span><h2>تصنيفات متنوعة</h2></div><p>وجهتك التالية تبدأ من هنا</p></div>
      {loading ? <p className="state-message">جارٍ تحميل التصنيفات...</p> : categories.length === 0 ? <p className="state-message">لا توجد تصنيفات متاحة حاليًا.</p> : <div className="category-ribbon">{categories.map((category, index) => <button key={category.id} type="button" className={"category-chip chip-" + (index % 8) + (selectedCategory === category.id ? " selected" : "")} onClick={() => selectCategory(category.id)} aria-pressed={selectedCategory === category.id}><span>{categoryIcons[index % categoryIcons.length]}</span><b>{category.name}</b></button>)}</div>}
    </section>

    <section id="how" className="wisal-how">
      <div className="how-title"><span>ببساطة ووضوح</span><h2>كيف يعمل وِصال؟</h2></div>
      <div className="how-step"><span className="step-number">01</span><span className="step-symbol">♧</span><div><h3>المورد ينضم</h3><p>يسجل المورد بياناته ويعرض منتجاته بعد اعتماد حسابه.</p></div></div><span className="how-arrow">←</span>
      <div className="how-step"><span className="step-number">02</span><span className="step-symbol">⌕</span><div><h3>العميل يتصفح</h3><p>يستكشف العميل الخدمات والمنتجات المنشورة.</p></div></div><span className="how-arrow">←</span>
      <div className="how-step"><span className="step-number">03</span><span className="step-symbol">✓</span><div><h3>وِصال ينظم العملية</h3><p>تُدار التجربة وفق آليات وِصال المعتمدة عند التشغيل.</p></div></div>
    </section>

    <section id="products" className="wisal-products">
      <div className="section-heading"><div><span>من شبكة وِصال</span><h2>{selectedCategory ? categories.find(c => c.id === selectedCategory)?.name : "منتجات وِصال"}</h2></div><a href="/marketplace">استكشف السوق الإلكتروني ←</a></div>
      {selectedCategory && <button className="clear-filter" onClick={() => setSelectedCategory(null)}>عرض جميع المنتجات</button>}
      {loadError && <p className="state-message" role="alert">{loadError}</p>}
      {loading ? <p className="state-message">جارٍ تحميل المنتجات...</p> : visibleProducts.length === 0 ? <p className="state-message">{selectedCategory ? "لا توجد منتجات منشورة في هذا التصنيف حتى الآن." : "لا توجد منتجات منشورة حاليًا. ستظهر المنتجات هنا بعد اعتمادها ونشرها."}</p> : <div className="product-ribbon">{visibleProducts.map(product => <article key={product.id} className="wisal-product">{product.storefront_image_url ? <img src={product.storefront_image_url} alt={product.storefront_name} loading="lazy"/> : <div className="product-placeholder">وِصال</div>}<div><h3>{product.storefront_name}</h3>{product.storefront_description && <p>{product.storefront_description}</p>}<b>{Number(product.customer_price).toFixed(2)} ر.س</b></div></article>)}</div>}
    </section>

    <footer className="wisal-footer"><a href="/" className="footer-brand"><img src="/brand/wisal-mark.svg" alt=""/> وِصال WISAL</a><nav><a href="/about">من نحن</a><a href="/partners">الشراكات</a><a href="/contact">تواصل معنا</a><a href="/privacy">الخصوصية</a><a href="/terms">الشروط والأحكام</a></nav><span>© {new Date().getFullYear()} وِصال — جميع الحقوق محفوظة</span></footer>
  </main>;
}
