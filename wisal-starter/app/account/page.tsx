"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "../../lib/supabase";

type Mode = "signup" | "login" | "recovery";

export default function CustomerAccountPage() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [recoveryReady, setRecoveryReady] = useState(false);

  useEffect(() => {
    if (!supabase) return;
    const client = supabase;
    let active = true;

    const isRecovery = new URLSearchParams(window.location.search).get("recovery") === "1";
    if (isRecovery) {
      setMode("recovery");
      setRecoveryReady(true);
      setMessage("اكتب كلمة المرور الجديدة لحسابك.");
    }

    client.auth.getSession().then(async ({ data, error }) => {
      if (!active || isRecovery || error || !data.session?.user) return;
      const { data: profile, error: profileError } = await client
        .from("profiles")
        .select("role")
        .eq("id", data.session.user.id)
        .maybeSingle();
      if (!active) return;
      if (profileError || profile?.role !== "customer") {
        await client.auth.signOut();
        if (active) setMessage("هذا الحساب ليس حساب عميل. استخدم بوابة الشركاء أو الإدارة المناسبة.");
        return;
      }
      router.replace("/nearby");
    });

    const { data: { subscription } } = client.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") {
        setMode("recovery");
        setRecoveryReady(true);
        setPassword("");
        setMessage("اكتب كلمة المرور الجديدة لحسابك.");
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [router]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    if (!supabase) {
      setMessage("الخدمة غير متصلة حاليًا. حاول لاحقًا.");
      return;
    }
    if (mode !== "recovery" && !email.trim()) {
      setMessage("أدخل بريدك الإلكتروني.");
      return;
    }
    if (mode !== "recovery" && password.length < 8) {
      setMessage("كلمة المرور يجب ألا تقل عن 8 أحرف.");
      return;
    }
    if (mode === "recovery" && (!recoveryReady || password.length < 8)) {
      setMessage("افتح رابط استعادة كلمة المرور من بريدك أولًا، ثم أدخل كلمة مرور جديدة من 8 أحرف على الأقل.");
      return;
    }

    setBusy(true);
    try {
      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth/callback?next=/nearby`,
            data: { role: "customer" },
          },
        });
        if (error) throw error;
        if (!data.session) {
          setMessage("تم إنشاء الحساب. افتح بريدك الإلكتروني وأكّد عنوانك، ثم ارجع وسجّل الدخول.");
          setMode("login");
          setPassword("");
          return;
        }
        if (!data.user) throw new Error("تعذر التحقق من الحساب.");
        const { data: profile, error: profileError } = await supabase
          .from("profiles")
          .select("role")
          .eq("id", data.user.id)
          .maybeSingle();
        if (profileError || profile?.role !== "customer") {
          await supabase.auth.signOut();
          throw new Error("تعذر التحقق من صلاحية حساب العميل.");
        }
        router.replace("/nearby");
        return;
      }

      if (mode === "login") {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) throw error;
        if (!data.user) throw new Error("تعذر التحقق من الحساب.");
        const { data: profile, error: profileError } = await supabase
          .from("profiles")
          .select("role")
          .eq("id", data.user.id)
          .maybeSingle();
        if (profileError || profile?.role !== "customer") {
          await supabase.auth.signOut();
          throw new Error("هذا الحساب غير مخصص للعملاء.");
        }
        router.replace("/nearby");
        return;
      }

      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      setMode("login");
      setRecoveryReady(false);
      setPassword("");
      setMessage("تم تحديث كلمة المرور. يمكنك تسجيل الدخول الآن.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "حدث خطأ غير متوقع.");
    } finally {
      setBusy(false);
    }
  }

  async function sendRecovery() {
    setMessage("");
    if (!supabase) {
      setMessage("الخدمة غير متصلة حاليًا. حاول لاحقًا.");
      return;
    }
    if (!email.trim()) {
      setMessage("أدخل بريدك الإلكتروني أولًا.");
      return;
    }
    setBusy(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/auth/callback?next=/account&flow=recovery`,
      });
      if (error) throw error;
      setMessage("إذا كان البريد مسجلًا، فستصلك رسالة لاستعادة كلمة المرور.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "تعذر إرسال رسالة الاستعادة.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main dir="rtl" className="min-h-screen bg-[#f5f4ef] px-4 py-8 text-[#183b36]">
      <div className="mx-auto max-w-xl">
        <header className="flex items-center justify-between rounded-2xl bg-white p-5">
          <Link href="/" className="text-xl font-black">وِصال<span className="text-[#b68b3c]">.</span></Link>
          <Link href="/" className="text-sm font-bold text-[#28745d]">الرئيسية</Link>
        </header>
        <section className="mt-7 rounded-3xl bg-white p-6 shadow-sm sm:p-8">
          <p className="text-sm font-bold text-[#28745d]">حساب العميل</p>
          <h1 className="mt-2 text-3xl font-black">مرحبًا بك في وِصال</h1>
          <p className="mt-3 text-sm leading-7 text-[#71817a]">أنشئ حسابك أو سجّل الدخول لمتابعة طلبات التوفير والتواصل مع فريق وِصال.</p>

          <div className="mt-6 grid grid-cols-3 gap-2 rounded-xl bg-[#f3f5f2] p-1 text-sm font-bold">
            <button type="button" onClick={() => { setMode("login"); setMessage(""); }} className={`rounded-lg px-2 py-3 ${mode === "login" ? "bg-white shadow-sm" : "text-[#71817a]"}`}>دخول</button>
            <button type="button" onClick={() => { setMode("signup"); setMessage(""); }} className={`rounded-lg px-2 py-3 ${mode === "signup" ? "bg-white shadow-sm" : "text-[#71817a]"}`}>حساب جديد</button>
            <button type="button" onClick={() => { setMode("recovery"); setMessage(""); setRecoveryReady(false); }} className={`rounded-lg px-2 py-3 ${mode === "recovery" ? "bg-white shadow-sm" : "text-[#71817a]"}`}>استعادة</button>
          </div>

          <form onSubmit={submit} className="mt-6 space-y-4">
            {mode !== "recovery" && (
              <label className="block text-sm font-bold">البريد الإلكتروني
                <input type="email" required autoComplete="email" value={email} onChange={event => setEmail(event.target.value)} className="mt-2 w-full rounded-xl border border-[#dce4de] px-3 py-3 font-normal" />
              </label>
            )}
            {mode === "recovery" && (
              <label className="block text-sm font-bold">البريد الإلكتروني
                <input type="email" required autoComplete="email" value={email} onChange={event => setEmail(event.target.value)} className="mt-2 w-full rounded-xl border border-[#dce4de] px-3 py-3 font-normal" />
              </label>
            )}
            {(mode === "login" || mode === "signup" || recoveryReady) && (
              <label className="block text-sm font-bold">{mode === "recovery" ? "كلمة المرور الجديدة" : "كلمة المرور"}
                <input type="password" required minLength={8} autoComplete={mode === "recovery" ? "new-password" : mode === "signup" ? "new-password" : "current-password"} value={password} onChange={event => setPassword(event.target.value)} className="mt-2 w-full rounded-xl border border-[#dce4de] px-3 py-3 font-normal" />
              </label>
            )}
            {mode === "recovery" && !recoveryReady && (
              <button type="button" onClick={() => void sendRecovery()} disabled={busy} className="w-full rounded-xl border border-[#28745d] px-5 py-3 font-bold text-[#28745d] disabled:opacity-50">
                {busy ? "جارٍ الإرسال..." : "إرسال رابط استعادة كلمة المرور"}
              </button>
            )}
            {mode !== "recovery" || recoveryReady ? (
              <button type="submit" disabled={busy} className="w-full rounded-xl bg-[#28745d] px-5 py-3 font-bold text-white disabled:opacity-50">
                {busy ? "جارٍ التنفيذ..." : mode === "signup" ? "إنشاء حساب العميل" : mode === "recovery" ? "حفظ كلمة المرور الجديدة" : "تسجيل الدخول"}
              </button>
            ) : null}
          </form>
          {message && <p role="status" aria-live="polite" className="mt-4 rounded-xl bg-[#fff3d9] p-3 text-sm leading-6">{message}</p>}
          <p className="mt-5 text-center text-sm text-[#71817a]">تريد الانضمام كتاجر أو مورد؟ <Link href="/supplier" className="font-bold text-[#28745d] underline">بوابة الشركاء</Link></p>
          <p className="mt-3 text-xs leading-6 text-[#8a958e]">إنشاء الحساب لا ينشئ طلب شراء ولا يفعّل الدفع. لن يتم تأكيد أي مبلغ أو عملية مالية قبل الجاهزية الرسمية.</p>
        </section>
      </div>
    </main>
  );
}
