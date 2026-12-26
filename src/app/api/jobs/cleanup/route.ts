import { purgeOldLogins, purgeOldSignIns } from "@/lib/db/credentials";

/*
 * Runs once a day (see `schedules` in vercel.json) and deletes customer passwords and new-account
 * logins that are past their keep time, even when nobody opens the admin panel.
 *
 * On Vercel this function is private: only the scheduler can call it, with a CloudEvent. Even if it
 * were reachable, a call could only remove rows that are already overdue.
 */
const SCHEDULE_EVENT = "com.vercel.schedule.v1beta";

export async function POST(request: Request): Promise<Response> {
  if (request.headers.get("ce-type") !== SCHEDULE_EVENT) return Response.json({ error: "not a schedule event" }, { status: 400 });
  // An error becomes a 500, which shows as a failed run under Schedules in Vercel.
  const [signIns, logins] = await Promise.all([purgeOldSignIns(), purgeOldLogins()]);
  console.log(`[cleanup] Removed ${signIns} old sign-in(s) and ${logins} old account login(s).`);
  return new Response(null, { status: 200 });
}
