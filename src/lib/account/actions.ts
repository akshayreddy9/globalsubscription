"use server";

import { allow } from "@/lib/db/ops";
import { readSettings } from "@/lib/db/repo";
import { consumeLoginCode, saveLoginCode } from "@/lib/db/customers";
import { openWallet, rotateKey, walletForCustomer } from "@/lib/db/resellers";
import { clientIp } from "@/lib/ip";
import { makeOrderId } from "@/lib/orders/pricing";
import { TOPUP_MAX_CENTS, TOPUP_MIN_CENTS, cryptoEnabled } from "@/lib/payments/crypto";
import { openCryptoInvoice } from "@/lib/payments/checkout";
import { sendLoginCode } from "./email";
import { DEMO_EMAIL, cleanCode, codeSecret, demoEnabled, hashCode, makeCode, normaliseEmail } from "./logic";
import { currentCustomer, endSession, startSession } from "./session";

/*
 * Customer account actions. Sign-in is optional and passwordless; everything here is
 * rate-limited, and anything about a balance or API key re-checks the session first.
 */

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

type Result = { ok: true } | { ok: false; error: string };

export async function requestCodeAction(rawEmail: string): Promise<Result> {
  const email = normaliseEmail(rawEmail);
  if (!email) return { ok: false, error: "Enter a valid email address." };
  const secret = codeSecret();
  if (!secret) return { ok: false, error: "Account sign-in isn't switched on yet. You can still order without an account." };
  const ip = await clientIp();
  if (!(await allow(`code-ip:${ip}`, 10, HOUR)) || !(await allow(`code-email:${email}`, 3, 15 * MINUTE))) {
    return { ok: false, error: "Too many codes requested. Please wait 15 minutes and try again." };
  }
  const code = makeCode();
  await saveLoginCode(email, await hashCode(email, code, secret));
  return sendLoginCode(email, code, (await readSettings()).name);
}

export async function verifyCodeAction(rawEmail: string, rawCode: string): Promise<Result> {
  const email = normaliseEmail(rawEmail);
  const code = cleanCode(rawCode);
  const secret = codeSecret();
  if (!email || !secret) return { ok: false, error: "Start again with your email." };
  if (!code) return { ok: false, error: "Enter the 6-digit code from the email." };
  if (!(await allow(`verify-ip:${await clientIp()}`, 30, HOUR))) return { ok: false, error: "Too many tries. Please wait a little." };
  const check = await consumeLoginCode(email, await hashCode(email, code, secret));
  if (check === "wrong") return { ok: false, error: "That code isn't right. Check the email and try again." };
  if (check === "locked") return { ok: false, error: "Too many wrong codes. Ask for a new code." };
  if (check === "expired") return { ok: false, error: "That code has expired. Ask for a new code." };
  await startSession(email);
  return { ok: true };
}

/** One-click sign-in to the shared demo account, only while ACCOUNT_DEMO=1. */
export async function demoSignInAction(): Promise<Result> {
  if (!demoEnabled()) return { ok: false, error: "The demo account is switched off." };
  if (!(await allow(`demo-ip:${await clientIp()}`, 20, HOUR))) return { ok: false, error: "Too many tries. Please wait a little." };
  await startSession(DEMO_EMAIL);
  return { ok: true };
}

export async function signOutAction(): Promise<void> {
  await endSession();
}

export type AccountSummary = { signedIn: false } | { signedIn: true; email: string; balanceCents: number; balanceActive: boolean; hasBalance: boolean };

/** What checkout needs to offer "Pay from balance". */
export async function accountSummaryAction(): Promise<AccountSummary> {
  const customer = await currentCustomer();
  if (!customer) return { signedIn: false };
  const wallet = await walletForCustomer(customer.id);
  return { signedIn: true, email: customer.email, balanceCents: wallet?.balanceCents ?? 0, balanceActive: wallet?.active ?? true, hasBalance: Boolean(wallet) };
}

/** Opens the account's balance (so the store can top it up). */
export async function openBalanceAction(): Promise<Result> {
  const customer = await currentCustomer();
  if (!customer) return { ok: false, error: "Please sign in again." };
  await openWallet(customer);
  return { ok: true };
}

/** Creates a new API key for the account. Shown once; any older key stops working. */
export async function createApiKeyAction(): Promise<{ ok: true; key: string } | { ok: false; error: string }> {
  const customer = await currentCustomer();
  if (!customer) return { ok: false, error: "Please sign in again." };
  if (!(await allow(`apikey-new:${customer.id}`, 10, HOUR))) return { ok: false, error: "Too many new keys. Please wait a little." };
  const wallet = await openWallet(customer);
  const key = await rotateKey(wallet.id);
  return key ? { ok: true, key } : { ok: false, error: "Could not create a key. Please try again." };
}

/** Opens a crypto payment page to add balance. The balance goes up automatically once it confirms. */
export async function cryptoTopUpAction(amountCents: number): Promise<{ ok: true; url: string } | { ok: false; error: string }> {
  const customer = await currentCustomer();
  if (!customer) return { ok: false, error: "Please sign in again." };
  if (!cryptoEnabled()) return { ok: false, error: "Crypto top-ups aren't available right now." };
  if (!Number.isInteger(amountCents) || amountCents < TOPUP_MIN_CENTS || amountCents > TOPUP_MAX_CENTS) {
    return { ok: false, error: `Enter an amount between $${TOPUP_MIN_CENTS / 100} and $${TOPUP_MAX_CENTS / 100}.` };
  }
  if (!(await allow(`topup:${customer.id}`, 10, HOUR))) return { ok: false, error: "Too many tries. Please wait a little." };
  const wallet = await openWallet(customer);
  if (!wallet.active) return { ok: false, error: "Your balance is paused. Please message us." };
  const settings = await readSettings();
  return openCryptoInvoice({
    ref: makeOrderId("TU"),
    kind: "topup",
    orderId: null,
    resellerId: wallet.id,
    amountCents,
    description: `${settings.name} balance top-up`,
    successPath: "/account?topup=crypto",
    cancelPath: "/account",
    partialPath: "/account?topup=partial",
  });
}
