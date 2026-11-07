import type { SocialPost } from "./social.functions";

export interface SourceSnapshot { source: string; ok: boolean; posts: SocialPost[]; updatedAt: string | null; stale: boolean }
export interface SourceResult { source: string; ok: boolean; posts: SocialPost[] }

/** Merge a fetch into the per-source cache: failures keep the last good posts, flagged stale. */
export function mergeSources(prev: Record<string, SourceSnapshot>, results: SourceResult[], fetchedAt: string): Record<string, SourceSnapshot> {
  const next = { ...prev };
  for (const r of results) {
    const old = prev[r.source];
    if (r.ok && r.posts.length > 0) {
      next[r.source] = { source: r.source, ok: true, posts: r.posts, updatedAt: fetchedAt, stale: false };
    } else {
      // Failure, or an OK reply with no posts: keep the last posts, stale until fresh posts arrive.
      const posts = old?.posts ?? [];
      next[r.source] = { source: r.source, ok: r.ok, posts, updatedAt: old?.updatedAt ?? (r.ok ? fetchedAt : null), stale: posts.length > 0 };
    }
  }
  return next;
}
