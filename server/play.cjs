// Run with node server/play.cjs, then open http://127.0.0.1:8787
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const station=require('../account-api/station.cjs');
const types={js:'text/javascript',css:'text/css',html:'text/html',ttf:'font/ttf',woff2:'font/woff2',svg:'image/svg+xml',webp:'image/webp',png:'image/png',wav:'audio/wav',mp3:'audio/mpeg'};
http.createServer((req,res)=>{
  const url=new URL(req.url,'http://localhost'),q=url.searchParams,now=Date.now();
  if(url.pathname.startsWith('/api/'))return station(req,res);
  const file=url.pathname==='/'?'index.html':url.pathname.slice(1);
  if(file.startsWith('dev/')||!/^(dev\/(?:(?:season-stock|kit-data|flight-lab)\.js|(?:bolt|pulse|salvo|dome)\.wav)|index\.html|moderation\.(?:html|js)|account\.(?:html|js)|favicon\.svg|(assets|styles|vendor|src|art|game)\/[\w./-]+)$/.test(file)||file.includes('..'))return send(404,{});
  fs.readFile(path.join(__dirname,'..',file),(err,data)=>{
    if(err)return send(404,{});
    res.setHeader('Content-Type',types[file.split('.').pop()]||'application/octet-stream');res.end(data);
  });
}).listen(8787,'127.0.0.1',()=>console.log('Driftfall · http://127.0.0.1:8787 · Ctrl+C to stop'));
