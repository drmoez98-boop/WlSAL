"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "../lib/supabase";

type Category = { id: string; name: string };
type Product = { id: string; storefront_name: string; storefront_description: string | null; customer_price: number; storefront_image_url: string | null; category_id: string | null };

const services = [
  { title: "المطاعم والوجبات", subtitle: "مساحة مخصصة للمطاعم", href: "/restaurants", tone: "food" },
  { title: "السوق الإلكتروني", subtitle: "اكتشف المنتجات من موردين", href: "/marketplace", tone: "market" },
  { title: "البقالة والاحتياجات اليومية", subtitle: "احتياجات يومية بوضوح", href: "/grocery", tone: "grocery" },
  { title: "المقاهي", subtitle: "وجهة للقهوة والمشروبات", href: "/cafes", tone: "cafe" },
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
  return <div className="hero-artwork" role="img" aria-label="عربة تسوق مليئة بالمنتجات وأفق مدينة الرياض">
    <svg viewBox="0 0 680 400" className="hero-illustration" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="heroPurple" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#8c12df"/><stop offset="1" stopColor="#4d079e"/></linearGradient>
        <linearGradient id="heroOrange" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#ffc52c"/><stop offset="1" stopColor="#ff6b19"/></linearGradient>
        <linearGradient id="heroBlue" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#bdeaff"/><stop offset="1" stopColor="#4b9eea"/></linearGradient>
        <linearGradient id="basketFill" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#ffb31b"/><stop offset="1" stopColor="#f36b19"/></linearGradient>
        <filter id="heroShadow" x="-30%" y="-30%" width="160%" height="170%"><feDropShadow dx="0" dy="12" stdDeviation="9" floodColor="#2b0754" floodOpacity=".3"/></filter>
      </defs>
      <path d="M0 330 Q150 260 270 340 T520 300 T680 275 V400 H0Z" fill="#fff" opacity=".28"/>
      <circle cx="330" cy="180" r="170" fill="#fff" opacity=".12"/>
      <circle cx="330" cy="180" r="130" fill="none" stroke="#fff" strokeWidth="2" opacity=".28"/>
      <g opacity=".94" fill="url(#heroBlue)" stroke="#fff" strokeWidth="3">
        <path d="M505 400V205h38v195z"/><path d="M550 400V145h34v255z"/>
        <path d="M592 400V235h27v165z"/><path d="M625 400V185h32v215z"/>
        <path d="M550 145l17-50 17 50z" fill="#e7f7ff"/>
        <path d="M584 400V112l16-45 16 45v288z" fill="#9bd8ff"/>
        <path d="M584 112h32" stroke="#fff" strokeWidth="5"/>
        <path d="M640 400V250h25v150z"/>
      </g>
      <g stroke="#fff" strokeWidth="3" opacity=".65"><path d="M514 230h20m-20 24h20m-20 24h20M558 180h18m-18 28h18m-18 28h18M592 150h16m-16 24h16m-16 24h16"/></g>
      <g transform="translate(650 300)" fill="none" stroke="#278d5b" strokeWidth="8" strokeLinecap="round">
        <path d="M0 95V5"/><path d="M0 18q-40-40-58-22 5 33 58 39"/><path d="M0 10q34-43 58-25-4 36-58 44"/><path d="M0 38q-40-24-51 0 15 27 51 20"/><path d="M0 32q34-29 50-8-10 28-50 29"/>
      </g>
      <g filter="url(#heroShadow)">
        <g transform="translate(30 25)">
          <rect width="82" height="82" rx="20" fill="#ff3b8b"/><path d="M22 28h38l-5 34H27z" fill="#fff"/><path d="M31 28q0-16 10-16t10 16" fill="none" stroke="#fff" strokeWidth="5"/>
        </g>
        <g transform="translate(395 8)">
          <rect width="82" height="82" rx="20" fill="#139de9"/><rect x="16" y="17" width="50" height="35" rx="4" fill="#fff"/><path d="M9 59h64l-8 8H17z" fill="#d6f4ff"/>
        </g>
        <g transform="translate(440 225)">
          <rect width="78" height="78" rx="20" fill="#15bf82"/><path d="M15 37 39 16l24 21v27H15z" fill="#fff"/><path d="M33 64V45h13v19" fill="#15bf82"/>
        </g>
        <g transform="translate(310 275)">
          <rect width="76" height="76" rx="19" fill="#7d22d5"/><path d="M19 22h8l8 27h24l8-19H33" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round"/><circle cx="39" cy="59" r="4" fill="#fff"/><circle cx="57" cy="59" r="4" fill="#fff"/>
        </g>
        <g transform="translate(92 95)">
          <path d="M15 56 48 5l39 51-8 105H23z" fill="url(#heroOrange)" stroke="#7d36a8" strokeWidth="4"/>
          <path d="M35 20q0-40 26-40t26 40" fill="none" stroke="#4b176e" strokeWidth="7"/>
          <path d="M45 60h34" stroke="#fff" strokeWidth="4" opacity=".7"/>
        </g>
        <g transform="translate(200 68)">
          <path d="M10 52 42 10h74l26 42-13 107H24z" fill="url(#heroPurple)" stroke="#fff" strokeWidth="4"/>
          <path d="M48 20q0-39 30-39t30 39" fill="none" stroke="#2d124e" strokeWidth="7"/>
          <path d="M42 66h70" stroke="#fff" strokeWidth="4" opacity=".65"/>
        </g>
        <g transform="translate(20 170)">
          <path d="M20 20h35l-16 20" fill="none" stroke="#3e145e" strokeWidth="10" strokeLinecap="round"/>
          <path d="M45 48h220l-26 124H72z" fill="url(#basketFill)" stroke="#fff" strokeWidth="9" strokeLinejoin="round"/>
          <path d="M65 65h175M72 96h168M80 127h150" stroke="#fff" strokeWidth="6" opacity=".8"/>
          <path d="M82 49 96 170M130 49l8 122M178 49l-2 122M224 49l-13 122" stroke="#fff" strokeWidth="5" opacity=".65"/>
          <path d="M63 171h170" stroke="#3d155b" strokeWidth="11" strokeLinecap="round"/>
          <path d="M90 170v28m130-28v28" stroke="#3d155b" strokeWidth="9"/>
          <circle cx="90" cy="205" r="17" fill="#32134d" stroke="#fff" strokeWidth="6"/><circle cx="220" cy="205" r="17" fill="#32134d" stroke="#fff" strokeWidth="6"/>
          <path d="M75 50 55 5h-25" fill="none" stroke="#fff" strokeWidth="10" strokeLinecap="round"/>
        </g>
      </g>
      <g fill="#ffe05a"><path d="m145 18 9 24-24-8z"/><path d="m280 26 8 24-23-8z"/><path d="m20 130 25-3-15 19z"/><path d="m395 155 28-7-19 23z"/></g>
      <path d="M0 365q170-32 310 0t370-3" fill="none" stroke="#fff" strokeWidth="8" opacity=".55"/>
    </svg>
  </div>;
}

function ServiceIllustration({ tone }: { tone: string }) {
  const common = { fill: "none", stroke: "currentColor", strokeWidth: 5, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  if (tone === "food") return <svg viewBox="0 0 120 100" className="service-illustration" aria-hidden="true"><path d="M20 56h80c-2 23-18 34-40 34S22 79 20 56Z" fill="#fff" opacity=".95"/><path d="M13 55h94M28 45q-8-15 2-25m27 25q-8-15 2-25m25 25q-8-15 2-25" {...common}/><path d="M40 62q20 17 40 0" stroke="#f4a340" strokeWidth="6" fill="none"/><path d="M48 10q12-15 24 0" stroke="#fff" strokeWidth="5" fill="none"/></svg>;
  if (tone === "grocery") return <svg viewBox="0 0 120 100" className="service-illustration" aria-hidden="true"><path d="M20 38h80l-9 52H29z" fill="#fff" opacity=".94"/><path d="m34 38 15-22 17 22m-5 0 15-26 15 26" stroke="#258b51" strokeWidth="7" fill="none" strokeLinecap="round"/><circle cx="43" cy="26" r="11" fill="#e94a3c"/><circle cx="74" cy="24" r="12" fill="#ffce32"/><path d="M55 20q-2-17 11-17 5 11-11 17" fill="#259b59"/><path d="M20 38h80" stroke="#e97817" strokeWidth="6"/></svg>;
  if (tone === "cafe") return <svg viewBox="0 0 120 100" className="service-illustration" aria-hidden="true"><ellipse cx="55" cy="82" rx="48" ry="10" fill="#fff" opacity=".65"/><path d="M24 34h62v35q0 12-12 12H37q-13 0-13-12z" fill="#fff"/><path d="M86 42h10q19 0 12 17-4 10-22 8" {...common}/><path d="M36 47q17-18 35 0-17 20-35 0Z" fill="#b77a42"/><path d="M45 48q8-11 16 0-8 10-16 0" fill="#fff"/><path d="M43 20q-10-13 1-20m20 20q-10-13 1-20" stroke="#fff" strokeWidth="5" fill="none" strokeLinecap="round"/></svg>;
  return <svg viewBox="0 0 120 100" className="service-illustration" aria-hidden="true"><path d="M25 38h70l-8 54H33z" fill="#fff" opacity=".95"/><path d="M42 38q0-25 18-25t18 25" stroke="#fff" strokeWidth="7" fill="none"/><path d="M44 58h32M44 72h32" stroke="#8b35b7" strokeWidth="6" strokeLinecap="round"/><path d="M38 26h44" stroke="#ffcf40" strokeWidth="5" strokeLinecap="round"/></svg>;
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
      {services.map(service => <a href={service.href} key={service.href} className={"service-card " + service.tone}><div className="service-text"><h2>{service.title}</h2><p>{service.subtitle}</p><b>{service.tone === "market" ? "تصفح المنتجات" : "اكتشف الخدمة"}　←</b></div><ServiceIllustration tone={service.tone}/></a>)}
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
