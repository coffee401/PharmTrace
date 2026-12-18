// A paper can match many dimensions. Classify original metadata, never the
// journal's default topic or a possibly incomplete machine translation.
(() => {
'use strict';
const dimensions = {
  研究方向: {
    药物递送: /\b(?:drug (?:delivery|carriers?|targeting)|(?:targeted|intracellular|brain|gene|payload|therapeutic|peptide|protein|nucleic acid|rna|sirna|mrna) delivery|prodrugs?|antibody drug conjugates?)\b|药物递送|靶向递送|前药/,
    制剂工程: /\b(?:pharmaceutical (?:formulations?|manufacturing|3d printing)|dosage forms?|direct compression|hot melt extrusion|tablet (?:coating|formulations?)|lyophili[sz]ation|wet granulation|roller compaction)\b|制剂工艺|热熔挤出|湿法制粒/,
    纳米药物: /\b(?:nanomedicines?|nanocarriers?|liposomes?|liposomal|nanodrugs?|nanotherap(?:ies|y|eutics?)|(?:polymeric|lipid) nanoparticles?|nanoformulations?|nanosuspensions?|nanoemulsions?|nanoparticle (?:mediated )?(?:drug )?delivery)\b|纳米药物|纳米载体|脂质体|脂质纳米颗粒/,
    核酸与生物药: /\b(?:(?:mrna|sirna|gene|protein|peptide|rna|nucleic acid|oligonucleotide|antibody|biologic) (?:formulations?|therapeutics?|delivery|vaccines?)|therapeutic (?:proteins?|peptides?|antibodies|oligonucleotides?))\b|核酸药物|蛋白质药物|生物大分子递送/,
    缓控释与长效制剂: /\b(?:(?:controlled|extended|sustained|delayed|modified|prolonged) (?:drug )?release|long acting (?:injectables?|formulations?|implants?|injections?)|injectable depots?|depot injections?)\b|缓释制剂|控释制剂|缓控释|长效制剂/,
    生物药剂学: /\b(?:biopharmaceutics|bioavailability|bioequivalence|biowaivers?|intestinal permeability|drug absorption|in vitro dissolution)\b|生物药剂学|生物等效性|生物利用度/,
    药代动力学: /\b(?:pharmacokinetics?|pbpk|pbbm)\b|药代动力学|药物动力学/,
    药用材料: /\b(?:excipients?|pharmaceutical polymers?|injectable hydrogels?|drug loaded (?:hydrogels?|scaffolds?|micelles?))\b|药用辅料|药用材料/,
    物理药剂学: /\b(?:amorphous solid dispersions?|pharmaceutical (?:co ?crystals?|polymorphism)|drug (?:solubility|polymorphism)|solid state pharmaceutics)\b|无定形固体分散体|药物共晶|药物多晶型/,
    计算药剂学: /\b(?:computational pharmaceutics|physiologically based biopharmaceutics|in silico (?:formulation|dissolution|drug delivery)|(?:machine learning|ai) (?:assisted |driven |based )?formulation design)\b|计算药剂学|计算制剂学/,
    经皮与黏膜给药: /\b(?:transdermal|microneedles?|mucoadhesive|(?:buccal|mucosal|intranasal|nasal|ocular) delivery)\b|经皮给药|黏膜递送/,
    'X-PDT': /\b(?:x ?pdt|radiodynamic therapy|x ray (?:induced |activated |triggered )?photodynamic)\b|射线诱导光动力/,
    室温磷光: /\b(?:room temperature phosphorescen(?:t|ce)|organic afterglow)\b|室温磷光/,
    闪烁体: /\b(?:nanoscintillators?|scintillators?|x ray scintillation|radioluminescence)\b|闪烁体/
  },
  研究对象: {
    脂质纳米颗粒: /\b(?:lipid (?:based )?nanoparticles?|lnps?)\b|脂质纳米颗粒|脂质纳米粒/,
    脂质体: /\b(?:liposomes?|liposomal)\b|脂质体/,
    水凝胶: /\bhydrogels?\b|水凝胶/,
    微针: /\bmicroneedles?\b|微针/,
    辅料: /\bexcipients?\b|药用辅料/,
    小分子药物: /\bsmall molecule (?:drugs?|inhibitors?|therapeutics?)\b|小分子药物/,
    多肽: /\b(?:polypeptides?|peptides?)\b|多肽/,
    蛋白质药物: /\b(?:therapeutic proteins?|protein (?:drugs?|therapeutics?|delivery|formulations?))\b|蛋白质?药物/,
    抗体: /\b(?:antibodies|antibody)\b|抗体/,
    mRNA: /\b(?:mrna|messenger rna)\b|信使核糖核酸/,
    siRNA: /\b(?:sirnas?|small interfering rnas?)\b|小干扰核糖核酸/
  },
  给药途径: {
    口服: /\b(?:orally (?:administered|delivered)|oral (?:drug |peptide |protein |insulin |vaccine )?(?:administration|delivery|dosage|formulations?|bioavailability|absorption|dosing|routes?|tablets?|capsules?|suspensions?|nanocarriers?))\b|口服/,
    静脉: /\b(?:intravenous(?:ly)?|i v (?:injection|administration))\b|静脉给药|静脉注射/,
    皮下: /\b(?:subcutaneous(?:ly)? (?:injections?|administration|delivery|infusions?|administered|injected|dosing)|injected subcutaneously)\b|皮下给药|皮下注射/,
    经皮: /\btransdermal(?:ly)?\b|经皮(?:给药|递送|吸收|制剂)/,
    鼻腔: /\b(?:intranasal(?:ly)?|nasal (?:sprays?|delivery|administration|formulations?)|nose to brain delivery)\b|鼻腔给药|鼻内递送/,
    肺部吸入: /\b(?:dry powder inhalers?|pulmonary (?:administration|(?:drug )?delivery)|inhal(?:able|ed) (?:formulations?|drugs?|nanoparticles?)|inhalation (?:delivery|therapy))\b|吸入给药|肺部递送/,
    眼部: /\b(?:eye drops?|(?:ocular|ophthalmic) (?:administration|(?:drug )?delivery|formulations?)|intravitreal injections?)\b|眼部给药|眼部递送|滴眼液/
  },
  文献类型: {
    研究论文: null, 综述: null
  }
};
const groups = Object.entries(dimensions).map(([name,items])=>({name,labels:Object.keys(items)}));
const known = new Set(groups.flatMap(g=>g.labels));
const patterns = Object.values(dimensions).flatMap(d=>Object.entries(d)).filter(([,rx])=>rx);
const norm = s=>String(s || '').normalize('NFKC').toLowerCase().replace(/[\u200b-\u200d]/g,'').replace(/[\s‐‑‒–—−-]+/gu,' ').trim();
const list = x=>Array.isArray(x) ? x.filter(t=>typeof t==='string' && t.trim()) : [];
const cache = new WeakMap();
function articleKind(type,title,abstract) {
  if (/撤稿|勘误|关注声明|社论|协议|retract|erratum|editorial|protocol/.test(type) ||
      /^(?:retraction|correction|erratum|corrigendum|editorial|comment on|expression of concern)\b|\b(?:study protocol|(?:review|trial|study) protocol|protocol for (?:a |an )?(?:systematic|scoping|randomi[sz]ed))\b/.test(title)) return '';
  if (/综述|荟萃分析|\breview\b|meta analys[ie]s/.test(type)) return '综述';
  if (/研究论文|原创研究|临床试验|\b(?:research article|original research|clinical trial|observational study)\b/.test(type)) return '研究论文';
  if (/\b(?:(?:systematic|scoping|narrative|comprehensive|mini|literature|critical|integrative|umbrella|state of the art) review|meta analys[ie]s|a review (?:of|on)|review and perspectives)\b|\ba review[.!]?$|综述/.test(title) ||
      /\b(?:in this review[ ,]|we review (?:the|recent)|this (?:systematic |scoping |narrative )?review (?:aims|describes|summari[sz]es|examines|explores|discusses|provides|presents|highlights|focuses))/.test(abstract)) return '综述';
  if (/\b(?:systematic review|pooled (?:estimate|analysis)|search strategy|literature search|reviewed (?:the )?literature|we searched (?:the )?(?:pubmed|embase)|meta analys[ie]s)\b/.test(abstract)) return '';
  // Generic "journal article" and a missing publication type prove nothing.
  if (/\b(?:in vitro (?:and in vivo )?(?:study|evaluation|characteri[sz]ation)|in vivo study|in vitro and in vivo (?:assessment|investigation)|cohort study|experimental study|clinical study|cross sectional study|retrospective study|case control study|randomi[sz]ed (?:controlled |clinical )?trial|phase (?:i{1,3}|iv|[1-4]) (?:clinical )?trial)\b/.test(title) ||
      /\b(?:in this (?:study|work)[, ]+we (?:developed|prepared|designed|evaluated|synthesi[sz]ed|investigated|fabricated|tested)|we (?:randomi[sz]ed|enrolled|recruited|fabricated|synthesi[sz]ed|designed|developed|investigated|prepared|tested|measured|evaluated|demonstrate|demonstrated)|our (?:results|findings) (?:showed|demonstrated|revealed))\b/.test(abstract) ||
      (/\bmethods\b/.test(abstract) && /\bresults\b/.test(abstract) && /\b(?:were (?:prepared|measured|compared|randomi[sz]ed|analy[sz]ed|tested|assigned|administered|treated|evaluated)|was (?:determined|measured|evaluated|investigated))\b/.test(abstract))) return '研究论文';
  return '';
}
function classify(p) {
  const hit=cache.get(p);
  if (hit && hit.title===p.title && hit.abstract===p.abstract && hit.type===p.type &&
      hit.keywords===p.keywords && hit.topics===p.topics && hit.origin===p.topicOrigin) return hit;
  const title=norm(p.title), abstract=norm(p.abstract);
  const keywords=Array.isArray(p.keywords) ? list(p.keywords) : [p.keywords];
  const primary=[title,...keywords.map(norm)].join('\n');
  const kind=articleKind(norm(p.type),title,abstract);
  const labels=new Set();
  // Put title/keyword evidence first so brief cards prioritise specific tags.
  for (const [name,rx] of patterns) if (rx.test(primary)) labels.add(name);
  if (p.topicOrigin!=='核心期刊' && p.scope!=='观察') for (const name of list(p.topics)) {
    if (!Object.prototype.hasOwnProperty.call(dimensions.文献类型,name)) labels.add(name);
  }
  if (abstract) for (const [name,rx] of patterns) if (!labels.has(name) && rx.test(abstract)) labels.add(name);
  if (kind) labels.add(kind);
  const result={title:p.title,abstract:p.abstract,type:p.type,keywords:p.keywords,topics:p.topics,
    origin:p.topicOrigin,labels:Object.freeze([...labels]),kind};
  cache.set(p,result);
  return result;
}
const labels = p=>classify(p).labels;
const kind = p=>classify(p).kind;

// Each line is an alternative rule. Within a line require every term on the
// same paper. Literal terms only: user text cannot supply regular expressions.
const maxLines=40, maxChars=320;
function clean(rules) {
  const topics=[...new Set(list(rules?.topics).filter(name=>known.has(name)))];
  const seen=new Set(), keywords=[];
  for (const raw of list(rules?.keywords)) {
    const line=raw.trim().replace(/\s+/gu,' '), key=norm(line);
    if (line.length>maxChars || !/[\p{L}\p{N}]/u.test(key) || seen.has(key)) continue;
    keywords.push(line);
    seen.add(key);
    if (keywords.length===maxLines) break;
  }
  return {topics,keywords};
}
function termMatcher(word) {
  const escaped=word.replace(/[.*+?^$()|[\]\\]/g,'\\$&');
  // Prevent RNA matching mRNA and oral matching behavioral. Allow ordinary
  // English plurals (lipid nanoparticles) without stripping drug suffixes.
  const stem=/^(?:lnp|sirna|nanoparticle|liposome|particle|molecule|peptide|micelle|vesicle|prodrug|drug|tablet|nanocarrier|protein|carrier|formulation|hydrogel|excipient|capsule|scaffold|microneedle|inhibitor|polymer|lipid|vaccine|antigen)$/.test(word);
  const left=/^[a-z0-9]/.test(word) ? '(?:^|[^a-z0-9])' : '';
  const right=/[a-z0-9]$/.test(word) ? '(?![a-z0-9])' : '';
  return new RegExp(left+escaped+(stem?'s?':'')+right,'u');
}
function compile(rules) {
  const {topics,keywords}=clean(rules);
  const selected=new Set(topics);
  const tests=keywords.map(line=>norm(line).split(' ').filter(w=>/[\p{L}\p{N}]/u.test(w)).map(termMatcher));
  const predicate=p=>{
    if (selected.size && labels(p).some(name=>selected.has(name))) return true;
    if (!tests.length) return false;
    const text=norm([p.title,p.titleZh,p.abstract,p.abstractZh,p.doi,p.pmid,
      list(p.authors).join(' '),Array.isArray(p.keywords)?list(p.keywords).join(' '):p.keywords].join(' '));
    return tests.some(terms=>terms.every(rx=>rx.test(text)));
  };
  predicate.active=!!(selected.size || tests.length);
  return predicate;
}
// Research groups are personal PubMed author queries. Generate field tags from
// validated fields only, never from a group label or an imported search string.
function authorTerm(value) {
  const s=value.replace(/^https?:\/\/orcid\.org\//i,'').trim();
  if (/^(?:\d{4}-?){3}\d{3}[\dX]$/i.test(s)) {
    const digits=s.replace(/-/g,'').toUpperCase();
    let total=0;
    for(const n of digits.slice(0,15))total=2*(total+Number(n));
    if ('0123456789X'[(12-total%11)%11]!==digits[15])return '';
    return 'orcid '+digits.match(/.{4}/g).join('-')+'[auid]';
  }
  if (!/^[\p{Script=Latin}\p{M} ’'.,-]{2,85}$/u.test(s)||!/\p{Script=Latin}/u.test(s))return '';
  return '"'+s.replace(/[,\.]+/g,' ').trim().replace(/\s+/g,' ')+'"[au]';
}
function lab(input) {
  const {name,authors,affiliation=''}=input||{};
  if (![name,authors,affiliation].every(s=>typeof s==='string'))return null;
  const label=name.trim(),members=[...new Set(authors.split(/[\n;；]/).map(v=>v.trim()).filter(Boolean))];
  const org=affiliation.trim().replace(/\s+/g,' '), terms=members.map(authorTerm);
  if (!label||label.length>60||!terms.length||terms.length>12||terms.some(v=>!v)||
      org.length>120||/[\p{Script=Han}"\[\]<>]/u.test(org))return null;
  const query='('+terms.join(' OR ')+')'+(org?' AND "'+org+'"[ad]':'');
  if (encodeURIComponent(query).length>1500)return null;
  return {name:label,authors:members.join('\n'),affiliation:org,query};
}
function labInputs(root,labs,update) {
  root.innerHTML='<div class="labHeading"><strong>课题组追踪</strong><button type="button" id="addLab" class="plainBtn">＋ 添加课题组</button></div>'+
    '<div id="labRows"></div>'+
    '<p id="labHelp">保存后，每次打开本站自动向 PubMed 查询成员署名和机构。组名仅存本机。在「我的关注」点组名可查历年论文。</p>';
  const rows=root.querySelector('#labRows');
  const add=root.querySelector('#addLab');
  function insert(data) {
    const item=document.createElement('div');
    item.className='labRow';
    item.innerHTML='<div class="labHeading"><label>组名<input class="labName" required maxlength="60" placeholder="如 纳米递送组"></label><button type="button" class="plainBtn labRemove">移除</button></div>'+
      '<label>成员署名或 ORCID，每行一人<textarea class="labAuthors" required rows="2" maxlength="1100" placeholder="如 Zhang XY 或 ORCID" spellcheck="false"></textarea></label>'+
      '<label>英文机构名（可选）<input class="labAffiliation" maxlength="120" placeholder="如 Fudan University"></label>'+
      '<p>任一成员署名即匹配。同名建议用 ORCID，缺少标识的论文可能漏掉。机构按整篇论文筛选，无法确认成员归属。</p>';
    const name=item.querySelector('.labName');
    name.value=data?.name||'';
    item.querySelector('.labAuthors').value=data?.authors||'';
    item.querySelector('.labAffiliation').value=data?.affiliation||'';
    item.querySelector('button').onclick=()=>{item.remove();update();add.focus()};
    rows.append(item);
    if(!data){update();name.focus()}
  }
  labs.forEach(insert);
  add.onclick=()=>insert();
  return ()=>{
    const seen=new Set();
    return [...rows.children].map(row=>{
      const name=row.querySelector('.labName'),authors=row.querySelector('.labAuthors'),org=row.querySelector('.labAffiliation');
      const result=lab({name:name.value,authors:authors.value,affiliation:org.value});
      const duplicate=seen.has(norm(name.value));
      name.setCustomValidity(!name.value.trim()?'请输入组名':duplicate?'该组名已使用，请更换名称。':'');
      seen.add(norm(name.value));
      org.setCustomValidity(/[\p{Script=Han}"\[\]<>]/u.test(org.value)?'请填写英文机构名，不含双引号或方括号。':'');
      authors.setCustomValidity(!result&&org.validity.valid&&name.validity.valid?'请检查英文署名或 ORCID 校验位，限 12 人，每行一人。':'');
      return result;
    });
  };
}
function edit({openPanel,closePanel,rules,query='',save,labs}) {
  const current=clean(rules);
  const selected=new Set(current.topics);
  const sets=groups.map(({name,labels})=>'<fieldset><legend>'+name+'</legend><div>'+
    labels.map(label=>'<label><input type="checkbox" value="'+label+'"'+
      (selected.has(label)?' checked':'')+'><span>'+label+'</span></label>').join('')+'</div></fieldset>');
  openPanel('关注设置',
    '<form id="followEditor" autocomplete="off">'+
    '<p>「我的关注」会自动筛选现有和新到的论文，满足任一条件即可。期刊可在「期刊」页关注。</p>'+
    (labs?'<section id="labFollows"></section>':'')+
    '<label for="followQueries"><strong>关键词</strong></label>'+
    '<textarea id="followQueries" rows="2" aria-describedby="followHelp" spellcheck="false" placeholder="如 oral peptide delivery"></textarea>'+
    '<p id="followHelp">每行一组，空格分隔的词须同时出现。匹配中英文题名、摘要、关键词、作者和文献编号。</p>'+
    sets.join('')+
    '<p>标签根据原始题录和可用摘要推断，可能遗漏。设置仅存于当前浏览器，关键词不会发送至外部数据库。</p>'+
    '<div class="btns"><button class="plainBtn" type="button" id="clearFollows">清空条件</button>'+
    '<button class="boxbtn primary" type="submit">保存关注</button></div></form>');
  const form=document.getElementById('followEditor');
  const field=form.querySelector('#followQueries');
  const getLabs=labs?labInputs(form.querySelector('#labFollows'),labs,update):()=>[];
  const boxes=[...form.querySelectorAll('input[type=checkbox]')];
  const reset=form.querySelector('#clearFollows');
  const lines=current.keywords.slice();
  if (typeof query==='string' && query.trim() && !lines.some(x=>norm(x)===norm(query))) lines.push(query.trim());
  field.value=lines.join('\n');
  function update() {
    const parts=field.value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
    const terms=clean({keywords:parts});
    let error='';
    if (parts.some(x=>x.length>maxChars)) error='每组关键词最多 '+maxChars+' 个字符。';
    else if (parts.some(x=>!(/[\p{L}\p{N}]/u.test(norm(x))))) error='每组关键词至少包含一个字母、汉字或数字。';
    else if (new Set(parts.map(norm)).size>maxLines) error='最多可保存 '+maxLines+' 组关键词。';
    field.setCustomValidity(error);
    terms.topics=boxes.filter(box=>box.checked).map(box=>box.value);
    const tracked=getLabs();
    reset.disabled=!parts.length && !terms.topics.length && !tracked.length;
    return terms;
  }
  form.addEventListener('input',update);
  reset.addEventListener('click',()=>{
    boxes.forEach(b=>b.checked=false);
    field.value='';
    form.querySelector('#labRows')?.replaceChildren();
    update();
    field.focus();
  });
  form.addEventListener('submit',event=>{
    event.preventDefault();
    const next=update();
    if (!form.reportValidity()) return;
    closePanel();
    save(next,getLabs());
  });
  update();
}
window.UmbrellaDiscovery=Object.freeze({groups,kind,labels,clean,compile,edit,lab});
})();
