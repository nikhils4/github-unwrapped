/*
 * Who backs this project, shown at the top of the home page and in the footer.
 * Only real backing goes here: a company that accepted the project into its
 * open source program, or one that sponsors it. Using a free tier does not count.
 *
 * Netlify is listed as "Powered by" because its open source program requires
 * that link on the main page before it will review an application. Once a
 * program accepts the project, set its `accepted` to true: the label becomes
 * "Supported by", and Sentry's card appears.
 * Logo shapes from Simple Icons (CC0), drawn in a 24 x 24 box.
 */
import { createElement } from "react";

export interface Backer { name: string; role: string; href: string; path: string; /** The logo's drawing box, when it is not 24 x 24. */ box?: string; /** A full-colour logo file, used in place of the drawn path. */ img?: string; /** The company's own logo colour. Shown on a light chip so it reads as their logo. */ color: string }

export const POSTHOG_KEY = process.env.NEXT_PUBLIC_POSTHOG_KEY || "";
export const POSTHOG_HOST = process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://us.i.posthog.com";

const PROGRAMS: (Omit<Backer, "role"> & { accepted: boolean; before?: string; /** Label to use in place of "Supported by". */ as?: string })[] = [
  { accepted: false, before: "Powered by", name: "Netlify", color: "#00C7B7", href: "https://www.netlify.com", path: "m9.793 12.405 10.299 3.13c.347.106.561.053.775-.161l2.943-2.916a.616.616 0 0 0 0-.91l-2.943-2.915c-.214-.214-.428-.268-.776-.161l-10.298 3.13c-.428.133-.428.668 0 .802m-1.846 1.391L7.92 19.36c0 .562.107.855.374 1.123l3.29 3.316c.268.268.589.268.83 0l2.835-2.835c.268-.267.268-.562 0-.83l-6.607-6.606c-.294-.295-.695-.134-.695.267m0-3.585c-.027.402.401.562.696.268l6.607-6.607c.267-.268.267-.589 0-.83L12.415.18c-.24-.24-.562-.24-.83 0l-3.29 3.317c-.267.267-.374.481-.374.83zm-4.092 5.03c-.268.268-.562.268-.83 0L.19 12.405c-.267-.24-.267-.562 0-.83L3.025 8.74c.268-.267.562-.267.83 0l2.835 2.835c.267.268.267.589 0 .83z" },
  // Dec 11, 2026: Sentry support confirmed the organization is on their sponsored plan.
  { accepted: true, as: "Sponsored by", name: "Sentry", color: "#362D59", href: "https://sentry.io", path: "M13.91 2.505c-.873-1.448-2.972-1.448-3.844 0L6.904 7.92a15.478 15.478 0 0 1 8.53 12.811h-2.221A13.301 13.301 0 0 0 5.784 9.814l-2.926 5.06a7.65 7.65 0 0 1 4.435 5.848H2.194a.365.365 0 0 1-.298-.534l1.413-2.402a5.16 5.16 0 0 0-1.614-.913L.296 19.275a2.182 2.182 0 0 0 .812 2.999 2.24 2.24 0 0 0 1.086.288h6.983a9.322 9.322 0 0 0-3.845-8.318l1.11-1.922a11.47 11.47 0 0 1 4.95 10.24h5.915a17.242 17.242 0 0 0-7.885-15.28l2.244-3.845a.37.37 0 0 1 .504-.13c.255.14 9.75 16.708 9.928 16.9a.365.365 0 0 1-.327.543h-2.287c.029.612.029 1.223 0 1.831h2.297a2.206 2.206 0 0 0 1.922-3.31z" },
  // Dec 11, 2026: ChainPatrol pays for the domain. Logo file is their own site icon.
  { accepted: true, as: "Sponsored by", name: "ChainPatrol", color: "#6022DC", href: "https://chainpatrol.com", img: "/backers/chainpatrol.svg", path: "" },
  // Dec 14, 2026: the repo is in Greptile for Open Source (free code review). Logo file is their own brand mark.
  { accepted: true, as: "Sponsored by", name: "Greptile", color: "#12B877", href: "https://www.greptile.com", img: "/backers/greptile.svg", path: "" },
];

export const BACKERS: Backer[] = PROGRAMS.filter((p) => p.accepted || p.before).map(({ accepted, before, as, ...p }) => ({ ...p, role: accepted ? as || "Supported by" : before! }));

/** A backer's logo: their own file when there is one, otherwise the shape in their colour. */
export function BackerLogo({ b }: { b: Backer }) {
  if (b.img) return createElement("img", { src: b.img, alt: "", loading: "eager", decoding: "async" });
  return createElement("svg", { viewBox: b.box || "0 0 24 24", "aria-hidden": true }, createElement("path", { d: b.path }));
}
