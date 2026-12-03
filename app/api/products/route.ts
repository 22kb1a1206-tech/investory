import { productSchema } from "@/lib/validators";
import { createProduct, listProducts } from "@/server/catalog";
import { actorFromSession, isActor, jsonError, parseBody, withActorIp } from "@/server/http";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const actor = await actorFromSession("products:read");
    if (!isActor(actor)) return actor;
    const url = new URL(request.url);
    return Response.json(
      await listProducts(actor, {
        page: Number(url.searchParams.get("page") ?? 1),
        limit: Number(url.searchParams.get("limit") ?? 20),
        q: url.searchParams.get("q") ?? "",
        sort: url.searchParams.get("sort") ?? "createdAt",
        dir: url.searchParams.get("dir") === "asc" ? "asc" : "desc",
        categoryId: url.searchParams.get("categoryId") ?? undefined,
        supplierId: url.searchParams.get("supplierId") ?? undefined,
        stock: url.searchParams.get("stock") ?? undefined,
      }),
    );
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request) {
  try {
    const actor = await actorFromSession("products:write");
    if (!isActor(actor)) return actor;
    const input = await parseBody(request, productSchema);
    const product = await createProduct(withActorIp(actor, request), input);
    return Response.json(product, { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
