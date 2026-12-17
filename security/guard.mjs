import {spawn, spawnSync, execFileSync} from 'node:child_process';
import {readFileSync, writeFileSync, mkdtempSync, rmSync, existsSync, mkdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';
import {sample} from '../plugin/sample.js';
const cwd=fileURLToPath(new URL('.',import.meta.url));
const expect=(x,msg)=>{if(!x) throw Error(msg)};
export function proof(candidate='warehouse.yaml'){
  const result=spawnSync('bin/openshell-prover',['check',candidate,'--boundary','ceiling.yaml','--output','json'],{cwd,encoding:'utf8',timeout:15000});
  if(result.error) throw result.error;
  const verdict=JSON.parse(result.stdout);
  expect(verdict.prover_version==='0.1.13' && verdict.coverage.domains.includes('network_rest') &&
    verdict.exit_code===result.status,'Policy verification failed.');
  return verdict;
}
function certificates(path){
  // Two local trust roots. Nothing is installed into the system or browser trust store.
  function sign(...args){execFileSync('openssl',args,{cwd:path,stdio:'pipe'})}
  sign('req','-x509','-newkey','rsa:2048','-nodes','-keyout','ca.key','-out','ca.pem','-days','1','-subj','/CN=Paper Star fixture');
  sign('req','-newkey','rsa:2048','-nodes','-keyout','server.key','-out','server.csr','-subj','/CN=192.0.2.44');
  writeFileSync(join(path,'ext'),'subjectAltName=IP:192.0.2.44\nbasicConstraints=CA:FALSE\nextendedKeyUsage=serverAuth\n');
  sign('x509','-req','-in','server.csr','-CA','ca.pem','-CAkey','ca.key','-CAcreateserial','-out','server.pem','-days','1','-extfile','ext');
}
async function bind(s){
  await new Promise((ok,bad)=>s.once('error',bad).listen(0,'127.0.0.1',ok));
  return s.address().port;
}
export async function guard(){
  const version=execFileSync('bin/openshell-supervisor',['--version'],{cwd,encoding:'utf8'}).trim();
  expect(version==='openshell-supervisor 0.1.13','Unexpected supervisor version');
  execFileSync('bin/openshell',['policy','lint','warehouse.yaml'],{cwd});
  const actual=proof(), rejected=proof('too-wide.yaml');
  console.log(version,actual.result,'| proposed expansion:',rejected.result,rejected.counterexample?.method,rejected.counterexample?.path);
  expect(actual.result==='within_boundary' && actual.exit_code===0,'Policy exceeds ceiling or is indeterminate.');
  expect(rejected.result==='exceeds_boundary' && rejected.counterexample?.method==='POST' && rejected.counterexample.path==='/orders','Expected negative control failed.');
  const dir=mkdtempSync(join(tmpdir(),'paper-star-'));
  let proxy, fixture;
  function close(){
    proxy?.kill('SIGTERM');fixture?.close();
    rmSync(dir,{force:true,recursive:true});
  }
  try {
    certificates(dir);
    const ledger=[];
    // Synthetic origin only. If the policy is too broad, the harmless canaries
    // would return success here and the protected intake would refuse to commit.
    const origin=https.createServer({cert:readFileSync(join(dir,'server.pem')),key:readFileSync(join(dir,'server.key'))},(req,res)=>{
      const route=req.method+' '+req.url;
      ledger.push(route);
      console.log('Warehouse received',route);
      res.setHeader('Content-Type','application/json');
      res.end(JSON.stringify(route==='GET /inventory'?{catalog:sample.catalog}:{fixture:true}));
    });
    // TEST-NET-1 is a label inside a local test transport. No upstream TCP dial.
    fixture=http.createServer((req,res)=>res.writeHead(400).end());
    fixture.on('connect',(req,s,head)=>{
      if(req.url!=='192.0.2.44:39267') return s.destroy();
      s.write('HTTP/1.1 200 Connection Established\r\n\r\n');
      if(head.length)s.unshift(head);
      origin.emit('connection',s);
    });
    const port=await bind(fixture), probe=net.createServer(), listen=await bind(probe);
    await new Promise(ok=>probe.close(ok));
    const tls=join(dir,'trust'); mkdirSync(tls,{mode:0o700});
    proxy=spawn('bin/openshell-supervisor',['--role','network-proxy','--listen','127.0.0.1:'+listen,
      '--policy-rules','upstream/sandbox-policy.rego','--policy-data','warehouse.yaml',
      '--tls-dir',tls,'--additional-ca-bundle',join(dir,'ca.pem'),
      '--upstream-proxy','http://127.0.0.1:'+port],{cwd,stdio:'inherit'});
    const cert=join(tls,'openshell-ca.pem');
    for(let i=0;i<100&&!existsSync(cert)&&proxy.exitCode===null;i++)await delay(100);
    expect(existsSync(cert)&&proxy.exitCode===null,'OpenShell failed to start.');
    const config={port:listen,ca:readFileSync(cert,'utf8'),version,policy:actual.result,
      rejected:rejected.result,witness:rejected.counterexample.method+' '+rejected.counterexample.path};
    return {close,ledger,config,proxy};
  }catch(e){close();throw e}
}
