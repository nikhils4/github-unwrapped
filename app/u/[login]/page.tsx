import type { Metadata } from "next";
import Unwrapped from "@/components/Unwrapped";
import { loadStory } from "@/lib/server/story";
import { summaryTiles } from "@/lib/stats";

/* One shareable page per person: /u/torvalds. Rebuilt at most once an hour. */
export const revalidate = 3600;
export const generateStaticParams = async () => [];

type Props = { params: Promise<{ login: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { login } = await params;
  const r = await loadStory(login);
  if (r.state === "missing") return { title: "No one by that name · GitHub Unwrapped", robots: { index: false } };
  if (r.state === "unknown") return { title: `@${login} · GitHub Unwrapped`, alternates: { canonical: `/u/${login.toLowerCase()}` } };
  const s = r.stats;
  const facts = summaryTiles(s).slice(1).map(([v, l]) => `${v} ${l.toLowerCase()}`).join(", ");
  const title = `@${s.login} is ${s.type.title} · GitHub Unwrapped`;
  const card = `/u/${s.login.toLowerCase()}/card`;
  const description = `${s.name}'s GitHub Wrapped: ${facts}. ${s.type.line} See the full story, then get yours.`;
  return {
    title,
    description,
    alternates: { canonical: `/u/${s.login.toLowerCase()}` },
    openGraph: { title, description, url: `/u/${s.login.toLowerCase()}`, type: "profile", siteName: "GitHub Unwrapped", images: [{ url: card, width: 1200, height: 630, alt: title }] },
    twitter: { card: "summary_large_image", title, description, images: [card] },
  };
}

export default async function Page({ params }: Props) {
  const { login } = await params;
  const r = await loadStory(login);
  if (r.state !== "ok") return <Unwrapped preset={login} missing={r.state === "missing"} />;
  const s = r.stats;

  return (
    <Unwrapped preset={s.login} initial={r.raw}>
      {/* What search engines and people on slow connections see before the story opens. */}
      <main className="summary">
        <img src={s.avatar} alt="" width={96} height={96} />
        <p className="kicker">@{s.login} is</p>
        <h1>{s.type.title}</h1>
        <p className="lede">{s.type.line}</p>
        <ul>
          {summaryTiles(s).map(([v, l]) => <li key={l}><b>{v}</b> {l}</li>)}
        </ul>
        <p className="msg busy">Opening {s.name.split(" ")[0]}'s GitHub Wrapped</p>
      </main>
    </Unwrapped>
  );
}
