(function(root){
 'use strict';
 const KEYS={profile:'mouni_baby_profile_v1',vaccinations:'mouni_uip_records_v1',care:'mouni_discharge_care_v1',actions:'mouni_care_actions_v1',logs:'mouni_dose_log_v1',prep:'mouni_birth_prep_v1',reminders:'vedansh_reminder_preferences_v1'};
 const LISTS=['appointments','visitHistory','tasks','facts','dailyCare','prescriptions','labs','contacts','urgentSigns','sources','medications','routines','journey'];
 const stable=v=>v&&typeof v==='object'?(Array.isArray(v)?'['+v.map(stable).join(',')+']':'{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+stable(v[k])).join(',')+'}'):JSON.stringify(v);
 function id(item){if(item?.id)return encodeURIComponent(String(item.id));let h=14695981039346656037n;for(const c of stable(item)){h^=BigInt(c.codePointAt(0));h=BigInt.asUintN(64,h*1099511628211n);}return 'item-'+h.toString(16);}
 function split(key,value){
  const rows=new Map();
  if(key===KEYS.profile)rows.set('profile',value);
  else if(key===KEYS.reminders)rows.set('reminders',value);
  else if(key===KEYS.prep)for(const v of value||[])rows.set('prep/'+encodeURIComponent(v),true);
  else if(key===KEYS.care){const settings={};for(const [k,v] of Object.entries(value||{})){if(LISTS.includes(k)){for(const item of v||[])rows.set('care/'+k+'/'+id(item),item);}else settings[k]=v;}rows.set('care/settings',settings);}
  else{const prefix=key===KEYS.vaccinations?'vaccinations':key===KEYS.logs?'logs':key===KEYS.actions?'actions':null;if(prefix)for(const [k,v] of Object.entries(value||{}))rows.set(prefix+'/'+encodeURIComponent(k),v);}
  return rows;
 }
 function changes(key,before,after){const a=split(key,before),b=split(key,after);return [...new Set([...a.keys(),...b.keys()])].filter(k=>stable(a.get(k)??null)!==stable(b.get(k)??null)).map(k=>({key:k,value:b.get(k)??null}));}
 function assemble(rows){
  const result={[KEYS.profile]:{},[KEYS.vaccinations]:{},[KEYS.care]:{},[KEYS.actions]:{},[KEYS.logs]:{},[KEYS.prep]:[],[KEYS.reminders]:{}};
  for(const r of rows){if(r.value===null)continue;const [prefix,group,...rest]=r.key.split('/');
   if(prefix==='profile')result[KEYS.profile]=r.value;
   else if(prefix==='reminders')result[KEYS.reminders]=r.value;
   else if(prefix==='care'){if(group==='settings')Object.assign(result[KEYS.care],r.value);else if(LISTS.includes(group))(result[KEYS.care][group]??=[]).push(r.value);}
   else if(prefix==='prep')result[KEYS.prep].push(decodeURIComponent(group));
   else{const key=prefix==='vaccinations'?KEYS.vaccinations:prefix==='logs'?KEYS.logs:prefix==='actions'?KEYS.actions:null;if(key)result[key][decodeURIComponent([group,...rest].join('/'))]=r.value;}
  }
  return result;
 }
 function snapshot(storage){const result=new Map();for(const key of Object.values(KEYS)){let data;try{data=JSON.parse(storage.getItem(key));}catch{}if(data!==null&&data!==undefined)for(const [id,value] of split(key,data))result.set(id,value);}return result;}
 const api={KEYS,LISTS,stable,id,split,changes,assemble,snapshot};if(typeof module!=='undefined'&&module.exports)module.exports=api;root.FamilyCloudStore=api;
})(typeof window!=='undefined'?window:globalThis);
