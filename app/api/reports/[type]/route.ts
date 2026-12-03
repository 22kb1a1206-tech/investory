import { actorFromSession, isActor, jsonError } from "@/server/http";
import { toCsv, toPdf, toXlsx } from "@/server/export";
import { reportData } from "@/server/reports";

type Context = { params: Promise<{ type: string }> };

export async function GET(request: Request, context: Context) {
  try {
    const format = new URL(request.url).searchParams.get("format");
    const actor = await actorFromSession(format ? "reports:export" : "reports:read");
    if (!isActor(actor)) return actor;
    const type = (await context.params).type;
    const url = new URL(request.url);
    const report = await reportData(actor.organizationId, type, {
      from: url.searchParams.get("from") ?? undefined,
      to: url.searchParams.get("to") ?? undefined,
      categoryId: url.searchParams.get("categoryId") ?? undefined,
    });
    if (format === "csv") {
      return new Response(toCsv(report.columns, report.rows), {
        headers: { "content-type": "text/csv", "content-disposition": `attachment; filename=${type}.csv` },
      });
    }
    if (format === "xlsx") {
      const file = await toXlsx(report.columns, report.rows);
      return new Response(file, {
        headers: {
          "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "content-disposition": `attachment; filename=${type}.xlsx`,
        },
      });
    }
    if (format === "pdf") {
      const file = await toPdf(`SmartStock ${type} report`, report.columns, report.rows);
      return new Response(file, {
        headers: { "content-type": "application/pdf", "content-disposition": `attachment; filename=${type}.pdf` },
      });
    }
    return Response.json(report);
  } catch (error) {
    return jsonError(error);
  }
}
