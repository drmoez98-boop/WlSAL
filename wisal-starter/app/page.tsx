"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "../lib/supabase";

type Category = { id: string; name: string };
type Product = { id: string; name: string; description: string | null; price: number; image_url: string | null; category_id: string | null };

const services = [
  { title: "المطاعم والوجبات", subtitle: "مساحة مخصصة للمطاعم", href: "/restaurants", tone: "food" },
  { title: "البقالة والاحتياجات", subtitle: "احتياجات يومية بوضوح", href: "/grocery", tone: "grocery" },
  { title: "المقاهي", subtitle: "وجهة للقهوة والمشروبات", href: "/cafes", tone: "cafe" },
  { title: "السوق الإلكتروني", subtitle: "اكتشف المنتجات من موردين", href: "/marketplace", tone: "market" },
];
const categoryOrder = [
  ["ازياء", "ملابس", "fashion"],
  ["الكتر", "elect", "إلكترونيات"],
  ["اطفال", "أطفال", "children"],
  ["جمال", "عناي", "beauty"],
  ["رياض", "sport"],
  ["كتب", "book"],
  ["مكتب", "office"],
  ["منزل", "مطبخ", "home"],
];
const categoryIcons = ["👕", "📱", "🧸", "✨", "⚽", "📚", "🖊️", "🏠"];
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
  if (tone === "food") return <svg viewBox="0 0 180 132" className="service-illustration" aria-hidden="true">
    <defs><linearGradient id="plate" x2="0" y2="1"><stop stopColor="#fff"/><stop offset="1" stopColor="#e8e9ef"/></linearGradient><linearGradient id="rice" x2="0" y2="1"><stop stopColor="#fff8df"/><stop offset="1" stopColor="#e8c879"/></linearGradient></defs>
    <ellipse cx="103" cy="112" rx="73" ry="12" fill="#8d1740" opacity=".24"/><ellipse cx="103" cy="99" rx="72" ry="23" fill="url(#plate)"/><ellipse cx="103" cy="93" rx="56" ry="16" fill="#fff"/>
    <path d="M59 88q12-23 40-17 21-11 39 7l-9 17H66z" fill="url(#rice)"/><g fill="#d49a35"><circle cx="77" cy="83" r="2"/><circle cx="91" cy="77" r="2"/><circle cx="108" cy="84" r="2"/><circle cx="126" cy="82" r="2"/></g>
    <path d="M105 77q-4-19 12-25 19-8 28 10l-8 22-28 3z" fill="#8c3b20"/><path d="M111 62q12 3 21-4m-21 16q12 3 23-4" stroke="#f5c16c" strokeWidth="4" fill="none" strokeLinecap="round"/>
    <path d="M126 18q20-15 33 3l-5 22q-17 7-32-5z" fill="#fff" stroke="#e7e7ef" strokeWidth="3"/><path d="M137 18q-3-12 7-15 8 4 5 15" fill="none" stroke="#fff" strokeWidth="7" strokeLinecap="round"/>
  </svg>;
  if (tone === "grocery") return <svg viewBox="0 0 180 132" className="service-illustration" aria-hidden="true">
    <defs><linearGradient id="basket" x2="0" y2="1"><stop stopColor="#ff9d18"/><stop offset="1" stopColor="#df4e08"/></linearGradient></defs>
    <path d="M48 56q-3-33 19-42 19-6 25 17 11-30 31-18 18 12 4 44" fill="#3a9c48"/><path d="M62 51q-12-31 4-37 19 2 16 34m28 1q0-34 20-33 14 17-8 37" fill="#67bd43"/>
    <path d="M89 48q-7-34 11-40 22 9 8 43" fill="#f0c52e"/><path d="M35 51h115l-12 65H48z" fill="url(#basket)" stroke="#fff" strokeWidth="4"/><path d="M46 64h94M51 83h86M57 101h75" stroke="#ffd18a" strokeWidth="5" opacity=".9"/><path d="M62 51q0-25 29-25t29 25" fill="none" stroke="#fff" strokeWidth="7"/>
    <path d="M109 26q-1-19 13-19 12 8 2 23" fill="#f6f8fa"/><path d="M112 7q10-7 19 2" stroke="#fff" strokeWidth="4" fill="none"/>
    <circle cx="52" cy="49" r="15" fill="#e83c35"/><path d="M47 35q-1-11 10-12 5 9-4 15" fill="#3a9c48"/><circle cx="133" cy="48" r="14" fill="#f3cf2d"/><path d="M129 34q4-12 13-7 2 9-8 13" fill="#48a94d"/>
  </svg>;
  if (tone === "cafe") return <svg viewBox="0 0 180 132" className="service-illustration" aria-hidden="true">
    <ellipse cx="91" cy="111" rx="74" ry="12" fill="#007b78" opacity=".25"/><ellipse cx="91" cy="99" rx="75" ry="22" fill="#fff" stroke="#d9f8f4" strokeWidth="4"/><ellipse cx="91" cy="96" rx="59" ry="13" fill="#f5e9dc"/>
    <path d="M49 39h78v43q0 16-17 16H68q-19 0-19-17z" fill="#fff" stroke="#e8e8ed" strokeWidth="4"/><path d="M127 49h14q25 0 14 25-7 14-29 10" fill="none" stroke="#fff" strokeWidth="11"/><path d="M127 49h14q25 0 14 25-7 14-29 10" fill="none" stroke="#c9e9e7" strokeWidth="3"/>
    <ellipse cx="88" cy="43" rx="39" ry="13" fill="#8b4d2d"/><ellipse cx="88" cy="42" rx="32" ry="9" fill="#e9c9a5"/><path d="M88 35q-19-12-23 1 4 13 23 7 18 8 23-6-6-12-23-2z" fill="#fff7e9"/><path d="M88 37q-10-8-12 1 5 7 12 2 10 6 14-2-4-9-14-1z" fill="#9c603d"/>
    <path d="M70 19q-12-13 1-20m28 20q-12-13 1-20" stroke="#fff" strokeWidth="5" fill="none" strokeLinecap="round"/>
    <ellipse cx="39" cy="105" rx="7" ry="4" fill="#6d3a22"/><ellipse cx="145" cy="106" rx="7" ry="4" fill="#6d3a22"/>
  </svg>;
  return <svg viewBox="0 0 180 132" className="service-illustration" aria-hidden="true">
    <defs><linearGradient id="bag" x2="1" y2="1"><stop stopColor="#ffb31a"/><stop offset="1" stopColor="#f36b18"/></linearGradient></defs>
    <ellipse cx="95" cy="116" rx="65" ry="10" fill="#4d087d" opacity=".22"/><path d="M54 46h91l-10 67H65z" fill="url(#bag)" stroke="#fff" strokeWidth="4"/><path d="M73 48q0-34 26-34t26 34" fill="none" stroke="#4b176e" strokeWidth="8"/><path d="M78 68h43m-39 17h35" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity=".8"/>
    <path d="M25 83h41l-5 25H30z" fill="#fff" stroke="#ddd" strokeWidth="3"/><path d="M33 83q0-17 12-17t12 17" fill="none" stroke="#fff" strokeWidth="5"/><circle cx="39" cy="111" r="8" fill="#35204c" stroke="#fff" strokeWidth="3"/><circle cx="59" cy="111" r="8" fill="#35204c" stroke="#fff" strokeWidth="3"/>
    <path d="m151 18 7-12 5 13 13 4-13 5-5 13-6-13-12-5z" fill="#ffe04a"/><path d="m30 28 5-9 4 9 9 4-9 4-4 9-5-9-9-4z" fill="#ffe04a"/>
  </svg>;
}

function StepIllustration({ kind }: { kind: "supplier" | "browse" | "organize" }) {
  if (kind === "supplier") return <svg viewBox="0 0 72 64" aria-hidden="true"><path d="M7 27 36 7l29 20v31H7z" fill="#f4a72c" stroke="#8a5a21" strokeWidth="3"/><path d="M3 28h66L36 5z" fill="#fff" stroke="#8a5a21" strokeWidth="3"/><path d="M18 36h36v22H18z" fill="#fff"/><path d="M28 43h16v15H28z" fill="#6f32ad"/><path d="M13 31h46" stroke="#fff" strokeWidth="3"/></svg>;
  if (kind === "browse") return <svg viewBox="0 0 72 64" aria-hidden="true"><rect x="5" y="5" width="62" height="43" rx="6" fill="#24216b"/><rect x="10" y="10" width="52" height="32" rx="3" fill="#39b9ef"/><path d="M29 48h14l5 8H24z" fill="#6d08bc"/><circle cx="33" cy="23" r="8" fill="none" stroke="#fff" strokeWidth="4"/><path d="m39 29 9 9" stroke="#fff" strokeWidth="4" strokeLinecap="round"/></svg>;
  return <svg viewBox="0 0 72 64" aria-hidden="true"><path d="M36 3 64 14v19q0 18-28 28Q8 51 8 33V14z" fill="#ffb900"/><path d="m20 31 11 11 22-24" fill="none" stroke="#fff" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round"/><path d="M36 7 59 16v16q0 16-23 25Q13 48 13 32V16z" fill="none" stroke="#f28b00" strokeWidth="2"/></svg>;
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
        supabase.from("wisal_storefront_products").select("id,name,description,price,image_url,category_id,created_at").order("created_at", { ascending: false }),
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
      <nav aria-label="التنقل الرئيسي"><a href="#services">الخدمات</a><a href="#categories">التصنيفات</a><a href="#how">كيف يعمل وِصال؟</a><a href="/supplier">بوابة الموردين</a></nav>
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
      {loading ? <p className="state-message">جارٍ تحميل التصنيفات...</p> : categories.length === 0 ? <div className="category-grid">{["الأزياء والملابس","الإلكترونيات","الأطفال","الجمال والعناية","الرياضة","الكتب","المستلزمات المكتبية","المنزل والمطبخ"].map((name,i)=><a href="/marketplace" className={"category-card cat-"+i} key={name}><span>{iconForCategory(name,i)}</span><b>{name}</b></a>)}</div> : <div className="category-grid">{orderedCategories.map((c,i)=><button type="button" key={c.id} onClick={()=>chooseCategory(c.id)} aria-pressed={selectedCategory===c.id} className={"category-card cat-"+(i%8)+(selectedCategory===c.id?" selected":"")}><span>{iconForCategory(c.name,i)}</span><b>{c.name}</b></button>)}</div>}
    </section>

    <section id="how" className="how-section"><div className="how-heading"><h2>كيف يعمل وِصال؟</h2><span/></div><div className="how-step"><b className="step-no">1</b><span className="step-art"><StepIllustration kind="supplier"/></span><div><h3>المورد ينضم</h3><p>يسجل المورد بياناته ويعرض منتجاته بعد اعتماد حسابه.</p></div></div><i className="step-arrow">←</i><div className="how-step"><span className="step-art"><StepIllustration kind="browse"/></span><div><h3>العميل يتصفح</h3><p>يتصفح العميل المنتجات المنشورة من الموردين.</p></div></div><i className="step-arrow">←</i><div className="how-step"><span className="step-art"><StepIllustration kind="organize"/></span><div><h3>وِصال ينظم العملية</h3><p>تدار الطلبات وتسعير المنتجات وفق آليات وِصال المعتمدة.</p></div></div></section>

    <section id="products" className="products-section"><div className="products-heading"><h2>{selectedCategory ? categories.find(c=>c.id===selectedCategory)?.name : "منتجات وِصال"}</h2><a href="/marketplace">استكشف السوق الإلكتروني ←</a></div>{selectedCategory&&<button className="clear-filter" onClick={()=>setSelectedCategory(null)}>عرض جميع المنتجات</button>}{loadError&&<p role="alert" className="state-message">{loadError}</p>}{loading?<p className="state-message">جارٍ تحميل المنتجات...</p>:visibleProducts.length===0?<p className="state-message">لا توجد منتجات منشورة حاليًا. ستظهر المنتجات هنا بعد اعتمادها ونشرها.</p>:<div className="product-grid">{visibleProducts.map(p=><article className="product-card" key={p.id}>{p.image_url?<img src={p.image_url} alt={p.name} loading="lazy"/>:<div className="product-placeholder">وِصال</div>}<div><h3>{p.name}</h3>{p.description&&<p>{p.description}</p>}<b>{Number(p.price).toFixed(2)} ر.س</b></div></article>)}</div>}</section>

    <footer className="site-footer"><a href="/" className="footer-brand"><img src="/brand/wisal-mark.svg" alt="" /> وِصال WISAL</a><nav><a href="/about">من نحن</a><a href="/partners">الشراكات</a><a href="/contact">تواصل معنا</a><a href="/privacy">الخصوصية</a><a href="/terms">الشروط والأحكام</a></nav><span>© {new Date().getFullYear()} وِصال — جميع الحقوق محفوظة</span></footer>
  </main>;
}
