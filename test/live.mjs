import {gateway} from '../gateway.mjs';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {sample} from '../plugin/sample.js';
const g=await gateway();
const drive=randomUUID();
try {
 await g.call('star_create',{drive,roster:JSON.stringify(sample)});
 const b=await g.call('star_board',{drive});
 assert.equal(b.covered,10);
 const p=await g.call('star_try',{drive,gift:'Sketchbook'});
 assert.equal(p.gain,4);
 const args={drive,version:p.version,gift:p.gift};
 const race=await Promise.allSettled([g.call('star_receive',args),g.call('star_receive',args)]);
 assert.equal(race.filter(r=>r.status==='fulfilled').length,1);
 const after=await g.call('star_board',{drive});
 assert.equal(after.covered,14);
 assert.equal(after.catalog[0][2],1);
 const sealed=await g.call('star_seal',{drive,version:2,id:'P-04'});
 assert.deepEqual(sealed.sealed,[3]);
 const other=await g.call('star_create',{drive:randomUUID(),roster:JSON.stringify(sample)});
 assert.equal(other.cost,6);
 console.log("PASS   OpenClaw integration, two concurrent receipts, sealed bag and roster import.");
} finally {g.close()}
