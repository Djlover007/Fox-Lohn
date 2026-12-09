'use strict';
/* ================= Personen ================= */
function personHead(){var el=$('#psub');if(el&&profs.length>1)el.innerHTML='Person: <span>'+esc(prof().name)+'</span> ▾';}
function personsSheet(){
  openSheet('<h3>Personen</h3><small class="hint">Jede Person hat ein eigenes Archiv, eigene Portal-Adresse, Anmeldedaten und Schichten – z. B. für deine Partnerin oder deinen Partner.</small><div class="list">'+
    profs.map(function(x){return '<div class="srow line"><div><b>'+esc(x.name)+'</b>'+(x.id===pid?' <span class="tag up">aktiv</span>':'')+'<br><small>'+(load(x.id==='p1'?'lo-arch':'lo-arch@'+x.id,[]).length)+' Dateien</small></div><div class="row">'+
      (x.id===pid?'':'<button class="btn sm pri" data-act="pswitch" data-p="'+x.id+'">Wechseln</button>')+'<button class="btn sm" data-act="pren" data-p="'+x.id+'">'+ic('edit')+'</button>'+
      (x.id!=='p1'?'<button class="btn sm" data-act="pdel" data-p="'+x.id+'" style="color:var(--bad)">'+ic('trash')+'</button>':'')+'</div></div>';}).join('')+'</div>'+
    '<div class="srow"><div class="fld"><label for="pnew">Neue Person</label><input type="text" id="pnew" placeholder="Name, z. B. Sandra" autocomplete="off"></div><button class="btn sm pri" data-act="padd">'+ic('plus')+'Hinzufügen</button></div>'+
    '<button class="btn wide" data-act="close">Schließen</button>');
}
async function switchPerson(id){
  save('lo-pid',id);
  try{if(L)await L.clearSession();}catch(x){}
  location.reload();
}
/* ================= Start ================= */
personHead();applyTheme();
(function(){var t0=load('lo-tab','home');if(t0==='home'||t0==='arch'||t0==='year'||t0==='shift')tab=t0;go(tab);})();
setTimeout(function(){$('#splash').classList.add('hide');},900);
if(L){
  syncNative();
  loadPdfPass();
  try{L.addListener('saved',onSaved);}catch(x){}
  try{L.addListener('shared',onShared);}catch(x){}
  setTimeout(function(){if(!locked&&!$('#sheet').classList.contains('open'))askFoxOnce();},2600);
  if(set.lock)showLock();
  try{L.addListener('launch',function(r){if(r&&r.action==='portal')portalSoon();});}catch(x){}
  L.getLaunch().then(function(r){if(r&&r.action==='portal')portalSoon();}).catch(function(){});
  applyReminder(false);
  reconcile();
  // Dateien, deren Inhalt noch nie gelesen wurde (z. B. App war zu), nachholen
  setTimeout(async function(){await loadPdfPass();if(load('lo-pv',0)<4){arch.forEach(function(e){if(e.pdf)e.scanned=false;});save('lo-pv',4);}var todo=arch.filter(function(e){return e.pdf&&!e.scanned;});for(var i=0;i<todo.length;i++)await analyze(todo[i]);if(todo.length)render();},2500);
}
if(isNative()&&set.autoUpd){
  var lastU=0;try{lastU=Number(localStorage.getItem('lo-upd-t')||0);}catch(e){}
  if(Date.now()-lastU>6*3600e3){try{localStorage.setItem('lo-upd-t',String(Date.now()));}catch(e){}setTimeout(function(){checkUpdate(false);},3000);}
}
// Beim allerersten Start den Einrichtungs-Assistenten zeigen
if(!set.wiz&&!arch.length)setTimeout(function(){if(!locked)wizStart();},1300);
