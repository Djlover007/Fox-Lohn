'use strict';
/* ================= Sicherung mit Passwort =================
   Aufbau der Datei: "FOXLOHN1" + Salz (16) + IV (12) + ZIP-Datei, verschlüsselt mit AES-256-GCM.
   Der Schlüssel kommt per PBKDF2 aus dem Passwort. Alte ZIP-Sicherungen ohne Passwort lassen sich weiter einspielen. */
var BK_MAGIC='FOXLOHN1',bkWait=null;
function bytesB64(u){var s='';for(var i=0;i<u.length;i+=32768)s+=String.fromCharCode.apply(null,u.subarray(i,i+32768));return btoa(s);}
async function bkKey(pw,salt){
  var k=await crypto.subtle.importKey('raw',new TextEncoder().encode(pw.normalize('NFKC')),'PBKDF2',false,['deriveKey']);
  return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt:salt,iterations:600000},k,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
async function bkEncrypt(b64,pw){
  var salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
  var ct=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv:iv},await bkKey(pw,salt),b64bytes(b64)));
  var out=new Uint8Array(36+ct.length);out.set(new TextEncoder().encode(BK_MAGIC),0);out.set(salt,8);out.set(iv,24);out.set(ct,36);
  return bytesB64(out);
}
function bkIsEnc(b64){try{return atob(b64.slice(0,12)).slice(0,8)===BK_MAGIC;}catch(e){return false;}}
async function bkDecrypt(b64,pw){
  var u=b64bytes(b64),k=await bkKey(pw,u.slice(8,24));
  try{return bytesB64(new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:u.slice(24,36)},k,u.slice(36))));}
  catch(e){throw new Error('Das Passwort stimmt nicht, oder die Datei ist beschädigt.');}
}
/* Fragt nach dem Passwort. neu: zweimal eingeben (beim Erstellen) */
function bkAsk(neu){
  return new Promise(function(ok){
    bkWait={ok:ok,neu:neu};
    /* App-Sperre gleich wieder scharf stellen, auch wenn hier abgebrochen wird */
    setTimeout(function(){extOut=false;},2000);
    openSheet('<h3>'+(neu?'Sicherung mit Passwort':'Passwort der Sicherung')+'</h3><div class="srow">'+
      (neu?'<small>Ohne dieses Passwort kann niemand die Sicherung öffnen, auch du nicht. <b>Schreib es dir auf!</b></small>':'')+
      '<div class="fld"><label for="bk1">Passwort'+(neu?' (mindestens 8 Zeichen)':'')+'</label><input type="password" id="bk1" autocomplete="off"></div>'+
      (neu?'<div class="fld"><label for="bk2">Passwort wiederholen</label><input type="password" id="bk2" autocomplete="off"></div>':'')+'</div>'+
      '<button class="btn pri wide" data-act="bkpw">'+(neu?'Verschlüsseln und senden':'Öffnen')+'</button><button class="btn wide" data-act="close">Abbrechen</button>');
  });
}
function bkPwGo(){
  if(!bkWait)return;var a=$('#bk1').value;
  if(bkWait.neu){if(a.length<8){toast('Bitte mindestens 8 Zeichen.');return;}if(a!==$('#bk2').value){toast('Die Passwörter sind nicht gleich.');return;}}
  else if(!a){toast('Bitte das Passwort eingeben.');return;}
  var w=bkWait;bkWait=null;closeSheet();setTimeout(function(){w.ok(a);},250);
}
/* Liefert die ZIP-Datei; fragt bei verschlüsselten Sicherungen nach dem Passwort */
async function bkOpen(b64){return bkIsEnc(b64)?bkDecrypt(b64,await bkAsk(false)):b64;}
async function bkOldAsk(){
  if(!L||!L.oldBackups)return;
  try{var r=await L.oldBackups({del:false});if(!r||!r.n)return;
    $('#toast').classList.remove('on');
    openSheet('<h3>Alte Sicherungen löschen?</h3><div class="srow"><b>'+r.n+' Sicherung'+(r.n===1?'':'en')+' ohne Passwort</b><small>Im Ordner Download › Fox Lohn liegen noch Sicherungen, die jeder lesen kann. Die neue mit Passwort ist geprüft und liegt im selben Ordner.</small></div>'+
      '<button class="btn pri wide" data-act="bkoldgo">Alte Sicherungen löschen</button><button class="btn wide" data-act="close">Behalten</button>');
  }catch(e){}
}
document.addEventListener('click',async function(ev){
  var b=ev.target.closest('[data-act]');if(!b)return;
  if(b.dataset.act==='bkpw')bkPwGo();
  if(b.dataset.act==='bkoldgo'){try{var r=await L.oldBackups({del:true});closeSheet();toast(r.n+' alte Sicherung'+(r.n===1?'':'en')+' gelöscht.');}catch(x){toast(errText(x).slice(0,140),6000);}}
});
