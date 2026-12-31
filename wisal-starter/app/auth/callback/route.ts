import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "../../../lib/supabase/server";
import { getAuthCallbackPath } from "../../../lib/auth-callback.mjs";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = getAuthCallbackPath(searchParams.get("next"));
  const isRecovery = next === "/account" && searchParams.get("flow") === "recovery";

  if (code) {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      const destination = new URL(next, origin);
      if (isRecovery) destination.searchParams.set("recovery", "1");
      return NextResponse.redirect(destination);
    }
  }

  return NextResponse.redirect(new URL(`${next}?auth=callback-error`, origin));
}
