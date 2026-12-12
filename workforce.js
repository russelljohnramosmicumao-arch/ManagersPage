(()=>{'use strict';const M=KBRWorkforceModel,$=id=>document.getElementById(id),esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let employees=[],shifts=[],records=[],corrections=[],revision=0,week='',dirty=false,loading=false,saving=false,loaded=false,ready=false,scheduleLocation='store',dragShiftIndices=null;
const locationOf=s=>s.location==='bazaar'?'bazaar':'store';
const locationName=location=>location==='bazaar'?'Bazaar':'Store';
const visibleShifts=location=>shifts.filter(s=>locationOf(s)===location);
function groupForDay(day,location){return M.groupShifts(visibleShifts(location),day).map(g=>({...g,members:g.members.map(m=>({...m,index:shifts.findIndex(s=>s.day===m.day&&s.employee===m.employee)}))}));}
const periods=['Morning','Afternoon / Evening'],days=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
const palettes=[['#95b9ed','#173d73'],['#ef9a91','#702721'],['#83cfa0','#174c2d'],['#c0a0e0','#51316f'],['#e8c078','#654509'],['#80c5bd','#174f48']];
const color=id=>isJohn(employee(id))?['#83cfa0','#174c2d']:/^mark(?:\s|$)/i.test(name(id))?['#ef9a91','#702721']:/^james(?:\s|$)/i.test(name(id))?['#95b9ed','#173d73']:palettes[Math.max(0,employees.findIndex(e=>e.id===id))%palettes.length];
const employee=id=>employees.find(e=>e.id===id),name=id=>employee(id)?.name||'Former employee';
const isJohn=e=>!!e&&/^john(?:\s|$)/i.test(e.name)&&String(e.position||'').toLowerCase()==='owner';
const SHIFT_PRESETS=[4,8,12],MAX_SHIFT_HOURS=23.5;
const isCustomShift=s=>!SHIFT_PRESETS.includes(M.shiftHours(s));
function durationOptions(s){const hours=M.shiftHours(s);return SHIFT_PRESETS.map(h=>`<option value="${h}" ${h===hours?'selected':''}>${h} hours</option>`).join('')+`<option value="custom" ${isCustomShift(s)?'selected':''}>Custom hours…</option>`;}
function customDurationInput(s,indices='',name='customDuration'){const hours=M.shiftHours(s),custom=isCustomShift(s);return `<label class="schedule-custom-hours" ${custom?'':'hidden'}>Custom hours<input type="number" name="${name}" data-custom-duration="${indices}" min="0.5" max="${MAX_SHIFT_HOURS}" step="0.5" inputmode="decimal" value="${hours}" aria-label="Custom shift length in hours"><small>0.5–23.5 hours · 30-minute increments</small></label>`;}
function validShiftDuration(raw){const value=Number(raw);return Number.isFinite(value)&&value>=0.5&&value<=MAX_SHIFT_HOURS&&Math.abs(value*2-Math.round(value*2))<1e-8?value:null;}
function timePicker(field,value,indices='',locked=false){const [h,m]=value.split(':').map(Number);return `<div class="half-hour-picker" data-time-field="${field}" ${indices?`data-indices="${indices}"`:''}><select ${locked?'disabled':''} name="${field}Hour" aria-label="${field} hour">${Array.from({length:12},(_,i)=>i+1).map(n=>`<option value="${n}" ${n===(h%12||12)?'selected':''}>${n}</option>`).join('')}</select><select ${locked?'disabled':''} name="${field}Minute" aria-label="${field} minute">${['00','30'].map(n=>`<option ${Number(n)===m?'selected':''}>${n}</option>`).join('')}</select><select ${locked?'disabled':''} name="${field}Meridiem" aria-label="${field} AM or PM"><option ${h<12?'selected':''}>AM</option><option ${h>=12?'selected':''}>PM</option></select></div>`;}
function pickerTime(p){const selects=p.querySelectorAll('select'),h=Number(selects[0].value)%12+(selects[2].value==='PM'?12:0);return String(h).padStart(2,'0')+':'+selects[1].value;}
function notice(text){$('scheduleStatus').textContent=text;}
// A manually selected end time is treated as same-day when later than start,
// otherwise as next-day. A zero-length / 24-hour shift is not allowed.
function hoursFromTimes(start,end){const sh={start,end};return validShiftDuration(M.shiftHours(sh));}
function mark(){dirty=true;notice('Unsaved schedule changes');summary();}
function groupCard(g,location){const indices=g.members.map(s=>s.index).join(',');const data={color,name},owner=location==='store'&&g.members.some(s=>isJohn(employee(s.employee)));return `<article class="shift-card combined-shift schedule-copy-source" draggable="true" data-drag-shifts="${indices}" title="Drag this shift onto another day to copy it" style="background:${KBRScheduleView.gradient(g,data)}"><div class="combined-members">${g.members.map(s=>`<div><strong style="color:${color(s.employee)[1]}">${esc(name(s.employee))}</strong><button type="button" data-individual="${s.index}" aria-label="Edit ${esc(name(s.employee))} individually">✎</button><button type="button" class="member-remove" data-remove="${s.index}" aria-label="Remove ${esc(name(s.employee))}">×</button></div>`).join('')}</div><label>Shift length<select data-duration="${indices}">${durationOptions(g)}</select></label>${customDurationInput(g,indices)}<div class="shift-times"><label>Start${timePicker("start",g.start,indices,owner)}</label><label>End${timePicker("end",g.end,indices)}<small class="schedule-end-note">${g.end<=g.start?"Ends next day":""}</small></label></div><small>${Number.isFinite(M.shiftHours(g))?M.shiftHours(g).toFixed(2):'—'} hours${g.end<g.start?' · ends next day':''}</small></article>`;}
function editIndividual(index){const shift=shifts[index];if(!shift)return;const owner=locationOf(shift)==='store'&&isJohn(employee(shift.employee));KBRSyncUI.screen('Edit '+name(shift.employee),'Edit the start or end time. Changing the end time recalculates the duration automatically.',[['Back',()=>KBRSyncUI.close()]]);const form=document.createElement('form');form.innerHTML=`<input type="hidden" name="location" value="store"><label>Shift length<select name="duration">${durationOptions(shift)}</select></label>${customDurationInput(shift,'','customDuration')}<label>Start${timePicker("start",shift.start,'',owner)}</label><label>End${timePicker("end",shift.end)}<small data-end-note></small></label><button type="submit">Apply to schedule</button>`;document.querySelector('#cloudScreen .cloud-box').append(form);const startPicker=form.querySelector('[data-time-field="start"]'),endPicker=form.querySelector('[data-time-field="end"]');
 const syncEndFromDuration=()=>{const custom=form.elements.duration.value==='custom',hours=validShiftDuration(custom?form.elements.customDuration.value:form.elements.duration.value);
  if(hours===null)return;
  const end=M.endTime(pickerTime(startPicker),hours);
  for(const p of endPicker.querySelectorAll('select')){if(p.name==='endHour')p.value=String(Number(end.slice(0,2))%12||12);if(p.name==='endMinute')p.value=end.slice(3);if(p.name==='endMeridiem')p.value=Number(end.slice(0,2))>=12?'PM':'AM';}
 };
 const update=()=>{const start=pickerTime(startPicker),end=pickerTime(endPicker),hours=hoursFromTimes(start,end),custom=form.elements.duration.value==='custom';
  form.querySelector('.schedule-custom-hours').hidden=!custom;
  form.elements.customDuration.required=custom;
  form.querySelector('[data-end-note]').textContent=hours===null?'Choose a nonzero duration':(end<=start?'Ends next day · ':'')+hours.toFixed(2)+' hours';
 };
 const updateFromEnd=()=>{const hours=hoursFromTimes(pickerTime(startPicker),pickerTime(endPicker));if(hours!==null){
  form.elements.duration.value=SHIFT_PRESETS.includes(hours)?String(hours):'custom';
  form.elements.customDuration.value=String(hours);
 }update();};
 form.addEventListener('change',e=>{
  if(e.target.closest('[data-time-field="end"]'))updateFromEnd();
  else if(e.target.closest('[data-time-field="start"]')||e.target.name==='duration'||e.target.name==='customDuration'){syncEndFromDuration();update();}
 });
 form.addEventListener('input',e=>{if(e.target.name==='customDuration'){syncEndFromDuration();update();}});
 update();
 form.onsubmit=e=>{e.preventDefault();const start=pickerTime(startPicker),end=pickerTime(endPicker),hours=hoursFromTimes(start,end);
  if(hours===null){form.querySelector('[data-end-note]').textContent='Duration must be 0.5–23.5 hours';return;}
  Object.assign(shift,{location:form.elements.location.value,period:start<'12:00'?'Morning':'Afternoon / Evening',start,end});mark();render();KBRSyncUI.close();
 };}
function render(){const dates=days.map((d,i)=>M.dateAdd(week,i));$('weekEnd').textContent='Through '+dates[6];
 const dayHeader=days.map((d,i)=>`<th>${new Date(dates[i]+'T00:00:00Z').toLocaleDateString('en-PH',{month:'short',day:'numeric',timeZone:'UTC'})}<span>${d}</span></th>`).join('');
 const section=location=>`<section class="schedule-location-section" data-location="${location}" aria-label="${locationName(location)} weekly schedule"><h3 class="schedule-location-heading">${location==='store'?'☕':'🏕️'} ${locationName(location)} Schedule</h3><table class="schedule-table"><thead><tr>${dayHeader}</tr></thead><tbody><tr>${days.map((d,day)=>`<td data-schedule-drop-day="${day}" data-schedule-drop-location="${location}"><details class="staff-picker"><summary>Select baristas ▾</summary>${employees.filter(e=>e.active).map(e=>`<label><input type="checkbox" data-pick="${esc(e.id)}" data-location="${location}" data-day="${day}" ${shifts.some(s=>s.day===day&&s.employee===e.id&&locationOf(s)===location)?'checked':''}>${esc(e.name)}</label>`).join('')}</details>${periods.map(p=>`<div class="schedule-period">${groupForDay(day,location).filter(g=>g.period===p).map(g=>groupCard(g,location)).join('')}</div>`).join('')}</td>`).join('')}</tr></tbody></table></section>`;
 $('scheduleGrid').innerHTML=section('store');
// Drag a shift tile onto another day to COPY, never move or overwrite the original.
function copyShiftToDay(indices,day,location){
 if(!ready||saving||loading)return false;
 const source=[...new Set(indices.map(Number))].map(i=>shifts[i]).filter(Boolean);
 if(!source.length||!Number.isInteger(day)||day<0||day>6)return false;
 if(source.every(x=>x.day===day)){notice('Choose a different day to copy the shift.');return false;}
 const conflicts=source.filter(x=>shifts.some(y=>y.day===day&&y.employee===x.employee));
 if(conflicts.length){notice(name(conflicts[0].employee)+' already has a shift on '+days[day]+'. No schedule was overwritten.');return false;}
 const additions=source.map(x=>({...x,day,location,period:x.start<'12:00'?'Morning':'Afternoon / Evening'}));
 shifts.push(...additions);mark();render();
 notice('Copied '+source.map(x=>name(x.employee)).join(', ')+' to '+days[day]+' · original shift kept. Remember to Save Schedule.');
 return true;
}
function setupShiftDrag(){
 const grid=$('scheduleGrid');
 if(!document.getElementById('scheduleDragCopyStyle')){
  const style=document.createElement('style');style.id='scheduleDragCopyStyle';
  style.textContent='.schedule-copy-source{cursor:grab}.schedule-copy-source:active{cursor:grabbing}.schedule-copy-source.schedule-dragging{opacity:.55}.schedule-copy-drop-over{outline:3px dashed #278451!important;outline-offset:-4px;background:#e9f8ed!important}.schedule-drag-proxy{position:fixed;pointer-events:none;z-index:999999;background:#225d3c;color:#fff;border-radius:12px;padding:9px 13px;box-shadow:0 7px 25px #0003;font-weight:800;max-width:210px;transform:translate(12px,12px)}';
  document.head.appendChild(style);
 }
 let hovered=null;
 const clear=()=>{if(hovered)hovered.classList.remove('schedule-copy-drop-over');hovered=null;};
 const highlight=cell=>{if(cell===hovered)return;clear();hovered=cell;if(cell)cell.classList.add('schedule-copy-drop-over');};
 grid.querySelectorAll('[data-drag-shifts]').forEach(card=>{
  card.addEventListener('dragstart',e=>{
   if(e.target.closest('button,input,select,textarea')){e.preventDefault();return;}
   const indices=card.dataset.dragShifts.split(',').map(Number);
   dragShiftIndices=indices;
   e.dataTransfer.effectAllowed='copy';
   e.dataTransfer.setData('text/plain','kbr-schedule-copy:'+indices.join(','));
   card.classList.add('schedule-dragging');
  });
  card.addEventListener('dragend',()=>{dragShiftIndices=null;clear();card.classList.remove('schedule-dragging')});
 });
 grid.querySelectorAll('[data-schedule-drop-day]').forEach(cell=>{
  cell.addEventListener('dragover',e=>{if(!dragShiftIndices)return;e.preventDefault();e.dataTransfer.dropEffect='copy';highlight(cell);});
  cell.addEventListener('dragleave',e=>{if(!cell.contains(e.relatedTarget))clear()});
  cell.addEventListener('drop',e=>{
   if(!dragShiftIndices)return;
   e.preventDefault();e.stopPropagation();
   const indices=dragShiftIndices.slice();dragShiftIndices=null;clear();
   copyShiftToDay(indices,Number(cell.dataset.scheduleDropDay),cell.dataset.scheduleDropLocation);
  });
 });
 // Touchscreen and iPad drag support: drag from the employee-name header.
 grid.querySelectorAll('.schedule-copy-source .combined-members').forEach(header=>{
  let origin=null,proxy=null,started=false;
  header.addEventListener('touchstart',e=>{
   if(e.touches.length!==1||e.target.closest('button,input,select,textarea'))return;
   const touch=e.touches[0],card=header.closest('[data-drag-shifts]');
   if(!card)return;
   origin={x:touch.clientX,y:touch.clientY,indices:card.dataset.dragShifts.split(',').map(Number)};
   started=false;
  },{passive:true});
  header.addEventListener('touchmove',e=>{
   if(!origin||!e.touches.length)return;
   const touch=e.touches[0],dx=touch.clientX-origin.x,dy=touch.clientY-origin.y;
   if(!started&&Math.hypot(dx,dy)<14)return;
   if(!started){started=true;proxy=document.createElement('div');proxy.className='schedule-drag-proxy';proxy.textContent='Copy to another day';document.body.appendChild(proxy);}
   e.preventDefault();
   proxy.style.left=touch.clientX+'px';proxy.style.top=touch.clientY+'px';
   const cell=document.elementFromPoint(touch.clientX,touch.clientY)?.closest('[data-schedule-drop-day]');
   highlight(cell&&grid.contains(cell)?cell:null);
  },{passive:false});
  header.addEventListener('touchend',e=>{
   if(origin&&started){e.preventDefault();const touch=e.changedTouches[0];const cell=document.elementFromPoint(touch.clientX,touch.clientY)?.closest('[data-schedule-drop-day]');if(cell&&grid.contains(cell))copyShiftToDay(origin.indices,Number(cell.dataset.scheduleDropDay),cell.dataset.scheduleDropLocation);}
   origin=null;started=false;proxy?.remove();proxy=null;clear();
  });
  header.addEventListener('touchcancel',()=>{origin=null;started=false;proxy?.remove();proxy=null;clear()});
 });
}
setupShiftDrag();
$('scheduleGrid').querySelectorAll('[data-pick]').forEach(el=>el.onchange=()=>{const day=Number(el.dataset.day),id=el.dataset.pick,location=el.dataset.location;if(el.checked){const existing=shifts.find(s=>s.day===day&&s.employee===id);if(existing){if(locationOf(existing)!==location){if(!confirm(name(id)+' is already scheduled at '+(locationOf(existing)==='bazaar'?'Bazaar':'Store')+' on this day. Move this shift to '+locationName(location)+'?')){render();return;}existing.location=location;if(location==='bazaar'){existing.start='13:00';existing.end=M.endTime(existing.start,8);existing.period='Afternoon / Evening';}}}else{const morning=visibleShifts(location).filter(s=>s.day===day&&s.period==='Morning').length;const period=morning?'Afternoon / Evening':'Morning';const owner=location==='store'&&isJohn(employee(id));const start=location==='bazaar'?'13:00':owner?'11:00':period==='Morning'?'10:30':'15:00';const hours=owner?12:8;shifts.push({day,employee:id,location:location,period:start<'12:00'?'Morning':'Afternoon / Evening',start,end:M.endTime(start,hours)});}}else shifts=shifts.filter(s=>!(s.day===day&&s.employee===id&&locationOf(s)===location));mark();render();});
$('scheduleGrid').querySelectorAll('[data-time-field]').forEach(p=>p.onchange=()=>{
 const value=pickerTime(p),indices=p.dataset.indices.split(',').map(Number);
 if(p.dataset.timeField==='end'){
  const selected=indices.map(i=>shifts[i]).filter(Boolean);
  const durations=selected.map(x=>hoursFromTimes(x.start,value));
  if(durations.some(x=>x===null)){notice('End time must make a 0.5–23.5 hour shift (not the same as start).');render();return;}
  for(const i of indices)shifts[i].end=value;
 }else{
  for(const i of indices){
   const shift=shifts[i],hours=M.shiftHours(shift);
   shift.start=value;shift.end=M.endTime(value,hours);
   shift.period=value<'12:00'?'Morning':'Afternoon / Evening';
  }
 }
 mark();render();
});
function applyGroupedDuration(indices,hours){for(const index of indices.split(',').map(Number)){const shift=shifts[index];if(!shift)continue;shift.end=M.endTime(shift.start,hours);}mark();render();}
$('scheduleGrid').querySelectorAll('[data-duration]').forEach(el=>el.onchange=()=>{const indices=el.dataset.duration,custom=el.value==='custom';if(custom){const input=$('scheduleGrid').querySelector('[data-custom-duration="'+indices+'"]');if(input){input.closest('.schedule-custom-hours').hidden=false;input.focus();}return;}const hours=validShiftDuration(el.value);if(hours!==null)applyGroupedDuration(indices,hours);});
$('scheduleGrid').querySelectorAll('[data-custom-duration]').forEach(el=>el.onchange=()=>{if(el.closest('.schedule-custom-hours').hidden)return;const hours=validShiftDuration(el.value);if(hours===null){el.setCustomValidity('Use 0.5 to 23.5 hours in 30-minute increments.');el.reportValidity();el.setCustomValidity('');return;}applyGroupedDuration(el.dataset.customDuration,hours);});
$('scheduleGrid').querySelectorAll('[data-remove]').forEach(el=>el.onclick=()=>{shifts.splice(Number(el.dataset.remove),1);mark();render();});
$('scheduleGrid').querySelectorAll('[data-individual]').forEach(el=>el.onclick=()=>editIndividual(Number(el.dataset.individual)));
$('scheduleGrid').querySelectorAll('[data-field]').forEach(el=>el.onchange=()=>{for(const index of el.dataset.indices.split(',').map(Number))shifts[index][el.dataset.field]=el.value;mark();render();});$('scheduleTimelinePreview').innerHTML=KBRScheduleView.chart({week,shifts,color,name,combined:true});summary();attendance();}
function summary(){const ids=[...new Set([...shifts.map(s=>s.employee),...records.filter(r=>M.actualHours([r],r.barista_id,week)>0).map(r=>r.barista_id)])];let planned=0,actual=0;
$('weeklyHours').innerHTML='<table><thead><tr><th>Barista</th><th>Scheduled hours</th><th>Recorded hours</th></tr></thead><tbody>'+ids.map(id=>{const hours=shifts.filter(s=>s.employee===id).reduce((a,s)=>a+(M.shiftHours(s)||0),0),worked=M.actualHours(records,id,week);planned+=hours;actual+=worked;const [bg,edge]=color(id);return `<tr><td><span class="staff-badge" style="background:${bg};border-color:${edge}">${esc(name(id))}</span></td><td>${hours.toFixed(2)}</td><td>${worked.toFixed(2)}</td></tr>`;}).join('')+`</tbody><tfoot><tr><th>Total</th><th>${planned.toFixed(2)}</th><th>${actual.toFixed(2)}</th></tr></tfoot></table>`;
$('hoursHint').textContent='Recorded hours include active shifts through now.';}
function attendance(){$('attendanceWeekLabel').textContent=week+' – '+M.dateAdd(week,6);const date=d=>new Date(d+'T00:00:00Z').toLocaleDateString('en-PH',{month:'short',day:'numeric',timeZone:'UTC'}),ids=[...new Set([...employees.filter(e=>e.active).map(e=>e.id),...records.map(r=>r.barista_id)])];
$('attendanceRows').innerHTML='<table class="attendance-week"><thead><tr><th>Barista</th>'+days.map((d,i)=>`<th>${d}<small>${date(M.dateAdd(week,i))}</small></th>`).join('')+'<th>Total hours</th></tr></thead><tbody>'+ids.map(id=>{let total=0;const [bg,fg]=color(id);return `<tr><th><span class="staff-badge" style="background:${bg};color:${fg}">${esc(name(id))}</span></th>${days.map((_,i)=>{const day=M.dateAdd(week,i),cell=M.attendanceCell(records,id,day);total+=cell.hours;const auto=cell.rows.filter(r=>r.auto_clock_out_reason);const overlap=cell.rows.some((r,i)=>cell.rows.slice(i+1).some(b=>Date.parse(r.clocked_in_at)<(Date.parse(b.clocked_out_at)||Date.now())&&Date.parse(b.clocked_in_at)<(Date.parse(r.clocked_out_at)||Date.now())));const planned=shifts.find(s=>s.employee===id&&s.day===i);const first=cell.rows.filter(r=>M.attendanceDay(r.clocked_in_at)===day).sort((a,b)=>Date.parse(a.clocked_in_at)-Date.parse(b.clocked_in_at))[0];const late=planned&&first?Math.max(0,Math.floor((Date.parse(first.clocked_in_at)-Date.parse(day+'T'+planned.start+':00+08:00'))/60000)):0;return `<td class="${cell.open.length?'attendance-active':''}"><strong>${cell.hours?cell.hours.toFixed(2):'0'} hours</strong>${cell.open.length?'<span class="attendance-live">Still clocked in</span>':''}${auto.map(r=>`<small style="display:block;color:#a35a10">Auto clock-out · ${esc(r.auto_clock_out_reason)}</small>`).join('')}${late?`<small style="display:block;color:#a33">Late arrival: ${late} min</small>`:''}${overlap?'<small style="display:block;color:#a35a10">Overlapping entries — review totals</small>':''}${cell.open.map(r=>`<button data-clock-out="${esc(r.id)}">Clock Out</button>`).join('')}<button class="attendance-pencil" data-edit-day="${day}" data-employee="${esc(id)}" aria-label="Edit ${esc(name(id))}, ${day}" title="Edit hours">✎</button></td>`;}).join('')}<td><strong>${total.toFixed(2)}</strong></td></tr>`;}).join('')+'</tbody></table><p>Hours are listed under the date the shift started. Active hours continue until clock-out. A pencil can also add a missing clock-in.</p>';
const older=records.filter(r=>!r.clocked_out_at&&(M.attendanceDay(r.clocked_in_at)<week||M.attendanceDay(r.clocked_in_at)>M.dateAdd(week,6)));if(older.length)$('attendanceRows').insertAdjacentHTML('beforeend','<h3>Still clocked in outside this week</h3>'+older.map(r=>`<p>${esc(name(r.barista_id))} · ${esc(M.attendanceDay(r.clocked_in_at))} <button data-clock-out="${esc(r.id)}">Clock Out</button><button data-old-edit="${esc(r.id)}">✎ Edit hours</button></p>`).join(''));
$('attendanceRows').querySelectorAll('[data-clock-out]').forEach(b=>b.onclick=()=>correct(records.find(r=>r.id===b.dataset.clockOut),'out'));
$('attendanceRows').querySelectorAll('[data-edit-day]').forEach(b=>b.onclick=()=>editDay(b.dataset.employee,b.dataset.editDay));
$('attendanceRows').querySelectorAll('[data-old-edit]').forEach(b=>b.onclick=()=>correct(records.find(r=>r.id===b.dataset.oldEdit)));
const time=t=>new Date(t).toLocaleString('en-PH',{timeZone:'Asia/Manila'});$('attendanceAudit').innerHTML=corrections.map(c=>`<p>${esc(time(c.corrected_at))} · ${esc(name(c.corrected_record.barista_id))} · ${esc(c.reason)}<br><small>Before: ${c.original_record.clocked_in_at?esc(time(c.original_record.clocked_in_at))+' → '+(c.original_record.clocked_out_at?esc(time(c.original_record.clocked_out_at)):'Still clocked in'):'No previous clock-in'}<br>After: ${esc(time(c.corrected_record.clocked_in_at))} → ${esc(time(c.corrected_record.clocked_out_at))}</small></p>`).join('')||'<p>No corrections for these records.</p>';}
function editDay(id,day){const cell=M.attendanceCell(records,id,day);if(cell.rows.length===1){correct(cell.rows[0]);return;}if(!cell.rows.length){correct(null,'hours',id,day);return;}KBRSyncUI.screen(name(id)+' · '+day,'There are multiple attendance entries. Choose the entry to correct; their hours are added in the weekly cell.',[['Back',()=>KBRSyncUI.close()]]);const box=document.querySelector('#cloudScreen .cloud-box');for(const r of cell.rows){const b=document.createElement('button');b.textContent=M.localInput(r.clocked_in_at).replace('T',' ')+' · '+(r.clocked_out_at?'Edit hours':'Still clocked in');b.onclick=()=>correct(r);box.append(b);}}
function correct(r,mode='hours',id=r?.barista_id,day=r?M.attendanceDay(r.clocked_in_at):''){if(!id)return;const adding=!r,scheduled=shifts.find(s=>s.employee===id&&M.dateAdd(week,s.day)===day),initial=adding?day+'T'+(scheduled?.start||'11:00'):M.localInput(r.clocked_in_at),hours=r&&r.clocked_out_at?(Date.parse(r.clocked_out_at)-Date.parse(r.clocked_in_at))/3600000:8;
KBRSyncUI.screen((mode==='out'?'Clock out ':'Edit hours · ')+name(id),mode==='out'?'Clock out now, or choose Hours to correct a forgotten clock-out.':'Set the actual hours worked (including 11 or 12), and change the clock-in date if needed. Overlapping corrections are allowed; review totals to avoid double counting. The original record and reason remain in history.',[['Back',()=>KBRSyncUI.close()]]);const form=document.createElement('form');form.innerHTML=`<label>Action<select name="mode">${r&&!r.clocked_out_at?`<option value="out" ${mode==='out'?'selected':''}>Clock out now</option>`:''}<option value="hours" ${mode!=='out'?'selected':''}>Set hours worked</option></select></label><label>Clock in<input type="datetime-local" name="start" required value="${initial}"></label><label data-hours-label>Hours worked (up to 24)<input type="number" name="hours" min="0.01" max="24" step="any" required value="${hours.toFixed(2)}"></label><label>Clock out<output class="auto-end" data-end></output></label><label>Reason<textarea name="reason" required minlength="3" maxlength="500">${mode==='out'?'Manager clock-out':''}</textarea></label><label>Your Manager / Owner Drink PIN<input name="pin" type="password" inputmode="numeric" pattern="[0-9]{4,10}" minlength="4" maxlength="10" required autocomplete="off"></label><p data-error role="alert"></p><button type="submit">${mode==='out'?'Confirm clock-out':'Save corrected hours'}</button>`;document.querySelector('#cloudScreen .cloud-box').append(form);
const update=()=>{const out=form.elements.mode.value==='out';form.querySelector('[data-hours-label]').hidden=out;form.elements.hours.required=!out;form.elements.start.readOnly=out;const start=Date.parse(form.elements.start.value+':00+08:00'),end=out?Date.now():start+Number(form.elements.hours.value)*3600000;form.querySelector('[data-end]').textContent=Number.isFinite(end)?new Date(end).toLocaleString('en-PH',{timeZone:'Asia/Manila'}):'—';};form.oninput=update;form.onchange=update;update();
form.onsubmit=async e=>{e.preventDefault();const b=form.querySelector('[type=submit]');if(b.disabled)return;b.disabled=true;try{const out=form.elements.mode.value==='out',start=out?r.clocked_in_at:M.localISO(form.elements.start.value),end=out?new Date().toISOString():new Date(Date.parse(start)+Number(form.elements.hours.value)*3600000).toISOString();if(Date.parse(end)<=Date.parse(start)||Date.parse(end)>Date.now())throw Error('Corrected attendance must end after clock-in and cannot end in the future.');let result;if(adding){if(M.attendanceDay(start)!==day)throw Error('Keep the clock-in date on '+day+'.');result=await KBRCloud.rpc('kbr_add_worker_attendance',{p_barista:id,p_day:day,p_start:form.elements.start.value.slice(11)+':00',p_hours:Number(form.elements.hours.value),p_reason:form.elements.reason.value,p_pin:form.elements.pin.value});}else result=await KBRCloud.rpc('kbr_correct_worker_attendance',{p_id:r.id,p_expected_in:r.clocked_in_at,p_expected_out:r.clocked_out_at,p_in:start,p_out:end,p_reason:form.elements.reason.value,p_pin:form.elements.pin.value});form.elements.pin.value='';if(result.error||result.conflict)throw Error(result.error||'Attendance changed on another device. Close this form and refresh.');KBRSyncUI.close();await load(false);}catch(error){form.querySelector('[data-error]').textContent=error.message;}finally{b.disabled=false;}};}
async function load(replace=true){if(loading||saving)return;loading=true;ready=false;$('scheduleGrid').inert=true;$('weekMonday').disabled=true;$('saveSchedule').disabled=true;$('duplicateNextWeek').disabled=true;$('finalizeSchedule').disabled=true;notice('Loading schedule and attendance…');try{const data=await KBRCloud.rpc('kbr_workforce_snapshot',{p_monday:week});employees=data.employees;records=data.attendance;corrections=data.corrections||[];if(replace){shifts=data.schedule?.shifts||[];revision=data.schedule?.revision||0;dirty=false;}loaded=true;ready=true;render();notice(dirty?'Unsaved schedule changes':'Shared schedule loaded.');}catch(e){ready=false;notice('Schedule failed to load: '+(e?.message||'Connection unavailable')+'. Press Refresh to retry. Your saved schedule has not been changed.');}finally{loading=false;$('scheduleGrid').inert=false;$('weekMonday').disabled=false;$('saveSchedule').disabled=!ready;$('duplicateNextWeek').disabled=!ready;$('finalizeSchedule').disabled=!ready;}}
async function save(){if(saving||loading||!ready)return;if(shifts.some(s=>!s.start||!s.end||validShiftDuration(M.shiftHours(s))===null)){notice('Each shift must be 0.5–23.5 hours in 30-minute increments.');return;}for(const a of shifts)for(const b of shifts){const begin=s=>Date.parse(M.dateAdd(week,s.day)+'T'+s.start+':00+08:00'),finish=s=>begin(s)+M.shiftHours(s)*3600000;if(a!==b&&a.employee===b.employee&&begin(a)<finish(b)&&begin(b)<finish(a)){notice(name(a.employee)+' has overlapping shifts. Adjust the times before saving.');return;}}saving=true;$('scheduleGrid').inert=true;$('weekMonday').disabled=true;$('saveSchedule').disabled=true;$('duplicateNextWeek').disabled=true;$('finalizeSchedule').disabled=true;notice('Saving…');try{const result=await KBRCloud.rpc('kbr_save_week_schedule',{p_monday:week,p_shifts:shifts,p_revision:revision});if(result.conflict){ready=false;throw Error('Another manager changed this week. Your draft is still shown. Refresh to load their changes before editing again.');}if(result.error)throw Error(result.error);revision=result.revision;dirty=false;notice('Schedule saved for all devices.');}catch(e){notice('Save not confirmed: '+e.message);}finally{saving=false;$('scheduleGrid').inert=false;$('weekMonday').disabled=false;$('saveSchedule').disabled=!ready;$('duplicateNextWeek').disabled=!ready;$('finalizeSchedule').disabled=!ready;}}

async function duplicateNextWeek(){
 if(loading||saving||!ready)return;
 if(!shifts.length){notice('There is no current schedule to duplicate.');return;}
 if(dirty&&!confirm('The current week has unsaved changes. Duplicate those current changes to next week?'))return;
 const sourceWeek=week;
 const sourceShifts=structuredClone(shifts);
 const targetWeek=M.dateAdd(sourceWeek,7);
 if(!confirm('Duplicate this schedule to '+targetWeek+'? Staff, shift lengths, and start times will stay the same. Only the dates will move forward by 7 days.'))return;
 loading=true;ready=false;
 $('scheduleGrid').inert=true;
 $('weekMonday').disabled=true;
 $('saveSchedule').disabled=true;
 $('duplicateNextWeek').disabled=true;
 $('finalizeSchedule').disabled=true;
 notice('Checking next week…');
 try{
   const data=await KBRCloud.rpc('kbr_workforce_snapshot',{p_monday:targetWeek});
   const existing=data.schedule?.shifts||[];
   if(existing.length&&!confirm('Next week already has a saved schedule. Replace the on-screen draft with a copy of this week? Nothing will be overwritten until you press Save week.'))return;
   week=targetWeek;
   $('weekMonday').value=week;
   employees=data.employees||employees;
   records=data.attendance||records;
   corrections=data.corrections||[];
   revision=data.schedule?.revision||0;
   shifts=sourceShifts.map(s=>({...s}));
   dirty=true;
   loaded=true;
   ready=true;
   render();
   notice('Next week duplicated as an unsaved draft. Review it, then press Save week.');
 }catch(e){
   notice('Could not duplicate next week: '+e.message);
   week=sourceWeek;
   $('weekMonday').value=week;
   shifts=sourceShifts;
   ready=true;
   render();
 }finally{
   loading=false;
   $('scheduleGrid').inert=false;
   $('weekMonday').disabled=false;
   $('saveSchedule').disabled=!ready;
   $('duplicateNextWeek').disabled=!ready;
   $('finalizeSchedule').disabled=!ready;
 }
}

function init(){if(loaded||loading)return;if(week){load();return;}const parts=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Manila',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()).map(p=>[p.type,p.value]));week=M.monday(`${parts.year}-${parts.month}-${parts.day}`);$('weekMonday').value=week;load();}
$('weekMonday').onchange=()=>{const value=$('weekMonday').value;if(loading||saving){$('weekMonday').value=week;return;}if(!value||M.monday(value)!==value){notice('Choose a Monday; the remaining dates fill automatically.');$('weekMonday').value=week;return;}if(dirty&&!confirm('Discard unsaved changes and open another week?')){$('weekMonday').value=week;return;}week=value;loaded=false;load();};
$('finalizeSchedule').onclick=async()=>{if(loading||saving||!ready)return;if(dirty||!revision)await save();if(!ready||dirty||!revision)return;KBRScheduleView.open({week,shifts:structuredClone(shifts).filter(s=>locationOf(s)==='store'),color,name,combined:false,location:'Store'});};
$('saveSchedule').onclick=save;$('duplicateNextWeek').onclick=duplicateNextWeek;$('refreshSchedule').onclick=()=>{if(!dirty||confirm('Discard unsaved schedule changes and refresh?'))load();};$('refreshAttendance').onclick=()=>load(false);
function attendanceWeek(target){if(loading||saving)return;if(dirty&&!confirm('Discard unsaved schedule changes and open another week?'))return;week=target;$('weekMonday').value=week;load();}
$('attendancePrev').onclick=()=>attendanceWeek(M.dateAdd(week,-7));
$('attendanceNext').onclick=()=>attendanceWeek(M.dateAdd(week,7));
$('attendanceToday').onclick=()=>attendanceWeek(M.monday(new Date(Date.now()+8*3600000).toISOString().slice(0,10)));

window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue='';}});
window.KBRWorkforce={open:init};
})();
