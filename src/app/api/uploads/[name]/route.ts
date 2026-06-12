import { NextResponse } from "next/server";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { jsonError } from "@/lib/http";

export const dynamic = "force-dynamic";

const UPLOAD_DIR = path.join(process.cwd(), "data", "uploads");

const CONTENT_TYPES: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
};

type Params = { params: Promise<{ name: string }> };

export async function GET(_req: Request, { params }: Params) {
  const { name } = await params;
  // Strict allowlist: hex name + known extension. No traversal possible.
  const m = /^([0-9a-f]{24})\.(png|jpg|gif|webp)$/.exec(name);
  if (!m) return jsonError("Not found.", 404);
  try {
    const buf = await readFile(path.join(UPLOAD_DIR, name));
    return new NextResponse(new Uint8Array(buf), {
      headers: {
        "Content-Type": CONTENT_TYPES[m[2]],
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch {
    return jsonError("Not found.", 404);
  }
}
