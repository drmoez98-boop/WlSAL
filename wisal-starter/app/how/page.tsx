"use client";

export default function HowPage() {
  return (
    <main dir="rtl" className="min-h-screen bg-[#faf9f6] text-[#183b36]">
      <header className="border-b border-[#e7e3da] bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
          <a href="/" className="text-2xl font-black tracking-wide">WISAL<span className="text-[#b58a3b]">.</span></a>
          <a href="/" className="rounded-xl border border-[#cbd8d1] px-4 py-2 text-sm font-bold">العودة إلى الرئيسية</a>
        </div>
      </header>
      <section className="mx-auto max-w-6xl px-4 py-12">
        <p className="text-xs font-black tracking-[.2em] text-[#b18a43]">A CLEARER WAY TO TRADE</p>
        <h1 className="mt-2 text-3xl font-black md:text-4xl">كيف يعمل وِصال؟</h1>
        <p className="mt-4 max-w-3xl text-sm leading-8 text-[#64736c]">
          تجمع وِصال المنتجات من شبكة موردين وشركاء تجاريين، وتدير تجربة البيع وخدمة العميل من خلال منصة واحدة، مع تحديد مسؤوليات كل طرف وشروط التنفيذ بوضوح.
        </p>
        <div className="mt-9 grid gap-5 md:grid-cols-2">
          <article className="rounded-2xl border border-[#e5ebe5] bg-white p-6">
            <span className="text-xs font-black tracking-widest text-[#b48a3c]">01 · CUSTOMER</span>
            <h2 className="mt-3 text-xl font-black">رحلة العميل</h2>
            <ol className="mt-4 space-y-4 text-sm leading-7 text-[#64736c]">
              <li><b className="text-[#183b36]">١. اكتشف المنتجات:</b> تصفح الفئات والمنتجات وتحقق من التفاصيل والسعر وسياسات الشحن والإرجاع.</li>
              <li><b className="text-[#183b36]">٢. ادفع مقدمًا:</b> عند تفعيل الشراء، تقبل وِصال الطلبات المدفوعة مسبقًا فقط، ولا توفر الدفع عند الاستلام.</li>
              <li><b className="text-[#183b36]">٣. تابع طلبك:</b> تتولى وِصال إدارة الطلب، ويقوم المورد الشريك بتجهيز المنتج وشحنه وفق الاتفاق.</li>
              <li><b className="text-[#183b36]">٤. الاستلام وخدمة ما بعد البيع:</b> تتم متابعة التسليم وأي طلب إرجاع أو اعتراض وفق السياسة المعلنة.</li>
            </ol>
          </article>
          <article className="rounded-2xl border border-[#e5ebe5] bg-white p-6">
            <span className="text-xs font-black tracking-widest text-[#b48a3c]">02 · SUPPLIER</span>
            <h2 className="mt-3 text-xl font-black">رحلة المورد</h2>
            <ol className="mt-4 space-y-4 text-sm leading-7 text-[#64736c]">
              <li><b className="text-[#183b36]">١. قدّم طلب الشراكة:</b> سجّل بيانات نشاطك والمنتجات التي توفرها.</li>
              <li><b className="text-[#183b36]">٢. المراجعة والاتفاق:</b> تراجع وِصال بيانات المورد، ثم يتفق الطرفان كتابةً على الأسعار والتجهيز والشحن والتسوية والإرجاع.</li>
              <li><b className="text-[#183b36]">٣. اعرض المنتجات:</b> بعد الاعتماد، تُضاف المنتجات المطابقة للمواصفات والمعلومات المتفق عليها.</li>
              <li><b className="text-[#183b36]">٤. نفّذ الطلبات:</b> يجهز المورد الطلبات المدفوعة ويقدم بيانات التتبع وإثبات الشحن والتسليم.</li>
              <li><b className="text-[#183b36]">٥. التسوية:</b> تُسوى مستحقات المورد وفق الاتفاق الموثق وبعد تحقق شروط الشحن والتسليم ومعالجة الاعتراضات.</li>
            </ol>
          </article>
        </div>
        <div className="mt-7 rounded-2xl bg-[#173f37] p-7 text-white">
          <h2 className="text-xl font-black">التزام وِصال</h2>
          <p className="mt-3 text-sm leading-8 text-[#d1dfd9]">وضوح معلومات المنتجات، قبول الطلبات المدفوعة مسبقًا فقط، متابعة تنفيذ الطلب، وتطبيق سياسات معلنة للخصوصية والشحن والإرجاع والاسترداد. وتُفعّل المدفوعات الإلكترونية والتسويات من خلال ترتيبات دفع نظامية مناسبة قبل بدء البيع الفعلي.</p>
          <a href="/supplier" className="mt-6 inline-flex rounded-xl bg-[#d8b66f] px-6 py-3 font-bold text-[#173f37]">انضم إلى شبكة الموردين</a>
        </div>
      </section>
    </main>
  );
}
