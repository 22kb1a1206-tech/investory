import { saveImage } from "@/server/storage";
import { actorFromSession, isActor, jsonError } from "@/server/http";
import { assertSameOrigin } from "@/server/audit";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const actor = await actorFromSession("products:write");
    if (!isActor(actor)) return actor;
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) throw new Error("Image file is required");
    const url = await saveImage(file);
    return Response.json({ url });
  } catch (error) {
    return jsonError(error);
  }
}
