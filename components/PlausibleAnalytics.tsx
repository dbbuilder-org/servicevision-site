import Script from "next/script";

// The group's self-hosted, cookieless Plausible (gtm-bible OPERATIONS-STACK.md, L2). No cookies, so no consent
// banner. Loads only when NEXT_PUBLIC_PLAUSIBLE_DOMAIN is set, so previews and local runs aren't counted.
const PLAUSIBLE_DOMAIN = process.env.NEXT_PUBLIC_PLAUSIBLE_DOMAIN;

export default function PlausibleAnalytics() {
  if (!PLAUSIBLE_DOMAIN) return null;
  return (
    <Script
      defer
      data-domain={PLAUSIBLE_DOMAIN}
      src="https://analytics.servicevision.io/js/script.js"
      strategy="afterInteractive"
    />
  );
}
