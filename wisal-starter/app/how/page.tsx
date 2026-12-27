"use client";

import Link from "next/link";

const steps = [
  { number: "١", title: "المورد ينضم", body: "يسجل المورد بيانات متجره ويرسل طلب الانضمام. تراجع إدارة وِصال الحساب أولاً، ولا يُتاح نشر المنتجات إلا بعد اعتماد المورد.", action: "التسجيل في بوابة الموردين", href: "/supplier" },
  { number: "٢", title: "العميل يتصفح", body: "يتصفح العميل الأقسام والمنتجات المنشورة والمتاحة للعرض في السوق. وتُعرض تجربة المتجر باسم وِصال.", action: "استكشاف المنتجات", href: "/#products" },
  { number: "٣", title: "وِصال تنظم العملية", body: "تُدار العلاقة التشغيلية والطلبات والعمولات وفق صلاحيات وضوابط واضحة. وتُفعّل مراحل الشراء والدفع بعد استكمال التجهيزات والاختبارات اللازمة.", action: "العودة إلى السوق", href: "/" },
];

export default function HowPage() {
  return (
    <main dir="rtl" className="min-h-screen bg-[#f5f7f4] text-[#183b36]">
      <header className="border-b border-[#e7e3da] bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4">
          <Link href="/" className="text-2xl font-black">وِصال<span className="text-[#b99752]">.</span></Link>
          <Link href="/" className="rounded-xl border border-[#dce4de] px-4 py-2 text-sm font-bold">العودة إلى السوق</Link>
        </div>
      </header>
      <section className="mx-auto max-w-6xl px-4 py-12 md:py-16">
        <p className="text-sm font-bold text-[#477d68]">دليل المنصة</p>
        <h1 className="mt-2 text-3xl font-black md:text-5xl">كيف يعمل وِصال؟</h1>
        <p className="mt-4 max-w-3xl text-base leading-8 text-[#64736c]">تجمع وِصال العملاء بالموردين في تجربة واحدة، وتنظم خطوات الانضمام وعرض المنتجات وإدارة العمليات وفق ضوابط واضحة.</p>
        <div className="mt-9 grid gap-5 md:grid-cols-3">
          {steps.map((step) => (
            <article key={step.number} className="rounded-3xl border border-[#e1e8e2] bg-white p-6 shadow-sm">
              <span className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-[#e7f1ed] text-lg font-black text-[#477d68]">{step.number}</span>
              <h2 className="mt-4 text-xl font-black">{step.title}</h2>
              <p className="mt-3 min-h-28 text-sm leading-8 text-[#64736c]">{step.body}</p>
              <Link href={step.href} className="mt-5 inline-flex rounded-xl bg-[#245b4a] px-4 py-3 text-sm font-bold text-white transition hover:bg-[#183b36] focus:outline-none focus:ring-2 focus:ring-[#477d68] focus:ring-offset-2">{step.action} ←</Link>
            </article>
          ))}
        </div>
        <p className="mt-8 rounded-2xl border border-[#eadfbe] bg-[#fbf7eb] p-5 text-sm leading-7 text-[#795f2b]">تنويه: النسخة الحالية تأسيسية؛ لا توجد عمليات شراء أو دفع حقيقية مفعّلة حتى الآن. الروابط أعلاه للتعريف والتصفح والتسجيل فقط.</p>
      </section>
      <footer className="border-t border-[#e7e3da] bg-white"><div className="mx-auto max-w-6xl px-4 py-6 text-sm text-[#7b8982]">وِصال WISAL — كيف يعمل وِصال؟</div></footer>
    </main>
  );
}
