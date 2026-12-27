"use client";

import { useState } from "react";
import Link from "next/link";
import SupplierRegistration from "../../components/SupplierRegistration";

export default function SupplierPage() {
  const [language, setLanguage] = useState<"ar" | "zh">("ar");
  const isChinese = language === "zh";
  return (
    <main dir={isChinese ? "ltr" : "rtl"} lang={isChinese ? "zh-CN" : "ar"} className="min-h-screen bg-[#f5f7f4] text-[#183b36]">
      <header className="border-b border-[#e7e3da] bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-4">
          <Link href="/" className="text-2xl font-black">وِصال<span className="text-[#b99752]">.</span></Link>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => setLanguage(isChinese ? "ar" : "zh")} className="rounded-xl border border-[#dce4de] px-4 py-2 text-sm font-bold" aria-label={isChinese ? "切换到阿拉伯语" : "切换到中文"}>
              {isChinese ? "العربية" : "中文"}
            </button>
            <Link href="/" className="rounded-xl border border-[#dce4de] px-4 py-2 text-sm font-bold">{isChinese ? "返回商城" : "العودة إلى السوق"}</Link>
          </div>
        </div>
      </header>
      <section className="mx-auto max-w-6xl px-4 py-10 md:py-16">
        <div className="rounded-3xl bg-[#183b36] p-5 text-white md:p-10">
          <p className="text-sm font-bold text-[#c8d9d2]">{isChinese ? "WISAL供应商门户" : "بوابة الموردين"}</p>
          <h1 className="mt-2 text-3xl font-black md:text-4xl">{isChinese ? "在WISAL管理您的店铺" : "إدارة متجرك على وِصال"}</h1>
          <p className="mt-3 max-w-2xl text-sm leading-7 text-[#d1dfd9]">{isChinese ? "注册成为WISAL供应商，提交店铺资料以供审核。审核通过后，即可管理商品并提交发布申请。" : "أنشئ حساب المورد، تابع حالة اعتماد متجرك، وسجّل الدخول لإدارة منتجاتك بعد موافقة إدارة وِصال."}</p>
          <SupplierRegistration language={language} />
        </div>
      </section>
      <footer className="border-t border-[#e7e3da] bg-white">
        <div className="mx-auto max-w-6xl px-4 py-6 text-sm text-[#7b8982]">{isChinese ? "WISAL — 供应商门户" : "وِصال WISAL — بوابة الموردين"}</div>
      </footer>
    </main>
  );
}
