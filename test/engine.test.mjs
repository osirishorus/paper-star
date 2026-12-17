import test from 'node:test';
import assert from 'node:assert/strict';
import {sample} from '../plugin/sample.js';
import {create,board,update,preview} from '../plugin/engine.js';
const start=()=>create(sample);
const seal=(s,id)=>update(s,'star_seal',{id,version:s.version});
const get=(s,gift)=>update(s,'star_receive',{gift,version:s.version});
test('the cheapest donation moves two gifts and completes four slots',()=>{
  const s=start(), b=board(s);
  assert.equal(b.cost,6); assert.equal(b.covered,10);
  const p=preview(s,'Sketchbook');
  assert.deepEqual(p.moves.map(m=>[m.id,m.from,m.to]),[['P-01','Train','Sketchbook'],['P-02','Telescope','Train']]);
  assert.equal(p.gain,4); assert.equal(p.added[0].id,'P-04');
  assert.deepEqual(s,start());
  const after=board(get(s,'Sketchbook'));
  assert.equal(after.cost,0); assert.equal(after.covered,14);
});
test('sealing changes the cheapest recommendation',()=>{
  const a=seal(start(),'P-01'), b=seal(a,'P-02');
  assert.equal(board(a).cost,24); assert.equal(board(b).cost,42);
  assert.equal(preview(a,'Sketchbook').gain,0);
  assert.equal(preview(b,'Train').gain,0);
  assert.deepEqual(get(b,'Sketchbook').bags,b.bags);
});
test('stale confirmations, empty bags, duplicates and invalid items fail',()=>{
  const a=seal(start(),'P-01');
  assert.throws(()=>update(a,'star_receive',{version:1,gift:'Chess'}),/Refresh/);
  assert.throws(()=>seal(a,'P-04')); assert.throws(()=>seal(a,'P-01'));
  assert.throws(()=>get(a,'Bike'));
});
test('only known types and validated roster identifiers',()=>{
  for(const row of [['#',1,1],['A',1,-1],['A',1.3,3],['A',1,0]]) {
    assert.throws(()=>create({catalog:[row],families:[['F',[['B']]]]}));
  }
  assert.throws(()=>create({...sample,families:sample.families.concat(sample.families)}));
});
test('zero immediate gains can require a basket',()=>{
  const s=create({catalog:[['A',3,0],['B',7,0]],families:[['F',[['A'],['B']]]]});
  assert.equal(board(s).options[0].gain,0);
  assert.equal(board(s).cost,10); assert.equal(board(get(s,'A')).cost,7);
  assert.equal(board(get(get(s,'A'),'B')).covered,2);
});
test('six hundred seeded rosters agree with exhaustive shopping oracle and preserve all invariants',()=>{
  let seed=74073;
  function rnd(n) {seed=seed*16807%2147483647;return seed%n}
  for(let t=0;t<600;t++){
    const catalog=['A','B','C'].map(g=>[g,1+rnd(20),rnd(3)]);
    const families=Array.from({length:3},(_,i)=>['F'+i,Array.from({length:1+rnd(2)},()=>{
      const g=rnd(3);return [catalog[g][0],catalog[(g+1+rnd(2))%3][0]];
    })]);
    let s=create({catalog,families});
    if(s.bags[0] && rnd(2)) s=seal(s,'F0');
    const options=families.flatMap(([,slots],i)=>s.sealed.includes(i)?s.bags[i].map(g=>[g]):slots);
    function enumerate(i,left) {
      if(i===options.length) return 0;
      return Math.min(...options[i].map(g=>{
        const j=catalog.findIndex(r=>r[0]===g), next=left.slice();
        return (next[j]-->0 ? 0 : catalog[j][1])+enumerate(i+1,next);
      }));
    }
    assert.equal(board(s).cost,enumerate(0,catalog.map(r=>r[2])));
    for(const [gift] of catalog){
      const n=get(s,gift);
      for(const [g,,stock] of n.catalog) assert.ok(n.bags.flat().filter(x=>x===g).length<=stock);
      n.bags.forEach((bag,i)=>{
        if(s.sealed.includes(i)) assert.deepEqual(bag,s.bags[i]);
        if(s.bags[i]) assert.ok(bag);
        if(!bag) return;
        assert.equal(bag.length,families[i][1].length);
        bag.forEach((g,j)=>assert.ok(families[i][1][j].includes(g)));
      });
    }
  }
});
