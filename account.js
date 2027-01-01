const find=s=>document.querySelector(s),form=find('form'),fields=form.elements,msg=find('#msg');
let action,googleReady=false;
const google=find('#google');
function pending(value){
  for(const button of document.querySelectorAll('button'))button.disabled=value||(button===google&&!googleReady);
  form.setAttribute('aria-busy',String(value));
}
google.onclick=async()=>{
  pending(true);msg.textContent='Connecting to Google…';
  try{await pilotAPI.call('google');location.replace('account.html?continue=1')}
  catch(e){msg.textContent=e.message;pending(false)}
};
function select(mode){
  action=mode;
  google.hidden=!['login','join'].includes(mode);
  document.querySelectorAll('nav button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.action===mode)));
  msg.textContent='';
  const rename=mode==='rename',join=mode==='join';
  find('#title').textContent=({rename:'PILOT NAME',login:'SIGN IN',join:'SIGN UP',reset:'RESET PASSWORD',delete:'DELETE PROFILE'})[mode];
  for(const field of [fields.alias,fields.email,fields.password]){
    field.disabled=field.parentElement.hidden=field===fields.alias?!rename:rename||field===fields.password&&mode==='reset';
    field.required=!field.disabled;
  }
  fields.password.autocomplete=join?'new-password':'current-password';
  if(mode==='delete'){
    fields.email.disabled=fields.email.parentElement.hidden=true;
    fields.password.disabled=fields.password.parentElement.hidden=!pilotAPI.passwordLogin;
  }
  find('#hint').textContent=rename?'3–14 letters, numbers, underscores or hyphens. Two changes every 30 days.':join?'8–20 characters with uppercase, lowercase, number and symbol.':mode==='delete'?'Confirm your credentials. This permanently removes Driftfall progress. Other apps and the shared login stay intact.':'';
}
document.querySelectorAll('[data-action]').forEach(b=>b.onclick=()=>select(b.dataset.action));
find('#logout').onclick=pilotAPI.logout;
form.onsubmit=async e=>{
  e.preventDefault();
  const name=fields.alias.value,password=fields.password.value,email=fields.email.value.trim();
  if(action==='join'&&!/^(?=.*[A-Z])(?=.*[a-z])(?=.*\d)(?=.*[^\w\s]).{8,20}$/.test(password))return msg.textContent='Check the password requirements.';
  if(action==='rename'&&!confirm('Use '+name+' as your pilot name?'))return;
  if(action==='delete'&&!confirm('Permanently erase your Driftfall profile?'))return;
  pending(true);msg.textContent='Connecting…';
  try{
    const r=await pilotAPI.call(action,{email,password,name});
    if(action==='delete')return pilotAPI.logout();
    if(action==='rename')return location.replace('index.html');
    if(r.signedIn)return location.replace('account.html?continue=1');
    if(action==='join')select('login');
    msg.textContent=r.message;
  }catch(err){msg.textContent=err.message}
  finally{pending(false);fields.password.value='';}
};
select('login');
if(pilotAPI.token){
  find('nav').style.display='none';find('section').hidden=false;find('#back').textContent='Return to game';
  select('rename');
  form.hidden=true;
  pilotAPI.load().then(()=>{
    find('#accountState').hidden=false;
    find('#accountState').textContent='ACTIVE · Verified pilot';
    find('#ownerPanel').hidden=!pilotAPI.owner;
    form.hidden=false;
    if(pilotAPI.name&&location.search==='?continue=1')return location.replace('index.html');
    fields.alias.value=pilotAPI.name||'';
    if(!pilotAPI.name)find('#title').textContent='CHOOSE A PILOT NAME';
  }).catch(err=>{
    const state=find('#accountState');state.hidden=false;state.dataset.locked='';
    state.textContent=err.status?err.status.toUpperCase()+(err.until?' · Until '+new Date(err.until).toUTCString():''):'CONNECTION UNAVAILABLE';
    find('section').querySelectorAll('[data-action]').forEach(button=>button.hidden=true);
    find('#back').hidden=true;
    msg.textContent=err.status?'Contact the game owner to review your status. Sign out to play as a guest.':err.message+' Reload to retry or sign out to play as a guest.';
  });
}

if(!pilotAPI.token){
  pending(true);
  if(location.protocol==='https:'||['localhost','127.0.0.1'].includes(location.hostname)){
    msg.textContent='Connecting to Firebase…';
    pilotAPI.connect().then(()=>{googleReady=true;pending(false);msg.textContent=''}).catch(()=>{
      msg.textContent='Unable to load Firebase. Check your network and reload, or play as guest.';
    });
  }else{
    form.hidden=true;find('nav').style.display='none';
    msg.textContent='Open the hosted game or localhost to sign in. Local files support guest play.';
  }
}
