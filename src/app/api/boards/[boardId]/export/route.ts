import { NextResponse } from "next/server";
import { jsonError } from "@/lib/http";
import { buildBoardExport } from "@/lib/export-server";
import { boardToCsv, boardToMarkdown } from "@/lib/export";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ boardId: string }> };

function slug(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "") || "board";
}

/** GET /api/boards/:id/export?format=json|markdown|csv */
export async function GET(req: Request, { params }: Params) {
  const { boardId } = await params;
  const doc = await buildBoardExport(boardId);
  if (!doc) return jsonError("Board not found.", 404);
  const url = new URL(req.url);
  const format = url.searchParams.get("format") ?? "json";
  const base = slug(doc.board.name);

  if (format === "json") {
    return new NextResponse(JSON.stringify(doc, null, 2), {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="${base}.boardstuff.json"`,
      },
    });
  }
  if (format === "markdown") {
    return new NextResponse(boardToMarkdown(doc), {
      headers: {
        "Content-Type": "text/markdown; charset=utf-8",
        "Content-Disposition": `attachment; filename="${base}.md"`,
      },
    });
  }
  if (format === "csv") {
    return new NextResponse(boardToCsv(doc), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${base}.csv"`,
      },
    });
  }
  return jsonError('format must be "json", "markdown" or "csv".');
}
