import { describe, expect, it } from "vitest";
import { channelHandle, channelHref, enabledChannels, usernameFrom } from "./contact";

const store = (contact: Partial<{ whatsapp: string; telegram: string; instagram: string }>) => ({ name: "Store", contact: { email: "help@store.test", whatsapp: "", telegram: "", instagram: "", ...contact } });

describe("support channels", () => {
  it("shows only the channels that are set, email always", () => {
    expect(enabledChannels(store({}))).toEqual(["email"]);
    expect(enabledChannels(store({ whatsapp: "919876543210", telegram: "tg", instagram: "ig.store" }))).toEqual(["whatsapp", "telegram", "instagram", "email"]);
  });

  it("links to the right account", () => {
    const s = store({ telegram: "tg", instagram: "ig.store" });
    expect(channelHref(s, "instagram", "hi")).toBe("https://www.instagram.com/ig.store/");
    expect(channelHandle(s, "instagram")).toBe("@ig.store");
    expect(channelHandle(s, "telegram")).toBe("@tg");
  });

  it("takes a username from a pasted link", () => {
    for (const v of ["ig.store", "@ig.store", " https://www.instagram.com/ig.store/?hl=en ", "instagram.com/ig.store"]) expect(usernameFrom(v)).toBe("ig.store");
    expect(usernameFrom("https://t.me/tg")).toBe("tg");
  });
});
