// An explicit search covers PubMed independently of the site's daily monitoring list.
(() => {
  'use strict';
  const base='https://eutils.ncbi.nlm.nih.gov/entrez/eutils/';
  const limit=9999, batch=50;
  const validId=id=>typeof id==='string'&&/^[1-9]\d{0,9}$/.test(id);
  const list=value=>Array.isArray(value)?value:[];
  const today=()=>new Date(Date.now()+8*3600000).toISOString().slice(0,10);
  const validDay=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)
    &&Number.isFinite(Date.parse(value))&&new Date(value).toISOString().startsWith(value);
  const months='jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');
  const doiPattern=/^10\.\d{4,9}\/[^\s"<>\\?#]{1,240}$/i;

  function clean(value) {
    if(typeof value!=='string')return '';
    const entities={amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' '};
    return value.replace(/<\/?[a-z][\w.:-]*(?:\s[^<>]*)?\/?>/gi,'')
      .replace(/&(amp|lt|gt|quot|apos|nbsp);/g,(_,key)=>entities[key]).replace(/\s+/g,' ').trim();
  }

  // Mirror harvest.pubmed_type for scheduled, manual and remote results.
  // Only a specific publication type is evidence of a research article.
  const reviews=new Set(['review','systematic review','scoping review','meta analysis','network meta analysis']);
  const research=new Set([
    'adaptive clinical trial','clinical trial','clinical study','controlled clinical trial',
    'pragmatic clinical trial','randomized controlled trial','equivalence trial',
    'clinical trial phase i','clinical trial phase ii','clinical trial phase iii',
    'clinical trial phase iv','clinical trial veterinary','randomized controlled trial veterinary',
    'comparative study','evaluation study','multicenter study','observational study',
    'observational study veterinary','twin study','validation study'
  ]);
  function articleType(pubtype) {
    const tags=new Set(list(pubtype).map(t=>clean(t).normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim()));
    if(tags.has('retracted publication'))return '已撤稿';
    if(tags.has('retraction of publication'))return '撤稿通知';
    if([...tags].some(t=>t.includes('expression of concern')))return '关注声明';
    if([...tags].some(t=>t.includes('erratum')))return '勘误';
    if([...tags].some(t=>/^(?:(?:clinical trial|systematic review|study) protocol|editorial|comment|news|advertisement)$/.test(t)))return '';
    if([...tags].some(t=>reviews.has(t)))return '综述';
    return [...tags].some(t=>research.has(t))?'研究论文':'';
  }

  function expression(input) {
    const query=typeof input==='string'?input.trim():'';
    if(!query)throw Error('请输入检索词');
    if(query.length>1500)throw Error('检索词较长，请精简后重试');
    const pmid=query.match(/^(?:pmid\s*[:：]?\s*|https?:\/\/pubmed\.ncbi\.nlm\.nih\.gov\/)([1-9]\d{0,9})\/?$/i)?.[1];
    if(pmid||/^[1-9]\d{4,9}$/.test(query))return (pmid||query)+'[uid]';
    const doi=query.replace(/^(?:doi\s*[:：]\s*|https?:\/\/(?:dx\.)?doi\.org\/)/i,'');
    if(doiPattern.test(doi))return '"'+doi+'"[aid]';
    const name=query.match(/^(?:author|作者)\s*[:：]\s*"?([^"\[\]]+?)"?$/i)?.[1];
    if(name)return '"'+name+'"[au]';
    // Native PubMed syntax (field tags, quotes and Boolean expressions) remains available.
    return query;
  }

  // PubMed's sortpubdate pads partial dates with 01. Use only the reported date text.
  function publicationDate(value) {
    const match=clean(value).match(/^(\d{4})(?:[\s/-]([A-Za-z]{3,9}|\d{1,2})(?:[\s/-](\d{1,2}))?)?\b/);
    if(!match)return '';
    const [,year,m='',d]=match;
    const month=Number(m)||months.indexOf(m.slice(0,3).toLowerCase())+1;
    if(!month||month>12)return year;
    const ym=year+'-'+String(month).padStart(2,'0');
    const date=ym+'-'+String(d).padStart(2,'0');
    return d&&validDay(date)?date:ym;
  }

  // Both print and electronic dates can match [dp]. Prefer complete dates within the filter.
  function metadata(pmid,r,from,to) {
    if(r?.uid!==pmid||r.error)return;
    const title=clean(r.title)||clean(r.vernaculartitle)||clean(r.booktitle);
    const journal=clean(r.fulljournalname)||clean(r.source)||clean(r.bookname);
    if(!title||!journal)return;
    const dates=[[publicationDate(r.epubdate),'在线发表'],[publicationDate(r.pubdate),'刊期']]
      .filter(([d])=>d&&d>=from.slice(0,d.length)&&d<=to.slice(0,d.length))
      .sort(([a],[b])=>b.length-a.length);
    if(!dates.length)return;
    const [date,label]=dates[0];
    const dateType=label+(date.length===4?'（仅年份）':date.length===7?'（仅年月）':'');
    const id=kind=>clean(list(r.articleids).find(x=>x?.idtype===kind)?.value);
    const raw=id('doi')||clean(r.elocationid).replace(/^doi:\s*/i,'');
    const doi=doiPattern.test(raw)?raw.toLowerCase():'';
    const pubmed='https://pubmed.ncbi.nlm.nih.gov/'+pmid+'/';
    const url=doi?'https://doi.org/'+doi.split('/').map(encodeURIComponent).join('/'):pubmed;
    const issns=[...new Set([r.issn,r.essn].filter(x=>/^\d{4}-\d{3}[\dX]$/.test(x)))];
    const type=articleType(r.pubtype);
    const hasAbstract=list(r.attributes).some(x=>/^has\s*abstract$/i.test(x));
    const pmc=id('pmc');
    const accessible=/^PMC\d+$/.test(pmc)&&!/embargo|release[\s-]*date/i.test(id('pmcid'));
    const oaUrl=accessible?'https://pmc.ncbi.nlm.nih.gov/articles/'+pmc+'/':'';
    return {
      title,journal,authors:list(r.authors).map(a=>clean(a?.name)).filter(Boolean),
      pmid,doi,date,dateType,url,type,language:clean(r.lang?.[0]),issns,
      journalAbbrev:clean(r.source),journalIssns:issns,topics:[],scope:'观察',
      scopeReason:'来自 PubMed 全库检索，未限定期刊或药剂学主题。',
      sources:[{name:'PubMed',url:pubmed}],discovery:['PubMed'],oaUrl,
      abstractUrl:hasAbstract?pubmed:'',reports:[],titleZh:'',abstract:'',abstractZh:'',abstractRights:'',
      abstractOriginalOnly:false,licenseUrl:'',abstractLicenseProof:'',rights:'',note:'',noteSourceUrl:'',
      publishedAt:'',publishedAtSource:'',publishedAtType:'',publishedAtPrecision:''
    };
  }

  function checkAbort(signal) {
    if(signal?.aborted)throw new DOMException('已取消检索','AbortError');
  }

  // Space anonymous requests, including closely spaced clicks and pagination.
  let available=0;
  async function api(method,params,signal) {
    checkAbort(signal);
    while(available>Date.now()){
      await new Promise(resolve=>setTimeout(resolve,available-Date.now()));
      checkAbort(signal);
    }
    available=Date.now()+400;
    const controller=new AbortController();
    const abort=()=>controller.abort();
    signal?.addEventListener('abort',abort,{once:true});
    const timer=setTimeout(abort,15000);
    try {
      const url=base+method+'.fcgi?'+new URLSearchParams({db:'pubmed',retmode:'json',tool:'Umbrella',...params});
      const response=await fetch(url,{
        signal:controller.signal,credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',cache:'no-store'
      });
      if(response.status===429)throw Error('PubMed 请求较多，请稍后再试');
      if(response.status===414)throw Error('检索词较长，请精简后重试');
      if(!response.ok)throw Error('PubMed 暂时不可用，请稍后重试');
      const data=await response.json();
      checkAbort(signal);
      return data;
    }catch(error) {
      checkAbort(signal);
      if(controller.signal.aborted)throw Error('PubMed 响应超时，请稍后重试');
      if(error instanceof TypeError||error instanceof SyntaxError)throw Error('未能连接 PubMed，请检查网络后重试');
      throw error;
    }finally{
      signal?.removeEventListener('abort',abort);
      clearTimeout(timer);
    }
  }

  window.searchUmbrellaPubMed=async function({query,journal=null,from,to,cursor,signal}={}) {
    checkAbort(signal);
    let phrase=query||!journal?expression(query):'';
    if(journal){
      const source=/^\d{4}-\d{3}[\dX]$/i.test(journal.issn)?journal.issn:clean(journal.name).replace(/["[\]]/g,' ').trim();
      if(!source)throw Error('请检查期刊名称');
      phrase=(phrase?'('+phrase+') AND ':'')+'"'+source+'"[jour]';
    }
    const unmapped={items:[],total:0,next:null,warning:'检索词未能完整识别，请换用英文关键词或作者拼音'};
    // ESearch silently discards Han characters, sometimes leaving the entire date range.
    // The UI translates its known Chinese terms before calling this function.
    if(/\p{Script=Han}/u.test(phrase))return unmapped;
    from=from||'1000-01-01';
    to=to||today();
    if(!validDay(from)||!validDay(to)||from>to)throw Error('请检查起止日期');
    const offset=cursor??0;
    if(!Number.isInteger(offset)||offset<0||offset>=limit)throw Error('请重新检索或缩小日期范围');
    const term='('+phrase+') AND '+(from+':'+to).replaceAll('-','/')+'[dp]';
    const size=Math.min(batch,limit-offset);
    const page=(await api('esearch',{term,sort:'pub date',retstart:offset,retmax:size},signal))?.esearchresult;
    if(page?.ERROR||page?.errorlist?.fieldsnotfound?.length)throw Error('请检查 PubMed 检索式和字段名');
    if(!Array.isArray(page?.idlist)||!/^\d+$/.test(page.count))throw Error('PubMed 未返回有效检索结果，请重试');
    if(/^\s*\(?\d{4}\/\d{2}\/\d{2}(?::\d{4}\/\d{2}\/\d{2})?\s*\[(?:Date - Publication|dp)\]\)?\s*$/i.test(page.querytranslation))return unmapped;
    const total=Number(page.count),warnings=[];
    if(total>limit)warnings.push('PubMed 仅可浏览前 9,999 条，可缩小日期范围');
    if(page.warninglist?.phrasesignored?.length||page.errorlist?.phrasesnotfound?.length||page.warninglist?.quotedphrasesnotfound?.length)
      warnings.push('PubMed 未识别部分词组，请检查关键词或改用英文');
    const ids=[...new Set(page.idlist.slice(0,size).filter(validId))];
    if(!ids.length&&offset<total)throw Error('PubMed 未返回有效文献编号，请重试');
    const items=[];
    if(ids.length) {
      const result=(await api('esummary',{id:ids.join(',')},signal))?.result;
      if(!Array.isArray(result?.uids))throw Error('PubMed 题录暂时无法读取，请重试');
      if(!ids.some(id=>result[id]?.uid===id&&!result[id].error))throw Error('PubMed 题录缺失，请稍后重试');
      for(const id of ids) {
        const row=metadata(id,result[id],from,to);
        if(row)items.push(row);
      }
      if(items.length<ids.length)warnings.push('部分记录缺少完整题录或范围内的发表日期');
      items.sort((a,b)=>b.date.localeCompare(a.date)||Number(b.pmid)-Number(a.pmid));
    }
    const end=offset+page.idlist.length;
    return {items,total,next:end<Math.min(total,limit)?end:null,warning:warnings.join('。')};
  };
  window.searchUmbrellaPubMed.articleType=articleType;
})();
