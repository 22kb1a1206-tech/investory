import { signupSchema, forgotSchema, resetSchema, verifySchema } from "@/lib/validators";
import { requestPasswordReset, resetPassword, signupAccount, verifyEmail } from "@/server/accounts";
import { jsonError, limitRequest, parseBody } from "@/server/http";
import { requestIp } from "@/server/audit";

async function handle(request: Request, bucket: string, work: () => Promise<unknown>, status = 200) {
  const limited = await limitRequest(request, bucket, 10, 900);
  if (limited) return limited;
  try {
    return Response.json(await work(), { status });
  } catch (error) {
    return jsonError(error);
  }
}

export async function signup(request: Request) {
  return handle(request, "signup", async () => {
    const input = await parseBody(request, signupSchema);
    return signupAccount({ ...input, ip: requestIp(request) });
  }, 201);
}

export async function forgot(request: Request) {
  return handle(request, "forgot", async () => requestPasswordReset((await parseBody(request, forgotSchema)).email));
}

export async function reset(request: Request) {
  return handle(request, "reset", async () => {
    const input = await parseBody(request, resetSchema);
    return resetPassword(input.token, input.password);
  });
}

export async function verify(request: Request) {
  return handle(request, "verify", async () => verifyEmail((await parseBody(request, verifySchema)).token));
}
