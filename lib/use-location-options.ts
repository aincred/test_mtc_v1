"use client";
// Block-wise ICDS project + Anganwadi options for Register Child / Edit Child.
// Lists are kept in browser memory (5 min), so a block already loaded opens with no request.
import { useCallback, useEffect, useState } from "react";

type Option = { id: number | string; name: string };
type ProjectOption = Option & { blockId?: number | string | null; districtId?: number | string | null };
type AwdResponse = { items: Option[]; needsIcds?: boolean };

const TTL_MS = 5 * 60_000;
const cache = new Map<string, { at: number; data: AwdResponse }>();
const inflight = new Map<string, Promise<void>>();

const urlFor = (blockId: string) => `/api/anganwadis?blockId=${encodeURIComponent(blockId)}`;

function peek(url: string): AwdResponse | undefined {
  const hit = cache.get(url);
  return hit && Date.now() - hit.at < TTL_MS ? hit.data : undefined;
}

function load(url: string): Promise<void> {
  if (peek(url)) return Promise.resolve();
  let p = inflight.get(url);
  if (!p) {
    p = fetch(url, { signal: AbortSignal.timeout(20_000) })
      .then(async (r) => {
        if (!r.ok) throw new Error("Failed to load anganwadi centres");
        cache.set(url, { at: Date.now(), data: (await r.json()) as AwdResponse });
      })
      .finally(() => inflight.delete(url));
    inflight.set(url, p);
  }
  return p;
}

export function useAnganwadiOptions(block: string, icdsProject: string) {
  const [, setVersion] = useState(0);
  const [failedUrl, setFailedUrl] = useState("");
  const [attempt, setAttempt] = useState(0);

  const base = block ? urlFor(block) : "";
  // ICDS project is sent only when the database cannot list centres by block.
  const url = base && icdsProject && peek(base)?.needsIcds ? `${base}&icdsId=${encodeURIComponent(icdsProject)}` : base;
  const data = url ? peek(url) : undefined;
  const hasData = !!data;

  useEffect(() => {
    if (!url || hasData) return;
    let active = true;
    setFailedUrl("");
    load(url)
      .then(() => { if (active) setVersion((v) => v + 1); })
      .catch(() => { if (active) setFailedUrl(url); });
    return () => { active = false; };
  }, [url, hasData, attempt]);

  const failed = !!url && !data && failedUrl === url;
  const retry = useCallback(() => { setFailedUrl(""); setAttempt((a) => a + 1); }, []);

  return {
    options: data?.items ?? [],
    needsIcds: !!data?.needsIcds,
    loading: !!url && !data && !failed,
    failed,
    retry,
  };
}

/** Loads the centre lists of a district's blocks in the background, one at a time. */
export function usePrefetchAnganwadis(blockIds: string) {
  useEffect(() => {
    let active = true;
    (async () => {
      for (const id of blockIds ? blockIds.split(",") : []) {
        if (!active) return;
        await load(urlFor(id)).catch(() => { /* loaded again when the block is chosen */ });
      }
    })();
    return () => { active = false; };
  }, [blockIds]);
}

/** Projects of the chosen block; if none are mapped to it, the district's projects. */
export function icdsForBlock<T extends ProjectOption>(projects: T[], district: string, block: string, selected: string): T[] {
  const byBlock = projects.filter((p) => p.blockId != null && String(p.blockId) === block);
  const byDistrict = projects.filter((p) => p.districtId != null && String(p.districtId) === district);
  const list = byBlock.length ? byBlock : byDistrict.length ? byDistrict : projects;
  // Keep the value already saved on a record visible while editing.
  const saved = selected ? projects.find((p) => String(p.id) === selected) : undefined;
  return saved && !list.includes(saved) ? [saved, ...list] : list;
}
