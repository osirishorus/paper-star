import {gateway} from '../gateway.mjs';
import {guard} from '../security/guard.mjs';
import {randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';
const guardrail=await guard();
let g;
try {
  g=await gateway(guardrail.config);
  const drive=randomUUID();
  const b=await g.call('star_intake',{drive});
  console.log(b.proof);
  assert.deepEqual(b.proof.receipts.map(r=>r.status),[200,403,403]);
  assert.deepEqual(guardrail.ledger,['GET /inventory']);
  assert.equal(b.covered,10);
  const p=await g.call('star_try',{drive,gift:'Sketchbook'});
  assert.equal(p.gain,4);
  const n=await g.call('star_receive',{drive,version:p.version,gift:p.gift});
  assert.equal(n.covered,14);
  guardrail.proxy.kill('SIGTERM');
  await new Promise(ok=>guardrail.proxy.once('exit',ok));
  await assert.rejects(g.call('star_intake',{drive:randomUUID()}));
  assert.deepEqual(guardrail.ledger,['GET /inventory']);
  console.log('PASS   Live protected intake, denial checks, assignment and fail-closed test.');
}finally {g?.close();guardrail.close()}
