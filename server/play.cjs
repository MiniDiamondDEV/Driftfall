// Run with node server/play.cjs, then open http://127.0.0.1:8787
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const pilots=new Map(),rounds=new Map();
const types={js:'text/javascript',css:'text/css',html:'text/html',ttf:'font/ttf',woff2:'font/woff2',svg:'image/svg+xml',webp:'image/webp',png:'image/png',wav:'audio/wav',mp3:'audio/mpeg'};
http.createServer((req,res)=>{
  const url=new URL(req.url,'http://localhost'),q=url.searchParams,now=Date.now();
  function send(code,data){
    res.writeHead(code,{'content-type':'application/json','cache-control':'no-store'});
    res.end(JSON.stringify(data));
  }
  for(const table of [pilots,rounds])for(const [id,p] of table)if(p.expires<now)table.delete(id);
  if(url.pathname==='/api/presence'){
    const id=q.get('id'),mode=q.get('mode'),name=q.get('name')||'';
    if(!/^[a-z0-9-]{8,48}$/.test(id)||!['Lobby','Training','Battle Royale','Freeplay'].includes(mode))return send(400,{});
    pilots.set(id,{name:name.slice(0,24),mode,expires:now+22000});
    return send(200,[...pilots].filter(([key])=>key!==id).map(([,p])=>({name:p.name,mode:p.mode})));
  }
  if(url.pathname==='/api/match'){
    const mode=q.get('mode');
    if(!['solo','freeplay'].includes(mode))return send(400,{});
    if(req.method==='DELETE'){
      rounds.delete(Number(q.get('seed')));return send(200,{});
    }
    if(rounds.size>=32)return send(503,{});
    let seed;
    do seed=Math.floor(Math.random()*1e9);while(rounds.has(seed));
    rounds.set(seed,{mode,expires:now+15000});
    return send(200,{seed,mode});
  }
  const file=url.pathname==='/'?'index.html':url.pathname.slice(1);
  if(!/^(dev\/(?:(?:season-stock|kit-data|flight-lab)\.js|(?:bolt|pulse|salvo|dome)\.wav)|index\.html|account\.(?:html|js)|favicon\.svg|(assets|styles|vendor|src|art|game)\/[\w./-]+)$/.test(file)||file.includes('..'))return send(404,{});
  fs.readFile(path.join(__dirname,'..',file),(err,data)=>{
    if(err)return send(404,{});
    res.setHeader('Content-Type',types[file.split('.').pop()]||'application/octet-stream');res.end(data);
  });
}).listen(8787,'127.0.0.1',()=>console.log('Driftfall · http://127.0.0.1:8787 · Ctrl+C to stop'));
