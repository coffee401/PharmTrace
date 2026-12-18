/* Resolve print / electronic ISSNs to one entry. The reading list keeps the
   exact spelling of every matching title, even for journals outside the watchlist. */
window.UmbrellaJournals=(()=>{
 'use strict';
 const text=s=>String(s??'').trim();
 const escape=s=>text(s).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
 const words=s=>text(s).normalize('NFKC').toLowerCase().replace(/&/g,' and ').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
 const compact=s=>words(s).replaceAll(' ','');
 const printISSN=code=>code?.replace(/^(.{4})/,'$1-')||'';
 const serial=s=>{
  const id=text(s).replace(/[-\s]/g,'').toUpperCase();
  return /^\d{7}[\dX]$/.test(id)?id:'';
 };
 const list=a=>Array.isArray(a)?a:[];
 const ids=p=>[...list(p.journalIssns),...list(p.issns)].map(serial).filter(Boolean);
 const collator=new Intl.Collator('en',{sensitivity:'base',numeric:true});
 const dateAt=ms=>new Date(ms+28800000).toISOString().slice(0,10);

 function build(catalog,papers,findMetric){
  const records=[],byName=new Map(),byISSN=new Map(),byPaper=new WeakMap();
  const now=Date.now(),today=dateAt(now),start=dateAt(now-6*86400000);
  const add=(name,entry={})=>{
   const row={id:records.length,name,core:!!entry.core,watch:!!entry.name,abbr:entry.abbr,
    names:new Set(),codes:new Set(),keys:new Set([name,entry.abbr]),date:'',recent:0,metric:null};
   records.push(row);
   byName.set(words(name),row);
   return row;
  };
  const attach=(codes,row)=>{
   for(const code of codes)if(code){
    row.codes.add(code);
    if(!byISSN.has(code))byISSN.set(code,row);
   }
  };
  for(const c of catalog)if(c?.name){
   const row=add(c.name,c);
   attach([c.issn,...list(c.aliases)].map(serial),row);
  }
  const resolve=p=>byPaper.get(p)||ids(p).map(code=>byISSN.get(code)).find(Boolean)||byName.get(words(p.journal));
  for(const p of papers)if(p.journal){
   const row=resolve(p)||add(p.journal);
   attach(ids(p),row);
   byPaper.set(p,row);
   row.names.add(p.journal);
   row.keys.add(p.journal);
   if(p.journalAbbrev)row.keys.add(p.journalAbbrev);
   if(!row.abbr)row.abbr=p.journalAbbrev;
   byName.set(words(p.journal),row);
   if(p.jif&&(!row.metric||p.jif.year>row.metric.jif.year))row.metric=p;
   if(typeof p.date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(p.date)&&p.date<=today){
    if(p.date>row.date)row.date=p.date;
    if(p.date>=start)row.recent++;
   }
  }
  for(const row of records){
   row.issn=printISSN([...row.codes][0]);
   if(!row.metric)row.metric={jif:findMetric({journal:row.name,issns:[...row.codes]})};
   row.identities=Array.from(row.codes,x=>'issn:'+x).concat([row.name,...row.names].map(x=>'name:'+words(x)));
   row.tokens=[...row.keys,...row.codes].filter(Boolean).map(compact);
   // Initials are search hints only. They never establish journal identity.
   const initials=words(row.name).split(' ').filter(s=>!['of','the','and','in','for'].includes(s)).map(s=>s[0]).join('');
   if(initials.length>=2)row.tokens.push(initials);
  }
  return {records,resolve,byName,start,today};
 }

 function create({root,catalog=[],papers,followed,jif=()=>'',findMetric=()=>null,onChange,onOpen}){
  let index,keys=new Set(list(followed)),tab='all';
  root.innerHTML=`
   <div class="jrToolbar">
    <label class="jrSearch"><svg class="i" viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.5" cy="8.5" r="6.1"/><path d="m13 13 4.7 4.7"/></svg>
     <input type="search" id="journalSearch" placeholder="搜索期刊全称、缩写或 ISSN" aria-label="搜索期刊全称、缩写或 ISSN" autocomplete="off" maxlength="180"></label>
    <button type="button" id="journalTimeline" hidden>关注期刊时间线 <span aria-hidden="true">→</span></button>
   </div>
   <div class="jrOptions">
    <div class="jrTabs" role="group" aria-label="期刊范围">
     <button type="button" data-jr-tab="all">全部</button>
     <button type="button" data-jr-tab="watch">重点追踪</button>
     <button type="button" data-jr-tab="following">已关注</button>
    </div>
    <select id="journalSort" aria-label="期刊排序">
     <option value="default">关注优先</option><option value="recent">近 7 天篇数</option><option value="date">最新发表</option><option value="jif">JIF 从高到低</option><option value="name">刊名 A–Z</option>
    </select>
   </div>
   <p class="jrNote" id="journalScope"></p>
   <div class="jrColumns" aria-hidden="true"><span>期刊</span><span>近 7 天</span><span>最新发表</span><span>关注</span></div>
   <ul id="journalList" aria-label="期刊列表"></ul>
   <p class="srOnly" role="status" id="journalNotice"></p>`;
  const $=s=>root.querySelector(s),search=$('#journalSearch'),sort=$('#journalSort'),body=$('#journalList');
  const query=()=>text(search.value).replace(/^[ep]?issn[\s:：]*(?=\d)/i,'');
  const isFollowed=row=>!!row&&row.identities.some(k=>keys.has(k));
  const names=row=>row.names.size?[...row.names]:[row.name];
  const following=()=>index.records.filter(isFollowed);
  const byName=(a,b)=>collator.compare(a.name,b.name);
  const latest=(a,b)=>b.date.localeCompare(a.date);
  const byDefault=(a,b)=>Number(isFollowed(b))-Number(isFollowed(a))||b.core-a.core||b.watch-a.watch||latest(a,b)||b.recent-a.recent;
  const sorts={default:byDefault,recent:(a,b)=>b.recent-a.recent||latest(a,b),date:latest,jif:(a,b)=>(b.metric?.jif?.value??-1)-(a.metric?.jif?.value??-1),name:byName};

  function paintFollow(button,row){
   const active=isFollowed(row);
   button.setAttribute('aria-pressed',String(active));
   button.setAttribute('aria-label','关注 '+row.name);
   button.title=active?'取消关注':'关注期刊';
   button.textContent=active?'已关注':'＋ 关注';
  }
  function markup(row){
   const id=row.id,metric=row.metric?jif(row.metric):'';
   const details=[];
   if(row.abbr&&words(row.abbr)!==words(row.name))details.push(escape(row.abbr));
   if(row.issn){
    const match=serial(query());
    details.push('ISSN '+(row.codes.has(match)?printISSN(match):row.issn));
   }
   if(metric)details.push(metric);
   return `<li class="jrRow">
    <div><button type="button" data-jr-open="${id}" title="${row.names.size?'查看期刊时间线':'联网查找该期刊'}">${escape(row.name)}</button>
     <div class="jrDetails">${details.map(d=>'<span>'+d+'</span>').join('')}</div></div>
    <span class="jrRecent"><small>近 7 天 </small>${row.recent}<small> 篇</small></span>
    <span class="jrLast">${row.date?`<small>最新 </small><time datetime="${row.date}">${row.date}</time>`:row.names.size?'—':'联网查找'}</span>
    <button type="button" data-jr-follow="${id}"></button>
   </li>`;
  }
  function render(){
   const q=compact(query()),filtered=index.records.filter(row=>{
    if(tab==='following'&&!isFollowed(row)||tab==='watch'&&!row.watch)return false;
    return !q||row.tokens.some(token=>token.includes(q));
   });
   filtered.sort((a,b)=>(q?Number(b.tokens.includes(q))-Number(a.tokens.includes(q)):0)||sorts[sort.value](a,b)||byName(a,b));
   root.querySelectorAll('[data-jr-tab]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.jrTab===tab)));
   $('#journalTimeline').hidden=!following().length;
   const period=[index.start,index.today].map(d=>d.slice(5).replace('-','.')).join('–');
   $('#journalScope').textContent=`${period} 相关论文按发表日统计。点击刊名浏览。`;
   body.innerHTML=filtered.map(markup).join('');
   for(const button of body.querySelectorAll('[data-jr-follow]'))paintFollow(button,index.records[button.dataset.jrFollow]);
   if(!filtered.length){
    const msg=q?'未找到匹配期刊':tab==='following'?'还没有关注的期刊':'暂无期刊';
    body.innerHTML=`<li class="jrEmpty">${msg}${tab!=='all'?'<button type="button" data-jr-tab="all">查看全部期刊</button>':q?'<button type="button" data-jr-web>联网查找</button>':''}</li>`;
   }
   $('#journalNotice').textContent=filtered.length?'找到 '+filtered.length+' 本期刊':'无匹配期刊';
  }
  function open(row){
   onOpen(names(row),row.name,{empty:!row.names.size,issn:row.issn,allFollowed:false});
  }
  function web(){
   const q=query();
   if(q)onOpen([q],q,{empty:true,issn:printISSN(serial(q)),allFollowed:false});
  }
  search.addEventListener('input',render);
  search.addEventListener('keydown',e=>{
   if(e.key!=='Enter'||e.isComposing)return;
   const matches=body.querySelectorAll('[data-jr-open]');
   if(matches.length===1)matches[0].click();
   else if(!matches.length&&tab==='all')web();
  });
  sort.addEventListener('change',render);
  root.addEventListener('click',event=>{
   const button=event.target.closest('button');
   if(!button)return;
   const d=button.dataset;
   if(d.jrTab){tab=d.jrTab;render();return}
   if('jrWeb' in d){web();return}
   if(button.id==='journalTimeline'){
    onOpen(following().flatMap(names),'我关注的期刊',{empty:false,issn:'',allFollowed:true});return;
   }
   if('jrOpen' in d){open(index.records[d.jrOpen]);return}
   if('jrFollow' in d){
    const row=index.records[d.jrFollow],active=isFollowed(row);
    if(active)row.identities.forEach(key=>keys.delete(key));
    else keys.add(row.identities[0]);
    if(tab==='following'){
     const position=[...body.querySelectorAll('[data-jr-follow]')].indexOf(button);
     render();
     const remaining=body.querySelectorAll('[data-jr-follow]');
     (remaining[position]||remaining[position-1]||$('.jrTabs [data-jr-tab=following]')).focus({preventScroll:true});
    }else{
     // Leave the list in place while the user selects several journals.
     paintFollow(button,row);
     $('#journalTimeline').hidden=!following().length;
    }
    $('#journalNotice').textContent=(active?'已取消关注 ':'已关注 ')+row.name;
    onChange([...keys]);
   }
  });

  function refresh(){
   index=build(catalog,papers(),findMetric);
   if(!root.hidden)render();
  }
  // Leave startup fast when the reader hasn't opened the directory.
  const lookup=()=>index||(index=build(catalog,papers(),findMetric));
  return {
   show(){root.hidden=false;refresh()},
   refresh,
   follows:p=>keys.size>0&&isFollowed(lookup().resolve(p)),
   label:name=>lookup().byName.get(words(name))?.name||name,
   names:name=>{const row=lookup().byName.get(words(name));return row?names(row):[name]},
   setFollowed(values){keys=new Set(list(values));if(!root.hidden)render()}
  };
 }
 return {create};
})();