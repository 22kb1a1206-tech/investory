import { z } from "zod";
import { importProductCsv } from "@/server/import-csv";
import { actorFromSession, isActor, jsonError, parseBody, withActorIp } from "@/server/http";

export async function POST(request: Request) {
  try {
    const actor = await actorFromSession("products:write");
    if (!isActor(actor)) return actor;
    const contentType = request.headers.get("content-type") ?? "";
    let csv = "";
    if (contentType.includes("multipart/form-data")) {
      const form = await request.formData();
      const file = form.get("file");
      if (!(file instanceof File)) throw new Error("CSV file is required");
      csv = await file.text();
    } else {
      csv = (await parseBody(request, z.object({ csv: z.string().min(1) }))).csv;
    }
    return Response.json(await importProductCsv(withActorIp(actor, request), csv));
  } catch (error) {
    return jsonError(error);
  }
}
