'use strict';
/* ================= Sperre ================= */
var locked=false,hiddenAt=0,extOut=false,pendPortal=false;
function portalSoon(){if(locked){pendPortal=true;return;}setTimeout(openPortal,900);}
function showLock(){if(!set.lock||!L)return;locked=true;$('#lockscr').hidden=false;doUnlock();}
async function doUnlock(){
  if(!L){$('#lockscr').hidden=true;locked=false;return;}
  extOut=true;
  try{await L.unlock();locked=false;$('#lockscr').hidden=true;if(pendPortal){pendPortal=false;setTimeout(openPortal,500);}}
  catch(x){
    var c=String((x&&x.code)||'');
    if(['1','11','12','14','15'].indexOf(c)>=0){set.lock=false;saveSet();locked=false;$('#lockscr').hidden=true;toast('App-Sperre ausgeschaltet: Auf dem Handy ist keine Bildschirmsperre eingerichtet.',6000);}
  }
  setTimeout(function(){extOut=false;},1500);
}
document.addEventListener('visibilitychange',function(){
  if(document.hidden){hiddenAt=Date.now();return;}
  if(set.lock&&!locked&&!extOut&&hiddenAt&&Date.now()-hiddenAt>60000)showLock();
});

/* ================= Aktionen ================= */
async function openPortal(){
  if(!L){toast('Das Lohnportal öffnet sich nur in der App.');return;}
  newSince=[];
  try{await L.openPortal({url:pset.url,desktop:!!set.desktop});}
  catch(x){toast('Portal ließ sich nicht öffnen: '+errText(x).slice(0,120));return;}
  await queue;render();newSheet();
}
/* ---------- Zusammenspiel mit Fox PDF ---------- */
function foxMissing(why){
  openSheet('<h3>Fox PDF ließ sich nicht öffnen</h3>'+(why?'<div class="srow"><small>Grund: '+esc(why)+'</small></div>':'')+'<div class="srow"><small>Falls Fox PDF noch fehlt: Mit Fox PDF kannst du Abrechnungen bearbeiten, unterschreiben, ausfüllen und drucken. Danach schickst du sie mit „Zurück an Fox Lohn“ wieder ins Archiv.</small></div>'+
    '<button class="btn pri wide" data-act="foxdl">'+ic('down')+'Fox PDF herunterladen</button><button class="btn wide" data-act="close">Schließen</button>');
}
async function openInFox(e){
  if(!e.pdf){toast('Das ist keine PDF.');return;}
  extOut=true;
  try{var r=await L.openWith({path:e.path,pkg:FOXPDF,fallback:false,pw:pdfPass});if(r&&r.result==='missing')foxMissing(r.err);}
  catch(x){foxMissing(errText(x));}
  finally{setTimeout(function(){extOut=false;},3000);}
}
// Zwei Abrechnungen in Fox PDF vergleichen (Unterschiede werden markiert)
function cmpSheet(e){
  if(!e.pdf){toast('Das ist keine PDF.');return;}
  var others=arch.filter(function(x){return x!==e&&x.pdf&&x.kind===e.kind;}).sort(function(a,b){var ka=(a.y||0)*100+(a.m||0),kb=(b.y||0)*100+(b.m||0),ke=(e.y||0)*100+(e.m||0);
    var da=ka<=ke?ke-ka:1e6+ka,db=kb<=ke?ke-kb:1e6+kb;return da-db;});
  if(!others.length){toast('Zum Vergleichen fehlt eine zweite Abrechnung im Archiv.');return;}
  openSheet('<h3>Vergleichen mit …</h3><p class="hint">Fox PDF zeigt dir alle Unterschiede zu „'+esc(title(e))+'“ – geänderte Beträge, neue und weggefallene Zeilen.</p><div class="list">'+
    others.slice(0,24).map(function(o,i){var older=(o.y||0)*100+(o.m||0)<=(e.y||0)*100+(e.m||0);
      return '<button class="srow act" data-act="cmpgo" data-a="'+(older?o.id:e.id)+'" data-b="'+(older?e.id:o.id)+'"><span class="tx"><b>'+esc(title(o))+(i===0?' <small style="color:var(--accent)">· Vorschlag</small>':'')+'</b>'+
        (o.netto!=null?'<small>Netto '+eur(o.netto)+'</small>':'')+'</span></button>';}).join('')+'</div>');
}
async function compareInFox(a,b){
  if(!L){toast('Geht nur in der App.');return;}
  var ok=false;try{ok=(await L.hasApp({pkg:FOXPDF})).ok;}catch(x){}
  if(!ok){foxMissing();return;}
  extOut=true;
  try{var r=await L.openCompare({paths:[a.path,b.path],pw:pdfPass});if(r&&r.result==='missing')foxMissing(r.err);}
  catch(x){toast('Vergleich ging nicht: '+errText(x));}
  finally{setTimeout(function(){extOut=false;},3000);}
}
// PDFs, die per "Teilen" ankommen (z. B. bearbeitet aus Fox PDF), ins Archiv
function onShared(r){var fs=(r&&r.files)||[];if(!fs.length)return;
  queue=queue.then(async function(){var added=[];for(var i=0;i<fs.length;i++){var e=await addFile(fs[i],'share');if(e)added.push(e.id);}
    render();if(added.length){newSince=added;newSheet();toast(added.length===1?'Abrechnung ins Archiv übernommen.':added.length+' Dateien ins Archiv übernommen.');}
    else toast('Die Datei ist schon im Archiv.');});}
async function askFoxOnce(){
  if(!L||set.askFox||set.pdfApp==='fox')return;
  var ok=false;try{ok=(await L.hasApp({pkg:FOXPDF})).ok;}catch(x){}
  if(!ok)return;
  openSheet('<h3>Fox PDF gefunden</h3><div class="srow"><small>Sollen Abrechnungen künftig in Fox PDF aufgehen? Dort kannst du sie bearbeiten, unterschreiben und drucken – und mit „Zurück an Fox Lohn“ wieder ins Archiv schicken. Ändern kannst du das jederzeit in den Einstellungen.</small></div>'+
    '<button class="btn pri wide" data-act="foxyes">Ja, Fox PDF nehmen</button><button class="btn wide" data-act="foxno">Nein, so lassen</button>');
}
async function importPdf(){
  if(!L){toast('Importieren geht nur in der App.');return;}
  extOut=true;
  try{
    var r=await L.importPdf(),fs=r.files||[],added=[];
    if(!fs.length)return;
    toast('Lese '+fs.length+(fs.length===1?' Datei':' Dateien')+' …');
    for(var i=0;i<fs.length;i++){var e=await addFile(fs[i],'import');if(e)added.push(e.id);}
    render();
    if(!added.length)toast('Die Dateien sind schon im Archiv.');else{newSince=added;newSheet();}
  }catch(x){toast('Import fehlgeschlagen: '+errText(x).slice(0,120));}
  finally{setTimeout(function(){extOut=false;},1500);}
}
function delSheet(ids){
  var items=ids.map(byId).filter(Boolean);if(!items.length)return;
  var hasDl=items.some(function(e){return e.dlUri;});
  openSheet('<h3>'+(items.length===1?'„'+esc(title(items[0]))+'“ löschen?':items.length+' Dateien löschen?')+'</h3>'+
    '<div class="srow"><small>Die Abrechnung'+(items.length===1?'':'en')+' verschwinde'+(items.length===1?'t':'n')+' aus Fox Lohn. Das lässt sich nicht rückgängig machen.</small></div>'+
    (hasDl?swRow('delDl','Auch Kopie in Downloads löschen','Die Datei unter Download › Fox Lohn wird mit gelöscht'):'')+
    '<button class="btn pri wide" data-act="delgo" data-ids="'+esc(ids.join(','))+'" style="background:var(--bad);color:#fff">'+ic('trash')+'Löschen</button><button class="btn wide" data-act="close">Abbrechen</button>');
}
async function delIds(ids,withDl){
  var n=0;
  for(var i=0;i<ids.length;i++){var e=byId(ids[i]);if(!e)continue;
    try{if(L)await L.deleteFile({path:e.path,dlUri:withDl?(e.dlUri||''):''});}catch(x){}
    arch=arch.filter(function(x){return x.id!==e.id;});delete sel[e.id];n++;}
  saveArch();
  if(vCur&&ids.indexOf(vCur.id)>=0)closeViewer();
  if(!arch.length)selMode=false;
  render();toast(n===1?'Gelöscht.':n+' Dateien gelöscht.');
}

document.addEventListener('click',async function(ev){
  var b=ev.target.closest('[data-act]');if(!b)return;
  var a=b.dataset.act,e=b.dataset.id?byId(b.dataset.id):null;
  switch(a){
    case 'settings':settingsSheet();break;
    case 'close':closeSheet();break;
    case 'portal':closeSheet();openPortal();break;
    case 'import':closeSheet();importPdf();break;
    case 'view':closeSheet(true);if(e)view(e.id);break;
    case 'vclose':closeViewer();break;
    case 'pick':if(e)pickSheet(e,b.dataset.f||'netto');break;
    case 'pickreset':if(e){delete rules[b.dataset.f];save(K('lo-rules'),rules);toast('Vergessen – Fox Lohn sucht wieder selbst.');for(var q=0;q<arch.length;q++)if(arch[q].pdf)await analyze(arch[q]);render();pickSheet(e,b.dataset.f);}break;
    case 'pickv':if(e)pickValue(e,b.dataset.f,+b.dataset.li,+b.dataset.k);break;
    case 'edel':if(e)delSheet([e.id]);break;
    case 'delgo':{var ids=String(b.dataset.ids||'').split(',').filter(Boolean),wd=$('#delDl')?$('#delDl').checked:false;set.delDl=wd;save('lo-set',set);closeSheet();await new Promise(function(r){setTimeout(r,200);});await delIds(ids,wd);if(selMode){selMode=false;sel={};render();}break;}
    case 'selon':selMode=true;sel={};renderArch();break;
    case 'seloff':selMode=false;sel={};renderArch();break;
    case 'selall':{var allOn=arch.every(function(x){return sel[x.id];});sel={};if(!allOn)arch.forEach(function(x){sel[x.id]=true;});renderArch();break;}
    case 'selt':if(e){sel[e.id]=!sel[e.id];renderArch();}break;
    case 'seldel':{var ids2=Object.keys(sel).filter(function(k){return sel[k];});if(ids2.length)delSheet(ids2);break;}
    case 'vpw':if(e){var pv=String($('#vpw').value||'');if(!pv){toast('Bitte das Kennwort eintragen.');break;}tryPw(e,pv,$('#vpwsave').checked);}break;
    case 'zoom':{vZoom=Math.max(.6,Math.min(3,vZoom*(b.dataset.z==='1'?1.35:1/1.35)));drawPages();break;}
    case 'vedit':if(vCur)editSheet(vCur);break;
    case 'vshare':if(vCur&&L){extOut=true;try{await L.share({path:vCur.path,title:title(vCur)});}catch(x){toast('Teilen nicht möglich.');}setTimeout(function(){extOut=false;},3000);}break;
    case 'vfox':if(vCur&&L)openInFox(vCur);break;
    case 'vcmp':if(vCur)cmpSheet(vCur);break;
    case 'cmpgo':{var c1=byId(b.dataset.a),c2=byId(b.dataset.b);closeSheet();if(c1&&c2)compareInFox(c1,c2);}break;
    case 'vhere':if(vCur)view(vCur.id,true);break;
    case 'vagain':if(vCur)view(vCur.id);break;
    case 'pdfapp':{var nv=b.dataset.v;if(nv==='fox'&&L){var ok=false;try{ok=(await L.hasApp({pkg:FOXPDF})).ok;}catch(x){}if(!ok){foxMissing();break;}}
      set.pdfApp=nv;set.adobe=nv==='adobe';saveSet();settingsSheet();toast('Abrechnungen öffnen jetzt in '+pdfAppName()+'.');break;}
    case 'foxyes':closeSheet();set.pdfApp='fox';set.adobe=false;set.askFox=1;saveSet();toast('Abrechnungen öffnen jetzt in Fox PDF.');break;
    case 'foxno':closeSheet();set.askFox=1;saveSet();break;
    case 'foxdl':{closeSheet();var U=plug('Updater');try{if(U)await U.openUrl({url:FOXPDF_DL});else window.open(FOXPDF_DL);}catch(x){toast('Kein Browser gefunden.');}break;}
    case 'vopen':if(vCur&&L){extOut=true;try{await L.openWith({path:vCur.path});}catch(x){toast('Keine App zum Öffnen von PDFs gefunden.');}setTimeout(function(){extOut=false;},3000);}break;
    case 'vdl':if(vCur&&L){try{var r=await L.copyOut({path:vCur.path,name:(vCur.kind==='slip'&&vCur.m?'Abrechnung '+vCur.y+'-'+String(vCur.m).padStart(2,'0'):title(vCur))+'.pdf'});toast('Gespeichert unter '+r.dl);}catch(x){toast('Speichern fehlgeschlagen: '+errText(x).slice(0,100));}}break;
    case 'vdel':if(vCur)delSheet([vCur.id]);break;
    case 'ekind':{Array.prototype.forEach.call(document.querySelectorAll('#ekinds .chip'),function(c){c.setAttribute('aria-pressed',String(c===b));});break;}
    case 'esave':{
      if(!e)break;var kb=$('#ekinds .chip[aria-pressed="true"]');
      e.kind=kb?kb.dataset.k:e.kind;
      var m=+$('#em').value||0,y=+$('#ey').value||0;
      e.m=m||undefined;e.y=y>=1990&&y<=2100?y:undefined;
      e.netto=parseEur($('#en').value);e.brutto=parseEur($('#eb').value);e.edited=true;
      e.note=String($('#enote').value||'').trim().slice(0,500)||undefined;
      e.man=e.man||{};XF.forEach(function(f){var el=$('#x_'+f.k);if(!el)return;var nv=parseEur(el.value),ov=(e.x||{})[f.k];if(nv!==(ov==null?null:Math.round(ov*100)/100)){setV(e,f.k,nv);e.man[f.k]=true;}});
      sortArch();saveArch();closeSheet();render();
      if(vCur&&vCur.id===e.id){$('#vtitle').textContent=title(e);$('#vsub').textContent=(e.netto!=null?['Netto '+eur(e.netto),e.brutto!=null?'Brutto '+eur(e.brutto):'']:[e.name]).filter(Boolean).join(' · ');}
      toast('Gespeichert.');break;
    }
    case 'erescan':if(e){b.disabled=true;b.innerHTML='<span class="spin"></span> Lese …';e.edited=false;e.man={};await analyze(e,true);editSheet(e);render();}break;
    case 'ysel':yearSel=+b.dataset.y;renderYear();$('#main').scrollTop=0;break;
    case 'csel':cmpSel=+b.dataset.y;renderYear();break;
    case 'psave':{var u=String($('#purl').value||'').trim();if(!/^https:\/\/[^\s]+\.[^\s]+/.test(u)){toast('Die Adresse muss mit https:// beginnen.');break;}pset.url=u;savePset();toast('Portal-Adresse gespeichert.');settingsSheet();break;}
    case 'pdef':pset.url=DEF_URL;savePset();settingsSheet();break;
    case 'pbrowser':{var U=plug('Updater');if(U){try{await U.openUrl({url:pset.url});}catch(x){toast('Kein Browser gefunden.');}}break;}
    case 'loginform':if(!L){toast('Geht nur in der App.');break;}await loadLogin();loginSheet();break;
    case 'loginsave':{
      var u=String($('#lu').value||'').trim(),pw=String($('#lp').value||'');
      if(!pw&&!login.hasPass){toast('Bitte das Passwort eintragen.');break;}
      try{await L.saveLogin({user:u,pass:pw,auto:$('#lauto').checked,pid:pid});$('#lp').value='';await loadLogin();toast('Anmeldedaten gespeichert.');settingsSheet();}
      catch(x){toast(errText(x).slice(0,140));}
      break;
    }
    case 'logindel':if(confirm('Gespeicherte Anmeldedaten löschen?')){try{await L.clearLogin({pid:pid});await loadLogin();toast('Anmeldedaten gelöscht.');settingsSheet();}catch(x){}}break;
    case 'pdfpw':{
      openSheet('<h3>PDF-Kennwort</h3><div class="srow"><input type="password" id="ppw" autocomplete="off" placeholder="Kennwort der Abrechnungen"><small>Wird verschlüsselt nur auf diesem Handy gespeichert. Leer lassen und speichern löscht es.</small></div>'+
        '<button class="btn pri wide" data-act="pdfpwsave">'+ic('check')+'Speichern</button><button class="btn wide" data-act="close">Abbrechen</button>');break;
    }
    case 'pdfpwsave':{if(!L)break;var np=String($('#ppw').value||'');try{await L.savePdfPass({pass:np,pid:pid});pdfPass=np;toast(np?'Kennwort gespeichert.':'Kennwort gelöscht.');settingsSheet();rescanLocked();}catch(x){toast(errText(x).slice(0,120));}break;}
    case 'stb':stbSheet(+b.dataset.y);break;
    case 'stbgo':buildStb(+b.dataset.y,b.dataset.share==='1');break;
    case 'stbfox':stbFox(+b.dataset.y);break;
    case 'bkmake':closeSheet();backupMake();break;
    case 'bkload':closeSheet();backupLoad();break;
    case 'remtest':if(L){try{await L.askNotify();await L.testReminder();toast('Test-Mitteilung geschickt.');}catch(x){}}break;
    case 'persons':personsSheet();break;
    case 'pswitch':switchPerson(b.dataset.p);break;
    case 'padd':{var nn=String($('#pnew').value||'').trim();if(!nn){toast('Bitte einen Namen eintragen.');break;}var id='p'+Date.now().toString(36);profs.push({id:id,name:nn.slice(0,30)});save('lo-profs',profs);personsSheet();toast(nn+' angelegt – zum Wechseln „Wechseln“ tippen.');break;}
    case 'pren':{var pr=profs.filter(function(x){return x.id===b.dataset.p;})[0];var nm2=prompt('Neuer Name',pr.name);if(nm2&&nm2.trim()){pr.name=nm2.trim().slice(0,30);save('lo-profs',profs);personHead();personsSheet();}break;}
    case 'pdel':{var pr2=profs.filter(function(x){return x.id===b.dataset.p;})[0];
      if(!confirm('„'+pr2.name+'“ und alle Abrechnungen dieser Person aus Fox Lohn löschen?'))break;
      var a2=load('lo-arch@'+pr2.id,[]);for(var q2=0;q2<a2.length;q2++){try{await L.deleteFile({path:a2[q2].path});}catch(x){}}
      ['lo-arch','lo-rules','lo-pset','lo-shifts'].forEach(function(k){try{localStorage.removeItem(k+'@'+pr2.id);}catch(x){}});
      try{await L.clearLogin({pid:pr2.id});await L.savePdfPass({pass:'',pid:pr2.id});}catch(x){}
      profs=profs.filter(function(x){return x.id!==pr2.id;});save('lo-profs',profs);personsSheet();toast('Gelöscht.');break;}
    case 'lstbinfo':if(e)lstbSheet(e);break;
    case 'calm':{calM+=+b.dataset.d;if(calM<1){calM=12;calY--;}if(calM>12){calM=1;calY++;}renderShift();break;}
    case 'brush':brush=b.dataset.c;Array.prototype.forEach.call(document.querySelectorAll('.brush'),function(x){x.setAttribute('aria-pressed',String(x===b));});break;
    case 'cday':{var kk=b.dataset.k;if(!brush||shifts[kk]===brush)delete shifts[kk];else shifts[kk]=brush;saveShifts();var st0=$('#main').scrollTop;renderShift();$('#main').scrollTop=st0;break;}
    case 'shiftset':shiftSetSheet();break;
    case 'shiftsave':{var nd=defs().map(function(d,i){if(d.abs)return d;return Object.assign({},d,{s:$('#ds'+i).value||d.s,e:$('#de'+i).value||d.e,p:+$('#dp'+i).value||0,zp:parseEur($('#dz'+i).value)||0});});
      pset.defs=nd;pset.zu={nacht:parseEur($('#zn').value)||0,nVon:$('#znv').value||'22:00',nBis:$('#znb').value||'06:00',sonn:parseEur($('#zs').value)||0,feier:parseEur($('#zf').value)||0,next:$('#znext').checked,rate:parseEur($('#zr').value)||0,bl:$('#zbl').value||'BW'};
      holC={};savePset();closeSheet();renderShift();toast('Gespeichert.');break;}
    case 'tarifset':tarifSheet();break;
    case 'ttyp':Array.prototype.forEach.call(document.querySelectorAll('[data-act=ttyp]'),function(x){x.setAttribute('aria-pressed',String(x===b));});break;
    case 'taddrow':$('#trows').insertAdjacentHTML('beforeend',trowHtml({}));break;
    case 'tsave':{var trs=[];Array.prototype.forEach.call(document.querySelectorAll('.trow'),function(r){var ab=r.querySelector('.tab').value,v=parseEur(r.querySelector('.tv').value);if(ab&&v)trs.push({ab:ab,v:v});});
      var tb=$('[data-act=ttyp][aria-pressed="true"]');pset.tarif={gruppe:String($('#tg').value||'').trim(),typ:tb?tb.dataset.t:'std',rows:trs};savePset();closeSheet();render();toast('Tarif gespeichert.');break;}
    case 'infset':infSheet();break;
    case 'infsave':{var o={};for(var yy=2016;yy<=new Date().getFullYear();yy++){var el=$('#inf'+yy);if(!el)continue;var v=parseEur(el.value);if(v!=null&&v!==INF0[yy])o[yy]=v;}set.inf=o;saveSet();closeSheet();render();toast('Gespeichert.');break;}
    case 'infreset':set.inf={};saveSet();closeSheet();render();break;
    case 'theme':set.theme=b.dataset.t;saveSet();applyTheme();Array.prototype.forEach.call(document.querySelectorAll('[data-act=theme]'),function(x){x.setAttribute('aria-pressed',String(x===b));});break;
    case 'wizgo':wizStart();break;
    case 'wiznext':await wizSave();if(wizStep<WIZ_N-1){wizStep++;wizShow();}else wizFinish();break;
    case 'wizskip':if(wizStep===0){set.wiz=true;saveSet();closeSheet();toast('Den Assistenten findest du in den Einstellungen.');}else if(wizStep<WIZ_N-1){wizStep++;wizShow();}else wizFinish();break;
    case 'patsheet':patSheet();break;
    case 'patpre':{var pp=PRESETS[+b.dataset.i];pat.mode=pp.mode;pat.seq=pp.seq.slice();patRead();patSheet();break;}
    case 'patmode':patRead();pat.mode=b.dataset.m;if(pat.mode==='week')pat.seq=pat.seq.filter(function(c){return c!=='X';});patSheet();break;
    case 'patadd':patRead();pat.seq.push(b.dataset.c);patSheet();break;
    case 'patdel':patRead();pat.seq.pop();patSheet();break;
    case 'patgo':{var nn=patApply();closeSheet();renderShift();toast(nn+' Schichten eingetragen.');break;}
    case 'lb':lbSheet(b.dataset.src,+b.dataset.y,+b.dataset.m);break;
    case 'lbmail':{var to=String($('#lbto').value||'').trim();pset.lbMail=to;savePset();var sub=$('#lbsub').value,tx=$('#lbtext').value;
      if(L){try{await L.mailTo({to:to,subject:sub,text:tx});}catch(x){toast(errText(x));}}else location.href='mailto:'+encodeURIComponent(to)+'?subject='+encodeURIComponent(sub)+'&body='+encodeURIComponent(tx);break;}
    case 'lbshare':if(L){try{await L.shareText({text:$('#lbtext').value,subject:$('#lbsub').value});}catch(x){}}break;
    case 'lbcopy':{var tx2=$('#lbtext').value;try{await navigator.clipboard.writeText(tx2);toast('Text kopiert.');}catch(x){var ta=$('#lbtext');ta.select();try{document.execCommand('copy');toast('Text kopiert.');}catch(y){toast('Kopieren nicht möglich – Text markieren und kopieren.');}}break;}
    case 'bkcheck':closeSheet();backupCheck();break;
    case 'logout':if(L){try{await L.clearSession();toast('Im Portal abgemeldet.');}catch(x){toast('Abmelden fehlgeschlagen.');}}break;
    case 'wipe':{
      if(!confirm('Wirklich alle '+arch.length+' Dateien aus Fox Lohn löschen? Kopien in Downloads bleiben erhalten.'))break;
      for(var i=0;i<arch.length;i++){try{if(L)await L.deleteFile({path:arch[i].path});}catch(x){}}
      arch=[];saveArch();closeSheet();render();toast('Archiv gelöscht.');break;
    }
    case 'unlock':doUnlock();break;
    case 'upd':closeSheet();checkUpdate(true);break;
    case 'updgo':doUpdate();break;
  }
});
document.addEventListener('keydown',function(ev){if(ev.key==='Enter'&&ev.target.id==='vpw'){ev.preventDefault();var bb=$('[data-act=vpw]');if(bb)bb.click();return;}if(ev.key==='Escape'){if($('#viewer').classList.contains('open'))closeViewer();else closeSheet();}});

/* ================= App-Update über GitHub ================= */
async function checkUpdate(manual){
  var P=plug('Updater');if(!P)return;
  await loadVer();
  if(REPO.indexOf('__')===0){if(manual)toast('Diese Version kennt ihr GitHub-Repository nicht.');return;}
  if(manual)toast('Suche nach Updates …');
  try{
    var r=await fetchT('https://api.github.com/repos/'+REPO+'/releases/latest',{headers:{'Accept':'application/vnd.github+json'}},12000);
    if(!r.ok)throw new Error('GitHub '+r.status);
    var j=await r.json(),m=String(j.tag_name||'').match(/(\d+)\s*$/),ver=m?parseInt(m[1],10):0;
    var asset=(j.assets||[]).filter(function(a){return /\.apk$/i.test(a.name);})[0];
    if(!asset)throw new Error('keine APK im Release');
    if(appVer&&ver>appVer.code){
      upd={ver:ver,url:asset.browser_download_url,size:asset.size,done:false,notes:String(j.body||'').split(/\r?\n/).map(function(l){return l.replace(/^[\s*•-]+/,'').trim();}).filter(function(l){return l&&!/^(co-authored-by|claude-session)/i.test(l)&&!/^https?:/.test(l);})};
      updateSheet();
    }else if(manual)toast('Du hast die neueste Version ('+(appVer?appVer.code:'?')+').');
  }catch(e){if(manual)toast('Update-Prüfung fehlgeschlagen: '+errText(e).slice(0,100));}
}
function updateSheet(){
  var s=upd.size?' · '+mb(upd.size):'';
  openSheet('<h3>Neues Update bereit</h3><div class="srow"><b>Version '+upd.ver+'</b><small>Installiert: '+(appVer?appVer.code:'?')+s+'</small></div>'+
    '<div class="srow"><b>Was ist neu</b>'+(upd.notes.length?'<ul style="margin:0;padding-left:20px">'+upd.notes.slice(0,12).map(function(l){return '<li>'+esc(l)+'</li>';}).join('')+'</ul>':'<small>Kleine Verbesserungen und Fehlerbehebungen</small>')+'</div>'+
    '<button class="btn pri wide" data-act="updgo">Jetzt aktualisieren</button><button class="btn wide" data-act="close">Später</button>');
}
async function doUpdate(){
  var P=plug('Updater');if(!P||!upd)return;
  if(!UPL){UPL=true;
    try{P.addListener('progress',function(e){var a=$('#updP'),b=$('#updB'),p=(e&&e.percent)||0;if(a)a.textContent='Lade … '+p+' %';if(b)b.style.width=p+'%';});}catch(x){}
    try{P.addListener('installResult',function(e){var st=e&&e.status,m=String((e&&e.message)||'');if(st===0)return;if(st===3){toast('Installation abgebrochen.');return;}
      var t=(st===7||st===5||/INCOMPATIBLE|signature|CONFLICT/i.test(m))?'Die Signatur passt nicht zur installierten App. Deinstalliere Fox Lohn einmal und installiere die neueste Version von GitHub von Hand.':st===6?'Auf dem Handy ist zu wenig Speicher frei.':'Android hat die Installation abgelehnt.';
      openSheet('<h3>Installation fehlgeschlagen</h3><div class="srow"><small style="color:var(--fg)">'+esc(t)+'</small><small>Technisch: '+esc(m.slice(0,160)||('Code '+st))+'</small></div><button class="btn wide" data-act="close">OK</button>');});}catch(x){}
  }
  extOut=true;
  try{
    if(!upd.done){
      openSheet('<h3>Update wird geladen</h3><div class="srow"><b id="updP">Lade … 0 %</b><div class="prog"><i id="updB" style="width:0"></i></div></div>');
      await P.download({url:upd.url});upd.done=true;
    }
    closeSheet();await P.install();
  }catch(e){var m=errText(e);closeSheet();
    if(/permission/i.test(m))toast('Erlaube Fox Lohn in den Einstellungen „Apps installieren“ und tippe danach nochmal auf App-Update.',6000);
    else toast('Update fehlgeschlagen: '+m.slice(0,200),6000);}
}
