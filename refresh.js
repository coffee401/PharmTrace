// Loaded with the page. The only network entry point is an explicit quick check.
(() => {
  'use strict';
  const EUTILS='https://eutils.ncbi.nlm.nih.gov/entrez/eutils/';
  const CROSSREF='https://api.crossref.org/works';
  const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  const codes=j=>[j.issn,...(j.aliases||[])].filter(x=>/^\d{4}-\d{3}[\dX]$/.test(x));
  const validPMID=x=>typeof x==='string' && /^[1-9]\d{0,9}$/.test(x);
  const list=x=>Array.isArray(x)?x:[];
  const norm=x=>x.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
  const monthNames='jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');
  const iso=(time,offset)=>new Date(time+(8+24*offset)*3600000).toISOString().slice(0,10);

  // No HTML insertion. Keep literal comparison signs in scientific titles.
  function clean(value) {
    if(typeof value!=='string')return '';
    const entities={amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' '};
    return value.replace(/<\/?[a-z][\w.:-]*(?:\s[^<>]*)?\/?>/gi,'')
      .replace(/&(amp|lt|gt|quot|apos|nbsp);/g,(_,key)=>entities[key]).replace(/\s+/g,' ').trim();
  }

  function ymd(parts) {
    if(typeof parts==='string') parts=parts.trim().split(/[\s-]+/);
    if(!Array.isArray(parts)||parts.length!==3)return '';
    const [y,m,d]=parts;
    const month=Number(m)||monthNames.indexOf(String(m).toLowerCase())+1;
    if(!/^\d{4}$/.test(y)||!month||!/^\d{1,2}$/.test(d))return '';
    const date=[y,String(month).padStart(2,'0'),String(d).padStart(2,'0')].join('-');
    return Number.isFinite(Date.parse(date))&&new Date(date).toISOString().startsWith(date)?date:'';
  }

  async function json(endpoint,params,signal) {
    const response=await fetch(endpoint+'?'+new URLSearchParams(params),{
      signal,credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',cache:'no-store'
    });
    if(!response.ok)throw Error(response.status===429?'数据库限流，请稍后再试':'数据源暂不可用');
    if(Number(response.headers.get('content-length'))>4000000)throw Error('返回内容过大');
    const body=await response.text();
    if(body.length>4000000)throw Error('返回内容过大');
    return JSON.parse(body);
  }

  function classifier(catalog,oldest,today) {
    const byCode=new Map(), byName=new Map();
    for(const j of catalog.journals) {
      for(const code of codes(j))byCode.set(code,j);
      for(const name of [j.name,j.abbr])if(name)byName.set(norm(name),j);
    }
    const topics=catalog.topics.map(({name,terms})=>({
      name,terms:new Set(terms.map(norm).filter(Boolean))
    }));
    return (source,raw)=>{
      const title=clean(raw.title), name=clean(raw.journal);
      const doi=typeof raw.doi==='string'?raw.doi.trim().toLowerCase():'';
      const pmid=validPMID(raw.pmid)?raw.pmid:'';
      if(!title||!name||title.length>2000||name.length>500||(!pmid&&!doi))return;
      if(doi&&!/^10\.\d{4,9}\/[^\s"'<>\\?#]{1,240}$/.test(doi))return;
      if(/^(?:(?:author|publisher) )?(?:correction|corrigendum|erratum|retraction|retracted|editorial|expression of concern)\b/i.test(title))return;
      const online=ymd(raw.online), issue=ymd(raw.issue), date=online||issue||ymd(raw.published);
      if(!date||date<oldest||date>today)return;
      const issns=[...new Set(raw.issns.filter(x=>/^\d{4}-\d{3}[\dX]$/.test(x)))];
      const info=issns.map(i=>byCode.get(i)).find(Boolean)||(!issns.length&&byName.get(norm(name)));
      const phrase=' '+norm(title)+' ';
      const hits=[];
      for(const topic of topics) {
        for(const word of topic.terms) {
          if(phrase.includes(' '+word+' ')||(!word.endsWith('s')&&phrase.includes(' '+word+'s '))) {
            hits.push(topic.name);
            break;
          }
        }
      }
      const coreOnly=!hits.length;
      if(coreOnly) {
        if(!info?.core||!info.topic)return;
        hits.push(info.topic);
      }
      let reason='';
      if(coreOnly)reason='核心期刊收录，题名未命中专题词，请核对研究方向。';
      else if(hits.every(t=>t==='室温磷光'||t==='闪烁体'))reason='材料与成像相邻方向，需核对其与药剂学的关联。';
      else if(hits.length===1&&hits[0]==='药代动力学')reason='仅题名中的药代动力学线索，需核对制剂相关性。';
      const pm=pmid?'https://pubmed.ncbi.nlm.nih.gov/'+pmid+'/':'';
      const path=doi.split('/').map(encodeURIComponent).join('/');
      const url=doi?'https://doi.org/'+path:pm;
      return {
        title,journal:info?.name||name,authors:raw.authors.map(clean).filter(Boolean),
        doi,pmid,date,dateType:online?'在线发表':issue?'刊期':'出版日期',url,language:clean(raw.language),
        topics:hits,issns,journalAbbrev:info?.abbr||'',journalIssns:info?codes(info):issns,
        scope:reason?'观察':'专题',scopeReason:reason,...(coreOnly?{topicOrigin:'核心期刊'}:{}),
        sources:[{name:source,url:pm||CROSSREF+'/'+path}],discovery:[source],type:raw.type||'',
        oaUrl:raw.open&&/^PMC\d+$/.test(raw.pmcid)?'https://pmc.ncbi.nlm.nih.gov/articles/'+raw.pmcid+'/':'',
        abstractUrl:raw.hasAbstract?pm:'',reports:[],titleZh:'',abstract:'',abstractZh:'',abstractRights:'',
        abstractOriginalOnly:false,licenseUrl:'',abstractLicenseProof:'',rights:'',note:'',noteSourceUrl:'',
        publishedAt:'',publishedAtSource:'',publishedAtType:'',publishedAtPrecision:''
      };
    };
  }

  // Both a journal identifier and a DOI can occur twice in a two-day sweep.
  function unique(rows) {
    const byDOI=new Map(), byPMID=new Map(), items=[];
    for(const item of rows) {
      if(!item)continue;
      const byDoi=item.doi&&byDOI.get(item.doi), byPmid=item.pmid&&byPMID.get(item.pmid);
      const existing=byDoi||byPmid;
      if(existing) {
        if((byDoi&&byPmid&&byDoi!==byPmid)||(existing.doi&&item.doi&&existing.doi!==item.doi)
          ||(existing.pmid&&item.pmid&&existing.pmid!==item.pmid))continue;
        for(const link of item.sources)if(!existing.discovery.includes(link.name)){
          existing.sources.push(link);existing.discovery.push(link.name);
        }
        if(item.dateType==='在线发表'&&(existing.dateType!=='在线发表'||item.date<existing.date)){
          existing.date=item.date;existing.dateType=item.dateType;
        }
      } else items.push(item);
      if(item.doi)byDOI.set(item.doi,existing||item);
      if(item.pmid)byPMID.set(item.pmid,existing||item);
    }
    return items;
  }

  async function pubmed(ctx,signal,rows) {
    // Keep the URL bounded. Quick checks sample two terms per topic; the scheduled job uses the full vocabulary.
    const range=(ctx.start+':'+ctx.today).replaceAll('-','/');
    const clauses=ctx.primary.map(s=>'"'+s+'"[ta]');
    const terms=ctx.topics.flatMap(t=>t.terms.slice(0,2));
    for(const term of new Set([...terms,'liposomes','liposomal','lipid nanoparticles','microneedles','solid dispersion'])) {
      if(/^[a-z0-9 -]{2,52}$/i.test(term))clauses.push('"'+term+'"[ti]');
    }
    // Calendar lookups must not admit articles just because they were indexed on the selected day.
    const dates=range+'[epdat] OR '+range+(ctx.day?'[dp]':'[crdt]');
    const term='('+clauses.join(' OR ')+') AND ('+dates+')';
    const common={db:'pubmed',retmode:'json',tool:'Umbrella'};
    const result=(await json(EUTILS+'esearch.fcgi',{...common,term,retmax:'100'},signal)).esearchresult;
    if(!Array.isArray(result?.idlist)||result.ERROR||!/^\d+$/.test(result.count)||result.errorlist?.fieldsnotfound?.length)throw Error();
    const ids=result.idlist.filter(validPMID).slice(0,100);
    if(!ids.length&&Number(result.count)>0)throw Error();
    if(!ids.length)return '';
    await wait(430);
    const data=(await json(EUTILS+'esummary.fcgi',{...common,id:ids.join(',')},signal)).result;
    if(!Array.isArray(data?.uids))throw Error();
    let missing=0;
    for(const pmid of ids) {
      const r=data[pmid];
      if(r?.uid!==pmid||r.error){missing++;continue}
      if(list(r.pubtype).some(t=>/erratum|retract|^comment$|editorial|expression of concern|^news$|^advertisement$/i.test(t)))continue;
      const id=kind=>list(r.articleids).find(x=>x?.idtype===kind)?.value;
      rows.push(ctx.paper('PubMed',{
        pmid,doi:id('doi'),pmcid:id('pmc'),title:r.title,journal:r.fulljournalname,
        authors:list(r.authors).map(a=>a?.name),issns:[r.issn,r.essn],
        online:r.epubdate,issue:r.pubdate,language:r.lang?.[0],
        type:window.searchUmbrellaPubMed?.articleType?.(r.pubtype) ??
          (list(r.pubtype).some(t=>/review|meta-analysis/i.test(t))?'综述':''),
        hasAbstract:list(r.attributes).includes('hasabstract'),open:list(r.attributes).includes('freefulltext')
      }));
    }
    if(missing===ids.length)throw Error();
    if(Number(result.count)>ids.length)return '仅核对前 '+ids.length+' 条';
    if(missing)return '部分题录缺失';
    if(result.warninglist?.phrasesignored?.length)return '部分检索词未被识别';
    return '';
  }

  async function crossref(ctx,signal,rows) {
    const journals=ctx.primary.map(code=>'issn:'+code).join(',');
    let covered=0, capped=false;
    for(const field of ['online-pub-date',ctx.day?'pub-date':'created-date']) {
      if(covered)await wait(1100);
      let filter=journals+',type:journal-article,from-'+field+':'+ctx.start+',until-'+field+':'+ctx.today;
      if(field==='created-date')filter+=',from-pub-date:'+ctx.oldest;
      const select='DOI,title,container-title,author,published-online,published-print,published,ISSN,type,update-to';
      const data=(await json(CROSSREF,{filter,select,rows:'100',sort:'published',order:'desc'},signal)).message;
      if(!Array.isArray(data?.items)||!Number.isInteger(data['total-results']))throw Error();
      covered++;
      if(data['total-results']>data.items.length)capped=true;
      for(const r of data.items.slice(0,100)) {
        if(r?.type!=='journal-article'||list(r['update-to']).length)continue;
        const date=key=>r[key]?.['date-parts']?.[0];
        rows.push(ctx.paper('Crossref',{
          doi:r.DOI,title:r.title?.[0],journal:r['container-title']?.[0],issns:list(r.ISSN),
          authors:list(r.author).map(a=>a?.name||[a?.given,a?.family].filter(Boolean).join(' ')),
          online:date('published-online'),issue:date('published-print'),published:date('published')
        }));
      }
    }
    return capped?'部分批次仅核对前 100 条':'';
  }

  async function check(name,ctx,load) {
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),14000);
    const rows=[];
    let status='ok',message='';
    try {
      const warning=await load(ctx,controller.signal,rows);
      const scope=ctx.day
        ? (name==='PubMed'?'核心刊及部分题名词':'核心刊')+'，按 '+ctx.day+' 发表日期核对'
        : name==='PubMed'?'核心刊及部分题名词，按电子发表或建档日':'核心刊，按在线发表或 DOI 登记日';
      status=warning?'partial':'ok';
      message=scope+(warning?'。'+warning:'');
    }catch(error) {
      status=rows.some(Boolean)?'partial':'error';
      message=controller.signal.aborted?'访问超时，请稍后再试':
        error.message==='数据库限流，请稍后再试'?error.message:'未能完成快查，请稍后再试';
    }finally{clearTimeout(timer)}
    const items=unique(rows);
    return {items,source:{name,status,count:items.length,message}};
  }

  const pending=new Map(), recent=new Map();
  let last=0,finished=0;
  window.umbrellaQuickCheck=async function(catalog,day='') {
    const now=Date.now(),current=iso(now,0);
    const unavailable=message=>({items:[],sources:['PubMed','Crossref'].map(name=>({name,status:'error',count:0,message}))});
    if(day!==''&&(typeof day!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(day)||ymd(day)!==day||day<'1500-01-01'||day>current))
      return unavailable('请指定有效的历史日期（YYYY-MM-DD）');
    if(pending.has(day))return pending.get(day);
    if(!day&&last&&now-last<30000)return unavailable('请间隔 30 秒再快查');
    for(const [key,entry] of recent)if(now-entry.time>=30000)recent.delete(key);
    if(day&&recent.has(day))return recent.get(day).result;
    if(pending.size>=2)return unavailable('其他日期仍在查询中，请稍后再试');
    const primary=[...new Set(list(catalog?.journals).filter(j=>j.core).map(j=>codes(j)[0]).filter(Boolean))].slice(0,15);
    if(!primary.length||!list(catalog?.topics).length)return unavailable('快查目录不可用，请重新载入页面');
    // Equal lower and upper bounds enforce an exact publication day after electronic-date precedence.
    const today=day||current,start=day||iso(now,-1),oldest=day||iso(now,-90);
    const ctx={day,today,start,oldest,primary,topics:catalog.topics.slice(0,12),paper:classifier(catalog,oldest,today)};
    if(!day)last=now;
    // Serialize different dates without imposing the manual refresh cooldown on calendar navigation.
    const task=(async()=>{
      const previous=pending.values().next().value;
      if(previous)await previous;
      const pause=finished+1100-Date.now();
      if(pause>0)await wait(pause);
      const results=await Promise.all([check('PubMed',ctx,pubmed),check('Crossref',ctx,crossref)]);
      const result={
        items:unique(results.flatMap(r=>r.items)).sort((a,b)=>b.date.localeCompare(a.date)),
        sources:results.map(r=>r.source)
      };
      finished=Date.now();
      if(day&&result.sources.every(s=>s.status!=='error'))recent.set(day,{time:finished,result});
      return result;
    })();
    pending.set(day,task);
    try{return await task}finally{pending.delete(day)}
  };
})();
