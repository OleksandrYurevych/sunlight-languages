/* Vocabulary data only. Does not read or modify learner/account state. */
const LANGUAGES=Object.fromEntries(Object.entries(VOCABULARY_MANIFEST.languages).map(([code,row])=>[code,{name:row.name,items:null}]));
const SunVocabulary=(()=>{
 const pending=new Map(),queue=[];let active=0,legacyPromise=null;
 const total=VOCABULARY_MANIFEST.total,version=VOCABULARY_MANIFEST.version,cacheName='sunlight-vocabulary-'+version,legacyCache='sunlight-vocabulary-legacy';
 const ready=code=>Object.hasOwn(LANGUAGES,code)&&Array.isArray(LANGUAGES[code].items);
 const packPath=code=>'./vocabulary/'+version+'/'+encodeURIComponent(code)+'.json';
 const fullPath=code=>new URL(packPath(code),location.href).href;
 const storage=()=>typeof caches!=='undefined'?caches.open(cacheName):Promise.resolve(null);
 function drain(){while(active<4&&queue.length){const run=queue.shift();active++;run().finally(()=>{active--;drain();});}}
 async function decode(code,bytes){
  const entry=VOCABULARY_MANIFEST.languages[code];
  if(bytes.byteLength!==entry.bytes||bytes.byteLength>500000)throw new Error('Vocabulary length mismatch');
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('');
  if(hash!==entry.sha256)throw new Error('Vocabulary integrity mismatch');
  const pack=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
  if(pack.code!==code||pack.version!==version||!Array.isArray(pack.items)||pack.items.length!==total||!pack.items.every(x=>typeof x==='string'))throw new Error('Vocabulary format mismatch');
  return pack.items;
 }
 async function persist(code,bytes){try{const cache=await storage();if(!cache)return false;await cache.put(fullPath(code),new Response(bytes,{headers:{'content-type':'application/json; charset=utf-8'}}));return true;}catch{return false;}}
 function encode(code,items){return new TextEncoder().encode(JSON.stringify({code,version,items})+'\n');}
 async function legacy(code){
  if(typeof caches==='undefined')return null;
  if(!legacyPromise)legacyPromise=(async()=>{
   try{
    // Legacy cache migration keeps only the already downloaded public data, never fetches the monolithic file.
    const key=new URL('./languages.js',location.href).href,cache=await caches.open(legacyCache);
    const response=await cache.match(key)||await caches.match(key);if(!response)return null;
    const bytes=await response.arrayBuffer();if(bytes.byteLength>10000000)return null;
    const text=new TextDecoder('utf-8',{fatal:true}).decode(bytes),match=text.match(/^const LANGUAGES\s*=\s*({[\s\S]*})\s*;\s*$/);
    return match?JSON.parse(match[1]):null;
   }catch{return null;}
  })();
  const data=await legacyPromise;return data?.[code]?.items||null;
 }
 async function readNetwork(code){
  const entry=VOCABULARY_MANIFEST.languages[code],controller=new AbortController();let timer;
  const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>{controller.abort();reject(new Error('Vocabulary request timed out'));},15000);});
  const request=(async()=>{
   const response=await fetch(packPath(code),{signal:controller.signal});
   if(!response.ok)throw new Error('Vocabulary response failed');
   if(!Number.isSafeInteger(entry.bytes)||entry.bytes<1||entry.bytes>500000)throw new Error('Vocabulary size limit');
   let bytes;
   if(response.body?.getReader){
    bytes=new Uint8Array(entry.bytes);let used=0;const reader=response.body.getReader();
    try{while(true){const {done,value}=await reader.read();if(done)break;if(used+value.byteLength>entry.bytes){controller.abort();throw new Error('Vocabulary size limit');}bytes.set(value,used);used+=value.byteLength;}}finally{reader.releaseLock();}
    if(used!==entry.bytes)throw new Error('Vocabulary length mismatch');
   }else{bytes=await response.arrayBuffer();if(bytes.byteLength!==entry.bytes)throw new Error('Vocabulary length mismatch');}
   return bytes;
  })();
  try{return await Promise.race([request,timeout]);}finally{clearTimeout(timer);}
 }
 async function read(code){
  try{const cache=await storage(),response=await cache?.match(fullPath(code));if(response)return await decode(code,await response.arrayBuffer());}catch{}
  const fromLegacy=async()=>{const items=await legacy(code);if(!items)return null;const bytes=encode(code,items),verified=await decode(code,bytes);await persist(code,bytes);return verified;};
  if(typeof navigator!=='undefined'&&navigator.onLine===false){const items=await fromLegacy();if(items)return items;}
  try{const bytes=await readNetwork(code),items=await decode(code,bytes);await persist(code,bytes);return items;}
  catch(error){const items=await fromLegacy();if(items)return items;throw error;}
 }
 function load(code){
  if(!Object.hasOwn(LANGUAGES,code))return Promise.reject(new Error('Unsupported vocabulary language'));
  if(ready(code))return Promise.resolve(LANGUAGES[code].items);
  if(pending.has(code))return pending.get(code);
  let resolve,reject;
  const promise=new Promise((ok,fail)=>{resolve=ok;reject=fail;});
  pending.set(code,promise);
  queue.push(async()=>{try{const items=await read(code);LANGUAGES[code].items=items;resolve(items);}catch(error){reject(error);}finally{pending.delete(code);}});
  drain();return promise;
 }
 async function offlineCount(){try{const cache=await storage();if(!cache)return null;const entries=new Set((await cache.keys()).map(request=>request.url));return Object.keys(LANGUAGES).filter(code=>entries.has(fullPath(code))).length;}catch{return null;}}
 async function downloadAll(onProgress=()=>{}){
  let count=0;
  for(const code of Object.keys(LANGUAGES)){
   const items=await load(code),bytes=encode(code,items);await decode(code,bytes);
   if(!(await persist(code,bytes)))throw new Error('Offline storage unavailable');
   onProgress(++count,Object.keys(LANGUAGES).length);
  }
  if(await offlineCount()!==Object.keys(LANGUAGES).length)throw new Error('Offline download incomplete');
  return count;
 }
 return Object.freeze({total,ready,load,loadPair:(from,to)=>Promise.all([load(from),load(to)]),offlineCount,downloadAll});
})();
