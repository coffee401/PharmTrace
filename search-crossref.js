// Crossref title search across journals. Network access starts only on explicit search.
(() => {
  'use strict';
  const endpoint='https://api.crossref.org/works';
  const fields='DOI,title,container-title,author,published-online,published-print,published,ISSN,type,update-to';
  const rows=50;
  const list=value=>Array.isArray(value)?value:[];
  const entities={amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' '};
  function text(value) {
    if(typeof value!=='string')return '';
    return value.replace(/<\/?[a-z][\w.:-]*(?:\s[^<>]*)?\/?>/gi,'')
      .replace(/&(amp|lt|gt|quot|apos|nbsp);/g,(_,name)=>entities[name])
      .replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g,' ')
      .replace(/\s+/g,' ').trim();
  }
  function doi(value) {
    if(typeof value!=='string')return '';
    const id=value.trim().toLowerCase().replace(/^(?:doi:\s*|https?:\/\/(?:dx\.)?doi\.org\/)/,'');
    return /^10\.\d{4,9}\/[^\s"'<>\\?#%\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069\ud800-\udfff]{1,240}$/.test(id)
      && !id.split('/').some(x=>!x||x==='.'||x==='..')?id:'';
  }
  function date(parts) {
    if(!Array.isArray(parts)||!parts.length||parts.length>3||!parts.every(Number.isInteger))return '';
    const [y,m,d]=parts;
    if(y<1000||y>9999||m!==undefined&&(m<1||m>12)||d!==undefined&&(d<1||d>new Date(Date.UTC(y,m,0)).getUTCDate()))return '';
    return parts.map(n=>String(n).padStart(2,'0')).join('-');
  }
  const part=(item,k)=>date(item?.[k]?.['date-parts']?.[0]);
  const validDay=x=>typeof x==='string'&&/^\d{4}-\d\d-\d\d$/.test(x)&&date(x.split('-').map(Number))===x;
  const words=x=>x.normalize('NFKD').toLowerCase().replace(/\p{M}/gu,'').match(/[\p{L}\p{N}]+/gu)||[];
  const common=new Set('the a an and for in of to by on from with at is are or as'.split(' '));
  // Crossref query.title also returns partial word sets, even for a quoted phrase.
  function matcher(query) {
    const tokens=words(query);
    const terms=tokens.filter(t=>!common.has(t));
    if(!terms.length)terms.push(...tokens);
    const singular=t=>t.length>3&&/[^siu]s$/.test(t)?t.slice(0,-1):t;
    return title=>{
      const tokens=words(title),set=new Set(tokens.map(singular));
      const joined=tokens.join('');
      return terms.length>0&&terms.every(t=>set.has(singular(t))||
        (/\p{Script=Han}/u.test(t)&&joined.includes(t))||
        (t.length>=5&&tokens.some((s,i)=>i>0&&singular(tokens[i-1]+s)===singular(t))));
    };
  }
  function record(raw,id,matches,from,to) {
    if(raw?.type!=='journal-article'||list(raw['update-to']).length)return;
    const key=doi(raw.DOI);
    const title=text(list(raw.title)[0]),journal=text(list(raw['container-title'])[0]);
    if(!key||!title||title.length>2000||!journal||journal.length>500)return;
    if(id?key!==id:!matches(title))return;
    if(/^(?:(?:author|publisher) )?(?:correction|corrigendum|erratum|retraction|retracted|expression of concern)\b/i.test(title))return;
    const online=part(raw,'published-online'),issue=part(raw,'published-print');
    const published=online||issue||part(raw,'published');
    if(!published||published<from.slice(0,published.length)||published>to.slice(0,published.length))return;
    const path=key.split('/').map(encodeURIComponent).join('/');
    const authors=list(raw.author).map(a=>text(a?.name)||[text(a?.given),text(a?.family)].filter(Boolean).join(' '))
      .filter(s=>s&&s.length<=500);
    const issns=[...new Set(list(raw.ISSN).filter(s=>typeof s==='string'&&/^\d{4}-\d{3}[\dX]$/.test(s)))];
    return {
      title,journal,authors,doi:key,pmid:'',date:published,dateType:online?'在线发表':issue?'刊期':'出版日期',
      url:'https://doi.org/'+path,language:'',topics:[],issns,journalAbbrev:'',journalIssns:issns,
      scope:'全库',scopeReason:'',sources:[{name:'Crossref',url:endpoint+'/'+path}],discovery:['Crossref'],
      type:'',oaUrl:'',abstractUrl:'',reports:[],abstract:'',abstractRights:'',abstractOriginalOnly:false,
      licenseUrl:'',abstractLicenseProof:'',rights:'',note:'',noteSourceUrl:'',
      publishedAt:'',publishedAtSource:'',publishedAtType:'',publishedAtPrecision:''
    };
  }

  // The API rejects sort=published with cursor=*. Page by offset, narrowing the upper
  // date after 9,000 records. Count the already read rows on the boundary day.
  function resume(cursor,from,to) {
    if(!cursor)return {end:to,offset:0,total:null};
    const page=typeof cursor==='string'&&cursor.length<160?JSON.parse(cursor):null;
    if(!validDay(page?.end)||page.end>to||page.end<from||!Number.isSafeInteger(page.offset)||
      page.offset<0||page.offset>10000-rows||!Number.isSafeInteger(page.total)||page.total<0)throw Error('请重新开始检索');
    return page;
  }
  function advance(page,batch,total,from) {
    const offset=page.offset+batch.length;
    if(batch.length<rows||offset>=total)return null;
    if(offset>=9000) {
      const dates=batch.map(r=>part(r,'published'));
      const end=dates[dates.length-1];
      const first=dates.indexOf(end);
      if(validDay(end)&&end>=from&&end<page.end&&first>0&&dates.slice(first).every(d=>d===end))
        return JSON.stringify({...page,end,offset:batch.length-first});
    }
    return offset<=10000-rows?JSON.stringify({...page,offset}):null;
  }

  window.searchUmbrellaCrossref=async function({query,journal=null,from='',to='',cursor=null,signal}) {
    const q=typeof query==='string'?query.trim():'';
    const empty={items:[],total:0,next:null,warning:''};
    if((!q&&!journal)||/^(?:pmid\s*:\s*|https?:\/\/pubmed\.ncbi\.nlm\.nih\.gov\/)?[1-9]\d{5,9}\/?$/i.test(q))return empty;
    if(q.length>320)throw Error('关键词过长');
    from=from||'';
    to=to||new Date(Date.now()+28800000).toISOString().slice(0,10);
    if(!validDay(to)||(from&&(!validDay(from)||from>to)))throw Error('请检查检索日期');
    const page=resume(cursor,from,to);
    const id=doi(q);
    const matches=q?matcher(q):()=>true;
    const serial=/^\d{4}-\d{3}[\dX]$/i.test(journal?.issn)?journal.issn.toUpperCase():'';
    const filters=['type:journal-article','until-pub-date:'+page.end];
    if(from)filters.push('from-pub-date:'+from);
    if(serial)filters.push('issn:'+serial);
    if(id)filters.push('doi:'+id.replace(/,/g,'\\,'));
    const params=new URLSearchParams({filter:filters.join(','),rows:String(rows),offset:String(page.offset),
      sort:'published',order:'desc',select:fields});
    if(!id&&q)params.set('query.title',q);
    if(journal&&!serial)params.set('query.container-title',journal.name);
    const response=await fetch(endpoint+'?'+params,{
      signal,credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',cache:'no-store'
    });
    if(!response.ok)throw Error(response.status===429?'Crossref 限流，请稍后重试':'Crossref 暂不可用');
    if(Number(response.headers.get('content-length'))>4000000)throw Error('Crossref 返回内容过大');
    const body=await response.text();
    if(body.length>4000000)throw Error('Crossref 返回内容过大');
    const result=JSON.parse(body)?.message,total=result?.['total-results'],batch=result?.items;
    if(!Number.isSafeInteger(total)||total<0||!Array.isArray(batch)||batch.length>rows)throw Error('Crossref 题录格式异常');
    if(page.total===null)page.total=total;
    const papers=new Map();
    for(const raw of batch) {
      const item=record(raw,id,matches,from,to);
      if(item&&journal&&!serial&&!journal.names.some(name=>words(item.journal).join(' ')===words(name).join(' ')))continue;
      if(item&&!papers.has(item.doi))papers.set(item.doi,item);
    }
    const items=[...papers.values()].sort((a,b)=>b.date.localeCompare(a.date));
    const next=id?null:advance(page,batch,total,from);
    let warning='';
    if(!next&&page.offset+batch.length<total&&!id)warning='Crossref 分页已达上限，请缩小日期范围';
    else if(items.length<batch.length)warning='已略过题名未匹配全部关键词、日期不符或题录不完整的记录';
    return {items,total:page.total,next,warning};
  };
})();
