import Link from "next/link";

const shoppingGroups = [
  { icon: "🥬", title: "المواد الغذائية", description: "الأطعمة والمكونات الأساسية للمنزل." },
  { icon: "🥛", title: "الألبان والمشروبات", description: "احتياجات الثلاجة والمشروبات اليومية." },
  { icon: "🧹", title: "مستلزمات المنزل", description: "مواد التنظيف والعناية بالبيت." },
  { icon: "🧻", title: "المستهلكات اليومية", description: "المستلزمات التي تتكرر الحاجة إليها." },
];

export default function GroceryPage() {
  return (
    <main className="min-h-screen bg-[#faf9f6] text-[#20342d]" dir="rtl">
      <header className="border-b border-[#e7e3da] bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-5">
          <Link href="/" className="text-2xl font-black">وِصال<span className="text-[#b58b45]">.</span></Link>
          <Link href="/" className="rounded-xl border border-[#d7dfd9] px-4 py-2 text-sm font-bold">الرئيسية</Link>
        </div>
      </header>

      <section className="mx-auto grid max-w-6xl gap-8 px-4 py-12 md:grid-cols-[1.1fr_.9fr] md:items-center md:py-16">
        <div>
          <span className="inline-flex rounded-full bg-[#e8f0e5] px-4 py-2 text-sm font-bold text-[#28634f]">🛒 البقالة والاحتياجات اليومية</span>
          <h1 className="mt-5 text-4xl font-black leading-tight md:text-6xl">احتياجات البيت،<br /><span className="text-[#28634f]">أقرب إلى يومك.</span></h1>
          <p className="mt-5 max-w-2xl text-lg leading-9 text-[#66756e]">مساحة وِصال المخصصة للمواد الغذائية ومستلزمات المنزل والاحتياجات المتكررة، ضمن واجهة واحدة تربط العملاء بالتجار وشركاء التنفيذ.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/marketplace#catalog" className="rounded-2xl bg-[#28634f] px-6 py-3 font-bold text-white shadow-sm transition hover:bg-[#1e4d3d] focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#28634f]">عرض كتالوج السوق الإلكتروني</Link>
            <Link href="/supplier?type=grocery" className="rounded-2xl border border-[#cbd8d1] bg-white px-6 py-3 font-bold transition hover:border-[#28634f] hover:bg-[#edf4f0]">انضم كتاجر</Link>
          </div>
          <p className="mt-4 text-sm leading-7 text-[#8a6a32]">ينقلك الزر إلى كتالوج السوق الإلكتروني العام؛ كتالوج بقالة مستقل وطلبات البقالة والأسعار والتوصيل لم تُفعّل بعد.</p>
        </div>
        <div className="rounded-[2rem] bg-[#e8f0e5] p-6 md:p-8">
          <div className="rounded-3xl bg-white p-7 shadow-sm">
            <div className="flex items-center justify-between"><span className="text-sm font-bold text-[#71817a]">وِصال | احتياجات يومية</span><span className="rounded-full bg-[#f7f0df] px-3 py-1 text-xs font-bold text-[#9a742d]">ضمن شبكة وِصال</span></div>
            <div className="mt-7 grid grid-cols-2 gap-3">
              {shoppingGroups.map((group) => (
                <div key={group.title} className="rounded-2xl bg-[#f6f7f2] p-4">
                  <span className="text-3xl">{group.icon}</span>
                  <h2 className="mt-3 font-black">{group.title}</h2>
                  <p className="mt-2 text-xs leading-6 text-[#71817a]">{group.description}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-14">
        <div className="mb-6">
          <p className="text-sm font-bold text-[#28634f]">تجربة واضحة من البداية</p>
          <h2 className="mt-1 text-2xl font-black">كيف ستعمل خدمة البقالة؟</h2>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {[
            ["01", "اختر احتياجاتك", "تصفح كتالوج السوق العام؛ وسيُخصص كتالوج البقالة بعد اعتماد التجار والأصناف."],
            ["02", "راجع تفاصيل طلبك", "ستُعرض الكميات والتوفر والسعر النهائي وموعد التوصيل بعد تفعيل الطلبات."],
            ["03", "تابع مع وِصال", "تُتاح متابعة الطلب وخدمة العملاء بعد استكمال التشغيل."],
          ].map(([number, title, description]) => (
            <article key={number} className="rounded-2xl border border-[#e7e3da] bg-white p-6">
              <span className="text-sm font-black text-[#b58b45]">{number}</span>
              <h3 className="mt-3 text-lg font-black">{title}</h3>
              <p className="mt-2 leading-7 text-[#71817a]">{description}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-16">
        <div className="rounded-3xl bg-[#203b32] p-7 text-white md:flex md:items-center md:justify-between md:gap-8 md:p-10">
          <div>
            <p className="text-sm font-bold text-[#d8bd83]">حالة الخدمة</p>
            <h2 className="mt-2 text-2xl font-black">هذه الصفحة للتعريف والتصفح حاليًا</h2>
            <p className="mt-3 max-w-2xl text-sm leading-7 text-[#e1e9e4]">يمكنك الانتقال إلى كتالوج المنتجات المنشورة أو التسجيل كتاجر. أما طلب البقالة، وتأكيد السعر والتوفر، والدفع، والتوصيل والتتبع المباشر فلم تُفعّل بعد؛ لذلك لن نعرضها كخدمات متاحة قبل اكتمالها.</p>
          </div>
          <div className="mt-6 flex shrink-0 flex-wrap gap-3 md:mt-0">
            <Link href="/#products" className="rounded-xl bg-white px-5 py-3 font-bold text-[#203b32]">كتالوج المنتجات</Link>
            <Link href="/how" className="rounded-xl border border-white/30 px-5 py-3 font-bold text-white">كيف تعمل الشبكة؟</Link>
          </div>
        </div>
      </section>

      <footer className="border-t border-[#e7e3da] bg-white px-4 py-7 text-center text-sm text-[#7b8982]">© {new Date().getFullYear()} وِصال WISAL</footer>
    </main>
  );
}
