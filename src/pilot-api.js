const pilotAPI=(()=>{
  const marker='df.auth.v2',projectId='minidiamond-34d40';
  let profile,owner=false,ready,auth,db,A,D,queue=Promise.resolve(),failed=false;
  let token=false;
  try{sessionStorage.removeItem('dfSession');token=sessionStorage.getItem(marker)==='1'}catch{}
  async function init(){
    const base='https://www.gstatic.com/firebasejs/10.14.1/';
    const [app,a,d]=await Promise.all(['app','auth','database'].map(k=>import(base+'firebase-'+k+'.js')));
    A=a;D=d;
    const client=app.initializeApp({projectId,authDomain:projectId+'.firebaseapp.com',
      apiKey:'AIzaSyBrMZ_E8mThJezaRIIf3AgQjgnvG7duCEE',databaseURL:'https://minidiamond-34d40-default-rtdb.firebaseio.com'},'Driftfall');
    auth=A.initializeAuth(client,{persistence:A.browserSessionPersistence,popupRedirectResolver:A.browserPopupRedirectResolver});
    db=D.getDatabase(client);
    await auth.authStateReady();
  }
  function connect(){return ready??=init()}
  const ref=path=>D.ref(db,'Games/Driftfall/'+path);
  const stamp=()=>D.serverTimestamp();
  function stateOf(record){
    if(record?.banned||record?.status==='banned')return 'banned';
    if(record?.suspendedUntil>Date.now())return 'suspended';
    return record?.status==='inactive'?'inactive':'active';
  }
  function message(e){
    if(e.status)return e;
    if(/permission.denied/i.test(e.message))return Error('Database access denied. Check account status and the published Driftfall rules.');
    const text={
      'auth/popup-closed-by-user':'Google sign-in canceled.',
      'auth/popup-blocked':'Allow pop-ups for Google sign-in.',
      'auth/unauthorized-domain':'This site needs Firebase domain authorization.',
      'auth/email-already-in-use':'Try signing in or resetting your password.',
      'auth/invalid-credential':'Check your email and password.',
      'auth/too-many-requests':'Too many attempts. Try again later.',
      'auth/network-request-failed':'Check your connection and retry.',
      'auth/user-disabled':'This login is disabled.',
      'auth/requires-recent-login':'Sign out and sign back in to continue.'
    };
    return e.code?Error(text[e.code]||'Account request failed. Please retry.'):e;
  }
  async function logout(){
    token=false;sessionStorage.removeItem(marker);
    try{await connect();await A.signOut(auth)}finally{location.replace('account.html')}
  }
  async function signIn(action,{email,password}={}){
    if(action==='reset'){
      await A.sendPasswordResetEmail(auth,email);
      return {message:'If registered, check your inbox for a reset link.'};
    }
    const result=action==='google'?await A.signInWithPopup(auth,new A.GoogleAuthProvider()):
      action==='join'?await A.createUserWithEmailAndPassword(auth,email,password):
      await A.signInWithEmailAndPassword(auth,email,password);
    if(!result.user.emailVerified){
      try{await A.sendEmailVerification(result.user)}finally{await A.signOut(auth)}
      return {message:'Check your email to verify your account, then sign in again.'};
    }
    token=true;sessionStorage.setItem(marker,'1');
    return {signedIn:true};
  }
  async function load(){
    if(!token)return;
    try{
      await connect();
      const u=auth.currentUser;
      if(!u?.emailVerified)throw Error('Sign in again with a verified account.');
      const moderation=ref('Moderation/'+u.uid),record=(await D.get(moderation)).val();
      const status=stateOf(record);
      if(status!=='active')throw Object.assign(Error(status),{status,until:record.suspendedUntil});
      const path=ref('Users/'+u.uid);
      let snap=await D.get(path);
      if(!snap.exists()){
        await D.update(path,{created:stamp(),lastSeen:stamp(),revision:0});
        snap=await D.get(path);
      }else await D.update(path,{lastSeen:stamp()});
      profile=snap.val();
      try{await D.get(ref('OwnerAccess'));owner=true}catch{owner=false}
      D.onValue(moderation,s=>{
        if(token&&stateOf(s.val())!=='active')location.replace('account.html');
      });
      return profile.state?JSON.parse(profile.state):null;
    }catch(e){throw message(e)}
  }
  async function call(action,data={}){
    try{
      await connect();
      if(['login','join','reset','google'].includes(action))return await signIn(action,data);
      const u=auth.currentUser;
      if(!token||!u?.emailVerified)throw Error('Sign in again.');
      const path=ref('Users/'+u.uid);
      if(action==='rename'){
        if(!/^[A-Za-z0-9_-]{3,14}$/.test(data.name)||data.name===profile.name)throw Error('Choose a different valid pilot name.');
        const patch={name:data.name};
        if(profile.name){
          const history=Object.values(profile.changes||{});
          if(history.length>=2&&history[0]>Date.now()-2592000000)throw Error('Two changes allowed per rolling 30 days.');
          patch.changes=[...history.slice(-1),stamp()];
        }
        await D.update(path,patch);return {};
      }
      if(action==='delete'){
        if(u.providerData.some(p=>p.providerId==='password')){
          await A.reauthenticateWithCredential(u,A.EmailAuthProvider.credential(u.email,data.password));
        }else await A.reauthenticateWithPopup(u,new A.GoogleAuthProvider());
        await u.getIdToken(true);await D.remove(path);return {};
      }
      if(action==='members'){
        const args=[D.orderByKey()];
        if(data.cursor)args.push(D.startAfter(data.cursor));
        const page=await D.get(D.query(ref('Users'),...args,D.limitToFirst(26)));
        const rows=[];
        page.forEach(item=>{rows.push({uid:item.key,name:item.child('name').val()||'Unnamed pilot',self:item.key===u.uid})});
        const more=rows.length>25;rows.splice(25);
        await Promise.all(rows.map(async row=>{
          const record=(await D.get(ref('Moderation/'+row.uid))).val();
          row.status=stateOf(record);row.until=record?.suspendedUntil||0;
        }));
        return {rows,cursor:more?rows.at(-1).uid:null};
      }
      if(action==='moderate'){
        const until=data.choice==='suspended'?Date.now()+data.days*86400000:0;
        await D.set(ref('Moderation/'+data.uid),{status:data.choice,updated:stamp(),suspendedUntil:until});
        return {};
      }
      throw Error('Invalid request.');
    }catch(e){throw message(e)}
  }
  function save(state){
    if(!profile?.name||failed)return;
    queue=queue.then(async()=>{
      if(failed||!token)return;
      const revision=profile.revision+1;
      await D.update(ref('Users/'+auth.currentUser.uid),{state,revision,updated:stamp()});
      profile.revision=revision;
    }).catch(()=>{failed=true;document.body.classList.add('unsaved');alert('Cloud save paused. Reload before continuing.')});
    return queue;
  }
  return {call,connect,load,save,logout,get token(){return token},get owner(){return owner},get name(){return profile?.name},get passwordLogin(){return auth?.currentUser?.providerData.some(p=>p.providerId==='password')}};
})();
function guestPilot(){return !pilotAPI.name&&!document.body.classList.contains('workshop')}
