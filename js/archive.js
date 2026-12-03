'use strict';
/* ================= Archiv pflegen ================= */
async function addFile(f,src){
  if(!f)return null;
  var dup=arch.filter(function(x){return x.hash&&x.hash===f.hash;})[0];
  if(dup){try{await L.deleteFile({path:f.path});}catch(x){}return null;}
  var e={id:uid(),path:f.path,name:f.name,size:f.size,hash:f.hash,pdf:f.pdf!==false,t:Date.now(),src:src||'portal',kind:f.pdf===false?'doc':'slip',dl:f.dl||'',dlUri:f.dlUri||''};
  arch.unshift(e);saveArch();
  if(e.pdf)await analyze(e);
  return e;
}
var queue=Promise.resolve();
function onSaved(f){queue=queue.then(async function(){var e=await addFile(f,'portal');if(e){newSince.push(e.id);render();}});}
async function reconcile(){
  if(!L)return;
  try{
    var r=await L.listFiles(),have={};(r.files||[]).forEach(function(f){have[f.path]=f;});
    var before=arch.length;arch=arch.filter(function(e){return have[e.path];});
    var known={};arch.forEach(function(e){known[e.path]=1;});
    profs.forEach(function(x){if(x.id!==pid)load(x.id==='p1'?'lo-arch':'lo-arch@'+x.id,[]).forEach(function(e){known[e.path]=1;});});
    // verwaiste Dateien nur übernehmen, wenn es eine einzige Person gibt
    var orphans=profs.length>1?[]:(r.files||[]).filter(function(f){return !known[f.path];});
    for(var i=0;i<orphans.length;i++){
      var f=orphans[i],nm=f.path.split('/').pop().replace(/^\d+_/,'');
      var e={id:uid(),path:f.path,name:nm,size:f.size,pdf:/\.pdf$/i.test(nm),t:Date.now(),src:'restore',kind:'slip'};
      arch.push(e);if(e.pdf)await analyze(e);
    }
    if(before!==arch.length||orphans.length){sortArch();saveArch();render();}
  }catch(e){}
}
