import type { Metadata } from "next";
import Link from "next/link";
import { VsForm } from "@/components/Versus";
import { LOGIN } from "@/lib/versus";

const title = "Compare two GitHub profiles · GitHub Unwrapped";
const description = "Put two GitHub profiles head to head: stars, streaks, contributions, repos and more. Free, no login.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/vs" },
  openGraph: { title, description, url: "/vs", siteName: "GitHub Unwrapped", type: "website" },
};

export default async function Page({ searchParams }: { searchParams: Promise<{ a?: string }> }) {
  const { a = "" } = await searchParams;
  return (
    <main className="page vs">
      <Link href="/" className="back">← GitHub Unwrapped</Link>
      <p className="kicker">Head to head</p>
      <h1>Two profiles. One winner.</h1>
      <p className="lede">Type two GitHub usernames and see who comes out ahead.</p>
      <VsForm a={LOGIN.test(a) ? a : ""} />
    </main>
  );
}
