import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

function session(t: import('node:test').TestContext) {
  t.mock.timers.enable({apis:['setTimeout']});
  const nodes:Record<string,any>={};
  const get=(id:string)=>nodes[id]??={value:'tea',append(){},replaceChildren(){}};
  let mic:any;
  const sent:string[]=[];
  class Recognition {
    start(){mic=this}
    abort(){}
  }
  runInNewContext(readFileSync(new URL('./app.js',import.meta.url),'utf8'),{
    document:{getElementById:get,createElement:()=>({})},
    window:{SpeechRecognition:Recognition}, performance,setTimeout,clearTimeout,
    fetch:(_:string,options:any)=>{
      sent.push(JSON.parse(options.body).history.at(-1).text);
      return new Promise(()=>{});
    }
  });
  get('start').onclick();
  function result(...parts:[string,boolean][]){
    mic.onresult({results:parts.map(([transcript,isFinal])=>({0:{transcript},isFinal}))});
  }
  return {mic,get,result,sent,tick:(ms:number)=>t.mock.timers.tick(ms)};
}

test('interim words stay visible until corrected and finalized',t=>{
  const {get,result,sent,tick}=session(t);
  result(['I would',false]);
  tick(6000);
  assert.equal(get('caption').textContent,'I would');
  assert.deepEqual(sent,[]);
  result(["I wouldn't rush you.",true]);
  tick(899);
  assert.deepEqual(sent,[]);
  tick(1);
  assert.deepEqual(sent,["I wouldn't rush you."]);
});

test('new speech and interim tail each block a pending final prefix',t=>{
  const {mic,result,sent,tick}=session(t);
  result(['Take your time.',true]);
  tick(700);
  mic.onspeechstart();
  tick(2000);
  result(['Take your time.',true],['I can',false]);
  tick(2000);
  assert.deepEqual(sent,[]);
  result(['Take your time.',true],['I can wait.',true]);
  mic.onend();
  tick(3000);
  assert.deepEqual(sent,['Take your time. I can wait.']);
});

for(const event of ['end','error','pause','typed']){
  test('interrupted voice input: '+event,t=>{
    const {mic,get,result,sent,tick}=session(t);
    result(['I would',event!=='end']);
    if(event==='end')mic.onend();
    if(event==='error')mic.onerror({error:'network'});
    if(event==='pause')get('pause').onclick();
    if(event==='typed'){
      get('words').value='Typed instead';
      get('fallback').onsubmit({preventDefault(){}});
    }
    tick(6000);
    assert.deepEqual(sent,event==='typed'?['Typed instead']:[]);
  });
}
