import { randomBytes } from "node:crypto";
import { afterEach, describe, expect, it } from "vitest";
import { credentialsEnabled, seal, sealText, unseal } from "./credentials";
import { buildOrderMessage } from "./order-message";

const original = process.env.CREDENTIALS_KEY;
afterEach(() => {
  process.env.CREDENTIALS_KEY = original;
});

describe("customer sign-in sealing", () => {
  it("is off without a valid 32-byte key", () => {
    delete process.env.CREDENTIALS_KEY;
    expect(credentialsEnabled()).toBe(false);
    process.env.CREDENTIALS_KEY = "too-short";
    expect(credentialsEnabled()).toBe(false);
  });

  it("round-trips and never stores the password in plain text", () => {
    process.env.CREDENTIALS_KEY = randomBytes(32).toString("base64");
    const details = [{ service: "Netflix", login: "someone@example.com", password: "hunter2-Secret!", backupCode: "1234 5678" }, { service: "Spotify", login: "other@example.com", password: "second" }];
    const sealed = seal(details);
    expect(sealed).not.toContain("hunter2");
    expect(sealed).not.toContain("someone@example.com");
    expect(seal(details)).not.toBe(sealed); // fresh IV each time
    expect(unseal(sealed)).toEqual(details);
  });

  it("still opens sign-ins saved before there was one per service", () => {
    process.env.CREDENTIALS_KEY = randomBytes(32).toString("base64");
    expect(unseal(sealText(JSON.stringify({ login: "a@b.co", password: "pw" })))).toEqual([{ login: "a@b.co", password: "pw" }]);
  });

  it("refuses tampered data or a different key", () => {
    process.env.CREDENTIALS_KEY = randomBytes(32).toString("base64");
    const sealed = seal([{ login: "a@b.co", password: "pw" }]);
    const parts = sealed.split(".");
    parts[3] = Buffer.from("tampered").toString("base64url");
    expect(() => unseal(parts.join("."))).toThrow();
    process.env.CREDENTIALS_KEY = randomBytes(32).toString("base64");
    expect(() => unseal(sealed)).toThrow();
  });

  it("keeps passwords out of the WhatsApp/Telegram/email order message", () => {
    const msg = buildOrderMessage([], { name: "A", email: "a@b.co", account: "Own account: a@b.co" });
    expect(msg).toContain("Set up on: Own account: a@b.co");
    expect(msg.toLowerCase()).not.toContain("password");
  });
});
