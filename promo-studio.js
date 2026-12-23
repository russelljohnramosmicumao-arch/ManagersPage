'use strict';
(()=>{
const root=document.getElementById('kbrPromoStudio');
if(!root||!window.KBRCloud)return;
const $=id=>root.querySelector('#'+id),esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;','\'':'&#39;'}[c]));
const peso=n=>'₱'+Number(n||0).toLocaleString('en-PH',{minimumFractionDigits:2,maximumFractionDigits:2});
let records=[],workDrafts=[],products=[],editing=null,lines=[],busy=false,loaded=false;
const css=document.createElement('style');css.textContent=`
#kbrPromoStudio{margin:0 0 25px;font:inherit;color:#513823}
#kbrPromoStudio *{box-sizing:border-box}
#kbrPromoStudio .ps-card{padding:18px;border:1px solid #e1d1c0;background:#fffdf9;border-radius:17px;margin:12px 0}
#kbrPromoStudio .ps-line{display:grid;grid-template-columns:2fr 70px auto;gap:8px;align-items:center;margin:8px 0}
#kbrPromoStudio input,#kbrPromoStudio select,#kbrPromoStudio textarea{width:100%;min-height:42px;padding:9px;border-radius:9px;border:1px solid #ccb8a7;background:white;font:inherit;color:inherit}
#kbrPromoStudio label{display:grid;gap:4px;font-size:14px;font-weight:650;margin:8px 0}
#kbrPromoStudio button{background:#386e4b;color:white;border:0;border-radius:10px;padding:10px 14px;font-weight:750;cursor:pointer;min-height:42px}
#kbrPromoStudio button.secondary{background:#eee3d7;color:#573b28}
#kbrPromoStudio button:disabled{opacity:.45;cursor:wait}
#kbrPromoStudio button[data-xmas-state]{background:#fff;color:#573b28;border:1px solid #ccb8a7}
#kbrPromoStudio button[data-xmas-state][aria-pressed="true"]{background:#185b36;color:#fff;border-color:#185b36;opacity:1;cursor:default}
#kbrPromoStudio button[data-xmas-state][aria-pressed="false"]:hover:not(:disabled){background:#fffaf4;border-color:#765237}
#kbrPromoStudio button[data-xmas-state]:focus-visible{outline:2px solid #185b36;outline-offset:3px}
#kbrPromoStudio .ps-row{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}
#kbrPromoStudio .ps-muted{color:#7f6c5c;font-size:13px}
#kbrPromoStudio .ps-chip{font-size:12px;padding:5px 9px;background:#e9dfd4;border-radius:12px;font-weight:800}
#kbrPromoStudio .ps-chip.live{background:#d8efdf;color:#195c32}
#kbrPromoStudio .ps-chip.draft{background:#f3e9d1;color:#795713}
#kbrPromoStudio .ps-chip.off{background:#e8e6e3;color:#555}
#kbrPromoStudio .ps-preview{border:2px dashed #ceb394;background:#fff7eb;padding:16px;border-radius:15px;margin-top:14px}
#kbrPromoStudio #psMessage{margin:10px 0;color:#80522b}
@media(max-width:600px){#kbrPromoStudio .ps-line{grid-template-columns:1fr 58px auto}}
`;document.head.append(css);
root.innerHTML=`<div class="ps-row"><div><h3 style="margin:0">🎉 Ordering App Promotions</h3><p class="ps-muted">Enable or disable live promos. Draft kitchen combos safely in the Promo Lab.</p></div><div><button type="button" id="psView" class="secondary">View All Promos</button> <a href="combo-maker.html" style="display:inline-block;background:#386e4b;color:white;border-radius:10px;padding:11px 14px;font-weight:800;text-decoration:none">+ Open Combo Maker</a> <button type="button" id="psRefresh" class="secondary">Refresh</button></div></div><p id="psMessage" role="status"></p><div id="psDrafts"></div><div id="psList"></div><div id="psEditor" hidden class="ps-card"></div>`;
const message=t=>{$('psMessage').textContent=t};
const options=()=>products.flatMap(p=>(p.sizes||[]).map((size,i)=>({productId:p.productId,name:p.name,category:p.category,size,type:'standard',food:!!p.food,price:Number(p.prices?.[i]||0),available:!['not-available','unavailable','out-of-stock'].includes(p.availability)&&!p.pricePending&&!(p.sizeUnavailable?.standard||[]).includes(size)}))).filter(x=>x.available&&x.price>0);
const key=o=>o.productId+'|'+o.size;
function preview(){
 const host=$('psPreview');if(!host)return;
 const selections=lines.map(l=>({...options().find(o=>key(o)===l.key),quantity:Number(l.quantity||1),flavor:l.flavor||''}));
 const total=selections.reduce((sum,x)=>sum+(Number(x.price)||0)*x.quantity,0);
 const price=Number($('psPrice').value)||0;
 host.innerHTML='<strong>Customer preview · '+esc($('psTitle').value||'New combo')+'</strong><p>'+esc($('psDescription').value||'')+'</p><p>'+selections.map(x=>esc(x.quantity+' × '+(x.name||'Select an item')+' · '+(x.size||'')+(x.flavor?' · '+x.flavor:''))).join('<br>')+'</p><div class="ps-row"><strong>Combo price '+peso(price)+'</strong><span>'+ (price>0&&total>=price?'Savings '+peso(total-price):'Regular total '+peso(total))+'</span></div><small>Preview only — this does not create an order or deduct inventory.</small>';
}
function drawLines(){
 const opts=options(),selOptions=opts.map(o=>'<option value="'+esc(key(o))+'">'+esc(o.name+' · '+o.size+' · '+peso(o.price))+'</option>').join('');
 $('psItems').innerHTML=lines.map((l,i)=>'<div class="ps-line"><select data-line="'+i+'" aria-label="Combo item">'+selOptions+'</select><input data-qty="'+i+'" type="number" min="1" max="20" value="'+Number(l.quantity||1)+'" aria-label="Quantity"><button class="secondary" type="button" data-delete="'+i+'">×</button></div><div style="margin:-3px 0 12px"><select data-flavor="'+i+'" aria-label="Food flavor"><option value="">Default / no flavor</option><option value="Plain">Plain</option><option value="Cheese">Cheese</option><option value="Sour Cream">Sour Cream</option></select></div>').join('');
 lines.forEach((l,i)=>{const s=root.querySelector('[data-line="'+i+'"]');if(s){s.value=l.key;if(!s.value&&opts.length){s.value=key(opts[0]);l.key=s.value;}}const f=root.querySelector('[data-flavor="'+i+'"]');if(f)f.value=l.flavor||'';});
 root.querySelectorAll('[data-line]').forEach(e=>e.onchange=()=>{lines[Number(e.dataset.line)].key=e.value;preview()});
 root.querySelectorAll('[data-qty]').forEach(e=>e.oninput=()=>{lines[Number(e.dataset.qty)].quantity=e.value;preview()});
 root.querySelectorAll('[data-flavor]').forEach(e=>e.onchange=()=>{lines[Number(e.dataset.flavor)].flavor=e.value;preview()});
 root.querySelectorAll('[data-delete]').forEach(e=>e.onclick=()=>{if(lines.length<=2){message('A combo requires at least two items.');return;}lines.splice(Number(e.dataset.delete),1);drawLines();preview()});
 preview();
}
function openEditor(record=null){
 if(!products.length){message('Menu prices are not available. Refresh before building combos.');return;}
 if(record?.stage==='live'&&record.enabled){message('Disable the live combo before editing its contents. Existing orders remain unchanged.');return;}
 editing=record;
 const cfg=record?.config||{};
 lines=(cfg.items||[]).map(x=>({key:x.productId+'|'+x.size,quantity:x.quantity||1,flavor:x.flavor||''}));
 if(lines.length<2){const first=options()[0];lines=first?[{key:key(first),quantity:1},{key:key(first),quantity:1}]:[];}
 const el=$('psEditor');el.hidden=false;
 el.innerHTML=`<div class="ps-row"><h3 style="margin:0">${record?'Edit Draft':'New Promo — Trial Page'}</h3><button type="button" class="secondary" id="psClose">Close</button></div>
 <p class="ps-muted">Choose the exact menu items and sizes. Your customers won't see this until you publish and enable it.</p>
 <label>Promo name<input id="psTitle" maxlength="100" placeholder="e.g. Nachos + Iced Latte Combo" value="${esc(record?.title||'')}"></label>
 <label>Description<textarea id="psDescription" maxlength="500" rows="2" placeholder="What is included?">${esc(record?.description||'')}</textarea></label>
 <h4>Included food and drinks</h4><div id="psItems"></div><button type="button" class="secondary" id="psAdd">+ Add item</button>
 <label>Final promo price (₱)<input type="number" min="1" max="999999" step=".01" id="psPrice" value="${cfg.price||''}"></label>
 <div id="psPreview" class="ps-preview"></div><div class="ps-row" style="margin-top:14px"><button type="button" id="psSave">Save Draft</button><button type="button" id="psPublish">Publish & Enable</button></div>`;
 $('psClose').onclick=()=>{el.hidden=true;editing=null;};
 $('psAdd').onclick=()=>{const o=options()[0];if(lines.length>=8){message('Maximum eight item rows.');return;}lines.push({key:key(o),quantity:1});drawLines();};
 ['psTitle','psDescription','psPrice'].forEach(id=>$(id).addEventListener('input',preview));
 $('psSave').onclick=()=>save('draft');$('psPublish').onclick=()=>save('live');
 drawLines();el.scrollIntoView({block:'start',behavior:'smooth'});
}
async function save(stage){
 if(busy)return;
 const opts=options(),title=$('psTitle').value.trim(),price=Number($('psPrice').value);
 const items=lines.map(l=>{const o=opts.find(p=>key(p)===l.key);return o?{productId:o.productId,name:o.name,category:o.category,size:o.size,type:o.type,food:o.food,quantity:Number(l.quantity),flavor:l.flavor||'',unitPrice:o.price}:null});
 if(title.length<3||!Number.isFinite(price)||price<=0||items.length<2||items.some(x=>!x||!Number.isInteger(x.quantity)||x.quantity<1||x.quantity>20)){message('Enter a name, a positive promo price, and at least two available menu items.');return;}
 if(items.reduce((n,x)=>n+x.quantity,0)>20){message('Maximum 20 total items per combo.');return;}
 if(stage==='live'&&!confirm('Publish this combo immediately to the live Ordering App?'))return;
 busy=true;message('Saving '+stage+' promo…');
 try{
  const id=editing?.id||'combo-'+(window.crypto?.randomUUID?.()||String(Date.now())).toLowerCase();
  await KBRCloud.rpc('kbr_promo_manage_save',{p_id:id,p_title:title,p_description:$('psDescription').value,p_kind:'fixed_combo',p_stage:stage,p_enabled:stage==='live',p_config:{items,price}});
  $('psEditor').hidden=true;editing=null;await load();message(stage==='live'?'Published and enabled. Customers can see it after their promo list refreshes.':'Draft saved privately. Live ordering is unchanged.');
 }catch(e){message('Could not save: '+e.message)}finally{busy=false}
}
function christmasCard(p){
 const open=p.stage==='live'&&p.enabled,visible=open||p.stage==='ready',current=open?'live':visible?'ready':'draft';
 const modeButton=(state,label)=>'<button type="button" data-xmas-state="'+state+'" aria-pressed="'+(current===state)+'" '+(current===state?'disabled':'')+'>'+label+'</button>';
 return '<div class="ps-card"><div class="ps-row"><div><strong>🎄 '+esc(p.title)+'</strong><div class="ps-muted">'+esc(p.description)+'</div></div><span class="ps-chip '+(open?'live':visible?'draft':'off')+'">'+(open?'ORDERING OPEN':visible?'PREVIEW ONLY':'HIDDEN')+'</span></div><p class="ps-muted">Preview shows the poster and savings without accepting orders. Open ordering enables the real cart and checkout, including test orders.</p><div class="ps-row"><div style="display:flex;gap:8px;flex-wrap:wrap">'+modeButton('ready','Show Promo Only')+modeButton('live','Open for Ordering')+modeButton('draft','Hide Promo')+'</div><a href="https://kape-barrio.pages.dev/?christmas-test=1" target="_blank" rel="noopener">Test checkout (simulation)</a></div></div>';
}
async function setChristmasState(stage){
 if(busy)return;
 const p=records.find(x=>x.id==='christmas-frappe-2026');if(!p||!['ready','live','draft'].includes(stage))return;
 if(stage==='live'&&!confirm('Open the Christmas promotion for REAL orders at the shop? To end the test, choose Show Promo Only.'))return;
 busy=true;message('Updating Christmas Frappe Special…');
 try{
  await KBRCloud.rpc('kbr_promo_manage_save',{p_id:p.id,p_title:p.title,p_description:p.description,p_kind:p.kind,p_stage:stage,p_enabled:stage==='live',p_config:p.config||{}});
  await load();message(stage==='live'?'Christmas promo ordering is open. Real orders can now be placed.':stage==='ready'?'Poster is visible; ordering is disabled.':'Christmas promo hidden and ordering disabled.');
 }catch(e){message('Could not update promo: '+e.message)}finally{busy=false;}
}
function card(p){
 if(p.id==='christmas-frappe-2026')return christmasCard(p);
 const live=p.enabled&&p.stage==='live';
 const status=live?'LIVE':p.stage==='draft'?'DRAFT':p.stage==='ready'?'READY':'DISABLED';
 const kind=p.kind==='builtin'?'Existing December promo':'Kitchen combo';
 return `<div class="ps-card"><div class="ps-row"><div><strong>${esc(p.title)}</strong><div class="ps-muted">${kind} · ${esc(p.description||'')}</div></div><span class="ps-chip ${live?'live':p.stage==='draft'?'draft':'off'}">${status}</span></div>
 <div class="ps-row" style="margin-top:12px"><span class="ps-muted">${p.kind==='fixed_combo'?peso(p.config?.price):'Uses existing ordering options'}</span><div>
 ${p.kind==='fixed_combo'?'<a href="combo-maker.html?edit='+encodeURIComponent(p.id)+'" style="display:inline-block;padding:10px 14px;border-radius:10px;background:#eee3d7;color:#573b28;text-decoration:none;font-weight:750">'+(live?'Edit as Private Copy':'Edit Combo')+'</a> ':''}
 <button type="button" data-toggle="${esc(p.id)}">${live?'Disable':'Enable'}</button></div></div></div>`;
}
async function toggle(p){
 if(busy)return;
 const live=!!(p.enabled&&p.stage==='live');
 if(!live&&!confirm('Enable '+p.title+' for live customer ordering?'))return;
 busy=true;message('Updating '+p.title+'…');
 try{await KBRCloud.rpc('kbr_promo_manage_save',{p_id:p.id,p_title:p.title,p_description:p.description||'',p_kind:p.kind,p_stage:live?'draft':'live',p_enabled:!live,p_config:p.config||{}});await load();message(live?'Promo disabled. Existing carts are not cancelled.':'Promo published to live ordering.');}
 catch(e){message('Could not update promo: '+e.message)}finally{busy=false}
}
function draw(){
 $('psDrafts').innerHTML=workDrafts.length?'<h3>📝 Unfinished Combos ('+workDrafts.length+')</h3><p class="ps-muted">Resume from your saved step. These drafts never appear in live ordering.</p>'+workDrafts.map(d=>'<div class="ps-card"><div class="ps-row"><div><b>'+esc(d.title)+'</b><div class="ps-muted">Saved '+esc(new Date(d.updated_at).toLocaleString('en-PH'))+(d.source_promo_id?' · Editing existing combo':'')+'</div></div><span class="ps-chip draft">IN PROGRESS</span></div><div class="ps-row" style="margin-top:10px"><a href="combo-maker.html?draft='+encodeURIComponent(d.id)+'" style="display:inline-block;padding:10px 14px;border-radius:10px;background:#386e4b;color:white;text-decoration:none;font-weight:750">Continue Editing</a><button type="button" class="secondary" data-delete-draft="'+esc(d.id)+'">Discard Draft</button></div></div>').join(''):'';
 root.querySelectorAll('[data-delete-draft]').forEach(btn=>btn.onclick=async()=>{const id=btn.dataset.deleteDraft;if(!confirm('Discard this unfinished combo? Your saved progress will be deleted.'))return;try{await KBRCloud.rpc('kbr_promo_work_draft_delete',{p_draft_id:id});await load();message('Unfinished draft discarded.')}catch(e){message('Could not delete draft: '+e.message)}});
 $('psList').innerHTML=records.length?records.map(card).join(''):'<p class="ps-muted">No saved promotions.</p>';
 root.querySelectorAll('[data-xmas-state]').forEach(b=>b.onclick=()=>setChristmasState(b.dataset.xmasState));
 root.querySelectorAll('[data-toggle]').forEach(b=>b.onclick=()=>toggle(records.find(p=>p.id===b.dataset.toggle)));
 root.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>openEditor(records.find(p=>p.id===b.dataset.edit)));
}
async function load(){
 message('Loading promotions…');
 try{const [a,b,d]=await Promise.all([KBRCloud.rpc('kbr_promo_manage_list',{}),KBRCloud.rpc('kbr_manager_menu_snapshot',{}),KBRCloud.rpc('kbr_promo_work_drafts_list',{})]);records=Array.isArray(a)?a:[];products=Array.isArray(b?.items)?b.items:[];workDrafts=Array.isArray(d)?d:[];loaded=true;draw();message('Live promos are shown in customer ordering. Drafts stay inside this page.');}
 catch(e){message('Promo Studio unavailable: '+e.message);}
}
$('psView').onclick=()=>{if(!loaded)load();$('psList').scrollIntoView({behavior:'smooth',block:'start'})};$('psRefresh').onclick=load;
document.querySelectorAll('[data-price-subtab]').forEach(b=>b.addEventListener('click',()=>{if(b.dataset.priceSubtab==='promos'&&!loaded)load()}));
document.querySelector('[data-manager-tab="prices"]')?.addEventListener('click',()=>{if(!document.getElementById('pricePromosTab')?.hidden&&!loaded)load()});
})();