import { organizationSchema, passwordChangeSchema, profileSchema } from "@/lib/validators";
import { actorFromSession, isActor, jsonError, parseBody, withActorIp } from "@/server/http";
import { organizationOf } from "@/server/queries";
import { changePassword, updateOrganization, updateProfile } from "@/server/team";

export async function GET() {
  try {
    const actor = await actorFromSession("products:read");
    if (!isActor(actor)) return actor;
    const organization = await organizationOf(actor);
    return Response.json({
      profile: { name: actor.name, email: actor.email, role: actor.role },
      organization,
    });
  } catch (error) {
    return jsonError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const section = new URL(request.url).searchParams.get("section");
    const actor = await actorFromSession(section === "profile" || section === "password" ? undefined : "settings:write");
    if (!isActor(actor)) return actor;
    if (section === "profile") {
      const input = await parseBody(request, profileSchema);
      return Response.json(await updateProfile(withActorIp(actor, request), input.name));
    }
    if (section === "password") {
      const input = await parseBody(request, passwordChangeSchema);
      return Response.json(await changePassword(withActorIp(actor, request), input.currentPassword, input.newPassword));
    }
    const input = await parseBody(request, organizationSchema);
    return Response.json(await updateOrganization(withActorIp(actor, request), input));
  } catch (error) {
    return jsonError(error);
  }
}
