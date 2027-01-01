import fs from 'node:fs';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import path from 'node:path';
const raw=fs.readFileSync('languages.js','utf8');
const match=raw.match(/^const LANGUAGES\s*=\s*({[\s\S]*})\s*;\s*$/);
assert.ok(match,'canonical data must be pure JSON');
const data=JSON.parse(match[1]),codes=Object.keys(data),total=data.en.items.length;
assert.equal(codes.length,40);assert.equal(total%6,0);
const version=crypto.createHash('sha256').update(raw).digest('hex').slice(0,16);
const dir=path.join('vocabulary',version);
const manifest={version,total,languages:{}};
const output=new Map();
for(const code of codes){
  const row=data[code];assert.match(code,/^[a-z]{2,3}(?:-[A-Za-z]+)?$/);
  assert.equal(typeof row.name,'string');assert.equal(row.items.length,total);assert.ok(row.items.every(x=>typeof x==='string'));
  const payload=JSON.stringify({code,version,items:row.items})+'\n';
  const sha256=crypto.createHash('sha256').update(payload).digest('hex');
  manifest.languages[code]={name:row.name,sha256,bytes:Buffer.byteLength(payload)};
  output.set(path.join(dir,code+'.json'),payload);
}
output.set('vocabulary-manifest.js','/* Generated from languages.js; run node scripts/build-vocabulary-packs.mjs. */\nconst VOCABULARY_MANIFEST = '+JSON.stringify(manifest)+';\n');
for(const [file,value] of output){if(process.argv.includes('--check'))assert.equal(fs.readFileSync(file,'utf8'),value,file+' must exactly match canonical source');else{fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,value);}}
console.log('PASS: '+codes.length+' packs × '+total+' entries ('+codes.length*(codes.length-1)+' directions), version '+version);
