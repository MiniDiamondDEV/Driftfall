const pilotAPI=(()=>{
  let token=null,profile,queue=Promise.resolve(),failed=false;
  try{token=sessionStorage.getItem('dfSession')}catch{}
  async function call(action,data={}){
    const r=await fetch('https://us-central1-minidiamond-34d40.cloudfunctions.net/driftfall',{
      method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+(token||'')},
      body:JSON.stringify({action,...data}),keepalive:action==='save',signal:AbortSignal.timeout(10000)});
    const result=await r.json();
    if(!r.ok)throw Error(result.error);
    return result;
  }
  function logout(){sessionStorage.removeItem('dfSession');location.replace('account.html')}
  async function load(){
    if(!token)return;
    profile=await call('load');
    return profile.state?JSON.parse(profile.state):null;
  }
  function save(state){
    if(!profile?.name)return;
    queue=queue.then(async()=>{
      if(failed)return;
      const result=await call('save',{state,revision:profile.revision});
      profile.revision=result.revision;
    }).catch(()=>{failed=true;document.body.classList.add('unsaved');alert('Cloud save paused. Sign in again or reload to resolve a conflict.')});
  }
  return {call,load,save,logout,get token(){return token},get owner(){return profile?.owner===true},get name(){return profile?.name}};
})();
function guestPilot(){return !pilotAPI.name&&!document.body.classList.contains('workshop')}
