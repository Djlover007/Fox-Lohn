'use strict';
/* ================= Schichtkalender, Zuschläge, Tarif ================= */
var shifts=load(K('lo-shifts'),{});
function saveShifts(){save(K('lo-shifts'),shifts);}
var DEFS0=[{c:'F',n:'Früh',s:'06:00',e:'14:00',p:30,zp:0,col:'#2f9e8f'},{c:'S',n:'Spät',s:'14:00',e:'22:00',p:30,zp:0,col:'#e0a526'},{c:'N',n:'Nacht',s:'22:00',e:'06:00',p:30,zp:0,col:'#5b6ee1'},{c:'T',n:'Tag',s:'07:00',e:'15:30',p:30,zp:0,col:'#8a7fd6'},{c:'U',n:'Urlaub',abs:1,col:'#6bb26b'},{c:'K',n:'Krank',abs:1,col:'#d9534f'}];
function defs(){return pset.defs||DEFS0;}
function defOf(c){var d=defs();for(var i=0;i<d.length;i++)if(d[i].c===c)return d[i];return null;}
function zu(){return Object.assign({rate:0,nacht:25,nVon:'22:00',nBis:'06:00',sonn:50,feier:100,next:false,bl:'BW'},pset.zu||{});}
function tarif(){return Object.assign({gruppe:'',typ:'std',rows:[]},pset.tarif||{});}
function ds(y,m,d){return y+'-'+pad2(m)+'-'+pad2(d);}
function easter(y){var a=y%19,b=Math.floor(y/100),c=y%100,d=Math.floor(b/4),e=b%4,f=Math.floor((b+8)/25),g=Math.floor((b-f+1)/3),h=(19*a+b-d-g+15)%30,i=Math.floor(c/4),k=c%4,l=(32+2*e+2*i-h-k)%7,m=Math.floor((a+11*h+22*l)/451),mo=Math.floor((h+l-7*m+114)/31),da=((h+l-7*m+114)%31)+1;return new Date(y,mo-1,da);}
var holC={};
function holidays(y){
  var bl=zu().bl,key=y+bl;if(holC[key])return holC[key];
  var H={},E=easter(y);function add(dt,n){H[ds(dt.getFullYear(),dt.getMonth()+1,dt.getDate())]=n;}function off(n,nm){add(new Date(E.getFullYear(),E.getMonth(),E.getDate()+n),nm);}
  function has(list){return list.indexOf(bl)>=0;}
  add(new Date(y,0,1),'Neujahr');if(has(['BW','BY','ST']))add(new Date(y,0,6),'Hl. Drei Könige');if(has(['BE','MV']))add(new Date(y,2,8),'Frauentag');
  off(-2,'Karfreitag');off(1,'Ostermontag');add(new Date(y,4,1),'Tag der Arbeit');off(39,'Christi Himmelfahrt');off(50,'Pfingstmontag');
  if(has(['BW','BY','HE','NW','RP','SL']))off(60,'Fronleichnam');if(has(['SL']))add(new Date(y,7,15),'Mariä Himmelfahrt');if(has(['TH']))add(new Date(y,8,20),'Weltkindertag');
  add(new Date(y,9,3),'Tag der Deutschen Einheit');if(has(['BB','MV','SN','ST','TH','HB','HH','NI','SH']))add(new Date(y,9,31),'Reformationstag');
  if(has(['BW','BY','NW','RP','SL']))add(new Date(y,10,1),'Allerheiligen');
  if(has(['SN'])){var bb=new Date(y,10,22);while(bb.getDay()!==3)bb.setDate(bb.getDate()-1);add(bb,'Buß- und Bettag');}
  add(new Date(y,11,25),'1. Weihnachtstag');add(new Date(y,11,26),'2. Weihnachtstag');
  holC[key]=H;return H;
}
function isHol(dt){return holidays(dt.getFullYear())[ds(dt.getFullYear(),dt.getMonth()+1,dt.getDate())];}
function hm(t){var p=String(t||'0:0').split(':');return (+p[0]||0)*60+(+p[1]||0);}
function ov(a1,a2,b1,b2){return Math.max(0,Math.min(a2,b2)-Math.max(a1,b1));}
function shiftCalc(y,m,d,df){
  var st=new Date(y,m-1,d,0,hm(df.s)).getTime(),en=new Date(y,m-1,d,0,hm(df.e)).getTime();if(en<=st)en=new Date(y,m-1,d+1,0,hm(df.e)).getTime();
  var tot=(en-st)/6e4-(+df.p||0),z=zu(),nv=hm(z.nVon),nb=hm(z.nBis),n=0,so=0,fe=0;
  for(var k=-1;k<=1;k++){var w1=new Date(y,m-1,d+k,0,nv).getTime(),w2=nb<=nv?new Date(y,m-1,d+k+1,0,nb).getTime():new Date(y,m-1,d+k,0,nb).getTime();n+=ov(st,en,w1,w2);}
  for(var j=0;j<=1;j++){var day=new Date(y,m-1,d+j),b1=day.getTime(),b2=new Date(y,m-1,d+j+1).getTime(),mm=ov(st,en,b1,b2);if(!mm)continue;if(isHol(day))fe+=mm;else if(day.getDay()===0)so+=mm;}
  return {h:Math.max(0,tot)/60,n:n/36e5,so:so/36e5,fe:fe/36e5,zp:+df.zp||0};
}
function monthCalc(y,m){
  var r={h:0,n:0,so:0,fe:0,cnt:0,U:0,K:0,zh:0,zph:0},last=new Date(y,m,0).getDate();
  for(var d=1;d<=last;d++){var c=shifts[ds(y,m,d)];if(!c)continue;var df=defOf(c);if(!df)continue;
    if(df.abs){r[c]=(r[c]||0)+1;continue;}
    var x=shiftCalc(y,m,d,df);r.h+=x.h;r.n+=x.n;r.so+=x.so;r.fe+=x.fe;r.cnt++;if(x.zp){r.zph+=x.h*x.zp;}}
  return r;
}
function calAbs(y,c){var n=0;Object.keys(shifts).forEach(function(k){if(k.slice(0,4)===String(y)&&shifts[k]===c)n++;});return n;}
function tarifRate(y,m){var t=tarif(),end=ds(y,m,new Date(y,m,0).getDate()),best=null;(t.rows||[]).forEach(function(r){if(r.ab&&r.ab<=end&&r.v>0&&(!best||r.ab>best.ab))best=r;});return best?best.v:null;}
function hourRate(y,m){var t=tarif(),r=tarifRate(y,m);if(r&&t.typ==='std')return r;return zu().rate||null;}
function slipFor(y,m){var s=slips();for(var i=0;i<s.length;i++)if(s[i].y===y&&s[i].m===m)return s[i];return null;}
function chk(exp,act,isH){
  if(exp==null||act==null)return '<span class="r" style="color:var(--muted)">'+(act==null?'nicht auf Abr.':'–')+'</span>';
  var d=act-exp,tol=isH?0.6:Math.max(1,Math.abs(exp)*0.02);
  return '<span class="r" style="font-weight:800;color:'+(Math.abs(d)<=tol?'var(--good)':'var(--bad)')+'">'+(Math.abs(d)<=tol?'✓':(d>0?'+':'−')+(isH?String(Math.round(Math.abs(d)*10)/10).replace('.',','):eur(Math.abs(d)).replace(/\s?€/,'')))+'</span>';
}
var calY=null,calM=null,brush='F';
function renderShift(){
  var now=new Date();if(!calY){calY=now.getFullYear();calM=now.getMonth()+1;}
  var y=calY,m=calM,first=new Date(y,m-1,1),last=new Date(y,m,0).getDate(),lead=(first.getDay()+6)%7,H=holidays(y),df=defs();
  var h='<div class="view"><div class="row" style="justify-content:space-between"><h2>Schichten</h2><button class="btn sm" data-act="shiftset">'+ic('gear')+'Einstellen</button></div>'+
    '<div class="row" style="justify-content:space-between"><button class="ib" data-act="calm" data-d="-1" aria-label="Vormonat">'+ic('back')+'</button><b style="font:800 20px/1 var(--font-display)">'+MON[m-1]+' '+y+'</b><button class="ib" data-act="calm" data-d="1" aria-label="Nächster Monat" style="transform:scaleX(-1)">'+ic('back')+'</button></div>'+
    '<div class="chips scroll" style="margin:0 -16px">'+df.map(function(d){return '<button class="chip brush" data-act="brush" data-c="'+d.c+'" aria-pressed="'+(brush===d.c)+'" style="background:'+d.col+';color:#fff">'+esc(d.n)+'</button>';}).join('')+
      '<button class="chip brush" data-act="brush" data-c="" aria-pressed="'+(brush==='')+'">Löschen</button></div>'+
    '<button class="btn sm" data-act="patsheet">'+ic('cal')+'Schichtmuster eintragen (z. B. Früh/Spät/Nacht)</button>'+
    '<small class="hint">Schicht oben wählen, dann die Tage antippen.</small><div class="cal">'+['Mo','Di','Mi','Do','Fr','Sa','So'].map(function(w){return '<div class="wd">'+w+'</div>';}).join('');
  for(var i=0;i<lead;i++)h+='<div class="ph"></div>';
  for(var d=1;d<=last;d++){var k=ds(y,m,d),c=shifts[k],sd=c?defOf(c):null,dow=new Date(y,m-1,d).getDay(),hol=H[k];
    h+='<button data-act="cday" data-k="'+k+'" class="'+(dow===0?'sun ':'')+(hol?'hol ':'')+(y===now.getFullYear()&&m===now.getMonth()+1&&d===now.getDate()?'today':'')+'"'+(sd?' style="background:'+sd.col+';color:#fff"':'')+' title="'+esc(hol||'')+'">'+
      '<span>'+d+'</span>'+(sd?'<b>'+esc(sd.c)+'</b>':'')+(hol?'<small'+(sd?' style="color:#fff"':'')+'>Feiertag</small>':'')+'</button>';}
  h+='</div>';
  var r=monthCalc(y,m);
  h+='<div class="box"><b>'+MON[m-1]+' laut Kalender</b><div class="kpis">'+
    '<div class="kpi"><small>Arbeitsstunden</small><b>'+fmtF('std',r.h)+'</b><small style="text-transform:none;letter-spacing:0;font-weight:500">'+r.cnt+' Schichten</small></div>'+
    '<div class="kpi"><small>Nachtstunden</small><b>'+fmtF('std',r.n)+'</b></div>'+
    '<div class="kpi"><small>Sonntag / Feiertag</small><b>'+String(Math.round(r.so*10)/10).replace('.',',')+' / '+String(Math.round(r.fe*10)/10).replace('.',',')+' Std.</b></div>'+
    '<div class="kpi"><small>Urlaub / Krank</small><b>'+(r.U||0)+' / '+(r.K||0)+' Tage</b></div></div></div>';
  // Prüfung gegen Abrechnung
  var rate=hourRate(y,m),z=zu(),sm=m,sy=y;if(z.next){sm=m+1;if(sm>12){sm=1;sy++;}}
  var e=slipFor(sy,sm),x=e?(e.x||{}):{};
  h+='<div class="box"><b>Abrechnung prüfen</b>';
  if(!r.cnt)h+='<small class="hint">Trag zuerst deine Schichten für '+MON[m-1]+' ein.</small>';
  else if(!rate)h+='<small class="hint">Für die Euro-Prüfung fehlt dein Stundenlohn. Trag ihn unter „Einstellen“ ein (Tarif oder Stundenlohn).</small><button class="btn sm pri" data-act="shiftset">Stundenlohn eintragen</button>';
  if(r.cnt){
    h+='<small class="hint">Vergleich mit der Abrechnung '+(e?MON[sm-1]+' '+sy:'('+MON[sm-1]+' '+sy+' fehlt noch)')+(z.next?' – Zuschläge kommen bei dir im Folgemonat':'')+'.'+(rate?' Stundenlohn: '+eur(rate):'')+'</small>';
    if(e){
      var nE=rate?r.n*rate*z.nacht/100:null,soE=rate?(r.so*rate*z.sonn/100+r.fe*rate*z.feier/100):null,scE=rate&&r.zph?r.zph*rate/100:null;
      h+='<div class="cmp"><span class="h"></span><span class="h r">Soll</span><span class="h r">Abrechnung</span><span class="h r">✓</span>'+
        '<span>Stunden</span><span class="r">'+fmtF('std',r.h)+'</span><span class="r">'+(x.std!=null?fmtF('std',x.std):'–')+'</span>'+chk(r.h,x.std,true)+
        (r.n?'<span>Nachtzuschlag</span><span class="r">'+(nE!=null?eur(nE):'–')+'</span><span class="r">'+(x.nacht!=null?eur(x.nacht):'–')+'</span>'+chk(nE,x.nacht):'')+
        (r.so||r.fe?'<span>Sonn-/Feiertag</span><span class="r">'+(soE!=null?eur(soE):'–')+'</span><span class="r">'+(x.sonn!=null?eur(x.sonn):'–')+'</span>'+chk(soE,x.sonn):'')+
        (scE!=null?'<span>Schichtzulage</span><span class="r">'+eur(scE)+'</span><span class="r">'+(x.schicht!=null?eur(x.schicht):'–')+'</span>'+chk(scE,x.schicht):'')+'</div>'+
        (lbItemsShift(y,m).items.length?'<button class="btn sm pri" data-act="lb" data-src="shift" data-y="'+y+'" data-m="'+m+'">'+ic('share')+'Frage ans Lohnbüro</button>':'')+
        '<small class="hint">✓ = passt (± 2 %). Rot = Abweichung – frag im Lohnbüro nach. Zuschlags-Sätze und Zeiten stellst du unter „Einstellen“ ein; sie stehen in deinem Tarifvertrag.</small>';
    }
  }
  h+='</div>';
  var t=tarif();
  h+='<div class="box"><b>Tarif</b>'+((t.rows||[]).length?'<small class="hint">'+esc(t.gruppe||'Tarifgruppe')+' · aktuell '+(tarifRate(y,m)!=null?eur(tarifRate(y,m))+(t.typ==='std'?' pro Stunde':' im Monat'):'–')+'. Den Monatsvergleich findest du in der Übersicht.</small>':'<small class="hint">Trag deine Tarifgruppe und den Lohn aus der Tariftabelle ein. Dann prüft Fox Lohn jeden Monat, ob der Grundlohn stimmt und ob Tariferhöhungen ankommen.</small>')+
    '<button class="btn sm" data-act="tarifset">'+ic('edit')+'Tarif einstellen</button></div>';
  $('#main').innerHTML=h+'</div>';
}
function tarifBox(bym){
  var t=tarif();if(!(t.rows||[]).length)return '';
  var rows='',bad=0,cnt=0;
  for(var m=1;m<=12;m++){var e=bym[m];if(!e)continue;var x=e.x||{},rt=tarifRate(e.y,m);if(rt==null)continue;
    var soll=t.typ==='std'?(x.std!=null?x.std*rt:null):rt,ist=x.grund;
    if(soll==null&&ist==null)continue;cnt++;
    var ok=soll!=null&&ist!=null&&Math.abs(ist-soll)<=Math.max(1,soll*0.01);if(soll!=null&&ist!=null&&!ok)bad++;
    rows+='<span>'+MONK[m-1]+'</span><span class="r">'+(soll!=null?eur(soll):'–')+'</span><span class="r">'+(ist!=null?eur(ist):'–')+'</span>'+chk(soll,ist);}
  if(!cnt)return '<div class="box"><b>Tarif-Check '+yearSel+'</b><small class="hint">Für den Vergleich fehlen Grundlohn oder Stunden auf den Abrechnungen. Tippe in einer Abrechnung auf Ändern › Werte in der PDF zeigen › „Grundlohn“ bzw. „Stunden“.</small></div>';
  var ups=(t.rows||[]).filter(function(r){return r.ab&&+r.ab.slice(0,4)===yearSel;}).map(function(r){
    var am=+r.ab.slice(5,7),e=null;for(var mm=am;mm<=12&&!e;mm++)e=bym[mm];
    if(!e)return '<small class="hint">Tariferhöhung ab '+dateDE(new Date(r.ab))+': noch keine Abrechnung danach.</small>';
    var x=e.x||{},imp=t.typ==='std'&&x.std&&x.grund?x.grund/x.std:(t.typ!=='std'?x.grund:null);
    if(imp==null)return '';
    var ok=Math.abs(imp-r.v)<=r.v*0.01;
    return '<small style="font-weight:700;color:'+(ok?'var(--good)':'var(--bad)')+'">'+(ok?'✓ Tariferhöhung ab '+dateDE(new Date(r.ab))+' ist angekommen ('+eur(r.v)+').':'⚠ Tariferhöhung ab '+dateDE(new Date(r.ab))+' ('+eur(r.v)+') ist in '+MON[e.m-1]+' noch nicht angekommen – abgerechnet: '+eur(imp)+'.')+'</small>';}).join('');
  return '<div class="box"><b>Tarif-Check '+yearSel+'</b><small class="hint">'+esc(t.gruppe||'Tarif')+' · Grundlohn Soll = '+(t.typ==='std'?'Stunden × Tarif-Stundenlohn':'Tarif-Monatslohn')+'</small>'+
    '<div class="cmp"><span class="h"></span><span class="h r">Soll</span><span class="h r">Abrechnung</span><span class="h r">✓</span>'+rows+'</div>'+ups+
    (bad?'<small style="color:var(--bad);font-weight:700">'+bad+' Monat'+(bad===1?'':'e')+' mit Abweichung – lohnt sich, im Lohnbüro nachzufragen.</small><button class="btn sm pri" data-act="lb" data-src="tarif" data-y="'+yearSel+'">'+ic('share')+'Frage ans Lohnbüro</button>':'')+'</div>';
}
function shiftSetSheet(){
  var z=zu(),df=defs();
  function inp(id,v,w,t){return '<input type="'+(t||'text')+'" id="'+id+'" value="'+esc(v)+'" style="width:'+(w||'100%')+';border:0;border-radius:10px;background:var(--surface2);padding:9px 8px;color:var(--fg)">';}
  openSheet('<h3>Schichten einstellen</h3>'+
    '<div class="srow"><b>Schichtarten</b><small>Zeiten, Pause (Min.) und Schichtzulage in % vom Stundenlohn (0 = keine)</small>'+
      df.map(function(d,i){return d.abs?'':'<div style="display:grid;grid-template-columns:1.2fr 1fr 1fr .8fr .8fr;gap:4px;align-items:center"><b style="color:'+d.col+'">'+esc(d.n)+'</b>'+inp('ds'+i,d.s,'100%','time')+inp('de'+i,d.e,'100%','time')+inp('dp'+i,d.p,'100%','number')+inp('dz'+i,d.zp,'100%','number')+'</div>';}).join('')+
      '<small style="display:grid;grid-template-columns:1.2fr 1fr 1fr .8fr .8fr;gap:4px"><span></span><span>Beginn</span><span>Ende</span><span>Pause</span><span>Zulage %</span></small></div>'+
    '<div class="srow"><b>Zuschläge</b><div class="two">'+
      '<div class="fld"><label>Nacht %</label>'+inp('zn',z.nacht,'100%','number')+'</div><div class="fld"><label>Nachtzeit</label><div class="row">'+inp('znv',z.nVon,'48%','time')+inp('znb',z.nBis,'48%','time')+'</div></div>'+
      '<div class="fld"><label>Sonntag %</label>'+inp('zs',z.sonn,'100%','number')+'</div><div class="fld"><label>Feiertag %</label>'+inp('zf',z.feier,'100%','number')+'</div></div>'+
      '<label style="display:flex;gap:10px;align-items:center;font-size:14px"><input type="checkbox" id="znext"'+(z.next?' checked':'')+' style="width:20px;height:20px;accent-color:var(--accent)"> Zuschläge werden im Folgemonat abgerechnet</label></div>'+
    '<div class="srow"><div class="two"><div class="fld"><label>Stundenlohn € (falls kein Tarif)</label>'+inp('zr',z.rate?String(z.rate).replace('.',','):'','100%')+'</div>'+
      '<div class="fld"><label>Bundesland (Feiertage)</label><select id="zbl">'+['BW','BY','BE','BB','HB','HH','HE','MV','NI','NW','RP','SL','SN','ST','SH','TH'].map(function(b){return '<option'+(z.bl===b?' selected':'')+'>'+b+'</option>';}).join('')+'</select></div></div></div>'+
    '<button class="btn pri wide" data-act="shiftsave">'+ic('check')+'Speichern</button><button class="btn wide" data-act="close">Abbrechen</button>');
}
function tarifSheet(){
  var t=tarif(),rows=(t.rows||[]).slice().sort(function(a,b){return a.ab<b.ab?-1:1;});
  openSheet('<h3>Tarif</h3><small class="hint">Die Werte stehen in der Entgelttabelle deines Tarifvertrags (oft im Intranet oder beim Betriebsrat).</small>'+
    '<div class="srow"><div class="fld"><label for="tg">Tarifgruppe</label><input type="text" id="tg" value="'+esc(t.gruppe)+'" placeholder="z. B. Lohngruppe 6"></div>'+
    '<div class="chips"><button class="chip" data-act="ttyp" data-t="std" aria-pressed="'+(t.typ==='std')+'">Stundenlohn</button><button class="chip" data-act="ttyp" data-t="monat" aria-pressed="'+(t.typ!=='std')+'">Monatslohn</button></div></div>'+
    '<div class="srow"><b>Gültig ab → Betrag €</b><div id="trows">'+(rows.length?rows:[{ab:'',v:''}]).map(function(r){return trowHtml(r);}).join('')+'</div>'+
    '<button class="btn sm" data-act="taddrow">'+ic('plus')+'Weitere Erhöhung</button></div>'+
    '<button class="btn pri wide" data-act="tsave">'+ic('check')+'Speichern</button><button class="btn wide" data-act="close">Abbrechen</button>');
}
function trowHtml(r){return '<div class="row trow" style="gap:6px;margin-top:6px"><input type="date" class="tab" value="'+esc(r.ab||'')+'" style="flex:1.3;border:0;border-radius:10px;background:var(--surface2);padding:9px 8px;color:var(--fg)"><input type="text" inputmode="decimal" class="tv" value="'+(r.v?String(r.v).replace('.',','):'')+'" placeholder="0,00" style="flex:1;border:0;border-radius:10px;background:var(--surface2);padding:9px 8px;color:var(--fg)"></div>';}
function infSheet(){
  var ys=[];for(var y=2016;y<=new Date().getFullYear();y++)ys.push(y);
  openSheet('<h3>Inflation je Jahr</h3><small class="hint">Verbraucherpreise Deutschland, Veränderung zum Vorjahr in % (Statistisches Bundesamt). Neue Jahreswerte kannst du hier selbst nachtragen.</small>'+
    '<div class="srow"><div class="two">'+ys.map(function(y){return '<div class="fld"><label for="inf'+y+'">'+y+(INF_EST[y]&&(set.inf||{})[y]==null?' (geschätzt)':'')+'</label><input type="text" inputmode="decimal" id="inf'+y+'" value="'+String(infl(y)).replace('.',',')+'"></div>';}).join('')+'</div></div>'+
    '<button class="btn pri wide" data-act="infsave">'+ic('check')+'Speichern</button><button class="btn wide" data-act="infreset">Amtliche Werte wiederherstellen</button><button class="btn wide" data-act="close">Abbrechen</button>');
}
