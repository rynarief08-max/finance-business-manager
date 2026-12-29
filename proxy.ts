import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { env, supabaseReady } from "@/lib/env";

const needsUser = /^\/(b|admin|onboarding|account|invite|billing|support)(\/|$)/;

/** Refreshes the session cookie and turns signed-out visitors away early. Data access is still enforced by RLS. */
export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (!supabaseReady) return needsUser.test(pathname) || /^\/(login|register|forgot-password|reset-password|home|suspended|verify-email)/.test(pathname) ? NextResponse.redirect(new URL("/setup", request.url)) : NextResponse.next();

  let response = NextResponse.next({ request });
  const supabase = createServerClient(env.supabaseUrl, env.supabaseKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });
  const { data } = await supabase.auth.getUser();
  if (!data.user && needsUser.test(pathname)) {
    const url = new URL("/login", request.url);
    url.searchParams.set("next", pathname + search);
    return NextResponse.redirect(url);
  }
  return response;
}
export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg|api/webhooks|api/cron).*)"] };
