// Values are whole dollars. Only the coordinator decides which gifts are interchangeable.
export function check(condition, message) {
  if (!condition) throw new Error(message);
}
export function validate(input) {
  const {catalog, families} = input ?? {};
  check(Array.isArray(catalog) && catalog.length && catalog.length <= 24, "Use 1–24 gift types.");
  check(Array.isArray(families) && families.length && families.length <= 32, "Use 1–32 families.");
  const gifts = new Set(), ids = new Set();
  for (const row of catalog) {
    check(Array.isArray(row) && row.length === 3, "Expected [gift, dollars, count].");
    const [name, price, count] = row;
    check(typeof name === "string" && /^[A-Za-z][A-Za-z0-9 -]{0,23}$/.test(name) &&
      name.trim() === name && !gifts.has(name), "Invalid or duplicate gift.");
    check(Number.isInteger(price) && price > 0 && price <= 9999 && Number.isInteger(count) &&
      count >= 0 && count <= 9999, "Invalid unit price or stock.");
    gifts.add(name);
  }
  let size = 0;
  for (const row of families) {
    check(Array.isArray(row) && row.length === 2, "Expected [bag ID, choices].");
    const [id, kids] = row;
    check(typeof id === "string" && /^[A-Z][A-Z0-9-]{0,11}$/.test(id) && !ids.has(id), "Use unique uppercase bag IDs.");
    ids.add(id);
    check(Array.isArray(kids) && kids.length && kids.length <= 8, "Use 1–8 children per bag.");
    size += kids.length;
    for (const list of kids) check(Array.isArray(list) && list.length && list.length <= 6 &&
      list.every(g => gifts.has(g)) && new Set(list).size === list.length, "Invalid gift choices.");
  }
  check(size <= 100, "Maximum 100 children per drive.");
  return structuredClone({catalog, families});
}

// Integral min-cost flow. Each augmenting path can move an earlier child's gift
// through an arbitrary chain of approved substitutes via reverse edges.
function assign(state, target, shopping = false) {
  const {catalog, families, sealed, bags} = state;
  const stock = new Map(catalog.map(([g,,n]) => [g,n]));
  const result = families.map(() => null), slots = [];
  families.forEach(([,kids],i) => {
    if (sealed.includes(i)) {
      result[i] = bags[i].slice();
      for (const g of bags[i]) stock.set(g,stock.get(g)-1);
    } else if (target.has(i)) {
      result[i] = [];
      kids.forEach((options,j) => slots.push({i,j,options}));
    }
  });
  const sink = 1 + slots.length + catalog.length;
  const graph = Array.from({length:sink+1},()=>[]);
  function edge(a,b,capacity,cost) {
    const f = {to:b,capacity,cost}, r = {to:a,capacity:0,cost:-cost};
    f.reverse=r; r.reverse=f; graph[a].push(f); graph[b].push(r); return f;
  }
  const nodes = new Map(), purchases = [];
  catalog.forEach(([g,price],idx) => {
    const n = 1+slots.length+idx;
    nodes.set(g,n);
    edge(n,sink,stock.get(g),0);
    if (shopping) purchases.push([g,price,edge(n,sink,slots.length,price*100000)]);
  });
  slots.forEach((s,k) => {
    edge(0,k+1,1,0);
    const old = bags[s.i]?.[s.j];
    // <=100 children, <=5 ranks lost per child. One change costs more than all ranks.
    s.links = s.options.map((g,rank) => edge(k+1,nodes.get(g),1,rank+(old && old!==g ? 600 : 0)));
  });
  for (let sent=0; sent<slots.length; sent++) {
    const d=graph.map(()=>Infinity), prev=[], queue=[0], queued=new Set(queue);
    d[0]=0;
    for(let p=0;p<queue.length;p++) {
      const a=queue[p]; queued.delete(a);
      for(const e of graph[a]) {
        if(e.capacity>0 && d[e.to]>d[a]+e.cost) {
          d[e.to]=d[a]+e.cost; prev[e.to]=e;
          if(!queued.has(e.to)) { queued.add(e.to); queue.push(e.to); }
        }
      }
    }
    if(!prev[sink]) return null;
    for(let b=sink;b!==0;) {
      const e=prev[b]; e.capacity--; e.reverse.capacity++; b=e.reverse.to;
    }
  }
  for(const s of slots) result[s.i].push(s.options[s.links.findIndex(e=>e.capacity===0)]);
  const basket=purchases.filter(([,,e])=>e.reverse.capacity).map(([gift,price,e])=>({gift,price,count:e.reverse.capacity}));
  return {bags:result,basket,cost:basket.reduce((t,b)=>t+b.count*b.price,0)};
}

// First feasible family in intake order. Never remove coverage from an earlier
// commitment, even if doing so would raise a global headcount.
function plan(state) {
  const target=new Set();
  state.bags.forEach((bag,i)=>{if(bag) target.add(i)});
  let answer=state.bags;
  state.families.forEach((_,i)=>{
    if(target.has(i)) return;
    target.add(i);
    const trial=assign(state,target);
    if(trial) answer=trial.bags;
    else target.delete(i);
  });
  state.bags=answer;
  return state;
}
export function create(input) {
  const data=validate(input);
  return plan({...data,version:1,bags:data.families.map(()=>null),sealed:[],history:[]});
}
function summary(s) {
  return {covered:s.bags.reduce((t,b)=>t+(b?.length||0),0),
    children:s.families.reduce((t,[,kids])=>t+kids.length,0),
    ready:s.bags.filter(Boolean).length};
}
function receive(s,gift) {
  const next=structuredClone(s);
  const row=next.catalog.find(([g])=>g===gift);
  check(row && row[2]<9999,"Unknown gift or stock limit reached.");
  row[2]++;
  return plan(next);
}
export function preview(s,gift) {
  const n=receive(s,gift), changes=[], added=[];
  n.bags.forEach((bag,i)=>{
    const id=s.families[i][0];
    if(bag && !s.bags[i]) added.push({id,gifts:bag});
    else bag?.forEach((to,j)=>{
      const from=s.bags[i][j];
      if(from!==to) changes.push({id,slot:j+1,from,to});
    });
  });
  // Follow the released item, so the packing instructions read in physical order.
  const moves=[];
  let available=gift;
  while(changes.length) {
    const idx=changes.findIndex(m=>m.to===available);
    const [m]=changes.splice(Math.max(0,idx),1);
    moves.push(m); available=m.from;
  }
  return {version:s.version,gift,price:n.catalog.find(([g])=>g===gift)[1],
    gain:summary(n).covered-summary(s).covered,moves,added,after:summary(n)};
}
export function board(s) {
  const {basket,cost}=assign(s,new Set(s.families.keys()),true);
  const options=s.catalog.filter(([,,count])=>count<9999).map(([g])=>preview(s,g))
    .sort((a,b)=>b.gain-a.gain || a.price-b.price || a.moves.length-b.moves.length);
  return {...s,...summary(s),options,basket,cost};
}
export function update(s, action, args) {
  check(s.version===args.version,"Board changed. Refresh before confirming.");
  let next, event;
  if(action==="star_receive") {
    event=preview(s,args.gift);
    next=receive(s,args.gift);
  } else {
    check(action==="star_seal","Unknown action.");
    const i=s.families.findIndex(([id])=>id===args.id);
    check(s.bags[i] && !s.sealed.includes(i),"Select a ready, unsealed bag.");
    next=structuredClone(s); next.sealed.push(i); event={id:args.id};
  }
  next.version++;
  next.history=[{action,...event,version:next.version},...s.history].slice(0,20);
  return next;
}
