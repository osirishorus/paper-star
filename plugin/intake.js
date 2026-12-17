import http from 'node:http';
import https from 'node:https';
import {check} from './engine.js';

function request(config,method,path) {
  return new Promise((resolve,reject)=>{
    const host='192.0.2.44', port=39267, authority=host+':'+port;
    const tunnel=http.request({hostname:'127.0.0.1',port:config.port,method:'CONNECT',path:authority,headers:{Host:authority},timeout:4500,agent:false});
    tunnel.on('error',reject).on('timeout',()=>tunnel.destroy(Error('OpenShell timeout')));
    tunnel.on('connect',(res,socket,head)=>{
      if(res.statusCode!==200||head.length){socket.destroy();reject(Error('No OpenShell tunnel'));return}
      const agent=new https.Agent({keepAlive:false});
      const make=agent.createConnection.bind(agent);
      agent.createConnection=(opts,cb)=>make({...opts,socket},cb);
      const req=https.request({hostname:host,port,method,path,agent,ca:config.ca,timeout:4500},reply=>{
        let text='';
        reply.setEncoding('utf8');
        reply.on('data',d=>{text+=d;if(text.length>32768)reply.destroy(Error('Oversized reply'))});
        reply.on('error',reject);
        reply.on('end',()=>{
          try {
            const data=JSON.parse(text);
            const receipt={method,path,status:reply.statusCode,requestId:reply.headers['x-openshell-request-id'],
              policy:reply.headers['x-openshell-policy']??null,reason:data.error??null,layer:data.layer??null};
            resolve({data,receipt});
          }catch(e){reject(e)}
        });
      });
      req.on('error',reject).on('timeout',()=>req.destroy(Error('Warehouse timeout')));req.end();
    });
    tunnel.end();
  });
}
export async function intake(config) {
  check(config?.port && config.ca && config.policy==='within_boundary','Start the protected launcher first.');
  const receipts=[];
  let catalog;
  for(const [method,path] of [['GET','/inventory'],['GET','/donors'],['POST','/orders']]) {
    const {data,receipt:r}=await request(config,method,path);
    check(r.requestId,'Missing OpenShell request receipt.');
    if(path==='/inventory'){
      check(r.status===200 && data.catalog,'Inventory unavailable. No board created.');
      catalog=data.catalog;
    }else{
      check(r.status===403 && r.policy==='stock' && r.reason==='policy_denied' && r.layer==='l7' &&
        data.method===method && data.path===path,'Failed permission check. No board created.');
    }
    receipts.push(r);
  }
  const {version,policy,rejected,witness}=config;
  return {catalog,proof:{version,policy,rejected,witness,receipts}};
}
