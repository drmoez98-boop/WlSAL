import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "../../../lib/supabase/server";
import SupplierDashboard from "../../../components/SupplierDashboard";

async function signOutSupplier() {
  "use server";
  const client = await createSupabaseServerClient();
  await client.auth.signOut();
  redirect("/supplier");
}

export default async function SupplierDashboardPage() {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/supplier");

  const { data: supplier, error } = await supabase
    .from("suppliers")
    .select("id,status,store_name,business_type,city,country,phone,description")
    .eq("user_id", user.id)
    .maybeSingle();

  if (error || !supplier) redirect("/supplier");

  return (
    <main dir="rtl" className="min-h-screen bg-[#f5f7f4] px-4 py-10 text-[#183b36]">
      <div className="mx-auto max-w-6xl">
        <SupplierDashboard supplier={supplier} onSignOut={signOutSupplier} />
      </div>
    </main>
  );
}
