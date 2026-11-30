import { NextResponse } from "next/server";
import { SIGN_IN_DESTINATION_PATH } from "@/constants/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const CONTROL_CHARACTERS = /\p{Cc}/u;

function safeNextPath(value: string | null, origin: string): string {
  if (!value?.startsWith("/") || CONTROL_CHARACTERS.test(value)) {
    return SIGN_IN_DESTINATION_PATH;
  }
  try {
    const target = new URL(value, origin);
    if (target.origin !== origin) return SIGN_IN_DESTINATION_PATH;
    return `${target.pathname}${target.search}${target.hash}`;
  } catch {
    return SIGN_IN_DESTINATION_PATH;
  }
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  if (!code) return NextResponse.redirect(new URL("/login?error=recovery", url.origin));

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) return NextResponse.redirect(new URL("/login?error=recovery", url.origin));
  return NextResponse.redirect(
    new URL(safeNextPath(url.searchParams.get("next"), url.origin), url.origin)
  );
}
