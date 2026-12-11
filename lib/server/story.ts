import { cache } from "react";
import type { Raw } from "@/lib/github";
import { compute, type Stats } from "@/lib/stats";
import { NotFound, getProfile } from "./profile";

export type Loaded = { state: "ok"; raw: Raw; stats: Stats } | { state: "missing" } | { state: "unknown" };

/** One person's data and facts for a server-rendered page. "unknown" means: let the browser try. */
export const loadStory = cache(async (login: string): Promise<Loaded> => {
  const token = process.env.GITHUB_TOKEN;
  if (!/^[a-z\d][a-z\d-]{0,38}$/i.test(login)) return { state: "missing" };
  if (!token) return { state: "unknown" };
  try {
    const raw = await getProfile(token, login);
    return { state: "ok", raw, stats: compute(raw) };
  } catch (e) {
    return { state: e instanceof NotFound ? "missing" : "unknown" };
  }
});
