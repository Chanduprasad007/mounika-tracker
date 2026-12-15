/* Shared by the browser and the server: reminders never change clinical status. */
(function(root){
 'use strict';
 const E=typeof module!=='undefined'&&module.exports?require('./reminders.js'):root.BabyCare;
 const F=typeof module!=='undefined'&&module.exports?require('./family-plan.js'):root.FamilyPlan;
 const timeOK=t=>/^([01]\d|2[0-3]):[0-5]\d$/.test(t||'');
 function defaults(day=E.indiaDate()){return {vaccinations:true,vaccineTime:'09:00',privateVaccines:false,vitamin:{enabled:false,name:'',dose:'',time:'09:30',start:day,end:''},outdoors:{enabled:false,time:'08:00',start:day,end:''}};}
 function normalize(input={},day=E.indiaDate()){const d=defaults(day);return {...d,...input,vitamin:{...d.vitamin,...input.vitamin},outdoors:{...d.outdoors,...input.outdoors}};}
 function validate(input,day=E.indiaDate()){
  const p=normalize(input,day);if(!timeOK(p.vaccineTime))throw Error('Choose a valid vaccination reminder time.');
  for(const kind of ['vitamin','outdoors']){const r=p[kind];if(!r.enabled)continue;if(!timeOK(r.time)||!E.validDate(r.start)||(r.end&&(!E.validDate(r.end)||r.end<r.start)))throw Error('Check the '+kind+' reminder dates and time.');}
  if(p.vitamin.enabled&&(!p.vitamin.name.trim()||!p.vitamin.dose.trim()||!p.vitamin.confirmedPrescription))throw Error('Enter the vitamin name and current prescribed dose, and confirm the prescription.');
  p.vitamin.name=String(p.vitamin.name).trim().slice(0,120);p.vitamin.dose=String(p.vitamin.dose).trim().slice(0,200);return p;
 }
 function toCare(care={},prefs={},day=E.indiaDate()){
  const p=normalize(prefs,day),routines=[...(care.routines||[])];
  if(p.vitamin.enabled&&p.vitamin.confirmedPrescription&&p.vitamin.name&&p.vitamin.dose&&timeOK(p.vitamin.time)&&E.validDate(p.vitamin.start))routines.push({id:'reminder-vitamin',title:'Vitamin drops · '+p.vitamin.name,dose:p.vitamin.dose,enabled:true,start:p.vitamin.start,end:p.vitamin.end||undefined,times:[p.vitamin.time],note:'Use the current prescription. A reminder is not an instruction to give an extra or catch-up dose.',source:'Family-entered prescribed-dose reminder'});
  if(p.outdoors.enabled&&timeOK(p.outdoors.time)&&E.validDate(p.outdoors.start))routines.push({id:'reminder-outdoors',title:'Outdoor routine · shade only',dose:'Routine reminder',enabled:true,start:p.outdoors.start,end:p.outdoors.end||undefined,times:[p.outdoors.time],note:'Follow the baby-care guidance for shade; do not use direct sun exposure as a vitamin treatment.',source:'Family-configured outdoor routine'});
  return {...care,routines};
 }
 function inWindow(day,time,now){if(!timeOK(time))return false;const at=Date.parse(day+'T'+time+':00+05:30');return now.getTime()>=at&&now.getTime()<at+30*60000;}
 function dueEvents({profile,records={},care={},doseLog={},preferences={}},now=new Date()){
  const day=E.indiaDate(now),p=normalize(preferences,day),events=[];
  if(!profile?.confirmed||!E.validDate(profile.birthDate))return events;
  if(p.vaccinations&&inWindow(day,p.vaccineTime,now)){
   const batches=new Map();
   for(const g of F.build(profile,records,day))for(const e of g.entries){
    if(e.status==='Administered'||(e.conditional&&!profile.je)||(e.discussion&&!p.privateVaccines))continue;
    const days=Math.round((Date.parse(e.due+'T12:00:00Z')-Date.parse(day+'T12:00:00Z'))/86400000);
    if(![7,3,2,1,0].includes(days)&&!(days<0&&(-days)%7===0))continue;
    const id='vaccinations:'+e.due+':'+day+':'+g.programme;if(!batches.has(id))batches.set(id,{key:id,kind:'vaccinations',title:'Family care reminder',body:'A planned care visit needs your attention. Open the app for details.',view:'vaccinations'});
   }events.push(...batches.values());
  }
  const merged=toCare(care,p,day);
  for(const slot of E.medicationSlots(merged,day))if(inWindow(day,slot.time,now)&&!doseLog[slot.key])events.push({key:'daily:'+slot.key,kind:'daily',title:'Family care reminder',body:'A daily care reminder is due. Open the app to review it.',view:'care'});
  return events;
 }
 const api={defaults,normalize,validate,toCare,dueEvents,inWindow};if(typeof module!=='undefined'&&module.exports)module.exports=api;root.FamilyNotificationPlan=api;
})(typeof window!=='undefined'?window:globalThis);
