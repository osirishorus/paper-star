import {board, check, create, preview, update} from "./engine.js";
import {sample} from "./sample.js";

import {intake} from './intake.js';
const text = {type:"string"};
const version = {type:"integer", minimum:1};
const definitions = {
  star_intake: ["Start a fresh synthetic drive via OpenShell. Check fixture permissions before saving.",{}],
  star_board: ["Read a drive, rank donations and find the cheapest basket.", {}],
  star_try: ["Preview one donation and its packing changes without committing it.", {gift:text}],
  star_receive: ["Record one physically received gift after coordinator confirmation. Pass the preview version.", {version,gift:text}],
  star_seal: ["Freeze one complete bag after packing is confirmed. Cannot be undone in this drive.", {version,id:text}],
  star_create: ["Start a new drive with a de-identified JSON roster string. Cannot overwrite a drive.", {roster:text}]
};
export async function dispatch(store,name,args,config) {
  const {drive}=args;
  check(typeof drive==="string" && /^[a-z0-9-]{1,40}$/.test(drive),"Invalid drive ID.");
  if(name==="star_intake"){
    check(!await store.lookup(drive),"Drive already exists.");
    const {catalog,proof}=await intake(config);
    const s={...create({families:sample.families,catalog}),proof};
    check(await store.registerIfAbsent(drive,s),"Drive already exists.");
    return board(s);
  }
  if(name==="star_create") {
    check(typeof args.roster==="string" && args.roster.length<=50000,"Invalid roster.");
    const s=create(JSON.parse(args.roster));
    check(await store.registerIfAbsent(drive,s),"Drive already exists. Use a new ID.");
    return board(s);
  }
  const obs=await store.observe(drive);
  check(obs.value,"Drive not found.");
  const s=obs.value;
  if(name==="star_board") return board(s);
  if(name==="star_try") return preview(s,args.gift);
  const next=update(s,name,args);
  const result=await store.compareAndApply(drive,obs.comparison,{operation:"update",action:"set",value:next});
  check(result.status==="applied","Board changed. Refresh before confirming.");
  return board(next);
}
export default {
  id:"paper-star",name:"Paper Star",
  register(api) {
    let store; const config=api.pluginConfig;
    for(const [name,[description,fields]] of Object.entries(definitions)) {
      const properties={drive:{type:"string",description:"Shared coordinator drive ID, lowercase letters, digits and dashes."},...fields};
      api.registerTool({
        name, label:name, description,
        parameters:{type:"object",properties,required:Object.keys(properties),additionalProperties:false},
        async execute(_call,args) {
          store ??= api.runtime.state.openKeyedStoreV2({namespace:"drives",maxEntries:256,overflowPolicy:"reject-new"});
          let details;
          try { details=await dispatch(store,name,args,config); }
          catch(e) { details={error:e instanceof SyntaxError?"Invalid JSON roster.":e.message}; }
          return {content:[{type:"text",text:JSON.stringify(details)}],details};
        }
      });
    }
  }
};
