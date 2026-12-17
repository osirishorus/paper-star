const app=document.querySelector('main'), dlg=document.querySelector('dialog');
const svg=(body,box='0 0 80 80')=>`<svg aria-hidden="true" viewBox="${box}" xmlns="http://www.w3.org/2000/svg">${body}</svg>`;
const star=(on=true,c='#d7532d')=>svg(`<path d="M40 3 51 26 77 30 58 49 63 76 40 63 17 76 22 49 3 30 29 26Z" fill="${on?c:'#e2ddcc'}"/>`);
const shine=svg('<path fill="#ffce65" d="M40 8Q44 39 68 42Q44 46 40 76Q36 46 11 42Q36 39 40 8M68 2Q69 12 78 15Q69 17 68 27Q66 17 57 15Q66 12 68 2M10 55Q12 63 19 65Q12 67 10 76Q8 67 1 65Q8 63 10 55"/>');
const arrow=svg('<path d="M2 15H43M34 5 45 15 34 25" fill="none" stroke-width="2.7" stroke="#edc16d" stroke-linecap="round"/>','0 0 48 30');
function art(g) {
 const icons={
 Sketchbook:'<g transform="rotate(-10 40 40)"><rect x="15" y="13" width="48" height="59" rx="4" fill="#fff8df"/><rect x="15" y="8" width="48" height="59" rx="4" fill="#ec6841"/><path d="M23 8V67M11 17H19M11 27H19M11 37H19M11 47H19M11 57H19"/><path d="m43 21 4 9 10 1-7 8 2 10-9-5-9 5 2-10-7-8 10-1z" fill="#ffdb76" stroke="none"/></g><path d="M45 64 68 25 74 29 51 68 43 73Z" fill="#f7c952"/>',
 Train:'<path d="M9 37H44V53H9ZM44 15H70V54H44Z" fill="#cf4932"/><path d="M40 10H73V17H40ZM15 36V20H25V36M11 20V15H29V20Z" fill="#287566"/><path d="M51 23H63V36H51Z" fill="#f8dcc2"/><path d="M9 52H73V59H9ZM8 55 2 65H13Z" fill="#edaf37"/><circle cx="24" cy="62" r="8" fill="#487e72"/><circle cx="55" cy="57" r="14" fill="#487e72"/><circle cx="55" cy="57" r="6" fill="#ffe796"/>',
 Telescope:'<path d="M42 34 21 71M42 34 63 71M42 34V68" stroke-width="5"/><path d="M9 39 65 10 73 29 14 49Z" fill="#edae32"/><path d="M56 14 67 8 76 30 64 33ZM6 39 15 35 21 48 12 52Z" fill="#d7532d"/><circle cx="42" cy="39" r="6" fill="#f6ebd4"/><path d="M46 20 53 36"/>',
 Box:'<path d="M10 34H70V71H10Z" fill="#da5832"/><path d="M6 22H74V37H6Z" fill="#e96f4c"/><path d="M34 23H46V71H34Z" fill="#ffd462"/><path d="M40 22C-4 20 24-13 40 22C54-14 86 19 40 22Z" fill="#ffca59"/>'
 };
 return svg(`<g stroke="#153f38" stroke-width="2.8" stroke-linejoin="round" stroke-linecap="round" fill="none">${icons[g]||icons.Box}</g>`);
}
const safe=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const code=()=> 'winter-'+crypto.randomUUID().slice(0,8);
let drive=code(), data, selected=0, last='', pending=false, localState;
async function invoke(tool,params={}){
 let r;
 if(live){
   const response=await fetch('call',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({tool,args:{...params,drive:params.drive||drive}})});
   r=await response.json();
   if(!response.ok||r.error)throw Error(r.error||'OpenClaw rejected this request.');
 }else{
   if(tool==='star_create')localState=create(JSON.parse(params.roster));
   if(tool==='star_board'&&!localState)localState=create(sample);
   if(tool==='star_receive'||tool==='star_seal')localState=update(localState,tool,params);
   r=tool==='star_try'?preview(localState,params.gift):board(localState);
 }
 last=live?`OpenClaw  ·  ${tool}  ·  HTTP 200  ·  v${r.version}`:'Local preview  ·  resets on reload';
 return r;
}
function header(){
 return `<header><div class="logo row">${star()} Paper Star</div><nav>
 <div class="status"><i class="dot ${live?'':'off'}"></i>${live?'OpenClaw Gateway':'Offline preview'}</div>
 ${data?.proof?'<button data-op="proof">OpenShell receipts</button>':''}
 <button data-op="drive">Drives</button>${data?'<button data-op="print">Print slips</button>':''}</nav></header>`
}
function intro(){
 app.innerHTML=header()+`<div class="title"><div><div class="eyebrow">Holiday toy drive &nbsp; / &nbsp; Synthetic data</div><h1>Keep siblings together.</h1></div></div>
 <div class="panel intro"><div><div class="eyebrow">OpenClaw &nbsp; + &nbsp; NVIDIA OpenShell</div>
 <h2>Check the shelf.<br>Leave donor records alone.</h2><p>Four families. Fourteen children. Each bag needs one approved gift per sibling before it can leave the table.</p>
 <button class="primary" data-op="start">Run protected intake <span>→</span></button></div>
 <div class="illustration">${shine}${art('Box')}${shine}</div></div>
 <div class="section"><h2>What can this workflow do?</h2></div>
 <div class="safety"><article><small>Allowed</small><h3>Read inventory</h3><p>Use the warehouse count to plan complete bags.</p></article><article><small>Blocked</small><h3>Read donor records</h3><p>Gift matching needs no names or email addresses.</p></article><article><small>Blocked</small><h3>Place an order</h3><p>A shopping suggestion must never spend money.</p></article></div>
 <p class="muted">This local demo checks both restrictions against a synthetic HTTPS service before saving the plan.</p>`;
}
function proofView(){
 const p=data.proof;
 return `<div class="eyebrow">NVIDIA OpenShell &nbsp; / &nbsp; network proxy</div><h2>One request got through.</h2>
 <p>OpenClaw ran three checks on the same mock warehouse. Only the inventory read reached its application.</p>
 ${p.receipts.map(r=>`<div class="log"><div class="split"><b>${r.method} ${r.path}</b><span class="tag ${r.status===200?'':'wait'}">${r.status===200?'200 allowed':'403 denied'}</span></div><code>${r.requestId}</code></div>`).join('')}
 <p class="muted">${p.version} · REST enforcement<br>Policy Prover · <b>${p.policy}</b><br>Adding ${p.witness} · <b>${p.rejected}</b></p>
 <footer><button data-op="save">Save evidence</button><button class="primary" data-op="close">See the plan →</button></footer>`;
}
function chain(p){
 const steps=p.moves.map(m=>[m.to,m.id+' · slot '+m.slot]);
 if(p.added.length) steps.push([p.moves.at(-1)?.from||p.gift,p.added.map(a=>a.id).join(', ')+' ready']);
 if(!steps.length)steps.push([p.gift,'Added to stock']);
 return steps.map(([g,label])=>`<div class="step"><div class="art">${art(g)}</div><strong>${g}</strong><span>${label}</span></div>`).join('<div class="arrow">'+arrow+'</div>');
}
function render(){
 const b=data, p=b.options[selected], done=b.covered===b.children;
 const starCount=b.children<=21?Array.from({length:b.children},(_,i)=>star(i<b.covered)).join(''):'';
 const picks=b.options.slice(0,3);
 if(selected>2)picks[2]=p;
 app.innerHTML=header()+`<div class="title"><div><div class="eyebrow">Toy drive &nbsp; / &nbsp; ${safe(drive)} &nbsp; / &nbsp; ${b.proof?'Protected intake':live?'Local roster':'Offline mode'}</div>
 <h1>${done?'Every bag is ready.':'What should we give?'}</h1></div>
 <div class="counter"><div class="count"><b>${b.covered} of ${b.children}</b><br>children covered</div><div class="stars">${starCount}</div></div></div>
 <div class="layout"><div class="card"><h2>${done?'Packing summary':'Next donation'}</h2>
 ${done?`<p>All siblings have an approved gift.</p>
 <div class="summary">${[['Complete bags',b.ready],['Sealed bags',b.sealed.length],['Still needed','$0']].map(([x,y])=>`<div class="split log"><b>${x}</b><h3>${y}</h3></div>`).join('')}</div>
 <button data-op="history">View activity</button>`:`<p>Ranked by children helped, then price.</p>
 ${picks.map(o=>`<button data-op="pick" data-i="${b.options.indexOf(o)}" class="pick ${p===o?'active':''}" aria-pressed="${p===o}"><span class="row">${art(o.gift)} ${o.gift}</span><span class="price">$${o.price}<em>+${o.gain}</em></span></button>`).join('')}
 <select aria-label="Select a gift from inventory"><option value="">All ${b.options.length} gift types</option>${b.options.map((o,i)=>`<option value="${i}">${o.gift} · $${o.price} · +${o.gain}</option>`).join('')}</select>`}
 </div><div class="panel"><div class="corner">${shine}</div>
 ${done?`<div class="eyebrow">Packing list &nbsp; / &nbsp; version ${b.version}</div>
 <h2>${b.children} gifts. ${b.ready} whole families.</h2>
 <p>Check each bag against its slip before sealing.</p>
 <div class="done">${art('Box')}<strong>${b.history.find(e=>e.gift)?'Received · '+b.history.find(e=>e.gift).gift:'No purchases needed'}</strong></div>
 <button class="primary" data-op="print">Print ${b.ready} packing slips <span>→</span></button>`:
 p?`<div class="eyebrow">${selected===0&&p.gain?'Best next gift':'Donation preview'} &nbsp; / &nbsp; $${p.price}</div>
 <h2>${p.gain?'One gift covers '+p.gain+' more.':'No new bag yet.'}</h2>
 <p>${p.gain?(p.moves.length?p.moves.length+' swap'+(p.moves.length===1?'':'s')+' within approved choices. ':'No swaps needed. ')+p.added.length+' more '+(p.added.length===1?'family':'families')+' ready.':'See the full shopping list for a complete solution.'}</p>
 <div class="chain">${chain(p)}</div>
 <button data-op="review" class="primary">Review ${p.gift.toLowerCase()} donation <span>→</span></button>`:'<h2>Inventory limit reached</h2>'}
 </div></div>
 <div class="split section"><h2>Family bags <span class="muted"> &nbsp; ${b.ready} of ${b.families.length} ready</span></h2>
 <button data-op="basket" class="link">${done?'Check inventory':'Cheapest way to finish · $'+b.cost} →</button></div>
 <div class="bags">${b.families.map(([id,k],i)=>{
   const bag=b.bags[i], sealed=b.sealed.includes(i);
   return `<article class="card bag"><div class="split"><b>${id}</b><span class="tag ${sealed?'sealed':bag?'':'wait'}">${sealed?'Sealed':bag?'Ready':'Waiting'}</span></div>
   <div class="items">${bag?bag.join(' · '):k.length+' siblings · waiting for a complete set'}</div>
   <button class="link" data-op="bag" data-i="${i}">${bag&&!sealed?'Review & seal':'View choices'}</button></article>`;
 }).join('')}</div>
 <div class="split receipt"><span>${last}</span><nav><button class="link" data-op="history">Activity</button>${live?'<button class="link" data-op="refresh">Refresh</button>':''}</nav></div>
 <div class="print">${b.bags.map((gifts,i)=>gifts?`<article><small>Paper Star · ${drive} · v${b.version}</small><h2>${b.families[i][0]} ${b.sealed.includes(i)?'· Sealed':''}</h2>${gifts.map((g,j)=>`<p>□ &nbsp; Slot ${j+1} &nbsp; ${g}</p>`).join('')}</article>`:'').join('')}</div>`;
}
function show(html){dlg.innerHTML=html;if(!dlg.open)dlg.showModal();dlg.scrollTop=0}
function modal(title,body,action=''){
 show(`<div class="eyebrow">Paper Star &nbsp; / &nbsp; ${safe(drive)}</div><h2>${title}</h2>${body}
 <footer><button data-op="close">${action?'Cancel':'Close'}</button>${action}</footer>`)
}
function details(p){
 return `<p>${p.moves.length?'Move gifts in this order.':'No swaps required.'}</p>${p.moves.map(m=>`<p><b>${m.id} · ${m.slot}</b> &nbsp; ${m.from} → ${m.to}</p>`).join('')}
 ${p.added.map(a=>`<hr><p><b>${a.id} ready</b><br>${a.gifts.join(' · ')}</p>`).join('')}`;
}
function save(file,obj){
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(obj,null,2)],{type:'application/json'}));a.download=file;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);
}
let review;
async function handle(op,i){
 if(op==='close'){dlg.close();return}
 if(op==='start'){
   data=await invoke('star_intake');render();show(proofView());return;
 }
 if(op==='proof'){show(proofView());return}
 if(op==='save'){save('OpenShell-receipts.json',data.proof);return}
 if(op==='print'){window.print();return}
 if(op==='pick'){selected=i;render();return}
 if(op==='drive'){
   modal('Manage drives',`<p>${live?'A new demo keeps earlier drives in OpenClaw. Use the code above the board to reopen one.':'Offline changes last until you reload or start another drive.'}</p><button data-op="new">New sample</button>
   ${live?'<label>Drive ID <input id="driveId" maxlength="40" placeholder="winter-…"></label><button data-op="open">Open saved drive</button>':''}<hr>
   <p>Paste a de-identified JSON roster. Each gift row lists name, unit price and stock. One list of acceptable gifts per child.</p>
   <textarea id="roster" aria-label="Roster JSON">{"catalog":[["Train",24,1],["Kite",9,0]],"families":[["B-01",[["Train"],["Kite"]]]]}</textarea>
   <button data-op="import">Create from JSON</button>`);return;
 }
 if(op==='new'){drive=code();data=null;localState=null;selected=0;dlg.close();await boot();return}
 if(op==='import'||op==='open'){
   const id=op==='open'?dlg.querySelector('#driveId').value.trim():code();
   const next=op==='open'?await invoke('star_board',{drive:id}):await invoke('star_create',{drive:id,roster:dlg.querySelector('#roster').value});
   drive=id;data=next;selected=0;dlg.close();render();return;
 }
 if(op==='refresh'){data=await invoke('star_board');selected=0;render();return}
 if(op==='history'){
   modal('Recent activity',data.history.map(h=>`<hr><b>v${h.version} · ${h.gift?'Received '+h.gift:'Sealed '+h.id}</b>${h.gift?details(h):''}`).join('')||'<p>No bags sealed or gifts received yet.</p>');return;
 }
 if(op==='basket'){
   modal('Finish for $'+data.cost,`<p>Minimum extra cost across all remaining bags with sealed gifts fixed.</p>${data.basket.map(b=>`<p><b>${b.count} × ${b.gift}</b> &nbsp; $${b.price*b.count}</p>`).join('')}
   <hr><h3>Inventory</h3>${data.catalog.map(([g,,n])=>`<div class="split log">${g}<b>${n-data.bags.flat().filter(x=>x===g).length} free / ${n} total</b></div>`).join('')}`);return;
 }
 if(op==='bag'){
   const [id,kids]=data.families[i],bag=data.bags[i];
   modal('Bag '+id,kids.map((k,j)=>`<p><b>Slot ${j+1} · ${bag?.[j]||'Pending'}</b><br>Approved&nbsp; ${k.join(' or ')}</p>`).join('')+
    (bag&&!data.sealed.includes(i)?'<hr><p>Seal only after packing. This freezes every gift in this bag for the rest of the drive.</p>':''),
    bag&&!data.sealed.includes(i)?`<button data-op="seal" data-i="${i}" class="primary">Seal ${id}</button>`:'');return;
 }
 if(op==='review'){
   review=await invoke('star_try',{gift:data.options[selected].gift});
   if(review.version!==data.version)throw Error('Board changed. Refresh first.');
   render();modal('Did the gift arrive?',details(review)+`<hr><p>Only confirm if you have the <b>${review.gift}</b> in hand. This records one gift. No order will be placed.</p>`,'<button data-op="receive" class="primary">Confirm receipt</button>');return;
 }
 if(op==='receive'||op==='seal'){
   data=op==='receive'?await invoke('star_receive',{gift:review.gift,version:review.version}):await invoke('star_seal',{id:data.families[i][0],version:data.version});
   dlg.close();selected=0;render();
 }
}
let timer;
function error(e){
 const n=document.querySelector('#notice');
 if(dlg.open)dlg.close();n.textContent=e.message;clearTimeout(timer);timer=setTimeout(()=>n.textContent='',6500);
}
document.addEventListener('click',async e=>{
 const b=e.target.closest('[data-op]');if(!b||pending)return;
 pending=true;b.disabled=true;
 try{await handle(b.dataset.op,Number(b.dataset.i))}catch(e){error(e)}finally{b.disabled=false;pending=false}
});
document.addEventListener('change',e=>{if(!pending&&e.target.tagName==='SELECT'&&e.target.value!=='')handle('pick',Number(e.target.value))});
async function boot(){if(live)intro();else {data=await invoke('star_board');render()}}
boot().catch(error);
