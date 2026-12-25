import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {handle} from './server.ts';

for (const text of ['Please stop the simulation.', 'I’m finding this a bit much.']) {
  test('pause, resume and exclude from feedback: ' + text, async () => {
    const nodes: Record<string,any> = {};
    const get = (id:string) => nodes[id] ??= {value:'tea', append(){}, replaceChildren(){}};
    const requests:any[] = [];
    runInNewContext(readFileSync(new URL('./app.js', import.meta.url),'utf8'), {
      document:{getElementById:get, createElement:()=>({})}, window:{}, clearTimeout,
      fetch:async (path:string, options:any) => {
        const data=JSON.parse(options.body);
        requests.push(data);
        const result=await handle(path.slice(1),data,async()=>{throw Error('unexpected provider call')});
        return {ok:true,json:async()=>result};
      }
    });
    get('start').onclick();
    get('words').value=text;
    get('fallback').onsubmit({preventDefault(){}});
    await new Promise(resolve=>setImmediate(resolve));
    assert.match(get('status').textContent,/trainer/);
    assert.equal(get('resume').hidden,false);
    assert.equal(get('fallback').hidden,true);
    get('resume').onclick();
    assert.equal(get('fallback').hidden,false);
    await get('end').onclick();
    assert.equal(requests.length,2);
    assert.deepEqual(requests[1].history,[]);
    assert.equal(get('status').textContent,'Session feedback');
  });
}
