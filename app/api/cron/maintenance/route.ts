import { dbConnect } from "@/server/db";
import { runMaintenance } from "@/server/jobs";

export async function GET(request: Request) {
  return run(request);
}

export async function POST(request: Request) {
  return run(request);
}

async function run(request: Request) {
  const secret = process.env.CRON_SECRET;
  const header = request.headers.get("authorization");
  if (!secret || header !== `Bearer ${secret}`) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    await dbConnect();
    return Response.json(await runMaintenance());
  } catch (error) {
    console.error(error);
    return Response.json({ error: "Maintenance failed" }, { status: 500 });
  }
}
