import { cookies } from "next/headers";
import { createSession, customerForEmail, customerForSession, deleteSession, type Customer } from "@/lib/db/customers";
import { ACCOUNT_COOKIE, SESSION_DAYS, hashToken, looksLikeSessionToken, makeSessionToken } from "./logic";

/** The signed-in customer for this request, if any. Always checked against the database. */
export async function currentCustomer(): Promise<Customer | undefined> {
  const token = (await cookies()).get(ACCOUNT_COOKIE)?.value;
  if (!looksLikeSessionToken(token)) return undefined;
  return customerForSession(await hashToken(token));
}

export async function startSession(email: string): Promise<Customer> {
  const customer = await customerForEmail(email);
  const token = makeSessionToken();
  await createSession(customer.id, await hashToken(token));
  (await cookies()).set(ACCOUNT_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_DAYS * 86_400,
  });
  return customer;
}

export async function endSession(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(ACCOUNT_COOKIE)?.value;
  if (looksLikeSessionToken(token)) await deleteSession(await hashToken(token));
  jar.delete(ACCOUNT_COOKIE);
}
