// Conservative screening for local draft translations. This is not a scientific review.
(() => {
  'use strict';
  const terms={
  "oral microbiome": "口腔微生物组|口腔菌群|口腔微生物群",
  "oral microbiota": "口腔菌群|口腔微生物群",
  "oral cavity": "口腔",
  "oral mucosa": "口腔黏膜|口腔粘膜",
  "periodontal": "牙周",
  "caries": "龋",
  "mucosal": "黏膜|粘膜",
  "antibiotics": "抗生素|抗菌药",
  "probiotics": "益生菌",
  "prebiotics": "益生元",
  "postbiotics": "后生元",
  "synbiotics": "合生元",
  "innate immune system": "先天免疫系统|固有免疫系统|天然免疫系统",
  "innate immunity": "固有免疫|先天免疫|天然免疫",
  "adaptive immunity": "适应性免疫|获得性免疫",
  "mechanical cues": "力学信号|机械信号|力学刺激",
  "mitochondrial fusion": "线粒体融合",
  "outer mitochondrial membrane": "线粒体外膜",
  "graphene oxide": "氧化石墨烯",
  "polyethylenimine": "聚乙烯亚胺",
  "polyethyleneimine": "聚乙烯亚胺",
  "plasma concentration": "血浆浓度|血药浓度",
  "phase separation": "相分离",
  "renal clearance": "肾清除",
  "half-life": "半衰期",
  "systematic review": "系统评价|系统综述|系统性综述",
  "meta-analysis": "荟萃分析|meta分析|meta-分析",
  "randomized controlled trial": "随机对照试验|随机对照研究|随机对照临床试验",
  "adverse events": "不良事件|不良反应",
  "adverse reactions": "不良反应",
  "placebo": "安慰剂",
  "double-blind": "双盲",
  "in vitro": "体外",
  "in vivo": "体内|活体",
  "bioavailability": "生物利用度|生物可利用度",
  "bioequivalence": "生物等效",
  "drug delivery": "药物递送|给药|药物传递|药物输送|载药",
  "drug release": "药物释放|释药",
  "pharmacokinetics": "药代动力学|药动学|药物动力学|药物代谢动力学",
  "pharmacodynamics": "药效学|药效动力学",
  "excipient": "辅料|赋形剂",
  "oral administration": "口服|经口",
  "intravenous": "静脉",
  "intranasal": "鼻内|经鼻|鼻腔",
  "subcutaneous": "皮下",
  "blood-brain barrier": "血脑屏障|血-脑屏障",
  "liposome": "脂质体",
  "microneedle": "微针",
  "encapsulation efficiency": "包封率|包封效率|封装效率",
  "drug loading": "载药|药物负载",
  "dissolution rate": "溶出速率|溶出率|溶解速率|溶出速度",
  "stratum corneum": "角质层",
  "permeability": "通透性|渗透性|渗透率|透过性",
  "cytotoxicity": "细胞毒",
  "cell viability": "细胞活力|细胞存活|细胞活性",
  "hydrogel": "水凝胶"
};
  const norm=s=>s.normalize('NFKC').replace(/−/g,'-').replace(/μ/g,'µ').replace(/(\d),(?=\d{3}\b)/g,'$1');
  const same=(a,b)=>a.sort().join('|')===b.sort().join('|');
  const numbers=s=>(s.replace(/(\d)\s*[-–—]\s*(?=\d)/g,'$1 ').match(/(?:[<>≤≥]=?\s*)?-?(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?\s*%?/g)||[])
    .map(x=>x.replace(/\s/g,'').replace(/^(-?)0\./,'$1.').replace('<=','≤').replace('>=','≥'));
  function units(s) {
    const map={'毫伏':'mV','毫瓦':'mW','伏特':'V','瓦特':'W','毫克':'mg','微克':'µg','纳克':'ng','千克':'kg','公斤':'kg','毫升':'ml','微升':'µl','厘米':'cm','毫米':'mm',
      '微米':'µm','纳米':'nm','分钟':'min','小时':'h','天':'d','秒':'s','摄氏度':'°C','升':'l','克':'g'};
    s=s.replace(/毫伏|毫瓦|伏特|瓦特|毫克|微克|纳克|千克|公斤|毫升|微升|厘米|毫米|微米|纳米|分钟|小时|天|秒|摄氏度|升|克/g,x=>map[x])
      .replace(/hours?|hrs?/gi,'h').replace(/minutes?|mins?/gi,'min').replace(/days?/gi,'d').replace(/seconds?|secs?/gi,'s');
    return Array.from(s.matchAll(/(\d+(?:\.\d+)?|\.\d+)(?:[eE]([+-]?\d+))?\s*(mg|[µu]g|ng|kg|pg|g|[mdµu]?[Ll]|cm|mm|[µu]m|nm|[mµun]?M|[mµun]?mol|min|h|s|d|°C|mV|V|mW|W|mPa|Pa|mmHg|kPa|Da|kDa|IU|Gy|ms|m2|cm2)((?:\s*\/\s*(?:kg|[mdµu]?[Ll]|h|min|s|g|m2|cm2|d))*)(?![A-Za-z])/g),
      m=>m[1].replace(/^0\./,'.')+(m[2]?'e'+Number(m[2]):'')+(m[3]+m[4]).replace(/\s/g,'').replace(/L/g,'l').replace(/u/g,'µ'));
  }
  // Link each endpoint or percentage to its own clause. Skip repeated and
  // ambiguous anchors rather than assuming both languages use the same order.
  function claims(text,zh) {
    const found=new Map();
    const up=zh?/提高|增[大强多高加]|上调|升高|上升|提升|改善|促进|高于/:
      /\b(?:increas(?:e[ds]?|ing)|rose|higher|enhanced|upregulated)\b/i;
    const down=zh?/降低|降至|下降|下调|减[弱少小轻]|抑制|低于|缩小/:
      /\b(?:decreas(?:e[ds]?|ing)|fell|lower|declined|reduced|downregulated)\b/i;
    const neg=zh?/未|无|没有|不|并非|缺乏|没能/:/\b(?:not(?! only)|never|no (?:change|significant|difference)|failed to)\b/i;
    for(const part of text.split(/[。;!?\n]+|,(?!\d)|\.(?=\s|$|[\u3400-\u9fff])|\s+(?:and|but|whereas|while)\s+|而|但|并且/i)){
      const codes=new Set(part.match(/\b(?:mRNA|siRNA|miRNA|DNA|RNA|PLGA|PEG|Cmax|AUC|IC50|EC50|Tmax|LD50|HPLC|H2O2|ATP|CYP\d[A-Z]\d+|CD\d{1,3}|TNF-α|IL-\d+)\b/g)||[]);
      const values=new Set(numbers(part).filter(x=>x.endsWith('%')).map(x=>x.replace(/^[<>≤≥+-]/,'')));
      const claim={direction:Number(up.test(part))-Number(down.test(part)),neg:neg.test(part),percent:[...values][0]};
      for(const key of [...codes,...values])found.set(key,found.has(key)||codes.size>1||values.size>1?null:claim);
    }
    return found;
  }
  function sections(text) {
    const labels=[...text.matchAll(/(?:^|[\s.。;])(?:materials and )?(methods|results|conclusions?|(?:材料与|研究)?方法|结果|结论)\s*:/gi)];
    const result=new Map();
    for(const [i,m] of labels.entries()){
      const name=m[1].toLowerCase();
      const key=({methods:'方法',results:'结果',conclusion:'结论',conclusions:'结论'})[name]||name.slice(-2);
      if(result.has(key))return new Map();
      result.set(key,numbers(text.slice(m.index+m[0].length,labels[i+1]?.index)));
    }
    return result;
  }
  function claimProblem(en,cn){
    const src=sections(en),dst=sections(cn);
    if(src.size>1&&src.size===dst.size&&[...src.keys()].every(k=>dst.has(k))){
      for(const [k,v] of src)if(!same(v,dst.get(k)))return '结构化摘要的分段数据不对应';
    }
    for(const span of cn.match(/[A-Za-z]+(?:[ \t]+[A-Za-z]+){4,}/g)||[]){
      if(/\b(?:is|are|was|were|has|have|had|showed|found|demonstrated|observed|indicate[sd]?|suggest[sd]?)\b/i.test(span))return '摘要残留未译英文语句';
    }
    const targets=claims(cn,true);
    for(const [key,a] of claims(en,false)){
      const b=targets.get(key);
      if(!a||!b)continue;
      if(a.percent&&b.percent&&a.percent!==b.percent)return '指标与百分比对应异常';
      if(a.direction*b.direction<0)return '同一指标的变化方向可能相反';
      if(a.neg&&!b.neg&&(a.direction||b.direction))return '同一指标的否定限定可能遗漏';
    }
    return '';
  }
  window.validateReadingQuantities=(english,zh)=>{
    const en=norm(english),cn=norm(zh);
    if(!same(numbers(en),numbers(cn)))return '数值或比较符不一致';
    if(!same(units(en),units(cn)))return '剂量或计量单位不一致';
    return claimProblem(en,cn);
  };
  window.validateAbstractTranslation=(english,zh)=>{
    if(typeof english!=='string'||typeof zh!=='string'||!english.trim()||!zh.trim())return '摘要或译文为空';
    const en=norm(english.trim()),cn=norm(zh.trim());
    for(const [term,values] of Object.entries(terms)){
      if(new RegExp('\\b'+term+(term.endsWith('s')?'':'s?')+'\\b','i').test(en)&&!values.split('|').some(w=>cn.toLowerCase().includes(w)))return '专业术语缺失或误译';
    }
    const ratio=cn.replace(/\s/g,'').length/en.replace(/\s/g,'').length;
    if(!/\p{Script=Han}/u.test(cn)||ratio<0.14||ratio>1.65)return '译文长度或语言异常';
    const parts=cn.split(/[。！？\n]/).map(x=>x.trim()).filter(x=>x.length>=12);
    if(new Set(parts).size!==parts.length||/(.{10,})\1/u.test(cn.slice(0,4000)))return '译文存在重复片段';
    if(!same(numbers(en),numbers(cn)))return '数值、百分比或比较符不一致';
    if(!same(units(en),units(cn)))return '剂量、时间或计量单位不一致';
    const issue=claimProblem(en,cn);
    if(issue)return issue;
    for(const token of new Set(en.match(/\b(?:[A-Z]{2,}[A-Z0-9]*|[a-z]{1,2}[A-Z]{2,})s?\b/g)||[])){
      const stem=token.replace(/s$/,'');
      if(!/^(?:AND|OR|NOT|IN|TO|OF|ON|BY|AS|AT|AN|IS|THE|WITH|BACKGROUND|METHODS|RESULTS|CONCLUSIONS?|OBJECTIVES?|PURPOSE|ABSTRACT|AIM)$/.test(stem)
         && !new RegExp('\\b'+stem+'s?\\b').test(cn))return '关键缩写可能遗漏或改变';
    }
    if(/(?:^抽象|机车|航空母舰|型飞机|药物车辆|毒品|交付|外线线粒体膜|线粒体聚变|聚乙烯[（(]PEI[）)]|自由的gingival|药物快递|药物交货|药物分娩|药物送货|药物传送带|毒品递送)/.test(cn))return '专业术语可能误译';
    if((/\bliposomes?\b/i.test(en)&&/脂肪瘤/.test(cn))||
       (/\bvehicles?\b/i.test(en)&&/车辆|交通工具/.test(cn))||
       (/\bcarriers?\b/i.test(en)&&/航空母舰|承运人/.test(cn))||
       (/\bdrug loading\b/i.test(en)&&/药物装车/.test(cn)))return '专业术语可能误译';
    const cues=[
      [/\b(?:not|no|neither|never|without|failed to|didn['’]t|cannot|lack(?:ed|s)? of)\b/i,/不|无|未|没|非|缺乏|避免|难以|并非/,'否定含义可能遗漏'],
      [/\b(?:increas(?:e[ds]?|ing)|higher|enhanc(?:e[ds]?|ing)|upregulated|rose)\b/i,/增|升|高|强化|强|上调|改善|促进|更多|提升|加大/,'增加方向可能误译'],
      [/\b(?:decreas(?:e[ds]?|ing)|reduc(?:e[ds]?|ing)|lower|downregulated|declined)\b/i,/降|减|低|下调|下降|缓解|缩小|抑制|更少|削弱/,'降低方向可能误译']
    ];
    for(const [source,target,reason] of cues)if(source.test(en)&&!target.test(cn))return reason;
    return '';
  };
})();
