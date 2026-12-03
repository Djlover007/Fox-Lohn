'use strict';
/* ================= PDF lesen (pdf.js) ================= */
var pdfReady=null;
function pdfLib(){
  if(pdfReady)return pdfReady;
  pdfReady=new Promise(function(res,rej){
    if(window.pdfjsLib){res(window.pdfjsLib);return;}
    var s=document.createElement('script');s.src='pdf.min.js';
    s.onload=function(){try{pdfjsLib.GlobalWorkerOptions.workerSrc='pdf.worker.min.js';res(pdfjsLib);}catch(e){rej(e);}};
    s.onerror=function(){pdfReady=null;rej(new Error('PDF-Leser fehlt'));};
    document.head.appendChild(s);
  });
  return pdfReady;
}
function b64bytes(b){var s=atob(b),u=new Uint8Array(s.length);for(var i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return u;}
var pdfPass='';
async function loadPdfPass(){if(!L)return;try{pdfPass=(await L.getPdfPass({pid:pid})).pass||'';}catch(e){}}
function isPwErr(x){return x&&(x.name==='PasswordException'||/password/i.test(String(x.message||'')));}
async function openDoc(e,pw){
  var lib=await pdfLib();
  var r=await L.readFile({path:e.path});
  var o={data:b64bytes(r.data),isEvalSupported:false};if(pw||pdfPass)o.password=pw||pdfPass;
  return lib.getDocument(o).promise;
}
// Text der Seiten zeilenweise (nach Höhe gruppiert)
async function docLines(doc){
  var out=[];out.page=[];
  for(var p=1;p<=Math.min(doc.numPages,6);p++){
    var pg=await doc.getPage(p),tc=await pg.getTextContent(),rows=[];
    tc.items.forEach(function(it){
      if(!it.str||!it.str.trim())return;
      var y=it.transform[5],x=it.transform[4],row=null;
      for(var i=0;i<rows.length;i++)if(Math.abs(rows[i].y-y)<3){row=rows[i];break;}
      if(!row){row={y:y,it:[]};rows.push(row);}
      row.it.push({x:x,s:it.str});
    });
    rows.sort(function(a,b){return b.y-a.y;});
    rows.forEach(function(r){r.it.sort(function(a,b){return a.x-b.x;});out.push(r.it.map(function(i){return i.s.trim();}).join(' ').replace(/\s+/g,' '));out.page.push(p);});
  }
  return out;
}
function deNum(s){var neg=/^-|-$/.test(s);var n=parseFloat(s.replace(/-/g,'').replace(/\./g,'').replace(',','.'));return neg?-n:n;}
var AMT=/-?\d{1,3}(?:\.\d{3})*,\d{2}-?|-?\d+,\d{2}-?/g;
function amountsIn(l){return (l.match(AMT)||[]).map(deNum).filter(function(n){return !isNaN(n);});}
function findAmount(lines,res,exclude,fromEnd){
  for(var r=0;r<res.length;r++){
    for(var j=0;j<lines.length;j++){
      var i=fromEnd?lines.length-1-j:j;
      var l=lines[i],low=l.toLowerCase();
      if(!res[r].test(low)||(exclude&&exclude.test(low)))continue;
      var a=amountsIn(l).filter(function(n){return n>=50&&n<100000;});
      if(!a.length&&lines[i+1])a=amountsIn(lines[i+1]).filter(function(n){return n>=50&&n<100000;});
      if(a.length)return Math.min.apply(null,a);
    }
  }
  return null;
}
// Brutto: alle Kandidaten sammeln und den nehmen, der zum Netto passt (größer als Netto, höchstens gut doppelt so groß).
// Monat und Jahr stehen oft in derselben Zeile – deshalb zählt die erste passende Zahl, nicht die letzte.
function findBrutto(lines,netto){
  var pats=[/gesamt[- ]?brutto/,/brutto[- ]?(verdienst|bezug|bezüge|gesamt|lohn|entgelt|arbeitslohn)/,/\bbrutto\b/];
  var ex=/steuer[- ]?brutto|st[- ]?brutto|sv[- ]?brutto|kv[- ]?brutto|rv[- ]?brutto|av[- ]?brutto|pv[- ]?brutto|netto|jahr|kumul|bisher|lfd\.? ?j|ytd/;
  function ok(v){if(v<50||v>100000)return false;if(netto==null)return true;return v>netto&&v<=netto*2.3;}
  for(var r=0;r<pats.length;r++){
    for(var i=0;i<lines.length;i++){
      var low=lines[i].toLowerCase();
      if(!pats[r].test(low)||ex.test(low))continue;
      var a=amountsIn(lines[i]);if(!a.length&&lines[i+1])a=amountsIn(lines[i+1]);
      var good=a.filter(ok);
      if(good.length)return Math.min.apply(null,good);
    }
  }
  return null;
}
var MRE='(januar|jänner|februar|märz|maerz|april|mai|juni|juli|august|september|oktober|november|dezember)';
function monIdx(w){w=w.toLowerCase().replace('jänner','januar').replace('maerz','märz');for(var i=0;i<12;i++)if(MON[i].toLowerCase()===w)return i+1;return 0;}
function findPeriod(lines,name){
  var pri=/abrechnung|monat|zeitraum|periode|lohn|gehalt|entgelt|bezüge/i;
  var sets=[lines.filter(function(l){return pri.test(l);}),lines];
  for(var s=0;s<sets.length;s++){
    var ls=sets[s];
    for(var i=0;i<ls.length;i++){
      var l=ls[i].toLowerCase(),m;
      if((m=l.match(new RegExp(MRE+'\\s*(20\\d\\d)'))))return {m:monIdx(m[1]),y:+m[2]};
      if((m=l.match(/\b01\.(0[1-9]|1[0-2])\.(20\d\d)\s*(?:-|–|bis)\s*(?:28|29|30|31)\.\1\.\2/)))return {m:+m[1],y:+m[2]};
      if(s===0&&(m=l.match(/(?:^|[^\d.,])(0?[1-9]|1[0-2])\s*[\/.\-]\s*(20\d\d)(?![\d,])/)))return {m:+m[1],y:+m[2]};
    }
  }
  var n=String(name||'');var m2;
  if((m2=n.match(/(20\d\d)[-_. ]?(0[1-9]|1[0-2])(?!\d)/)))return {m:+m2[2],y:+m2[1]};
  if((m2=n.match(/(?:^|\D)(0[1-9]|1[0-2])[-_. ]?(20\d\d)/)))return {m:+m2[1],y:+m2[2]};
  if((m2=n.toLowerCase().match(new RegExp(MRE+'[-_ ]?(20\\d\\d)'))))return {m:monIdx(m2[1]),y:+m2[2]};
  return null;
}
var rules=load(K('lo-rules'),{});
(function(){var ch=false;['netto','brutto'].forEach(function(f){var r=rules[f];if(r&&r.oe==null){r.oe=0;delete r.occ;ch=true;}});if(ch)save(K('lo-rules'),rules);})();
function normLabel(l){return String(l).replace(AMT,' ').replace(/[\d.,:;%€\/()*+=_-]+/g,' ').toLowerCase().replace(/\s+/g,' ').trim().slice(0,60);}
function lineAmounts(l){return (l.match(AMT)||[]).map(deNum).filter(function(n){return !isNaN(n);});}
function ruleAmount(lines,r,f){
  if(!r||!r.label)return null;var occ=0,end=r.oe!=null,want=end?r.oe:(r.occ||0);
  for(var j=0;j<lines.length;j++){
    var i=end?lines.length-1-j:j;
    var nl=normLabel(lines[i]);
    if(nl&&(nl===r.label||nl.indexOf(r.label)>=0||(nl.length>=4&&r.label.indexOf(nl)>=0))){
      var a=tokensFor(f,lines[i]);
      if(!a.length)continue;
      if(occ++<want)continue;
      return a[a.length===r.n&&r.k<a.length?r.k:a.length-1];
    }
  }
  return null;
}
/* ---------- weitere Werte: Abzüge, Zulagen, Stunden, Urlaub ---------- */
var XF=[
  {k:'lst',t:'Lohnsteuer',g:'ded',re:/lohnsteuer|\blst\b/,ex:/brutto|bescheinigung|klasse|stkl|tage|id-?nr|identifikation|freibetrag|pauschal/},
  {k:'kist',t:'Kirchensteuer',g:'ded',re:/kirchensteuer|\bkist\b|\bki\.? ?st\b/,ex:/brutto|merkmal|konf/},
  {k:'soli',t:'Solidaritätszuschlag',g:'ded',re:/solidarit|\bsoli\b|\bsolz\b/,ex:/brutto/},
  {k:'kv',t:'Krankenversicherung',g:'ded',re:/kv[- ]?beitrag|krankenvers|\bkv\b/,ex:/brutto|nummer|kasse:|zusatzbeitrag.*%|privat/},
  {k:'rv',t:'Rentenversicherung',g:'ded',re:/rv[- ]?beitrag|rentenvers|\brv\b/,ex:/brutto|nummer/},
  {k:'av',t:'Arbeitslosenversicherung',g:'ded',re:/av[- ]?beitrag|arbeitslosenvers|\bav\b/,ex:/brutto|nummer/},
  {k:'pv',t:'Pflegeversicherung',g:'ded',re:/pv[- ]?beitrag|pflegevers|\bpv\b/,ex:/brutto|nummer|zuschlag kinderlos.*%/},
  {k:'schicht',t:'Schichtzulage',g:'zul',re:/schicht/,ex:/schichtplan|modell/},
  {k:'nacht',t:'Nachtzuschlag',g:'zul',re:/\bnacht/,ex:/weihnacht/},
  {k:'sonn',t:'Sonn-/Feiertag',g:'zul',re:/sonntag|feiertag|so\.? ?\/ ?fe|sonn-|feiert/},
  {k:'ueber',t:'Überstunden (€)',g:'zul',re:/überstund|ueberstund|mehrarbeit|überst\.|mehrstunden/},
  {k:'sonder',t:'Sonderzahlung',g:'zul',re:/weihnacht|urlaubsgeld|sonderzahlung|jahressonder|einmalzahlung|prämie|praemie|nachzahlung|inflationsausgleich|t-?zug|tarifl.{0,12}zusatz|gratifikation|13\.? ?monat/},
  {k:'grund',t:'Grundlohn',g:'lohn',re:/stundenlohn|grundlohn|monatslohn|grundgehalt|tariflohn|tarifgehalt|grundvergütung|grundverguetung|^lohn\b|^gehalt\b/,ex:/fortzahlung|urlaub|krank|feiertag/},
  {k:'std',t:'Stunden',g:'std',type:'h'},
  {k:'ustd',t:'Überstunden (Std.)',g:'std',type:'h'},
  {k:'url',t:'Resturlaub (Tage)',g:'url',type:'d'},
  {k:'urlg',t:'Urlaub genommen (Tage)',g:'abs',type:'d',re:/urlaubsentgelt|urlaubslohn|urlaub genommen|genommener urlaub|urlaubstage|^urlaub\b|bezahlter urlaub/,ex:/rest|anspruch|geld/},
  {k:'krank',t:'Krank (Tage)',g:'abs',type:'d',re:/krank|lohnfortzahlung|entgeltfortzahlung|\befz\b/,ex:/kasse|versicher|kv/}
];
var XK={};XF.forEach(function(f){XK[f.k]=f;});
var EXG=/jahr|kumul|bisher|lfd\.? ?j|ytd|summe.*vorjahr/;
function amountsNoPct(l){var out=[],re=/-?\d{1,3}(?:\.\d{3})*,\d{2}-?(?!\s*%)|-?\d+,\d{2}-?(?!\s*%)/g,m;while((m=re.exec(l))){out.push(deNum(m[0]));}return out.filter(function(n){return !isNaN(n);});}
function lineNums(l){var out=[],re=/\d+(?:,\d{1,2})?/g,m;while((m=re.exec(l))){var n=parseFloat(m[0].replace(',','.'));if(!isNaN(n))out.push(n);}return out;}
function tokensFor(f,l){return f&&f.type?lineNums(l):lineAmounts(l);}
function fmtF(k,v){if(v==null||isNaN(v))return '–';var f=XK[k];if(f&&f.type==='h')return String(Math.round(v*100)/100).replace('.',',')+' Std.';if(f&&f.type==='d')return String(Math.round(v*10)/10).replace('.',',')+' Tage';return eur(v);}
function moneyX(lines,f,brutto,netto,colOff){
  var sum=0,hit=false,cap=brutto||netto*2.5||100000;
  for(var i=0;i<lines.length;i++){
    var low=lines[i].toLowerCase();
    if(!f.re.test(low)||(f.ex&&f.ex.test(low))||EXG.test(low))continue;
    if(f.g==='ded'&&/netto|auszahlung/.test(low))continue;
    var raw=amountsNoPct(lines[i]).map(Math.abs).filter(function(n){return n>=0.5;}),a=raw.filter(function(n){return n<cap;});
    if(!a.length)continue;
    var v;
    if(f.g==='ded')v=Math.min.apply(null,a);
    else{
      var off=colOff||0;v=raw.length>off?raw[raw.length-1-off]:raw[raw.length-1];
      if(v>=cap){v=null;for(var q=raw.length-1;q>=0;q--)if(raw[q]<cap){v=raw[q];break;}}
      if(v==null)continue;
      if(off===0&&raw.length>1&&brutto&&v>brutto*0.5)v=raw[raw.length-2];
    }
    if(f.g==='ded'){return v;}
    sum+=v;hit=true;
  }
  return hit?Math.round(sum*100)/100:null;
}
function hoursX(lines,re){
  for(var i=0;i<lines.length;i++){
    var low=lines[i].toLowerCase();if(!re.test(low)||EXG.test(low))continue;
    var m=low.match(/(\d{1,3}(?:,\d{1,2})?)\s*(?:std\.?|stunden|h)\b/);
    if(m){var n=parseFloat(m[1].replace(',','.'));if(n>0&&n<400)return n;}
  }
  return null;
}
function urlaubX(lines){
  for(var i=0;i<lines.length;i++){
    var low=lines[i].toLowerCase();
    if(!/resturlaub|rest[- ]?urlaub|urlaub.{0,20}rest|urlaubsanspruch.{0,10}rest|offener urlaub/.test(low))continue;
    var n=lineNums(low).filter(function(x){return x>=0&&x<80;});
    if(n.length)return n[n.length-1];
  }
  return null;
}
function absX(lines,f){
  for(var i=0;i<lines.length;i++){
    var low=lines[i].toLowerCase();if(!f.re.test(low)||(f.ex&&f.ex.test(low))||EXG.test(low))continue;
    var m=low.match(/(\d{1,2}(?:,\d{1,2})?)\s*(?:arbeitstage|kalendertage|tage|tag|tg\.?|at|kt)\b/);
    if(m){var n=parseFloat(m[1].replace(',','.'));if(n>0&&n<=31)return n;}
    var h=low.match(/(\d{1,3}(?:,\d{1,2})?)\s*(?:std\.?|stunden|h)\b/);
    if(h){var hn=parseFloat(h[1].replace(',','.'));if(hn>0&&hn<=250)return Math.round(hn/8*10)/10;}
  }
  return null;
}
function extractX(lines,r){
  var x={};
  XF.forEach(function(f){
    var rv=rules[f.k]?ruleAmount(lines,rules[f.k],f):null;
    if(rv!=null){x[f.k]=rv;return;}
    var v=null;
    if(f.g==='ded'||f.g==='zul'||f.g==='lohn')v=moneyX(lines,f,r.brutto,r.netto,r.colOff);
    else if(f.g==='abs')v=absX(lines,f);
    else if(f.k==='std')v=hoursX(lines,/stundenlohn|grundlohn|arbeitsstunden|anwesenheit|ist[- ]?stunden|bezahlte stunden|lohnstunden|\bstd\.?\s*lohn/);
    else if(f.k==='ustd')v=hoursX(lines,/überstund|ueberstund|mehrarbeit|mehrstunden/);
    else if(f.k==='url')v=urlaubX(lines);
    if(v!=null)x[f.k]=v;
  });
  return x;
}
var LZ=[['3','Bruttoarbeitslohn','Anlage N – Bruttoarbeitslohn'],['4','Einbehaltene Lohnsteuer','Anlage N – Lohnsteuer'],['5','Solidaritätszuschlag','Anlage N – Solidaritätszuschlag'],
  ['6','Kirchensteuer (Arbeitnehmer)','Anlage N – Kirchensteuer'],['15','Kurzarbeitergeld, Zuschuss Mutterschaftsgeld u. a.','Anlage N – Lohnersatzleistungen'],
  ['17','Steuerfreie Arbeitgeberleistungen für Fahrten zur Arbeit','Anlage N – wird bei der Pendlerpauschale angerechnet'],
  ['22a','Rentenversicherung – Arbeitgeberanteil','Anlage Vorsorgeaufwand'],['23a','Rentenversicherung – Arbeitnehmeranteil','Anlage Vorsorgeaufwand'],
  ['24a','Zuschuss Arbeitgeber zur Krankenversicherung','Anlage Vorsorgeaufwand'],['25','Krankenversicherung – Arbeitnehmer','Anlage Vorsorgeaufwand'],
  ['26','Pflegeversicherung – Arbeitnehmer','Anlage Vorsorgeaufwand'],['27','Arbeitslosenversicherung – Arbeitnehmer','Anlage Vorsorgeaufwand']];
function parseLstb(lines){
  var z={};
  lines.forEach(function(l){var m=l.match(/^\s*(\d{1,2})([a-e]?)\.?\s+(?:([a-e])\)\s*)?(.*)$/);if(!m)return;var key=m[1]+(m[2]||m[3]||''),a=amountsNoPct(m[4]);if(a.length&&z[key]==null)z[key]=a[a.length-1];});
  var lab=[['3',/bruttoarbeitslohn/],['4',/einbehaltene lohnsteuer/],['5',/solidaritätszuschlag/],['6',/kirchensteuer des arbeitnehmers/],['23a',/arbeitnehmeranteil.{0,40}rentenvers/],['25',/arbeitnehmerbeiträge zur gesetzlichen krankenvers/],['26',/arbeitnehmerbeiträge zur sozialen pflegevers/],['27',/arbeitnehmerbeiträge zur arbeitslosenvers/]];
  lab.forEach(function(p){if(z[p[0]]!=null)return;for(var i=0;i<lines.length;i++){if(p[1].test(lines[i].toLowerCase())){var a=amountsNoPct(lines[i]);if(a.length){z[p[0]]=a[a.length-1];break;}}}});
  return z;
}
function getV(e,k){return k==='netto'||k==='brutto'?e[k]:(e.x||{})[k];}
function setV(e,k,v){if(k==='netto'||k==='brutto')e[k]=v;else{e.x=e.x||{};if(v==null)delete e.x[k];else e.x[k]=v;}}
function parseSlip(lines,name){
  var all=lines.join('\n').toLowerCase(),r={kind:'slip'};
  if(/lohnsteuerbescheinigung/.test(all)&&!/auszahlung/.test(all)){
    r.kind='lstb';var y=all.match(/lohnsteuerbescheinigung\s*(?:für\s*)?(20\d\d)/)||all.match(/(20\d\d)/);if(y)r.y=+y[1];
    r.brutto=findAmount(lines,[/bruttoarbeitslohn/]);
    return r;
  }
  var p=findPeriod(lines,name);if(p&&p.m){r.m=p.m;r.y=p.y;}
  var rn=ruleAmount(lines,rules.netto),rb=ruleAmount(lines,rules.brutto);
  r.netto=rn!=null?rn:findAmount(lines,[/auszahlungsbetrag/,/auszahlung/,/überweisung|ueberweisung/,/netto[- ]?(verdienst|bezug|bezüge|betrag|lohn|entgelt)/,/\bnetto\b/],/abzug|abzüge|brutto/,true);
  r.brutto=rb!=null?rb:findBrutto(lines,r.netto);
  // Spalten-Aufbau am Brutto erkennen: steht rechts vom Monatswert noch eine Jahresspalte?
  r.colOff=0;
  if(r.brutto!=null)for(var bi=0;bi<lines.length;bi++){if(!/brutto/i.test(lines[bi]))continue;var ba=amountsNoPct(lines[bi]),ix=ba.indexOf(r.brutto);if(ix>=0){r.colOff=ba.length-1-ix;break;}}
  r.x=extractX(lines,r);
  if(rn!=null||rb!=null)return r;
  if(!p&&r.netto==null&&r.brutto==null&&!/lohn|gehalt|entgelt|abrechnung|brutto|netto/.test(all))r.kind='doc';
  return r;
}
async function analyze(e,force){
  if(!L||!e||!e.pdf)return;
  try{
    var doc=await openDoc(e),lines=await docLines(doc);doc.destroy();
    var r=parseSlip(lines,e.name);
    var wd={};lines.forEach(function(l){normLabel(l).split(' ').forEach(function(w){if(w.length>2)wd[w]=1;});});e.idx=Object.keys(wd).join(' ').slice(0,3000);
    if(r.kind==='lstb')e.lz=parseLstb(lines);
    if(force||!e.edited){e.kind=r.kind;if(r.m)e.m=r.m;if(r.y)e.y=r.y;if(r.netto!=null)e.netto=r.netto;if(r.brutto!=null)e.brutto=r.brutto;e.auto=true;}
    if(r.x){var man=e.man||{},nx={};Object.keys(e.x||{}).forEach(function(k){if(man[k]&&!force)nx[k]=e.x[k];});Object.keys(r.x).forEach(function(k){if(!man[k]||force)nx[k]=r.x[k];});e.x=nx;}
    e.scanned=true;
    e.locked=false;
  }catch(x){if(isPwErr(x)){e.locked=true;e.scanned=false;}else{e.scanned=true;e.err=errText(x).slice(0,120);}}
  sortArch();saveArch();
}
