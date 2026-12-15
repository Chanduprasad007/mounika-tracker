(() => {
 'use strict';
 const E=window.BabyCare,F=window.FamilyPlan,$=id=>document.getElementById(id);
 const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))??fallback;}catch{return fallback;}};
 let profile=read('mouni_baby_profile_v1',{}),records=read('mouni_uip_records_v1',{}),prep=read('mouni_birth_prep_v1',[]),care=read('mouni_discharge_care_v1',{}),actions=read('mouni_care_actions_v1',{}),doseLog=read('mouni_dose_log_v1',{}),scheduleDay=E.indiaDate(),guideMonth=null,filter='early',toastTimer;
 if(!profile||typeof profile!=='object'||Array.isArray(profile))profile={};
 if(!records||typeof records!=='object'||Array.isArray(records))records={};
 if(!Array.isArray(prep))prep=[];
 const prepItems=[['home-papers','Keep the discharge summaries, final lab reports and vaccination card together.'],['home-contact','Save hospital, pediatrician and OB emergency contacts.'],['home-feeding','Note feeds, wet nappies and any feeding or jaundice concerns for review.'],['home-followup','Book the next doctor visits and take all reports along.']];
 if(!care||typeof care!=='object'||Array.isArray(care))care={};
 if(!actions||typeof actions!=='object'||Array.isArray(actions))actions={};
 const seeded=F.seed(profile,records);profile=seeded.profile;records=seeded.records;
 care=F.seedCare(care);save('mouni_discharge_care_v1',care);
 save('mouni_baby_profile_v1',profile);save('mouni_uip_records_v1',records);
 const plan=()=> 'uip';
 function notify(message){$('saveToast').textContent=message;$('saveToast').classList.add('visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('saveToast').classList.remove('visible'),2200);}
 function save(key,data){try{const before=read(key,null);localStorage.setItem(key,JSON.stringify(data));window.dispatchEvent(new CustomEvent('family:local-change',{detail:{key,before,data}}));return true;}catch{notify('Unable to save in this browser. Check storage settings.');return false;}}
 const fmt=day=>new Intl.DateTimeFormat('en-IN',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(day+'T12:00:00Z'));
 const confirmed=()=>Boolean(profile.confirmed&&E.validDate(profile.birthDate)&&profile.birthDate<=E.indiaDate());
 const birth=()=>confirmed()?profile.birthDate:E.PLANNED_BIRTH;
 function node(tag,className,text){const el=document.createElement(tag);if(className)el.className=className;if(text!==undefined)el.textContent=text;return el;}
 function renderHeader(){
  $('deliveryTitle').textContent=profile.name||F.DEFAULT_PROFILE.name;
  $('deliveryDescription').textContent='Born '+fmt(birth())+' · '+(profile.birthplace||F.DEFAULT_PROFILE.birthplace);
  $('familyLocation').textContent='Now growing in '+(profile.location||F.DEFAULT_PROFILE.location);
  const age=E.ageAt(birth(),E.indiaDate());$('familyAge').textContent=age?Math.floor(age.days/7)+' weeks'+(age.days%7?' & '+age.days%7+' days':''):'Our little beginning';
  $('deliveryStatus').textContent='Birth confirmed by family';
  $('scheduleBasis').textContent='First primary visit: 16 December 2026, six days after the standard six-week date. Later primary dates are provisional, at four-week steps. Confirm catch-up timing and products with the ANM / paediatrician. Administered doses only change when you explicitly confirm them.';
  $('birthRecordStatus').textContent='Family-confirmed birthday: '+fmt(birth())+'. Exact birth time and weight remain blank unless supplied.';
  $('editPlan').hidden=true;if(document.activeElement?.closest('#birthForm')===null)$('birthEdit').open=false;$('vaccinePlan').value='uip';
  $('vaccinePlanDescription').textContent='Andhra Pradesh Government UIP · provisional family catch-up plan';
  $('exportPrivate').disabled=false;$('jeOption').checked=Boolean(profile.je);$('privateCalendar').checked=Boolean(profile.includePrivateCalendar);$('actualBirthDate').max=E.indiaDate();
  const facts=document.querySelector('.family-facts dl');facts.replaceChildren();
  const completed=F.BIRTH_IDS.filter(id=>F.isAdmin(records[id])).length;
  for(const [label,value] of [['Birthday',fmt(birth())],['Born in',profile.birthplace],['Birth vaccines',completed+' of 3 completed · family confirmed'],['Home now',profile.location],['Care programme','Andhra Pradesh Government UIP']]){const row=node('div');row.append(node('dt','',label),node('dd','',value));facts.append(row);}
  const groups=F.build(profile,records);const next=groups.filter(g=>g.programme==='UIP').flatMap(g=>g.entries.filter(e=>e.status!=='Administered'&&(!e.conditional||profile.je)).map(e=>({...e,group:g}))).sort((a,b)=>a.due.localeCompare(b.due))[0];
  const focus=$('nextVisit');focus.replaceChildren();
  if(next){
   const entries=next.group.entries.filter(e=>e.status!=='Administered'&&e.due===next.due&&(!e.conditional||profile.je));
   focus.append(node('span','next-label',next.overdue?'Needs your attention':next.due===E.indiaDate()?'Today’s care':'Coming up next'),node('h2','',next.group.age),node('p','next-date',fmt(next.due)));
   const tags=node('div','vaccine-tags');for(const e of entries)tags.append(node('span','',e.name));focus.append(tags,node('p','next-copy',next.overdue?'No administration is recorded. Contact the ANM to arrange the next visit; the series has not been restarted.':'A little preparation for his next protection. Take the vaccination card and confirm the catch-up plan with the ANM.'));
   const button=node('button','action-btn','Review & record vaccinations');button.type='button';button.dataset.openView='vaccinations';focus.append(button);
  }else focus.append(node('h2','','All listed UIP entries are recorded'),node('p','next-copy','Keep the vaccination card and review future care with the ANM / paediatrician.'));
 }
 function field(form,label,type,value,name){
  const wrap=node('label','record-field');wrap.append(node('span','',label));const input=node(type==='textarea'?'textarea':'input');if(type!=='textarea')input.type=type;else input.rows=3;input.name=name;input.value=value||'';input.maxLength=type==='textarea'?1500:200;wrap.append(input);form.append(wrap);return input;
 }
 function renderVaccines(){
  const groups=F.build(profile,records),entries=groups.filter(g=>g.programme==='UIP').flatMap(g=>g.entries).filter(e=>!e.intervention);
  $('vaccineProgress').textContent=entries.filter(e=>e.status==='Administered').length+' vaccine doses recorded';
  const list=$('vaccineList');list.replaceChildren();let privateHeading=false;
  const shown=filter==='early'?groups.filter(g=>g.programme==='UIP').slice(0,4):groups;
  for(const group of shown){
   const selected=group.entries.filter(e=>filter==='given'?e.status==='Administered':filter==='overdue'?e.overdue:true);if(!selected.length)continue;
   if(group.programme==='IAP discussion'&&!privateHeading){const h=node('div','private-heading');h.id='privatePlan';h.append(node('h2','','Additional IAP vaccine discussions'),node('p','','Separate from government UIP. Dates are discussion targets; confirm the current schedule and product with the paediatrician.'));list.append(h);privateHeading=true;}
   const card=node('section','vaccine-group');const heading=node('div','vaccine-group-heading');const titles=node('div');titles.append(node('span','programme-label',group.programme==='UIP'?'Government UIP':'Private · IAP discussion'),node('h3','',group.age));
   const dueDates=selected.filter(e=>e.status!=='Administered').map(e=>e.due).sort();const date=group.id==='birth'?'At birth':fmt(dueDates[0]||group.start);heading.append(titles,node('span','target-date',date));card.append(heading);
   if(group.end)card.append(node('p','group-window','Age window through '+fmt(group.end)));
   if(group.note)card.append(node('p','group-note',group.note));
   for(const entry of selected){
    const r=entry.record,detail=node('details','dose-record');detail.dataset.dose=entry.id;const summary=node('summary');
    const label=node('span','dose-identity');label.append(node('strong','',entry.name),node('small','',entry.status==='Administered'?(E.validDate(r.date)?'Given '+fmt(r.date):'Completed · exact date to add'):'Target '+fmt(entry.due)+(entry.conditional?' · local confirmation needed':entry.intervention?' · supplement, not a vaccine':'')));
    const states=node('span','dose-states');states.append(node('span','status-badge '+entry.status.toLowerCase(),entry.status));if(entry.overdue)states.append(node('span','status-badge overdue','Overdue'));summary.append(label,states);detail.append(summary);
    const content=node('div','dose-content');
    if(entry.discussion)content.append(node('p','small-note','Discussion only. Do not assume this private vaccine replaces a UIP dose.'));
    if(entry.conditional)content.append(node('p','small-note',profile.je?'Local eligibility confirmed by family; confirm product and dates at the clinic.':'Chittoor is listed in the published AP programme. Please confirm current Irala eligibility with the ANM / PHC.'));
    if(entry.warning)content.append(node('p','planning-note',entry.warning));
    if(entry.status==='Administered')content.append(node('p','record-evidence',r.source||'Family-confirmed record'));
    else content.append(node('p','record-evidence',entry.basedOn+'. Planning minimum: '+fmt(entry.minimum)+'. Product age limits and catch-up eligibility need clinical review.'));
    const form=node('form','dose-form');const statusLabel=node('label','record-field');statusLabel.append(node('span','','Status'));const select=node('select');select.name='status';for(const status of F.STATUSES){const option=node('option','',status);option.value=status;select.append(option);}select.value=entry.status;statusLabel.append(select);form.append(statusLabel);
    const admin=node('div','record-grid');
    const actual=field(admin,'Actual administration date','date',r.date,'date');actual.min=birth();actual.max=E.indiaDate();
    field(admin,entry.intervention?'Recorded supplement name':'Vaccine name as recorded','text',r.name||entry.name,'name');
    const brand=field(admin,'Brand (if known)','text',r.brand,'brand');brand.placeholder='Not supplied';
    const batch=field(admin,'Batch number (if known)','text',r.batch,'batch');batch.placeholder='Not supplied';
    field(admin,'Dose number','text',r.doseNumber||entry.number,'doseNumber');field(admin,'Vaccination centre','text',r.centre,'centre');form.append(admin);
    const reschedule=node('div');const newDate=field(reschedule,'New appointment date','date',r.scheduledDate,'scheduledDate');newDate.min=[entry.minimum,E.indiaDate()].sort().at(-1);form.append(reschedule);
    const note=field(form,'Notes / reason for change','textarea',r.note,'note');
    const confirmation=node('label','check-option');const check=node('input');check.type='checkbox';check.name='confirmed';confirmation.append(check,node('span','','I confirm this dose was actually administered.'));form.append(confirmation);
    const updateFields=()=>{const administered=select.value==='Administered';admin.hidden=!administered;actual.required=administered;confirmation.hidden=!administered;check.required=administered;reschedule.hidden=select.value!=='Rescheduled';newDate.required=!reschedule.hidden;};select.addEventListener('change',updateFields);updateFields();
    const button=node('button','quiet-btn','Save record');button.type='submit';form.append(button);const feedback=node('p','form-feedback');feedback.setAttribute('role','status');form.append(feedback);
    form.addEventListener('submit',event=>{event.preventDefault();try{const values=Object.fromEntries(new FormData(form));values.confirmed=check.checked;const record=F.validateRecord(entry,values,profile);record.history=[...(Array.isArray(r.history)?r.history:[]),{status:entry.status,date:r.date||'',scheduledDate:r.scheduledDate||'',changedAt:new Date().toISOString()}].slice(-100);const next={...records,[entry.id]:record};if(save('mouni_uip_records_v1',next)){records=next;render();notify('Record saved; planning dates recalculated');}else feedback.textContent='Unable to save. Export a backup and check browser storage.';}catch(error){feedback.textContent=error.message;}});
    content.append(form);detail.append(content);card.append(detail);
   }
   list.append(card);
  }
  if(!list.children.length)list.append(node('p','empty-state',filter==='overdue'?'No overdue entries in this view. Planned doses remain planned until administration is confirmed.':'No entries match this view.'));
  if(filter==='early'){const button=node('button','text-btn','Explore the full UIP plan & additional IAP discussions');button.type='button';button.addEventListener('click',()=>{filter='all';renderVaccines();});list.append(button);}
  document.querySelectorAll('[data-filter]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.filter===filter)));
 }
 function renderJourney(){
  const list=$('journeyTimeline');list.replaceChildren();
  const moments=[...F.HISTORY];
  for(const report of care.labs||[])if(E.validDate(report.date)&&report.date<birth())moments.splice(1,0,{...report,title:report.title||'A report from our pregnancy',note:[report.value,report.note].filter(Boolean).join(' · '),source:report.source||'Family-entered report note',kind:'reference'});
  for(const moment of care.journey||[])moments.push({...moment,source:'A memory saved by the family',kind:'memory',custom:true});
  for(const moment of moments){const item=node('li','journey-moment '+moment.kind);item.append(node('p','moment-date',moment.date?fmt(moment.date):moment.period),node('h3','',moment.title),node('p','moment-note',moment.note),node('small','moment-source',moment.source));if(moment.custom){const remove=node('button','text-btn','Remove memory');remove.type='button';remove.addEventListener('click',()=>{const next={...care,journey:(care.journey||[]).filter(x=>x.id!==moment.id)};if(save('mouni_discharge_care_v1',next)){care=next;renderJourney();}});item.append(remove);}list.append(item);}
 }
 function renderVisits(){
  const list=$('careVisits');if(!list)return;list.replaceChildren();
  list.closest('section').hidden=Array.isArray(care.appointments)&&care.appointments.length>0;
  if(list.closest('section').hidden)return;
  for(const visit of E.ranges(birth(),E.VISITS)){
   const row=node('div','visit-row');row.append(node('strong','',visit.age),node('p','',(confirmed()?'':'Provisional · ')+fmt(visit.start)+(visit.end?' – '+fmt(visit.end):'')),node('p','',visit.note));list.append(row);
  }
 }
 function renderPrep(){
  const list=$('prepList');list.replaceChildren();
  for(const [id,text] of prepItems){
   const label=node('label','prep-item'+(prep.includes(id)?' done':'')),check=node('input');check.type='checkbox';check.checked=prep.includes(id);label.append(check,node('span','',text));list.append(label);
   check.addEventListener('change',()=>{const next=check.checked?[...new Set([...prep,id])]:prep.filter(x=>x!==id);if(save('mouni_birth_prep_v1',next)){prep=next;renderPrep();}});
  }
 }
 let remoteRenderPending=false;
 function loadSharedState(){profile=read('mouni_baby_profile_v1',profile);records=read('mouni_uip_records_v1',records);care=read('mouni_discharge_care_v1',care);actions=read('mouni_care_actions_v1',actions);doseLog=read('mouni_dose_log_v1',doseLog);prep=read('mouni_birth_prep_v1',prep);}
 function refreshShared(){loadSharedState();if(document.activeElement?.matches('input,textarea,select')){remoteRenderPending=true;return;}remoteRenderPending=false;render();}
 window.addEventListener('family:remote-change',refreshShared);
 window.addEventListener('family:preferences-change',()=>renderMedicines());
 document.addEventListener('focusout',()=>setTimeout(()=>{if(remoteRenderPending&&!document.activeElement?.matches('input,textarea,select'))refreshShared();},0));
 function render(){renderHeader();renderVaccines();renderVisits();renderDischarge();renderMedicines();renderGrowth();renderJourney();renderVisitHistory();}
 function rows(section,items){
  const list=$(section);list.replaceChildren();
  for(const item of Array.isArray(items)?items:[]){
   const row=node('div','visit-row');row.append(node('strong','',item.title||item.label||''));
   if(item.value)row.append(node('p','',item.value));
   if(item.note)row.append(node('p','',item.note));
   if(item.date)row.append(node('small','source-note','Report date: '+fmt(item.date)));
   if(item.source)row.append(node('small','source-note','Source: '+item.source));
   list.append(row);
  }
 }
 function renderDischarge(){
  const list=$('nextActions');list.replaceChildren();$('otherActions').replaceChildren();
  if(!Array.isArray(care.tasks)||!care.tasks.length)list.append(node('p','small-note','Import your private discharge record to load the doctor’s follow-ups and pending actions.'));
  for(const [taskIndex,item] of (care.tasks||[]).entries()){
   const label=node('label','action-item'+(actions[item.id]?' done':'')),check=node('input');check.type='checkbox';check.checked=!!actions[item.id];
   const text=node('span');text.append(node('strong','',item.title),node('small','',item.note));if(item.source)text.append(node('small','source-note','Source: '+item.source));label.append(check,text);(taskIndex<2?list:$('otherActions')).append(label);
   check.addEventListener('change',()=>{const next={...actions,[item.id]:check.checked};if(save('mouni_care_actions_v1',next)){actions=next;renderDischarge();}});
  }
  const visits=(care.visitHistory||[]).filter(v=>E.validDate(v.date)).sort((a,b)=>b.date.localeCompare(a.date));
  $('followupStatus').textContent=visits[0]?visits[0].note:'No further check-up date is confirmed. Contact the clinic to check when Vedansh and Mouni should next be reviewed.';
  const appointments=$('documentAppointments');appointments.replaceChildren();
  for(const item of [...(care.appointments||[])].sort((a,b)=>a.date.localeCompare(b.date))){
   const row=node('article','appointment-row');row.append(node('span','appointment-date',fmt(item.date)+(item.windowEnd?' – '+fmt(item.windowEnd):'')),node('h3','',item.title),node('small','appointment-kind',item.confirmed?'Date documented · book a time':'Planning target · confirm date'),node('p','',item.windowEnd?'Confirm the date within this planning window.':'Book the time with the clinic.'));const detail=node('details');detail.append(node('summary','','Visit details & reminders'),node('p','',item.note),node('small','source-note','Source: '+item.source),node('small','source-note','Advance alerts at 9 AM IST: '+E.reminderDates(item.date).map(fmt).join(' · ')+'. Past dates cannot notify retroactively.'));row.append(detail);appointments.append(row);
  }
  rows('dailyDischargeCare',care.dailyCare);rows('privateFacts',care.facts);rows('privatePrescriptions',care.prescriptions);rows('privateLabs',care.labs);rows('privateUrgent',care.urgentSigns);
  const contacts=$('privateContacts');contacts.replaceChildren();
  for(const contact of care.contacts||[]){const row=node('p','contact-row');row.append(node('strong','',contact.name+' '));for(const number of [contact.phone,contact.alternate].filter(Boolean)){const link=node('a','',number);link.href='tel:'+String(number).replace(/[^+0-9]/g,'');row.append(link,document.createTextNode(' '));}contacts.append(row);}
 }
 function renderVisitHistory(){
  const list=$('visitHistory');list.replaceChildren();
  const visits=(care.visitHistory||[]).filter(v=>E.validDate(v.date)).sort((a,b)=>b.date.localeCompare(a.date));
  $('recentVisitSummary').textContent=visits[0]?fmt(visits[0].date)+' · '+visits[0].title+' · '+visits[0].status:'No visit is recorded yet.';
  for(const item of visits){const row=node('article','appointment-row');row.append(node('span','appointment-date',fmt(item.date)+' · '+item.status),node('h3','',item.title),node('p','',item.note),node('small','source-note',item.source));list.append(row);}
 }
 function renderMedicines(){
  const today=E.indiaDate(),selected=scheduleDay;$('medicineDay').textContent=(selected===today?'Today · ':'')+fmt(selected)+' · India time';$('scheduleDate').value=selected;
  const list=$('medicineList');list.replaceChildren();
  const slots=E.medicationSlots(window.FamilyNotificationPlan.toCare(care,read('vedansh_reminder_preferences_v1',{})),selected);
  $('doseProgress').textContent=slots.filter(m=>doseLog[m.key]).length+' / '+slots.length+' done';
  if(!slots.length)list.append(node('p','small-note','No active entries for this date. Check course dates below, or import your private record if it is not loaded.'));
  for(const m of slots){
   const label=node('label','action-item'+(doseLog[m.key]?' done':'')),check=node('input');check.type='checkbox';check.checked=!!doseLog[m.key];check.disabled=selected>today;
   const text=node('span');text.append(node('strong','',m.time+' · '+m.title),node('small','',m.dose+' · '+(m.shortNote||m.note)));label.append(check,text);list.append(label);
   check.addEventListener('change',()=>{const next={...doseLog,[m.key]:check.checked};if(save('mouni_dose_log_v1',next)){doseLog=next;renderMedicines();}});
  }
  for(const m of care.medications||[])if(!m.enabled)list.append(node('p','planning-note',m.title+' · Pending verification: '+m.note));
  const settings=$('medicineSettings');settings.replaceChildren();
  for(const m of E.scheduledItems(care)){
   const row=node('div','visit-row');row.append(node('strong','',m.title),node('p','',fmt(m.start)+(m.end?' – '+fmt(m.end):' · daily, ongoing')+' · '+(m.enabled?'Scheduled':'Pending verification — no intake alarms')),node('p','',m.note));
   if(m.enabled)for(const [i,time] of m.times.entries()){
    const label=node('label','reminder-time','Reminder '+(i+1)+' '),input=node('input');input.type='time';input.value=time;input.required=true;input.setAttribute('aria-label',m.title+' reminder '+(i+1));label.append(input);row.append(label);
    input.addEventListener('change',()=>{if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(input.value)){input.value=time;return;}const next=JSON.parse(JSON.stringify(care));next[m.category].find(x=>x.id===m.id).times[i]=input.value;if(save('mouni_discharge_care_v1',next)){care=next;renderMedicines();notify('Time saved. Replace your calendar import to update phone alerts.');}});
   }
   settings.append(row);
  }
 }
 function renderGrowth(){
  const today=E.indiaDate(),age=confirmed()?E.ageAt(birth(),today):null,selector=$('guideMonth');
  $('babyAge').textContent=age?(age.months?age.months+' month'+(age.months===1?'':'s')+' · ':'')+age.days+' days since birth · '+fmt(today):'Confirm the birth date to personalise age and dates.';
  if(!selector.options.length)for(const g of E.DEVELOPMENT){const option=node('option','',g.month===0?'Newborn · first weeks':g.month+' month'+(g.month===1?'':'s'));option.value=g.month;selector.append(option);}
  const month=guideMonth===null?(age?Math.min(age.months,12):0):guideMonth;selector.value=month;
  const g=E.DEVELOPMENT[month],article=$('developmentGuide');article.replaceChildren();
  article.append(node('h3','',g.title));
  if(age)article.append(node('p','guide-date',month===0?'First weeks from '+fmt(birth()):(month<age.months?'Reached ':month===age.months?'Current chapter · ':'Looking ahead · ')+fmt(E.addMonths(birth(),month))));
  article.append(node('p','',g.development));
  if(month===0&&age){const week=age.days<7?'First week: keep feeding, warmth and the discharge follow-up plan at the centre.':age.days<14?'Second week: bring feeding, weight and recovery questions to the arranged review.':'Later newborn weeks: keep responding to his cues and follow the care team’s review plan.';article.append(node('p','newborn-focus',week));}
  const list=node('ul','guide-tips');for(const tip of g.tips)list.append(node('li','',tip));article.append(list);
  const links=node('p','guide-sources');for(const [label,url] of g.sources){const link=node('a','',label);link.href=url;link.target='_blank';link.rel='noopener';links.append(link,document.createTextNode(' '));}article.append(links);
  if(age&&age.months>12)article.append(node('p','small-note','This guide covers the first year. Use the CDC source for later-age checklists and discuss development with the pediatrician.'));
  const number=Math.floor(Date.parse(today+'T12:00:00Z')/86400000);$('dailyEncouragement').textContent=E.ENCOURAGEMENT[number%E.ENCOURAGEMENT.length];
 }
 $('scheduleDate').addEventListener('change',()=>{const day=$('scheduleDate').value;if(!E.validDate(day)){$('scheduleDate').value=scheduleDay;return;}scheduleDay=day;renderMedicines();});
 $('previousDay').addEventListener('click',()=>{scheduleDay=E.addDays(scheduleDay,-1);renderMedicines();});
 $('nextDay').addEventListener('click',()=>{scheduleDay=E.addDays(scheduleDay,1);renderMedicines();});
 $('scheduleToday').addEventListener('click',()=>{scheduleDay=E.indiaDate();renderMedicines();});
 $('guideMonth').addEventListener('change',()=>{guideMonth=Number($('guideMonth').value);renderGrowth();});
 $('currentGuide').addEventListener('click',()=>{guideMonth=null;renderGrowth();});
 function importRecord(text){
  try{
   if(text.length>1000000)throw new Error('The care record is too large. Use the prepared JSON file, not a PDF.');
   const data=E.validateImport(JSON.parse(text));
   const merged={...records,...data.records};
   const batch={'mouni_baby_profile_v1':data.profile,'mouni_uip_records_v1':merged,'mouni_discharge_care_v1':data.care};
   const before={};
   try{for(const key of Object.keys(batch)){before[key]=localStorage.getItem(key);localStorage.setItem(key,JSON.stringify(batch[key]));}}
   catch(error){for(const key of Object.keys(before)){if(before[key]===null)localStorage.removeItem(key);else localStorage.setItem(key,before[key]);}throw new Error('Browser storage is unavailable. No care record was imported.');}
   for(const [key,value] of Object.entries(batch))window.dispatchEvent(new CustomEvent('family:local-change',{detail:{key,before:before[key]?JSON.parse(before[key]):null,data:value}}));
   profile=F.seed(data.profile,merged).profile;records=merged;care=F.seedCare(data.care);
   $('actualBirthDate').value=profile.birthDate;$('actualBirthTime').value=profile.birthTime||'';$('birthWeight').value=profile.weight||'';$('hospitalName').value=profile.hospital||'';
   render();$('importFeedback').textContent='Imported on this device. Export a private backup to keep another copy.';$('careRecordText').value='';$('babyName').value=profile.name;$('birthplace').value=profile.birthplace;$('homeLocation').value=profile.location;notify('Private record imported');
  }catch(error){$('importFeedback').textContent='Import failed: '+error.message;}
 }
 $('careRecordInput').addEventListener('change',async event=>{const file=event.target.files[0];if(file){try{importRecord(await file.text());}catch{$('importFeedback').textContent='Unable to read this file.';}event.target.value='';}});
 $('pasteCareForm').addEventListener('submit',event=>{event.preventDefault();importRecord($('careRecordText').value);});
 $('vaccinePlan').addEventListener('change',()=>{const next={...profile,plan:$('vaccinePlan').value};if(save('mouni_baby_profile_v1',next)){profile=next;render();}});
 $('exportPrivate').addEventListener('click',()=>{
  const data={schema:'mouni-family-care/v1',profile:{...profile,plan:plan()},records,care};
  const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));const link=node('a');link.href=url;link.download='family-care-record.private.json';document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
 });
 $('birthForm').addEventListener('submit',event=>{
  event.preventDefault();const date=$('actualBirthDate').value;
  if(!E.validDate(date)||date>E.indiaDate()){$('birthRecordStatus').textContent='Use the actual birth date, today or earlier, after delivery.';return;}
  // A date correction must not leave an earlier administration date before birth.
  if(Object.values(records).some(record=>F.isAdmin(record)&&E.validDate(record.date)&&record.date<date)){$('birthRecordStatus').textContent='Some vaccine dates are earlier than this birth date. Correct those recorded dates before changing the birth date.';return;}
  const next={...profile,birthDate:date,birthTime:$('actualBirthTime').value,plan:plan(),confirmed:true,name:$('babyName').value.trim(),birthplace:$('birthplace').value.trim(),location:$('homeLocation').value.trim(),weight:$('birthWeight').value,hospital:$('hospitalName').value.trim()};
  if(save('mouni_baby_profile_v1',next)){profile=next;render();notify('Birth record saved; schedule updated');}
 });
 $('editPlan').addEventListener('click',()=>{const next={...profile,confirmed:false};if(save('mouni_baby_profile_v1',next)){profile=next;render();notify('Using provisional dates');}});
 $('jeOption').addEventListener('change',()=>{const next={...profile,je:$('jeOption').checked};if(save('mouni_baby_profile_v1',next)){profile=next;render();}});
 document.querySelectorAll('[data-filter]').forEach(button=>button.addEventListener('click',()=>{filter=button.dataset.filter;renderVaccines();}));
 $('downloadCalendar').addEventListener('click',()=>{
  try{
   const data=F.calendar(new Date(),{...profile,plan:plan()},window.FamilyNotificationPlan.toCare(care,read('vedansh_reminder_preferences_v1',{})),records),url=URL.createObjectURL(new Blob([data],{type:'text/calendar;charset=utf-8'}));
   const link=node('a');link.href=url;link.download='vedansh-care-plan.ics';link.hidden=true;document.body.append(link);try{link.click();}finally{link.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);}
   $('calendarFeedback').textContent=confirmed()?'Saved appointments, advance alerts, vaccines and active medicine reminders. Import on a laptop, then sync to Android and check event notifications.':'Saved with provisional baby-care dates based on 29 October. Confirm the actual birth date and replace this import after delivery.';
  }catch(error){$('calendarFeedback').textContent='Unable to create the calendar. '+error.message;}
 });
 let dark=read('mouni_baby_dark',false);
 function setTheme(){document.documentElement.dataset.theme=dark?'dark':'light';$('themeToggle').setAttribute('aria-label',dark?'Switch to light theme':'Switch to dark theme');}
 $('themeToggle').addEventListener('click',()=>{dark=!dark;save('mouni_baby_dark',dark);setTheme();});setTheme();
 if(E.validDate(profile.birthDate))$('actualBirthDate').value=profile.birthDate;
 $('actualBirthTime').value=typeof profile.birthTime==='string'?profile.birthTime:'';
 $('birthWeight').value=typeof profile.weight==='string'?profile.weight:'';
 $('hospitalName').value=typeof profile.hospital==='string'?profile.hospital:'';
 $('babyName').value=profile.name;$('birthplace').value=profile.birthplace;$('homeLocation').value=profile.location;
 const legacy=read('checkedVaccines',[]);
 if(Array.isArray(legacy)&&legacy.length){
  $('olderRecords').hidden=false;for(const id of legacy)$('legacyVaccineList').append(node('li','',String(id)));
 }

 const viewOrder=['care','vaccinations','journey','records'],viewScroll=new Map();
 let activeView=null,viewAnimation=null;
 const motionReduced=window.matchMedia('(prefers-reduced-motion: reduce)');
 let keyboardNavigation=false;
 document.addEventListener('keydown',event=>{if(['Tab','Enter',' ','ArrowLeft','ArrowRight'].includes(event.key)){keyboardNavigation=true;document.documentElement.dataset.motion='instant';}});
 document.addEventListener('pointerdown',()=>{keyboardNavigation=false;delete document.documentElement.dataset.motion;},{passive:true});
 motionReduced.addEventListener?.('change',event=>{if(event.matches)viewAnimation?.cancel();});
 function showView(view,focus=false,animate=false){
  if(!viewOrder.includes(view))view='care';
  if(view===activeView)return;
  if(activeView)viewScroll.set(activeView,window.scrollY);
  viewAnimation?.cancel();
  document.querySelectorAll('[data-page]').forEach(el=>el.hidden=el.dataset.page!==view);
  document.querySelectorAll('[data-view]').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.view===view)));
  const nav=document.querySelector('.family-nav');nav.style.setProperty('--nav-index',viewOrder.indexOf(view));
  const incoming=document.querySelector('[data-page="'+view+'"]');
  if(animate&&!motionReduced.matches&&!keyboardNavigation&&incoming?.animate){
   viewAnimation=incoming.animate([{opacity:.55,transform:'translateY(7px)'},{opacity:1,transform:'translateY(0)'}],{duration:230,easing:'cubic-bezier(.22,1,.36,1)'});
  }
  activeView=view;
  if(focus){history.pushState(null,'','#'+view);$('main').focus({preventScroll:true});window.scrollTo({top:viewScroll.get(view)||0,behavior:'instant'});}
 }
 document.addEventListener('click',event=>{const button=event.target.closest('[data-view],[data-open-view]');if(button){event.preventDefault();showView(button.dataset.view||button.dataset.openView,true,event.detail!==0);}});
 document.addEventListener('toggle',event=>{
  if(!event.target.open||motionReduced.matches||keyboardNavigation)return;
  const content=event.target.querySelector('.dose-content')||[...event.target.children].find(child=>child.tagName!=='SUMMARY');
  content?.animate?.([{opacity:.35,transform:'translateY(-3px)'},{opacity:1,transform:'translateY(0)'}],{duration:180,easing:'cubic-bezier(.22,1,.36,1)'});
 },true);
 window.addEventListener('hashchange',()=>showView(location.hash.slice(1)));
 $('privateCalendar').addEventListener('change',()=>{const next={...profile,includePrivateCalendar:$('privateCalendar').checked};if(save('mouni_baby_profile_v1',next)){profile=next;notify('Calendar preference saved');}});
 $('memoryDate').max=E.indiaDate();$('labDate').max=E.indiaDate();
 $('memoryForm').addEventListener('submit',event=>{event.preventDefault();const date=$('memoryDate').value;if(!E.validDate(date)||date>E.indiaDate()){$('memoryFeedback').textContent='Choose an actual memory date, today or earlier.';return;}const moment={id:'memory-'+Date.now(),date,title:$('memoryTitle').value.trim(),note:$('memoryNote').value.trim()};const next={...care,journey:[...(care.journey||[]),moment]};if(save('mouni_discharge_care_v1',next)){care=next;renderJourney();$('memoryForm').reset();$('memoryFeedback').textContent='Saved in your family journey. Include it in your next private backup.';}});
 $('labForm').addEventListener('submit',event=>{event.preventDefault();const date=$('labDate').value;if(!E.validDate(date)||date>E.indiaDate()){$('labFeedback').textContent='Choose the actual report date, today or earlier.';return;}const report={title:$('labTitle').value.trim(),date,value:$('labValue').value.trim(),source:'Family-entered report transcription'};const next={...care,labs:[...(care.labs||[]),report]};if(save('mouni_discharge_care_v1',next)){care=next;render();$('labForm').reset();$('labFeedback').textContent='Report note saved below, under discharge instructions and lab notes.';}});
 const links=$('referenceLinks');for(const [label,url] of [['Andhra Pradesh programme & JE districts',F.SOURCES.ap],['Government UIP schedule',F.SOURCES.uip],['fIPV-3 national update',F.SOURCES.ipv],['Intervals & interrupted series',F.SOURCES.intervals],['PCV programme intervals',F.SOURCES.pcv],['Routine immunisation manual',F.SOURCES.manual],['IAP-ACVIP 2025 timetable (2026 publication)',F.SOURCES.iap]]){const link=node('a','',label);link.href=url;link.target='_blank';link.rel='noopener';links.append(link);}
 showView(location.hash.slice(1));
 render();renderPrep();
 let lastDay=E.indiaDate();setInterval(()=>{renderHeader();const day=E.indiaDate();if(day!==lastDay){if(scheduleDay===lastDay)scheduleDay=day;lastDay=day;render();}},60000);
 if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});
})();
// Original Krishna-inspired pentatonic bansuri melody, above a soft tonic drone.
// Synthesized locally so music also works offline, without streaming requests.
(() => {
  document.addEventListener('DOMContentLoaded', () => {
    const button = document.getElementById('musicToggle');
    const slider = document.getElementById('musicVolume');
    const status = document.getElementById('musicStatus');
    const read = (key, fallback) => {try {return localStorage.getItem(key) ?? fallback;} catch {return fallback;}};
    const save = (key, value) => {try {localStorage.setItem(key, value);} catch { /* Private storage may be unavailable. */ }};
    let wanted = false; // Music starts only when Play is pressed.
    const savedVolume = Number(read('mouniMusicVolume', '25'));
    slider.value = Number.isFinite(savedVolume) ? Math.max(0, Math.min(100, savedVolume)) : 25;
    let context, master, reverb, fluteWave, breathBuffer, timer, nextNote = 0, nextDrone = 0, step = 0, starting = false;
    // Slow, spacious phrases with breaths and an unhurried return to the tonic.
    const beat = 60 / 46;
    const melody = [[74,2],[76,1],[78,2],[81,2],[78,1],[76,2],[74,3],[null,1],
      [78,2],[81,1],[83,2],[81,2],[78,2],[76,1],[74,3],[null,2],
      [76,2],[78,1],[81,2],[78,1],[76,2],[74,2],[71,2],[69,3],[null,1],
      [69,2],[71,1],[74,2],[76,2],[78,2],[76,1],[74,4],[null,2]];
    const frequency = midi => 440 * Math.pow(2, (midi - 69) / 12);
    function paint() {
      const playing = wanted && context?.state === 'running' && !document.hidden;
      button.setAttribute('aria-pressed', String(Boolean(playing)));
      button.textContent = playing ? 'Pause music' : 'Play music';
      button.setAttribute('aria-label', playing ? 'Pause Krishna-inspired flute music' : 'Play Krishna-inspired flute music');
      status.textContent = playing ? 'Gentle bansuri · playing softly' : !wanted ? 'Music paused' : document.hidden ? 'Paused while you’re away' : 'Gentle bansuri · tap to begin';
    }
    function voice(midi, time, duration, level, flute) {
      const oscillator = context.createOscillator();
      const envelope = context.createGain();
      if (flute) oscillator.setPeriodicWave(fluteWave); else oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(frequency(midi) * (flute ? .995 : 1), time);
      oscillator.frequency.exponentialRampToValueAtTime(frequency(midi), time + .14);
      envelope.gain.setValueAtTime(0, time);
      envelope.gain.linearRampToValueAtTime(level, time + (flute ? .22 : 2));
      envelope.gain.linearRampToValueAtTime(level * .85, time + duration * .65);
      envelope.gain.exponentialRampToValueAtTime(.0001, time + duration);
      oscillator.connect(envelope);
      envelope.connect(master);
      envelope.connect(reverb);
      const nodes = [oscillator, envelope];
      const sources = [oscillator];
      if (flute) {
        const vibrato = context.createOscillator();
        const depth = context.createGain();
        vibrato.frequency.value = 4.6;
        depth.gain.setValueAtTime(0, time);
        depth.gain.linearRampToValueAtTime(7, time + Math.min(.8, duration / 2));
        vibrato.connect(depth);depth.connect(oscillator.detune);
        const breath = context.createBufferSource();
        breath.buffer = breathBuffer;breath.loop = true;
        const breathFilter = context.createBiquadFilter();
        breathFilter.type = 'bandpass';breathFilter.frequency.value = 1300;breathFilter.Q.value = .7;
        const breathGain = context.createGain();breathGain.gain.value = .045;
        breath.connect(breathFilter);breathFilter.connect(breathGain);breathGain.connect(envelope);
        nodes.push(vibrato, depth, breath, breathFilter, breathGain);
        sources.push(vibrato, breath);
      }
      sources.forEach(source => {source.start(time);source.stop(time + duration + .1);});
      oscillator.onended = () => nodes.forEach(node => node.disconnect());
    }
    function schedule() {
      if (!wanted || document.hidden || context.state !== 'running') return;
      if (nextNote < context.currentTime) nextNote = context.currentTime + .1;
      if (nextDrone < context.currentTime) nextDrone = context.currentTime + .1;
      while (nextDrone < context.currentTime + 4) {
        voice(50, nextDrone, 17, .05, false);
        voice(57, nextDrone, 17, .025, false);
        nextDrone += 14;
      }
      while (nextNote < context.currentTime + 4) {
        const [note, beats] = melody[step % melody.length];
        const duration = beats * beat;
        if (note !== null) voice(note, nextNote, duration * .94, .26, true);
        nextNote += duration;
        step++;
      }
    }
    async function start() {
      if (!wanted || document.hidden) return;
      if (starting) {context?.resume().catch(() => {});return;}
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) {status.textContent = 'Music is unavailable in this browser';button.disabled = true;return;}
      starting = true;
      try {
        if (!context) {
          context = new Audio();
          master = context.createGain();
          master.gain.value = Number(slider.value) / 100 * .6;
          master.connect(context.destination);
          // Airy flute harmonics and a short, quiet room reverb.
          fluteWave = context.createPeriodicWave(new Float32Array(5), new Float32Array([0,1,.2,.07,.015]));
          breathBuffer = context.createBuffer(1, context.sampleRate, context.sampleRate);
          const breathSamples = breathBuffer.getChannelData(0);
          for (let i = 0; i < breathSamples.length; i++) breathSamples[i] = Math.random() * 2 - 1;
          reverb = context.createConvolver();
          const impulse = context.createBuffer(2, context.sampleRate * 2, context.sampleRate);
          for (let channel = 0; channel < 2; channel++) {
            const samples = impulse.getChannelData(channel);
            for (let i = 0; i < samples.length; i++) samples[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / samples.length, 3);
          }
          reverb.buffer = impulse;
          const wet = context.createGain();wet.gain.value = .16;
          reverb.connect(wet);wet.connect(master);
          nextNote = nextDrone = context.currentTime + .15;
          context.addEventListener('statechange', paint);
        }
        await context.resume();
        if (!wanted || document.hidden) {await context.suspend();return;}
        clearInterval(timer);
        schedule();
        timer = setInterval(schedule, 1000);
      } catch {status.textContent = 'Tap Play music to start';}
      finally {starting = false;paint();}
    }
    function pause() {
      clearInterval(timer);
      if (context?.state === 'running') context.suspend().catch(() => {});
      paint();
    }
    button.addEventListener('click', () => {
      wanted = !(wanted && context?.state === 'running');
      save('mouniMusicEnabled', String(wanted));
      if (wanted) start(); else pause();
      paint();
    });
    slider.addEventListener('input', () => {
      save('mouniMusicVolume', slider.value);
      if (master) master.gain.setTargetAtTime(Number(slider.value) / 100 * .6, context.currentTime, .15);
    });
    document.addEventListener('visibilitychange', () => {if (document.hidden) pause();else if (context && wanted) start();});
    window.addEventListener('pagehide', pause);
    window.addEventListener('pageshow', () => {if (context && wanted) start();});
    paint();
    // Autoplay succeeds only where the browser already grants permission.

  });
})();
