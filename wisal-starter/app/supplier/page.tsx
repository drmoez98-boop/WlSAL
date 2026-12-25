"use client";

import Link from "next/link";
import SupplierRegistration from "../../components/SupplierRegistration";

export default function SupplierPage() {
  return (
    <main dir="rtl" className="min-h-screen bg-[#f5f7f4] text-[#183b36]">
      <header className="border-b border-[#e7e3da] bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4">
          <Link href="/" className="text-2xl font-black tracking-wide">WISAL<span className="text-[#b99752]">.</span></Link>
          <Link href="/" className="rounded-xl border border-[#dce4de] px-4 py-2 text-sm font-bold">العودة إلى السوق</Link>
        </div>
      </header>
      <section className="mx-auto max-w-6xl px-4 py-10 md:py-16">
        <div className="overflow-hidden rounded-3xl bg-[#183b36] p-5 text-white md:p-10">
          <p className="text-xs font-black tracking-[.2em] text-[#d8bd83]">WISAL GLOBAL SUPPLIER NETWORK</p>
          <h1 className="mt-3 text-3xl font-black leading-tight md:text-4xl">شراكات توريد تتجاوز الحدود</h1>
          <p className="mt-4 max-w-3xl text-sm leading-8 text-[#d1dfd9] md:text-base">
            تدعو وِصال الموردين والمصنعين والعلامات التجارية للانضمام إلى شبكة تجارية تستهدف الأسواق العربية والعالمية. نبحث عن شركاء يشاركوننا الالتزام بجودة المنتجات، ووضوح المعلومات، والوفاء بمواعيد التجهيز والشحن.
          </p>
          <div className="mt-7 grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4"><span className="text-xl">🌍</span><h2 className="mt-3 font-black">أسواق متعددة</h2><p className="mt-1 text-xs leading-6 text-[#c5d7ce]">فرص تعاون عبر الأسواق العربية والدولية.</p></div>
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4"><span className="text-xl">🤝</span><h2 className="mt-3 font-black">شراكة منظمة</h2><p className="mt-1 text-xs leading-6 text-[#c5d7ce]">شروط واضحة للتوريد والجودة وخدمة ما بعد البيع.</p></div>
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4"><span className="text-xl">📦</span><h2 className="mt-3 font-black">تنفيذ موثّق</h2><p className="mt-1 text-xs leading-6 text-[#c5d7ce]">متابعة التجهيز والشحن وإثبات التسليم وفق الاتفاق.</p></div>
          </div>
          <div className="mt-8 rounded-2xl bg-white p-5 text-[#183b36] md:p-7">
            <h2 className="text-xl font-black">كيف تعمل الشراكة؟</h2>
            <p className="mt-3 text-sm leading-7 text-[#64736c]">
              يتفق المورد مع وِصال على سعر التوريد وشروط توفير المنتج. وتتولى وِصال بصورة مستقلة إدارة عرض المنتج وتحديد سعر البيع النهائي للعميل، بينما يتولى المورد الشريك توفير المنتجات وتجهيز الطلبات وشحنها وفق اتفاق التوريد. وتُحدد مواعيد التسليم، وتكاليف الشحن، وشروط التسوية، والإرجاع كتابةً قبل بدء التعامل التجاري.
            </p>
            <p className="mt-3 text-xs leading-6 text-[#7b8982]">
              تُقبل طلبات العملاء المدفوعة مسبقًا فقط عند تفعيل الشراء الإلكتروني. ولا يُصرف مستحق المورد مقدمًا؛ بل تتم التسوية وفق شروط موثقة مرتبطة بإثبات الشحن والتسليم ومعالجة أي اعتراضات.
            </p>
          </div>
          <SupplierRegistration />
        </div>
      </section>
      <footer className="border-t border-[#e7e3da] bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-2 px-4 py-6 text-sm text-[#7b8982]"><span className="font-black text-[#183b36]">WISAL</span><span>International Supplier Partnerships</span><a href="mailto:wisalmarketplace@gmail.com">wisalmarketplace@gmail.com</a></div>
      </footer>
    </main>
  );
}
