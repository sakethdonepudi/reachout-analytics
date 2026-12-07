/**
 * Client view policy. The policy is stored on the user record and resolved on
 * the server for every page and API request, so a locked payload never reaches
 * the browser.
 */
export type ViewPolicy = "full" | "ka-client";

/** How much of the social media section a policy may see. */
export type SocialScope = "full" | "partial" | "locked";

export type SectionLocks = {
  profile: boolean;
  swing: boolean;
  map: boolean;
  seats: boolean;
  social: SocialScope;
};

const UNLOCKED: SectionLocks = {
  profile: false,
  swing: false,
  map: false,
  seats: false,
  social: "full",
};

/**
 * The Karnataka client can see the whole Karnataka and Tamil Nadu dashboards.
 * Andhra Pradesh keeps the opinion and exit polls, while the post poll keeps
 * only its month row, party cards and the social reach headline. Telangana
 * keeps the header, period cards and party cards only.
 */
export function sectionLocksFor(slug: string, view: string, policy: ViewPolicy): SectionLocks {
  if (policy !== "ka-client") return UNLOCKED;
  if (slug === "andhra-pradesh-2024") {
    const postPoll = view === "rd";
    return {
      profile: postPoll,
      swing: postPoll,
      map: postPoll,
      seats: postPoll,
      social: "partial",
    };
  }
  if (slug === "tamil-nadu") return { ...UNLOCKED, social: "locked" };
  if (slug === "telangana") {
    return { profile: true, swing: true, map: true, seats: true, social: "locked" };
  }
  return UNLOCKED;
}

/** A short, section-specific line shown under the shared lock message. */
export function lockDetail(section: "profile" | "swing" | "map" | "seats" | "social" | "social-card" | "campaigns"): string {
  switch (section) {
    case "profile":
      return "Voter profile is not included in this account.";
    case "swing":
      return "Swing analysis is not included in this account.";
    case "map":
      return "The constituency map is not included in this account.";
    case "seats":
      return "The seat projection is not included in this account.";
    case "campaigns":
      return "Campaign detail is not included in this account.";
    case "social-card":
      return "Social media is not included in this account.";
    default:
      return "Social media is not included in this account.";
  }
}

/** True when a policy is allowed to receive the given view at all. */
export function canOpenSocial(slug: string, view: string, policy: ViewPolicy): boolean {
  return sectionLocksFor(slug, view, policy).social !== "locked";
}
