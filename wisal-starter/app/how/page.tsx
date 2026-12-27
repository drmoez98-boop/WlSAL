"use client";

import Link from "next/link";

export default function HowPage() {
  return (
    <main dir="rtl" className="min-h-screen bg-[#faf9f6] text-[#183b36]">
      <header className="border-b border-[#e7e3da] bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
          <Link href="/" className="text-2xl font-black">وِصال<span className="text-[#b58a3b]">.</span></Link>
          <Link href="/" className="rounded-xl border border-[#cbd8d1] px-4 py-2 text-sm font-bold">العودة إلى الرئيسية</Link>
        </div>
      </header>
      <section className="mx-auto max-w-6xl px-4 py-12">
        <div className="rounded-3xl bg-[#edf3ef] p-7 md:p-10">
          <p className="text-sm font-bold text-[#39745f]">رؤية الشبكة ونموذج العمل</p>
          <h1 className="mt-2 text-3xl font-black">رؤية وِصال وطريقة عمل الشبكة</h1>
          <p className="mt-4 max-w-3xl leading-8 text-[#64736c]">وِصال شبكة عربية متعددة الأنشطة تربط العملاء بالتجار ومقدمي الخدمات وشركات التوصيل. يتعامل العميل مع وِصال كواجهة موحدة، بينما ينفذ الشركاء عمليات البيع والتجهيز والتوصيل وفق اتفاقاتهم مع الشبكة.</p>

          <div className="mt-8 grid gap-6 md:grid-cols-2">
            <article className="rounded-2xl bg-white p-6">
              <span className="inline-flex rounded-full bg-[#e4f3e9] px-3 py-1 text-xs font-bold text-[#28745d]">المسار الأساسي</span>
              <h2 className="mt-3 text-xl font-black">السوق الإلكتروني متعدد الموردين</h2>
              <p className="mt-3 leading-8 text-[#64736c]">يعرض الموردون منتجاتهم بعد التسجيل والمراجعة والاعتماد. تنظم وِصال عرض المنتجات والعلاقة التجارية، ولا تشتري المخزون أو تخزنه.</p>
            </article>
            <article className="rounded-2xl bg-white p-6">
              <span className="inline-flex rounded-full bg-[#fff3d9] px-3 py-1 text-xs font-bold text-[#8a641c]">مسارات التوسع</span>
              <h2 className="mt-3 text-xl font-black">المطاعم والبقالة والمقاهي</h2>
              <p className="mt-3 leading-8 text-[#64736c]">تربط الشبكة العملاء بالتجار، وتنسق تنفيذ الطلبات مع شركات توصيل مرخصة. صفحات هذه الأنشطة الحالية تعريفية، وليست نظام طلبات أو توصيل مباشرًا مكتملًا.</p>
            </article>
          </div>

          <section className="mt-8 rounded-2xl bg-white p-6">
            <h2 className="text-xl font-black">حالة التنفيذ الآن — بوضوح</h2>
            <div className="mt-5 grid gap-4 md:grid-cols-3">
              <div className="rounded-xl bg-[#edf4f0] p-4">
                <h3 className="font-black text-[#28745d]">متاح تقنيًا</h3>
                <p className="mt-2 text-sm leading-7 text-[#64736c]">واجهة السوق، عرض التصنيفات والمنتجات المنشورة، وبوابة تسجيل الموردين ولوحات الدخول قيد استكمال التحقق.</p>
              </div>
              <div className="rounded-xl bg-[#fff7e8] p-4">
                <h3 className="font-black text-[#8a641c]">قيد التجهيز</h3>
                <p className="mt-2 text-sm leading-7 text-[#64736c]">اعتماد الموردين ومراجعة المنتجات، واستكمال مسارات استقبال طلبات المطاعم والبقالة وتشغيلها إداريًا.</p>
              </div>
              <div className="rounded-xl bg-[#f3f3f1] p-4">
                <h3 className="font-black text-[#59645e]">غير مفعّل بعد</h3>
                <p className="mt-2 text-sm leading-7 text-[#64736c]">الشراء والدفع الحقيقيان، تسوية مستحقات الشركاء، والتوصيل التشغيلي المتكامل.</p>
              </div>
            </div>
          </section>

          <p className="mt-8 text-sm leading-7 text-[#71817a]">هذه الصفحة تشرح نموذج وِصال المستهدف وتفصل بين الرؤية وما تم بناؤه وما لم يُفعّل بعد. لا تعني الواجهات التعريفية أن استقبال الطلبات أو الدفع أو التوصيل أصبح متاحًا.</p>
          <Link href="/" className="mt-7 inline-flex rounded-xl bg-[#245b4c] px-6 py-3 font-bold text-white">العودة إلى سوق وِصال</Link>
        </div>
      </section>
    </main>
  );
}
