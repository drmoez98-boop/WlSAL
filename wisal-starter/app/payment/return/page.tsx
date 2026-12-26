export const dynamic = "force-dynamic";

export default function PaymentReturnPage() {
  return (
    <main dir="rtl" className="mx-auto flex min-h-[70vh] max-w-xl flex-col items-center justify-center px-5 text-center">
      <div className="w-full rounded-3xl border border-[#e5e7eb] bg-white p-8 shadow-sm">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#edf4f0] text-2xl">⌛</div>
        <h1 className="mt-5 text-2xl font-black text-[#183b32]">جارٍ التحقق من حالة الدفع</h1>
        <p className="mt-3 text-sm leading-7 text-[#64736c]">
          عودتك من صفحة الدفع لا تعني اعتماد الطلب. سيؤكد وِصال الدفع بعد استلام إشعار Paymob والتحقق منه.
          لا تكرر الدفع إذا ظهرت لك رسالة انتظار.
        </p>
        <a href="/" className="mt-6 inline-flex rounded-xl bg-[#1f5a49] px-5 py-3 font-bold text-white">العودة إلى وِصال</a>
      </div>
    </main>
  );
}
