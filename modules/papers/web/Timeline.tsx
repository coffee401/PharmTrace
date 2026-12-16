import {useState,type ReactNode} from "react";
import type {Paper} from "@aihot/contracts/papers";
import {forSource,isoDay,paperKey,type Filters} from "../library";
import {Icon} from "./Art";

export function TimeBar({f,change}:{f:Filters;change:(f:Filters)=>void}){
  const single=f.days===-1 && f.from===f.to ? f.from : "";
  const entry=f.clock==="entry";
  const day=(d:string)=>d?change({...f,days:-1,from:d,to:d,sort:"latest"}):change({...f,days:30,from:undefined,to:undefined});
  const shift=(n:number)=>day(isoDay(n,Date.parse(single||isoDay())));
  return <div className="pt-clock">
    <div><button aria-pressed={!entry&&f.sort==="latest"} onClick={()=>change({...f,clock:undefined,source:entry?"epmc":f.source,sort:"latest"})}>发表日期</button>
    <button aria-pressed={entry} onClick={()=>change({...forSource(f,"ncbi"),clock:"entry",sort:"latest"})}>收录时间</button></div>
    <div><button aria-label="前一天" onClick={()=>shift(-1)}><Icon name="prev" size={14}/></button>
    <label title="按指定日期查找"><Icon name="calendar" size={15}/>{single||"跳至日期"}<input aria-label="跳至日期" type="date" max={isoDay()} value={single||""} onChange={e=>day(e.target.value)} onClick={e=>e.currentTarget.showPicker?.()}/></label>
    <button disabled={!single||single>=isoDay()} aria-label="后一天" onClick={()=>shift(1)}><Icon name="next" size={14}/></button>
    {single&&<button onClick={()=>day("")}>近 30 天</button>}</div>
    {entry&&<small>按 PubMed 收录时间检索，使用数据库原始时刻，未注明时区。论文旁保留发表日期。</small>}
  </div>
}

export function Timeline({papers,draw,entry,read,mark}:{papers:Paper[];draw:(p:Paper,i:number)=>ReactNode;entry:boolean;read:string[];mark:(ids:string[])=>void}){
  const [folded,setFolded]=useState<string[]>([]);
  const stamp=(p:Paper)=>(entry?p.indexedAt:p.date)||"";
  const groups=new Map<string,Paper[]>();
  for(const p of [...papers].sort((a,b)=>stamp(b).localeCompare(stamp(a)))){
    const key=stamp(p).slice(0,10);
    if(!groups.has(key)) groups.set(key,[]);
    groups.get(key)!.push(p);
  }
  let ordinal=0;
  return <div className="pt-timeline">{Array.from(groups,([key,items])=>{
    const [y,m,d]=key.split("-");
    const label=key?(y===isoDay().slice(0,4)&&m?"":y+"年")+(m?Number(m)+"月":"")+(d?Number(d)+"日":""):"日期未提供";
    const closed=folded.includes(key);
    const unread=items.filter(p=>!read.includes(paperKey(p)));
    return <section key={key} className="pt-day">
      <div className="pt-dayhead">
        <button aria-expanded={!closed} onClick={()=>setFolded(closed?folded.filter(k=>k!==key):[...folded,key])}>{label}<Icon name="chevron" size={15}/></button>
        <span>{items.length} 篇 · {unread.length} 未读</span>
        <button onClick={()=>mark(items.map(paperKey))}>{unread.length?"本组标为已读":"本组标为未读"}</button>
      </div>
      {!closed&&items.map(p=><div className="pt-event" key={paperKey(p)}>
        <div className={"pt-rail"+(read.includes(paperKey(p))?" done":"")}><time>{entry?stamp(p).slice(11,16)||"—":read.includes(paperKey(p))?"已读":"未读"}</time><i/></div>
        {draw(p,ordinal++)}
      </div>)}
    </section>;
  })}</div>
}
