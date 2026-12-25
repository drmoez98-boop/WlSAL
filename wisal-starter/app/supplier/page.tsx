"use client";

import Link from "next/link";
import { useState } from "react";
import SupplierRegistration from "../../components/SupplierRegistration";

export default function SupplierPage() {
  const [language, setLanguage] = useState<"ar" | "zh">("ar");
  const zh = language === "zh";
  return (
    <main lang={zh ? "zh-CN" : "ar"} dir={zh ? "ltr" : "rtl"} className="min-h-screen bg-[#f5f7f4] text-[#183b36]">
      <header className="border-b border-[#e7e3da] bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-4">
          <Link href="/" className="text-2xl font-black tracking-wide">WISAL<span className="text-[#b99752]">.</span></Link>
          <div className="flex items-center gap-2">
            <div className="flex rounded-xl border border-[#dce4de] p-1 text-sm font-bold" aria-label="Language">
              <button type="button" onClick={() => setLanguage("ar")} aria-pressed={!zh} className={`rounded-lg px-3 py-2 ${!zh ? "bg-[#183b36] text-white" : "text-[#71817a]"}`}>العربية</button>
              <button type="button" onClick={() => setLanguage("zh")} aria-pressed={zh} className={`rounded-lg px-3 py-2 ${zh ? "bg-[#183b36] text-white" : "text-[#71817a]"}`}>中文</button>
            </div>
            <Link href="/" className="rounded-xl border border-[#dce4de] px-4 py-2 text-sm font-bold">{zh ? "返回商城" : "العودة إلى السوق"}</Link>
          </div>
        </div>
      </header>
      <section className="mx-auto max-w-6xl px-4 py-10 md:py-16">
        <div className="overflow-hidden rounded-3xl bg-[#183b36] p-5 text-white md:p-10">
          <p className="text-xs font-black tracking-[.2em] text-[#d8bd83]">WISAL GLOBAL SUPPLIER NETWORK</p>
          <h1 className="mt-3 text-3xl font-black leading-tight md:text-4xl">{zh ? "携手 WISAL，连接阿拉伯市场" : "شراكات توريد تتجاوز الحدود"}</h1>
          <p className="mt-4 max-w-3xl text-sm leading-8 text-[#d1dfd9] md:text-base">
            {zh ? "WISAL 邀请制造商、供应商及品牌合作伙伴加入我们的供应网络，共同拓展沙特阿拉伯及阿拉伯地区市场。我们重视产品质量、信息透明、稳定供货以及按约定及时发货。" : "تدعو وِصال الموردين والمصنعين والعلامات التجارية للانضمام إلى شبكة تجارية تستهدف الأسواق العربية والعالمية. نبحث عن شركاء يشاركوننا الالتزام بجودة المنتجات، ووضوح المعلومات، والوفاء بمواعيد التجهيز والشحن."}
          </p>
          <div className="mt-7 grid gap-3 sm:grid-cols-3">
            {[
              [ "🌍", zh ? "拓展市场" : "أسواق متعددة", zh ? "连接沙特及阿拉伯地区的商业机会。" : "فرص تعاون عبر الأسواق العربية والدولية." ],
              [ "🤝", zh ? "透明合作" : "شراكة منظمة", zh ? "明确约定供货、质量及售后责任。" : "شروط واضحة للتوريد والجودة وخدمة ما بعد البيع." ],
              [ "📦", zh ? "订单履约" : "تنفيذ موثّق", zh ? "根据双方协议跟进备货、发货与交付。" : "متابعة التجهيز والشحن وإثبات التسليم وفق الاتفاق." ],
            ].map(([icon,title,body]) => <div key={title} className="rounded-2xl border border-white/10 bg-white/5 p-4"><span className="text-xl">{icon}</span><h2 className="mt-3 font-black">{title}</h2><p className="mt-1 text-xs leading-6 text-[#c5d7ce]">{body}</p></div>)}
          </div>
          <div className="mt-8 rounded-2xl bg-white p-5 text-[#183b36] md:p-7">
            <h2 className="text-xl font-black">{zh ? "合作方式" : "كيف تعمل الشراكة؟"}</h2>
            <p className="mt-3 text-sm leading-7 text-[#64736c]">
              {zh ? "供应商与 WISAL 商定供货价格及产品供应条件。WISAL 独立管理面向客户的商品展示并制定零售价格。供应商根据书面协议负责备货、包装和发货。交付时间、物流费用、结算及退货条件须在合作开始前书面确认。" : "يتفق المورد مع وِصال على سعر التوريد وشروط توفير المنتج. وتتولى وِصال بصورة مستقلة إدارة عرض المنتج وتحديد سعر البيع النهائي للعميل، بينما يتولى المورد الشريك توفير المنتجات وتجهيز الطلبات وشحنها وفق اتفاق التوريد. وتُحدد مواعيد التسليم، وتكاليف الشحن، وشروط التسوية، والإرجاع كتابةً قبل بدء التعامل التجاري."}
            </p>
            <p className="mt-3 text-xs leading-6 text-[#7b8982]">
              {zh ? "启用线上购物后，WISAL 仅接受预付款订单。供应商款项不会提前支付，结算将按照书面约定及发货、交付证明和争议处理情况执行。" : "تُقبل طلبات العملاء المدفوعة مسبقًا فقط عند تفعيل الشراء الإلكتروني. ولا يُصرف مستحق المورد مقدمًا؛ بل تتم التسوية وفق شروط موثقة مرتبطة بإثبات الشحن والتسليم ومعالجة أي اعتراضات."}
            </p>
          </div>
          <SupplierRegistration language={language} />
        </div>
      </section>
      <footer className="border-t border-[#e7e3da] bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-2 px-4 py-6 text-sm text-[#7b8982]"><span className="font-black text-[#183b36]">WISAL</span><span>{zh ? "国际供应商合作" : "International Supplier Partnerships"}</span><a href="mailto:wisalmarketplace@gmail.com">wisalmarketplace@gmail.com</a></div>
      </footer>
    </main>
  );
}
