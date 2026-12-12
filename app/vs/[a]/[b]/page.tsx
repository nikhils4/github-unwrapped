import type { Metadata } from "next";
import Link from "next/link";
import Versus, { VsForm } from "@/components/Versus";
import { loadStory } from "@/lib/server/story";
import { duel } from "@/lib/versus";

/* Two profiles side by side: /vs/torvalds/gaearon. Rebuilt at most once an hour. */
export const revalidate = 3600;
export const generateStaticParams = async () => [];

type Props = { params: Promise<{ a: string; b: string }> };

async function load(params: Props["params"]) {
  const { a, b } = await params;
  const [x, y] = await Promise.all([loadStory(a), loadStory(b)]);
  return { a, b, x, y, d: x.state === "ok" && y.state === "ok" && x.stats.id !== y.stats.id ? duel(x, y) : null };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { a, b, d } = await load(params);
  if (!d) return { title: `@${a} vs @${b} · GitHub Unwrapped`, robots: { index: false } };
  const [sa, sb] = d.score;
  const title = `@${d.a.login} vs @${d.b.login} · GitHub Unwrapped`;
  const description = `${d.a.name} against ${d.b.name} on GitHub: ${sa} to ${sb}. ${d.rows.map((r) => `${r.label}: ${r.a} vs ${r.b}`).slice(1, 4).join(". ")}.`;
  const url = `/vs/${d.a.login.toLowerCase()}/${d.b.login.toLowerCase()}`;
  return { title, description, alternates: { canonical: url }, openGraph: { title, description, url, siteName: "GitHub Unwrapped", type: "website" }, twitter: { card: "summary_large_image", title, description } };
}

export default async function Page({ params }: Props) {
  const { a, b, x, y, d } = await load(params);
  if (d) return <Versus d={d} />;
  const missing = [x.state === "missing" ? a : "", y.state === "missing" ? b : ""].filter(Boolean);
  return (
    <main className="page vs">
      <Link href="/" className="back">← GitHub Unwrapped</Link>
      <p className="kicker">Head to head</p>
      <h1>{missing.length ? `No one on GitHub is called ${missing.map((m) => "@" + m).join(" or ")}.` : a.toLowerCase() === b.toLowerCase() ? "Pick two different people." : "Could not read those profiles just now."}</h1>
      <p className="lede">Try again with two usernames.</p>
      <VsForm a={x.state === "ok" ? a : ""} b={y.state === "ok" ? b : ""} />
    </main>
  );
}
