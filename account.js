const find=s=>document.querySelector(s),form=find('form'),fields=form.elements,msg=find('#msg');
let action,googleReady=false;
const google=find('#google');
function pending(value){
  for(const button of document.querySelectorAll('button'))button.disabled=value||(button===google&&!googleReady);
  form.setAttribute('aria-busy',String(value));
}
async function finishLogin(token){
  sessionStorage.setItem('dfSession',token);
  location.replace('account.html?continue=1');
}
google.onclick=async()=>{
  pending(true);msg.textContent='Waiting for Google…';
  let auth;
  try{
    if(!window.firebase?.auth)throw Error('Google sign-in is still loading. Try again shortly.');
    auth=firebase.auth();
    const provider=new firebase.auth.GoogleAuthProvider();
    provider.setCustomParameters({prompt:'select_account'});
    const result=await auth.signInWithPopup(provider);
    const session=await pilotAPI.call('google',{idToken:await result.user.getIdToken()});
    await finishLogin(session.token);
  }catch(e){
    msg.textContent=e.code==='auth/popup-closed-by-user'?'Sign-in canceled.':e.code==='auth/popup-blocked'?'Allow pop-ups for Google sign-in.':e.code?'Google sign-in failed. Please try again.':e.message;
  }finally{if(auth)await auth.signOut().catch(()=>{});pending(false)}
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
  find('.g-recaptcha').hidden=rename;
  find('#hint').textContent=rename?'3–14 letters, numbers, underscores or hyphens. Two changes every 30 days.':join?'8–20 characters with uppercase, lowercase, number and symbol.':mode==='delete'?'Confirm your credentials. This permanently removes Driftfall progress. Other apps and the shared login stay intact.':'';
}
document.querySelectorAll('[data-action]').forEach(b=>b.onclick=()=>select(b.dataset.action));
find('#logout').onclick=pilotAPI.logout;
form.onsubmit=async e=>{
  e.preventDefault();
  const name=fields.alias.value,password=fields.password.value,email=fields.email.value.trim();
  if(action==='join'&&!/^(?=.*[A-Z])(?=.*[a-z])(?=.*\d)(?=.*[^\w\s]).{8,20}$/.test(password))return msg.textContent='Check the password requirements.';
  let captcha='';
  try{if(action!=='rename')captcha=window.grecaptcha?.getResponse?.()}catch{return msg.textContent='Verification is loading. Try again in a moment.'}
  if(action!=='rename'&&!captcha)return msg.textContent='Complete the robot check.';
  if(action==='rename'&&!confirm('Use '+name+' as your pilot name?'))return;
  if(action==='delete'&&!confirm('Permanently erase your Driftfall profile?'))return;
  pending(true);msg.textContent='Connecting…';
  try{
    const r=await pilotAPI.call(action,{email,password,captcha,name});
    if(action==='delete')return pilotAPI.logout();
    if(action==='rename')return location.replace('index.html');
    if(r.token)return finishLogin(r.token);
    if(action==='join')select('login');
    msg.textContent=r.message;
  }catch(err){msg.textContent=err.message}
  finally{pending(false);fields.password.value='';window.grecaptcha?.reset?.()}
};
select('login');
if(pilotAPI.token){
  find('nav').style.display='none';find('section').hidden=false;find('#back').textContent='Return to game';
  select('rename');
  form.hidden=true;
  pilotAPI.load().then(()=>{
    form.hidden=false;
    if(pilotAPI.name&&location.search==='?continue=1')return location.replace('index.html');
    fields.alias.value=pilotAPI.name||'';
    if(!pilotAPI.name)find('#title').textContent='CHOOSE A PILOT NAME';
  }).catch(err=>msg.textContent=err.message+' Reload to retry or sign out to continue as guest.');
}

if(location.hostname==='minidiamonddev.github.io'){
 if(!pilotAPI.token){
   google.disabled=true;
   const sdk=path=>new Promise((resolve,reject)=>{
     const s=document.createElement('script');s.src='https://www.gstatic.com/firebasejs/10.14.1/firebase-'+path+'-compat.js';
     s.onload=resolve;s.onerror=reject;document.head.append(s);
   });
   sdk('app').then(()=>sdk('auth')).then(()=>{
     firebase.initializeApp({apiKey:'AIzaSyBrMZ_E8mThJezaRIIf3AgQjgnvG7duCEE',projectId:'minidiamond-34d40',authDomain:'minidiamond-34d40.firebaseapp.com'});
     return firebase.auth().setPersistence(firebase.auth.Auth.Persistence.NONE);
   }).then(()=>{googleReady=true;if(form.getAttribute("aria-busy")!=="true")google.disabled=false}).catch(()=>{google.textContent='Google unavailable';google.disabled=true});
 }
 const script=document.createElement('script');script.src='https://www.google.com/recaptcha/api.js';script.onerror=()=>msg.textContent='Verification failed to load. Check your connection and reload.';document.head.append(script);
}else{
 form.hidden=true;find('nav').style.display='none';
 msg.textContent='Online accounts require the hosted game. Local play supports Guest Battle Royale.';
}

if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
 let suit=0;
 setInterval(()=>{
  const slot=++suit%3;
  find('#suitSlide').textContent=['ROOKIE BLUE','SUNFORGED','VIOLET'][slot];
  find('aside svg g path:nth-of-type(5)').setAttribute('fill',['#ff6256','#255ad2','#76fff5'][slot]);
 },3333);
}
