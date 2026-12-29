import Link from "next/link";
import SupplierRegistration from "../../components/SupplierRegistration";

export default async function SupplierPage({ searchParams }: { searchParams: Promise<{ type?: string | string[] }> }) {
  const resolvedSearchParams = await searchParams;
  const requestedType = typeof resolvedSearchParams.type === "string" ? resolvedSearchParams.type : "";
  const supportedTypes = ["marketplace_supplier", "restaurant", "cafe", "grocery"] as const;
  const initialBusinessType = supportedTypes.includes(requestedType as (typeof supportedTypes)[number])
    ? requestedType as (typeof supportedTypes)[number]
    : "marketplace_supplier";
  return (
    <main dir="rtl" className="min-h-screen bg-[#f5f7f4] text-[#183b36]">
      <header className="border-b border-[#e7e3da] bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4">
          <Link href="/" className="text-2xl font-black">وِصال<span className="text-[#b99752]">.</span></Link>
          <Link href="/" className="rounded-xl border border-[#dce4de] px-4 py-2 text-sm font-bold">العودة إلى وِصال</Link>
        </div>
      </header>
      <section className="mx-auto max-w-6xl px-4 py-10 md:py-16">
        <div className="rounded-3xl bg-[#183b36] p-5 text-white md:p-10">
          <p className="text-sm font-bold text-[#c8d9d2]">بوابة شركاء وِصال</p>
          <h1 className="mt-2 text-3xl font-black md:text-4xl">انضم إلى شبكة شركاء وِصال</h1>
          <p className="mt-3 max-w-2xl text-sm leading-7 text-[#d1dfd9]">اختر نوع نشاطك وقدّم بيانات الشراكة لمراجعتها من فريق وِصال.</p>
          <SupplierRegistration initialBusinessType={initialBusinessType} />
        </div>
      </section>
      <footer className="border-t border-[#e7e3da] bg-white">
        <div className="mx-auto max-w-6xl px-4 py-6 text-sm text-[#7b8982]">وِصال WISAL — بوابة الشركاء</div>
      </footer>
    </main>
  );
}
