import { type NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/session";
import { canAccessAsset } from "@/lib/asset-access";
import { shareCookieName, verifyShareCookie } from "@/lib/share-cookie";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const asset = await prisma.asset.findUnique({ where: { id } });
  if (!asset) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const project = await prisma.project.findFirst({
    where: { OR: [{ renderAssetId: id }, { modelAssetId: id }] },
    include: { share: true },
  });

  const session = await getSession();
  const share = project?.share ?? null;

  let shareCookieValid = false;
  if (share?.enabled && share.passwordHash) {
    const cookie = request.cookies.get(shareCookieName(share.token))?.value;
    shareCookieValid = Boolean(
      cookie && verifyShareCookie(cookie, share.token, share.passwordHash, process.env.BETTER_AUTH_SECRET!)
    );
  }

  const allowed = canAccessAsset({
    hasSession: Boolean(session),
    share: share ? { enabled: share.enabled, passwordHash: share.passwordHash } : null,
    shareCookieValid,
  });
  if (!allowed) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  return new NextResponse(new Uint8Array(asset.data), {
    headers: {
      "Content-Type": asset.mimeType,
      "Content-Length": String(asset.sizeBytes),
      // Asset rows are immutable — replacement always creates a new id.
      "Cache-Control": "private, max-age=31536000, immutable",
    },
  });
}
