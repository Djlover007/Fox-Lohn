'use strict';
/* ================= Design (hell / dunkel / automatisch) ================= */
function applyTheme(){
  var t=set.theme||'auto',r=document.documentElement;
  if(t==='auto')r.removeAttribute('data-theme');else r.setAttribute('data-theme',t);
}

/* ================= Einrichtungs-Assistent ================= */
var wizStep=0;
var WIZ_N=6;
function wizHead(t){
  var dots='';for(var i=0;i<WIZ_N;i++)dots+='<i style="flex:1;height:5px;border-radius:3px;background:'+(i<=wizStep?'var(--accent)':'var(--surface2)')+'"></i>';
  return '<div style="display:flex;gap:4px">'+dots+'</div><small class="hint">Schritt '+(wizStep+1)+' von '+WIZ_N+'</small><h3>'+t+'</h3>';
}
function wizNav(next,skip){
  return '<button class="btn pri wide" data-act="wiznext">'+(next||'Weiter')+'</button>'+
    (skip===false?'':'<button class="btn wide" data-act="wizskip">'+(skip||'Überspringen')+'</button>');
}
async function wizShow(){
  var h='';
  if(wizStep===0){
    h=wizHead('Willkommen bei Fox Lohn')+
      '<div class="srow"><small>In ein paar Schritten ist alles eingerichtet: Lohnportal, PDF-Kennwort, Schutz, Erinnerung und Schichten. Jeden Schritt kannst du überspringen und später in den Einstellungen nachholen.</small></div>'+
      '<div class="srow"><div class="fld"><label for="wname">Wie heißt du? (für Mails ans Lohnbüro)</label><input type="text" id="wname" value="'+esc(prof().name==='Ich'?'':prof().name)+'" placeholder="Vor- und Nachname" autocomplete="name"></div></div>'+
      wizNav('Los geht’s','Später einrichten');
  }else if(wizStep===1){
    await loadLogin();
    h=wizHead('Lohnportal')+
      '<div class="srow"><div class="fld"><label for="wurl">Adresse des Portals</label><input type="url" id="wurl" value="'+esc(pset.url)+'" autocapitalize="off" spellcheck="false"></div>'+
      '<div class="fld"><label for="wuser">Benutzername / Personalnummer</label><input type="text" id="wuser" value="'+esc(login.user)+'" autocapitalize="off" spellcheck="false" autocomplete="off"></div>'+
      '<div class="fld"><label for="wpass">Passwort</label><input type="password" id="wpass" placeholder="'+(login.hasPass?'gespeichert – leer lassen':'')+'" autocomplete="off"></div>'+
      '<small>Verschlüsselt nur auf dem Handy. Fox Lohn meldet dich dann automatisch an.</small></div>'+wizNav();
  }else if(wizStep===2){
    h=wizHead('PDF-Kennwort')+
      '<div class="srow"><small>Sind deine Abrechnungen mit einem Kennwort geschützt (oft das Geburtsdatum, z. B. 15081975)? Dann hier eintragen – sonst einfach überspringen.</small>'+
      '<input type="password" id="wpdf" placeholder="'+(pdfPass?'gespeichert – leer lassen':'Kennwort der PDFs')+'" autocomplete="off"></div>'+wizNav();
  }else if(wizStep===3){
    h=wizHead('Schutz')+
      swRow('lock','App-Sperre','Fingerabdruck, Gesicht oder PIN beim Öffnen')+
      swRow('secure','Inhalt verbergen','Keine Bildschirmfotos, im App-Wechsler unsichtbar')+wizNav();
  }else if(wizStep===4){
    h=wizHead('Erinnerung')+
      '<div class="srow"><small>Fox Lohn erinnert dich einmal im Monat, die neue Abrechnung abzuholen. Tippen auf die Mitteilung öffnet das Portal.</small></div>'+
      swRow('rem','Monatlich erinnern','')+
      '<div class="srow"><div class="fld"><label for="wday">Wann?</label><select id="wday">'+[1,2,3,5,10,15,20,25,26,27,28,29,30,31].map(function(d){return '<option value="'+d+'"'+(set.remDay===d?' selected':'')+'>'+(d===31?'Am Monatsletzten':'Am '+d+'.')+' um 18 Uhr</option>';}).join('')+'</select></div></div>'+wizNav();
  }else if(wizStep===5){
    var z=zu(),t=tarif();
    h=wizHead('Schichten und Lohn')+
      '<div class="srow"><small>Damit Fox Lohn Zuschläge und Grundlohn prüfen kann. Die Werte stehen in deinem Tarifvertrag – du kannst sie auch später unter Schichten › Einstellen eintragen.</small></div>'+
      '<div class="srow"><div class="two"><div class="fld"><label for="wrate">Stundenlohn €</label><input type="text" inputmode="decimal" id="wrate" value="'+(z.rate?String(z.rate).replace('.',','):(tarifRate(new Date().getFullYear(),new Date().getMonth()+1)||'').toString().replace('.',','))+'" placeholder="0,00"></div>'+
      '<div class="fld"><label for="wnacht">Nachtzuschlag %</label><input type="number" id="wnacht" value="'+z.nacht+'"></div>'+
      '<div class="fld"><label for="wsonn">Sonntag %</label><input type="number" id="wsonn" value="'+z.sonn+'"></div>'+
      '<div class="fld"><label for="wfeier">Feiertag %</label><input type="number" id="wfeier" value="'+z.feier+'"></div></div>'+
      '<label style="display:flex;gap:10px;align-items:center;font-size:14px"><input type="checkbox" id="wnext"'+(z.next?' checked':'')+' style="width:20px;height:20px;accent-color:var(--accent)"> Zuschläge kommen erst mit der Abrechnung im Folgemonat</label></div>'+
      wizNav('Fertig');
  }
  openSheet(h);
  if(wizStep===3){['lock','secure'].forEach(function(k){var el=$('#'+k);if(!el)return;el.addEventListener('change',async function(e){
    if(k==='lock'&&e.target.checked){if(!L){e.target.checked=false;return;}try{await L.unlock();set.lock=true;}catch(x){e.target.checked=false;toast('Sperre nicht eingeschaltet: '+errText(x).slice(0,100));}}
    else set[k]=e.target.checked;saveSet();});});}
  if(wizStep===4){var r=$('#rem');if(r)r.addEventListener('change',function(e){set.rem=e.target.checked;saveSet();});}
}
async function wizSave(){
  try{
    if(wizStep===0){var n=String($('#wname').value||'').trim();if(n){prof().name=n.slice(0,40);save('lo-profs',profs);personHead();}}
    else if(wizStep===1){
      var u=String($('#wurl').value||'').trim();if(/^https:\/\/\S+\.\S+/.test(u)){pset.url=u;savePset();}
      var us=String($('#wuser').value||'').trim(),pw=String($('#wpass').value||'');
      if(L&&(pw||(login.hasPass&&us!==login.user)))await L.saveLogin({user:us,pass:pw,auto:true,pid:pid});
    }
    else if(wizStep===2){var p=String($('#wpdf').value||'');if(p&&L){await L.savePdfPass({pass:p,pid:pid});pdfPass=p;}}
    else if(wizStep===4){set.remDay=+$('#wday').value||31;set.remHour=18;saveSet();await applyReminder(!!set.rem);}
    else if(wizStep===5){
      pset.zu=Object.assign({},zu(),{rate:parseEur($('#wrate').value)||0,nacht:parseEur($('#wnacht').value)||0,sonn:parseEur($('#wsonn').value)||0,feier:parseEur($('#wfeier').value)||0,next:$('#wnext').checked});
      savePset();
    }
  }catch(x){toast(errText(x).slice(0,120));}
}
function wizStart(){wizStep=0;wizShow();}
async function wizFinish(){
  set.wiz=true;saveSet();
  openSheet('<h3>Fertig eingerichtet 🦊</h3><div class="srow"><small>Jetzt die erste Abrechnung holen: Fox Lohn öffnet das Portal, meldet dich an, und jede Abrechnung, die du öffnest, landet im Archiv.</small>'+
    '<small><b>Wichtig:</b> Schau bei der ersten Abrechnung kurz, ob Netto und Brutto stimmen. Falls nicht: Abrechnung öffnen › Ändern › <b>Werte in der PDF zeigen</b> und den richtigen Betrag antippen – Fox Lohn merkt sich das.</small></div>'+
    '<button class="btn pri wide" data-act="portal">'+ic('portal')+'Lohnportal öffnen</button><button class="btn wide" data-act="import">'+ic('up')+'PDFs vom Handy holen</button><button class="btn wide" data-act="close">Später</button>');
  render();
}

/* ================= Schichtmuster ================= */
var pat={mode:'week',seq:['F','S','N'],sat:false,start:'',weeks:8,keepAbs:true,skipHol:true};
var PRESETS=[
  {t:'Früh / Spät / Nacht – wochenweise',mode:'week',seq:['F','S','N']},
  {t:'Früh / Spät – wochenweise',mode:'week',seq:['F','S']},
  {t:'Nur Frühschicht',mode:'week',seq:['F']},
  {t:'Nur Tagschicht',mode:'week',seq:['T']},
  {t:'Konti: 2 Früh, 2 Spät, 2 Nacht, 4 frei',mode:'day',seq:['F','F','S','S','N','N','X','X','X','X']}
];
function mondayOf(dt){var d=new Date(dt.getFullYear(),dt.getMonth(),dt.getDate());d.setDate(d.getDate()-((d.getDay()+6)%7));return d;}
function patSheet(){
  if(!pat.start){var base=new Date(calY||new Date().getFullYear(),(calM||new Date().getMonth()+1)-1,1);pat.start=dsD(mondayOf(base<new Date()?new Date():base));}
  var df=defs().filter(function(d){return !d.abs;});
  var seqH=pat.seq.length?pat.seq.map(function(c){var d=defOf(c);return '<span class="tag" style="background:'+(d?d.col:'var(--surface2)')+';color:'+(d?'#fff':'var(--fg)')+'">'+(d?esc(d.n):'Frei')+'</span>';}).join(' → '):'<small class="hint">Noch leer – unten Schichten antippen.</small>';
  openSheet('<h3>Schichtmuster eintragen</h3>'+
    '<div class="srow"><b>Vorlage</b><div class="chips" style="flex-wrap:wrap">'+PRESETS.map(function(p,i){return '<button class="chip" data-act="patpre" data-i="'+i+'">'+esc(p.t)+'</button>';}).join('')+'</div></div>'+
    '<div class="srow"><div class="chips"><button class="chip" data-act="patmode" data-m="week" aria-pressed="'+(pat.mode==='week')+'">Wochenweise</button><button class="chip" data-act="patmode" data-m="day" aria-pressed="'+(pat.mode==='day')+'">Tageweise</button></div>'+
      '<small>'+(pat.mode==='week'?'Jede Woche eine Schicht (Mo–Fr'+(pat.sat?' + Sa':'')+'), dann die nächste in der Reihe.':'Tag für Tag in dieser Reihenfolge, auch am Wochenende – „Frei“ für freie Tage.')+'</small>'+
      '<div style="line-height:2.2">'+seqH+'</div>'+
      '<div class="chips" style="flex-wrap:wrap">'+df.map(function(d){return '<button class="chip" data-act="patadd" data-c="'+d.c+'" style="background:'+d.col+';color:#fff">+ '+esc(d.n)+'</button>';}).join('')+
        (pat.mode==='day'?'<button class="chip" data-act="patadd" data-c="X">+ Frei</button>':'')+'<button class="chip" data-act="patdel">⌫</button></div>'+
      (pat.mode==='week'?'<label style="display:flex;gap:10px;align-items:center;font-size:14px"><input type="checkbox" id="psat"'+(pat.sat?' checked':'')+' style="width:20px;height:20px;accent-color:var(--accent)"> Samstag auch arbeiten</label>':'')+'</div>'+
    '<div class="srow"><div class="two"><div class="fld"><label for="pstart">Beginnt am</label><input type="date" id="pstart" value="'+pat.start+'"></div>'+
      '<div class="fld"><label for="pweeks">Für</label><select id="pweeks">'+[1,2,4,8,13,26,52].map(function(w){return '<option value="'+w+'"'+(pat.weeks===w?' selected':'')+'>'+w+(w===1?' Woche':' Wochen')+'</option>';}).join('')+'</select></div></div>'+
      '<label style="display:flex;gap:10px;align-items:center;font-size:14px"><input type="checkbox" id="pkeep"'+(pat.keepAbs?' checked':'')+' style="width:20px;height:20px;accent-color:var(--accent)"> Urlaub und Krank nicht überschreiben</label>'+
      '<label style="display:flex;gap:10px;align-items:center;font-size:14px"><input type="checkbox" id="phol"'+(pat.skipHol?' checked':'')+' style="width:20px;height:20px;accent-color:var(--accent)"> An Feiertagen frei</label></div>'+
    '<button class="btn pri wide" data-act="patgo"'+(pat.seq.length?'':' disabled')+'>'+ic('check')+'Eintragen</button><button class="btn wide" data-act="close">Abbrechen</button>');
  ['psat','pkeep','phol'].forEach(function(id){var el=$('#'+id);if(el)el.addEventListener('change',function(){patRead();});});
  ['pstart','pweeks'].forEach(function(id){var el=$('#'+id);if(el)el.addEventListener('change',function(){patRead();});});
}
function dsD(d){return ds(d.getFullYear(),d.getMonth()+1,d.getDate());}
function patRead(){var a=$('#psat');if(a)pat.sat=a.checked;var b=$('#pkeep');if(b)pat.keepAbs=b.checked;var c=$('#phol');if(c)pat.skipHol=c.checked;var s=$('#pstart');if(s&&s.value)pat.start=s.value;var w=$('#pweeks');if(w)pat.weeks=+w.value||8;}
function patApply(){
  patRead();if(!pat.seq.length)return 0;
  var p=pat.start.split('-'),d0=new Date(+p[0],+p[1]-1,+p[2]),n=0,days=pat.weeks*7;
  for(var i=0;i<days;i++){
    var d=new Date(d0.getFullYear(),d0.getMonth(),d0.getDate()+i),k=dsD(d),cur=shifts[k],cd=cur?defOf(cur):null,code;
    if(pat.mode==='week'){var dow=d.getDay();var wk=Math.floor(i/7);code=(dow>=1&&dow<=5)||(pat.sat&&dow===6)?pat.seq[wk%pat.seq.length]:'X';}
    else code=pat.seq[i%pat.seq.length];
    if(pat.keepAbs&&cd&&cd.abs)continue;
    if(pat.skipHol&&isHol(d)&&code!=='X')code='X';
    if(code==='X'){if(cur&&!(cd&&cd.abs&&pat.keepAbs)){delete shifts[k];}continue;}
    shifts[k]=code;n++;
  }
  saveShifts();return n;
}

/* ================= Frage ans Lohnbüro ================= */
function de(v){return eur(v);}
function lbItemsShift(y,m){
  var r=monthCalc(y,m),rate=hourRate(y,m),z=zu(),sm=m,sy=y;if(z.next){sm=m+1;if(sm>12){sm=1;sy++;}}
  var e=slipFor(sy,sm);if(!e||!rate)return {items:[],slip:null};
  var x=e.x||{},out=[];
  function add(name,exp,act,basis){if(exp==null||act==null)return;var d=act-exp;if(Math.abs(d)<=Math.max(1,Math.abs(exp)*0.02))return;out.push('• '+name+': abgerechnet '+de(act)+', nach meinen Schichten erwartet '+de(exp)+' ('+basis+')');}
  function addMissing(name,exp,basis){if(exp&&exp>1)out.push('• '+name+': auf der Abrechnung nicht zu finden, nach meinen Schichten erwartet '+de(exp)+' ('+basis+')');}
  var nE=r.n*rate*z.nacht/100,soE=r.so*rate*z.sonn/100+r.fe*rate*z.feier/100,scE=r.zph?r.zph*rate/100:null;
  function h1(v){return String(Math.round(v*10)/10).replace('.',',');}
  if(x.std!=null&&Math.abs(x.std-r.h)>0.6)out.push('• Stunden: abgerechnet '+h1(x.std)+' Std., laut meinen Schichten '+h1(r.h)+' Std.');
  if(r.n){if(x.nacht!=null)add('Nachtzuschlag',nE,x.nacht,h1(r.n)+' Nachtstunden × '+de(rate)+' × '+z.nacht+' %');else addMissing('Nachtzuschlag',nE,h1(r.n)+' Nachtstunden × '+de(rate)+' × '+z.nacht+' %');}
  if(r.so||r.fe){var b=(r.so?h1(r.so)+' Sonntagsstd. × '+z.sonn+' %':'')+(r.so&&r.fe?' + ':'')+(r.fe?h1(r.fe)+' Feiertagsstd. × '+z.feier+' %':'')+' × '+de(rate);if(x.sonn!=null)add('Sonn-/Feiertagszuschlag',soE,x.sonn,b);else addMissing('Sonn-/Feiertagszuschlag',soE,b);}
  if(scE!=null){if(x.schicht!=null)add('Schichtzulage',scE,x.schicht,'laut Schichtzulage in % vom Stundenlohn');else addMissing('Schichtzulage',scE,'laut Schichtzulage in % vom Stundenlohn');}
  return {items:out,slip:e,basis:'Stundenlohn '+de(rate)+(z.next?', Zuschläge laut Abrechnung im Folgemonat':'')};
}
function lbItemsTarif(y){
  var t=tarif(),out=[],bym=yearMap(slips(),y);
  for(var m=1;m<=12;m++){var e=bym[m];if(!e)continue;var x=e.x||{},rt=tarifRate(y,m);if(rt==null)continue;
    var soll=t.typ==='std'?(x.std!=null?x.std*rt:null):rt;if(soll==null||x.grund==null)continue;
    if(Math.abs(x.grund-soll)>Math.max(1,soll*0.01))out.push('• '+MON[m-1]+' '+y+': Grundlohn abgerechnet '+de(x.grund)+', laut Tarif ('+(t.gruppe||'meine Tarifgruppe')+', '+de(rt)+(t.typ==='std'?' × '+String(x.std).replace('.',',')+' Std.':'')+') '+de(soll));}
  return {items:out,basis:'Tarif: '+(t.gruppe||'meine Tarifgruppe')};
}
function lbText(subjectWhat,items,basis){
  var name=prof().name&&prof().name!=='Ich'?prof().name:'[Dein Name]';
  return 'Hallo,\n\nbei meiner Lohnabrechnung '+subjectWhat+' komme ich auf andere Werte und bitte um eine kurze Prüfung:\n\n'+items.join('\n')+
    '\n\nMeine Grundlage: '+basis+'. Falls ich etwas übersehe, freue ich mich über eine kurze Erklärung.\n\nVielen Dank und viele Grüße\n'+name;
}
function lbSheet(src,y,m){
  var r=src==='tarif'?lbItemsTarif(y):lbItemsShift(y,m);
  if(!r.items.length){toast('Keine Abweichung gefunden – nichts zu fragen.');return;}
  var what=src==='tarif'?y+' (Grundlohn/Tarif)':(r.slip?MON[r.slip.m-1]+' '+r.slip.y:MON[m-1]+' '+y);
  var subj='Frage zu meiner Lohnabrechnung '+what;
  openSheet('<h3>Frage ans Lohnbüro</h3><small class="hint">Fertig vorgeschrieben – du kannst den Text noch ändern.</small>'+
    '<div class="srow"><div class="fld"><label for="lbto">E-Mail Lohnbüro (optional)</label><input type="email" id="lbto" value="'+esc(pset.lbMail||'')+'" placeholder="lohnbuero@firma.de" autocapitalize="off"></div>'+
    '<div class="fld"><label for="lbsub">Betreff</label><input type="text" id="lbsub" value="'+esc(subj)+'"></div>'+
    '<textarea id="lbtext" rows="12" style="width:100%;border:0;border-radius:12px;background:var(--surface2);padding:10px 12px;font:inherit;font-size:14px;color:var(--fg);resize:vertical">'+esc(lbText(what,r.items,r.basis))+'</textarea></div>'+
    '<button class="btn pri wide" data-act="lbmail">'+ic('share')+'Per Mail senden</button><button class="btn wide" data-act="lbshare">Teilen (WhatsApp, Signal …)</button><button class="btn wide" data-act="lbcopy">Text kopieren</button><button class="btn wide" data-act="close">Schließen</button>');
}

/* ================= Sicherung prüfen ================= */
async function verifyZip(b64){
  var JZ=await lib('jszip.min.js','JSZip'),zip=await JZ.loadAsync(b64,{base64:true}),jf=zip.file('fox-lohn.json');
  if(!jf)return {ok:false,msg:'Das ist keine Fox-Lohn-Sicherung.'};
  var meta=JSON.parse(await jf.async('string')),n=0,good=0,bad=[];
  for(var i=0;i<(meta.arch||[]).length;i++){var m=meta.arch[i];if(!m.file)continue;n++;var f=zip.file(m.file);
    if(!f){bad.push(m.name||m.file);continue;}var u=await f.async('uint8array');
    if(u.length>4&&(!/\.pdf$/i.test(m.file)||(u[0]===37&&u[1]===80&&u[2]===68&&u[3]===70)))good++;else bad.push(m.name||m.file);}
  return {ok:!bad.length&&good===n,n:n,good:good,bad:bad,t:meta.t,person:meta.person,msg:''};
}
function verifyReport(r){
  if(r.msg){openSheet('<h3>Sicherung prüfen</h3><div class="srow"><small>'+esc(r.msg)+'</small></div><button class="btn wide" data-act="close">OK</button>');return;}
  openSheet('<h3>'+(r.ok?'✓ Sicherung ist in Ordnung':'⚠ Sicherung ist unvollständig')+'</h3>'+
    '<div class="srow"><small>'+(r.person?'Person: <b>'+esc(r.person)+'</b> · ':'')+(r.t?'erstellt am '+dateDE(r.t)+' · ':'')+r.good+' von '+r.n+' Dateien lesbar.</small>'+
    (r.bad.length?'<small style="color:var(--bad)">Fehlt oder beschädigt: '+r.bad.slice(0,10).map(esc).join(', ')+(r.bad.length>10?' …':'')+'</small>':'<small>Alle Abrechnungen sind vollständig drin und lassen sich wiederherstellen.</small>')+'</div>'+
    '<button class="btn wide" data-act="close">OK</button>');
}
async function backupCheck(){
  if(!L)return;extOut=true;
  try{var p=await L.pickFile({mime:'*/*'});if(!p||!p.data)return;p.data=await bkOpen(p.data);toast('Prüfe die Sicherung …',6000);verifyReport(await verifyZip(p.data));}
  catch(x){toast('Prüfen fehlgeschlagen: '+errText(x).slice(0,140),6000);}
  finally{setTimeout(function(){extOut=false;},2000);}
}
