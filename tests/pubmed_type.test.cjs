// Offline parity between the global query and historical day lookup.
const {test}=require('node:test');
const assert=require('node:assert/strict');
global.window={};
require('../refresh.js');
require('../search-pubmed.js');
const search=window.searchUmbrellaPubMed;

test('notices take priority over classification and bare journal records stay unknown',()=>{
  for(const [term,label] of Object.entries({
    'Retracted Publication':'已撤稿','Retraction of Publication':'撤稿通知',
    'Published Erratum':'勘误','Expression of Concern':'关注声明'
  })) assert.equal(search.articleType(['Review',term]),label);
  for(const raw of [null,{},['Journal Article'],['Clinical Trial Protocol','Clinical Trial'],
      ['Randomized Controlled Trial as Topic'],['Research Support, Non-U.S. Gov’t']])
    assert.equal(search.articleType(raw),'');
});

test('PubMed manual and online search agree, including review precedence',async t=>{
  const data=[
    [['Clinical Trial, Phase II'],'研究论文'],[['Comparative Study','Meta-Analysis'],'综述'],
    [['Observational Study'],'研究论文'],[['Network Meta-Analysis'],'综述'],
    [['Journal Article'],''],[['Scoping Review'],'综述']
  ];
  const day='2021-08-05',ids=data.map((_,i)=>String(2000+i));
  const result={uids:ids};
  for(const [i,id] of ids.entries()) result[id]={uid:id,title:'Controlled release '+id,fulljournalname:'Test Journal',
    issn:'0000-9999',pubtype:data[i][0],epubdate:day};
  t.mock.method(global,'fetch',async url=>{
    const parsed=new URL(url);
    const payload=parsed.hostname==='api.crossref.org'?{message:{items:[],'total-results':0}}:
      parsed.pathname.endsWith('esearch.fcgi')?{esearchresult:{count:String(ids.length),idlist:ids}}:{result};
    return new Response(JSON.stringify(payload));
  });
  const catalog={topics:[{name:'药物递送',terms:['controlled release']}],
    journals:[{name:'Test Journal',issn:'0000-9999',core:true,topic:'药物递送'}]};
  const responses=await Promise.all([search({query:'controlled release',from:day,to:day}),window.umbrellaQuickCheck(catalog,day)]);
  for(const {items} of responses){
    assert.equal(items.length,data.length);
    for(const {pmid,type} of items) assert.equal(type,data[ids.indexOf(pmid)][1]);
  }
});
