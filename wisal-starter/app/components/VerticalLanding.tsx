"use client";

import Link from "next/link";

type VerticalLandingProps = {
  eyebrow: string;
  title: string;
  description: string;
  icon: string;
  benefits: string[];
  steps: string[];
  accent: string;
};

// Keep the same RTL service sequence used by the approved WISAL homepage.
const networkServices = [
  { href: "/restaurants", icon: "🍽️", title: "المطاعم والوجبات", description: "اكتشف وجهة المطاعم ضمن شبكة وِصال." },
  { href: "/marketplace", icon: "🛍️", title: "السوق الإلكتروني", description: "منتجات متنوعة من شبكة الموردين." },
  { href: "/grocery", icon: "🛒", title: "البقالة والاحتياجات اليومية", description: "الاحتياجات اليومية ومستلزمات المنزل." },
  { href: "/cafes", icon: "☕", title: "المقاهي", description: "القهوة والمشروبات من المقاهي الشريكة." },
];

export default function VerticalLanding({ eyebrow, title, description, icon, benefits, steps, accent }: VerticalLandingProps) {
  return (
    <main className="min-h-screen bg-[#faf9f6] text-[#20342d]" dir="rtl">
      <header className="border-b border-[#e7e3da] bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4">
          <Link href="/" className="text-2xl font-black" aria-label="العودة إلى الصفحة الرئيسية لوِصال">وِصال<span className="text-[#b58b45]">.</span></Link>
          <nav aria-label="التنقل الرئيسي" className="flex flex-wrap items-center gap-2 text-sm font-bold">
            <Link href="/restaurants" className="rounded-xl px-3 py-2 text-[#52645f] transition hover:bg-[#edf4f0] hover:text-[#28634f]">المطاعم</Link>
            <Link href="/marketplace" className="rounded-xl px-3 py-2 text-[#52645f] transition hover:bg-[#edf4f0] hover:text-[#28634f]">السوق</Link>
            <Link href="/grocery" className="rounded-xl px-3 py-2 text-[#52645f] transition hover:bg-[#edf4f0] hover:text-[#28634f]">البقالة</Link>
            <Link href="/cafes" className="rounded-xl px-3 py-2 text-[#52645f] transition hover:bg-[#edf4f0] hover:text-[#28634f]">المقاهي</Link>
          </nav>
        </div>
      </header>

      <section className="mx-auto max-w-6xl px-4 py-12 md:py-18">
        <div className="grid gap-10 md:grid-cols-[1.15fr_.85fr] md:items-center">
          <div>
            <span className="inline-flex rounded-full bg-[#e7f1ed] px-4 py-2 text-sm font-bold text-[#28634f]">{eyebrow}</span>
            <h1 className="mt-5 text-4xl font-black leading-tight md:text-6xl">{title}</h1>
            <p className="mt-5 max-w-2xl text-lg leading-9 text-[#66756e]">{description}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/supplier" className="rounded-2xl bg-[#28634f] px-6 py-3 font-bold text-white shadow-sm transition hover:bg-[#1e4d3d] focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#28634f]">انضم كشريك إلى وِصال</Link>
              <Link href="/marketplace" className="rounded-2xl border border-[#cbd8d1] bg-white px-6 py-3 font-bold text-[#20342d] transition hover:border-[#28634f] hover:bg-[#edf4f0] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#28634f]">تصفح السوق الإلكتروني</Link>
              <Link href="/how" className="rounded-2xl px-5 py-3 font-bold text-[#28634f] transition hover:bg-[#e7f1ed] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#28634f]">كيف تعمل شبكة وِصال؟</Link>
            </div>
          </div>
          <div className={`rounded-[2rem] p-6 md:p-9 ${accent}`}>
            <div className="rounded-3xl bg-white p-7 shadow-sm">
              <div className="text-6xl" aria-hidden="true">{icon}</div>
              <p className="mt-5 text-sm font-bold text-[#28634f]">ضمن شبكة وِصال</p>
              <p className="mt-2 text-2xl font-black">واجهة واحدة، وشركاء تنفيذ.</p>
              <p className="mt-3 text-sm leading-7 text-[#71817a]">يتعامل العميل مع وِصال كواجهة موحدة، وتنفذ الخدمات عبر التجار ومقدمي الخدمة وشركاء التوصيل.</p>
              <div className="mt-6 rounded-2xl border border-[#eadfc8] bg-[#fbf7ed] p-4">
                <p className="font-bold text-[#765d2e]">الخدمة في مرحلة التجهيز</p>
                <p className="mt-1 text-sm leading-6 text-[#806f4e]">نعرض هذه الوجهة للتعريف واستقبال الشركاء. لم تُفعّل بعد قوائم المتاجر أو الطلبات أو الدفع أو التوصيل المباشر.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-14">
        <div className="mb-6">
          <p className="text-sm font-bold text-[#28634f]">قيمة الخدمة</p>
          <h2 className="mt-1 text-2xl font-black">دور هذه الخدمة في الشبكة</h2>
        </div>
        <div className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-3 md:grid md:grid-cols-3 md:overflow-visible">
          {benefits.map((item, index) => <article key={item} className="min-w-[ min(82vw,280px)] snap-start rounded-2xl border border-[#e7e3da] bg-white p-5 md:min-w-0"><span className="text-sm font-black text-[#b58b45]">0{index + 1}</span><p className="mt-3 font-bold leading-7">{item}</p></article>)}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-14">
        <div className="rounded-3xl bg-[#203b32] p-7 text-white md:p-10">
          <h2 className="text-2xl font-black">كيف تعمل التجربة المستهدفة؟</h2>
          <div className="mt-6 flex snap-x snap-mandatory gap-4 overflow-x-auto pb-3 md:grid md:grid-cols-3 md:overflow-visible">
            {steps.map((step, index) => <div key={step} className="min-w-[min(82vw,280px)] snap-start rounded-2xl border border-white/15 bg-white/5 p-5 md:min-w-0"><span className="text-sm font-bold text-[#d8bd83]">الخطوة {index + 1}</span><p className="mt-2 leading-7 text-[#e1e9e4]">{step}</p></div>)}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-16">
        <div className="mb-6">
          <p className="text-sm font-bold text-[#28634f]">شبكة وِصال</p>
          <h2 className="mt-1 text-2xl font-black">اكتشف بقية خدماتنا</h2>
          <p className="mt-2 text-sm leading-7 text-[#71817a]">كل وجهة لها مسار مستقل، وتعمل جميعها تحت تجربة وِصال الموحدة.</p>
        </div>
        <div className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-3 md:grid md:grid-cols-4 md:overflow-visible">
          {networkServices.map((service) => (
            <Link key={service.href} href={service.href} className="group min-w-[min(76vw,250px)] snap-start rounded-2xl border border-[#e7e3da] bg-white p-5 transition hover:-translate-y-1 hover:border-[#28634f] hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-[#28634f] md:min-w-0">
              <span className="text-3xl" aria-hidden="true">{service.icon}</span>
              <h3 className="mt-3 font-black">{service.title}</h3>
              <p className="mt-2 text-sm leading-6 text-[#71817a]">{service.description}</p>
              <span className="mt-4 block text-sm font-bold text-[#28634f]">انتقل إلى الخدمة ←</span>
            </Link>
          ))}
        </div>
      </section>

      <footer className="border-t border-[#e7e3da] bg-white px-4 py-7 text-center text-sm text-[#7b8982]">© {new Date().getFullYear()} وِصال WISAL</footer>
    </main>
  );
}
