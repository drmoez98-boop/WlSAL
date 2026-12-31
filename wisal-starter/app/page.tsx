"use client";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "../lib/supabase";
import "./homepage-tuning.css";

type Category={id:string;name:string};
type Product={id:string;name:string;description:string|null;price:number;image_url:string|null;category_id:string|null};
type View="home"|"restaurants"|"grocery"|"market"|"categories"|"how"|"suppliers";
const services=[
 {title:"المطاعم والوجبات",description:"المطاعم والوجبات ضمن شبكة وِصال",art:"/brand/service-restaurants.svg",tone:"restaurant",view:"restaurants" as View},
 {title:"السوق الإلكتروني",description:"منتجات متنوعة من الموردين",art:"/brand/service-marketplace.svg",tone:"market",view:"market" as View},
 {title:"البقالة والاحتياجات اليومية",description:"احتياجاتك اليومية في مكان واحد",art:"/brand/service-grocery.svg",tone:"grocery",view:"grocery" as View}
];
const nav=[["الخدمات","home"],["التصنيفات","categories"],["آلية العمل","how"],["بوابة الموردين","suppliers"]] as const;
const rank=(name:string)=>{const n=name.toLowerCase();const groups=[["أزياء","ازياء","ملابس","fashion"],["إلكتر","الكتر","elect"],["أطفال","اطفال","children"],["جمال","عناية","beauty"],["رياض","sport"],["كتب","book"],["مكتب","office"],["منزل","مطبخ","home"]];const i=groups.findIndex(g=>g.some(x=>n.includes(x)));return i<0?99:i;};

export default function HomePage(){
 const [view,setView]=useState<View>("home");
 const [categories,setCategories]=useState<Category[]>([]);
 const [products,setProducts]=useState<Product[]>([]);
 const [category,setCategory]=useState<string|null>(null);
 const [page,setPage]=useState(0);
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState("");
 useEffect(()=>{let live=true;async function load(){if(!supabase){setError("المتجر غير متصل بقاعدة البيانات حاليًا.");setLoading(false);return;}
 const [c,p]=await Promise.all([supabase.from("categories").select("id,name").eq("is_active",true),supabase.from("wisal_storefront_products").select("id,name,description,price,image_url,category_id,created_at").order("created_at",{ascending:false})]);
 if(!live)return;if(c.error||p.error)setError("تعذر تحميل بيانات المتجر حاليًا.");else{setCategories(((c.data??[]) as Category[]).sort((a,b)=>rank(a.name)-rank(b.name)));setProducts((p.data??[]) as Product[]);}setLoading(false);}
 void load();return()=>{live=false;};},[]);
 const filtered=useMemo(()=>category?products.filter(p=>p.category_id===category):products,[products,category]);
 const pageSize=8,pageCount=Math.max(1,Math.ceil(filtered.length/pageSize)),shown=filtered.slice(page*pageSize,(page+1)*pageSize);
 const go=(next:View)=>{setView(next);if(next==="market")setPage(0);};
 const choose=(id:string)=>{setCategory(old=>old===id?null:id);setPage(0);go("market");};
 const service=services.find(s=>s.view===view);
 const servicePartnerType:Record<string,string>={restaurants:"restaurant",grocery:"grocery",market:"marketplace_supplier"};
 return <main className="wisal-app" dir="rtl">
  <header className="wisal-header">
   <button className="wisal-logo" onClick={()=>go("home")} aria-label="الرئيسية"><img src="/brand/wisal-horizontal.svg" alt="وِصال WISAL"/></button>
   <nav aria-label="التنقل داخل وِصال">{nav.map(([label,key])=><button key={key} type="button" onClick={()=>go(key)} aria-pressed={view===key}>{label}</button>)}</nav>
   <button className="supplier-cta" onClick={()=>go("suppliers")}>انضم كمورد</button>
  </header>
  <div className="view-stage" aria-live="polite">
   {view==="home"&&<section className="view-panel home-view">
    <div className="reference-hero"><img className="hero-art" src="/brand/home-hero.svg" alt="عربة تسوق ومنتجات وأفق مدينة الرياض"/><div className="hero-copy">
     <p className="hero-eyebrow">وِصال .. سوقك العربي الشامل</p><h1>كل ما تحتاجه، <span>في مكان واحد.</span></h1>
     <p className="hero-description">شبكة وِصال تربط العملاء بالتجار والموردين ومقدمي الخدمات، عبر واجهة عربية موحدة وتجربة واضحة وموثوقة.</p>
     <div className="hero-actions"><button className="hero-primary" onClick={()=>go("market")}>ابدأ التسوق الآن ←</button><button className="hero-secondary" onClick={()=>go("categories")}>اكتشف خدماتنا</button></div>
    </div></div>
    <div className="development-notice">تنويه: خدمات الشراء والدفع الإلكتروني غير مفعّلة حاليًا.</div>
    <div className="service-grid">{services.map(s=><button key={s.view} type="button" className={"service-card "+s.tone} onClick={()=>go(s.view)}>
     <div className="service-copy"><h2>{s.title}</h2><p>{s.description}</p><span>اكتشف الخدمة ←</span></div><img src={s.art} alt="" aria-hidden="true"/>
    </button>)}</div>
    <section className="home-categories" aria-label="تصنيفات المنتجات"><div className="home-section-title"><span/>تصفح بسهولة .. تصنيفات متنوعة<span/></div><div className="home-category-row">{categories.slice(0,8).map((cat,i)=><button key={cat.id} className={"home-category category-"+(i%8)} onClick={()=>choose(cat.id)}><i>{["⌂","▤","▣","⚽","✿","♧","▦","◆"][i]}</i><span>{cat.name}</span></button>)}</div></section>
    <section className="home-how" aria-label="كيف يعمل وِصال؟"><div className="home-how-title"><h2>كيف يعمل وِصال؟</h2><button type="button" onClick={()=>go("suppliers")} aria-label="الانتقال إلى بوابة انضمام المورد">١ المورد ينضم</button><button type="button" onClick={()=>go("market")} aria-label="الانتقال إلى تصفح السوق الإلكتروني">٢ العميل يتصفح</button><button type="button" onClick={()=>go("how")} aria-label="عرض تفاصيل تنظيم وِصال للعملية">٣ وِصال ينظم العملية</button></div><div className="home-how-copy"><p>يسجل المورد بياناته ويعرض منتجاته بعد اعتماد حسابه.</p><p>يتصفح العميل المنتجات المنشورة من الموردين.</p><p>تدار الخدمات وفق السياسات والإجراءات المعتمدة.</p></div></section>
   </section>}
   {service&&view!=="market"&&<section className={"view-panel service-view "+service.tone}>
    <img src={service.art} alt="" aria-hidden="true"/><div><p>إحدى خدمات شبكة وِصال</p><h1>{service.title}</h1><p>{service.description}. هذه المساحة قيد التجهيز، وستظهر الجهات المشاركة بعد استكمال اعتمادها.</p><strong>الخدمة قيد الإعداد — لا توجد طلبات أو مدفوعات مفعّلة.</strong><div className="hero-actions"><a className="hero-primary" href={"/supplier?type="+servicePartnerType[view]}>سجّل نشاطك في وِصال</a><button className="hero-secondary" onClick={()=>go("market")}>تصفح السوق الإلكتروني</button><button className="panel-back" onClick={()=>go("home")}>العودة إلى الرئيسية</button></div></div>
   </section>}
   {view==="categories"&&<section className="view-panel categories-view"><div className="section-heading"><span/><h1>تصفح بسهولة .. تصنيفات متنوعة</h1><span/></div>
    {loading?<p className="empty-note">جارٍ تحميل التصنيفات...</p>:categories.length===0?<p className="empty-note">لا توجد تصنيفات متاحة حاليًا.</p>:<div className="category-grid">{categories.map((c,i)=><button key={c.id} className={"category-tile category-"+(i%8)} onClick={()=>choose(c.id)}><i>{["✦","▣","♧","✿","◉","▤","▦","⌂"][i%8]}</i><span>{c.name}</span></button>)}</div>}
    <button className="panel-back" onClick={()=>go("home")}>العودة إلى الرئيسية</button>
   </section>}
   {view==="market"&&<section className="view-panel market-view"><div className="products-heading"><div><p>السوق الإلكتروني متعدد الموردين</p><h1>{category?categories.find(c=>c.id===category)?.name:"منتجات وِصال"}</h1></div><div className="market-actions"><button onClick={()=>go("categories")}>التصنيفات</button>{category&&<button onClick={()=>{setCategory(null);setPage(0);}}>كل المنتجات</button>}</div></div>
    {error&&<p className="empty-note" role="alert">{error}</p>}{loading?<p className="empty-note">جارٍ تحميل المنتجات...</p>:shown.length===0?<p className="empty-note">{category?"لا توجد منتجات منشورة في هذا التصنيف حتى الآن.":"لا توجد منتجات منشورة حاليًا. ستظهر المنتجات بعد اعتمادها ونشرها من إدارة وِصال."}</p>:<div className="product-grid">{shown.map(p=><article className="product-card" key={p.id}><div className="product-image">{p.image_url?<img src={p.image_url} alt={p.name}/>:<span>وِصال</span>}</div><div><h3>{p.name}</h3>{p.description&&<p>{p.description}</p>}<strong>{Number(p.price).toFixed(2)} ر.س</strong></div></article>)}</div>}
    {pageCount>1&&<div className="product-pagination"><button disabled={page===0} onClick={()=>setPage(x=>Math.max(0,x-1))}>السابق</button><span>صفحة {page+1} من {pageCount}</span><button disabled={page+1>=pageCount} onClick={()=>setPage(x=>Math.min(pageCount-1,x+1))}>التالي</button></div>}
   </section>}
   {view==="how"&&<section className="view-panel how-view"><h1>كيف يعمل وِصال؟</h1><div className="how-steps">
    <article><b>١</b><i>▣</i><h2>المورد ينضم</h2><p>يختار المورد نوع نشاطه، ويسجل بيانات المنشأة ووسائل التواصل، ثم يرسل الطلب للمراجعة. لا تُنشر المنتجات قبل اعتماد الحساب.</p><button type="button" onClick={()=>go("suppliers")}>انتقل إلى بوابة الموردين</button></article>
    <article><b>٢</b><i>⌕</i><h2>العميل يتصفح</h2><p>يتصفح العميل المنتجات المنشورة، ويستخدم التصنيفات للوصول إلى ما يبحث عنه. ظهور المنتجات مرتبط بتوفرها واعتمادها.</p><button type="button" onClick={()=>go("market")}>تصفح السوق الإلكتروني</button></article>
    <article><b>٣</b><i>✓</i><h2>وِصال ينظم العملية</h2><p>تراجع وِصال بيانات الشركاء والمنتجات، وتعرض المعلومات المسموح بها للعميل، وتنظم استقبال الطلبات ومتابعتها وفق جاهزية كل خدمة.</p><p className="how-availability-note">تنبيه تشغيلي: الشراء والدفع الإلكتروني غير مفعّلين حاليًا، ولا يُعد التصفح تأكيدًا لطلب أو عملية شراء.</p></article>
   </div><button className="panel-back" onClick={()=>go("home")}>العودة إلى الرئيسية</button></section>}
   {view==="suppliers"&&<section className="view-panel suppliers-view"><div className="supplier-panel"><p>بوابة الموردين</p><h1>ابدأ شراكتك مع وِصال</h1><p>أنشئ حسابًا لمتجرك، أرسل بياناتك للمراجعة، ثم تابع منتجاتك بعد اعتماد حسابك.</p><a href="/supplier?type=marketplace_supplier">التسجيل كمورد للسوق الإلكتروني</a><button onClick={()=>go("market")}>تصفح السوق الإلكتروني</button><button onClick={()=>go("home")}>العودة إلى الرئيسية</button></div></section>}
  </div>
  <footer className="wisal-footer"><button className="footer-brand" onClick={()=>go("home")}><img src="/brand/wisal-mark.svg" alt=""/> وِصال WISAL</button><span>© {new Date().getFullYear()} وِصال — جميع الحقوق محفوظة</span><a className="footer-qr" href="/brand/wisal-qr.svg" target="_blank" rel="noopener noreferrer" aria-label="فتح رمز وِصال الرسمي"><img src="/brand/wisal-qr.svg" alt="رمز وِصال الرسمي"/></a><a href="mailto:wisalmarketplace@gmail.com">wisalmarketplace@gmail.com</a></footer>
 </main>;
}
