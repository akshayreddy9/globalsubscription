import { SETUP_DELIVERY, SETUP_STEPS, SETUP_WARRANTY } from "./account-setup";
import type { Product } from "./types";

/*
 * Services added in December 2026 because they cost much less in India than elsewhere. Each is
 * set up on the customer's own account (or a new ready account), like the rest of the catalog.
 * Prices come from india-pricing.ts; the priceCents below are placeholders that it replaces.
 * officialMonthlyCents is the provider's US list price per month, used for the "save X%" badge.
 */

const UPDATED = "2026-12-13";
const NOT_CN_RU = { kind: "except" as const, countries: ["CN", "RU"] };

function product(p: Omit<Product, "delivery" | "steps" | "warranty" | "featured" | "updatedAt" | "goodToKnow"> & { goodToKnow?: string[] }): Product {
  return { goodToKnow: [], ...p, delivery: { ...SETUP_DELIVERY }, steps: SETUP_STEPS, warranty: SETUP_WARRANTY, featured: false, updatedAt: UPDATED };
}

const plan = (id: string, months: number) => ({ id, label: months === 1 ? "1 month" : `${months} months`, months, priceCents: 0, inStock: true });

export const indiaProducts: Product[] = [
  product({
    id: "p_nfp",
    slug: "netflix-premium",
    title: "Netflix Premium",
    brand: "Netflix",
    category: "streaming",
    tagline: "Netflix in 4K with HDR on up to 4 screens at once — set up on your own Netflix account.",
    description: [
      "Netflix Premium: the full catalogue in Ultra HD and HDR, on up to four screens at the same time, with downloads on up to six devices.",
      "Our team sets the plan up on your Netflix account, so your profiles, lists and viewing history stay as they are. Prefer not to share your account? We can give you a new ready account instead.",
    ],
    art: { from: "#e50914", to: "#1a0203", ink: "#ffffff" },
    availability: NOT_CN_RU,
    plans: [plan("nfp-1", 1), plan("nfp-3", 3), plan("nfp-6", 6), plan("nfp-12", 12)],
    officialMonthlyCents: 2499,
    requirements: ["A Netflix account — or choose a new ready account"],
    goodToKnow: ["The titles you can watch depend on the country you're in"],
    faqs: [{ q: "Will my profiles and history stay?", a: "Yes. We only change the plan on your account; profiles, lists and history are untouched." }],
    related: ["netflix-standard", "prime-video", "youtube-premium"],
  }),
  product({
    id: "p_nfs",
    slug: "netflix-standard",
    title: "Netflix Standard",
    brand: "Netflix",
    category: "streaming",
    tagline: "Netflix in Full HD on 2 screens at once — set up on your own Netflix account.",
    description: [
      "Netflix Standard: the full catalogue in 1080p on two screens at the same time, with downloads on two devices.",
      "Set up on your own Netflix account by our team, or on a new ready account if you prefer.",
    ],
    art: { from: "#b20710", to: "#14090a", ink: "#ffffff" },
    availability: NOT_CN_RU,
    plans: [plan("nfs-1", 1), plan("nfs-3", 3), plan("nfs-12", 12)],
    officialMonthlyCents: 1799,
    requirements: ["A Netflix account — or choose a new ready account"],
    goodToKnow: ["The titles you can watch depend on the country you're in"],
    faqs: [],
    related: ["netflix-premium", "prime-video"],
  }),
  product({
    id: "p_am",
    slug: "apple-music",
    title: "Apple Music",
    brand: "Apple Music",
    category: "music",
    tagline: "100 million songs, lossless and Spatial Audio, ad-free — on your own Apple Account.",
    description: [
      "Apple Music Individual: the full catalogue ad-free, with lossless audio, Dolby Atmos Spatial Audio, lyrics and offline downloads.",
      "Set up on your own Apple Account by our team — your library and playlists stay as they are — or on a new ready account.",
    ],
    art: { from: "#fa2d48", to: "#4a0a14", ink: "#ffffff" },
    availability: NOT_CN_RU,
    plans: [plan("am-1", 1), plan("am-3", 3), plan("am-6", 6), plan("am-12", 12)],
    officialMonthlyCents: 1099,
    requirements: ["An Apple Account without an active Apple Music or Apple One plan — or choose a new ready account"],
    faqs: [{ q: "Does it work on Android and Windows?", a: "Yes. Apple Music works on iPhone, iPad, Mac, Android, Windows and the web." }],
    related: ["spotify-premium", "youtube-music-premium"],
  }),
  product({
    id: "p_ytm",
    slug: "youtube-music-premium",
    title: "YouTube Music Premium",
    brand: "YouTube Music",
    category: "music",
    tagline: "Ad-free YouTube Music with background play and downloads — on your own Google account.",
    description: [
      "YouTube Music Premium: ad-free music, background listening with the screen off, and offline downloads in the YouTube Music app.",
      "It covers YouTube Music only. For ad-free videos too, choose YouTube Premium.",
    ],
    art: { from: "#ff0000", to: "#2b0000", ink: "#ffffff" },
    availability: NOT_CN_RU,
    plans: [plan("ytm-1", 1), plan("ytm-3", 3), plan("ytm-12", 12)],
    officialMonthlyCents: 1099,
    requirements: ["A Google account without an active YouTube Premium or Music Premium plan — or choose a new ready account"],
    faqs: [],
    related: ["youtube-premium", "spotify-premium", "apple-music"],
  }),
  product({
    id: "p_canva",
    slug: "canva-pro",
    title: "Canva Pro",
    brand: "Canva",
    category: "productivity",
    tagline: "Premium templates, Brand Kit, background remover and Magic Studio — on your own Canva account.",
    description: [
      "Canva Pro for one person: the full premium library of templates, photos and elements, Brand Kit, background remover, Magic Resize and Canva's AI tools.",
      "Set up on your own Canva account by our team, so your designs stay where they are.",
    ],
    art: { from: "#7d2ae8", to: "#00c4cc", ink: "#ffffff" },
    availability: NOT_CN_RU,
    plans: [plan("canva-1", 1), plan("canva-12", 12)],
    officialMonthlyCents: 1500,
    requirements: ["A Canva account — or choose a new ready account"],
    faqs: [],
    related: ["chatgpt-go", "microsoft-365-personal"],
  }),
  product({
    id: "p_xgpu",
    slug: "xbox-game-pass-ultimate",
    title: "Xbox Game Pass Ultimate",
    brand: "Xbox Game Pass",
    category: "streaming",
    tagline: "Hundreds of games on console, PC and cloud, plus online multiplayer — on your own Microsoft account.",
    description: [
      "Xbox Game Pass Ultimate: a large library of games on Xbox, PC and cloud, new releases on day one, online multiplayer and EA Play.",
      "Set up on your own Microsoft account by our team, so your saves and achievements stay with you.",
    ],
    art: { from: "#107c10", to: "#031a03", ink: "#ffffff" },
    availability: NOT_CN_RU,
    plans: [plan("xgpu-1", 1), plan("xgpu-3", 3), plan("xgpu-12", 12)],
    officialMonthlyCents: 2999,
    requirements: ["A Microsoft account — or choose a new ready account"],
    goodToKnow: ["Cloud gaming is available only in some countries"],
    faqs: [],
    related: ["netflix-premium", "youtube-premium"],
  }),
  product({
    id: "p_cgo",
    slug: "chatgpt-go",
    title: "ChatGPT Go",
    brand: "ChatGPT",
    category: "ai-tools",
    tagline: "More messages, image generation, file uploads and memory in ChatGPT — on your own account.",
    description: [
      "ChatGPT Go raises the free limits: more messages with OpenAI's latest model, more image generation and file uploads, and longer memory.",
      "Set up on your own ChatGPT account by our team, so your chats and settings stay as they are.",
    ],
    art: { from: "#10a37f", to: "#06281f", ink: "#ffffff" },
    availability: NOT_CN_RU,
    plans: [plan("cgo-1", 1), plan("cgo-3", 3), plan("cgo-12", 12)],
    officialMonthlyCents: 800,
    requirements: ["A ChatGPT account without an active paid plan — or choose a new ready account"],
    faqs: [],
    related: ["google-ai-pro", "perplexity-pro", "canva-pro"],
  }),
  product({
    id: "p_li",
    slug: "linkedin-premium-career",
    title: "LinkedIn Premium Career",
    brand: "LinkedIn Premium",
    category: "productivity",
    tagline: "InMail, who viewed your profile, applicant insights and LinkedIn Learning — on your own LinkedIn.",
    description: [
      "LinkedIn Premium Career: InMail credits, see who viewed your profile, compare yourself with other applicants, AI writing help and LinkedIn Learning courses.",
      "Set up on your own LinkedIn account by our team. Your profile and connections are untouched.",
    ],
    art: { from: "#0a66c2", to: "#04213f", ink: "#ffffff" },
    availability: NOT_CN_RU,
    plans: [plan("li-1", 1), plan("li-3", 3)],
    officialMonthlyCents: 3999,
    requirements: ["A LinkedIn account without an active Premium plan"],
    faqs: [],
    related: ["canva-pro", "microsoft-365-personal"],
  }),
];
