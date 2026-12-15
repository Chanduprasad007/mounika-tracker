/* Family-confirmed facts + a transparent, provisional catch-up planner. */
(function(root){
 'use strict';
 const E=typeof module!=='undefined'&&module.exports?require('./reminders.js'):root.BabyCare;
 const SOURCES={
  ap:'https://s3.ap-south-1.amazonaws.com/apfinance.gov.in/uploads/index-docs/AP_Socio_Economic_Survey_2024_25.pdf#page=215',
  uip:'https://www.pib.gov.in/PressNoteDetails.aspx?ModuleId=3&NoteId=157836&lang=1&reg=3',
  ipv:'https://www.pib.gov.in/PressReleasePage.aspx?PRID=1990674',
  intervals:'https://www.nhm.gov.in/New_Updates_2018/NHM_Components/Immunization/Guildelines_for_immunization/FAQ_on_Immunization_for_Health_Workers-English.pdf#page=29',
  iap:'https://www.indianpediatrics.net/may2026/311.pdf',
  pcv:'https://www.mohfw.gov.in/sites/default/files/PCV_Operational%20Guidelines_Jan%20%202021.pdf#page=47',
  manual:'https://www.mohfw.gov.in/sites/default/files/Routine%20Immunization%20Manual%20For%20Health%20Workers.pdf'
 };
 const DEFAULT_PROFILE={name:'Vedansh Arya Thota',birthDate:'2026-10-29',confirmed:true,sex:'Male',hospital:'Motherhood Hospital, Bangalore',birthplace:'Bangalore, Karnataka',location:'Irala, Chittoor district, Andhra Pradesh',plan:'uip',familyPlanVersion:1};
 const RECENT_VISIT={id:'chittoor-2026-12-12',date:'2026-12-12',title:'Chittoor doctor visit · Vedansh & Mouni',status:'Completed',note:'Family reports that both Vedansh and Mouni were reviewed and everything is fine. No further check-up date has been confirmed.',source:'Family update · Saturday interpreted as 12 December 2026; date can be corrected',nextVisitConfirmed:false};
 function seedCare(care={}){
  const value=care&&typeof care==='object'&&!Array.isArray(care)?care:{};
  const visits=Array.isArray(value.visitHistory)?value.visitHistory:[];
  return {...value,visitHistory:visits.some(v=>v.id===RECENT_VISIT.id)?visits:[...visits,{...RECENT_VISIT}]};
 }
 const BIRTH_IDS=['bcg','opv0','hepb-birth'];
 const STATUSES=['Planned','Administered','Missed','Rescheduled'];
 const HISTORY=[
  {id:'waiting',period:'Before October 2026',title:'A little life, already loved',note:'Mouni and Chandu’s pregnancy care tracker held daily routines and preparations for their baby. Earlier scans and test results are not available in this folder.',source:'Earlier tracker screenshots',kind:'memory'},
  {id:'october-care',date:'2026-10-14',title:'The final weeks of waiting',note:'An earlier tracker screenshot records a doctor’s update dated 14 October and short courses labelled Duvadilon 10 mg, Pan 40 and Susten SR 200. These are historical prescription references, not active medicine reminders or confirmation that doses were taken.',source:'prescription-october-preview.png',kind:'reference'},
  {id:'scan-plan',period:'Before 28 October 2026',title:'One more look, before hello',note:'The October tracker mentions a scan to be suggested before 28 October. The scan report and completion date have not been supplied.',source:'Earlier tracker screenshot · planned scan only',kind:'planned'},
  {id:'birth',date:'2026-10-29',title:'Hello, Vedansh Arya',note:'Vedansh Arya Thota was born in Bangalore, Karnataka. A new chapter began for Mouni and Chandu.',source:'Birth date and birthplace confirmed by family',kind:'birth'},
  {id:'first-protection',period:'At birth',title:'His first little shield',note:'BCG, OPV-0 and hepatitis B birth vaccines were administered at Motherhood Hospital, Bangalore. The family confirmed completion; exact administration dates, brands and batches are still to be added.',source:'Family-confirmed vaccination history',kind:'confirmed'},
  {id:'home',period:'Now, in Irala',title:'Growing into home',note:'The family’s current location is Irala, Chittoor district, Andhra Pradesh. Vedansh’s care plan now follows the Andhra Pradesh Government UIP.',source:'Current location and plan supplied by family',kind:'memory'},
  {id:'chittoor-review',date:'2026-12-12',title:'A reassuring check-in',note:'Vedansh and Mouni visited the doctor in Chittoor on Saturday. The family reports that everything is fine. The next check-up date is not yet confirmed.',source:'Family update · Saturday interpreted as 12 December 2026',kind:'confirmed'}
 ];
 function isAdmin(r){return !!r&&(r.status?r.status==='Administered':E.validDate(r.date));}
 function seed(profile={},records={}){
  const first=profile.familyPlanVersion!==1;
  const p=first?{...profile,...DEFAULT_PROFILE}:{...DEFAULT_PROFILE,...profile,plan:'uip'};
  const next={};
  for(const [id,r] of Object.entries(records))if(r&&typeof r==='object')next[id]={...r,status:r.status|| (E.validDate(r.date)?'Administered':'Planned')};
  if(first)for(const id of BIRTH_IDS)if(!next[id]||!isAdmin(next[id]))next[id]={...next[id],status:'Administered',date:'',confirmed:true,centre:DEFAULT_PROFILE.hospital,source:'Family confirmed birth vaccines completed; exact date not supplied',brand:'',batch:'',doseNumber:'Birth'};
  return {profile:p,records:next};
 }
 function build(profile=DEFAULT_PROFILE,records={},today=E.indiaDate()){
  const birth=profile.birthDate;
  const groups=E.schedule(birth,true,'uip').map(g=>({...g,programme:'UIP',entries:g.doses.map(([id,name,conditional])=>({id,name,conditional:!!conditional,programme:'UIP',number:id==='bcg'?'Single':id.includes('booster')?'Booster':id.match(/(\d)$/)?.[1]||'Birth'}))}));
  const custom={ '6w':48,'10w':76,'14w':104 };
  for(const g of groups){
   if(custom[g.id]!==undefined){g.start=E.addDays(birth,custom[g.id]);g.end=null;g.age={'6w':'First visit · about 7 weeks','10w':'Second visit · about 11 weeks','14w':'Third visit · about 15 weeks'}[g.id];g.note='Family’s provisional catch-up dates. Confirm timing, products and age limits with the ANM / paediatrician.';}
   if(g.id==='birth')g.note='Completed, as confirmed by family. Exact administration dates, brand and batch details have not been supplied.';
   if(g.id==='9m'){g.age='9–12 months';g.entries.push({id:'vitamin-a1',name:'Vitamin A · first dose',number:'1',programme:'Child health',intervention:true});g.note='Includes fIPV-3 from the national update. Vitamin A is a child-health supplement, not a vaccine. JE depends on local eligibility.';}
   if(g.id==='16m'){g.entries.push({id:'vitamin-a2',name:'Vitamin A · next dose',number:'2',programme:'Child health',intervention:true});g.note='Vitamin A second dose is generally at 16–18 months, with later doses every six months through age five; confirm the local programme. JE-2 requires eligibility.';}
  }
  const extra=[
   ['private-flu1','Influenza · dose 1',6,null,'Your draft and IAP: begin at 6 months. Repeat annually through age five; discuss the product and seasonal timing.'],
   ['private-flu2','Influenza · dose 2',7,null,'First-year course. At least four weeks after the actual first influenza dose; confirm timing with the clinic.'],
   ['private-tcv','Typhoid conjugate vaccine',9,null,'Your target: 9 months. Current IAP timetable: 6–9 months.'],
   ['private-hepa1','Hepatitis A · dose 1',12,null,'Your draft: 15–18 months. Current IAP timetable: 12 months. Review earlier with the paediatrician; dose count depends on the product.'],
   ['private-varicella1','Varicella · dose 1',15,18,'Your draft: 15–18 months. Current IAP timetable: 15 months.'],
   ['private-hepa2','Hepatitis A · dose 2, if inactivated product',18,19,'Additional product-dependent review: required for inactivated hepatitis A vaccines; a live attenuated product uses a single dose.'],
   ['private-varicella2','Varicella · dose 2',18,19,'Your draft: 4–6 years. Current IAP timetable: 18–19 months, usually 3–6 months after dose 1. Confirm actual interval; this is not a booked dose.']
  ];
  for(const [id,name,m,end,note] of extra)groups.push({id,age:m+(end?'–'+end:'')+' months',start:E.addMonths(birth,m),end:end?E.addMonths(birth,end):null,programme:'IAP discussion',note,entries:[{id,name,number:id.match(/(\d)$/)?.[1]||'1',programme:'IAP discussion',discussion:true}]});
  const deps={opv2:['opv1',28],opv3:['opv2',28],penta2:['penta1',28],penta3:['penta2',28],rota2:['rota1',28],rota3:['rota2',28],fipv2:['fipv1',56],pcv2:['pcv1',56],'private-flu2':['private-flu1',28]};
  const all=new Map();
  for(const g of groups)for(const entry of g.entries){
   const r=records[entry.id]||{},dep=deps[entry.id];let minimum=g.start,basedOn='Family target / age window';
   if(['opv1','penta1','rota1','fipv1','pcv1'].includes(entry.id))minimum=E.addDays(birth,42);
   if(dep){const prev=all.get(dep[0]),actual=isAdmin(records[dep[0]])&&E.validDate(records[dep[0]].date);minimum=E.addDays(actual?records[dep[0]].date:prev.due,dep[1]);basedOn=actual?'Calculated from actual previous dose':'Provisional: previous dose has no actual date';}
   const privateInterval=entry.id==='private-varicella2'?['private-varicella1',3]:entry.id==='private-hepa2'?['private-hepa1',6]:null;
   if(privateInterval){const prev=all.get(privateInterval[0]),actual=isAdmin(records[privateInterval[0]])&&E.validDate(records[privateInterval[0]].date);minimum=E.addMonths(actual?records[privateInterval[0]].date:prev.due,privateInterval[1]);basedOn=actual?'Calculated from actual previous dose; confirm product':'Provisional: previous dose has no actual date';}
   let due=[g.start,minimum].sort().at(-1);
   if(r.status==='Rescheduled'&&E.validDate(r.scheduledDate))due=[due,r.scheduledDate].sort().at(-1);
   const status=isAdmin(r)?'Administered':STATUSES.includes(r.status)?r.status:'Planned';
   let warning='';
   if((dep||privateInterval)&&isAdmin(r)&&E.validDate(r.date)&&r.date<minimum)warning='Recorded earlier than the planning interval. Ask the clinician to review validity; no dose has been restarted or replaced.';
   if(r.status==='Rescheduled'&&r.scheduledDate<minimum)warning='Saved appointment is earlier than the planning minimum. Confirm a new date with the clinic.';
   Object.assign(entry,{due,originalDue:g.start,minimum,basedOn,status,record:r,warning,overdue:status!=='Administered'&&[g.end||due,due].sort().at(-1)<today,windowEnd:g.end});all.set(entry.id,entry);
  }
  return groups;
 }
 function validateRecord(entry,value,profile,today=E.indiaDate()){
  if(!STATUSES.includes(value.status))throw new Error('Choose a valid status.');
  if(value.status==='Administered'){
   if(value.confirmed!==true)throw new Error('Confirm that this dose was actually administered.');
   if(!E.validDate(value.date)||value.date<profile.birthDate||value.date>today)throw new Error('Enter the actual administration date, between birth and today.');
  }
  if(value.status==='Rescheduled'&&(!E.validDate(value.scheduledDate)||value.scheduledDate<entry.minimum||value.scheduledDate<today))throw new Error('Use a new appointment date on or after today and the displayed planning minimum.');
  return {...value,name:String(value.name||entry.name).slice(0,150),brand:String(value.brand||'').slice(0,120),batch:String(value.batch||'').slice(0,120),centre:String(value.centre||'').slice(0,200),doseNumber:String(value.doseNumber||entry.number).slice(0,30),note:String(value.note||'').slice(0,1500),source:'Family-entered vaccination record',updatedAt:new Date().toISOString()};
 }
 function calendar(now,profile,care,records){
  let base=E.calendar(now,{...profile,familyPlanVersion:1},care,records).replace('END:VCALENDAR\r\n','');
  const today=E.indiaDate(now),stamp=now.toISOString().replace(/[-:]/g,'').replace(/\.\d{3}Z$/,'Z');
  const escape=s=>String(s).replace(/\\/g,'\\\\').replace(/\n/g,'\\n').replace(/,/g,'\\,').replace(/;/g,'\\;');
  const batches=new Map();
  for(const g of build(profile,records,today))for(const e of g.entries){
   if(e.status==='Administered'||(e.conditional&&!profile.je)||(e.discussion&&!profile.includePrivateCalendar))continue;
   const key=e.due+'-'+g.programme;const batch=batches.get(key)||{day:e.due,ids:[],names:[],programme:g.programme,windowEnd:e.windowEnd};batch.ids.push(e.id);batch.names.push(e.name);batches.set(key,batch);
  }
  const fold=line=>{let out='',part='',size=0;for(const c of line){const n=new TextEncoder().encode(c).length;if(size+n>75){out+=part+'\r\n';part=' ';size=1;}part+=c;size+=n;}return out+part;};
  for(const batch of batches.values()){
   if(batch.day<today)continue;
   const title=(batch.programme==='IAP discussion'?'Discuss private vaccines':'Vedansh · '+batch.programme+' visit');
   const lines=['BEGIN:VEVENT','UID:vedansh-'+batch.ids.join('-')+'@mounibaby.app','DTSTAMP:'+stamp,'SUMMARY:'+escape(title),'DTSTART:'+batch.day.replace(/-/g,'')+'T033000Z','DTEND:'+batch.day.replace(/-/g,'')+'T034500Z','TRANSP:TRANSPARENT','STATUS:TENTATIVE','CLASS:PRIVATE','URL:https://chanduprasad007.github.io/mounika-tracker/#vaccinations','DESCRIPTION:'+escape(batch.names.join(', ')+'. 9 AM India time is a reminder only, not a booked appointment. '+(batch.windowEnd?'Planning window: '+batch.day+' to '+batch.windowEnd+'. ':'')+'Provisional plan; confirm with ANM / paediatrician. Overdue entries do not restart a series.')];
   for(const d of E.reminderDates(batch.day,'vaccine')){const t=new Date(d+'T09:00:00+05:30');if(t>now)lines.push('BEGIN:VALARM','TRIGGER:'+(d===batch.day?'PT0M':'-P'+Math.round((Date.parse(batch.day)-Date.parse(d))/86400000)+'D'),'ACTION:DISPLAY','DESCRIPTION:'+escape(title),'END:VALARM');}
   lines.push('END:VEVENT');base+=lines.map(fold).join('\r\n')+'\r\n';
  }
  return base+'END:VCALENDAR\r\n';
 }
 const api={SOURCES,DEFAULT_PROFILE,RECENT_VISIT,seedCare,BIRTH_IDS,STATUSES,HISTORY,isAdmin,seed,build,validateRecord,calendar};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;
 root.FamilyPlan=api;
})(typeof window!=='undefined'?window:globalThis);
