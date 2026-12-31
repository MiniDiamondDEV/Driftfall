const find=s=>document.querySelector(s),form=find('form'),fields=form.elements,msg=find('#msg');
let action;
function select(mode){
  action=mode;msg.textContent='';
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
  const captcha=action==='rename'?'':window.grecaptcha?.getResponse?.();
  if(action!=='rename'&&!captcha)return msg.textContent='Complete the robot check.';
  if(action==='rename'&&!confirm('Use '+name+' as your pilot name?'))return;
  if(action==='delete'&&!confirm('Permanently erase your Driftfall profile?'))return;
  const button=find('[type=submit]');button.disabled=true;
  try{
    const r=await pilotAPI.call(action,{email,password,captcha,name});
    if(action==='delete')return pilotAPI.logout();
    if(action==='rename')return location.replace('index.html');
    if(r.token){sessionStorage.setItem('dfSession',r.token);return location.reload()}
    msg.textContent=r.message;
  }catch(err){msg.textContent=err.message}
  finally{button.disabled=false;fields.password.value='';window.grecaptcha?.reset?.()}
};
select('login');
if(pilotAPI.token){
  find('nav').style.display='none';find('section').hidden=false;find('#back').textContent='Return to game';
  select('rename');
  pilotAPI.load().then(()=>fields.alias.value=pilotAPI.name).catch(err=>msg.textContent=err.message+' Sign out to retry.');
}

if(location.hostname==='minidiamonddev.github.io'){
 const script=document.createElement('script');script.src='https://www.google.com/recaptcha/api.js';document.head.append(script);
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
