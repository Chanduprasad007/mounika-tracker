/* Supabase Auth + RLS-protected, versioned family records. */
(() => {
 'use strict';
 const S=window.FamilyCloudStore,C=window.FAMILY_CLOUD_CONFIG||{},$=id=>document.getElementById(id);
 const watched=new Set(Object.values(S.KEYS));
 let client=null,user=null,family=null,ready=false,busy=false,pulling=false,channel=null,versions=new Map(),pending=new Map(),conflicts=new Map(),remoteTimer=null;
 const configured=!!(C.supabaseUrl&&C.publishableKey);
 function text(id,value){if($(id))$(id).textContent=value;}
 function message(value){text('cloudFeedback',value);}
 function cacheKey(){return 'vedansh_pending_'+user?.id+'_'+family;}
 function persist(){if(user&&family)localStorage.setItem(cacheKey(),JSON.stringify([...pending]));}
 function status(){
  const label=!configured?'Shared storage not configured':!user?'Sign in to share records':!family?'Choose your family record':!navigator.onLine?'Offline · changes saved on this phone':conflicts.size?'Review '+conflicts.size+' conflicting change(s)':pending.size?'Saving '+pending.size+' change(s)…':ready?'Shared family record · up to date':'Family record needs its first upload';
  text('cloudStatus',label);text('cloudBadge',label);document.querySelectorAll('.local-label').forEach(el=>el.textContent=ready?'Family sync connected':'Saved on this device');
  $('sendCloudLink').disabled=!configured;$('cloudSignIn').hidden=!!user;$('familySetup').hidden=!user||!!family;$('cloudConnected').hidden=!user;
  text('cloudAccount',user?'Signed in as '+user.email:'');
  $('bootstrapFamily').hidden=!family||ready;$('inviteFamily').disabled=!ready;$('enablePush').disabled=!ready;
  $('cloudConflictList').replaceChildren();
  for(const [key,item] of conflicts){const row=document.createElement('div');row.className='sync-conflict';const title=document.createElement('strong');title.textContent=key.replaceAll('/',' · ');row.append(title);const info=document.createElement('p');info.textContent='Both phones changed this record. Choose which version to keep.';row.append(info);for(const [label,value] of [['This phone',item.local],['Shared record',item.remote]]){const details=document.createElement('details'),summary=document.createElement('summary'),pre=document.createElement('pre');summary.textContent=label;pre.textContent=JSON.stringify(value,null,2);details.append(summary,pre);row.append(details);}for(const [label,keepLocal] of [['Use shared version',false],['Keep my change',true]]){const button=document.createElement('button');button.className='quiet-btn';button.type='button';button.textContent=label;button.onclick=async()=>{const current=pending.get(key);if(keepLocal&&current){current.baseVersion=item.version;pending.set(key,current);}else pending.delete(key);conflicts.delete(key);persist();await pull();await flush();};row.append(button);}$('cloudConflictList').append(row);}
 }
 function apply(rows){
  const map=new Map(rows.map(r=>[r.key,r]));for(const [key,job] of pending)map.set(key,{key,value:job.value});
  if(!map.get('profile')?.value)return;
  const values=S.assemble([...map.values()]);let changed=false;for(const [key,value] of Object.entries(values)){const encoded=JSON.stringify(value);if(localStorage.getItem(key)!==encoded){localStorage.setItem(key,encoded);changed=true;}}
  if(changed)window.dispatchEvent(new CustomEvent('family:remote-change',{detail:values}));
 }
 async function pull(){
  if(!client||!user||!family||pulling||!navigator.onLine)return;pulling=true;
  try{const rows=[];for(let from=0;;from+=1000){const {data,error}=await client.from('family_records').select('*').eq('family_id',family).order('key').range(from,from+999);if(error)throw error;rows.push(...data);if(data.length<1000)break;}
   for(const row of rows)versions.set(row.key,row.version);
   ready=rows.some(r=>r.key==='profile'&&r.value);if(ready)apply(rows);status();
  }catch(error){message('Shared records could not be refreshed: '+error.message);}finally{pulling=false;}
 }
 async function flush(){
  if(busy||!ready||!client||!user||!family||!navigator.onLine)return;busy=true;
  try{for(const [key,job] of [...pending]){if(conflicts.has(key))continue;const sent=S.stable(job.value);const {data,error}=await client.rpc('write_family_record',{p_family_id:family,p_key:key,p_value:job.value,p_expected_version:job.baseVersion});
    if(error){if(error.code==='40001'){const {data:remote,error:readError}=await client.from('family_records').select('*').eq('family_id',family).eq('key',key).single();if(readError)throw readError;if(S.stable(remote.value)===sent){versions.set(key,remote.version);if(S.stable(pending.get(key)?.value)===sent)pending.delete(key);}else conflicts.set(key,{local:job.value,remote:remote.value,version:remote.version});}else throw error;}
    else{versions.set(key,data.version);if(S.stable(pending.get(key)?.value)===sent)pending.delete(key);else if(pending.has(key))pending.get(key).baseVersion=data.version;}
    persist();status();
   }
  }catch(error){message('Changes remain on this phone and will retry: '+error.message);}finally{busy=false;status();}
 }
 async function membership(){
  channel?.unsubscribe();family=null;ready=false;versions=new Map();pending=new Map();conflicts=new Map();
  if(!user){status();return;}
  const {data,error}=await client.from('family_members').select('family_id,role').eq('user_id',user.id).maybeSingle();if(error)throw error;
  if(data){family=data.family_id;try{pending=new Map(JSON.parse(localStorage.getItem(cacheKey())||'[]'));}catch{}await pull();
   channel=client.channel('family-'+family).on('postgres_changes',{event:'*',schema:'public',table:'family_records',filter:'family_id=eq.'+family},()=>{clearTimeout(remoteTimer);remoteTimer=setTimeout(pull,250);}).subscribe();await flush();
  }status();window.dispatchEvent(new Event('family:cloud-ready'));
 }
 window.addEventListener('family:local-change',event=>{
  if(!ready||!watched.has(event.detail.key))return;
  for(const change of S.changes(event.detail.key,event.detail.before,event.detail.data)){const prior=pending.get(change.key);pending.set(change.key,{value:change.value,baseVersion:prior?.baseVersion??versions.get(change.key)??0});}
  persist();status();void flush();
 });
 $('cloudLoginForm').addEventListener('submit',async event=>{event.preventDefault();if(!client)return;const button=$('sendCloudLink');button.disabled=true;
  try{const {error}=await client.auth.signInWithOtp({email:$('cloudEmail').value.trim(),options:{emailRedirectTo:C.appUrl}});if(error)throw error;message('Check your email for the sign-in link. Open it on this Android phone.');}catch(error){message('Sign-in email could not be sent: '+error.message);}finally{setTimeout(()=>button.disabled=false,60000);}
 });
 $('createFamily').onclick=async()=>{try{const {data,error}=await client.rpc('create_family',{p_name:'Mouni & Chandu'});if(error)throw error;await membership();message('Family created. Upload this phone’s record once, then create a private invite for Mouni.');}catch(error){message(error.message);}};
 $('joinFamilyForm').onsubmit=async event=>{event.preventDefault();try{const {error}=await client.rpc('join_family',{p_token:$('familyInviteCode').value.trim()});if(error)throw error;await membership();message('Joined the family. The shared record is now loaded.');}catch(error){message(error.message);}};
 $('bootstrapFamily').onclick=async()=>{if(!family||ready)return;const snapshot=S.snapshot(localStorage);$('bootstrapFamily').disabled=true;
  try{const {error}=await client.rpc('bootstrap_family_records',{p_family_id:family,p_records:Object.fromEntries(snapshot)});if(error)throw error;await pull();message('This phone’s record is shared. You can now invite Mouni.');}catch(error){message('Upload stopped safely: '+error.message+'. No partial upload was saved.');}finally{$('bootstrapFamily').disabled=false;}
 };
 $('inviteFamily').onclick=async()=>{try{const {data,error}=await client.rpc('create_family_invite',{p_family_id:family});if(error)throw error;text('inviteCodeOutput',data);$('inviteCodeOutput').hidden=false;message('Share this one-use code privately with Mouni. It expires in seven days. Creating another code revokes the older unused code.');}catch(error){message(error.message);}};
 $('syncNow').onclick=async()=>{await flush();await pull();};
 $('cloudSignOut').onclick=async()=>{if(pending.size){message('Sync or resolve your pending changes before signing out.');return;}const {error}=await client.auth.signOut();if(error)message(error.message);else message('Signed out. An offline copy remains on this phone.');};
 async function enablePush(){
  if(!ready||!user||!family)return;
  try{if(!('serviceWorker'in navigator)||!('PushManager'in window)||!('Notification'in window))throw new Error('Use Chrome on Android and open the HTTPS website.');
   const permission=await Notification.requestPermission();if(permission!=='granted')throw new Error('Notification permission was not granted. Check this site’s notification setting in Chrome.');
   const reg=await navigator.serviceWorker.ready;const {data:config,error}=await client.functions.invoke('family-push',{body:{action:'public-key'}});if(error)throw error;if(!config?.publicKey)throw new Error('The server’s push key is not configured yet.');
   const raw=config.publicKey.replace(/-/g,'+').replace(/_/g,'/');const bytes=Uint8Array.from(atob(raw.padEnd(Math.ceil(raw.length/4)*4,'=')),c=>c.charCodeAt(0));
   const subscription=await reg.pushManager.getSubscription()||await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:bytes});
   const {error:saveError}=await client.from('push_subscriptions').upsert({family_id:family,user_id:user.id,endpoint:subscription.endpoint,subscription:subscription.toJSON(),device_name:$('pushDeviceName').value.trim()||'Android phone',enabled:true},{onConflict:'endpoint'});if(saveError)throw saveError;
   text('pushStatus','This phone is subscribed. Server reminders are delivered when due, subject to Android notification settings.');
  }catch(error){text('pushStatus','Notifications not enabled: '+error.message);}
 }
 $('enablePush').onclick=enablePush;
 $('testPush').onclick=async()=>{if(!client||!user){text('pushStatus','Sign in first.');return;}const {data,error}=await client.functions.invoke('family-push',{body:{action:'test'}});text('pushStatus',error?'Test failed: '+error.message:data?.message||'Test requested.');};
 $('disablePush').onclick=async()=>{try{const reg=await navigator.serviceWorker.ready,sub=await reg.pushManager.getSubscription();if(sub){if(client&&user){const {error}=await client.from('push_subscriptions').delete().eq('endpoint',sub.endpoint).eq('user_id',user.id);if(error)throw error;}await sub.unsubscribe();}text('pushStatus','Notifications disabled on this phone.');}catch(error){text('pushStatus','Could not disable notifications: '+error.message);}};
 window.FamilyCloud={get client(){return client;},get familyId(){return family;},get user(){return user;},get ready(){return ready;},sync:async()=>{await flush();await pull();}};
 window.addEventListener('online',()=>{void flush();void pull();});document.addEventListener('visibilitychange',()=>{if(!document.hidden){void flush();void pull();}});setInterval(()=>{if(!document.hidden){void flush();void pull();}},30000);
 if(configured){try{const url=new URL(C.supabaseUrl);if(url.protocol!=='https:')throw new Error('Supabase URL must use HTTPS.');client=SupabaseSDK.createClient(C.supabaseUrl,C.publishableKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
  client.auth.onAuthStateChange((event,session)=>{const changed=user?.id!==session?.user?.id;user=session?.user||null;if(changed||event==='INITIAL_SESSION')setTimeout(()=>membership().catch(error=>message(error.message)),0);});
 }catch(error){message('Cloud setup error: '+error.message);}}
 else message('The app is ready for cloud setup. Supabase project connection is still required; records currently stay on this phone.');
 status();
})();
