export type LeadAttribution = {
  source: string;
  campaign: string;
  creative: string;
  channel: "Form";
  landing_page: string;
  referrer: string;
  utm_source: string;
  utm_medium: string;
  utm_campaign: string;
  utm_content: string;
  utm_term: string;
  gclid: string;
  fbclid: string;
};

type CampaignTouch = Omit<LeadAttribution, "channel" | "landing_page" | "referrer">;
const STORAGE_KEY = "birthwave_prenatal_yoga_first_touch_v1";
const TRACKING_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "gclid", "fbclid"] as const;
const SOURCE_MAP: Record<string, string> = {
  fb: "facebook.com", ig: "instagram.com", insta: "instagram.com", meta: "facebook.com",
  yt: "youtube.com", li: "linkedin.com", tw: "twitter.com", x: "twitter.com",
  gads: "google.com", google: "google.com", googleads: "google.com",
};

const isDirect = (source: string) => !source || source === "direct" || source.includes("localhost") || source.includes("127.0.0.1");

function resolveTouch(): CampaignTouch {
  const params = new URLSearchParams(window.location.search);
  let utm_source = params.get("utm_source") || "";
  if (utm_source) utm_source = SOURCE_MAP[utm_source.toLowerCase()] || utm_source;
  else if (params.has("gclid")) utm_source = "google.com";
  else if (params.has("fbclid")) utm_source = "facebook.com";
  else if (document.referrer) {
    try { utm_source = new URL(document.referrer).hostname.replace(/^www\./, ""); }
    catch { utm_source = "direct"; }
  } else utm_source = "direct";

  const direct = isDirect(utm_source.toLowerCase());
  const utm_medium = direct ? "none" : params.get("utm_medium") || (params.has("gclid") ? "cpc" : params.has("fbclid") ? "paid-social" : "referral");
  const utm_campaign = direct ? "none" : params.get("utm_campaign") || "none";
  const utm_content = direct ? "none" : params.get("utm_content") || "none";
  const utm_term = direct ? "none" : params.get("utm_term") || "none";
  const labelSource = direct ? "Direct" : utm_source.toLowerCase().includes("google") ? "Google" : /facebook|instagram/i.test(utm_source) ? "Meta" : utm_source;
  return {
    source: labelSource, campaign: utm_campaign, creative: utm_content,
    utm_source: direct ? "direct" : utm_source, utm_medium, utm_campaign, utm_content, utm_term,
    gclid: params.get("gclid") || "", fbclid: params.get("fbclid") || "",
  };
}

function readTouch(): CampaignTouch | null {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (!saved) return null;
    const parsed = JSON.parse(saved) as Partial<CampaignTouch>;
    return typeof parsed.utm_source === "string" ? parsed as CampaignTouch : null;
  } catch { return null; }
}

/** Keep campaign attribution across pages and visits; new campaign links replace the saved touch. */
export function ensureFirstTouchCaptured() {
  if (typeof window === "undefined") return;
  const params = new URLSearchParams(window.location.search);
  if (!readTouch() || TRACKING_KEYS.some((key) => params.has(key))) {
    try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(resolveTouch())); } catch { /* Storage can be disabled. */ }
  }
}

export function getLeadAttribution(): LeadAttribution {
  if (typeof window === "undefined") {
    return { source: "Direct", campaign: "none", creative: "none", channel: "Form", landing_page: "/", referrer: "", utm_source: "direct", utm_medium: "none", utm_campaign: "none", utm_content: "none", utm_term: "none", gclid: "", fbclid: "" };
  }
  const touch = readTouch() || resolveTouch();
  return { ...touch, channel: "Form", landing_page: window.location.pathname, referrer: document.referrer || "" };
}
