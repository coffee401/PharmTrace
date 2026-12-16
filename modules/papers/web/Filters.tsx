import { useState } from "react";
import { JOURNALS, PAPER_TOPICS } from "@aihot/contracts/papers";
import { exact, initial, types, isoDay, type Filters } from "../library";
import { Icon } from "./Art";

export function FilterBar({
  f,
  change,
  close,
  brief,
}: {
  f: Filters;
  change: (f: Filters) => void;
  close: () => void;
  brief: boolean;
}) {
  const patch = (p: Partial<Filters>) => change({ ...f, ...p });
  const [journal, setJournal] = useState(f.journal || "");
  const [author, setAuthor] = useState(f.author || "");
  const [from, setFrom] = useState(f.from || isoDay(-29));
  const [to, setTo] = useState(f.to || isoDay());
  const [custom, setCustom] = useState(f.days === -1);
  const cross = f.source === "crossref";
  const lookup = exact(f.q);
  return (
    <aside className="pt-filters">
      <div className="pt-flex pt-between">
        <h2>
          <Icon name="filter" size={19} />
          筛选条件
        </h2>
        <button
          className="pt-reset"
          onClick={() =>
            change({
              ...initial,
              source: f.source,
              ...(brief ? { days: 7 } : f.q && !lookup ? { scope: "all", q: f.q, days: 0, sort: "relevance" } : {}),
            })
          }
        >
          重置
        </button>
        <button className="pt-phone" aria-label="关闭筛选" onClick={close}>
          <Icon name="close" />
        </button>
      </div>
      {lookup ? (
        <p>正在按编号定位文献，已忽略其他筛选条件。</p>
      ) : (
        <>
          {!brief && (
            <fieldset>
              <legend>{f.clock?"收录时间":"发表时间"}</legend>
              <div className="pt-period">
                {[
                  [7, "近 7 天"],
                  [30, "近 30 天"],
                  [90, "近 90 天"],
                  [0, "全部年份"],
                ].map(([d, label]) => (
                  <button
                    key={d}
                    aria-pressed={!custom && f.days === d}
                    onClick={() => {
                      setCustom(false);
                      patch({ days: Number(d), from: undefined, to: undefined });
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <button className="pt-custom" aria-expanded={custom} onClick={() => setCustom(!custom)}>
                <Icon name="calendar" size={15} />
                自定义日期
                <Icon name="chevron" size={14} />
              </button>
              {custom && (
                <form
                  className="pt-dates"
                  onSubmit={(e) => {
                    e.preventDefault();
                    patch({ days: -1, from, to });
                  }}
                >
                  <input
                    type="date"
                    aria-label="起始日期"
                    max={to}
                    required
                    value={from}
                    onChange={(e) => setFrom(e.target.value)}
                  />
                  <input
                    type="date"
                    aria-label="结束日期"
                    min={from}
                    max={isoDay()}
                    required
                    value={to}
                    onChange={(e) => setTo(e.target.value)}
                  />
                  <button className="pt-btn" type="submit">
                    应用日期
                  </button>
                </form>
              )}
            </fieldset>
          )}
          {!cross && (
            <fieldset>
              <legend>研究方向</legend>
              {[{ key: "", label: "全部方向" }, ...PAPER_TOPICS].map((t) => (
                <label key={t.key}>
                  <input
                    type="radio"
                    name="topic"
                    checked={(f.topic || "") === t.key}
                    onChange={() => patch({ topic: t.key || undefined })}
                  />
                  {t.label}
                </label>
              ))}
            </fieldset>
          )}
          {!cross && (
            <fieldset>
              <legend>文献类型</legend>
              <select
                aria-label="文献类型"
                value={f.type || ""}
                onChange={(e) => patch({ type: (e.target.value || undefined) as Filters["type"] })}
              >
                <option value="">全部类型</option>
                {(["research", "review", "trial"] as const).map((k) => (
                  <option value={k} key={k}>
                    {types[k]}
                  </option>
                ))}
              </select>
              {f.source === "epmc" && (
                <label className="pt-access">
                  <input type="checkbox" checked={!!f.oa} onChange={(e) => patch({ oa: e.target.checked })} />
                  仅开放获取
                </label>
              )}
            </fieldset>
          )}
          <fieldset>
            <legend>期刊与作者</legend>
            <form
              className="pt-dates"
              onSubmit={(e) => {
                e.preventDefault();
                patch({ journal: journal.trim(), author: author.trim(), scope: "all" });
              }}
            >
              <input
                list="pt-journals"
                aria-label="期刊"
                placeholder="输入或选择期刊"
                value={journal}
                onChange={(e) => setJournal(e.target.value)}
                maxLength={180}
              />
              <datalist id="pt-journals">
                {JOURNALS.map((j) => (
                  <option value={j} key={j} />
                ))}
              </datalist>
              <input
                placeholder="作者姓名"
                aria-label="作者姓名"
                maxLength={120}
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
              />
              <button className="pt-btn">应用筛选</button>
            </form>
          </fieldset>
          <fieldset>
            <legend>检索范围</legend>
            <label>
              <input
                type="radio"
                name="scope"
                checked={f.scope === "field"}
                onChange={() => patch({ scope: "field", journal: "" })}
              />
              药剂学{cross ? "期刊" : "专题"}
            </label>
            <label>
              <input type="radio" name="scope" checked={f.scope === "all"} onChange={() => patch({ scope: "all" })} />
              全部学科
            </label>
          </fieldset>
        </>
      )}
      <button className="pt-phone pt-btn pt-primary" onClick={close}>
        查看结果
      </button>
    </aside>
  );
}
