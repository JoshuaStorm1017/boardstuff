import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { jsonError, readJson, asTrimmedString } from "@/lib/http";
import { LABEL_COLORS } from "@/lib/palette";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ labelId: string }> };

export async function PATCH(req: Request, { params }: Params) {
  const { labelId } = await params;
  const label = await prisma.label.findUnique({ where: { id: labelId } });
  if (!label) return jsonError("Label not found.", 404);
  const body = await readJson(req);
  if (!body) return jsonError("Invalid JSON body.");
  const data: { name?: string; color?: string } = {};
  if ("name" in body) {
    const name = asTrimmedString(body.name);
    if (!name) return jsonError("Label name cannot be empty.");
    if (name.length > 60) return jsonError("Label name is too long (max 60).");
    data.name = name;
  }
  if ("color" in body) {
    if (typeof body.color !== "string" || !LABEL_COLORS.some((c) => c.key === body.color)) {
      return jsonError("Unknown label color.");
    }
    data.color = body.color;
  }
  if (Object.keys(data).length === 0) return jsonError("Nothing to update.");
  const updated = await prisma.label.update({ where: { id: labelId }, data });
  return NextResponse.json({ id: updated.id, name: updated.name, color: updated.color });
}

export async function DELETE(_req: Request, { params }: Params) {
  const { labelId } = await params;
  const label = await prisma.label.findUnique({ where: { id: labelId } });
  if (!label) return jsonError("Label not found.", 404);
  await prisma.label.delete({ where: { id: labelId } });
  return NextResponse.json({ ok: true });
}
