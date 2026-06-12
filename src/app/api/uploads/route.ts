import { NextResponse } from "next/server";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { jsonError } from "@/lib/http";

export const dynamic = "force-dynamic";

const UPLOAD_DIR = path.join(process.cwd(), "data", "uploads");
const MAX_BYTES = 5 * 1024 * 1024; // 5 MB

const TYPES: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/gif": "gif",
  "image/webp": "webp",
};

/** POST /api/uploads — multipart form with a `file` image. Returns { url }. */
export async function POST(req: Request) {
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return jsonError("Expected multipart form data.");
  }
  const file = form.get("file");
  if (!(file instanceof File)) return jsonError("A `file` field is required.");
  const ext = TYPES[file.type];
  if (!ext) return jsonError("Only PNG, JPEG, GIF or WebP images are allowed.");
  if (file.size > MAX_BYTES) return jsonError("Image is too large (max 5 MB).");

  const name = `${crypto.randomBytes(12).toString("hex")}.${ext}`;
  await mkdir(UPLOAD_DIR, { recursive: true });
  await writeFile(path.join(UPLOAD_DIR, name), Buffer.from(await file.arrayBuffer()));
  return NextResponse.json({ url: `/api/uploads/${name}` }, { status: 201 });
}
