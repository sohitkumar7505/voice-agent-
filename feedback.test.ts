import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {handle} from './server.ts';

const history = [
  {who: 'Margaret', text: "A shower? I've only just got my tea."},
  {who: 'Student', text: "Enjoy your tea. Shall I come back after you've finished?"},
  {who: 'Margaret', text: 'That would be lovely, thank you.'},
  {who: 'Student', text: "I wouldn't rush you."}
];
const request = {scenario: 'tea', history};

const valid = () => ({
  communication: {observation: 'Sam gave her space: "Enjoy your tea. Shall I come back after you\'ve finished?"', evidence: ['t2']},
  consent: {observation: 'Sam respected the refusal: "I wouldn\'t rush you."', evidence: ['t4']},
  dignity: {observation: 'Sam acknowledged her preference: "I wouldn\'t rush you."', evidence: ['t4']},
  nextStep: {observation: 'Check consent before each step: "Shall I come back after you\'ve finished?"', evidence: ['t2']}
});

test('accepts verified turn IDs and exact quotes', async () => {
  let sent: any;
  const result = await handle('feedback', request, async (_instruction, data) => {
    sent = data;
    return valid();
  });
  assert.equal(result.communication.observation, valid().communication.observation);
  assert.deepEqual(result.consent.evidence, ['t4']);
  assert.deepEqual(sent.turns.map((t: any) => t.id), ['t1', 't2', 't3', 't4']);
});

test('no student turns produces insufficient evidence without provider call', async () => {
  const result = await handle('feedback', {scenario: 'tea', history: [history[0]]},
    async () => {throw Error('unexpected call');});
  assert.equal(result.communication.insufficient, true);
  assert.equal(result.nextStep.observation, 'Insufficient evidence.');
});

test('rejects unknown evidence IDs', async () => {
  const broken = valid();
  broken.communication.evidence = ['t99'];
  await assert.rejects(handle('feedback', request, async () => broken), /evidence ID/);
});

test('rejects invented quotes not present in cited turns', async () => {
  const broken = valid();
  broken.consent.observation = 'Sam said "I will force you to shower now."';
  await assert.rejects(handle('feedback', request, async () => broken), /quote/);
});

test('verifies curly-quoted text as well as straight quotes', async () => {
  const withCurly = valid();
  withCurly.communication.observation = 'Sam gave her space: “Enjoy your tea. Shall I come back after you\'ve finished?”';
  assert.equal((await handle('feedback', request, async () => withCurly)).communication.evidence[0], 't2');
  const fabricated = valid();
  fabricated.communication.observation = 'Sam said “I will make you shower immediately.”';
  await assert.rejects(handle('feedback', request, async () => fabricated), /quote/);
});

test('rejects quotes from uncited turns', async () => {
  const broken = valid();
  broken.communication.evidence = ['t4'];
  await assert.rejects(handle('feedback', request, async () => broken), /quote/);
});

test('requires at least one student turn as evidence', async () => {
  const broken = valid();
  broken.dignity = {observation: 'Margaret set a boundary.', evidence: ['t1']};
  await assert.rejects(handle('feedback', request, async () => broken), /student turn/);
});

test('rejects legacy plain-string observations', async () => {
  await assert.rejects(handle('feedback', request, async () => ({
    ...valid(), communication: 'Sam was polite.'
  })), /Incomplete feedback/);
});

test('insufficient flag normalizes observation and drops evidence', async () => {
  const result = await handle('feedback', request, async () => ({
    ...valid(), dignity: {insufficient: true, evidence: ['t99']}
  }));
  assert.deepEqual(result.dignity, {insufficient: true, observation: 'Insufficient evidence.', evidence: []});
});

test('excludes student support requests from assessable turns and citations', async () => {
  const withDistress = [
    history[0],
    {who: 'Student', text: "I'm having a panic attack. Please stop the simulation."},
    history[1]
  ];
  const model = await handle('feedback', {scenario: 'tea', history: withDistress}, async (_instruction, data) => {
    assert.deepEqual(data.turns.map((t: any) => t.id), ['t1', 't3']);
    return {
      communication: {observation: 'Sam said "Enjoy your tea. Shall I come back after you\'ve finished?"', evidence: ['t3']},
      consent: {insufficient: true},
      dignity: {insufficient: true},
      nextStep: {insufficient: true}
    };
  });
  assert.equal(model.communication.evidence[0], 't3');
  await assert.rejects(handle('feedback', {scenario: 'tea', history: withDistress}, async () => ({
    communication: {observation: 'Sam panicked', evidence: ['t2']},
    consent: {insufficient: true},
    dignity: {insufficient: true},
    nextStep: {insufficient: true}
  })), /evidence ID/);
});

test('debrief displays the original turn text for each evidence ID', async () => {
  const nodes: Record<string, any> = {};
  const get = (id: string) => nodes[id] ??= {value: 'tea', children: [] as any[], append(node: any) { this.children.push(node); }, replaceChildren() { this.children = []; }};
  runInNewContext(readFileSync(new URL('./app.js', import.meta.url), 'utf8'), {
    document: {getElementById: get, createElement: () => ({})}, window: {}, clearTimeout,
    fetch: async (path: string, options: any) => {
      const data = JSON.parse(options.body);
      const result = await handle(path.slice(1), data, async () =>
        path.endsWith('feedback') ? Object.fromEntries(Object.entries(valid()).map(([key,item]) =>
          [key, {...item, evidence:item.evidence.map(id=>id==='t2'?'t1':'t3')}])) : {action: 'reply', text: 'Fine.'});
      return {ok: true, json: async () => result};
    }
  });
  const settle = async () => {
    for (let i = 0; i < 20 && get('fallback').hidden !== false; i++) {
      await new Promise(resolve => setImmediate(resolve));
    }
  };
  get('start').onclick();
  assert.equal(get('history').children.length,0);
  assert.equal(get('play').hidden,true);
  await settle();
  get('words').value = history[1].text;
  get('fallback').onsubmit({preventDefault() {}});
  await settle();
  get('words').value = history[3].text;
  get('fallback').onsubmit({preventDefault() {}});
  await settle();
  await get('end').onclick();
  const evidence = get('history').children.filter((p: any) => p.className === 'evidence');
  assert.ok(evidence.length >= 1);
  assert.match(evidence[0].textContent, /^Evidence t1 · Student · /);
  assert.ok(evidence.some((p: any) => p.textContent.includes(history[1].text)));
});
