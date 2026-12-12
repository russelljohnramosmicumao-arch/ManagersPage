'use strict';
(()=>{
const $=id=>document.getElementById(id);
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=n=>'₱'+Number(n||0).toLocaleString('en-PH',{minimumFractionDigits:2,maximumFractionDigits:2});
const say=(s,bad=false)=>{$('status').textContent=s;$('status').style.color=bad?'#a12e23':'#327247'};
let choices=[],cart=[],groups=[],editing=null,theme='fruit',busy=false,artworkFile=null,artworkUrl='',artworkPreviewUrl='',workDraftId=null,sourcePromoId=null,currentStep=1;
const total=()=>cart.reduce((sum,x)=>sum+x.regular*x.qty,0)+groups.reduce((n,g)=>{const prices=g.keys.map(k=>choices.find(x=>itemKey(x)===k)?.regular).filter(Number.isFinite);return n+(prices.length?Math.min(...prices)*g.choose:0)},0);
const promo=()=>cart.reduce((sum,x)=>sum+x.promoPrice*x.qty,0)+groups.reduce((n,g)=>n+g.choose*g.promoUnitPrice,0);
function picture(p){const u=String(p.image||'');return /^https:\/\//.test(u)?u:u.startsWith('images/')?'https://kape-barrio.pages.dev/'+u:''}
function page(n){currentStep=n;for(let i=1;i<=3;i++){$('step'+i).classList.toggle('hidden',i!==n);$('s'+i).classList.toggle('active',i===n)}window.scrollTo(0,0)}
function itemKey(x){return x.productId+'|'+x.size}
function drawCatalog(){
 const q=$('search').value.toLowerCase(),category=$('category').value;
 const selected=choices.filter(x=>(!category||x.category===category)&&(!q||(x.name+' '+x.size+' '+x.category).toLowerCase().includes(q)));
 $('menu').innerHTML=selected.map(x=>'<button type="button" class="menu-item" data-key="'+esc(itemKey(x))+'">'+(x.picture?'<img src="'+esc(x.picture)+'" loading="lazy" alt="">':'<div class="emoji">'+(x.food?'🍟':'🥤')+'</div>')+'<b>'+esc(x.name)+'</b><small>'+esc(x.size)+' · '+esc(x.category)+'</small><strong>'+money(x.regular)+' · Add +</strong></button>').join('')||'<p>No matching items</p>';
 $('menu').querySelectorAll('[data-key]').forEach(b=>b.onclick=()=>add(b.dataset.key));
}
function add(key){
 const x=choices.find(i=>itemKey(i)===key);if(!x)return;
 const line=cart.find(i=>itemKey(i)===key);
 if(line){if(line.qty>=20)return say('Quantity limit reached',true);line.qty++;}
 else{if(cart.length>=8)return say('Up to 8 different products per combo',true);cart.push({...x,qty:1,promoPrice:x.regular})}
 drawCart();say(x.name+' added to trial combo');
}
function groupOptions(g){return choices.filter(x=>x.category===g.category&&x.size===g.size)}
function drawGroups(){
 const host=$('choiceGroups');
 host.innerHTML=groups.map((g,i)=>{
 const cats=[...new Set(choices.map(x=>x.category))].sort(),sizes=[...new Set(choices.filter(x=>x.category===g.category).map(x=>x.size))],opts=groupOptions(g);
 return '<div class="group-card"><div class="row between"><b>Choose-Any Group '+(i+1)+'</b><button type="button" class="danger" data-remove="'+i+'">Remove</button></div>'
 +'<label class="control">Category<select data-cat="'+i+'">'+cats.map(c=>'<option value="'+esc(c)+'" '+(c===g.category?'selected':'')+'>'+esc(c)+'</option>').join('')+'</select></label>'
 +'<label class="control">Size<select data-size="'+i+'">'+sizes.map(z=>'<option value="'+esc(z)+'" '+(z===g.size?'selected':'')+'>'+esc(z)+'</option>').join('')+'</select></label>'
 +'<label class="control">Number of customer choices<input type="number" min="1" max="20" data-choose="'+i+'" value="'+g.choose+'"></label>'
 +'<b class="small">Eligible flavors / products</b>'+opts.map(x=>'<label class="choice-option"><input type="checkbox" data-option="'+i+'" value="'+esc(itemKey(x))+'" '+(g.keys.includes(itemKey(x))?'checked':'')+'>'+esc(x.name)+' · '+money(x.regular)+'</label>').join('')
 +'<small class="muted">'+g.keys.length+' options · customer selects exactly '+g.choose+'</small></div>';
 }).join('');
 host.querySelectorAll('[data-remove]').forEach(b=>b.onclick=()=>{groups.splice(+b.dataset.remove,1);drawGroups();drawCart()});
 host.querySelectorAll('[data-cat]').forEach(e=>e.onchange=()=>{const g=groups[+e.dataset.cat];g.category=e.value;g.size=choices.find(x=>x.category===g.category)?.size||'';g.keys=groupOptions(g).map(itemKey);g.promoUnitPrice=Math.min(...groupOptions(g).map(x=>x.regular));drawGroups();drawCart()});
 host.querySelectorAll('[data-size]').forEach(e=>e.onchange=()=>{const g=groups[+e.dataset.size];g.size=e.value;g.keys=groupOptions(g).map(itemKey);g.promoUnitPrice=Math.min(...groupOptions(g).map(x=>x.regular));drawGroups();drawCart()});
 host.querySelectorAll('[data-choose]').forEach(e=>e.onchange=()=>{groups[+e.dataset.choose].choose=Math.min(20,Math.max(1,Number(e.value)||2));drawGroups();drawCart()});
 host.querySelectorAll('[data-option]').forEach(e=>e.onchange=()=>{const g=groups[+e.dataset.option];const selected=[...host.querySelectorAll('[data-option="'+e.dataset.option+'"]:checked')].map(x=>x.value);g.keys=selected;drawGroups();drawCart()});
}
function addGroup(){
 if(groups.length>=3)return say('Maximum three choice groups.',true);
 const first=choices.find(x=>/soda/i.test(x.category))||choices[0];
 if(!first)return say('No available items.',true);
 const opts=choices.filter(x=>x.category===first.category&&x.size===first.size);
 groups.push({category:first.category,size:first.size,choose:2,keys:opts.map(itemKey),promoUnitPrice:Math.min(...opts.map(x=>x.regular))});
 drawGroups();drawCart();say('Choose your category, size, and eligible flavors.');
}
function drawCart(){
 $('basketCount').textContent=cart.reduce((n,x)=>n+x.qty,0);
 $('basket').innerHTML=cart.map((x,i)=>'<div class="cart-item"><div><b>'+esc(x.name)+'</b><small>'+esc(x.size)+' · '+money(x.regular)+'</small></div><div class="row"><button class="outline" data-minus="'+i+'">−</button><b>'+x.qty+'</b><button class="outline" data-plus="'+i+'">+</button></div></div>').join('')||'<p class="muted">Select drinks or food to start.</p>';
 $('regular').textContent='From '+money(total());$('toPrices').disabled=cart.length+groups.length===0;
 $('basket').querySelectorAll('[data-minus]').forEach(b=>b.onclick=()=>{const x=cart[+b.dataset.minus];if(--x.qty<=0)cart.splice(+b.dataset.minus,1);drawCart()});
 $('basket').querySelectorAll('[data-plus]').forEach(b=>b.onclick=()=>{const x=cart[+b.dataset.plus];if(x.qty<20)x.qty++;drawCart()});
}
function drawPrices(){
 $('priceLines').innerHTML=cart.map((x,i)=>'<div class="edit-row"><div><b>'+esc(x.name)+'</b><small>'+esc(x.size)+' · Quantity '+x.qty+'</small></div><div><small>Regular price</small><b>'+money(x.regular)+'</b></div><label class="control"><small>Promo price each</small><input data-price="'+i+'" type="number" min="0" max="999999" step=".01" value="'+x.promoPrice+'"></label><div><small>Saved</small><strong id="saved'+i+'"></strong></div></div>').join('');
 $('priceLines').querySelectorAll('[data-price]').forEach(e=>e.oninput=()=>{cart[+e.dataset.price].promoPrice=e.value===''?NaN:Number(e.value);drawTotals()});
 $('groupPriceLines').innerHTML=groups.map((g,i)=>'<div class="edit-row"><div><b>Choose Any '+g.choose+' · '+esc(g.category)+'</b><small>'+esc(g.size)+' · '+g.keys.length+' options</small></div><div><small>Lowest regular price</small><b>'+money(Math.min(...g.keys.map(k=>choices.find(x=>itemKey(x)===k)?.regular||0)))+'</b></div><label class="control"><small>Promo price per chosen item</small><input type="number" min="0" step=".01" data-gprice="'+i+'" value="'+g.promoUnitPrice+'"></label></div>').join('');
 $('groupPriceLines').querySelectorAll('[data-gprice]').forEach(e=>e.oninput=()=>{groups[+e.dataset.gprice].promoUnitPrice=e.value===''?NaN:Number(e.value);drawTotals()});
 drawTotals();
}
function drawTotals(){
 $('priceRegular').textContent=money(total());$('priceTotal').textContent=Number.isFinite(promo())?money(promo()):'—';
 $('priceSavings').textContent=Number.isFinite(promo())?money(total()-promo()):'—';
 cart.forEach((x,i)=>{const el=$('saved'+i);if(el)el.textContent=Number.isFinite(x.promoPrice)?money((x.regular-x.promoPrice)*x.qty):'—'});
}
function valid(){
 return cart.length+groups.length>0&&cart.length<=8&&groups.length<=3&&cart.reduce((n,x)=>n+x.qty,0)+groups.reduce((n,g)=>n+g.choose,0)<=20&&cart.every(x=>Number.isFinite(x.promoPrice)&&x.promoPrice>=0&&x.promoPrice<=x.regular)&&groups.every(g=>g.keys.length>=1&&g.choose>=1&&g.choose<=20&&Number.isFinite(g.promoUnitPrice)&&g.promoUnitPrice>=0&&g.promoUnitPrice<=Math.min(...g.keys.map(k=>choices.find(x=>itemKey(x)===k)?.regular||0)))&&Number.isFinite(promo())&&promo()>0&&promo()<=999999;
}
function preview(){
 const title=$('promoTitle').value||'Your Combo Promo',desc=$('promoDescription').value||'Delicious drinks and food together';
 const visible=cart.concat(groups.flatMap(g=>g.keys.map(k=>choices.find(x=>itemKey(x)===k)).filter(Boolean))).slice(0,4);
 const images=artworkPreviewUrl||artworkUrl?'<img class="custom-art" src="'+esc(artworkPreviewUrl||artworkUrl)+'" alt="Custom artwork">':visible.map(x=>x.picture?'<img src="'+esc(x.picture)+'" alt="">':'<span class="fallback">'+(x.food?'🍟':'🥤')+'</span>').join('');
 $('customerPreview').innerHTML='<div class="tile '+(theme==='fruit'?'':theme)+'"><div class="hero">'+(images||'<span class="fallback">🥤🍟</span>')+'<span class="offer">SAVE FROM '+money(total()-promo())+'</span></div><div class="tile-body"><h3>'+esc(title)+'</h3><p>'+esc(desc)+'</p><p>'+cart.map(x=>esc(x.qty+'× '+x.name)).concat(groups.map(g=>esc('Choose any '+g.choose+' '+g.category))).join(' · ')+'</p><h2>Only '+money(promo())+'</h2><div class="cta">Tap to choose combo →</div></div></div>';
 $('previewRegular').textContent=money(total());$('previewTotal').textContent=money(promo());$('previewSavings').textContent=money(total()-promo());
}
function snapshot(){
 return {version:1,step:currentStep,title:$('workingTitle').value.trim(),promoTitle:$('promoTitle').value.trim(),
 description:$('promoDescription').value,items:cart.map(x=>({productId:x.productId,category:x.category,size:x.size,qty:x.qty,promoPrice:Number.isFinite(x.promoPrice)?x.promoPrice:null})),
 choiceGroups:groups.map(g=>({category:g.category,size:g.size,choose:g.choose,keys:g.keys.slice(),promoUnitPrice:Number.isFinite(g.promoUnitPrice)?g.promoUnitPrice:null})),
 theme,imageUrl:artworkUrl};
}
async function uploadArtwork(){
 if(!artworkFile)return;
 const file=artworkFile,ext=file.type==='image/png'?'png':file.type==='image/webp'?'webp':'jpg';
 const filename=crypto.randomUUID()+'.'+ext,config=KBRCloud.config,token=KBRCloud.session()?.access_token;
 if(!token)throw Error('Sign in again to upload artwork');
 const res=await fetch(config.url+'/storage/v1/object/kbr-promo-tiles/'+filename,{
 method:'POST',headers:{apikey:config.key,Authorization:'Bearer '+token,'Content-Type':file.type},body:file});
 if(!res.ok)throw Error('Artwork upload failed: '+(await res.text()).slice(0,150));
 artworkUrl=config.url+'/storage/v1/object/public/kbr-promo-tiles/'+filename;
 artworkFile=null;
 $('artworkStatus').textContent='Promo artwork uploaded and saved.';
}
async function saveProgress(){
 if(busy)return;
 busy=true;$('saveProgress').disabled=true;say('Saving your unfinished combo…');
 try{
  await uploadArtwork();
  const response=await KBRCloud.rpc('kbr_promo_work_draft_save',{
   p_draft_id:workDraftId,p_title:$('workingTitle').value.trim()||$('promoTitle').value.trim()||'Untitled combo',
   p_state:snapshot(),p_source_promo_id:sourcePromoId});
  workDraftId=response.id;
  const url=new URL(location.href);url.searchParams.set('draft',workDraftId);url.searchParams.delete('edit');
  history.replaceState(null,'',url);
  $('draftNotice').textContent='Saved · '+new Date().toLocaleString('en-PH');
  say('Draft saved securely. You can close this page and return from Price Management → Promos.');
 }catch(e){say('Could not save draft: '+e.message,true)}
 finally{busy=false;$('saveProgress').disabled=false}
}
function restore(state){
 const raw=state||{};
 cart=(raw.items||[]).map(i=>{
  const c=choices.find(x=>x.productId===i.productId&&x.size===i.size&&x.category===i.category);
  return c?{...c,qty:Number(i.qty||1),promoPrice:i.promoPrice===null?NaN:Number(i.promoPrice??c.regular)}:null;
 }).filter(Boolean);
 groups=(raw.choiceGroups||[]).map(g=>({category:g.category,size:g.size,choose:Number(g.choose||2),keys:(g.keys||[]).slice(),promoUnitPrice:g.promoUnitPrice===null?NaN:Number(g.promoUnitPrice||0)}));
 $('workingTitle').value=raw.title||'';
 $('promoTitle').value=raw.promoTitle||'';
 $('promoDescription').value=raw.description||'';
 artworkUrl=raw.imageUrl||'';theme=['fruit','dark','gold'].includes(raw.theme)?raw.theme:'fruit';
 document.querySelectorAll('[data-style]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.style===theme)));
 drawCatalog();drawGroups();drawCart();
 const savedStep=Math.max(1,Math.min(3,Number(raw.step)||1));
 if(savedStep>1)drawPrices();
 if(savedStep===3)preview();
 page(savedStep);
}
async function saveDraft(){
 if(busy)return;if(!valid())return say('Check item prices before saving',true);
 const title=$('promoTitle').value.trim();if(title.length<3)return say('Add a promo name of at least 3 characters',true);
 busy=true;$('saveDraft').disabled=true;
 try{
  const items=cart.map(x=>({productId:x.productId,name:x.name,category:x.category,size:x.size,type:'standard',food:x.food,quantity:x.qty,flavor:'',unitPrice:x.regular,promoUnitPrice:Math.round(x.promoPrice*100)/100}));
  const choiceGroups=groups.map(g=>({category:g.category,size:g.size,choose:g.choose,promoUnitPrice:Math.round(g.promoUnitPrice*100)/100,options:g.keys.map(k=>{const x=choices.find(x=>itemKey(x)===k);return {productId:x.productId,name:x.name,category:x.category,size:x.size,food:x.food,unitPrice:x.regular}})}));
  await uploadArtwork();
  const id=editing?.id||'combo-'+crypto.randomUUID();
  await KBRCloud.rpc('kbr_promo_manage_save',{p_id:id,p_title:title,p_description:$('promoDescription').value.trim(),p_kind:'fixed_combo',p_stage:'draft',p_enabled:false,p_config:{items,choiceGroups,price:Math.round(promo()*100)/100,tileStyle:theme,imageUrl:artworkUrl}});
  artworkFile=null;editing={id};sourcePromoId=id;
  if(workDraftId)await KBRCloud.rpc('kbr_promo_work_draft_delete',{p_draft_id:workDraftId});
  workDraftId=null;
  $('draftNotice').textContent='Finished combo saved to Promo List · disabled';
  say('Finished promo saved to Manager → Promos as disabled. You can enable it when ready.');
  $('saveDraft').textContent='Update Finished Combo';
 }catch(e){say('Cannot save: '+e.message,true)}finally{busy=false;$('saveDraft').disabled=false}
}
async function start(){
 try{
  if(!KBRCloud.requireLogin())return;
  const data=await KBRCloud.rpc('kbr_manager_menu_snapshot',{});
  if(!Array.isArray(data?.items))throw Error('No shared menu returned');
  choices=data.items.flatMap(p=>(p.sizes||[]).map((size,i)=>({productId:p.productId,name:p.name,category:p.category,size,food:!!p.food,regular:Number(p.prices?.[i]),picture:picture(p),unavailable:p.pricePending||['unavailable','not-available','out-of-stock'].includes(p.availability)||(p.sizeUnavailable?.standard||[]).includes(size)}))).filter(x=>x.productId&&x.regular>0&&!x.unavailable);
  $('category').innerHTML='<option value="">All categories</option>'+[...new Set(choices.map(x=>x.category))].sort().map(x=>'<option>'+esc(x)+'</option>').join('');
  const params=new URLSearchParams(location.search),draftId=params.get('draft'),id=params.get('edit');
  if(draftId){
   const drafts=await KBRCloud.rpc('kbr_promo_work_drafts_list',{});
   const d=(Array.isArray(drafts)?drafts:[]).find(x=>x.id===draftId);
   if(!d)throw Error('Saved draft not found or unavailable');
   workDraftId=d.id;sourcePromoId=d.source_promo_id||null;
   if(sourcePromoId){
    const list=await KBRCloud.rpc('kbr_promo_manage_list',{});
    const source=(Array.isArray(list)?list:[]).find(p=>p.id===sourcePromoId);
    if(source&&!source.enabled&&source.stage!=='live')editing=source;
   }
   restore(d.state);$('draftNotice').textContent='Loaded saved draft · '+new Date(d.updated_at).toLocaleString('en-PH');
   say('Your saved work has been restored. Continue from where you left off.');
  }else if(id){
   const records=await KBRCloud.rpc('kbr_promo_manage_list',{});
   const p=(Array.isArray(records)?records:[]).find(x=>x.id===id&&x.kind==='fixed_combo');
   if(!p)throw Error('Combo not found');
   sourcePromoId=id;
   if(!p.enabled&&p.stage!=='live')editing=p;
   const state={
    title:p.title,promoTitle:p.title,description:p.description||'',step:1,imageUrl:p.config?.imageUrl||'',
    theme:p.config?.tileStyle||'fruit',
    items:(p.config?.items||[]).map(x=>({productId:x.productId,category:x.category,size:x.size,qty:x.quantity,promoPrice:x.promoUnitPrice??x.unitPrice})),
    choiceGroups:(p.config?.choiceGroups||[]).map(g=>({category:g.category,size:g.size,choose:g.choose,keys:(g.options||[]).map(itemKey),promoUnitPrice:g.promoUnitPrice}))
   };
   restore(state);
   if(p.enabled&&p.stage==='live')say('Editing a private COPY of this live combo. The published version stays unchanged until you disable it and enable the replacement.');
   else say('Existing promo loaded. Edit it and save whenever you are ready.');
  }else{drawCatalog();drawGroups();drawCart();say('Ready to create a combo. You can save unfinished work at any time.');}
 }catch(e){say(e.message,true)}
}
$('search').oninput=drawCatalog;$('category').onchange=drawCatalog;$('addChoices').onclick=addGroup;
$('toPrices').onclick=()=>{drawPrices();page(2)};
$('backBuild').onclick=()=>page(1);
$('toPreview').onclick=()=>{if(!valid())return say('Check selected options and prices. Every group needs at least one available item, and the combo total must be positive.',true);preview();page(3)};
$('backPrices').onclick=()=>{drawPrices();page(2)};
$('promoTitle').oninput=preview;$('promoDescription').oninput=preview;
document.querySelectorAll('[data-style]').forEach(b=>b.onclick=()=>{theme=b.dataset.style;document.querySelectorAll('[data-style]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));preview()});
$('promoArtwork').onchange=()=>{
 const file=$('promoArtwork').files?.[0];if(!file)return;
 if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>2097152){say('Choose JPG, PNG or WebP up to 2 MB',true);$('promoArtwork').value='';return;}
 if(artworkPreviewUrl)URL.revokeObjectURL(artworkPreviewUrl);
 artworkFile=file;artworkPreviewUrl=URL.createObjectURL(file);
 $('artworkStatus').textContent=file.name+' · Recommended 1200 × 600 px. Image is cropped to fit.';
 preview();
};
$('clearArtwork').onclick=()=>{artworkFile=null;artworkUrl='';if(artworkPreviewUrl)URL.revokeObjectURL(artworkPreviewUrl);artworkPreviewUrl='';$('promoArtwork').value='';$('artworkStatus').textContent='Using menu photos';preview()};
$('saveDraft').onclick=saveDraft;
$('saveProgress').onclick=saveProgress;
start();
})();