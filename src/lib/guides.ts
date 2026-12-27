/*
 * Help articles at /guides. A guide is a draft until the owner has read it: while `approved` is
 * false it has no page (404), no links and no sitemap entry. To publish one, set `approved: true`.
 * To read drafts in the browser on your own computer, start the site with GUIDE_DRAFTS=1.
 */

export interface GuideSection {
  heading: string;
  body?: string[];
  /** Numbered steps. */
  steps?: string[];
  points?: string[];
  /** The first row is the header, and the first cell of each row names it. */
  table?: string[][];
}

export interface Guide {
  slug: string;
  title: string;
  /** Search title; " | <Store>" is added after it. */
  seoTitle: string;
  description: string;
  published: string;
  updated: string;
  approved: boolean;
  /** Slugs of the products this guide helps with; they link back to it. */
  products: string[];
  intro: string;
  sections: GuideSection[];
  /** Official pages every fact was checked on. */
  sources: { label: string; url: string }[];
}

export const guides: Guide[] = [
  {
    slug: "google-backup-codes",
    title: "How to find your Google backup codes",
    seoTitle: "How to Find Your Google Backup Codes",
    description: "Where to find, download and replace Google backup codes, how to sign in with one, and how to keep the rest of your codes safe.",
    published: "2026-12-27",
    updated: "2026-12-27",
    approved: false,
    products: ["youtube-premium", "youtube-music-premium", "google-ai-pro"],
    intro: "A backup code is a one-time code that replaces the text message or app prompt when you sign in to Google. It helps when your phone is lost, switched off or not with you.",
    sections: [
      {
        heading: "Before you start",
        points: [
          "Backup codes only exist when 2-Step Verification is on for your account.",
          "Accounts in Google's Advanced Protection Program can't download them.",
          "A set has 10 codes. Each code has 8 digits and works once.",
        ],
      },
      {
        heading: "Find or create your codes",
        steps: [
          "Go to your Google Account at myaccount.google.com.",
          "Open “Security & sign-in”.",
          "Under “How you sign in to Google”, choose “2-Step Verification”. Google may ask you to sign in again.",
          "Under “Backup codes”, choose “Continue”.",
          "Choose “Get backup codes”. You can then download or print them.",
        ],
      },
      {
        heading: "Sign in with a backup code",
        steps: ["Enter your email and password as usual.", "Choose “Try another way”.", "Choose the option to enter an 8-digit backup code.", "Type a code you haven't used before."],
      },
      {
        heading: "Lost your codes, or think someone has seen them?",
        body: ["Open the same “Backup codes” page and choose “Refresh”. You get 10 new codes, and every old one stops working at once. If you downloaded your codes to a computer before, look for a file called Backup-codes-username.txt, with your own username in the name."],
      },
      {
        heading: "Should you share a backup code?",
        body: [
          "Google's advice is not to share backup codes with anyone. A code together with your password lets someone into your account, so treat it like a key.",
          "If you ask us to set up a plan on your own account, checkout asks for one unused code so that our team can sign in. If you would rather not share a password or code, choose “Give me a new ready account” instead.",
          "If you do share one, change your password when we finish, then refresh your backup codes so that none of the old set works.",
        ],
      },
    ],
    sources: [{ label: "Google Account Help: Sign in with backup codes", url: "https://support.google.com/accounts/answer/1187538?hl=en" }],
  },
  {
    slug: "spotify-individual-duo-or-family",
    title: "Spotify Individual, Duo or Family: which one do you need?",
    seoTitle: "Spotify Individual, Duo or Family: Which to Pick",
    description: "How Spotify's Individual, Duo and Family plans differ: number of accounts, the same-address rule, audiobooks and who each plan suits.",
    published: "2026-12-27",
    updated: "2026-12-27",
    approved: false,
    products: ["spotify-premium"],
    intro: "The three plans give you the same kind of ad-free music. The real difference is how many people are on the plan, and whether they live together.",
    sections: [
      {
        heading: "The plans side by side",
        table: [
          ["", "Individual", "Duo", "Family"],
          ["Premium accounts", "1", "2", "Up to 6"],
          ["Same address needed", "No", "Yes", "Yes"],
          ["Own login for each person", "Yes", "Yes", "Yes"],
          ["Who pays", "You", "The plan manager", "The plan manager"],
        ],
      },
      {
        heading: "Choose Individual if you listen alone",
        body: ["You get one Premium account with no address checks and nobody else to manage. It is also the simple choice when the people you would share with live somewhere else."],
      },
      {
        heading: "Choose Duo if there are two of you at one address",
        body: ["Duo is made for two people who live together. Each person keeps a separate account. The second person joins by invite and has to enter the same address as the plan manager."],
      },
      {
        heading: "Choose Family for three to six people in one home",
        body: ["Everyone keeps their own account, playlists and recommendations, and other members can't see what you play. The plan manager can also create managed accounts for young listeners."],
      },
      {
        heading: "Limits to know first",
        points: [
          "On Duo and Family, a member can switch plans only once every 12 months.",
          "The plan manager of a Duo plan can't be changed after it is created.",
          "Where audiobook hours are included, only the plan manager gets them on Duo and Family.",
          "Plan names and features differ by country. In India, for example, Spotify calls its main plan Premium Standard and also sells Premium Platinum.",
        ],
      },
      {
        heading: "What we sell",
        body: ["We sell the plan for one person. It can't be added to an account that is already part of a Duo or Family plan, so leave that plan first or use another account."],
      },
    ],
    sources: [
      { label: "Spotify Support: Premium Individual", url: "https://support.spotify.com/us/article/premium-individual/" },
      { label: "Spotify Support: Duo plan", url: "https://support.spotify.com/us/article/duo-plan/" },
      { label: "Spotify Support: Family plan", url: "https://support.spotify.com/us/article/family-plan/" },
      { label: "Spotify Premium plans (United States)", url: "https://www.spotify.com/us/premium/" },
      { label: "Spotify Premium plans (India)", url: "https://www.spotify.com/in-en/premium/" },
    ],
  },
  {
    slug: "youtube-premium-or-youtube-music-premium",
    title: "YouTube Premium or YouTube Music Premium: what is the difference?",
    seoTitle: "YouTube Premium vs YouTube Music Premium",
    description: "YouTube Premium covers videos and music. YouTube Music Premium covers the music app only. See what each one includes and which to choose.",
    published: "2026-12-27",
    updated: "2026-12-27",
    approved: false,
    products: ["youtube-premium", "youtube-music-premium"],
    intro: "YouTube Premium includes everything in YouTube Music Premium, and adds the main YouTube app. So the question is simple: do you want ad-free videos too, or only music?",
    sections: [
      {
        heading: "What each one includes",
        table: [
          ["", "YouTube Premium", "YouTube Music Premium"],
          ["Ad-free music in YouTube Music", "Yes", "Yes"],
          ["Music with the screen off", "Yes", "Yes"],
          ["Music downloads", "Yes", "Yes"],
          ["Ad-free videos on YouTube", "Yes", "No"],
          ["YouTube videos with the screen off", "Yes", "No"],
          ["YouTube video downloads", "Yes", "No"],
        ],
      },
      {
        heading: "Choose YouTube Premium if you watch videos",
        body: ["It removes the ads that YouTube shows before and during videos, including on supported smart TVs and game consoles. You also get the YouTube Music app without ads, so there is no need to buy both."],
      },
      {
        heading: "Choose YouTube Music Premium if you only want music",
        body: ["It costs less and covers the YouTube Music app. Videos in the main YouTube app still show ads."],
      },
      {
        heading: "What neither plan removes",
        points: [
          "Promotions that creators put inside their own videos and podcasts can still appear.",
          "Ads can still appear on Primetime Channels and during some live events, such as sport.",
          "YouTube Music Premium members may still hear ads on podcasts.",
        ],
      },
      {
        heading: "What about YouTube Premium Lite?",
        body: ["YouTube also has a cheaper plan called Premium Lite in some countries. Most videos are ad-free, but ads can still show on music content and Shorts, and when you search or browse. It doesn't include YouTube Music Premium. We don't sell Premium Lite on its own."],
      },
    ],
    sources: [
      { label: "YouTube Help: Use your YouTube Premium benefits", url: "https://support.google.com/youtube/answer/6308116?hl=en" },
      { label: "YouTube Music Help: YouTube Music Premium benefits", url: "https://support.google.com/youtubemusic/answer/9266556?hl=en" },
      { label: "YouTube Help: Premium Lite", url: "https://support.google.com/youtube/answer/15968883?hl=en" },
    ],
  },
  {
    slug: "netflix-standard-or-premium",
    title: "Netflix Standard or Premium: which plan fits you?",
    seoTitle: "Netflix Standard or Premium: Which Plan Fits You?",
    description: "Compare Netflix Standard and Premium: Full HD or 4K, two screens or four, downloads and sound. Find out when the bigger plan is worth it.",
    published: "2026-12-27",
    updated: "2026-12-27",
    approved: false,
    products: ["netflix-standard", "netflix-premium"],
    intro: "Both plans have the same ad-free films and series. You pay more for Premium to get a sharper picture, more screens at once and better sound.",
    sections: [
      {
        heading: "Standard and Premium side by side",
        table: [
          ["", "Standard", "Premium"],
          ["Picture", "1080p (Full HD)", "4K (Ultra HD) and HDR"],
          ["Watch at the same time", "2 devices", "4 devices"],
          ["Download on", "2 devices", "6 devices"],
          ["Netflix spatial audio", "No", "Yes"],
        ],
      },
      {
        heading: "Choose Standard for one or two people",
        body: ["Full HD looks good on phones, tablets, laptops and many TVs. If no more than two people in your home watch at the same moment, Standard does the job for less."],
      },
      {
        heading: "Choose Premium for a 4K TV or a busy home",
        body: ["Premium makes sense when you own a 4K TV, or when three or four people watch at once. Without a 4K screen, the extra screens and downloads are the main reason to pay more."],
      },
      {
        heading: "Rules that apply to both",
        points: [
          "A Netflix account is for one household: the people and devices at the place where you live. More screens doesn't change that.",
          "People outside your household can sometimes be added as extra members. This depends on your country and how you pay.",
          "The films and series you can watch depend on the country you are in.",
        ],
      },
    ],
    sources: [{ label: "Netflix Help Center: Plans and Pricing", url: "https://help.netflix.com/en/node/24926" }],
  },
];

/** True only on a developer's own computer, never on the live site. */
export const showDrafts = () => process.env.GUIDE_DRAFTS === "1" && !process.env.VERCEL;

/** The guides visitors may see. */
export function publicGuides(): Guide[] {
  return guides.filter((g) => g.approved || showDrafts());
}

export function getGuide(slug: string): Guide | undefined {
  return publicGuides().find((g) => g.slug === slug);
}

export function guidesForProduct(slug: string): Guide[] {
  return publicGuides().filter((g) => g.products.includes(slug));
}
