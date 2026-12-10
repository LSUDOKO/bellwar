import { NextResponse, type NextRequest } from "next/server";

/** Comma-separated ISO country codes blocked from the app (Cloudflare or Vercel geo header). */
const BLOCKED = (process.env.BLOCKED_COUNTRIES ?? "US").split(",").map((c) => c.trim().toUpperCase());

export function proxy(req: NextRequest) {
  const country = (req.headers.get("cf-ipcountry") ?? req.headers.get("x-vercel-ip-country"))?.toUpperCase();
  if (country && BLOCKED.includes(country)) {
    return NextResponse.rewrite(new URL("/restricted", req.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!restricted|api/meme-image|_next/static|_next/image|favicon.ico|icon.png).*)"],
};
