import { NextRequest, NextResponse } from "next/server";
import { createSupabaseAdminClient } from "../../../../../lib/supabase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return NextResponse.json({ error: "Reservation expiry is not configured." }, { status: 503 });
  }
  const authorization = request.headers.get("authorization") ?? "";
  if (authorization !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  try {
    const admin = createSupabaseAdminClient();
    const { data, error } = await admin.rpc("wisal_expire_unpaid_orders", { p_limit: 100 });
    if (error) {
      console.error("WISAL reservation expiry failed", error);
      return NextResponse.json({ error: "Reservation expiry failed." }, { status: 503 });
    }
    return NextResponse.json({ expiredCount: Number(data ?? 0) });
  } catch (error) {
    console.error("WISAL reservation expiry unexpected error", error);
    return NextResponse.json({ error: "Unexpected reservation expiry error." }, { status: 500 });
  }
}
