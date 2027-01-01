const {randomUUID,randomInt}=require('node:crypto');
const pilots=new Map(),rooms=new Map();
let day='',daily=new Set();
function clean(now){
  const today=new Date(now).toISOString().slice(0,10);
  if(today!==day){day=today;daily=new Set()}
  for(const [id,t] of pilots)if(now-t>24000)pilots.delete(id);
  for(const [id,r] of rooms){
    for(const [key,p] of r.players)if(now-p.time>15000)r.players.delete(key);
    if(!r.players.size||now-r.start>3600000)rooms.delete(id);
  }
}
setInterval(()=>clean(Date.now()),1000).unref();
module.exports=function handle(req,res){
  const url=new URL(req.url,'http://localhost');
  function send(code,data){
    res.writeHead(code,{'content-type':'application/json','cache-control':'no-store'});
    res.end(JSON.stringify(data));
  }
  if(!url.pathname.startsWith('/api/'))return send(404,{});
  {
    res.setHeader('Access-Control-Allow-Origin','https://minidiamonddev.github.io');
    res.setHeader('Access-Control-Allow-Methods','POST, OPTIONS');
    if(req.method==='OPTIONS')return res.writeHead(204).end();
    if(req.method!=='POST')return send(405,{});
    let raw='';
    req.on('data',chunk=>{raw+=chunk;if(raw.length>4096)req.destroy()});
    function processBody(){
      let body;try{body=JSON.parse(raw)}catch{return send(400,{})}
      if(!body||typeof body.id!=='string'||!/^[-a-z0-9]{16,64}$/.test(body.id))return send(400,{});
      const now=Date.now(),{id,action}=body;
      if(url.pathname==='/api/presence'){
        if(day!==new Date(now).toISOString().slice(0,10))clean(now);
        pilots.set(id,now);daily.add(id);
        return send(200,{active:pilots.size,daily:daily.size,day});
      }
      if(url.pathname!=='/api/match')return send(404,{});
      let room=[...rooms.values()].find(r=>r.players.has(id));
      if(action==='leave'){
        if(room&&room.id===body.room){room.players.delete(id);if(!room.players.size)rooms.delete(room.id)}
        return send(200,{});
      }
      if(action==='join'&&!room){
        room=[...rooms.values()].find(r=>r.start>now&&r.players.size<100);
        if(!room){
          if(rooms.size>=32)return send(503,{});
          room={id:randomUUID(),seed:randomInt(1e9),start:now+60000,players:new Map()};
          rooms.set(room.id,room);
        }
        room.players.set(id,{key:randomUUID(),time:now,hits:[],last:0});
        if(room.players.size===100)room.start=now;
      }
      if(!room||action!=='join'&&room.id!==body.room)return send(410,{});
      const player=room.players.get(id),all=[...room.players.values()];
      player.time=now;
      const left=Math.max(0,room.start-now);
      if(!left&&action==='state'){
        const a=body.state;
        if(!Array.isArray(a)||a.length!==7||!a.every(v=>Number.isFinite(v)&&Math.abs(v)<2000))return send(400,{});
        player.state=a;
        if(a[4]>0&&Array.isArray(body.hits)&&now-player.last>=80){
          for(const hit of body.hits.slice(0,8)){
            const target=all.find(p=>p.key===hit?.key);
            if(!target?.state||target===player||target.hits.length>=32||!(hit.damage>0&&hit.damage<=250))continue;
            if(Math.hypot(a[0]-target.state[0],a[2]-target.state[2])<=350)target.hits.push({from:player.key,damage:Number(hit.damage)});
          }
          player.last=now;
        }
      }
      send(200,{room:room.id,seed:room.seed,key:player.key,left,bots:Math.min(100-all.length,Math.floor((60000-left)/600)),players:all.map(p=>({key:p.key,state:p.state})),hits:player.hits.splice(0)});
    }
    if(req.rawBody){if(req.rawBody.length>4096)return send(413,{});raw=req.rawBody.toString();processBody()}
    else req.on('end',processBody);
    return;
  }
}
