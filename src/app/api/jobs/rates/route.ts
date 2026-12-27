import { revalidateTag } from "next/cache";
import { updateRates } from "@/lib/rates";
import { TAGS } from "@/lib/tags";

/*
 * Keeps the display exchange rates current (see `schedules` in vercel.json). New rates come out
 * once a day; running every few hours picks them up soon and makes up for a failed run.
 *
 * On Vercel this function is private: only the scheduler can call it, with a CloudEvent.
 */
const SCHEDULE_EVENT = "com.vercel.schedule.v1beta";

export async function POST(request: Request): Promise<Response> {
  if (request.headers.get("ce-type") !== SCHEDULE_EVENT) return Response.json({ error: "not a schedule event" }, { status: 400 });
  // An error becomes a 500, which shows as a failed run in Vercel; the store keeps the last good rates.
  const updated = await updateRates();
  if (updated) revalidateTag(TAGS.rates, "max");
  console.log(updated ? `[rates] Updated to ${updated.asOf}.` : "[rates] Already up to date.");
  return new Response(null, { status: 200 });
}
