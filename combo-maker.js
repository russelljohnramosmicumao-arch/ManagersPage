'use strict';
(()=>{
const $=id=>document.getElementById(id);
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=n=>'₱'+Number(n||0).toLocaleString('en-PH',{minimumFractionDigits:2,maximumFractionDigits:2});
const say=(s,bad=false)=>{$('status').textContent=s;$('status').style.color=bad?'#a12e23':'#327247'};
let choices=[],cart=[],editing=null,theme='fruit',busy=false;
const total=()=>cart.reduce((sum,x)=>sum+x.regular*x.qty,0);
const promo=()=>cart.reduce((sum,x)=>sum+x.promoPrice*x.qty,0);
function picture(p){const u=String(p.image||'');return /^https:\/\//.test(u)?u:u.startsWith('images/')?'https://kape-barrio.pages.dev/'+u:''}
function page(n){for(let i=1;i<=3;i++){$('step'+i).classList.toggle('hidden',i!==n);$('s'+i).classList.toggle('active',i===n)}window.scrollTo(0,0)}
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
function drawCart(){
 $('basketCount').textContent=cart.reduce((n,x)=>n+x.qty,0);
 $('basket').innerHTML=cart.map((x,i)=>'<div class="cart-item"><div><b>'+esc(x.name)+'</b><small>'+esc(x.size)+' · '+money(x.regular)+'</small></div><div class="row"><button class="outline" data-minus="'+i+'">−</button><b>'+x.qty+'</b><button class="outline" data-plus="'+i+'">+</button></div></div>').join('')||'<p class="muted">Select drinks or food to start.</p>';
 $('regular').textContent=money(total());$('toPrices').disabled=cart.length<2;
 $('basket').querySelectorAll('[data-minus]').forEach(b=>b.onclick=()=>{const x=cart[+b.dataset.minus];if(--x.qty<=0)cart.splice(+b.dataset.minus,1);drawCart()});
 $('basket').querySelectorAll('[data-plus]').forEach(b=>b.onclick=()=>{const x=cart[+b.dataset.plus];if(x.qty<20)x.qty++;drawCart()});
}
function drawPrices(){
 $('priceLines').innerHTML=cart.map((x,i)=>'<div class="edit-row"><div><b>'+esc(x.name)+'</b><small>'+esc(x.size)+' · Quantity '+x.qty+'</small></div><div><small>Regular price</small><b>'+money(x.regular)+'</b></div><label class="control"><small>Promo price each</small><input data-price="'+i+'" type="number" min="0" max="999999" step=".01" value="'+x.promoPrice+'"></label><div><small>Saved</small><strong id="saved'+i+'"></strong></div></div>').join('');
 $('priceLines').querySelectorAll('[data-price]').forEach(e=>e.oninput=()=>{cart[+e.dataset.price].promoPrice=e.value===''?NaN:Number(e.value);drawTotals()});
 drawTotals();
}
function drawTotals(){
 $('priceRegular').textContent=money(total());$('priceTotal').textContent=Number.isFinite(promo())?money(promo()):'—';
 $('priceSavings').textContent=Number.isFinite(promo())?money(total()-promo()):'—';
 cart.forEach((x,i)=>{const el=$('saved'+i);if(el)el.textContent=Number.isFinite(x.promoPrice)?money((x.regular-x.promoPrice)*x.qty):'—'});
}
function valid(){
 return cart.length>=2&&cart.length<=8&&cart.reduce((n,x)=>n+x.qty,0)<=20&&cart.every(x=>Number.isFinite(x.promoPrice)&&x.promoPrice>=0&&x.promoPrice<=x.regular)&&promo()>0&&promo()<=999999;
}
function preview(){
 const title=$('promoTitle').value||'Your Combo Promo',desc=$('promoDescription').value||'Delicious drinks and food together';
 const images=cart.slice(0,4).map(x=>x.picture?'<img src="'+esc(x.picture)+'" alt="">':'<span class="fallback">'+(x.food?'🍟':'🥤')+'</span>').join('');
 $('customerPreview').innerHTML='<div class="tile '+(theme==='fruit'?'':theme)+'"><div class="hero">'+(images||'<span class="fallback">🥤🍟</span>')+'<span class="offer">SAVE '+money(total()-promo())+'</span></div><div class="tile-body"><h3>'+esc(title)+'</h3><p>'+esc(desc)+'</p><p>'+cart.map(x=>esc(x.qty+'× '+x.name)).join(' · ')+'</p><h2>Only '+money(promo())+'</h2><div class="cta">Tap to choose combo →</div></div></div>';
 $('previewRegular').textContent=money(total());$('previewTotal').textContent=money(promo());$('previewSavings').textContent=money(total()-promo());
}
async function saveDraft(){
 if(busy)return;if(!valid())return say('Check item prices before saving',true);
 const title=$('promoTitle').value.trim();if(title.length<3)return say('Add a promo name of at least 3 characters',true);
 busy=true;$('saveDraft').disabled=true;
 try{
  const items=cart.map(x=>({productId:x.productId,name:x.name,category:x.category,size:x.size,type:'standard',food:x.food,quantity:x.qty,flavor:'',unitPrice:x.regular,promoUnitPrice:Math.round(x.promoPrice*100)/100}));
  const id=editing?.id||'combo-'+crypto.randomUUID();
  await KBRCloud.rpc('kbr_promo_manage_save',{p_id:id,p_title:title,p_description:$('promoDescription').value.trim(),p_kind:'fixed_combo',p_stage:'draft',p_enabled:false,p_config:{items,price:Math.round(promo()*100)/100,tileStyle:theme}});
  editing={id};say('Draft saved privately. Live Ordering App is unchanged.');$('saveDraft').textContent='Save Draft Changes';
 }catch(e){say('Cannot save: '+e.message,true)}finally{busy=false;$('saveDraft').disabled=false}
}
async function start(){
 try{
  if(!KBRCloud.requireLogin())return;
  const data=await KBRCloud.rpc('kbr_manager_menu_snapshot',{});
  if(!Array.isArray(data?.items))throw Error('No shared menu returned');
  choices=data.items.flatMap(p=>(p.sizes||[]).map((size,i)=>({productId:p.productId,name:p.name,category:p.category,size,food:!!p.food,regular:Number(p.prices?.[i]),picture:picture(p),unavailable:p.pricePending||['unavailable','not-available','out-of-stock'].includes(p.availability)||(p.sizeUnavailable?.standard||[]).includes(size)}))).filter(x=>x.productId&&x.regular>0&&!x.unavailable);
  $('category').innerHTML='<option value="">All categories</option>'+[...new Set(choices.map(x=>x.category))].sort().map(x=>'<option>'+esc(x)+'</option>').join('');
  const id=new URLSearchParams(location.search).get('edit');
  if(id){
   const records=await KBRCloud.rpc('kbr_promo_manage_list',{});
   const p=(Array.isArray(records)?records:[]).find(x=>x.id===id&&x.kind==='fixed_combo');if(!p)throw Error('Combo draft not found');
   if(p.enabled&&p.stage==='live')throw Error('Disable the live promo before editing');
   editing=p;cart=(p.config?.items||[]).map(x=>{const c=choices.find(o=>o.productId===x.productId&&o.size===x.size);return c?{...c,qty:Number(x.quantity),promoPrice:Number(x.promoUnitPrice??x.unitPrice??c.regular)}:null}).filter(Boolean);
   $('promoTitle').value=p.title;$('promoDescription').value=p.description||'';
   theme=['fruit','dark','gold'].includes(p.config?.tileStyle)?p.config.tileStyle:'fruit';
   document.querySelectorAll('[data-style]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.style===theme)));
  }
  drawCatalog();drawCart();say('Ready to create a private combo draft.');
 }catch(e){say(e.message,true)}
}
$('search').oninput=drawCatalog;$('category').onchange=drawCatalog;
$('toPrices').onclick=()=>{drawPrices();page(2)};
$('backBuild').onclick=()=>page(1);
$('toPreview').onclick=()=>{if(!valid())return say('Set valid prices for each product, with a positive combo total.',true);preview();page(3)};
$('backPrices').onclick=()=>{drawPrices();page(2)};
$('promoTitle').oninput=preview;$('promoDescription').oninput=preview;
document.querySelectorAll('[data-style]').forEach(b=>b.onclick=()=>{theme=b.dataset.style;document.querySelectorAll('[data-style]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));preview()});
$('saveDraft').onclick=saveDraft;
start();
})();