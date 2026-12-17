// Conservative screening for local draft translations. This is not a scientific review.
(() => {
  'use strict';
  const norm=s=>s.normalize('NFKC').replace(/−/g,'-').replace(/μ/g,'µ').replace(/(\d),(?=\d{3}\b)/g,'$1');
  const same=(a,b)=>a.sort().join('|')===b.sort().join('|');
  const numbers=s=>(s.replace(/(\d)\s*[-–—]\s*(?=\d)/g,'$1 ').match(/(?:[<>≤≥]=?\s*)?-?(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?\s*%?/g)||[])
    .map(x=>x.replace(/\s/g,'').replace(/^(-?)0\./,'$1.').replace('<=','≤').replace('>=','≥'));
  function units(s) {
    const map={'毫克':'mg','微克':'µg','纳克':'ng','千克':'kg','公斤':'kg','毫升':'ml','微升':'µl','厘米':'cm','毫米':'mm',
      '微米':'µm','纳米':'nm','分钟':'min','小时':'h','天':'d','秒':'s','摄氏度':'°C','升':'l','克':'g'};
    s=s.replace(/毫克|微克|纳克|千克|公斤|毫升|微升|厘米|毫米|微米|纳米|分钟|小时|天|秒|摄氏度|升|克/g,x=>map[x])
      .replace(/hours?|hrs?/gi,'h').replace(/minutes?|mins?/gi,'min').replace(/days?/gi,'d').replace(/seconds?|secs?/gi,'s');
    return Array.from(s.matchAll(/(?:\d|\/)\s*(mg|[µu]g|ng|kg|pg|g|m[Ll]|[µu][Ll]|[Ll]|cm|mm|[µu]m|nm|mM|[µu]M|nM|M|mol|min|h|s|d|°C)(?![A-Za-z])/g),
      m=>m[1].replace('L','l').replace(/^u/,'µ'));
  }
  window.validateAbstractTranslation=(english,zh)=>{
    if(typeof english!=='string'||typeof zh!=='string'||!english.trim()||!zh.trim())return '摘要或译文为空';
    const en=norm(english.trim()),cn=norm(zh.trim());
    const ratio=cn.replace(/\s/g,'').length/en.replace(/\s/g,'').length;
    if(!/\p{Script=Han}/u.test(cn)||ratio<0.14||ratio>1.65)return '译文长度或语言异常';
    const parts=cn.split(/[。！？\n]/).map(x=>x.trim()).filter(x=>x.length>=12);
    if(new Set(parts).size!==parts.length||/(.{10,})\1/u.test(cn.slice(0,4000)))return '译文存在重复片段';
    if(!same(numbers(en),numbers(cn)))return '数值、百分比或比较符不一致';
    if(!same(units(en),units(cn)))return '剂量、时间或计量单位不一致';
    for(const token of new Set(en.match(/\b(?:[A-Z]{2,}[A-Z0-9]*|[a-z]{1,2}[A-Z]{2,})s?\b/g)||[])){
      const stem=token.replace(/s$/,'');
      if(!/^(?:AND|OR|NOT|IN|TO|OF|ON|BY|AS|AT|AN|IS|THE|WITH|BACKGROUND|METHODS|RESULTS|CONCLUSIONS?|OBJECTIVES?|PURPOSE|ABSTRACT|AIM)$/.test(stem)
         && !new RegExp('\\b'+stem+'s?\\b').test(cn))return '关键缩写可能遗漏或改变';
    }
    if(/(?:^抽象|外线线粒体膜|线粒体聚变|聚乙烯[（(]PEI[）)]|自由的gingival|药物快递|药物交货|药物分娩|药物送货|药物传送带|毒品递送)/.test(cn))return '专业术语可能误译';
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
