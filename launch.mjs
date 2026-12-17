import {gateway} from './gateway.mjs';
import {page} from './build.mjs';
import {createServer} from 'node:http';
import {randomBytes} from 'node:crypto';
import {guard} from './security/guard.mjs';
const boundary=await guard();
let g;
try{g=await gateway(boundary.config)}catch(e){boundary.close();throw e}
process.once('exit',boundary.close);
const key='/'+randomBytes(20).toString('hex')+'/';
let origin;
const server=createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store');
  res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('Content-Security-Policy',"default-src 'none'; font-src data:; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'");
  if('http://'+req.headers.host!==origin){res.writeHead(403).end();return}
  if(req.url===key && req.method==='GET'){
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'}).end(page(true));return;
  }
  if(req.url!==key+'call'||req.method!=='POST'||req.headers.origin!==origin||req.headers['content-type']!=='application/json'){
    res.writeHead(403).end();return;
  }
  res.setHeader('Content-Type','application/json');
  try{
    let body='';
    req.setEncoding('utf8');
    for await(const chunk of req){body+=chunk;if(body.length>65000)throw Error('Roster too large.')}
    const {tool,args}=JSON.parse(body);
    const result=await g.call(tool,args);
    if(tool==='star_intake'){
      if(boundary.ledger.some(x=>x!=='GET /inventory'))throw Error('Unexpected application access.');
      for(const r of result.proof.receipts)console.log('OpenShell',r.status,r.method,r.path,r.requestId);
    }
    res.end(JSON.stringify(result));
  }catch(e){res.writeHead(400).end(JSON.stringify({error:e.message}))}
});
server.listen(0,'127.0.0.1',()=>{
  origin='http://127.0.0.1:'+server.address().port;
  console.log('\nPaper Star is ready. Open this private local link in your browser.\n'+origin+key+'\n');
});
const close=()=>{server.close();g.close()};
process.once('SIGTERM',close);process.once('SIGINT',close);
g.child.once('exit',()=>{server.close();boundary.close()});
