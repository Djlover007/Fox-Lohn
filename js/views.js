'use strict';
/* ================= Ansichten ================= */
function go(t){if(t!=='arch'){selMode=false;sel={};}tab=t;save('lo-tab',t);Array.prototype.forEach.call(document.querySelectorAll('.bnav button'),function(b){if(b.dataset.tab===t)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});render();$('#main').scrollTop=0;}
document.getElementById('bnav').addEventListener('click',function(e){var b=e.target.closest('button[data-tab]');if(b)go(b.dataset.tab);});
function render(){if(tab==='arch')renderArch();else if(tab==='year')renderYear();else if(tab==='shift')renderShift();else renderHome();updateWidget();}

function itemHtml(e){
  var sub=[];
  if(e.locked)sub.push('Kennwort nötig');
  if(e.kind==='slip'&&!(e.m&&e.y))sub.push('Monat fehlt');
  else sub.push(kindName(e.kind));
  if(e.brutto!=null&&e.kind==='slip')sub.push('Brutto '+eur(e.brutto));
  if(e.note)sub.push('📝 '+e.note.slice(0,40));
  else if(e.size)sub.push(mb(e.size));
  var badge=e.kind==='slip'&&e.m?MONK[e.m-1]:e.kind==='lstb'?'LStB':'PDF';
  if(selMode)return '<button class="item" data-act="selt" data-id="'+e.id+'" aria-pressed="'+(!!sel[e.id])+'"><span class="ck">'+ic('check')+'</span><div class="tx"><b>'+esc(title(e))+'</b><small>'+esc(sub.join(' · '))+'</small></div>'+(e.kind==='slip'&&e.netto!=null?'<div class="amt">'+eur(e.netto)+'</div>':'')+'</button>';
  return '<button class="item" data-act="view" data-id="'+e.id+'"><div class="ico'+(e.kind==='slip'?'':' doc')+'">'+badge+'</div>'+
    '<div class="tx"><b>'+esc(title(e))+'</b><small>'+esc(sub.join(' · '))+'</small></div>'+
    (e.kind==='slip'&&e.netto!=null?'<div class="amt">'+eur(e.netto)+'</div>':(e.kind==='slip'&&!(e.m&&e.y)?'<span class="tag warn">prüfen</span>':''))+'</button>';
}
function median(a){if(!a.length)return null;var b=a.slice().sort(function(x,y){return x-y;}),m=Math.floor(b.length/2);return b.length%2?b[m]:(b[m-1]+b[m])/2;}
// Auffällig: Netto weicht mehr als 12 % vom Median der 12 Monate davor ab
function outlier(e){
  if(!e||e.netto==null||!e.y||!e.m)return null;
  var k=e.y*12+e.m,prev=slips().filter(function(x){var kk=x.y*12+x.m;return x.id!==e.id&&x.netto!=null&&kk<k&&kk>=k-12&&!((x.x||{}).sonder>0);}).map(function(x){return x.netto;});
  if(prev.length<3)return null;
  var md=median(prev),d=e.netto-md;
  if(Math.abs(d)<=md*0.12)return null;
  var so=(e.x||{}).sonder;
  return {d:d,med:md,why:so>0?'Sonderzahlung '+eur(so):(d>0?'ungewöhnlich hoch':'ungewöhnlich niedrig')};
}
function missingMonths(){
  var s=slips();if(!s.length)return [];
  var have={};s.forEach(function(e){have[e.y*12+e.m-1]=1;});
  var first=Math.min.apply(null,Object.keys(have).map(Number)),now=new Date(),cur=now.getFullYear()*12+now.getMonth();
  var lastExp=have[cur]?cur:cur-1,out=[];
  for(var k=first;k<=lastExp;k++)if(!have[k])out.push({y:Math.floor(k/12),m:k%12+1});
  return out;
}
var XCOL={netto:'var(--accent)',lst:'#5b6ee1',kist:'#8a7fd6',soli:'#b7a8f0',kv:'#2f9e8f',rv:'#d9534f',av:'#e0a526',pv:'#6bb26b',rest:'#9a948c'};
function renderHome(){
  var s=slips(),last=s[0],prev=s[1];
  var h='<div class="view">'+
    '<div class="hero"><h2>Deine Lohnabrechnungen</h2><p>Melde dich im Lohnportal an und öffne eine Abrechnung – Fox Lohn legt die PDF automatisch hier ab.</p>'+
    '<button class="btn pri wide" data-act="portal">'+ic('portal')+'Lohnportal öffnen</button>'+
    '<button class="btn ghost wide" data-act="import">'+ic('up')+'PDF vom Handy holen</button></div>';
  if(last){
    var diff=prev&&last.netto!=null&&prev.netto!=null?last.netto-prev.netto:null;
    h+='<p class="lbl" style="margin:4px 0 -6px">Letzte Abrechnung</p><button class="last" data-act="view" data-id="'+last.id+'">'+
      '<span class="mon">'+esc(MON[last.m-1]+' '+last.y)+'</span><span class="net">'+(last.netto!=null?eur(last.netto):'Netto prüfen')+'</span>'+
      '<span class="sub">'+(last.brutto!=null?'<span class="tag">Brutto '+eur(last.brutto)+'</span>':'')+
      (diff!=null?'<span class="tag '+(diff>=0?'up':'down')+'">'+(diff>=0?'+':'−')+eur(Math.abs(diff))+' zu '+MONK[prev.m-1]+'</span>':'')+
      ((last.x||{}).std!=null?'<span class="tag">'+fmtF('std',last.x.std)+'</span>':'')+'</span>'+
      (function(){var o=outlier(last);return o?'<span class="sub"><span class="tag '+((last.x||{}).sonder>0?'up':'warn')+'">'+((last.x||{}).sonder>0?'★ ':'⚠ ')+esc(o.why)+' · '+(o.d>0?'+':'−')+eur(Math.abs(o.d))+' zum üblichen Netto</span></span>':'';})()+'</button>';
    var ul=s.filter(function(e){return (e.x||{}).url!=null;})[0];
    if(ul)h+='<div class="box" style="flex-direction:row;align-items:center;justify-content:space-between"><div><b>Resturlaub</b><br><small class="hint">laut Abrechnung '+MONK[ul.m-1]+' '+ul.y+'</small></div><b style="font:800 24px/1 var(--font-display)">'+fmtF('url',ul.x.url)+'</b></div>';
    var miss=missingMonths();
    if(miss.length)h+='<div class="box"><b>'+(miss.length===1?'1 Abrechnung fehlt':miss.length+' Abrechnungen fehlen')+'</b><small class="hint">'+miss.slice(-12).reverse().map(function(x){return MONK[x.m-1]+' '+x.y;}).join(', ')+(miss.length>12?' und ältere':'')+'</small><button class="btn sm pri" data-act="portal">'+ic('portal')+'Im Portal holen</button></div>';
  }
  var open=arch.filter(function(e){return e.kind==='slip'&&!(e.m&&e.y);});
  if(open.length)h+='<div class="box"><b>'+open.length+' '+(open.length===1?'Datei braucht':'Dateien brauchen')+' einen Monat</b><small class="hint">Fox Lohn konnte den Monat nicht sicher erkennen. Tippe drauf und trag ihn ein.</small><div class="list">'+open.slice(0,3).map(itemHtml).join('')+'</div></div>';
  if(!arch.length){
    h+='<div class="steps"><div><b>1</b>Im Portal anmelden</div><div><b>2</b>Abrechnung öffnen oder laden</div><div><b>3</b>Landet hier im Archiv</div></div>'+
      '<div class="box"><b>Klappt der Download nicht?</b><small class="hint">Öffne die Abrechnung im Portal so, dass sie angezeigt wird, und tippe oben im Portal auf <b>↓ PDF</b>.</small></div>';
  }else{
    var rec=arch.slice().sort(function(a,b){return b.t-a.t;}).slice(0,3);
    h+='<p class="lbl" style="margin:6px 0 -6px">Zuletzt hinzugefügt</p><div class="list">'+rec.map(itemHtml).join('')+'</div>';
  }
  $('#main').innerHTML=h+'</div>';
}
var aq='';
function matchQ(e,q){
  if(!q)return true;
  var hay=[title(e),e.name,e.note,kindName(e.kind),e.idx,e.y,(e.m?MON[e.m-1]:'')].join(' ').toLowerCase();
  Object.keys(e.x||{}).forEach(function(k){if(XK[k])hay+=' '+XK[k].t.toLowerCase();});
  return q.toLowerCase().split(/\s+/).filter(Boolean).every(function(w){return hay.indexOf(w)>=0;});
}
function archListHtml(){
  var nsel=Object.keys(sel).filter(function(k){return sel[k];}).length,h='';
  sortArch();var cy=null,list=arch.filter(function(e){return matchQ(e,aq);});
  if(!list.length)return '<p class="hint" style="text-align:center;margin-top:20px">Nichts gefunden für „'+esc(aq)+'“.</p>';
  list.forEach(function(e){
    var y=e.y||'Ohne Datum';
    if(y!==cy){if(cy!==null)h+='</div>';h+='<div class="yr">'+esc(y)+'</div><div class="list">';cy=y;}
    h+=itemHtml(e);
  });
  h+='</div>';
  if(selMode)h+='<div class="selbar"><b>'+nsel+' ausgewählt</b><button class="btn sm" data-act="seloff">Abbrechen</button><button class="btn sm pri" data-act="seldel"'+(nsel?'':' disabled')+'>'+ic('trash')+'Löschen</button></div>';
  else h+='<p class="hint" style="text-align:center">'+(aq?list.length+' von ':'')+arch.length+(arch.length===1?' Datei':' Dateien')+' · nur auf deinem Handy gespeichert · zum Löschen „Auswählen“</p>';
  return h;
}
function renderArch(){
  var h='<div class="view"><div class="row" style="justify-content:space-between"><h2>Archiv</h2><div class="row">'+
    (arch.length?(selMode?'<button class="btn sm" data-act="selall">Alle</button>':'<button class="btn sm" data-act="selon">'+ic('check')+'Auswählen</button>'):'')+
    (selMode?'':'<button class="btn sm" data-act="import">'+ic('up')+'Importieren</button>')+'</div></div>';
  if(!arch.length){
    h+='<div class="empty"><svg viewBox="0 0 112 108"><use href="#fox"/></svg><b>Noch keine Abrechnungen</b><span>Öffne das Lohnportal und lade eine Abrechnung herunter – oder importiere PDFs, die schon auf dem Handy sind.</span><button class="btn pri" data-act="portal">'+ic('portal')+'Lohnportal öffnen</button></div>';
  }else{
    h+='<input type="search" id="aq" placeholder="Suchen: Monat, Weihnachtsgeld, Notiz …" value="'+esc(aq)+'" autocomplete="off" style="width:100%;border:0;border-radius:14px;background:var(--surface);padding:12px 14px;box-shadow:0 1px 0 var(--line)">'+
      '<div id="alist">'+archListHtml()+'</div>';
  }
  $('#main').innerHTML=h+'</div>';
  var qi=$('#aq');if(qi)qi.addEventListener('input',function(){aq=qi.value;$('#alist').innerHTML=archListHtml();});
}
function yearMap(s,y){var m={};s.forEach(function(e){if(e.y===y&&!m[e.m])m[e.m]=e;});return m;}
function ystats(bym){var r={n:0,b:0,nn:0,nb:0,max:0,best:null};Object.keys(bym).forEach(function(k){var e=bym[k];if(e.netto!=null){r.n+=e.netto;r.nn++;if(!r.best||e.netto>r.best.netto)r.best=e;r.max=Math.max(r.max,e.netto);}if(e.brutto!=null){r.b+=e.brutto;r.nb++;}});return r;}
function dtag(d,base,small){
  if(d==null||isNaN(d))return '';
  var pc=base?Math.round(d/Math.abs(base)*1000)/10:null;
  var cls=Math.abs(d)<0.005?'':(d>0?'up':'down');
  var txt=(Math.abs(d)<0.005?'gleich':(d>0?'+':'−')+eur(Math.abs(d)))+(pc!=null&&!small&&Math.abs(d)>=0.005?' ('+(d>0?'+':'−')+String(Math.abs(pc)).replace('.',',')+' %)':'');
  return '<span class="tag '+cls+'" style="white-space:nowrap'+(small?';font-size:12px;padding:2px 8px':'')+'">'+(cls==='up'?'▲ ':cls==='down'?'▼ ':'')+txt+'</span>';
}
function ins0(bym){return Object.keys(bym).some(function(k){return outlier(bym[k]);});}
function sumX(bym,k,onlyB){var t=0,n=0;Object.keys(bym).forEach(function(m){var e=bym[m];if(onlyB&&e.brutto==null)return;var v=getV(e,k);if(v!=null){t+=v;n++;}});return n?{t:Math.round(t*100)/100,n:n}:null;}
function dedBox(bym,pm,py){
  var keys=XF.filter(function(f){return f.g==='ded'&&sumX(bym,f.k,true);});
  var B=sumX(bym,'brutto');if(!keys.length||!B)return '';
  var N=sumX(bym,'netto',true),parts=[];
  if(N)parts.push({k:'netto',t:'Netto (dein Geld)',v:N.t});
  keys.forEach(function(f){parts.push({k:f.k,t:f.t,v:sumX(bym,f.k,true).t});});
  var used=parts.reduce(function(a,p){return a+p.v;},0),rest=Math.round((B.t-used)*100)/100;
  if(rest>B.t*0.005)parts.push({k:'rest',t:'Sonstiges (z. B. VWL, Abzüge)',v:rest});
  var PB=pm?sumX(pm,'brutto'):null;
  var h='<div class="box"><b>Wohin geht dein Brutto?</b><small class="hint">'+B.n+' Monate · Brutto '+eur(B.t)+'</small>'+
    '<div style="display:flex;height:22px;border-radius:8px;overflow:hidden;background:var(--surface2)">'+parts.map(function(p){return '<i title="'+esc(p.t)+'" style="width:'+(p.v/B.t*100)+'%;background:'+(XCOL[p.k]||'#999')+'"></i>';}).join('')+'</div><div class="list" style="gap:4px">';
  parts.forEach(function(p){
    var pc=p.v/B.t*100,cmp='';
    if(PB){var pv=p.k==='rest'?null:sumX(pm,p.k,true);if(pv){var ppc=pv.t/PB.t*100,dd=Math.round((pc-ppc)*10)/10;cmp='<small style="color:'+(Math.abs(dd)<0.05?'var(--muted)':((p.k==='netto')===(dd>0)?'var(--good)':'var(--bad)'))+'">'+(Math.abs(dd)<0.05?'wie '+py:(dd>0?'+':'−')+String(Math.abs(dd)).replace('.',',')+' Pkt. zu '+py)+'</small>';}}
    h+='<div style="display:grid;grid-template-columns:12px 1fr auto;gap:8px;align-items:center;font-size:14px"><i style="width:12px;height:12px;border-radius:4px;background:'+(XCOL[p.k]||'#999')+'"></i><span>'+esc(p.t)+'<br>'+cmp+'</span><span style="text-align:right"><b>'+eur(p.v)+'</b><br><small class="hint">'+String(Math.round(pc*10)/10).replace('.',',')+' %</small></span></div>';
  });
  return h+'</div><small class="hint">Prozent vom Brutto. Falsch erkannt? Abrechnung öffnen › Ändern › Werte in der PDF zeigen.</small></div>';
}
function zulBox(bym,pm,py){
  var cols=XF.filter(function(f){return (f.g==='zul'||f.g==='std')&&sumX(bym,f.k);});
  if(!cols.length)return '';
  var h='<div class="box"><b>Zulagen und Stunden</b><div style="overflow-x:auto;margin:0 -4px"><table style="border-collapse:collapse;font-size:13px;width:100%;white-space:nowrap"><thead><tr><th></th>'+
    cols.map(function(f){return '<th style="text-align:right;padding:6px;color:var(--muted)">'+esc(f.t.replace(' (€)','').replace(' (Std.)',' Std.'))+'</th>';}).join('')+'</tr></thead><tbody>';
  function cell(v,f,b){return '<td style="text-align:right;padding:6px;'+(b?'font-weight:800':'')+'">'+(v==null?'–':(f.type?String(Math.round(v*100)/100).replace('.',','):eur(v).replace(/\s?€/,'')))+'</td>';}
  for(var m=1;m<=12;m++){var e=bym[m];if(!e)continue;var any=cols.some(function(f){return getV(e,f.k)!=null;});if(!any)continue;
    h+='<tr style="border-top:1px solid var(--line)"><td style="padding:6px;font-weight:700;color:var(--muted)">'+MONK[m-1]+'</td>'+cols.map(function(f){return cell(getV(e,f.k),f);}).join('')+'</tr>';}
  h+='<tr style="border-top:2px solid var(--line)"><td style="padding:6px;font-weight:800">Summe</td>'+cols.map(function(f){var t=sumX(bym,f.k);return cell(t?t.t:null,f,true);}).join('')+'</tr>';
  if(pm){
    h+='<tr><td style="padding:6px;color:var(--muted)">'+py+'</td>'+cols.map(function(f){var t=sumX(pm,f.k);return cell(t?t.t:null,f);}).join('')+'</tr>';
    h+='<tr><td style="padding:6px;color:var(--muted)">Ø/Monat Δ</td>'+cols.map(function(f){var a=sumX(bym,f.k),b=sumX(pm,f.k);if(!a||!b)return '<td style="text-align:right;padding:6px">–</td>';var d=a.t/a.n-b.t/b.n;return '<td style="text-align:right;padding:6px;font-weight:700;color:'+(d>=0?'var(--good)':'var(--bad)')+'">'+(d>=0?'+':'−')+(f.type?String(Math.round(Math.abs(d)*10)/10).replace('.',','):eur(Math.abs(d)).replace(/\s?€/,''))+'</td>';}).join('')+'</tr>';
  }
  return h+'</tbody></table></div><small class="hint">Beträge in € (Stunden in Std.). Werte in der PDF antippen, um falsch erkannte Spalten zu korrigieren.</small></div>';
}
/* ---------- Inflation (VPI, Destatis) und Rente (DRV) ---------- */
var INF0={2015:0.7,2016:0.4,2017:1.7,2018:1.9,2019:1.4,2020:0.5,2021:3.1,2022:6.9,2023:5.9,2024:2.2,2025:2.2,2026:2.4};
var INF_EST={2026:true};
function infl(y){var o=set.inf||{};return o[y]!=null?o[y]:(INF0[y]!=null?INF0[y]:2.0);}
function priceLvl(y){var p=1,y0=2015;if(y>=y0)for(var k=y0+1;k<=y;k++)p*=1+infl(k)/100;else for(var j=y;j<y0;j++)p/=1+infl(j+1)/100;return p;}
function realTo(v,y,to){return v*priceLvl(to)/priceLvl(y);}
var DENT={2020:39167,2021:40463,2022:42053,2023:45358,2024:47085,2025:50493,2026:51944},RWERT=42.52;
function absBox(bym,pm,py){
  var u=sumX(bym,'urlg'),k=sumX(bym,'krank'),cu=calAbs(yearSel,'U'),ck=calAbs(yearSel,'K');
  if(!u&&!k&&!cu&&!ck)return '';
  var pu=pm?sumX(pm,'urlg'):null,pk=pm?sumX(pm,'krank'):null;
  function row(t,a,b,c){return '<div class="srow line" style="background:var(--surface2)"><div><b>'+t+'</b><br><small>'+(c?'Schichtkalender: '+c+' Tage':'')+'</small></div><div style="text-align:right"><b>'+(a?fmtF('url',a.t):'–')+'</b><br><small class="hint">'+(b?py+': '+fmtF('url',b.t):'')+'</small></div></div>';}
  return '<div class="box"><b>Urlaub und Krank '+yearSel+'</b><div class="list">'+row('Urlaub genommen',u,pu,cu)+row('Krank',k,pk,ck)+'</div><small class="hint">Aus den Abrechnungen gelesen (Stunden ÷ 8 = Tage) und, wenn eingetragen, aus deinem Schichtkalender.</small></div>';
}
function renteBox(bym){
  var r=sumX(bym,'rv');if(!r)return '';
  var de=DENT[yearSel]||DENT[2026],rvb=r.t/0.093,ep=rvb/de,full=ep/r.n*12;
  return '<div class="box"><b>Rente: was '+yearSel+' dazukommt</b>'+
    '<div class="kpis"><div class="kpi"><small>Rentenpunkte</small><b>≈ '+String(Math.round(ep*1000)/1000).replace('.',',')+'</b></div><div class="kpi"><small>Monatsrente dazu</small><b>≈ '+eur(ep*RWERT)+'</b></div></div>'+
    (r.n<12?'<small class="hint">Bisher '+r.n+' Monate. Hochgerechnet aufs ganze Jahr: ≈ '+String(Math.round(full*100)/100).replace('.',',')+' Punkte ≈ '+eur(full*RWERT)+' Monatsrente.</small>':'')+
    '<small class="hint">Grobe Schätzung: rentenpflichtiges Brutto ≈ RV-Beitrag ÷ 9,3 %, geteilt durch das Durchschnittsentgelt '+yearSel+' ('+eur(de).replace(',00','')+(yearSel>=2025?', vorläufig':'')+'), mal Rentenwert 42,52 € (seit 1.7.2026). Verbindlich ist nur deine Renteninformation der DRV.</small></div>';
}
function lstbBtn(){var ls=arch.filter(function(e){return e.kind==='lstb'&&e.y===yearSel;})[0];return ls?'<button class="btn wide" data-act="lstbinfo" data-id="'+ls.id+'">'+ic('doc')+'Werte für die Steuererklärung '+yearSel+'</button>':'';}
function lstbSheet(e){
  var z=e.lz||{},rows=LZ.filter(function(r){return z[r[0]]!=null;});
  openSheet('<h3>Lohnsteuerbescheinigung '+(e.y||'')+'</h3><small class="hint">Diese Werte brauchst du (oder dein Steuerberater) für die Steuererklärung.</small>'+
    (rows.length?'<div class="list" style="gap:6px">'+rows.map(function(r){return '<div class="srow" style="background:var(--surface2);gap:2px"><div style="display:flex;justify-content:space-between;gap:8px"><span><b>Zeile '+r[0]+'</b> · '+esc(r[1])+'</span><b style="white-space:nowrap">'+eur(z[r[0]])+'</b></div><small>→ '+esc(r[2])+'</small></div>';}).join('')+'</div>':
      '<div class="srow"><small>Fox Lohn konnte in dieser PDF keine Zeilen erkennen. Öffne sie und lies die Werte direkt ab.</small></div>')+
    '<small class="hint">Ohne Gewähr, keine Steuerberatung. Prüfe die Werte am Original – die Zeilen-Nummern der Steuerformulare ändern sich manchmal von Jahr zu Jahr.</small>'+
    '<button class="btn wide" data-act="view" data-id="'+e.id+'">'+ic('doc')+'Original ansehen</button><button class="btn wide" data-act="close">Schließen</button>');
}
function renderYear(){
  var s=slips(),years={};s.forEach(function(e){years[e.y]=1;});
  var ys=Object.keys(years).map(Number).sort(function(a,b){return b-a;});
  var h='<div class="view"><h2>Übersicht</h2>';
  if(!ys.length){$('#main').innerHTML=h+'<div class="empty"><svg viewBox="0 0 112 108"><use href="#fox"/></svg><b>Noch keine Zahlen</b><span>Sobald Abrechnungen mit Monat im Archiv sind, siehst du hier dein Jahr auf einen Blick.</span></div></div>';return;}
  if(ys.indexOf(yearSel)<0)yearSel=ys[0];
  h+='<div class="chips scroll">'+ys.map(function(y){return '<button class="chip" data-act="ysel" data-y="'+y+'" aria-pressed="'+(y===yearSel)+'">'+y+'</button>';}).join('')+'</div>';
  var bym=yearMap(s,yearSel),st=ystats(bym),ms=Object.keys(bym).map(Number);
  var others=ys.filter(function(y){return y!==yearSel;});
  if(others.indexOf(cmpSel)<0){var earlier=others.filter(function(y){return y<yearSel;});cmpSel=earlier.length?earlier[0]:(others[0]||null);}
  var py=cmpSel,pm=py?yearMap(s,py):null,ps=pm?ystats(pm):null;
  // gleiche Monate in beiden Jahren (fairer Vergleich, wenn ein Jahr noch nicht voll ist)
  var same=[],sn=0,psn=0,sb=0,psb=0,nbB=0;
  if(pm)for(var m0=1;m0<=12;m0++){var a=bym[m0],b=pm[m0];if(a&&b&&a.netto!=null&&b.netto!=null){same.push(m0);sn+=a.netto;psn+=b.netto;if(a.brutto!=null&&b.brutto!=null){sb+=a.brutto;psb+=b.brutto;nbB++;}}}
  var lstb=arch.filter(function(e){return e.kind==='lstb'&&e.y===yearSel;})[0];
  var avg=st.nn?st.n/st.nn:null,pavg=ps&&ps.nn?ps.n/ps.nn:null;
  h+='<div class="kpis"><div class="kpi"><small>Netto gesamt</small><b>'+eur(st.n)+'</b></div><div class="kpi"><small>Brutto gesamt</small><b>'+(st.nb?eur(st.b):'–')+'</b></div>'+
    '<div class="kpi"><small>Ø Netto</small><b>'+(avg!=null?eur(avg):'–')+'</b>'+(avg!=null&&pavg!=null?dtag(avg-pavg,pavg,true):'')+'</div><div class="kpi"><small>Monate</small><b>'+ms.length+' von 12</b></div></div>';
  if(pm){
    var full=same.length===12;
    h+='<div class="box"><b>'+yearSel+' im Vergleich zu '+py+'</b>'+(others.length>1?'<div class="chips scroll" style="margin:0 -16px"><span style="align-self:center;font-size:13px;color:var(--muted);white-space:nowrap;flex:none">Vergleichen mit</span>'+others.map(function(y){return '<button class="chip" data-act="csel" data-y="'+y+'" aria-pressed="'+(y===py)+'">'+y+'</button>';}).join('')+'</div>':'');
    if(same.length){
      var dn=sn-psn;
      h+='<div class="srow" style="background:var(--surface2)"><small>'+(full?'Ganzes Jahr':'Gleiche Monate ('+(same[same.length-1]-same[0]===same.length-1&&same.length>2?MONK[same[0]-1]+' – '+MONK[same[same.length-1]-1]:same.map(function(m){return MONK[m-1];}).join(', '))+')')+'</small>'+
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap"><span>Netto <b>'+eur(sn)+'</b> <small>statt '+eur(psn)+'</small></span>'+dtag(dn,psn)+'</div>'+
        (nbB?'<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap"><span>Brutto <b>'+eur(sb)+'</b> <small>statt '+eur(psb)+'</small></span>'+dtag(sb-psb,psb)+'</div>':'')+
        '<b style="font-size:15px;color:'+(dn>=0?'var(--good)':'var(--bad)')+'">'+(Math.abs(dn)<0.005?'Genau gleich viel wie '+py+'.':(dn>0?'Du hast '+eur(dn)+' mehr netto bekommen.':'Du hast '+eur(-dn)+' weniger netto bekommen.'))+'</b></div>';
    }else h+='<small class="hint">Für einen Vergleich fehlen Monate, die es in beiden Jahren gibt.</small>';
    if(avg!=null&&pavg!=null)h+='<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap"><span>Ø Netto pro Monat: <b>'+eur(avg)+'</b> <small>('+py+': '+eur(pavg)+')</small></span>'+dtag(avg-pavg,pavg)+'</div>';
    if(st.best&&ps.best)h+='<small class="hint">Bester Monat: '+MON[st.best.m-1]+' mit '+eur(st.best.netto)+' · '+py+': '+MON[ps.best.m-1]+' mit '+eur(ps.best.netto)+'</small>';
    h+='</div>';
  }
  var max=Math.max(st.max,ps?ps.max:0);
  h+='<div class="box"><b>Netto pro Monat</b>'+(pm?'<small class="hint"><span style="display:inline-block;width:10px;height:10px;border-radius:3px;background:var(--accent)"></span> '+yearSel+' &nbsp; <span style="display:inline-block;width:10px;height:10px;border-radius:3px;background:var(--muted);opacity:.45"></span> '+py+'</small>':'')+'<div class="bars">';
  for(var m=1;m<=12;m++){
    var e=bym[m],pe=pm?pm[m]:null;
    var w=e&&e.netto!=null&&max?Math.max(3,Math.round(e.netto/max*100)):0,pw=pe&&pe.netto!=null&&max?Math.max(3,Math.round(pe.netto/max*100)):0;
    var tr='<div class="tr"'+(pm?' style="height:26px;display:flex;flex-direction:column;gap:3px;background:none"':'')+'>'+
      (pm?'<div style="height:14px;border-radius:5px;background:var(--surface2);overflow:hidden"><i style="width:'+w+'%"></i></div><div style="height:9px;border-radius:4px;background:var(--surface2);overflow:hidden"><i style="width:'+pw+'%;background:var(--muted);opacity:.45"></i></div>':'<i style="width:'+w+'%"></i>')+'</div>';
    var d=e&&pe&&e.netto!=null&&pe.netto!=null?e.netto-pe.netto:null;
    var ol=e?outlier(e):null;
    var val=e?((ol?((e.x||{}).sonder>0?'★ ':'⚠ '):'')+(e.netto!=null?eur(e.netto):'prüfen')):'fehlt';
    var em='<em>'+val+(d!=null?'<br><small style="font-weight:600;color:'+(d>=0?'var(--good)':'var(--bad)')+'">'+(d>=0?'+':'−')+eur(Math.abs(d))+'</small>':'')+'</em>';
    if(e)h+='<button class="bar" data-act="view" data-id="'+e.id+'"><span>'+MONK[m-1]+'</span>'+tr+em+'</button>';
    else h+='<div class="bar none"><span>'+MONK[m-1]+'</span>'+tr+em+'</div>';
  }
  h+='</div>'+(ins0(bym)?'<small class="hint">★ Sonderzahlung · ⚠ weicht mehr als 12 % vom üblichen Netto ab</small>':'')+'</div>';
  h+=dedBox(bym,pm,py)+zulBox(bym,pm,py)+tarifBox(bym)+absBox(bym,pm,py)+renteBox(bym)+lstbBtn();
  h+='<button class="btn wide" data-act="stb" data-y="'+yearSel+'">'+ic('share')+'Paket für den Steuerberater '+yearSel+'</button>';
  if(ys.length>1){
    var asc=ys.slice().sort(function(a,b){return a-b;}),all=asc.map(function(y){var t=ystats(yearMap(s,y));return {y:y,st:t,av:t.nn?t.n/t.nn:null,ab:t.nb?t.b/t.nb:null};});
    var amax=Math.max.apply(null,all.map(function(x){return x.av||0;})),amin=Math.min.apply(null,all.filter(function(x){return x.av!=null;}).map(function(x){return x.av;}));
    h+='<div class="box"><b>Alle Jahre im Vergleich</b><small class="hint">Ø Netto pro Monat – fair, auch wenn ein Jahr nicht alle 12 Abrechnungen hat.</small><div class="bars">';
    all.forEach(function(x,i){
      var prev=i?all[i-1]:null,w=x.av&&amax?Math.max(3,Math.round((x.av-amin*0.85)/(amax-amin*0.85)*100)):0;
      h+='<button class="bar" data-act="ysel" data-y="'+x.y+'" style="grid-template-columns:48px 1fr auto"><span style="color:'+(x.y===yearSel?'var(--accent)':'var(--muted)')+'">'+x.y+'</span><div class="tr"><i style="width:'+w+'%'+(x.y===yearSel?'':';opacity:.55')+'"></i></div>'+
        '<em>'+(x.av!=null?eur(x.av):'–')+(prev&&prev.av!=null&&x.av!=null?'<br><small style="font-weight:600;color:'+(x.av>=prev.av?'var(--good)':'var(--bad)')+'">'+(x.av>=prev.av?'+':'−')+eur(Math.abs(x.av-prev.av))+'</small>':'')+'</em></button>';
    });
    h+='</div>';
    var f=all.filter(function(x){return x.av!=null;});
    if(f.length>1){
      var first=f[0],last=f[f.length-1],d=last.av-first.av,best=f.slice().sort(function(a,b){return b.av-a.av;})[0];
      h+='<div class="srow" style="background:var(--surface2)"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap"><span>Seit <b>'+first.y+'</b> pro Monat</span>'+dtag(d,first.av)+'</div>'+
        '<b style="font-size:15px;color:'+(d>=0?'var(--good)':'var(--bad)')+'">'+(d>=0?'Du bekommst heute '+eur(d)+' mehr netto im Monat als '+first.y+'.':'Du bekommst heute '+eur(-d)+' weniger netto im Monat als '+first.y+'.')+'</b>'+
        '<small>Bestes Jahr: '+best.y+' mit Ø '+eur(best.av)+'</small></div>';
      var rf=realTo(first.av,first.y,last.y),rd=last.av-rf;
      h+='<div class="srow" style="background:var(--surface2)"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap"><span><b>Real</b> (nach Inflation) seit '+first.y+'</span>'+dtag(rd,rf)+'</div>'+
        '<small>Dein Ø Netto von '+first.y+' wäre heute wegen der Preissteigerung '+eur(rf)+' wert. '+(rd>=0?'Du kannst dir also heute <b style="color:var(--good)">mehr</b> leisten als '+first.y+'.':'Du kannst dir also heute <b style="color:var(--bad)">weniger</b> leisten als '+first.y+' – trotz mehr Geld auf dem Konto.')+'</small>'+
        '<small class="hint">Inflation laut Statistischem Bundesamt'+(INF_EST[last.y]&&(set.inf||{})[last.y]==null?'; '+last.y+' ist geschätzt ('+String(infl(last.y)).replace('.',',')+' %), änderbar in den Einstellungen':'')+'.</small></div>';
    }
    h+='<div style="overflow-x:auto;margin:0 -4px"><table style="border-collapse:collapse;font-size:13.5px;width:100%;white-space:nowrap"><thead><tr><th style="text-align:left;padding:6px 4px;color:var(--muted)"></th>'+
      ys.map(function(y){return '<th style="text-align:right;padding:6px 6px;color:'+(y===yearSel?'var(--accent)':'var(--muted)')+'">'+y+'</th>';}).join('')+'</tr></thead><tbody>';
    function row(lbl,vals,bold){var mx=Math.max.apply(null,vals.filter(function(v){return v!=null;}).concat([-1e9]));
      return '<tr style="border-top:1px solid var(--line)"><td style="padding:6px 4px;font-weight:700;color:var(--muted)">'+lbl+'</td>'+vals.map(function(v){return '<td style="text-align:right;padding:6px 6px;'+(bold?'font-weight:800;':'')+(v!=null&&v===mx&&vals.filter(function(q){return q!=null;}).length>1?'color:var(--good);font-weight:800':'')+'">'+(v!=null?eur(v).replace(/\s?€/,''):'–')+'</td>';}).join('')+'</tr>';}
    var maps=ys.map(function(y){return yearMap(s,y);}),allD=all.slice().reverse();
    for(var mm=1;mm<=12;mm++)h+=row(MONK[mm-1],maps.map(function(mp){var e=mp[mm];return e&&e.netto!=null?e.netto:null;}));
    h+=row('Summe',allD.map(function(x){return x.st.nn?x.st.n:null;}),true);
    h+=row('Ø',allD.map(function(x){return x.av;}),true);
    if(all.some(function(x){return x.st.nb;}))h+=row('Brutto',allD.map(function(x){return x.st.nb?x.st.b:null;}),true);
    h+='</tbody></table></div><small class="hint">Netto in € · grün = höchster Wert der Zeile · neueste Jahre links, zur Seite wischen für ältere</small></div>';
  }
  if(lstb)h+='<div class="list">'+itemHtml(lstb)+'</div>';
  h+='<p class="hint">Die Beträge liest Fox Lohn automatisch aus den PDFs. Stimmt etwas nicht, tippe auf den Monat und ändere ihn.</p>';
  $('#main').innerHTML=h+'</div>';
}

/* ================= Betrachter ================= */
var vCur=null,vZoom=1,vDoc=null,vTok=0;
async function view(id,noAdobe){
  var e=byId(id);if(!e)return;vCur=e;vZoom=1;
  if(!$('#viewer').classList.contains('open')){try{if(history.state&&history.state.k==='s')history.replaceState({k:'v'},'');else history.pushState({k:'v'},'');}catch(x){}}
  $('#vtitle').textContent=title(e);
  $('#vsub').textContent=(e.kind==='slip'&&e.netto!=null?['Netto '+eur(e.netto),e.brutto!=null?'Brutto '+eur(e.brutto):'']:[e.name]).filter(Boolean).join(' · ');
  $('#viewer').classList.add('open');$('#viewer').setAttribute('aria-hidden','false');
  if(e.pdf&&pdfPkg()&&L&&!noAdobe){
    // In der gewaehlten PDF-App oeffnen und hier klar sagen, was passiert ist
    extOut=true;var an=pdfAppName(),r=null,err='';
    $('#vpages').innerHTML='<div class="vmsg"><span class="spin"></span> Öffne in '+esc(an)+' …</div>';
    try{r=await L.openWith({path:e.path,pkg:pdfPkg(),fallback:false,pw:pdfPkg()===FOXPDF?pdfPass:''});}catch(x){err=errText(x);}
    setTimeout(function(){extOut=false;},3000);
    if(vCur!==e)return;
    var ok=r&&r.result==='app';
    $('#vpages').innerHTML='<div class="box" style="max-width:420px;width:100%;margin-top:30px"><b>'+(ok?'In '+esc(an)+' geöffnet':esc(an)+' ließ sich nicht öffnen')+'</b>'+
      '<small class="hint">'+(ok?'Wenn du fertig bist, kommst du mit „Zurück“ hierher.':'Grund: '+esc((r&&r.err)||err||'App nicht gefunden'))+'</small>'+
      '<button class="btn pri wide" data-act="vhere">'+ic('doc')+'Hier anzeigen</button>'+
      (ok?'<button class="btn wide" data-act="vagain">'+ic('ext')+'Nochmal in '+esc(an)+' öffnen</button>':(set.pdfApp==='fox'?'<button class="btn wide" data-act="foxdl">'+ic('down')+'Fox PDF herunterladen</button>':''))+'</div>';
    return;
  }
  if(!e.pdf){$('#vpages').innerHTML='<div class="vmsg">Das ist keine PDF. Tippe auf „Öffnen mit“, um sie mit einer anderen App anzusehen.</div>';return;}
  $('#vpages').innerHTML='<div class="vmsg"><span class="spin"></span> Lade …</div>';
  try{if(vDoc){vDoc.destroy();vDoc=null;}vDoc=await openDoc(e);await drawPages();}
  catch(x){if(isPwErr(x)){pwPrompt(e,/incorrect|falsch|2/i.test(String(x.code||x.message||''))&&!!pdfPass);return;}$('#vpages').innerHTML='<div class="vmsg">Die PDF lässt sich hier nicht anzeigen.<br><small>'+esc(errText(x))+'</small><br><br>Tippe auf „Öffnen mit“.</div>';}
}
function pwPrompt(e,wrong){
  $('#vpages').innerHTML='<div class="box" style="max-width:420px;width:100%;margin-top:30px"><b>Diese PDF ist mit einem Kennwort geschützt</b>'+
    '<small class="hint">'+(wrong?'Das gespeicherte Kennwort passt nicht. ':'')+'Trag das Kennwort ein, das dir das Lohnportal bzw. die Firma für die Abrechnungen gegeben hat.</small>'+
    '<input type="password" id="vpw" autocomplete="off" placeholder="PDF-Kennwort">'+
    '<label style="display:flex;gap:10px;align-items:center;font-size:14px"><input type="checkbox" id="vpwsave" checked style="width:20px;height:20px;flex:none;accent-color:var(--accent)"><span>Kennwort merken (verschlüsselt auf dem Handy)</span></label>'+
    '<button class="btn pri wide" data-act="vpw" data-id="'+e.id+'">Öffnen</button></div>';
  setTimeout(function(){var i=$('#vpw');if(i)i.focus();},300);
}
async function tryPw(e,pw,keep){
  $('#vpages').innerHTML='<div class="vmsg"><span class="spin"></span> Öffne …</div>';
  try{
    if(vDoc){vDoc.destroy();vDoc=null;}
    vDoc=await openDoc(e,pw);
    if(keep&&L){try{await L.savePdfPass({pass:pw,pid:pid});pdfPass=pw;toast('Kennwort gespeichert.');}catch(x){toast(errText(x).slice(0,120));}}
    else if(!pdfPass)pdfPass=pw;
    await drawPages();
    await rescanLocked();
    if(vCur){$('#vtitle').textContent=title(vCur);$('#vsub').textContent=(vCur.kind==='slip'&&vCur.netto!=null?['Netto '+eur(vCur.netto),vCur.brutto!=null?'Brutto '+eur(vCur.brutto):'']:[vCur.name]).filter(Boolean).join(' · ');}
  }catch(x){if(isPwErr(x)){pwPrompt(e,false);toast('Das Kennwort stimmt nicht.');}else $('#vpages').innerHTML='<div class="vmsg">Die PDF lässt sich nicht öffnen.<br><small>'+esc(errText(x))+'</small></div>';}
}
async function rescanLocked(){var t=arch.filter(function(x){return x.locked;});for(var i=0;i<t.length;i++)await analyze(t[i],!t[i].edited);if(t.length)render();}
async function drawPages(){
  if(!vDoc)return;var tok=++vTok,box=$('#vpages');
  var w=Math.max(260,box.clientWidth-24)*vZoom,dpr=Math.min(window.devicePixelRatio||1,3);
  var frag=document.createDocumentFragment(),n=Math.min(vDoc.numPages,30);
  box.innerHTML='';
  for(var p=1;p<=n;p++){
    var pg=await vDoc.getPage(p);if(tok!==vTok)return;
    var vp0=pg.getViewport({scale:1}),sc=w/vp0.width,vp=pg.getViewport({scale:sc*dpr});
    var c=document.createElement('canvas');c.width=Math.floor(vp.width);c.height=Math.floor(vp.height);c.style.width=Math.floor(w)+'px';c.style.height=Math.floor(vp.height/dpr)+'px';
    box.appendChild(c);
    await pg.render({canvasContext:c.getContext('2d'),viewport:vp}).promise;if(tok!==vTok)return;
  }
}
function closeViewer(fromPop){if(!fromPop&&history.state&&history.state.k==='v'){history.back();return;}$('#viewer').classList.remove('open');$('#viewer').setAttribute('aria-hidden','true');vTok++;setTimeout(function(){if(!$('#viewer').classList.contains('open')){$('#vpages').innerHTML='';if(vDoc){vDoc.destroy();vDoc=null;}}},300);}

/* ================= Blätter ================= */
function openSheet(html){var s=$('#sheet');if(!s.classList.contains('open')){try{history.pushState({k:'s'},'');}catch(e){}}s.innerHTML='<div class="grip"></div>'+html;s.classList.add('open');$('#scrim').classList.add('open');s.scrollTop=0;}
function closeSheet(fromPop){if(!$('#sheet').classList.contains('open'))return;if(!fromPop&&history.state&&history.state.k==='s'){history.back();return;}$('#sheet').classList.remove('open');$('#scrim').classList.remove('open');}
$('#scrim').addEventListener('click',function(){closeSheet();});
window.addEventListener('popstate',function(){
  var k=history.state&&history.state.k;
  if(k!=='s'&&$('#sheet').classList.contains('open'))closeSheet(true);
  if(k!=='v'&&k!=='s'&&$('#viewer').classList.contains('open'))closeViewer(true);
});

function editSheet(e){
  var yNow=new Date().getFullYear(),opts='<option value="">– Monat –</option>';
  for(var i=0;i<12;i++)opts+='<option value="'+(i+1)+'"'+(e.m===i+1?' selected':'')+'>'+MON[i]+'</option>';
  function k(v,t){return '<button class="chip" data-act="ekind" data-k="'+v+'" aria-pressed="'+(e.kind===v)+'">'+t+'</button>';}
  function num(n){return n==null?'':Number(n).toFixed(2).replace('.',',');}
  openSheet('<h3>Angaben ändern</h3>'+
    '<div class="srow"><b>Art</b><div class="chips" id="ekinds">'+k('slip','Abrechnung')+k('lstb','Lohnsteuerbescheinigung')+k('doc','Sonstiges')+'</div></div>'+
    '<div class="srow"><div class="two"><div class="fld"><label for="em">Monat</label><select id="em">'+opts+'</select></div>'+
    '<div class="fld"><label for="ey">Jahr</label><input type="number" id="ey" inputmode="numeric" min="1990" max="'+(yNow+1)+'" value="'+(e.y||'')+'" placeholder="'+yNow+'"></div></div>'+
    '<div class="two"><div class="fld"><label for="en">Netto (Auszahlung) €</label><input type="text" id="en" inputmode="decimal" value="'+esc(num(e.netto))+'" placeholder="0,00"></div>'+
    '<div class="fld"><label for="eb">Brutto €</label><input type="text" id="eb" inputmode="decimal" value="'+esc(num(e.brutto))+'" placeholder="0,00"></div></div>'+
    (e.auto&&!e.edited?'<small>Automatisch aus der PDF gelesen – bitte kurz vergleichen.</small>':'')+'</div>'+
    '<div class="srow"><div class="fld"><label for="enote">Notiz</label><textarea id="enote" rows="2" placeholder="z. B. Nachzahlung Schichtzulage März" style="width:100%;border:0;border-radius:12px;background:var(--surface2);padding:10px 12px;font:inherit;color:var(--fg);resize:vertical">'+esc(e.note||'')+'</textarea></div></div>'+
    '<details class="srow"><summary style="font-weight:700;cursor:pointer">Weitere Werte (Abzüge, Zulagen, Urlaub)</summary><div class="two" style="margin-top:10px">'+
    XF.map(function(f){var v=(e.x||{})[f.k];return '<div class="fld"><label for="x_'+f.k+'">'+esc(f.t)+(f.type?'':' €')+'</label><input type="text" inputmode="decimal" id="x_'+f.k+'" value="'+(v==null?'':String(f.type?v:Number(v).toFixed(2)).replace('.',','))+'" placeholder="–"></div>';}).join('')+
    '</div><small>Leer = nicht vorhanden. Was du hier änderst, überschreibt Fox Lohn beim Neu-Auslesen nicht.</small></details>'+
    '<button class="btn pri wide" data-act="esave" data-id="'+e.id+'">'+ic('check')+'Speichern</button>'+
    (e.pdf?'<button class="btn wide" data-act="pick" data-id="'+e.id+'" data-f="netto">'+ic('edit')+'Werte in der PDF zeigen</button><button class="btn wide" data-act="erescan" data-id="'+e.id+'">Nochmal aus der PDF lesen</button>':'')+
    '<button class="btn wide" data-act="edel" data-id="'+e.id+'" style="color:var(--bad)">'+ic('trash')+'Löschen</button>'+
    '<button class="btn wide" data-act="close">Abbrechen</button>');
}
var pickLines=null;
var PF=[{k:'netto',t:'Netto / Auszahlung'},{k:'brutto',t:'Brutto'}].concat(XF.map(function(f){return {k:f.k,t:f.t};}));
function pfName(k){for(var i=0;i<PF.length;i++)if(PF[i].k===k)return PF[i].t;return k;}
async function pickSheet(e,field){
  if(!pickLines||pickLines.id!==e.id){
    openSheet('<h3>Werte in der PDF</h3><div class="srow"><span><span class="spin"></span> Lese die PDF …</span></div>');
    try{var d=await openDoc(e),ls=await docLines(d);d.destroy();pickLines={id:e.id,lines:ls};}
    catch(x){openSheet('<h3>Werte in der PDF</h3><div class="srow"><small>'+(isPwErr(x)?'Die PDF ist mit einem Kennwort geschützt. Öffne sie einmal in Fox Lohn und gib das Kennwort ein.':esc(errText(x)))+'</small></div><button class="btn wide" data-act="close">OK</button>');return;}
  }
  var f=XK[field],cur=getV(e,field),rows='',lastPg=0,pages=pickLines.lines.page||[];
  pickLines.lines.forEach(function(l,li){
    var a=tokensFor(f,l);if(!a.length)return;
    if(pages[li]&&pages[li]!==lastPg&&pages[pages.length-1]>1){lastPg=pages[li];rows+='<p class="lbl" style="margin:8px 2px 0">Seite '+lastPg+'</p>';}
    rows+='<div class="pr"><small>'+esc(l)+'</small><div class="chips">'+a.map(function(v,k){return '<button class="amtchip'+(cur===v?' cur':'')+'" data-act="pickv" data-id="'+e.id+'" data-f="'+field+'" data-li="'+li+'" data-k="'+k+'">'+(f&&f.type?String(v).replace('.',','):eur(v))+'</button>';}).join('')+'</div></div>';
  });
  openSheet('<h3>Welche Zahl ist „'+esc(pfName(field))+'“?</h3>'+
    '<div class="chips scroll" style="margin:0 -16px">'+PF.map(function(p){return '<button class="chip" data-act="pick" data-id="'+e.id+'" data-f="'+p.k+'" aria-pressed="'+(field===p.k)+'">'+esc(p.t)+'</button>';}).join('')+'</div>'+
    '<small class="hint">Oben auswählen, was du einstellen willst, dann den richtigen Wert antippen. Fox Lohn merkt sich die Stelle für alle Abrechnungen.'+(cur!=null?' Jetzt erkannt: <b>'+fmtF(field,cur)+'</b>':'')+'</small>'+
    (rules[field]?'<button class="btn sm" data-act="pickreset" data-id="'+e.id+'" data-f="'+field+'">Gemerkte Stelle vergessen</button>':'')+
    '<div class="pl">'+(rows||'<div class="srow"><small>In dieser PDF wurden keine passenden Zahlen gefunden.</small></div>')+'</div>'+
    '<button class="btn wide" data-act="close">Fertig</button>');
}
async function pickValue(e,field,li,k){
  var f=XK[field],l=pickLines.lines[li],a=tokensFor(f,l),v=a[k],lab=normLabel(l),occ=0;
  for(var i=pickLines.lines.length-1;i>li;i--){var nl=normLabel(pickLines.lines[i]);if(tokensFor(f,pickLines.lines[i]).length&&nl&&(nl===lab||nl.indexOf(lab)>=0||(nl.length>=4&&lab.indexOf(nl)>=0)))occ++;}
  setV(e,field,v);if(e.man)delete e.man[field];
  if(lab){rules[field]={label:lab,k:k,n:a.length,oe:occ};save(K('lo-rules'),rules);}
  saveArch();
  toast(pfName(field)+' = '+fmtF(field,v)+(lab?' · gilt jetzt für alle Abrechnungen':''));
  var todo=arch.filter(function(x){return x.pdf&&x.kind==='slip'&&x.id!==e.id;});
  for(var j=0;j<todo.length;j++)await analyze(todo[j]);
  render();pickSheet(e,field);
}
function parseEur(v){v=String(v||'').trim().replace(/\s|€/g,'');if(!v)return null;if(/,\d{1,2}$/.test(v))v=v.replace(/\./g,'').replace(',','.');else v=v.replace(/,/g,'');var n=parseFloat(v);return isNaN(n)?null:Math.round(n*100)/100;}

function newSheet(){
  var items=newSince.map(byId).filter(Boolean);newSince=[];
  if(!items.length)return;
  openSheet('<h3>'+(items.length===1?'Neu im Archiv':items.length+' neue Dateien')+'</h3><div class="list">'+items.map(itemHtml).join('')+'</div>'+
    (items.some(function(e){return e.dl;})?'<small class="hint">Eine Kopie liegt außerdem im Handy unter Download › Fox Lohn.</small>':'')+
    '<small class="hint">Stimmt ein Betrag nicht? Abrechnung öffnen › Ändern › <b>Werte in der PDF zeigen</b>.</small>'+
    '<button class="btn wide" data-act="close">OK</button>');
}

function swRow(id,t,s){return '<div class="srow line"><div><b>'+t+'</b><br><small>'+s+'</small></div><input type="checkbox" class="sw" id="'+id+'"'+(set[id]?' checked':'')+' aria-label="'+esc(t)+'"></div>';}
var appVer=null,upd=null,UPL=false,login={user:'',hasPass:false,auto:true};
async function loadLogin(){if(!L)return;try{login=await L.getLogin({pid:pid});}catch(e){}}
function loginSheet(){
  openSheet('<h3>Anmeldedaten</h3>'+
    '<div class="srow"><div class="fld"><label for="lu">Benutzername / Personalnummer</label><input type="text" id="lu" autocomplete="off" autocapitalize="off" spellcheck="false" value="'+esc(login.user)+'"></div>'+
    '<div class="fld"><label for="lp">Passwort</label><input type="password" id="lp" autocomplete="off" placeholder="'+(login.hasPass?'unverändert lassen':'')+'"></div></div>'+
    '<div class="srow line"><div><b>Automatisch anmelden</b><br><small>Aus: Fox Lohn trägt nur ein, du tippst selbst auf Anmelden</small></div><input type="checkbox" class="sw" id="lauto"'+(login.auto!==false?' checked':'')+' aria-label="Automatisch anmelden"></div>'+
    '<div class="srow"><small>Die Daten werden verschlüsselt nur auf diesem Handy gespeichert und nur auf der Seite deines Lohnportals eingesetzt.'+(set.lock?'':' <b>Tipp:</b> Schalte die App-Sperre ein, damit niemand mit deinem Handy an die Abrechnungen kommt.')+'</small></div>'+
    '<button class="btn pri wide" data-act="loginsave">'+ic('check')+'Speichern</button>'+
    (login.hasPass?'<button class="btn wide" data-act="logindel" style="color:var(--bad)">Anmeldedaten löschen</button>':'')+
    '<button class="btn wide" data-act="close">Abbrechen</button>');
}
async function loadVer(){var P=plug('Updater');if(!P||appVer)return;try{var i=await P.info();appVer={code:Number(i.versionCode),name:String(i.versionName||'')};}catch(e){}}
var remNext=0;
async function applyReminder(ask){
  if(!L)return;
  try{var r=await L.setReminder({on:!!set.rem,day:set.remDay,hour:set.remHour});remNext=r.next||0;}catch(x){toast('Erinnerung nicht möglich: '+errText(x).slice(0,100));}
  if(set.rem&&ask){try{await L.askNotify();}catch(x){}
    setTimeout(async function(){try{var st=await L.notifyState();if(!st.enabled)toast('Mitteilungen für Fox Lohn sind aus – bitte in den Android-Einstellungen erlauben.',6000);}catch(x){}},5000);}
}
var wT=null;
function updateWidget(){
  if(!L)return;clearTimeout(wT);
  wT=setTimeout(function(){
    var s=slips(),e=s[0],p=s[1];
    if(!e){try{L.updateWidget({title:'Fox Lohn',value:'–',sub:'Noch keine Abrechnung'});}catch(x){}return;}
    var d=p&&e.netto!=null&&p.netto!=null?e.netto-p.netto:null;
    var val=e.netto==null?'prüfen':(set.wNum?eur(e.netto):'•••• €');
    var sub=set.wNum?(d!=null?(d>=0?'▲ +':'▼ −')+eur(Math.abs(d))+' zu '+MONK[p.m-1]:(e.brutto!=null?'Brutto '+eur(e.brutto):'')):'Tippen zum Öffnen';
    try{L.updateWidget({title:'Netto '+MON[e.m-1]+' '+e.y,value:val,sub:sub});}catch(x){}
  },600);
}
/* ---------- Bibliotheken bei Bedarf laden ---------- */
var libP={};
function lib(src,name){if(window[name])return Promise.resolve(window[name]);if(libP[src])return libP[src];
  libP[src]=new Promise(function(res,rej){var sc=document.createElement('script');sc.src=src;sc.onload=function(){res(window[name]);};sc.onerror=function(){libP[src]=null;rej(new Error(src+' fehlt'));};document.head.appendChild(sc);});return libP[src];}
function pad2(n){return (n<10?'0':'')+n;}
function de2(v){return v==null?'':Number(v).toFixed(2).replace('.',',');}
/* ---------- Steuerberater-Paket ---------- */
function stbSheet(y){
  var s=slips().filter(function(e){return e.y===y;}),ls=arch.filter(function(e){return e.kind==='lstb'&&e.y===y;});
  var miss=missingMonths().filter(function(x){return x.y===y;});
  openSheet('<h3>Paket für den Steuerberater '+y+'</h3>'+
    '<div class="srow"><b>Inhalt</b><small>'+s.length+' Abrechnung'+(s.length===1?'':'en')+(ls.length?' · Lohnsteuerbescheinigung':' · <span style="color:var(--bad)">keine Lohnsteuerbescheinigung im Archiv</span>')+' · Übersicht als PDF · Tabelle (CSV, öffnet in Excel)</small>'+
    (miss.length?'<small style="color:var(--bad)">Es fehlen: '+miss.map(function(x){return MONK[x.m-1];}).join(', ')+'</small>':'')+
    (pdfPass?'<small>Die Abrechnungen bleiben kennwortgeschützt – sag deinem Steuerberater das PDF-Kennwort.</small>':'')+'</div>'+
    '<button class="btn pri wide" data-act="stbgo" data-y="'+y+'" data-share="1">'+ic('share')+'Erstellen und senden</button>'+
    '<button class="btn wide" data-act="stbgo" data-y="'+y+'" data-share="0">'+ic('down')+'Nur in Downloads speichern</button>'+
    '<button class="btn wide" data-act="stbfox" data-y="'+y+'">'+ic('foxpdf')+'An Fox PDF – Steuer-Paket mit Belegen</button>'+
    '<button class="btn wide" data-act="close">Abbrechen</button>');
}
// Lohnsteuerbescheinigung, Übersicht und Abrechnungen an Fox PDF – dort kommen die Belege dazu
async function stbFox(y){
  if(!L){toast('Geht nur in der App.');return;}
  var ok=false;try{ok=(await L.hasApp({pkg:FOXPDF})).ok;}catch(x){}
  if(!ok){closeSheet();foxMissing();return;}
  closeSheet();toast('Unterlagen werden an Fox PDF gegeben …',5000);
  try{
    var rows=slips().filter(function(e){return e.y===y;}).sort(function(a,b){return a.m-b.m;}),ls=arch.filter(function(e){return e.kind==='lstb'&&e.y===y;}),items=[];
    ls.forEach(function(e,j){items.push({path:e.path,name:'Lohnsteuerbescheinigung '+y+(j?' ('+(j+1)+')':'')+'.pdf'});});
    if(rows.length)items.push({data:await summaryPdf(y,rows),name:'Übersicht '+y+' (Fox Lohn).pdf'});
    rows.forEach(function(e){items.push({path:e.path,name:y+'-'+pad2(e.m)+' '+MON[e.m-1]+' Abrechnung.pdf'});});
    if(!items.length){toast('Für '+y+' ist nichts im Archiv.');return;}
    extOut=true;
    var r=await L.openCompare({items:items,mode:'steuer',year:String(y),pw:pdfPass});
    if(r&&r.result==='missing')foxMissing(r.err);
  }catch(x){toast('Das ging nicht: '+errText(x).slice(0,140),6000);}
  finally{setTimeout(function(){extOut=false;},3000);}
}
function tableCols(rows){var cols=[{k:'brutto',t:'Brutto'},{k:'netto',t:'Netto'}];XF.forEach(function(f){if(!f.type&&rows.some(function(e){return getV(e,f.k)!=null;}))cols.push({k:f.k,t:f.t});});return cols;}
async function summaryPdf(y,rows){
  await lib('jspdf.umd.min.js','jspdf');
  var J=window.jspdf.jsPDF,doc=new J({orientation:'landscape',unit:'mm',format:'a4'}),cols=tableCols(rows);
  var short={brutto:'Brutto',netto:'Netto',lst:'Lohnsteuer',kist:'Kirchenst.',soli:'Soli',kv:'KV',rv:'RV',av:'AV',pv:'PV',schicht:'Schicht',nacht:'Nacht',sonn:'So./Feiert.',ueber:'Überstd.',sonder:'Sonderz.'};
  doc.setFont('helvetica','bold');doc.setFontSize(18);doc.text('Lohnübersicht '+y,14,18);
  doc.setFont('helvetica','normal');doc.setFontSize(9);doc.setTextColor(110);doc.text('Erstellt mit Fox Lohn am '+dateDE(Date.now())+' · Werte automatisch aus den Abrechnungen gelesen – maßgeblich sind die Original-PDFs.',14,24);
  doc.setTextColor(20);
  var x0=14,w0=28,avail=297-14-x0-w0,cw=Math.min(28,avail/cols.length),yy=34;
  doc.setFont('helvetica','bold');doc.setFontSize(9);doc.text('Monat',x0,yy);
  cols.forEach(function(c,i){doc.text(short[c.k]||c.t,x0+w0+cw*(i+1)-1,yy,{align:'right'});});
  doc.setDrawColor(200);doc.line(x0,yy+2,x0+w0+cw*cols.length,yy+2);yy+=8;doc.setFont('helvetica','normal');
  var sums={};
  rows.forEach(function(e){
    doc.text(MON[e.m-1],x0,yy);
    cols.forEach(function(c,i){var v=getV(e,c.k);if(v!=null)sums[c.k]=(sums[c.k]||0)+v;doc.text(v==null?'–':de2(v),x0+w0+cw*(i+1)-1,yy,{align:'right'});});
    yy+=6.5;
  });
  doc.line(x0,yy-3.5,x0+w0+cw*cols.length,yy-3.5);yy+=2;doc.setFont('helvetica','bold');doc.text('Summe',x0,yy);
  cols.forEach(function(c,i){doc.text(sums[c.k]!=null?de2(sums[c.k]):'–',x0+w0+cw*(i+1)-1,yy,{align:'right'});});
  doc.setFont('helvetica','normal');doc.setFontSize(8);doc.setTextColor(110);
  doc.text('Beträge in Euro. KV/RV/AV/PV = Kranken-, Renten-, Arbeitslosen-, Pflegeversicherung (Arbeitnehmeranteil).',14,200);
  var s=doc.output('datauristring');return s.substring(s.indexOf(',')+1);
}
function summaryCsv(rows){
  var cols=tableCols(rows),out=['Monat;'+cols.map(function(c){return c.t;}).join(';')];
  rows.forEach(function(e){out.push(MON[e.m-1]+' '+e.y+';'+cols.map(function(c){return de2(getV(e,c.k));}).join(';'));});
  return '﻿'+out.join('\r\n')+'\r\n';
}
async function buildStb(y,share){
  if(!L){toast('Geht nur in der App.');return;}
  closeSheet();toast('Erstelle das Paket …',8000);
  try{
    var JZ=await lib('jszip.min.js','JSZip'),zip=new JZ();
    var rows=slips().filter(function(e){return e.y===y;}).sort(function(a,b){return a.m-b.m;});
    var used={};
    for(var i=0;i<rows.length;i++){var e=rows[i],r=await L.readFile({path:e.path}),nm='Abrechnungen '+y+'/'+y+'-'+pad2(e.m)+' '+MON[e.m-1];if(used[nm])nm+=' ('+(++used[nm])+')';else used[nm]=1;zip.file(nm+'.pdf',r.data,{base64:true});}
    var ls=arch.filter(function(e){return e.kind==='lstb'&&e.y===y;});
    for(var j=0;j<ls.length;j++){var r2=await L.readFile({path:ls[j].path});zip.file('Lohnsteuerbescheinigung '+y+(j?' ('+(j+1)+')':'')+'.pdf',r2.data,{base64:true});}
    if(rows.length){zip.file('Übersicht '+y+'.pdf',await summaryPdf(y,rows),{base64:true});zip.file('Übersicht '+y+'.csv',summaryCsv(rows));}
    var b64=await zip.generateAsync({type:'base64',compression:'DEFLATE'});
    extOut=true;
    var res=await L.exportFile({name:'Fox Lohn Steuerberater '+y+'.zip',data:b64,mime:'application/zip',share:!!share,toDl:true});
    setTimeout(function(){extOut=false;},3000);
    toast('Paket gespeichert unter '+res.dl,6000);
  }catch(x){toast('Paket fehlgeschlagen: '+errText(x).slice(0,140),6000);}
}
/* ---------- Sicherung ---------- */
async function backupMake(){
  if(!L)return;var pw=await bkAsk(true);toast('Erstelle die Sicherung …',8000);
  try{
    var JZ=await lib('jszip.min.js','JSZip'),zip=new JZ(),meta={app:'Fox Lohn',v:1,t:Date.now(),rules:rules,set:{},arch:[]};
    ['adobe','pdfApp','autoOpen','copyDl','desktop','rem','remDay','remHour','wNum','autoUpd','delDl'].forEach(function(k){meta.set[k]=set[k];});
    for(var i=0;i<arch.length;i++){var e=arch[i],m=JSON.parse(JSON.stringify(e));delete m.path;delete m.dlUri;delete m.dl;
      try{var r=await L.readFile({path:e.path});m.file='dateien/'+e.id+'_'+String(e.name||'datei').replace(/[\\/:*?"<>|]/g,'_');zip.file(m.file,r.data,{base64:true});}catch(x){}
      meta.arch.push(m);}
    meta.pset=pset;meta.person=prof().name;meta.shifts=load(K('lo-shifts'),{});
    zip.file('fox-lohn.json',JSON.stringify(meta));
    var b64=await zip.generateAsync({type:'base64',compression:'DEFLATE'}),d=new Date(),vr=await verifyZip(b64);
    if(!vr.ok){verifyReport(vr);return;}
    var enc=await bkEncrypt(b64,pw);if(await bkDecrypt(enc,pw)!==b64)throw new Error('Verschlüsseln fehlgeschlagen');
    extOut=true;
    var res=await L.exportFile({name:'Fox Lohn Sicherung '+d.getFullYear()+'-'+pad2(d.getMonth()+1)+'-'+pad2(d.getDate())+' mit Passwort.foxlohn',data:enc,mime:'application/octet-stream',share:true,toDl:true});
    setTimeout(function(){extOut=false;},3000);
    toast('✓ Sicherung geprüft ('+vr.good+' Dateien lesbar) und gespeichert unter '+res.dl+' – am besten noch woanders hin senden (z. B. Mail, Google Drive).',8000);
    setTimeout(function(){if(!$('#sheet').classList.contains('open'))bkOldAsk();},1500);
  }catch(x){toast('Sicherung fehlgeschlagen: '+errText(x).slice(0,140),6000);}
}
async function backupLoad(){
  if(!L)return;extOut=true;
  try{
    var p=await L.pickFile({mime:'*/*'});if(!p||!p.data)return;
    p.data=await bkOpen(p.data);
    toast('Spiele die Sicherung ein …',8000);
    var JZ=await lib('jszip.min.js','JSZip'),zip=await JZ.loadAsync(p.data,{base64:true}),jf=zip.file('fox-lohn.json');
    if(!jf){toast('Das ist keine Fox-Lohn-Sicherung.');return;}
    var meta=JSON.parse(await jf.async('string')),n=0,skip=0;
    for(var i=0;i<(meta.arch||[]).length;i++){
      var m=meta.arch[i];
      if(m.hash&&arch.some(function(x){return x.hash===m.hash;})){skip++;continue;}
      var f=m.file?zip.file(m.file):null;if(!f)continue;
      var st=await L.storeBytes({name:m.name||'Abrechnung.pdf',data:await f.async('base64')});
      var e=Object.assign({},m,{id:uid(),path:st.path,hash:st.hash||m.hash,dl:'',dlUri:'',size:st.size});delete e.file;
      arch.push(e);n++;
    }
    if(meta.rules&&!Object.keys(rules).length){rules=meta.rules;save(K('lo-rules'),rules);}
    if(meta.pset){pset=Object.assign({},meta.pset,pset.url&&pset.url!==DEF_URL?{url:pset.url}:{});savePset();}
    if(meta.shifts){var sh=load(K('lo-shifts'),{});Object.keys(meta.shifts).forEach(function(d){if(!sh[d])sh[d]=meta.shifts[d];});save(K('lo-shifts'),sh);}
    if(meta.set)Object.keys(meta.set).forEach(function(k){if(meta.set[k]!==undefined)set[k]=meta.set[k];});
    saveSet();sortArch();saveArch();render();applyReminder(false);
    toast(n+' Datei'+(n===1?'':'en')+' eingespielt'+(skip?', '+skip+' waren schon da':'')+'. Anmeldedaten und PDF-Kennwort bitte neu eintragen.',7000);
  }catch(x){toast('Einspielen fehlgeschlagen: '+errText(x).slice(0,140),6000);}
  finally{setTimeout(function(){extOut=false;},2000);}
}
async function settingsSheet(){
  await loadVer();await loadLogin();
  openSheet('<h3>Einstellungen</h3>'+
    '<div class="srow"><b>Adresse des Lohnportals</b><input type="url" id="purl" value="'+esc(pset.url)+'" autocomplete="off" autocapitalize="off" spellcheck="false">'+
    '<div class="row"><button class="btn sm pri" data-act="psave">Übernehmen</button>'+(pset.url!==DEF_URL?'<button class="btn sm" data-act="pdef">Standard</button>':'')+'</div></div>'+
    '<div class="srow"><b>Anmeldedaten fürs Portal</b><small>'+(login.hasPass?'Gespeichert'+(login.user?' für <b>'+esc(login.user)+'</b>':'')+'. Fox Lohn trägt sie im Portal ein'+(login.auto?' und meldet dich automatisch an.':'.'):'Noch nicht gespeichert. Dann trägt Fox Lohn sie im Portal ein und meldet dich automatisch an.')+'</small>'+
    '<button class="btn sm'+(login.hasPass?'':' pri')+'" data-act="loginform">'+(login.hasPass?'Ändern':'Eintragen')+'</button></div>'+
    '<div class="srow line"><div><b>PDF-Kennwort</b><br><small>'+(pdfPass?'Gespeichert – geschützte Abrechnungen gehen direkt auf':'Für kennwortgeschützte Abrechnungen')+'</small></div><button class="btn sm'+(pdfPass?'':' pri')+'" data-act="pdfpw">'+(pdfPass?'Ändern':'Eintragen')+'</button></div>'+
    '<div class="srow"><b>Abrechnungen öffnen in</b><small>Fox PDF: bearbeiten, unterschreiben, drucken – und mit „Zurück an Fox Lohn“ wieder ins Archiv.</small><div class="chips">'+
      [['fox','Fox PDF'],['adobe','Adobe Acrobat'],['intern','Fox Lohn']].map(function(t){return '<button class="chip" data-act="pdfapp" data-v="'+t[0]+'" aria-pressed="'+(set.pdfApp===t[0])+'">'+t[1]+'</button>';}).join('')+'</div></div>'+
    (pdfPkg()?swRow('autoOpen','Neue Abrechnung sofort öffnen','Nach dem Laden im Portal gleich in '+pdfAppName()+' anzeigen'):'')+
    swRow('copyDl','Kopie in Downloads','Jede neue Abrechnung zusätzlich unter Download › Fox Lohn ablegen')+
    swRow('desktop','Portal in PC-Ansicht','Hilft, wenn das Portal auf dem Handy nicht richtig angezeigt wird')+
    swRow('lock','App-Sperre','Beim Öffnen mit Fingerabdruck, Gesicht oder PIN entsperren')+
    swRow('secure','Inhalt verbergen','Keine Bildschirmfotos, im App-Wechsler unsichtbar')+
    '<div class="srow line"><div><b>Portal im Browser öffnen</b><br><small>Zum Testen, ob das Portal erreichbar ist</small></div><button class="btn sm" data-act="pbrowser">Öffnen</button></div>'+
    '<div class="srow line"><div><b>Im Portal abmelden</b><br><small>Löscht die Anmeldung im Portal-Fenster</small></div><button class="btn sm" data-act="logout">Abmelden</button></div>'+
    (isNative()?'<button class="srow" style="border:0;text-align:left" data-act="upd"><b>App-Update</b><small>'+(appVer?'Version '+appVer.code+' · ':'')+'Tippen zum Prüfen'+(upd?' · Neu: '+upd.ver:'')+'</small></button>'+
    swRow('autoUpd','Updates automatisch suchen','Die Installation bestätigst du selbst'):'')+
    '<div class="srow"><b>Design</b><div class="chips">'+[['auto','Automatisch'],['light','Hell'],['dark','Dunkel']].map(function(t){return '<button class="chip" data-act="theme" data-t="'+t[0]+'" aria-pressed="'+((set.theme||'auto')===t[0])+'">'+t[1]+'</button>';}).join('')+'</div></div>'+
    '<div class="srow line"><div><b>Einrichtungs-Assistent</b><br><small>Alles Schritt für Schritt einrichten</small></div><button class="btn sm" data-act="wizgo">Starten</button></div>'+
    '<p class="lbl" style="margin:10px 2px 0">Erinnerung</p>'+
    swRow('rem','Monatlich erinnern','Mitteilung „Neue Abrechnung abholen?“ – Tippen öffnet das Portal')+
    (set.rem?'<div class="srow"><div class="two"><div class="fld"><label for="remDay">Tag</label><select id="remDay">'+[1,2,3,5,10,15,20,25,26,27,28,29,30,31].map(function(d){return '<option value="'+d+'"'+(set.remDay===d?' selected':'')+'>'+(d===31?'Monatsletzter':d+'.')+'</option>';}).join('')+'</select></div>'+
      '<div class="fld"><label for="remHour">Uhrzeit</label><select id="remHour">'+[6,7,8,9,12,14,16,17,18,19,20,21].map(function(h){return '<option value="'+h+'"'+(set.remHour===h?' selected':'')+'>'+h+':00 Uhr</option>';}).join('')+'</select></div></div>'+
      '<button class="btn sm" data-act="remtest">Test-Mitteilung schicken</button>'+(remNext?'<small>Nächste Erinnerung: '+new Date(remNext).toLocaleString('de-DE',{weekday:'short',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})+' Uhr</small>':'')+'</div>':'')+
    '<p class="lbl" style="margin:10px 2px 0">Widget</p>'+
    swRow('wNum','Betrag im Widget zeigen','Aus: Das Widget zeigt nur „•••• €“')+
    '<div class="srow"><small>So kommt es auf den Startbildschirm: lange auf eine freie Stelle drücken › <b>Widgets</b> › <b>Fox Lohn</b> auswählen und hinziehen.</small></div>'+
    '<div class="srow line"><div><b>Inflation je Jahr</b><br><small>Für den Reallohn-Vergleich (amtliche Werte, anpassbar)</small></div><button class="btn sm" data-act="infset">Ansehen</button></div>'+
    '<p class="lbl" style="margin:10px 2px 0">Sicherung</p>'+
    '<div class="srow"><small>Alle Abrechnungen, Werte und Einstellungen in einer Datei, geschützt mit deinem Passwort – z. B. für ein neues Handy. Anmeldedaten und PDF-Kennwort sind nicht enthalten.</small>'+
    '<div class="row" style="flex-wrap:wrap"><button class="btn sm pri" data-act="bkmake">'+ic('down')+'Sicherung erstellen</button><button class="btn sm" data-act="bkload">'+ic('up')+'Einspielen</button><button class="btn sm" data-act="bkcheck">'+ic('check')+'Prüfen</button></div></div>'+
    '<div class="srow"><b>Deine Daten</b><small>Abrechnungen bleiben nur auf deinem Handy. Anmeldedaten und PDF-Kennwort liegen verschlüsselt im Android-Schlüsselspeicher und werden nur auf der Seite deines Lohnportals eingesetzt. Es wird nichts an Fox Lohn oder Dritte geschickt.</small></div>'+
    (arch.length?'<button class="btn wide" data-act="wipe" style="color:var(--bad)">'+ic('trash')+'Ganzes Archiv löschen</button>':'')+
    '<p class="hint" style="text-align:center">Fox Lohn · Design by <b style="color:var(--accent)">Mr.Fox</b></p>');
  ['rem'].forEach(function(k){var el=$('#'+k);if(el)el.addEventListener('change',async function(e){set.rem=e.target.checked;save('lo-set',set);await applyReminder(true);settingsSheet();});});
  ['remDay','remHour'].forEach(function(k){var el=$('#'+k);if(el)el.addEventListener('change',async function(e){set[k]=+e.target.value;save('lo-set',set);await applyReminder(false);settingsSheet();});});
  (function(){var el=$('#wNum');if(el)el.addEventListener('change',function(e){set.wNum=e.target.checked;save('lo-set',set);updateWidget();});})();
  ['adobe','autoOpen','copyDl','desktop','secure','autoUpd'].forEach(function(k){var el=$('#'+k);if(el)el.addEventListener('change',function(e){set[k]=e.target.checked;saveSet();});});
  $('#lock').addEventListener('change',async function(e){
    var on=e.target.checked;
    if(on){
      if(!L){toast('Die Sperre geht nur in der App.');e.target.checked=false;return;}
      try{await L.unlock();set.lock=true;saveSet();toast('App-Sperre ist an.');}
      catch(x){e.target.checked=false;toast('Sperre nicht eingeschaltet: '+errText(x).slice(0,120));}
    }else{set.lock=false;saveSet();}
  });
}
