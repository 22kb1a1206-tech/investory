import { listProducts } from "@/server/catalog";
import { toCsv, toXlsx } from "@/server/export";
import { actorFromSession, isActor, jsonError } from "@/server/http";

export async function GET(request: Request) {
  try {
    const actor = await actorFromSession("products:read");
    if (!isActor(actor)) return actor;
    const format = new URL(request.url).searchParams.get("format") ?? "csv";
    const data = await listProducts(actor, { page: 1, limit: 100 });
    const columns = ["sku", "name", "brand", "availableQuantity", "purchasePrice", "sellingPrice", "unit", "location"];
    const rows = (data.items as Record<string, unknown>[]).map((item) => item);
    if (format === "xlsx") {
      const file = await toXlsx(columns, rows);
      return new Response(file, {
        headers: {
          "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "content-disposition": "attachment; filename=products.xlsx",
        },
      });
    }
    return new Response(toCsv(columns, rows), {
      headers: { "content-type": "text/csv", "content-disposition": "attachment; filename=products.csv" },
    });
  } catch (error) {
    return jsonError(error);
  }
}
