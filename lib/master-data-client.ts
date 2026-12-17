// Client-side cache for /api/master-data so dropdowns open instantly after the first load.
// Returns a normal Response, so existing `response.ok` / `response.json()` code keeps working.
const KEY = 'mtc_master_data_v2';
const TTL_MS = 10 * 60 * 1000;

let inflight: Promise<Response> | null = null;

export function fetchMasterDataCached(): Promise<Response> {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (raw) {
      const { at, body } = JSON.parse(raw) as { at: number; body: string };
      if (Date.now() - at < TTL_MS) {
        return Promise.resolve(new Response(body, { status: 200, headers: { 'Content-Type': 'application/json' } }));
      }
    }
  } catch { /* ignore corrupt cache */ }

  if (!inflight) {
    inflight = fetch('/api/master-data')
      .then(async (res) => {
        if (res.ok) {
          const body = await res.clone().text();
          try { sessionStorage.setItem(KEY, JSON.stringify({ at: Date.now(), body })); } catch { /* quota */ }
        }
        return res;
      })
      .finally(() => { inflight = null; });
  }
  return inflight.then((r) => r.clone());
}
