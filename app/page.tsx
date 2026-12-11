import Unwrapped from "@/components/Unwrapped";
import { FAQ } from "@/lib/faq";
import { AUTHOR, AUTHOR_URL, SITE_URL } from "@/lib/site";

const structured = [
  {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: "GitHub Unwrapped",
    alternateName: ["GitHub Wrapped", "Git Unwrapped"],
    url: SITE_URL,
    applicationCategory: "DeveloperApplication",
    operatingSystem: "Any",
    description: "A free GitHub Wrapped for any public profile, played as an animated story. No login.",
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    author: { "@type": "Person", name: AUTHOR, url: AUTHOR_URL },
  },
  {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: FAQ.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
  },
];

export default function Page() {
  return (
    <>
      {/* One tag per item. Safari and some extensions read these and expect a single object, not a list. */}
      {structured.map((item) => (
        <script key={item["@type"]} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(item) }} />
      ))}
      <Unwrapped />
    </>
  );
}
