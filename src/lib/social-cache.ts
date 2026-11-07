import type { SocialPost } from "./social.functions";

export interface SourceSnapshot { source: string; ok: boolean; posts: SocialPost[]; updatedAt: string | null; stale: boolean }
export interface SourceResult { source: string; ok: boolean; posts: SocialPost[] }

/** Merge a fetch into the per-source cache: failures keep the last good posts, flagged stale. */
export function mergeSources(prev: Record<string, SourceSnapshot>, results: SourceResult[], fetchedAt: string): Record<string, SourceSnapshot> {
  const next = { ...prev };
  for (const r of results) {
    const old = prev[r.source];
    next[r.source] = r.ok
      ? { source: r.source, ok: true, posts: r.posts, updatedAt: fetchedAt, stale: false }
      : { source: r.source, ok: false, posts: old?.posts ?? [], updatedAt: old?.updatedAt ?? null, stale: !!old?.posts.length };
  }
  return next;
}
