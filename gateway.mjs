import {spawn} from 'node:child_process';
import {randomBytes} from 'node:crypto';
import {mkdirSync, writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import net from 'node:net';

const root=fileURLToPath(new URL('.',import.meta.url));
export const actions=['star_intake','star_board','star_try','star_receive','star_seal','star_create'];
export async function gateway(guardConfig) {
  const probe=net.createServer();
  await new Promise((ok,fail)=>probe.once('error',fail).listen(0,'127.0.0.1',ok));
  const port=probe.address().port;
  await new Promise(ok=>probe.close(ok));
  const home=resolve(root,guardConfig?'.protected-drive':'.paper-star');
  mkdirSync(home,{recursive:true,mode:0o700});
  const config=resolve(home,'openclaw.json');
  const token=randomBytes(32).toString('hex');
  const settings={
    gateway:{mode:'local',bind:'loopback',port,auth:{mode:'token'},controlUi:{enabled:false}},
    agents:{defaults:{workspace:resolve(home,'workspace'),heartbeat:{every:'0m'}}},
    plugins:{allow:['paper-star'],load:{paths:[resolve(root,'plugin')]},entries:{'paper-star':{enabled:true,config:guardConfig||{}}},slots:{memory:'none'}},
    tools:{allow:actions},discovery:{mdns:{mode:'off'}},cron:{enabled:false},update:{checkOnStart:false}
  };
  writeFileSync(config,JSON.stringify(settings,null,2),{mode:0o600});
  const env={...process.env,OPENCLAW_HOME:home,OPENCLAW_STATE_DIR:home,OPENCLAW_CONFIG_PATH:config,
    OPENCLAW_GATEWAY_TOKEN:token,OPENCLAW_GATEWAY_PORT:String(port),OPENCLAW_DISABLE_BONJOUR:'1'};
  const child=spawn(process.execPath,[resolve(root,'node_modules/openclaw/openclaw.mjs'),'gateway','run','--port',String(port)],{env,stdio:'inherit'});
  const close=()=>{if(child.exitCode===null) child.kill('SIGTERM')};
  process.once('exit',close);
  const origin='http://127.0.0.1:'+port;
  try {
    for(let i=0;i<450;i++) {
      if(child.exitCode!==null) throw Error('OpenClaw exited. Check the Gateway output.');
      if(await fetch(origin+'/readyz',{signal:AbortSignal.timeout(1000)}).then(r=>r.ok).catch(()=>false)) break;
      await delay(200);
      if(i===449) throw Error('OpenClaw startup timed out.');
    }
    async function call(tool,args) {
      if(!actions.includes(tool)) throw Error("Unknown action");
      const response=await fetch(origin+'/tools/invoke',{method:'POST',headers:{'Authorization':'Bearer '+token,'Content-Type':'application/json'},
        body:JSON.stringify({tool,args,sessionKey:'main'}),signal:AbortSignal.timeout(30000)});
      const reply=await response.json();
      if(!reply.ok) throw Error(reply.error?.message || 'OpenClaw rejected the request.');
      const data=reply.result.details ?? JSON.parse(reply.result.content[0].text);
      if(data.error) throw Error(data.error);
      console.log('OpenClaw  /tools/invoke  '+tool+'  '+response.status+'  v'+data.version);
      return data;
    }
    return {call,close,child};
  } catch(e) {close();throw e;}
}
