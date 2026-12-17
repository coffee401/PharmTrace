// Explicit, single-record reading only. Never persist, translate, or prefetch this response.
// Display the source, attribution and https://www.ncbi.nlm.nih.gov/home/about/policies/ beside it.
(() => {
  'use strict';
  const ncbi='https://eutils.ncbi.nlm.nih.gov/entrez/eutils/';
  const list=x=>Array.isArray(x)?x:[];
  const clean=x=>typeof x==='string'?x.replace(/\s+/g,' ').trim():'';
  const value=node=>clean(node?.textContent);
  const validPMID=id=>/^[1-9]\d{0,9}$/.test(id);
  const validDOI=id=>/^10\.\d{4,9}\/[^\s"'<>\\?#%,\u0000-\u001f\u007f]{1,240}$/.test(id)&&
    !id.split('/').some(p=>!p||p==='.'||p==='..');
  const notice=/^(?:(?:author|publisher) )?(?:retracted|retraction|withdrawn|erratum|corrigendum|correction|expression of concern)\b/i;
  const permitted=x=>/^https?:\/\/creativecommons\.org\/(?:licenses\/by\/4\.0|publicdomain\/zero\/1\.0)\/?$/i.test(x||'');
  let nextRequest=0;
  async function request(url,signal) {
    if(url.startsWith(ncbi)) {
      const start=Math.max(Date.now(),nextRequest);
      nextRequest=start+420;
      if(start>Date.now())await new Promise(resolve=>setTimeout(resolve,start-Date.now()));
    }
    if(signal?.aborted)throw signal.reason||new DOMException("Aborted","AbortError");
    const r=await fetch(url,{signal,credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',cache:'no-store'});
    if(!r.ok||Number(r.headers.get('content-length'))>1500000)throw Error('未能读取数据源，请稍后重试');
    const body=await r.text();
    if(body.length>1500000||signal?.aborted)throw Error();
    return body;
  }
  const eutils=(op,args,signal)=>request(ncbi+op+'.fcgi?'+new URLSearchParams({db:'pubmed',tool:'Umbrella',...args}),signal);

  async function pubmed(pmid,doi,signal) {
    const xml=await eutils('efetch',{id:pmid,retmode:'xml'},signal);
    if(/<!ENTITY/i.test(xml))return null;
    const doc=new DOMParser().parseFromString(xml,'application/xml');
    const rows=doc.querySelectorAll('PubmedArticleSet > PubmedArticle');
    if(doc.querySelector('parsererror,ERROR'))throw Error('PubMed 响应异常');
    if(rows.length!==1)return null;
    const row=rows[0],article=row.querySelector('MedlineCitation > Article');
    if(!article||value(row.querySelector('MedlineCitation > PMID'))!==pmid)return null;
    const ids=[...row.querySelectorAll('PubmedData > ArticleIdList > ArticleId[IdType="doi"],Article > ELocationID[EIdType="doi"]')].map(n=>value(n).toLowerCase());
    if(doi&&(!ids.length||ids.some(id=>id!==doi)))return null;
    if(notice.test(value(article.querySelector('ArticleTitle')))||
       [...row.querySelectorAll('PublicationType')].some(n=>/erratum|retract|expression of concern|corrected and republished/i.test(value(n)))||
       [...row.querySelectorAll('CommentsCorrections')].some(n=>/retract|erratum|concern|correctedandrepublished/i.test(n.getAttribute('RefType'))))return null;
    const text=[...article.querySelectorAll(':scope > Abstract > AbstractText')].map(n=>{
      const label=clean(n.getAttribute('Label')),body=value(n);
      return body&&label?label+': '+body:body;
    }).filter(Boolean).join('\n\n');
    if(!text||text.length>20000||/^no abstract available\.?$/i.test(text))return null;
    const authors=[...article.querySelectorAll('AuthorList > Author')].map(a=>value(a.querySelector('CollectiveName'))||
      [value(a.querySelector('ForeName'))||value(a.querySelector('Initials')),value(a.querySelector('LastName'))].filter(Boolean).join(' ')).filter(Boolean);
    const copyright=value(article.querySelector('Abstract > CopyrightInformation'));
    const license=copyright.match(/https?:\/\/creativecommons\.org\/(?:licenses\/by\/4\.0|publicdomain\/zero\/1\.0)\/?(?=$|[ .,)])/i)?.[0];
    return {text,authors,url:'https://pubmed.ncbi.nlm.nih.gov/'+pmid+'/',source:'PubMed',
      rights:(copyright||'摘要版权可能归作者或出版方所有。')+' 仅供个人即时阅读，其他用途请核对原文授权。',
      licenseUrl:license?license.replace(/^http:/i,'https:'):''};
  }

  // No PubMed record: require an effective publisher licence for the version of record.
  async function crossref(doi,signal) {
    const params=new URLSearchParams({filter:'type:journal-article,doi:'+doi,rows:'1',
      select:'DOI,type,title,author,abstract,license,update-to'});
    const m=JSON.parse(await request('https://api.crossref.org/works?'+params,signal)).message;
    const r=m?.items?.[0];
    if(m?.['total-results']!==1||r?.type!=='journal-article'||clean(r.DOI).toLowerCase()!==doi||
       list(r['update-to']).length||notice.test(clean(r.title?.[0])))return null;
    const license=list(r.license).find(x=>x?.['content-version']==='vor'&&permitted(x.URL)&&
      Number.isFinite(x.start?.timestamp)&&x.start.timestamp<=Date.now());
    if(!license||typeof r.abstract!=='string'||r.abstract.length>30000)return null;
    const xml='<root xmlns:jats="urn:jats" xmlns:mml="urn:mml" xmlns:xlink="urn:xlink">'+
      r.abstract.replace(/&nbsp;/gi,' ' )+'</root>';
    const doc=new DOMParser().parseFromString(xml,'application/xml');
    if(doc.querySelector('parsererror'))return null;
    const authors=list(r.author).map(a=>clean(a?.name)||[clean(a?.given),clean(a?.family)].filter(Boolean).join(' ')).filter(Boolean);
    for(const p of doc.getElementsByTagNameNS('*','p'))p.append(' ');
    for(const t of doc.getElementsByTagNameNS('*','title'))t.append(' ');
    const text=value(doc.documentElement);
    if(!authors.length||!text||text.length>20000)return null;
    return {text,authors,url:'https://doi.org/'+doi.split('/').map(encodeURIComponent).join('/'),source:'Crossref',
      rights:license.URL.includes('/zero/')?'CC0 1.0':'CC BY 4.0',licenseUrl:license.URL.replace(/^http:/i,'https:')};
  }

  window.readPublicAbstract=async function(paper,signal) {
    const pmid=String(paper?.pmid||'').trim(),doi=clean(paper?.doi).toLowerCase();
    if((pmid&&!validPMID(pmid))||(doi&&!validDOI(doi))||signal?.aborted||notice.test(clean(paper?.title)))return null;
    if(pmid)return await pubmed(pmid,doi,signal);
    if(!doi)return null;
    const es=JSON.parse(await eutils('esearch',{term:'"'+doi+'"[aid]',retmode:'json',retmax:'2'},signal)).esearchresult;
    if(!es||es.ERROR||!Array.isArray(es.idlist)||es.errorlist?.fieldsnotfound?.length)throw Error('PubMed 检索异常');
    if(es.count==='0'&&!es.idlist.length)return await crossref(doi,signal);
    if(es.count!=='1'||es.idlist.length!==1||!validPMID(es.idlist[0]))return null;
    return await pubmed(es.idlist[0],doi,signal);
  };
})();
