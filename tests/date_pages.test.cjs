const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.resolve(__dirname,'..'),app=fs.readFileSync(path.join(root,'app.js'),'utf8');
const start=app.indexOf('function buildDatePages('),end=app.indexOf('const pageCount=',start);
assert(start>=0&&end>start);
const declarations=app.match(/const datesPerPage=\d+;/)[0];
const build=vm.runInNewContext(declarations+'\n'+app.slice(start,end)+'\nbuildDatePages');
function check(items,key){
 const normalized=items.slice().sort((a,b)=>key(b).localeCompare(key(a)));
 const expected=[...new Set(normalized.map(key))],ranges=build(normalized,key);
 const covered=[],seen=[];
 for(const r of ranges){
  const segment=normalized.slice(r.start,r.end);
  assert.equal(r.start,covered.length);
  assert.equal(r.end-r.start,segment.length);
  assert(r.keys.length>0&&r.keys.length<=7);
  assert.deepEqual(Array.from(r.keys),Array.from(new Set(segment.map(key))));
  covered.push(...segment);seen.push(...r.keys);
 }
 assert.equal(ranges.length,Math.ceil(expected.length/7));
 assert.deepEqual(covered,normalized);
 assert.deepEqual(seen,expected);
 return ranges;
}
test('actual date partition function: grouped dense dates, sparse dates, missing precision, empty results',()=>{
 for(const n of [0,1,6,7,8,14,15,106]){
  const items=[];
  for(let i=0;i<n;i++){
   const date=new Date(Date.UTC(2026,0,1+i*2)).toISOString().slice(0,10);
   for(let j=0;j<(i===0?1000:i%12+1);j++)items.push({date,id:items.length});
  }
  check(items,p=>p.date);
 }
 check(['2026','2026-12','2026-12-01','','2026-11','2025','2025-01','2025-01-03','2026-12-01'].map((date,id)=>({date,id})),p=>p.date);
});
test('actual source date partition against production feed in both modes',()=>{
 const raw=fs.readFileSync(path.join(root,'data/feed.js'),'utf8'),feed=JSON.parse(raw.slice(raw.indexOf('{'),raw.lastIndexOf('}')+1));
 for(const axis of ['date','firstSeen']){
  const ranges=check(feed.papers,p=>p[axis]||'');
  assert.equal(ranges.reduce((n,r)=>n+r.end-r.start,0),feed.papers.length);
  console.log(axis,feed.papers.length,'papers',ranges.length,'pages',Math.max(...ranges.map(r=>r.end-r.start)),'max page size');
 }
});
test('actual source function across 1,000 deterministic variable density patterns',()=>{
 let seed=0x12345678;
 const rand=()=>{seed=(1664525*seed+1013904223)>>>0;return seed/2**32};
 for(let trial=0;trial<1000;trial++){
  const n=Math.floor(rand()*100),items=[];
  for(let i=0;i<n;i++){
   const date=new Date(Date.UTC(2026,0,1+i*(trial%3+1))).toISOString().slice(0,10);
   for(let j=0,m=1+Math.floor(rand()*17);j<m;j++)items.push({date,id:items.length,firstSeen:j%3===0?'2027-01-01':date});
  }
  if(trial%10===0)items.push({date:'',id:items.length,firstSeen:''});
  check(items,p=>p.date);check(items,p=>p.firstSeen);
 }
});
