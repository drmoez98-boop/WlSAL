"use client";

export default function HowPage() {
  return (
    <main dir="rtl" className="min-h-screen bg-[#faf9f6] text-[#183b36]">
      <header className="border-b border-[#e7e3da] bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
          <a href="/" className="text-2xl font-black">وِصال<span className="text-[#b58a3b]">.</span></a>
          <a href="/" className="rounded-xl border border-[#cbd8d1] px-4 py-2 text-sm font-bold">العودة إلى الرئيسية</a>
        </div>
      </header>
      <section className="mx-auto max-w-6xl px-4 py-12">
        <div className="rounded-3xl bg-[#edf3ef] p-7 md:p-10">
          <p className="text-sm font-bold text-[#39745f]">تعرف على وِصال</p>
          <h1 className="mt-2 text-3xl font-black">كيف يعمل وِصال؟</h1>
          <div className="mt-8 grid gap-6 md:grid-cols-3">
            <article className="rounded-2xl bg-white p-6"><h2 className="text-xl font-black">١. المورد ينضم</h2><p className="mt-3 leading-8 text-[#64736c]">يسجل المورد بياناته، وبعد مراجعة واعتماد حسابه يستطيع عرض منتجاته في سوق وِصال.</p></article>
            <article className="rounded-2xl bg-white p-6"><h2 className="text-xl font-black">٢. العميل يتصفح</h2><p className="mt-3 leading-8 text-[#64736c]">يتصفح العميل التصنيفات والمنتجات المنشورة من الموردين، ويستكشف ما يناسبه بسهولة.</p></article>
            <article className="rounded-2xl bg-white p-6"><h2 className="text-xl font-black">٣. وِصال ينظم العملية</h2><p className="mt-3 leading-8 text-[#64736c]">تدير المنصة عرض المنتجات والموردين والعمولات، وتُفعّل عمليات الطلب والدفع عند اكتمال جاهزية الإطلاق.</p></article>
          </div>
          <p className="mt-8 text-sm leading-7 text-[#71817a]">وِصال سوق متعدد الموردين؛ يبيع المورد منتجاته مباشرة، وتعمل المنصة على تنظيم العلاقة بين الموردين والعملاء.</p>
          <a href="/" className="mt-7 inline-flex rounded-xl bg-[#245b4c] px-6 py-3 font-bold text-white">استكشف سوق وِصال</a>
        </div>
      </section>
    </main>
  );
}
