import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {webcrypto} from 'node:crypto';
const manifest=fs.readFileSync('vocabulary-manifest.js','utf8'),loader=fs.readFileSync('vocabulary-loader.js','utf8'),sw=fs.readFileSync('sw.js','utf8'),legacy=fs.readFileSync('languages.js','utf8');
const base='https://example.com/sunlight-languages/',cacheMap=new Map(),network=[];
const cacheKey=k=>typeof k==='string'?k:k.url;
const caches={
 async keys(){return [...cacheMap.keys()];},
 async delete(key){return cacheMap.delete(key);},
 async open(key){
  if(!cacheMap.has(key))cacheMap.set(key,new Map());const map=cacheMap.get(key);
  return {async match(k){return map.get(cacheKey(k))?.clone();},async put(k,r){map.set(cacheKey(k),r.clone());},async keys(){return [...map.keys()].map(url=>({url}));},async delete(k){return map.delete(cacheKey(k));}};
 },
 async match(key){for(const name of cacheMap.keys()){const match=await(await this.open(name)).match(key);if(match)return match;}}
};
let online=true;
async function fetch(url){network.push(url);if(!online)throw new Error('offline');return new Response(fs.readFileSync(url));}
function make(){const ctx=vm.createContext({AbortController,TextDecoder,TextEncoder,crypto:webcrypto,setTimeout,clearTimeout,fetch,caches,Response,URL,location:{href:base},navigator:{onLine:online}});return vm.runInContext(manifest+'\n'+loader+'\n;SunVocabulary',ctx);}
let api=make();assert.equal(await api.offlineCount(),0);assert.equal(network.length,0);await api.loadPair('uk','pl');assert.equal(await api.offlineCount(),2);assert.equal(network.length,2);
online=false;api=make();await api.loadPair('uk','pl');assert.equal(network.length,2,'cached pair must work without network');await assert.rejects(api.load('ja'),/offline/);
online=true;api=make();let n=0;assert.equal(await api.downloadAll(progress=>{n=progress;}),40);assert.equal(n,40);assert.equal(await api.offlineCount(),40);const after=network.length;
online=false;api=make();await api.loadPair('ja','ar');assert.equal(network.length,after,'explicit all languages download supports nonselected language pair offline');
// Simulate an older installed PWA: its only vocabulary cache is the original full file.
cacheMap.clear();
const oldName='sunlight-languages-global-v120-interface-picker',key=new URL('./languages.js',base).href;
await(await caches.open(oldName)).put(key,new Response(legacy));
const handlers={},self={location:{href:base+'sw.js'},addEventListener:(name,handler)=>{handlers[name]=handler;},clients:{async claim(){}}};
vm.runInNewContext(sw,{URL,self,caches,Promise,console,Request,Response});
let done;handlers.activate({waitUntil(p){done=p;}});await done;
assert.equal(cacheMap.has(oldName),false);assert.ok(await(await caches.open('sunlight-vocabulary-legacy')).match(key));
api=make();const before=network.length;await api.loadPair('ru','en');assert.equal(network.length,before,'offline legacy migration serves existing languages without network');
assert.equal(await api.offlineCount(),2,'legacy data also becomes verified individual cache packs');
console.log('PASS: cold menu zero network; selected pair survives reload offline; all 40 packs download by explicit action; legacy cache migration preserves all previous vocabulary and serves offline pair without network');
