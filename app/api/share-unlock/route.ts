import { type NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { verifySharePassword } from "@/lib/share-password";
import { shareCookieName, shareCookieValue } from "@/lib/share-cookie";

export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get("token") ?? "";
  const key = request.nextUrl.searchParams.get("key") ?? "";

  const response = NextResponse.redirect(new URL(`/s/${encodeURIComponent(token)}`, request.url));

  const share = token ? await prisma.share.findUnique({ where: { token } }) : null;
  if (share?.enabled && share.passwordHash && key && verifySharePassword(key, share.passwordHash)) {
    response.cookies.set(
      shareCookieName(token),
      shareCookieValue(token, share.passwordHash, process.env.BETTER_AUTH_SECRET!),
      {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        maxAge: 60 * 60 * 24 * 7,
        path: "/",
      }
    );
  }
  return response;
}
