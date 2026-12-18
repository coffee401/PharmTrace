// Run with node --test tests/discovery.test.cjs. No browser or network needed.
const {test}=require('node:test');
const assert=require('node:assert/strict');
global.window={};
require('../discovery.js');
const D=window.UmbrellaDiscovery;

test('multiple dimensions coexist with established topic labels',()=>{
  const p={title:'Transdermal delivery with hydrogel-forming microneedles: a systematic review',
    topics:['药物递送','药物递送']};
  const names=D.labels(p);
  for (const label of ['微针','水凝胶','经皮','综述','药物递送']) assert.ok(names.includes(label),label);
  assert.equal(names.length,new Set(names).size);
  assert.equal(new Set(D.groups.flatMap(g=>g.labels)).size,D.groups.flatMap(g=>g.labels).length);
  assert.strictEqual(D.labels(p),names);
});

test('affiliations, journal defaults and translations do not assign topics',()=>{
  const p={title:'Behavioral analysis of oral cancer treatment',
    titleZh:'口服多肽药物',journal:'Journal of Controlled Release',topics:['药物递送'],topicOrigin:'核心期刊'};
  assert.deepEqual(D.labels(p),[]);
  p.abstract='We measured pharmacokinetics after oral administration of the peptide.';
  assert.deepEqual(new Set(D.labels(p)),new Set(['口服','多肽','药代动力学','研究论文']));
  p.keywords=['siRNA','small molecule drugs'];
  assert.equal(D.labels(p).includes('mRNA'),false);
  assert.equal(D.labels(p).includes('siRNA'),true);
  assert.equal(D.labels(p).includes('小分子药物'),true);
});

test('paper type is conservative, protocols and withdrawal notices remain unclassified',()=>{
  assert.equal(D.kind({type:'Journal Article'}),'');
  assert.equal(D.kind({title:'A critical review of oral peptide delivery'}),'综述');
  assert.equal(D.kind({title:'Retrospective review of case records'}),'');
  assert.equal(D.kind({title:'Drug use: a systematic review protocol'}),'');
  assert.equal(D.kind({type:'已撤稿',title:'A systematic review'}),'');
  assert.equal(D.kind({type:'综述',abstract:'We evaluated the available evidence.'}),'综述');
  assert.equal(D.kind({abstract:'We measured protein levels after treatment.'}),'研究论文');
  assert.equal(D.kind({abstract:'We searched PubMed. We evaluated 228 reports.'}),'');
});

test('saved keywords require all terms on one line, but any line or topic can match',()=>{
  const rules=D.compile({keywords:['lipid nanoparticle','siRNA','张三','10.1234/ab.cd'],topics:['微针']});
  assert.equal(rules.active,true);
  assert.ok(rules({title:'Lipid-based nanoparticles'}));
  assert.ok(rules({title:'benefits of lipid',abstract:'studied nanoparticles'}));
  assert.ok(rules({title:'Microneedle arrays'}));
  assert.ok(rules({keywords:['siRNA']}));
  assert.ok(rules({authors:['张三']}));
  assert.ok(rules({doi:'10.1234/ab.cd'}));
  assert.ok(!rules({title:'mRNA lipid therapy'}));
  assert.ok(!rules({doi:'10.1234/abXcd'}));
  assert.ok(!D.compile({keywords:['RNA']})({title:'mRNA therapeutics'}));
  assert.ok(!D.compile({keywords:['oral']})({title:'behavioral science'}));
  assert.ok(!D.compile({keywords:['.*+']}).active);
  assert.deepEqual(D.clean({topics:[null,'unknown','微针','微针'],keywords:[4,'β–CD','β cd',' β-CD ']}),
    {topics:['微针'],keywords:['β–CD']});
});

test('later translated text and newly added papers match without rebuilding rules',()=>{
  const p={title:'Trial of insulin'};
  const include=D.compile({keywords:['胰岛素']});
  assert.equal(include(p),false);
  p.titleZh='胰岛素试验';
  assert.equal(include(p),true);
  assert.equal(include({abstractZh:'含胰岛素'}),true);
  assert.equal(D.compile(null).active,false);
  assert.equal(D.compile({topics:[]})(p),false);
});
