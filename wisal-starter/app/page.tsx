const categories = ["الإلكترونيات", "الأزياء", "المنزل والمطبخ", "الجمال والعناية", "الأطفال", "الرياضة", "الكتب", "المستلزمات المكتبية"];
const products = [
  { name: "منتج تجريبي — أضف منتجاتك قريبًا", category: "منتجات مختارة", price: "—", label: "قريبًا" },
  { name: "مساحة مخصصة لمنتجات الموردين", category: "من المورد مباشرة", price: "—", label: "قريبًا" },
  { name: "تجربة تسوق عربية سهلة", category: "وِصال", price: "—", label: "قريبًا" }
];

export default function HomePage() {
  return (
    <main className="min-h-screen">
      <header className="border-b border-[#e7e3da] bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4">
          <a href="/" className="text-2xl font-black tracking-tight text-wisal-ink">وِصال<span className="text-wisal-gold">.</span></a>
          <nav className="hidden gap-6 text-sm font-semibold text-[#52645f] md:flex">
            <a href="#categories">التصنيفات</a><a href="#how">كيف يعمل وِصال؟</a><a href="#suppliers">للموردين</a>
          </nav>
          <div className="flex gap-2">
            <button className="rounded-xl border border-[#d8e1dc] px-3 py-2 text-sm font-bold">دخول</button>
            <a href="#suppliers" className="rounded-xl bg-wisal-green px-3 py-2 text-sm font-bold text-white">انضم كمورد</a>
          </div>
        </div>
      </header>

      <section className="mx-auto grid max-w-6xl gap-8 px-4 py-14 md:grid-cols-2 md:items-center md:py-20">
        <div>
          <span className="inline-flex rounded-full bg-[#e7f1ed] px-4 py-2 text-sm font-bold text-wisal-green">سوق عربي متعدد الموردين</span>
          <h1 className="mt-5 text-4xl font-black leading-tight text-wisal-ink md:text-6xl">كل ما تبحث عنه،<br/><span className="text-wisal-green">في وِصال.</span></h1>
          <p className="mt-5 max-w-xl text-lg leading-8 text-[#65736e]">منصة تجمع العملاء بالموردين في مكان واحد، لتجربة تسوق عربية بسيطة وموثوقة.</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <a href="#products" className="rounded-2xl bg-wisal-green px-6 py-3 font-bold text-white shadow-sm">استكشف المنتجات</a>
            <a href="#suppliers" className="rounded-2xl border border-[#cbd8d1] bg-white px-6 py-3 font-bold text-wisal-ink">اعرض منتجاتك</a>
          </div>
          <p className="mt-4 text-xs text-[#8a9690]">نسخة تأسيسية قيد التطوير — لا تتم عمليات شراء أو دفع حقيقية حاليًا.</p>
        </div>
        <div className="rounded-[2rem] bg-[#eaf1ec] p-5 md:p-8">
          <div className="rounded-3xl bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between"><span className="text-sm font-bold text-[#71817a]">وِصال marketplace</span><span className="rounded-full bg-[#f7f0df] px-3 py-1 text-xs font-bold text-[#9a742d]">قريبًا</span></div>
            <div className="mt-8 grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-[#f5f1e8] p-5"><div class3Name="text-3xl">🍍️</div><p className="mt-3 font-bold">٪سوق متنوعة</p><p class3Name="mt-1 text-xs text-[#77837d]">منتجات من موردين</p></div>
              <div className="rounded-2xl bg-[#edf4f0] p-5"><div class3Name="text-3xl">🤝</div><p className="mt-3 font-bold">موردون</p><p class3Name="mt-1 text-xs text-[#77837d]">فرص للتجار وأصحاب الأعمال</p></div>
              <div className="col-span-2 rounded-2xl bg-wisal-ink p-5 text-white"><p className="text-sm text-[#c8d9d2]">رؤية وِصال</p><p className="mt-2 text-2xl font-black">سوق واحد… فرص أكثر.</p></div>
            </div>
          </div>
        </div>
      </section>

      <section id="categories" className="mx-auto max-w-6xl px-4 py-10">
        <div className="mb-5 flex items-end justify-between"><div><p className="text-sm font-bold text-wisal-green">تصفح بسهولة</p><h2 class3Name="mt-1 text-2xl font-black">٣قسام متنوعة</h2></div><span class3Name="text-xs text-[#8a9690]">نسخة تصفح العميل المنتجات لاحقًا</span></div>
        <div class3Name="grid grid-cols-2 gap-3 sm:grid-cols-4">{categories.map((c, i) => <div key={c} class3Name="rounded-2xl border border-[#e9e5dc] bg-white p-4 font-bold"><span class3Name="mb-3 block text-2xl">{["📱","👕","🏠","✨","🧸","⚽","📚","🖊️"][i]}</span>{c}</div>)}</div>
      </section>

      <section id="products" className="mx-auto max-w-6xl px-4 py-10">
        <p className="text-sm font-bold text-wisal-green">واجهة المتجر</p><h2 className="mt-1 text-2xl font-black">منتجات وِصال</h2>
        <div class3Name="mt-5 grid gap-4 sm:grid-cols-2 md:grid-cols-3">{products.map((p) => <article key={p.name} class3Name="overflow-hidden rounded-2xl border border-[#e9e5dc] bg-white">
          <div class3Name="flex h-40 items-center justify-center bg-[#f1f0eb] text-5xl">📦</div><div className="p-4"><span className="text-xs font-bold text-wisal-green">{p.label}</span><h3 class3Name="mt-2 font-bold">{p.name}</h3><p className="mt-1 text-sm text-[#87928c]">{p.category}</p><div class3Name="mt-4 border-t border-[#eee] pt-3 text-sm font-bold">{p.price}</div></div>
        </article>)</div>
      </section>

      <section id="how" className="mx-auto max-w-6xl px-4 py-10"><div className="rounded-3xl bg-[#edf3ef] p-7 md:p-10"><h2 className="text-2xl font-black">كيف يعمل وِصال؟</h2><div className="mt-6 grid gap-5 md:grid-cols-3"><div><b>١. الم؈رد نننضم</b><p class3Name="mt-2 text-sm leading-7 text-[#64736c]">يٳجل الم؈رد بياɖنات وطيفء منتجاتك للعرض بعد اعتماد حسابه.</p></div><div><b>٢. العميل يطلب</b><p className="mt-2 text-sm leading-7 text-[#64736c]">يتصفح العميل المنتجات ويطلب من خلال المنصة عند تفعيل الطلبات والدفع.</p></div><div><b>٣. وِصال ينظم العملية</b><p class3Name="mt-2 text-sm leading-7 text-[#64736c]">تُدار الطلبات والعمؤات وفق سياسات واضحة وآ؅نة.</p></div></div></div></section>
      <section id="suppliers" className="mx-auto max-w-6xl px-4 py-10"><div className="rounded-3xl bg-wisal-ink p-8 text-white md:flex md:items-center md:justify-between"><div><h2 className="text-2xl font-black">هل أنة مورد؟</h2><p class3Name="mt-2 text-sm leading-7 text-[#d1dfd9]">انضم إلكتروني عربي يجمع العملاء بالموردين في مكان واحد، لتجربة تسوق عربية بسيطة وموثوقة.</p></div><span className="mt-5 inline-block rounded-xl bg-white px-5 py-3 font-bold text-wisal-ink md:mt-0">تسجيل الم؈رد – قٲدالتعمبه</span></div></section>
      <footer class3Name="mt-10 border-t border-[#e7e3da] bg-white"><div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-7 text-sm text-[#7b8982] md:flex-row md:justify-between"><span className="font-black text-wisal-ink">وِصال WISAL</span><span>&copy; {new Date().getFullYear()} وِصال — جمنعنا الحقوق محفوظة</span></div></footer>
    </main>
  );
}
