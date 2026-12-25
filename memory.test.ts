import test from 'node:test';
import assert from 'node:assert/strict';
import {handle} from './server.ts';
import {visitMemory} from './memory.ts';
const turns=(...lines:string[])=>lines.map((text,i)=>({text,who:i%2?'Margaret' as const:'Student' as const}));
const question="When did we agree I'd come back?";
test('accepted and revised plans retain the resident response and order',async()=>{
  const history=turns('Shall I come back after tea?','That would be lovely.','How about tomorrow instead?','No, after tea please.',question);
  await handle('turn',{scenario:'tea',history},async(_,data:any)=>{
    assert.deepEqual(data.memory.plans,[{student:history[0].text,margaret:history[1].text},{student:history[2].text,margaret:history[3].text}]);
    return {action:'reply',text:'After tea.'};
  });
});
test('pending offers are never paired with an earlier resident reply',()=>{
  assert.deepEqual(visitMemory(turns('Hello','Hi','Shall I come back tomorrow?')).plans,[]);
});
test('a new session has no earlier agreement',async()=>{
  for(const scenario of ['tea','privacy']){
    const result=await handle('turn',{scenario,history:turns(question)},async()=>{throw Error('unexpected call')});
    assert.match(result.text,/agreed on a time yet/);
  }
});
