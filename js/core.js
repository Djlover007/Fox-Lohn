'use strict';
/* ================= Grundlagen ================= */
var REPO='__REPO__';
var DEF_URL='https://hcmpay.papierfabrik-palm.de/login';
var MON=['Januar','Februar','März','April','Mai','Juni','Juli','August','September','Oktober','November','Dezember'];
var MONK=['Jan','Feb','Mär','Apr','Mai','Jun','Jul','Aug','Sep','Okt','Nov','Dez'];
function $(s,r){return (r||document).querySelector(s);}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function ic(n){return '<svg class="i"><use href="#i-'+n+'"/></svg>';}
function load(k,d){try{var v=localStorage.getItem(k);return v?JSON.parse(v):d;}catch(e){return d;}}
function save(k,v){try{localStorage.setItem(k,JSON.stringify(v));}catch(e){}}
function isNative(){try{return !!(window.Capacitor&&Capacitor.isNativePlatform&&Capacitor.isNativePlatform());}catch(e){return false;}}
function plug(name){if(!isNative())return null;try{return (Capacitor.Plugins&&Capacitor.Plugins[name])||Capacitor.registerPlugin(name);}catch(e){return null;}}
function errText(e){return String((e&&e.message)||e||'Unbekannter Fehler');}
function mb(b){if(!b)return '';return b<1048576?Math.max(1,Math.round(b/1024))+' KB':(b/1048576).toFixed(1).replace('.',',')+' MB';}
function eur(n){return n==null||isNaN(n)?'–':Number(n).toLocaleString('de-DE',{style:'currency',currency:'EUR'});}
function dateDE(t){var d=new Date(t);return d.toLocaleDateString('de-DE',{day:'2-digit',month:'2-digit',year:'numeric'});}
function fetchT(u,o,ms){var c=new AbortController();var t=setTimeout(function(){c.abort();},ms||15000);o=o||{};o.signal=c.signal;return fetch(u,o).finally(function(){clearTimeout(t);});}
var tT;function toast(m,ms){var t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(tT);tT=setTimeout(function(){t.classList.remove('on');},ms||3800);}

var ADOBE='com.adobe.reader',FOXPDF='de.foxpdf.app',FOXPDF_DL='https://github.com/Djlover007/Fox-PDF/releases/latest';
var set=Object.assign({rem:false,remDay:31,remHour:18,wNum:true,delDl:true,adobe:true,autoOpen:true,url:DEF_URL,lock:false,secure:false,copyDl:true,desktop:false,autoUpd:true},load('lo-set',{}));
/* ---------- Personen (getrennte Archive) ---------- */
var profs=load('lo-profs',null)||[{id:'p1',name:'Ich'}];
var pid=load('lo-pid','p1');if(!profs.some(function(x){return x.id===pid;}))pid=profs[0].id;
function K(b){return pid==='p1'?b:b+'@'+pid;}
function prof(){for(var i=0;i<profs.length;i++)if(profs[i].id===pid)return profs[i];return profs[0];}
var pset=Object.assign({url:(load('lo-set',{}).url)||DEF_URL},load(K('lo-pset'),{}));
function savePset(){save(K('lo-pset'),pset);}
var arch=load(K('lo-arch'),[]);
try{if(set.theme&&set.theme!=='auto')document.documentElement.setAttribute('data-theme',set.theme);}catch(e){}
var cmpSel=null;
var tab='home', yearSel=null, newSince=[], selMode=false, sel={};
var L=plug('Lohn');
function saveSet(){save('lo-set',set);syncNative();}
function saveArch(){save(K('lo-arch'),arch);syncNative();}
// Welche App oeffnet Abrechnungen: 'fox' = Fox PDF, 'adobe' = Adobe Acrobat, 'intern' = Fox Lohn selbst
if(set.pdfApp==null)set.pdfApp=set.adobe===false?'intern':'adobe';
function pdfPkg(){return set.pdfApp==='fox'?FOXPDF:set.pdfApp==='adobe'?ADOBE:'';}
function pdfAppName(){return set.pdfApp==='fox'?'Fox PDF':set.pdfApp==='adobe'?'Adobe Acrobat':'Fox Lohn';}
function syncNative(){if(!L)return;try{L.config({pid:pid,copyToDl:!!set.copyDl,secure:!!set.secure,autoOpen:!!(pdfPkg()&&set.autoOpen),pdfPkg:pdfPkg(),known:arch.map(function(e){return e.hash;}).filter(Boolean)});}catch(e){}}
function uid(){return Date.now().toString(36)+Math.random().toString(36).slice(2,7);}
function byId(id){for(var i=0;i<arch.length;i++)if(arch[i].id===id)return arch[i];return null;}
function title(e){
  if(e.kind==='lstb')return 'Lohnsteuerbescheinigung'+(e.y?' '+e.y:'');
  if(e.m&&e.y)return MON[e.m-1]+' '+e.y;
  return e.name||'Dokument';
}
function kindName(k){return k==='lstb'?'Lohnsteuerbescheinigung':k==='doc'?'Dokument':'Abrechnung';}
function sortArch(){arch.sort(function(a,b){var ka=(a.y||9999)*100+(a.m||(a.y?0:99)),kb=(b.y||9999)*100+(b.m||(b.y?0:99));return kb-ka||(b.t-a.t);});}
function slips(){return arch.filter(function(e){return e.kind==='slip'&&e.y&&e.m;}).sort(function(a,b){return (b.y*100+b.m)-(a.y*100+a.m);});}
