const notice=document.querySelector('#notice'),list=document.querySelector('section');
const first=document.querySelector('#first'),next=document.querySelector('#more');
async function page(cursor){
  list.replaceChildren();document.querySelector('footer').hidden=true;
  try{
    if(!pilotAPI.token)throw Error('Sign in with the verified owner account.');
    const data=await pilotAPI.call('members',{cursor});
    notice.textContent='Choose an access status and confirm each change. Suspension duration is in days.';
    for(const row of data.rows){
      const card=document.createElement('article');
      card.dataset.status=row.status;
      card.innerHTML='<div><b></b><small></small></div><strong></strong><select aria-label="Status"><option>active</option><option>inactive</option><option>suspended</option><option>banned</option></select><input type="number" min="1" max="365" value="7" aria-label="Suspension days"><button>Apply</button>';
      const get=s=>card.querySelector(s),select=get('select'),days=get('input'),apply=get('button');
      get('b').textContent=row.name;
      get('small').textContent=row.uid+(row.until>Date.now()?' · Until '+new Date(row.until).toUTCString():'');
      get('strong').textContent=row.self?'OWNER':row.status.toUpperCase();
      select.value=row.status;select.disabled=row.self;
      select.onchange=()=>{days.hidden=select.value!=='suspended';apply.disabled=row.self||select.value===row.status&&days.hidden};
      select.onchange();
      apply.onclick=async()=>{
        const choice=select.value;
        if(!days.hidden&&!days.reportValidity())return;
        if(!confirm('Set '+row.name+' ('+row.uid+') to '+choice+(days.hidden?'':' for '+days.value+' days')+'?'))return;
        apply.disabled=select.disabled=true;
        try{await pilotAPI.call('moderate',{uid:row.uid,choice,days:days.valueAsNumber});await page(cursor)}
        catch(e){notice.textContent=e.message;apply.disabled=select.disabled=false}
      };
      list.append(card);
    }
    first.disabled=!cursor;next.disabled=!data.cursor;
    next.onclick=()=>page(data.cursor);first.onclick=()=>page();
    document.querySelector('footer').hidden=false;
  }catch(e){notice.textContent=e.message}
}
page();
