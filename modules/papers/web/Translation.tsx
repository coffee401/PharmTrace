import { useState, useEffect } from "react";
import type { Paper } from "@aihot/contracts/papers";
import { readJson, writeRaw } from "../../../apps/web/app/lib/browser-storage";

const cache = new Map<string,string>();

async function translate(text:string) {
  if(!text) return "";
  if(cache.has(text)) return cache.get(text)!;
  const parts:string[]=[];
  let rest=text;
  while(rest.length>1200) {
    const stop=rest.slice(0,1200).lastIndexOf(". ");
    const end=stop>500?stop+2:1200;
    parts.push(rest.slice(0,end));rest=rest.slice(end);
  }
  parts.push(rest);
  const translated=[];
  for(const q of parts){
    const query=new URLSearchParams({client:"gtx",sl:"en",tl:"zh-CN",dt:"t",q});
    const res=await fetch("https://translate.googleapis.com/translate_a/single?"+query,{referrerPolicy:"no-referrer",credentials:"omit",signal:AbortSignal.timeout(15000)});
    if(!res.ok) throw Error();
    const data=await res.json();
    const zh=data[0].map((p:unknown[])=>typeof p[0]==="string"?p[0]:"").join("");
    if(!zh) throw Error();
    translated.push(zh);
  }
  const result=translated.join("");
  cache.set(text,result);
  return result;
}

export function Translation({paper}:{paper:Paper}){
  const [status,setStatus]=useState<"ask"|"loading"|"error"|"done">("ask");
  const [title,setTitle]=useState("");
  const [abstract,setAbstract]=useState("");
  async function run(){
    writeRaw("pharmtrace.translate","true");
    setStatus("loading");
    try{
      setTitle(await translate(paper.title));
      setAbstract(await translate(paper.abstract));
      setStatus("done");
    }catch{setStatus("error");}
  }
  const [allowed,setAllowed]=useState(()=>readJson("pharmtrace.translate")===true);
  useEffect(()=>{if(allowed) void run()},[]);
  return <div className="pt-trans" aria-live="polite" lang="zh-CN">
    {status==="ask"&&<>{!allowed&&<p>仅将这篇论文的英文标题和摘要发给 Google 翻译，不发送笔记。后续也仅在点击翻译时发送。</p>}
    <button onClick={()=>{setAllowed(true);void run()}}>{allowed?"翻译标题和摘要":"同意并翻译"}</button></>}
    {title&&<strong>{title}</strong>}
    {status!=="ask"&&<small>Google 机器翻译 · 请对照原文核实术语、数值及单位</small>}
    {status==="loading"&&"正在翻译…"}
    {abstract&&<p>{abstract}</p>}
    {status==="error"&&<><span>翻译服务暂不可用。</span><button onClick={run}>重试</button><a href={"https://translate.google.com/?sl=en&tl=zh-CN&op=translate&text="+encodeURIComponent(paper.title+"\n"+paper.abstract)} target="_blank" rel="noreferrer">打开翻译页</a></>}
  </div>
}
