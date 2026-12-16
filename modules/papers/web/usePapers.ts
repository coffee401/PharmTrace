import { useCallback, useEffect, useRef, useState } from "react";
import { readJson, writeRaw } from "../../../apps/web/app/lib/browser-storage";
import { queryParams, unique, type Filters, type Page } from "../library";

const key = "pharmtrace.cache.v1";
type Cached = { query: string; page: Page };
function cached(): Cached[] {
  const raw = readJson(key);
  return Array.isArray(raw)
    ? raw.filter((item) => typeof item?.query === "string" && Array.isArray(item?.page?.papers))
    : [];
}
export function usePapers(f: Filters, active: boolean) {
  const [page, setPage] = useState<Page>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [stale, setStale] = useState(false);
  const [retry, setRetry] = useState(0);
  const request = useRef<AbortController | null>(null);
  const current = queryParams(f).toString();
  const load = useCallback(
    async (previous?: Page, force = false) => {
      request.current?.abort();
      const controller = new AbortController();
      request.current = controller;
      setBusy(true);
      setError("");
      const params = new URLSearchParams(current);
      if (previous?.nextCursor) {
        params.set("cursor", previous.nextCursor);
        params.set("source", previous.source);
      } else {
        const last = cached().find((row) => row.query === current);
        setPage(last?.page);
        setStale(!!last);
      }
      try {
        const response = await fetch("/api/papers?" + params.toString(), {
          signal: controller.signal,
          headers: force ? { "X-PharmTrace-Refresh": "1" } : {},
        });
        const data = (await response.json()) as Page & { error?: string };
        if (!response.ok || !Array.isArray(data.papers)) throw Error(data.error || "数据源未能返回题录，请稍后重试。");
        if (controller.signal.aborted) return;
        if (!previous) {
          const history = [{ query: current, page: data }, ...cached().filter((row) => row.query !== current)].slice(
            0,
            4,
          );
          writeRaw(key, JSON.stringify(history));
        }
        setPage({ ...data, papers: unique([...(previous?.papers || []), ...data.papers]) });
        setStale(false);
      } catch (err) {
        if (!controller.signal.aborted)
          setError(err instanceof Error && !(err instanceof TypeError) ? err.message : "暂时无法连接本机文献服务。");
      } finally {
        if (!controller.signal.aborted) setBusy(false);
      }
    },
    [current],
  );
  useEffect(() => {
    if (active) void load(undefined, retry > 0);
    return () => request.current?.abort();
  }, [load, active, retry]);
  return { page, busy, error, stale, refresh: () => setRetry((n) => n + 1), more: () => load(page) };
}
