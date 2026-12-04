/* Sakura Bag: native inventory and use handlers remain authoritative. */
(()=>{
'use strict';
if(window.CHERRIFT_DESKTOP_BAG)return;
const q=(s,r=document)=>r?.querySelector(s),qa=(s,r=document)=>Array.from(r?.querySelectorAll(s)||[]);
const copy=(hu,en)=>window.UI?.save?.settings?.language==='en'?en:hu;
const desktop=()=>!document.documentElement.classList.contains('android-lobby-device')&&(window.CHERRIFT_DESKTOP_MENU?.isDesktop?.()??(innerWidth>=821&&!(navigator.maxTouchPoints>0&&innerHeight<=600)));
const visible=n=>!!n&&!n.hidden&&!n.classList.contains('hidden')&&getComputedStyle(n).display!=='none';
let active=false,queued=false,started=false,term='',rarity='all',category='',detailObserver=null,lastGrid=null,scroll=0;
function text(n,v){if(n&&n.textContent!==String(v))n.textContent=String(v);}
function attr(n,k,v){if(n&&n.getAttribute(k)!==v)n.setAttribute(k,v);}
function add(tag,cls,parent){const n=document.createElement(tag);n.className=cls;n.dataset.sbOwned='';n.dataset.i18nIgnore='true';parent.append(n);return n;}
function closeDetail(){const m=q('#bagPopoverV0932');if(visible(m))q('[data-v0932-bag-close]',m)?.click();}
function restore(){closeDetail();qa('[data-sb-owned]').forEach(n=>n.remove());qa('[data-sb-filtered],[data-sb-selected]').forEach(n=>{n.removeAttribute('data-sb-filtered');n.removeAttribute('data-sb-selected');});document.body.classList.remove('sakura-bag');detailObserver?.observer.disconnect();detailObserver=null;active=false;term='';rarity='all';category='';lastGrid=null;scroll=0;}
function chrome(root){
 if(q('.sb-chrome',root))return;
 add('div','sb-landscape',root).setAttribute('aria-hidden','true');add('div','sb-room',root).setAttribute('aria-hidden','true');
 add('header','sb-chrome',root).innerHTML='<img class="sb-logo" src="assets/ui/cherrift_logo.png" alt="CHERRIFT"><h1>BAG</h1><button type="button" data-sb-back></button>';
 add('aside','sb-detail-empty',root).innerHTML='<h2></h2><p></p>';
}
function filters(inv){
 let h=q('.sb-controls',inv);
 if(!h){h=add('div','sb-controls',inv);h.innerHTML='<h2></h2><span class="sb-count"></span><input type="search" data-sb-search><select data-sb-rarity aria-label="Rarity"></select>';
 const s=q('select',h);for(const v of ['all','common','uncommon','rare','epic','epic+','legendary','legendary+']){const o=document.createElement('option');o.value=v;o.textContent=v==='all'?'All rarities':v[0].toUpperCase()+v.slice(1);s.append(o);}q('input',h).value=term;s.value=rarity;}
 const current=q('.bag-tabs-v084 .active',inv),key=current?.dataset.v084BagCategory||'all';if(category!==key){category=key;scroll=0;closeDetail();}
 text(q('h2',h),current?.textContent?.trim()||copy('Összes','All'));attr(q('input',h),'placeholder',copy('Tárgy keresése…','Search item…'));attr(q('input',h),'aria-label',copy('Tárgy keresése','Search item'));text(q('option[value=all]',h),copy('Minden ritkaság','All rarities'));return h;
}
function sync(){
 const root=q('#chests'),inv=q('.bag-inventory-v084',root);
 if(!desktop()||!visible(root)||!inv||root.dataset.themeEconomyRoute!=='bag'||document.body.classList.contains('is-playing')){if(active)restore();return;}
 active=true;document.body.classList.add('sakura-bag');chrome(root);
 text(q('[data-sb-back]',root),copy('‹ Vissza','‹ Back'));text(q('.sb-detail-empty h2',root),copy('Tárgyinformációk','Item details'));text(q('.sb-detail-empty p',root),copy('Válassz egy tárgyat a részletekhez.','Select an item to see its details.'));
 const h=filters(inv),grid=q('.bag-grid-v084',inv);if(!grid)return;
 const cards=qa('[data-v084-bag-item]',grid),needle=term.trim().toLocaleLowerCase();let shown=0;
 for(const c of cards){const name=(c.dataset.crItemName||c.textContent).toLocaleLowerCase(),r=(c.dataset.crItemRarity||'').toLowerCase(),match=(!needle||name.includes(needle))&&(rarity==='all'||r===rarity);attr(c,'data-sb-filtered',String(!match));if(match)shown++;}
 text(q('.sb-count',h),shown+' / '+cards.length);
 const m=q('#bagPopoverV0932'),selected=visible(m)?m.dataset.bagItemId:'';
 if(selected&&!cards.some(c=>c.dataset.v084BagItem===selected&&c.dataset.sbFiltered!=='true'))closeDetail();
 const selection=visible(m)?m.dataset.bagItemId||'':'';
 for(const c of cards)attr(c,'data-sb-selected',String(c.dataset.v084BagItem===selection));
 const count=Math.max(0,20-shown),empty=qa('.sb-empty-slot',grid);if(empty.length!==count){empty.forEach(n=>n.remove());for(let i=0;i<count;i++)add('span','sb-empty-slot',grid).setAttribute('aria-hidden','true');}
 if(lastGrid!==grid){grid.scrollTop=scroll;lastGrid=grid;grid.addEventListener('scroll',()=>{scroll=grid.scrollTop;},{passive:true});}
 if(m&&detailObserver&&m!==detailObserver.node){detailObserver.observer.disconnect();detailObserver=null;}
 if(m&&!detailObserver){const observer=new MutationObserver(schedule);observer.observe(m,{attributes:true,attributeFilter:['class','data-bag-item-id'],childList:true,subtree:true});detailObserver={node:m,observer};}
}
function schedule(){if(queued)return;queued=true;queueMicrotask(()=>{queued=false;if(window.document?.body)sync();});}
function back(){closeDetail();window.UI?.open?.('menu');sync();}
document.addEventListener('input',e=>{if(active&&e.target.matches('[data-sb-search]')){term=e.target.value;sync();}},true);
document.addEventListener('change',e=>{if(active&&e.target.matches('[data-sb-rarity]')){rarity=e.target.value;sync();}},true);
document.addEventListener('click',e=>{if(!active)return;const b=e.target.closest?.('[data-sb-back],[data-v084-bag-category]');if(!b)return;if(b.hasAttribute('data-sb-back'))back();else{closeDetail();scroll=0;schedule();}},true);
document.addEventListener('keydown',e=>{if(active&&e.key==='Escape'&&!/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)&&visible(q('#bagPopoverV0932'))){e.preventDefault();e.stopImmediatePropagation();closeDetail();schedule();}},true);
function start(){if(started||!desktop()||!q('#app'))return;started=true;new MutationObserver(records=>{if(records.some(r=>!r.target.closest?.('[data-sb-owned]')))schedule();}).observe(q('#app'),{childList:true,subtree:true,attributes:true,attributeFilter:['class','data-theme-economy-route']});new MutationObserver(schedule).observe(document.body,{childList:true});sync();}
window.addEventListener('cherrift:runtime-clean-ready',start,{once:true});window.addEventListener('resize',()=>{start();schedule();},{passive:true});window.addEventListener('cherrift:layoutchange',()=>{start();schedule();});for(const e of ['cherrift:savechange','cherrift:languagechange','cherrift:economychange'])window.addEventListener(e,schedule);
window.CHERRIFT_DESKTOP_BAG=Object.freeze({sync,isDesktop:desktop});
})();
