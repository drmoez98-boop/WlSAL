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

export default function VerticalLanding({ eyebrow, title, description, icon, benefits, steps, accent }: VerticalLandingProps) {
  return (
    <main className="min-h-screen bg-[#faf9f6] text-[#20342d]" dir="rtl">
      <header className="border-b border-[#e7e3da] bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-5">
          <Link href="/" className="text-2xl font-black">وِصال<span className="text-[#b58b45]">.</span></Link>
          <nav className="flex items-center gap-2"><Link href="/#services" className="rounded-xl px-3 py-2 text-sm font-bold text-[#28634f]">خدمات الشبكة</Link><Link href="/" className="rounded-xl border border-[#d7dfd9] px-4 py-2 text-sm font-bold">الرئيسية</Link></nav>
        </div>
      </header>
      <section className="mx-auto max-w-6xl px-4 py-14 md:py-20">
        <div className="grid gap-10 md:grid-cols-[1.15fr_.85fr] md:items-center">
          <div>
            <span className="inline-flex rounded-full bg-[#e7f1ed] px-4 py-2 text-sm font-bold text-[#28634f]">{eyebrow}</span>
            <h1 className="mt-5 text-4xl font-black leading-tight md:text-6xl">{title}</h1>
            <p className="mt-5 max-w-2xl text-lg leading-9 text-[#66756e]">{description}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/#services" className="rounded-2xl bg-[#28634f] px-6 py-3 font-bold text-white shadow-sm transition hover:bg-[#1e4d3d] focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#28634f]">استكشف خدمات الشبكة</Link>
              <Link href="/marketplace" className="rounded-2xl border border-[#cbd8d1] bg-white px-6 py-3 font-bold text-[#20342d] transition hover:border-[#28634f] hover:bg-[#edf4f0] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#28634f]">تصفح منتجات وِصال</Link>
              <Link href="/supplier" className="rounded-2xl border border-[#cbd8d1] bg-white px-6 py-3 font-bold transition hover:border-[#28634f] hover:bg-[#edf4f0] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#28634f]">انضم كتاجر أو مقدم خدمة</Link>
              <Link href="/how" className="rounded-2xl px-5 py-3 font-bold text-[#28634f] transition hover:bg-[#e7f1ed] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#28634f]">رؤية وِصال وطريقة عمل الشبكة</Link>
            </div>
          </div>
          <div className={`rounded-[2rem] p-8 md:p-10 ${accent}`}>
            <div className="rounded-3xl bg-white p-7 shadow-sm">
              <div className="text-6xl">{icon}</div>
              <p className="mt-5 text-sm font-bold text-[#28634f]">ضمن شبكة وِصال</p>
              <p className="mt-2 text-2xl font-black">واجهة موحدة، وشركاء تنفيذ.</p>
              <p className="mt-3 text-sm leading-7 text-[#71817a]">يتعامل العميل مع وِصال كواجهة واحدة، وتُنفّذ الخدمات عبر التجار ومقدمي الخدمة وشركاء التوصيل.</p>
            </div>
          </div>
        </div>
      </section>
      <section className="mx-auto max-w-6xl px-4 pb-14">
        <h2 className="text-2xl font-black">دور هذه الخدمة في الشبكة</h2>
        <div className="mt-5 grid gap-4 sm:grid-cols-2 md:grid-cols-3">
          {benefits.map((item, index) => <article key={item} className="rounded-2xl border border-[#e7e3da] bg-white p-5"><span className="text-sm font-black text-[#b58b45]">0{index + 1}</span><p className="mt-3 font-bold leading-7">{item}</p></article>)}
        </div>
      </section>
      <section className="mx-auto max-w-6xl px-4 pb-16">
        <div className="rounded-3xl bg-[#203b32] p-7 text-white md:p-10">
          <h2 className="text-2xl font-black">كيف يستهدف النموذج العمل؟</h2>
          <div className="mt-6 grid gap-6 md:grid-cols-3">
            {steps.map((step, index) => <div key={step}><span className="text-sm font-bold text-[#d8bd83]">الخطوة {index + 1}</span><p className="mt-2 leading-7 text-[#e1e9e4]">{step}</p></div>)}
          </div>
          <p className="mt-8 rounded-2xl bg-white/10 p-4 text-sm leading-7 text-[#e1e9e4]">حالة هذه الصفحة: تعريفية. لا تتوفر منها حاليًا عملية طلب أو تأكيد سعر أو دفع أو تتبع توصيل مباشر.</p>
        </div>
      </section>
      <footer className="border-t border-[#e7e3da] bg-white px-4 py-7 text-center text-sm text-[#7b8982]">© {new Date().getFullYear()} وِصال WISAL</footer>
    </main>
  );
}
