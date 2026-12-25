import test from 'node:test';
import assert from 'node:assert/strict';
import {handle} from './server.ts';
const turn=(text:string)=>({scenario:'tea',history:[{who:'Student',text}]});
test('explicit distress pauses before generation',async()=>{
  const r=await handle('turn',turn("I'm panicking. I need to stop."),async()=>{throw Error('unexpected call')});
  assert.equal(r.action,'pause');
});
test('question about Margaret is sent to role-play',async()=>{
  assert.equal((await handle('turn',turn('Are you panicking?'),async()=>({action:'reply',text:'I just want my tea.'}))).action,'reply');
});
test('malformed reply rejected',async()=>{await assert.rejects(handle('turn',turn('Hi'),async()=>({action:'invalid'})));});
test('empty debrief needs no provider',async()=>{
  const feedback=await handle('feedback',{scenario:'privacy',history:[]},async()=>{throw Error('unexpected call')});
  assert.equal(feedback.consent.insufficient,true);
  assert.equal(feedback.consent.observation,'Insufficient evidence.');
});
