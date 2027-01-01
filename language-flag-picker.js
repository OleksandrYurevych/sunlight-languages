(()=>{'use strict';
const flags={"en":"gb","uk":"ua","pl":"pl","de":"de","ru":"ru","ar":"sa","fr":"fr","es":"es","it":"it","pt":"pt","ro":"ro","hy":"am","ka":"ge","tr":"tr","el":"gr","nl":"nl","cs":"cz","sk":"sk","hu":"hu","sv":"se","bg":"bg","az":"az","zh-Hans":"cn","ja":"jp","ko":"kr","he":"il","hi":"in","id":"id","vi":"vn","sw":"tz","fa":"ir","ur":"pk","bn":"bd","th":"th","ms":"my","fil":"ph","nb":"no","da":"dk","fi":"fi","sr":"rs"};
const ids=['interface-lang','source','target','reward-lang','discount-lang','tutor-lang'];
const style=document.createElement('style');style.textContent=`
.sl-flag-native{display:none!important}
.sl-flag-picker{position:relative;display:block;width:100%;min-width:0;margin:0;direction:inherit;box-sizing:border-box}
.sl-flag-picker>.sl-flag-toggle,.sl-flag-picker .sl-flag-option{display:flex!important;align-items:center;gap:10px;width:100%;min-width:0;box-sizing:border-box;min-height:46px;margin:0!important;padding:10px 13px!important;border:1px solid #d5ad5570;border-radius:12px;background:#162b40;color:#f8efd9;font:600 15px/1.35 system-ui,sans-serif;text-align:start;white-space:normal;cursor:pointer}
.sl-flag-picker .sl-flag-toggle:focus-visible,.sl-flag-picker .sl-flag-option:focus-visible{outline:2px solid #f9d77f;outline-offset:-2px}
.sl-flag-picker .sl-flag-image{display:block!important;width:24px!important;height:16px!important;min-width:24px;object-fit:cover;flex:0 0 24px;border-radius:2px;box-shadow:0 0 0 1px #ffffff30;margin:0!important}
.sl-flag-picker .sl-flag-name{flex:1;min-width:0;overflow-wrap:anywhere}
.sl-flag-picker .sl-flag-chevron{flex:none;color:#eac773;font-size:12px}
.sl-flag-picker .sl-flag-list{position:absolute;inset-inline:0;top:calc(100% + 4px);z-index:100;max-height:min(45vh,360px);max-height:min(45dvh,360px);overflow-y:auto;overscroll-behavior:contain;border:1px solid #c9a35e;border-radius:12px;background:#162b40;padding:4px;box-shadow:0 10px 28px #0009}
.sl-flag-picker .sl-flag-list[hidden]{display:none!important}
.sl-flag-picker .sl-flag-option{border:0;border-radius:6px;font-weight:500;min-height:40px;padding:7px 10px!important}
.sl-flag-picker .sl-flag-option:hover,.sl-flag-picker .sl-flag-option[aria-selected="true"]{background:#355376;color:#fff}
.sl-flag-picker .sl-flag-option[aria-selected="true"] .sl-flag-name{color:#ffdf88}
`;document.head.append(style);
let active=null,seq=0;const mounted=new WeakSet();
function node(tag,cls,txt){const n=document.createElement(tag);if(cls)n.className=cls;if(txt!=null)n.textContent=txt;return n}
function flag(code){if(code==='ru')return node('span','sl-flag-image','RU');const c=flags[code],img=node('img','sl-flag-image');img.alt='';img.setAttribute('aria-hidden','true');img.width=24;img.height=16;img.referrerPolicy='no-referrer';img.src='https://flagcdn.com/w40/'+c+'.png';img.addEventListener('error',()=>{const f=node('span','sl-flag-image',String.fromCodePoint(...[...c.toUpperCase()].map(x=>127397+x.charCodeAt(0))));f.setAttribute('aria-hidden','true');img.replaceWith(f)},{once:true});return img}
function attach(select){if(mounted.has(select)||select.multiple||!select.options.length||![...select.options].every(o=>flags[o.value]))return;mounted.add(select);
const wrap=node('div','sl-flag-picker'),toggle=node('button','sl-flag-toggle'),list=node('div','sl-flag-list');toggle.type='button';list.id='sl-flag-list-'+(++seq);list.setAttribute('role','listbox');list.hidden=true;toggle.setAttribute('aria-haspopup','listbox');toggle.setAttribute('aria-controls',list.id);toggle.setAttribute('aria-expanded','false');const label=select.labels?.[0]?.textContent?.trim();const labelText=select.labels?.[0]?Array.from(select.labels[0].childNodes).filter(n=>n.nodeType===3).map(n=>n.textContent).join(' ').trim():'';list.setAttribute('aria-label',labelText||select.getAttribute('aria-label')||'Language');
wrap.append(toggle,list);select.insertAdjacentElement('afterend',wrap);select.classList.add('sl-flag-native');
let buttons=[];
function sync(){const o=select.selectedOptions[0];if(!o)return;toggle.replaceChildren(flag(o.value),node('span','sl-flag-name',o.textContent),node('span','sl-flag-chevron','▾'));toggle.setAttribute('aria-label',(labelText||'Language')+': '+o.textContent);toggle.disabled=select.disabled;for(const b of buttons)b.setAttribute('aria-selected',String(b.dataset.value===select.value))}
function close(focus=false){list.hidden=true;toggle.setAttribute('aria-expanded','false');if(active?.wrap===wrap)active=null;if(focus&&toggle.isConnected)toggle.focus()}
function open(){if(active)active.close();list.replaceChildren();buttons=[...select.options].filter(o=>!o.hidden).map(o=>{const b=node('button','sl-flag-option');b.type='button';b.dataset.value=o.value;b.setAttribute('role','option');b.setAttribute('aria-selected',String(o.selected));b.tabIndex=-1;b.disabled=o.disabled;b.append(flag(o.value),node('span','sl-flag-name',o.textContent));b.onclick=()=>{const changed=select.value!==o.value;select.value=o.value;sync();close(true);if(changed)select.dispatchEvent(new Event('change',{bubbles:true}))};list.append(b);return b});list.hidden=false;toggle.setAttribute('aria-expanded','true');active={wrap,close};const selected=buttons.find(b=>b.dataset.value===select.value&&!b.disabled)||buttons.find(b=>!b.disabled);selected?.focus({preventScroll:true});selected?.scrollIntoView({block:'nearest'})}
toggle.onclick=()=>list.hidden?open():close(true);toggle.addEventListener('keydown',e=>{if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();if(list.hidden)open()}});
list.addEventListener('keydown',e=>{const available=buttons.filter(b=>!b.disabled);const i=available.indexOf(document.activeElement);let next;if(e.key==='ArrowDown')next=available[(i+1)%available.length];else if(e.key==='ArrowUp')next=available[(i-1+available.length)%available.length];else if(e.key==='Home')next=available[0];else if(e.key==='End')next=available.at(-1);else if(e.key==='Escape'){e.preventDefault();close(true);return}else if(e.key==='Tab'){close(true);return}else return;e.preventDefault();next?.focus();next?.scrollIntoView({block:'nearest'})});
select.addEventListener('change',sync);sync()}
function scan(){if(active&&!active.wrap.isConnected)active=null;for(const id of ids){const s=document.getElementById(id);if(s instanceof HTMLSelectElement)attach(s)}}
document.addEventListener('pointerdown',e=>{if(active&&!active.wrap.contains(e.target))active.close()},true);
let queued=false;function schedule(){if(queued)return;queued=true;queueMicrotask(()=>{queued=false;scan()})}
function start(){scan();const app=document.getElementById('app');if(app)new MutationObserver(schedule).observe(app,{childList:true,subtree:true})}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();