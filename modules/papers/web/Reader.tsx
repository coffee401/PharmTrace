import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Paper } from "@aihot/contracts/papers";
import { bibtex, citation, doiLink, paperKey, ris, topicName, types, type Shelf } from "../library";
import { Icon } from "./Art";
import { Translation } from "./Translation";

export function Dialog({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <section>
        <div className="pt-flex pt-between">
          <h2>{title}</h2>
          <button className="pt-square" aria-label="关闭" onClick={close}>
            <Icon name="close" size={21} />
          </button>
        </div>
        {children}
      </section>
    </dialog>
  );
}

export function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export type Panel = { mode: "citation" | "note" | "remove"; paper: Paper };
export type Action = (type: "read" | "save" | "note" | "citation" | "open", paper: Paper) => void;
export function Result({
  p,
  shelf,
  act,
  compact,
  isNew,
  ncbi,
  ordinal,
}: {
  p: Paper;
  shelf: Shelf;
  act: Action;
  compact: boolean;
  isNew: boolean;
  ncbi: boolean;
  ordinal: number;
}) {
  const [open, setOpen] = useState(false);
  const key = paperKey(p);
  const saved = shelf.saved.some((item) => paperKey(item) === key);
  const read = shelf.read.includes(key);
  const href = p.fullTextUrl || (p.doi ? doiLink(p.doi) : p.url);
  const [translated,setTranslated]=useState(false);
  const toggle = () => {if(open)setTranslated(false);setOpen((v) => !v)};
  const authors = p.authors.length > 4 && !open ? [...p.authors.slice(0, 3), "et al."] : p.authors;
  return (
    <article className={"pt-paper" + (read ? " pt-read" : "") + (compact ? " pt-compact" : "")}>
      <button
        className={"pt-save pt-square" + (saved ? " pt-saved" : "")}
        aria-label={saved ? "取消收藏" : "收藏论文"}
        aria-pressed={saved}
        title={saved ? "取消收藏" : "收藏论文"}
        onClick={() => act("save", p)}
      >
        <Icon name="star" size={22} fill={saved} />
      </button>
      <div className="pt-meta">
        {isNew && <b className="pt-new">新发现</b>}
        <span className="pt-journal">{p.journal || "刊名未提供"}</span>
        <time>{p.date || "日期未提供"}</time>
        <span className={"pt-type " + p.type}>{types[p.type]}</span>
        {p.oa && (
          <span className="pt-oa" title="来源标注为开放获取">
            <Icon name="open" size={14} />
            开放获取
          </span>
        )}
      </div>
      <h3>
        <button aria-expanded={open} onClick={toggle} lang="en">
          {p.title}
        </button>
      </h3>
      {translated&&<Translation paper={p}/>}
      {authors.length > 0 && <div className="pt-authors">{authors.join(", ")}</div>}
      {shelf.notes[key] && (
        <div className="pt-note">
          <Icon name="pencil" size={14} />
          {shelf.notes[key]}
        </div>
      )}
      {open && (
        <div className="pt-abstract">
          <div className="pt-flex">
            <strong>原文摘要</strong>
            {p.topics.map((t) => (
              <span key={t}>{topicName(t)}</span>
            ))}
          </div>
          <p lang="en">{p.abstract || "该来源没有提供摘要，可通过下方链接查看原始记录。"}</p>
          <div className="pt-links">
            {p.doi && (
              <a href={doiLink(p.doi)} target="_blank" rel="noreferrer" onClick={() => act("open", p)}>
                DOI {p.doi} <Icon name="arrow" size={14} />
              </a>
            )}
            {p.pmid && (
              <a
                href={"https://pubmed.ncbi.nlm.nih.gov/" + encodeURIComponent(p.pmid) + "/"}
                target="_blank"
                rel="noreferrer"
                onClick={() => act("open", p)}
              >
                PMID {p.pmid} <Icon name="arrow" size={14} />
              </a>
            )}
            {!ncbi && p.citations > 0 && (
              <span>
                {p.pmid ? "Europe PMC" : "Crossref"} 被引 {p.citations}
              </span>
            )}
          </div>
        </div>
      )}
      <div className="pt-actions">
        <button className="pt-more" aria-expanded={open} onClick={toggle}>
          {open ? "收起摘要" : "展开摘要"}
          <Icon name="chevron" size={14} />
        </button>
        <button className="pt-more" onClick={()=>{setTranslated(!translated); if(!translated)setOpen(true);}}>{translated?"隐藏译文":"中英对照"}</button>
        {href && (
          <a href={href} target="_blank" rel="noreferrer" onClick={() => act("open", p)}>
            {p.fullTextUrl ? "全文" : p.doi ? "原文" : "PubMed"}
            <Icon name="arrow" size={14} />
          </a>
        )}
        <button onClick={() => act("citation", p)}>
          <Icon name="quote" size={15} />
          引用
        </button>
        <button onClick={() => act("note", p)}>
          <Icon name="pencil" size={15} />
          笔记
        </button>
        <button className="pt-readbtn" aria-pressed={read} onClick={() => act("read", p)}>
          <Icon name="read" size={15} />
          {read ? "已读" : "标为已读"}
        </button>
        <span className="pt-index">{String(ordinal).padStart(2, "0")}</span>
      </div>
    </article>
  );
}

export function PaperDialog({
  panel,
  shelf,
  update,
  close,
  copy,
}: {
  panel: Panel;
  shelf: Shelf;
  update: (s: Shelf) => void;
  close: () => void;
  copy: (text: string) => void;
}) {
  const { mode, paper: p } = panel;
  const key = paperKey(p);
  const [note, setNote] = useState(shelf.notes[key] || "");
  const [format, setFormat] = useState<"题录" | "BibTeX" | "RIS">("题录");
  const text = format === "题录" ? citation(p) : format === "BibTeX" ? bibtex(p) : ris(p);
  return (
    <Dialog title={mode === "citation" ? "引用文献" : mode === "note" ? "文献笔记" : "移出文库"} close={close}>
      {mode === "citation" ? (
        <>
          <div className="pt-tabs">
            {(["题录", "BibTeX", "RIS"] as const).map((f) => (
              <button key={f} aria-pressed={f === format} onClick={() => setFormat(f)}>
                {f}
              </button>
            ))}
          </div>
          <textarea readOnly aria-label="引用内容" value={text} rows={8} />
          <p>按来源已有字段生成。投稿前请核对作者、卷期、页码和期刊格式。</p>
          <div className="pt-end">
            <button
              className="pt-btn"
              onClick={() =>
                download(
                  "PharmTrace." + (format === "BibTeX" ? "bib" : "ris"),
                  format === "BibTeX" ? bibtex(p) : ris(p),
                )
              }
            >
              <Icon name="download" />
              下载 {format === "BibTeX" ? "BibTeX" : "RIS"}
            </button>
            <button
              className="pt-btn pt-primary"
              onClick={() => {
                copy(text);
                close();
              }}
            >
              复制{format}
            </button>
          </div>
        </>
      ) : mode === "note" ? (
        <>
          <p className="pt-dialog-title">{p.title}</p>
          <textarea
            rows={6}
            autoFocus
            value={note}
            maxLength={6000}
            placeholder="记下研究问题、实验设计、局限，或想在组会上讨论的地方…"
            onChange={(e) => setNote(e.target.value)}
          />
          <p>保存笔记时会把这篇论文一起放进文库，数据仅保存在当前浏览器。</p>
          <div className="pt-end">
            <button className="pt-btn" onClick={close}>
              取消
            </button>
            <button
              className="pt-btn pt-primary"
              onClick={() => {
                update({ ...shelf, notes: { ...shelf.notes, [key]: note.trim() }, saved: uniqueSaved(shelf, p) });
                close();
              }}
            >
              保存笔记
            </button>
          </div>
        </>
      ) : (
        <>
          <p>取消收藏也会删除这篇论文的笔记。</p>
          <div className="pt-end">
            <button className="pt-btn" onClick={close}>
              保留
            </button>
            <button
              className="pt-btn pt-primary"
              onClick={() => {
                const notes = { ...shelf.notes };
                delete notes[key];
                update({ ...shelf, notes, saved: shelf.saved.filter((o) => paperKey(o) !== key) });
                close();
              }}
            >
              确认移出
            </button>
          </div>
        </>
      )}
    </Dialog>
  );
}

export function uniqueSaved(shelf: Shelf, p: Paper) {
  return shelf.saved.some((o) => paperKey(o) === paperKey(p)) ? shelf.saved : [p, ...shelf.saved];
}

export function Guide({ close }: { close: () => void }) {
  return (
    <Dialog title="检索与使用指南" close={close}>
      <h4>从查新到查全</h4>
      <p>
        首页按药剂学期刊和跨刊题名词查新。直接搜索会扩大到全部学科和年份。手动选择的时间与筛选条件会保留。可在左侧切换范围。
      </p>
      <h4>PubMed 检索示例</h4>
      <p>
        输入 <code>脂质体 AND "oral delivery"</code>，用双引号限定词组。支持 AND、OR、NOT、括号和常用中英术语。也可用{" "}
        <code>title:liposome</code>、<code>author:"Smith AB"</code>、DOI 或 PMID。精确编号检索忽略日期限制。
      </p>
      <h4>来源与限制</h4>
      <p>
        Europe PMC 查询 MED 记录，按首次发表日期筛选。PubMed 直连按出版日期查询，摘要字段会同时匹配题名。Crossref 补查有
        DOI
        的跨学科期刊文章，建议使用英文和相关度排序，结果可能只有年月或缺少摘要。数据库收录存在时差，单库均可能遗漏论文。
      </p>
      <h4>每天怎么用</h4>
      <p>
        保存检索后从“我的追踪”复查。新发现指与上次已查看的记录相比首次出现的论文。打开原文会标为已读，展开摘要不会。点击书签收藏，文库可搜索笔记、导出
        RIS 或 BibTeX。
      </p>
      <p>
        按 <kbd>/</kbd> 定位搜索框，按 <kbd>Esc</kbd>{" "}
        关闭弹窗。检索条件会发送至对应数据库，笔记和阅读状态仅在此浏览器保存。清除浏览器数据前请备份。
      </p>
    </Dialog>
  );
}
