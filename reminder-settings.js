(() => {
 'use strict';
 const N=window.FamilyNotificationPlan,$=id=>document.getElementById(id),key='vedansh_reminder_preferences_v1';
 function read(){try{return N.normalize(JSON.parse(localStorage.getItem(key)||'{}'));}catch{return N.defaults();}}
 const mapping={remindVitamin:'vitamin.enabled',vitaminName:'vitamin.name',vitaminDose:'vitamin.dose',vitaminConfirmed:'vitamin.confirmedPrescription',vitaminTime:'vitamin.time',vitaminStart:'vitamin.start',vitaminEnd:'vitamin.end',remindOutdoors:'outdoors.enabled',outdoorTime:'outdoors.time',outdoorStart:'outdoors.start',outdoorEnd:'outdoors.end'};
 function render(){const p=read();for(const [id,path] of Object.entries(mapping)){const v=path.split('.').reduce((a,k)=>a?.[k],p);if($(id).type==='checkbox')$(id).checked=!!v;else $(id).value=v||'';}}
 $('reminderPreferencesForm').onsubmit=event=>{event.preventDefault();try{const before=read(),p=read();for(const [id,path] of Object.entries(mapping)){const parts=path.split('.'),field=parts.pop(),target=parts.reduce((a,k)=>a[k],p);target[field]=$(id).type==='checkbox'?$(id).checked:$(id).value;}const data=N.validate(p);localStorage.setItem(key,JSON.stringify(data));window.dispatchEvent(new CustomEvent('family:local-change',{detail:{key,before,data}}));window.dispatchEvent(new Event('family:preferences-change'));$('reminderFeedback').textContent=window.FamilyCloud?.ready?'Saved. Reminder changes will sync to your family.':'Saved on this phone. Download the updated calendar below and replace your older import to update Android reminders.';}catch(error){$('reminderFeedback').textContent=error.message;}};
 window.addEventListener('family:remote-change',()=>{if(!$('reminderPreferencesForm').contains(document.activeElement))render();});render();
})();
