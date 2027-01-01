import fs from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {webcrypto} from 'node:crypto';
import {spawnSync} from 'node:child_process';
const source=fs.readFileSync('languages.js','utf8'),manifest=fs.readFileSync('vocabulary-manifest.js','utf8'),loader=fs.readFileSync('vocabulary-loader.js','utf8');
const data=JSON.parse(source.match(/^const LANGUAGES\s*=\s*({[\s\S]*})\s*;\s*$/)[1]);
const generated=spawnSync(process.execPath,['scripts/build-vocabulary-packs.mjs','--check'],{encoding:'utf8'});assert.equal(generated.status,0,generated.stderr);
let requested=[],active=0,maxActive=0,failCode='',badCode='',timeoutCode='';
const ctx=vm.createContext({AbortController,TextDecoder,crypto:webcrypto,setTimeout:(f,ms)=>setTimeout(f,ms===15000?30:ms),clearTimeout,fetch:async (url,{signal})=>{
 const code=url.split('/').pop().replace('.json','');requested.push(code);active++;maxActive=Math.max(active,maxActive);try{
  if(code===timeoutCode)await new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(new Error('aborted')),{once:true}));
  await new Promise(r=>setTimeout(r,1));if(code===failCode)return {ok:false};
  const bytes=fs.readFileSync(url);if(code===badCode)bytes[bytes.length-3]^=1;
  return {ok:true,body:{getReader(){let sent=false;return {async read(){if(sent)return {done:true};sent=true;return {done:false,value:bytes};},releaseLock(){}}}}};
 }finally{active--;}
}});
const api=vm.runInContext(manifest+'\n'+loader+'\n;({SunVocabulary,LANGUAGES})',ctx);
assert.deepEqual(Object.keys(api.LANGUAGES),Object.keys(data));
assert.equal(api.SunVocabulary.total,7494);
assert.equal(requested.length,0);
const p=api.SunVocabulary.load('uk');assert.equal(p,api.SunVocabulary.load('uk'));const pair=await api.SunVocabulary.loadPair('uk','pl');assert.equal(pair[0][0],data.uk.items[0]);assert.equal(requested.length,2);
await api.SunVocabulary.loadPair('uk','pl');assert.equal(requested.length,2);
assert.rejects(api.SunVocabulary.load('../../private'),/Unsupported/);assert.equal(requested.length,2);
failCode='ja';await assert.rejects(api.SunVocabulary.load('ja'),/response failed/);assert.equal(api.SunVocabulary.ready('ja'),false);failCode='';await api.SunVocabulary.load('ja');
badCode='en';await assert.rejects(api.SunVocabulary.load('en'),/integrity mismatch/);assert.equal(api.SunVocabulary.ready('en'),false);badCode='';await api.SunVocabulary.load('en');
timeoutCode='de';await assert.rejects(api.SunVocabulary.load('de'),/timed out|aborted/);timeoutCode='';await api.SunVocabulary.load('de');
await Promise.all(Object.keys(data).map(k=>api.SunVocabulary.load(k)));
assert.ok(maxActive<=4);
for(const [code,row] of Object.entries(data)){
 assert.equal(api.LANGUAGES[code].name,row.name);
 assert.equal(JSON.stringify(api.LANGUAGES[code].items),JSON.stringify(row.items),code+' items');
}
console.log('PASS: original content 299,760 items, 1,560 directed pairs, bounded requests, dedupe, retry, integrity and timeout; reuses already loaded packs');
