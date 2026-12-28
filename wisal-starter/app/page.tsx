"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "../lib/supabase";

type Category = { id: string; name: string };
type Product = { id: string; name: string; description: string | null; price: number; stock: number | null; image_url: string | null; category_id: string | null };

const categoryOrder = ["الأزياء والملابس","الإلكترونيات","الأطفال","الجمال والعناية","الرياضة","الكتب","المستلزمات المكتبية","المنزل والمطبخ"];
const categoryRank = (name: string) => {
  const n=name.toLowerCase();
  const terms=[["أزياء","ملابس","fashion"],["إلكتر","الكتر","elect"],["أطفال","اطفال","children"],["جمال","عناية","beauty"],["رياض","sport"],["كتب","book"],["مكتبي","مكتب","office"],["منزل","مطبخ","home"]];
  const i=terms.findIndex(group=>group.some(term=>n.includes(term)));
  return i<0?99:i;
};

const services = [
  {title:"المطاعم والوجبات",description:"مساحة مخصصة للمطاعم",href:"/restaurants",art:"/brand/service-restaurants.svg",tone:"restaurant",cta:"اكتشف الخدمة"},
  {title:"البقالة والاحتياجات",description:"احتياجات يومية بوضوح",href:"/grocery",art:"/brand/service-grocery.svg",tone:"grocery",cta:"اكتشف الخدمة"},
  {title:"المقاهي",description:"وجهة للقهوة والمشروبات",href:"/cafes",art:"/brand/service-cafes.svg",tone:"cafes",cta:"اكتشف الخدمة"},
  {title:"السوق الإلكتروني",description:"اكتشف المنتجات من الموردين",href:"/marketplace",art:"/brand/service-marketplace.svg",tone:"market",cta:"تصفح المنتجات"}
];

export default function HomePage() {
  const [categories,setCategories]=useState<Category[]>([]);
  const [products,setProducts]=useState<Product[]>([]);
  const [selectedCategory,setSelectedCategory]=useState<string|null>(null);
  const [loading,setLoading]=useState(true);
  const [loadError,setLoadError]=useState("");

  useEffect(()=>{
    let active=true;
    async function loadStore(){
      if(!supabase){if(active){setLoadError("المتجر غير متصل بقاعدة البيانات حاليًا.");setLoading(false);}return;}
      const [c,p]=await Promise.all([
        supabase.from("categories").select("id,name").eq("is_active",true),
        supabase.from("wisal_storefront_products").select("id,name,description,price,stock,image_url,category_id,created_at").order("created_at",{ascending:false})
      ]);
      if(!active)return;
      if(c.error||p.error){setLoadError("تعذر تحميل بيانات المتجر.");}
      else{setCategories((c.data??[]).sort((a,b)=>categoryRank(a.name)-categoryRank(b.name)) as Category[]);setProducts((p.data??[]) as Product[]);}
      setLoading(false);
    }
    void loadStore();return()=>{active=false;};
  },[]);

  const visibleProducts=useMemo(()=>selectedCategory?products.filter(p=>p.category_id===selectedCategory):products,[products,selectedCategory]);
  function chooseCategory(id:string){setSelectedCategory(current=>current===id?null:id);document.getElementById("products")?.scrollIntoView({behavior:"smooth",block:"start"});}

  return <main className="wisal-home wisal-horizontal-shell" dir="rtl">
    <div className="wisal-intro-panel">
    <header className="wisal-header">
      <a href="/" className="wisal-logo"><img src="/brand/wisal-horizontal.svg" alt="وِصال WISAL"/></a>
      <nav aria-label="القائمة الرئيسية"><a href="#services">الخدمات</a><a href="#categories">التصنيفات</a><a href="#how">كيف يعمل وصال؟</a><a href="/supplier">بوابة الموردين</a></nav>
      <a className="supplier-cta" href="/supplier">انضم كمورد <span aria-hidden="true">♙</span></a>
    </header>

    <section className="reference-hero" aria-label="تعريف بوِصال">
      <img className="hero-art" src="/brand/home-hero.svg" alt="عربة تسوق ومنتجات وأفق مدينة الرياض"/>
      <div className="hero-copy">
        <p className="hero-eyebrow">سوق عربي متعدد الموردين</p>
        <h1>كل ما تبحث عنه، <span>في وِصال.</span></h1>
        <p className="hero-description">شبكة وِصال تربط العملاء بالتجار والموردين ومقدمي الخدمات، عبر واجهة عربية موحدة وتجربة واضحة وموثوقة.</p>
        <div className="hero-actions"><a href="#services" className="hero-primary">استكشف شبكة وِصال <b>←</b></a><a href="/supplier" className="hero-secondary">اعرض منتجاتك <b>▣</b></a></div>
      </div>
    </section>
    </div>

    <div className="development-notice"><span>◀</span> نسخة تأسيسية قيد التطوير — لا توجد عمليات شراء أو دفع حقيقية حاليًا.</div>

    <section id="services" className="home-section services-section">
      <div className="service-grid">{services.map(s=><a key={s.href} href={s.href} className={"service-card "+s.tone}>
        <div className="service-copy"><h2>{s.title}</h2><p>{s.description}</p><span>{s.cta} <b>←</b></span></div>
        <img src={s.art} alt="" aria-hidden="true"/>
      </a>)}</div>
    </section>

    <section id="categories" className="home-section categories-section">
      <div className="section-heading"><span></span><h2>تصفح بسهولة .. تصنيفات متنوعة</h2><span></span></div>
      {loading?<p className="empty-note">جارٍ تحميل التصنيفات...</p>:categories.length===0?<p className="empty-note">لا توجد تصنيفات متاحة حاليًا.</p>:<div className="category-grid">
        {categories.map((c,i)=><button key={c.id} type="button" onClick={()=>chooseCategory(c.id)} aria-pressed={selectedCategory===c.id} className={"category-tile category-"+(i%8)}><i aria-hidden="true">{["✦","▣","♧","✿","◉","▤","▦","⌂"][i%8]}</i><span>{c.name}</span></button>)}
      </div>}
    </section>

    <section id="how" className="how-strip">
      <h2>كيف يعمل وِصال؟</h2>
      <div className="how-step"><b className="step-number">1</b><span className="step-symbol">▣</span><div><h3>المورد ينضم</h3><p>يسجل المورد بياناته ويعرض منتجاته بعد اعتماد حسابه.</p></div></div>
      <span className="step-arrow">←</span>
      <div className="how-step"><span className="step-symbol">⌕</span><div><h3>العميل يتصفح</h3><p>يتصفح العميل المنتجات المنشورة من الموردين.</p></div></div>
      <span className="step-arrow">←</span>
      <div className="how-step"><span className="step-symbol">✓</span><div><h3>وصال ينظم العملية</h3><p>تدار الطلبات وتسعير المنتجات وفق تكاليفها وهامش وِصال المعتمد.</p></div></div>
    </section>

    <section id="products" className="home-section products-section">
      <div className="products-heading"><div><p>واجهة المتجر</p><h2>{selectedCategory?categories.find(c=>c.id===selectedCategory)?.name:"منتجات وِصال"}</h2></div>{selectedCategory&&<button type="button" onClick={()=>setSelectedCategory(null)}>عرض كل المنتجات</button>}</div>
      {loadError&&<p className="empty-note" role="alert">{loadError}</p>}
      {loading?<p className="empty-note">جارٍ تحميل المنتجات...</p>:visibleProducts.length===0?<p className="empty-note">{selectedCategory?"لا توجد منتجات منشورة في هذا التصنيف حتى الآن.":"لا توجد منتجات منشورة حاليًا. ستظهر المنتجات بعد اعتمادها ونشرها من إدارة وِصال."}</p>:<div className="product-grid">{visibleProducts.map(p=><article className="product-card" key={p.id}><div className="product-image">{p.image_url?<img src={p.image_url} alt={p.name}/>:<span>وِصال</span>}</div><div><h3>{p.name}</h3>{p.description&&<p>{p.description}</p>}<strong>{Number(p.price).toFixed(2)} ر.س</strong></div></article>)}</div>}
    </section>

    <footer className="wisal-footer"><a href="/" className="footer-brand"><img src="/brand/wisal-mark.svg" alt=""/> وِصال WISAL</a><nav><a href="/about">من نحن</a><a href="/partners">الشراكات</a><a href="/contact">تواصل معنا</a><a href="/privacy">الخصوصية</a><a href="/terms">الشروط والأحكام</a></nav><a href="mailto:wisalmarketplace@gmail.com">wisalmarketplace@gmail.com</a><small>© {new Date().getFullYear()} وِصال — جميع الحقوق محفوظة</small></footer>
  </main>;
}
