import { useEffect, useRef, useState } from "react";
import { SITE } from "@aihot/site";
import { readJson, writeRaw, isLocalStorageEvent } from "../../../apps/web/app/lib/browser-storage";
import { copyText } from "../../../apps/web/app/lib/clipboard";
import { type Paper } from "@aihot/contracts/papers";
import {
  bibtex,
  describe,
  digest,
  empty,
  exact,
  forSource,
  groupPapers,
  initial,
  isoDay,
  mergeBackup,
  paperKey,
  queryParams,
  ris,
  searchFor,
  sorts,
  sourceNames,
  topicName,
  types,
  type Filters,
  type Shelf,
  type Source,
  type Watch,
} from "../library";
import { Icon, Vesicle } from "./Art";
import { FilterBar } from "./Filters";
import { Dialog, Guide, PaperDialog, Result, download, uniqueSaved, type Action, type Panel } from "./Reader";
import { usePapers } from "./usePapers";
import {Timeline,TimeBar} from "./Timeline";
import "./papers.css";
import "./timeline.css";

const tabs = { search: "文献发现", brief: "文献简报", watch: "我的追踪", library: "我的文库" };
type Tab = keyof typeof tabs;
const storeKey = "pharmtrace.shelf.v1";
const dateLabel = (iso: string) =>
  new Date(iso).toLocaleString("zh-CN", {
    timeZone: "Asia/Shanghai",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
const getShelf = () => {
  try {
    const raw = readJson(storeKey);
    return raw ? mergeBackup(empty, raw) : empty;
  } catch {
    return empty;
  }
};
const scopeLabel = (f: Filters) =>
  exact(f.q) ? "编号直查" : f.scope === "field" ? (f.source === "crossref" ? "药剂学期刊" : "药剂学专题") : "全部学科";

export default function Explorer() {
  const [tab, setTab] = useState<Tab>("search");
  const [explore, setExplore] = useState(initial);
  const [summary, setSummary] = useState<Filters>({ ...initial, days: 7 });
  const [shelf, setShelf] = useState<Shelf>(empty);
  const [input, setInput] = useState("");
  const [local, setLocal] = useState("");
  const [compact, setCompact] = useState(false);
  const [unread, setUnread] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [guide, setGuide] = useState(false);
  const [panel, setPanel] = useState<Panel>();
  const [watchName, setWatchName] = useState<string>();
  const [watch, setWatch] = useState<Watch>();
  const [remove, setRemove] = useState<Watch>();
  const [message, setMessage] = useState("");
  const [storageError, setStorageError] = useState(false);
  const [noteOnly, setNoteOnly] = useState(false);
  const [newOnly, setNewOnly] = useState(false);
  const [selection, setSelection] = useState<string[]>([]);
  const searchBox = useRef<HTMLInputElement>(null);
  const upload = useRef<HTMLInputElement>(null);
  const [fullSite, setFullSite] = useState(false);
  const brief = tab === "brief",
    library = tab === "library",
    remote = brief || tab === "search";
  const f = brief ? summary : explore;
  const { page, busy, error, stale, more, refresh } = usePapers(f, remote);
  useEffect(() => {
    setFullSite(location.pathname === "/papers");
    setShelf(getShelf());
    setCompact(readJson("pharmtrace.compact") === true);
    const sync = (e: StorageEvent) => {
      if (isLocalStorageEvent(e) && (e.key === storeKey || !e.key)) setShelf(getShelf());
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobile(false);
      if (
        e.key === "/" &&
        !e.altKey &&
        !e.ctrlKey &&
        !e.metaKey &&
        !document.querySelector("dialog[open]") &&
        !(e.target as Element).closest("input,textarea,select")
      ) {
        e.preventDefault();
        searchBox.current?.focus();
      }
    };
    window.addEventListener("storage", sync);
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener("keydown", key);
    };
  }, []);
  useEffect(() => {
    if (message) {
      const t = setTimeout(() => setMessage(""), 2800);
      return () => clearTimeout(t);
    }
  }, [message]);

  function update(s: Shelf) {
    setShelf(s);
    const data = JSON.stringify({ ...s, version: 1 });
    let ok = writeRaw(storeKey, data);
    if (!ok) {
      writeRaw("pharmtrace.cache.v1", null);
      ok = writeRaw(storeKey, data);
    }
    setStorageError(!ok);
  }
  function nav(t: Tab) {
    setTab(t);
    setMobile(false);
    setUnread(false);
    setSelection([]);
    setNewOnly(false);
    if (t === "search") setInput(explore.q);
    if (t === "library") setLocal("");
    window.scrollTo(0, 0);
  }
  function apply(next: Filters) {
    if (brief) setSummary(next);
    else {
      setExplore(next);
      setInput(next.q);
      setWatch(undefined);
      setNewOnly(false);
    }
    if (queryParams(next).toString() === queryParams(f).toString()) refresh();
  }
  function search(q: string) {
    const next = searchFor(explore, q);
    apply(next);
    setUnread(false);
  }
  function track() {
    const id = crypto.randomUUID();
    const w = {
      id,
      name: watchName!.trim(),
      filters: f,
      seen: page?.papers.map(paperKey) ?? [],
      last: page?.updatedAt || "",
    };
    update({ ...shelf, watches: [w, ...shelf.watches] });
    setWatchName(undefined);
    setMessage("已加入「我的追踪」");
  }
  function resume(w: Watch) {
    nav("search");
    setWatch(w);
    setExplore(w.filters);
    setInput(w.filters.q);
  }
  const copy = async (text: string) => {
    try {
      await copyText(text);
      setMessage("已复制到剪贴板");
    } catch {
      setMessage("复制未成功，请检查浏览器剪贴板权限");
    }
  };
  const act: Action = (type, p) => {
    const key = paperKey(p);
    if (type === "save") {
      const has = shelf.saved.some((i) => paperKey(i) === key);
      if (has && shelf.notes[key]) {
        setPanel({ mode: "remove", paper: p });
        return;
      }
      update({ ...shelf, saved: has ? shelf.saved.filter((i) => paperKey(i) !== key) : uniqueSaved(shelf, p) });
      setMessage(has ? "已移出文库" : "已收藏到「我的文库」");
    } else if (type === "open" || type === "read") {
      const read = shelf.read.includes(key);
      if (type === "open" && read) return;
      update({ ...shelf, read: read ? shelf.read.filter((i) => i !== key) : [key, ...shelf.read] });
    } else setPanel({ mode: type, paper: p });
  };
  const isNew = (p: Paper) => !!watch && tab === "search" && !watch.seen.includes(paperKey(p));
  const results =
    page?.source === "ncbi" && f.sort === "latest"
      ? [...page.papers].sort((a, b) => b.date.localeCompare(a.date))
      : page?.papers || [];
  const all = library
    ? shelf.saved.filter(
        (p) =>
          (!noteOnly || shelf.notes[paperKey(p)]) &&
          [p.title, p.journal, p.date, p.abstract, ...p.authors, p.pmid, p.doi, shelf.notes[paperKey(p)]]
            .join(" ")
            .toLowerCase()
            .includes(local.trim().toLowerCase()),
      )
    : results;
  const visible = all.filter((p) => (!unread || !shelf.read.includes(paperKey(p))) && (!newOnly || isNew(p)));
  const selected = visible.filter((p) => selection.includes(paperKey(p)));
  const exportable = selected.length ? selected : visible;
  const period = f.days === -1 ? f.from + " 至 " + f.to : f.days ? "近 " + f.days + " 天" : "全部年份";
  const source = sourceNames[page?.source || f.source];
  const title = [
    SITE.name,
    "药剂学文献简报",
    period,
    source,
    "当前 " + visible.length + " 篇，检索于 " + (page ? dateLabel(page.updatedAt) : ""),
  ].join(" · ");
  const draw = (p: Paper, i: number) => (
    <div key={paperKey(p)} className={library ? "pt-libraryRow" : ""}>
      {library && (
        <input
          type="checkbox"
          aria-label={"选择 " + p.title}
          checked={selection.includes(paperKey(p))}
          onChange={(e) =>
            setSelection(e.target.checked ? [...selection, paperKey(p)] : selection.filter((k) => k !== paperKey(p)))
          }
        />
      )}
      <Result
        p={p}
        shelf={shelf}
        act={act}
        compact={compact}
        isNew={isNew(p)}
        ncbi={page?.source === "ncbi"}
        ordinal={i + 1}
      />
    </div>
  );
  const tags: [string | undefined, Partial<Filters>][] = [
    [topicName(f.topic), { topic: undefined }],
    [f.journal, { journal: "" }],
    [f.author, { author: "" }],
    [f.type && types[f.type], { type: undefined }],
    [f.oa ? "开放获取" : undefined, { oa: false }],
  ];
  return (
    <div className="pt">
      <header>
        <div className="pt-wrap pt-header">
          <button
            className="pt-brand"
            onClick={() => {
              nav("search");
              setExplore(initial);
              setInput("");
              setWatch(undefined);
            }}
          >
            <img width="36" height="36" src="/logo.svg" alt="" />
            {SITE.name}
          </button>
          <nav aria-label="工作台">
            {(Object.keys(tabs) as Tab[]).map((t) => (
              <button key={t} aria-current={tab === t ? "page" : undefined} onClick={() => nav(t)}>
                {tabs[t]}
                {t === "library" && shelf.saved.length > 0 && <small>{shelf.saved.length}</small>}
              </button>
            ))}
          </nav>
          <div className="pt-help">
            {fullSite && <a href="/">期刊精选</a>}
            <button onClick={() => setGuide(true)}>
              <Icon name="help" size={18} />
              使用指南
            </button>
          </div>
        </div>
      </header>
      <div className={"pt-hero" + (tab === "search" ? "" : " pt-short")}>
        <div className="pt-wrap">
          <Vesicle />
          <div className="pt-intro">
            <h1>{tab === "search" ? "药剂学文献追踪" : tabs[tab]}</h1>
            {tab === "search" ? (
              <>
                <form
                  className="pt-search"
                  onSubmit={(e) => {
                    e.preventDefault();
                    search(input);
                  }}
                >
                  <Icon name="search" size={21} />
                  <input
                    ref={searchBox}
                    type="search"
                    aria-label="检索文献"
                    maxLength={400}
                    placeholder={
                      f.source === "crossref"
                        ? "英文关键词、期刊、作者或 DOI"
                        : "搜索关键词、论文标题、作者、DOI 或 PMID"
                    }
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                  />
                  {!input && <kbd>/</kbd>}
                  <button>检索</button>
                </form>
                <div className="pt-suggestions">
                  <span>快速检索</span>
                  {["脂质体", "微针", "LNP", "固体分散体", "生物利用度"].map((q, i) => (
                    <button
                      key={q}
                      onClick={() =>
                        search(
                          f.source === "crossref"
                            ? ["liposome", "microneedle", "lipid nanoparticle", "solid dispersion", "bioavailability"][
                                i
                              ]
                            : q,
                        )
                      }
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </>
            ) : brief ? (
              <>
                <p>按研究方向整理已加载的文献，去重后可复制为 Markdown。</p>
                <div className="pt-tabs">
                  {[
                    [1, "今日"],
                    [7, "近 7 天"],
                    [30, "近 30 天"],
                  ].map(([days, t]) => (
                    <button key={t} aria-pressed={f.days === days} onClick={() => apply({ ...f, days: Number(days) })}>
                      {t}
                    </button>
                  ))}
                </div>
              </>
            ) : library ? (
              <>
                <p>收藏与笔记保存在当前浏览器，建议定期备份。</p>
                <div className="pt-search pt-local">
                  <Icon name="search" size={19} />
                  <input
                    ref={searchBox}
                    type="search"
                    aria-label="搜索文库"
                    placeholder="搜索已收藏的标题、作者、期刊、摘要或笔记"
                    value={local}
                    onChange={(e) => setLocal(e.target.value)}
                  />
                </div>
              </>
            ) : (
              <p>保留检索条件，下次打开时对比已查看的记录。相对日期会随当天滚动。</p>
            )}
          </div>
        </div>
      </div>
      {storageError && (
        <div role="alert" className="pt-wrap pt-warning">
          浏览器存储不可用或空间不足，更改暂时只在当前页面有效。请立即到文库下载备份。
        </div>
      )}
      {tab === "watch" ? (
        <main className="pt-wrap pt-section">
          <div className="pt-toolbar">
            <h2>
              已保存检索 <span>{shelf.watches.length}</span>
            </h2>
            <button className="pt-btn pt-primary" onClick={() => nav("search")}>
              <Icon name="plus" />
              新建检索
            </button>
          </div>
          {!shelf.watches.length && (
            <div className="pt-empty">
              <Icon name="bell" size={30} />
              <h2>把课题变成长期检索</h2>
              <p>
                在文献发现里组合关键词和筛选条件，点击“追踪检索”。
                <br />
                再次打开时，新出现在结果里的论文会标为“新发现”。
              </p>
              <button className="pt-btn" onClick={() => nav("search")}>
                去文献发现
              </button>
            </div>
          )}
          {shelf.watches.map((w) => (
            <article key={w.id} className="pt-watch">
              <div>
                <h3>
                  <button onClick={() => resume(w)}>{w.name}</button>
                </h3>
                <p>
                  {sourceNames[w.filters.source]} · {describe(w.filters)} · {sorts[w.filters.sort]}
                </p>
                <small>
                  {w.last ? "上次记录 " + dateLabel(w.last) + " · 已记录 " + w.seen.length + " 篇" : "尚未记录"}
                </small>
              </div>
              <button className="pt-btn" onClick={() => resume(w)}>
                查看最新
                <Icon name="next" size={15} />
              </button>
              <button className="pt-square" aria-label="删除追踪" onClick={() => setRemove(w)}>
                <Icon name="trash" />
              </button>
            </article>
          ))}
        </main>
      ) : (
        <main className={"pt-wrap " + (library ? "pt-section" : "pt-main")}>
          {remote && (
            <>
              {mobile && <button className="pt-overlay" onClick={() => setMobile(false)} aria-label="收起筛选" />}
              <div className={mobile ? "pt-left pt-show" : "pt-left"}>
                <FilterBar
                  key={[f.source, f.journal, f.author, f.days, f.from, f.to, tab].join("|")}
                  f={f}
                  change={apply}
                  close={() => setMobile(false)}
                  brief={brief}
                />
              </div>
            </>
          )}
          <section className="pt-results">
            {remote ? (
              <div className="pt-toolbar">
                <div className="pt-resultHeading">
                  <h2>{watch && !brief ? watch.name : brief ? "分组简报" : f.q ? "检索结果" : "最新文献"}</h2>
                  {page && (
                    <span className="pt-count" title="该数据源统计的命中数，加载后会去重">
                      {page.total.toLocaleString("en-US")} 篇
                    </span>
                  )}
                  <button
                    className="pt-square"
                    title="刷新结果"
                    aria-label="刷新结果"
                    disabled={busy}
                    onClick={refresh}
                  >
                    <Icon name="refresh" size={16} />
                  </button>
                </div>
                <div className="pt-tools">
                  <button className="pt-phone pt-btn" onClick={() => setMobile(true)}>
                    <Icon name="filter" size={15} />
                    筛选
                  </button>
                  <label className="pt-switch">
                    <input type="checkbox" checked={unread} onChange={(e) => setUnread(e.target.checked)} />
                    仅未读
                  </label>
                  <label className="pt-sort">
                    <Icon name="sort" />
                    <select
                      aria-label="排序方式"
                      value={f.sort}
                      onChange={(e) => apply({ ...f, clock:undefined, sort: e.target.value as Filters["sort"] })}
                    >
                      {(Object.keys(sorts) as Filters["sort"][])
                        .filter((k) => k !== "cited" || f.source !== "ncbi")
                        .map((k) => (
                          <option key={k} value={k}>
                            {k==="latest"&&f.clock?"最新收录":sorts[k]}
                          </option>
                        ))}
                    </select>
                  </label>
                  <button
                    title={compact ? "标准视图" : "紧凑视图"}
                    aria-label={compact ? "标准视图" : "紧凑视图"}
                    className="pt-square pt-density"
                    onClick={() => {
                      writeRaw("pharmtrace.compact", JSON.stringify(!compact));
                      setCompact(!compact);
                    }}
                  >
                    <Icon name={compact ? "expanded" : "list"} />
                  </button>
                  {brief ? (
                    <button className="pt-btn" disabled={!visible.length} onClick={() => copy(digest(visible, title))}>
                      <Icon name="copy" />
                      复制简报
                    </button>
                  ) : (
                    <button className="pt-btn pt-track" onClick={() => setWatchName(describe(f).slice(0, 54))}>
                      <Icon name="plus" size={16} />
                      追踪检索
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="pt-toolbar">
                <h2>
                  已收藏 <span>{visible.length} 篇</span>
                </h2>
                <div className="pt-tools">
                  <label className="pt-switch">
                    <input type="checkbox" checked={unread} onChange={(e) => setUnread(e.target.checked)} />
                    仅未读
                  </label>
                  <label className="pt-switch">
                    <input type="checkbox" checked={noteOnly} onChange={(e) => setNoteOnly(e.target.checked)} />
                    有笔记
                  </label>
                  <button className="pt-btn" onClick={() => upload.current?.click()}>
                    导入备份
                  </button>
                  <input
                    type="file"
                    hidden
                    accept=".json"
                    ref={upload}
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      e.target.value = "";
                      if (!file) return;
                      try {
                        update(mergeBackup(shelf, JSON.parse(await file.text())));
                        setMessage("已合并备份，保留本机笔记");
                      } catch {
                        setMessage("无法读取此备份，请选择 PharmTrace 导出的 JSON");
                      }
                    }}
                  />
                  <button
                    className="pt-btn"
                    onClick={() =>
                      download("PharmTrace-" + isoDay() + ".json", JSON.stringify({ ...shelf, version: 1 }, null, 2))
                    }
                  >
                    备份全部
                  </button>
                </div>
              </div>
            )}
            {library ? (
              <div className="pt-sources">
                <label>
                  <input
                    type="checkbox"
                    checked={selected.length === visible.length && !!visible.length}
                    onChange={(e) => setSelection(e.target.checked ? visible.map(paperKey) : [])}
                  />
                  全选
                </label>
                <span>
                  导出{selected.length ? "选中" : "当前"} {exportable.length} 篇
                </span>
                <button
                  disabled={!exportable.length}
                  onClick={() => download("PharmTrace.ris", exportable.map(ris).join("\r\n"))}
                >
                  <Icon name="download" size={15} />
                  RIS
                </button>
                <button
                  disabled={!exportable.length}
                  onClick={() => download("PharmTrace.bib", exportable.map(bibtex).join("\n\n"))}
                >
                  <Icon name="download" size={15} />
                  BibTeX
                </button>
              </div>
            ) : (
              <>
                <div className="pt-sources">
                  <select
                    aria-label="文献数据库"
                    value={f.source}
                    onChange={(e) => apply(forSource(f, e.target.value as Source))}
                  >
                    <option value="epmc">PubMed · Europe PMC</option>
                    <option value="ncbi">PubMed 直连</option>
                    <option value="crossref">Crossref</option>
                  </select>
                  {f.q && !f.topic && !f.type && !f.oa && !exact(f.q) && !/\b(AND|OR|NOT)\b/.test(f.q) && (
                    <button
                      className="pt-tag"
                      onClick={() => apply(forSource(f, f.source === "crossref" ? "epmc" : "crossref"))}
                    >
                      {f.source === "crossref" ? "补查 PubMed" : "补查 Crossref"}
                      <Icon name="next" size={12} />
                    </button>
                  )}
                  {!exact(f.q) ? (
                    <button
                      title="切换专题或全库"
                      onClick={() => apply({ ...f, scope: f.scope === "field" ? "all" : "field", journal: undefined })}
                    >
                      {scopeLabel(f)}
                    </button>
                  ) : (
                    <span>{scopeLabel(f)}</span>
                  )}
                  {!exact(f.q) && <span>{period}</span>}
                  {tags.map(
                    ([name, remove], i) =>
                      name && (
                        <button key={i} className="pt-tag" onClick={() => apply({ ...f, ...remove })}>
                          {name}
                          <Icon name="close" size={12} />
                        </button>
                      ),
                  )}
                  <span className="pt-stamp" aria-live="polite">
                    {busy
                      ? page && !stale
                        ? "正在加载…"
                        : "正在更新…"
                      : page
                        ? (stale ? "缓存于 " : "更新于 ") + dateLabel(page.updatedAt)
                        : ""}
                  </span>
                </div>
                {f.source === "crossref" && (
                  <p className="pt-notice">
                    Crossref 按期刊文章检索，建议使用英文。部分记录缺少摘要或精确日期，不区分研究类型与开放状态。
                  </p>
                )}
                {!brief && !exact(f.q) && <TimeBar f={f} change={apply}/>}
                {page?.source === "ncbi" && !f.clock && (
                  <p className="pt-notice">
                    {f.source !== "ncbi" ? "Europe PMC 响应较慢或不可用，已切换至 PubMed 直连。" : ""}PubMed
                    按出版日期检索，列表优先显示电子发表日，两者可能不同。
                  </p>
                )}
                {watch && !brief && page && (
                  <div className="pt-sources pt-delta">
                    <label>
                      <input type="checkbox" checked={newOnly} onChange={(e) => setNewOnly(e.target.checked)} />
                      仅新发现 · 已加载中有 {all.filter(isNew).length} 篇
                    </label>
                    <button
                      disabled={stale || busy}
                      onClick={() => {
                        const w = {
                          ...watch,
                          last: page.updatedAt,
                          seen: [...new Set([...watch.seen, ...all.map(paperKey)])],
                        };
                        update({ ...shelf, watches: shelf.watches.map((o) => (o.id === w.id ? w : o)) });
                        setWatch(w);
                        setNewOnly(false);
                        setMessage("已记录当前加载的文献");
                      }}
                    >
                      记录本次查看
                      <Icon name="check" />
                    </button>
                  </div>
                )}
                {error && (
                  <div role="alert" className="pt-warning">
                    {error} {stale && "当前显示上次缓存。"}{" "}
                    <button onClick={page && !stale ? more : refresh}>重试</button>
                  </div>
                )}
                {busy && !page && (
                  <div className="pt-loading" role="status">
                    正在检索 {sourceNames[f.source]}…
                    {[1, 2, 3].map((i) => (
                      <div key={i}>
                        <i />
                        <i />
                        <i />
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
            {brief && page && (
              <p className="pt-notice">已整理 {visible.length} 篇，按首个命中方向分组。加载更多后可一并复制。</p>
            )}
            {brief
              ? groupPapers(visible).map(([topic, items]) => (
                  <section className="pt-group" key={topic}>
                    <h2>
                      {topic} <span>{items.length}</span>
                    </h2>
                    {items.map(draw)}
                  </section>
                ))
              : !library && f.sort==="latest" && !exact(f.q) ? <Timeline key={queryParams(f).toString()} entry={!!f.clock} papers={visible} read={shelf.read} draw={draw} mark={ids=>update({...shelf,read:ids.every(id=>shelf.read.includes(id))?shelf.read.filter(id=>!ids.includes(id)):[...new Set([...shelf.read,...ids])]})}/> : visible.map(draw)}
            {!visible.length && (library || (!busy && !error)) && (
              <div className="pt-empty">
                <Icon name={library ? "star" : "search"} size={30} />
                <h2>
                  {library && !shelf.saved.length
                    ? "还没有收藏文献"
                    : all.length
                      ? "已加载的论文均被筛除"
                      : "没有匹配的文献"}
                </h2>
                <p>
                  {library
                    ? "点击论文右侧的书签即可收藏，也可以在这里检索笔记。"
                    : all.length
                      ? "试试取消仅未读或新发现，也可以继续加载。"
                      : "可放宽日期或学科范围，改用英文同义词，或切换数据库。"}
                </p>
                <button
                  className="pt-btn"
                  onClick={() => {
                    setUnread(false);
                    setNewOnly(false);
                    if (library) {
                      setNoteOnly(false);
                      setLocal("");
                      if (!shelf.saved.length) nav("search");
                    } else if (!all.length) apply({ ...initial, days: brief ? 7 : 30 });
                  }}
                >
                  {library && !shelf.saved.length ? "发现文献" : "重置筛选"}
                </button>
              </div>
            )}
            {remote && page?.nextCursor && (
              <div className="pt-endlist">
                <button className="pt-btn" disabled={busy || stale} onClick={more}>
                  {busy ? "正在加载…" : "加载更多文献"}
                  <Icon name="chevron" />
                </button>
                <small>
                  已加载 {page.papers.length} 篇 · 当前显示 {visible.length} 篇
                </small>
              </div>
            )}
            {remote && page && !page.nextCursor && page.total >= 9999 && (
              <p className="pt-notice">已达到数据库分页上限，请按日期分段检索。</p>
            )}
          </section>
        </main>
      )}
      <footer className="pt-wrap">
        <span>{SITE.name}　·　药剂学文献追踪</span>
        <button onClick={() => setGuide(true)}>
          数据来源与检索说明 <Icon name="help" size={14} />
        </button>
      </footer>
      {watchName !== undefined && (
        <Dialog title="追踪这组检索" close={() => setWatchName(undefined)}>
          <p>
            {sourceNames[f.source]} · {describe(f)} · {sorts[f.sort]}
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (watchName.trim()) track();
            }}
          >
            <label>
              追踪名称
              <input
                value={watchName}
                required
                autoFocus
                maxLength={80}
                onChange={(e) => setWatchName(e.target.value)}
              />
            </label>
            <p>在“我的追踪”里一键重查，并标记新出现的记录。只在本机保存，不发送通知。</p>
            <div className="pt-end">
              <button className="pt-btn pt-primary" disabled={!watchName.trim()}>
                保存追踪
              </button>
            </div>
          </form>
        </Dialog>
      )}
      {remove && (
        <Dialog title="删除这组追踪？" close={() => setRemove(undefined)}>
          <p>{remove.name} 的检索条件和查看记录将被移除，收藏与笔记保留。</p>
          <div className="pt-end">
            <button className="pt-btn" onClick={() => setRemove(undefined)}>
              取消
            </button>
            <button
              className="pt-btn pt-primary"
              onClick={() => {
                update({ ...shelf, watches: shelf.watches.filter((w) => w.id !== remove.id) });
                setRemove(undefined);
              }}
            >
              确认删除
            </button>
          </div>
        </Dialog>
      )}
      {panel && (
        <PaperDialog panel={panel} shelf={shelf} update={update} close={() => setPanel(undefined)} copy={copy} />
      )}
      {guide && <Guide close={() => setGuide(false)} />}
      {message && (
        <div role="status" className="pt-toast">
          {message}
        </div>
      )}
    </div>
  );
}
