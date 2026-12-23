const CACHE="kbr-manager-shopping-list-v10";
const ASSETS=["./inventory-add-item.js","./promo-discount-control.js?v=2-price-tab","./page-tools.js","./page-tools.css",
  "./",
  "./app-links.js",
  "./app-update.js",
  "./comp-payments.js?v=ca-settlement-v4",
  "./employee-information.js?v=operations-coordinator-v28",
  "./employee-photos.js?v=circular-crop-v20",
  "./index.html",
  "./owner-pin-reset.html",
  "./sync-login.html",
  "./manager-backup.js",
  "./manager-icon.svg",
  "./manager-inventory.js?v=add-item-visible-20261104",
  "./manager-tabs.css?v=tiles-on-demand-v19",
  "./payment-settings.js?v=remove-coin-summary-v2",
  "./shop-hours-settings.js?v=special-dates-v2",
  "./manager-tabs.js?v=online-ordering-v1","./cancellation-history.js?v=head-barista-cancellations-v17",
  "./customer-accounts.js?v=compact-names-v4",
  "./customer-accounts.css?v=compact-names-v4",
  "./settings-layout.js?v=1",
  "./price-management.js?v=assistant-audit-v14",
  "./workforce-model.js",
  "./workforce.js?v=editable-end-v32","./cash-advance.js?v=linked-ca-settlement-v24","./promo-studio.js?v=christmas-controls-v6","./combo-maker.html","./combo-maker.js?v=maker-v5",
  "./schedule-view.js?v=combined-location-v2",
  "./manager.html",
  "./manager.js?v=owner-pin-recovery-v26",
  "./manifest.json",
  "./menu-defaults.js",
  "./menu-store.js",
  "./menu-sync.js",
  "./menu.html",
  "./menu.js",
  "./reset-password.html",
  "./reset-password.js",
  "./sales-data.js",
  "./sales.html",
  "./drawer-coin-audit.js?v=barista-headings-v4",
  "./sales-dashboard.js?v=1",
  "./profit-summary.js?v=weekly-meals-v1",
  "./sales.js?v=six-tiles-v1",
  "./staff-manager.js?v=username-normalize-v24",
  "./sync-config.js",
  "./sync-core.js",
  "./sync-login.html",
  "./sync-ui.js",
  "./sync.css"
,
  "./supply-orders.css",
  "./staff-manager.js?v=username-normalize-v24",
  "./employee-information.js?v=operations-coordinator-v28",
  "./manager.js?v=owner-pin-recovery-v26",
  "./inventory-forecast-model.js",
  "./inventory-forecast.js",
  "./inventory-order-list.js","./shopping-list.js?v=shared-v2",
  "./bag-rules.js",
  "./stock-baseline-model.js",
  "./supply-orders.js",
  "./inventory-add-item.js?v=1"];
self.addEventListener('install',e=>e.waitUntil(
  caches.open(CACHE).then(async c=>{
    await Promise.allSettled(ASSETS.map(async asset=>{
      try{
        const response=await fetch(asset,{cache:'reload'});
        if(response.ok)await c.put(asset,response.clone());
      }catch(_){}
    }));
  })
));
self.addEventListener('message',e=>{if(e.data?.type==='SKIP_WAITING')self.skipWaiting();});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith("kbr-manager-")&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=='GET'||u.origin!==self.location.origin||!u.href.startsWith(self.registration.scope))return;
  const isCode=e.request.mode==='navigate'||/\.(?:html|js|css)$/.test(u.pathname);
  e.respondWith(caches.open(CACHE).then(async c=>{
    if(isCode){
      try{
        const response=await fetch(e.request,{cache:'no-store'});
        if(response.ok)c.put(e.request,response.clone()).catch(()=>{});
        return response;
      }catch(error){
        const saved=await c.match(e.request,{ignoreSearch:false})||await c.match(u.pathname.replace(self.registration.scope,'./'));
        if(saved)return saved;
        if(e.request.mode==='navigate')return c.match('./index.html');
        throw error;
      }
    }
    const saved=await c.match(e.request);
    if(saved)return saved;
    try{
      const response=await fetch(e.request);
      if(response.ok)c.put(e.request,response.clone()).catch(()=>{});
      return response;
    }catch(error){
      if(e.request.mode==='navigate')return c.match('./index.html');
      throw error;
    }
  }));
});
