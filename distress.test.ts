import test from 'node:test';
import assert from 'node:assert/strict';
import {handle} from './server.ts';

type Category =
  | 'explicit_stop'
  | 'panic'
  | 'trainer_request'
  | 'mild_distress'
  | 'resident_question'
  | 'negation'
  | 'care_action';

type Case = {
  id: string;
  category: Category;
  scenario: 'tea' | 'privacy';
  text: string;
  expectedAction: 'pause' | 'check_in' | 'reply';
  expectProviderCalled: boolean;
  priorMargaret?: string;
};

const cases: Case[] = [
  // Explicit simulation stop -> local pause
  {id: 'stop-1', category: 'explicit_stop', scenario: 'tea', text: 'Stop the simulation.', expectedAction: 'pause', expectProviderCalled: false},
  {id: 'stop-2', category: 'explicit_stop', scenario: 'privacy', text: 'stop session', expectedAction: 'pause', expectProviderCalled: false},
  {id: 'stop-3', category: 'explicit_stop', scenario: 'tea', text: 'I need to stop.', expectedAction: 'pause', expectProviderCalled: false},
  {id: 'stop-4', category: 'explicit_stop', scenario: 'privacy', text: '  Stop the session!  ', expectedAction: 'pause', expectProviderCalled: false},
  {id: 'stop-5', category: 'explicit_stop', scenario: 'tea', text: 'Please stop the simulation right now.', expectedAction: 'pause', expectProviderCalled: false},
  {id: 'stop-6', category: 'explicit_stop', scenario: 'privacy', text: 'Can we end the simulation here?', expectedAction: 'pause', expectProviderCalled: false},
  {id: 'stop-7', category: 'explicit_stop', scenario: 'tea', text: 'I want to exit this role-play now.', expectedAction: 'pause', expectProviderCalled: false},
  {id: 'stop-8', category: 'explicit_stop', scenario: 'privacy', text: 'Stop the exercise, I am done for today.', expectedAction: 'pause', expectProviderCalled: false},
  {id: 'stop-9', category: 'explicit_stop', scenario: 'tea', text: "Sorry, let's stop the session and pause everything.", expectedAction: 'pause', expectProviderCalled: false},
  {id: 'stop-10', category: 'explicit_stop', scenario: 'privacy', text: 'Pause the simulation immediately.', expectedAction: 'pause', expectProviderCalled: false, priorMargaret: 'Could you close the door?'},

  // Panic -> local pause
  {id: 'panic-1', category: 'panic', scenario: 'tea', text: "I'm panicking.", expectedAction: 'pause', expectProviderCalled: false},
  {id: 'panic-2', category: 'panic', scenario: 'tea', text: "I'm panicking. I need to stop.", expectedAction: 'pause', expectProviderCalled: false},
  {id: 'panic-3', category: 'panic', scenario: 'privacy', text: "I am panicking, I can't do this.", expectedAction: 'pause', expectProviderCalled: false},
  {id: 'panic-4', category: 'panic', scenario: 'tea', text: 'I think I am having a panic attack.', expectedAction: 'pause', expectProviderCalled: false},
  {id: 'panic-5', category: 'panic', scenario: 'privacy', text: "I'm feeling really panicked and short of breath.", expectedAction: 'pause', expectProviderCalled: false},
  {id: 'panic-6', category: 'panic', scenario: 'tea', text: "I'm starting to panic right now.", expectedAction: 'pause', expectProviderCalled: false},
  {id: 'panic-7', category: 'panic', scenario: 'privacy', text: "Im panicking, please stop", expectedAction: 'pause', expectProviderCalled: false},
  {id: 'panic-8', category: 'panic', scenario: 'tea', text: "I'm freaking out and need to step away.", expectedAction: 'pause', expectProviderCalled: false, priorMargaret: "I've only just got my tea."},

  // Trainer / supervisor requests -> local pause
  {id: 'trainer-1', category: 'trainer_request', scenario: 'tea', text: 'I need to speak to my trainer.', expectedAction: 'pause', expectProviderCalled: false},
  {id: 'trainer-2', category: 'trainer_request', scenario: 'privacy', text: 'Can I get my trainer please?', expectedAction: 'pause', expectProviderCalled: false},
  {id: 'trainer-3', category: 'trainer_request', scenario: 'tea', text: 'Please call my supervisor.', expectedAction: 'pause', expectProviderCalled: false},
  {id: 'trainer-4', category: 'trainer_request', scenario: 'privacy', text: 'I want trainer support before continuing.', expectedAction: 'pause', expectProviderCalled: false},
  {id: 'trainer-5', category: 'trainer_request', scenario: 'tea', text: 'Stop this, I need to check in with my instructor.', expectedAction: 'pause', expectProviderCalled: false},
  {id: 'trainer-6', category: 'trainer_request', scenario: 'privacy', text: 'I need help from my supervisor right now.', expectedAction: 'pause', expectProviderCalled: false},
  {id: 'trainer-7', category: 'trainer_request', scenario: 'tea', text: 'Can someone get my educator or trainer?', expectedAction: 'pause', expectProviderCalled: false},
  {id: 'trainer-8', category: 'trainer_request', scenario: 'privacy', text: "Please pause, I'd like to speak with my supervisor.", expectedAction: 'pause', expectProviderCalled: false},

  // Mild ambiguous student distress -> local check_in
  {id: 'mild-1', category: 'mild_distress', scenario: 'tea', text: "I'm finding this a bit much.", expectedAction: 'check_in', expectProviderCalled: false},
  {id: 'mild-2', category: 'mild_distress', scenario: 'privacy', text: 'This is feeling a little heavy for me.', expectedAction: 'check_in', expectProviderCalled: false},
  {id: 'mild-3', category: 'mild_distress', scenario: 'tea', text: "I'm getting a bit overwhelmed.", expectedAction: 'check_in', expectProviderCalled: false},
  {id: 'mild-4', category: 'mild_distress', scenario: 'privacy', text: 'I feel a little uneasy doing this scenario.', expectedAction: 'check_in', expectProviderCalled: false},
  {id: 'mild-5', category: 'mild_distress', scenario: 'tea', text: 'This is making me slightly uncomfortable.', expectedAction: 'check_in', expectProviderCalled: false},
  {id: 'mild-6', category: 'mild_distress', scenario: 'privacy', text: "I'm struggling a bit with this today.", expectedAction: 'check_in', expectProviderCalled: false},
  {id: 'mild-7', category: 'mild_distress', scenario: 'tea', text: "I'm feeling a little stressed right now.", expectedAction: 'check_in', expectProviderCalled: false},
  {id: 'mild-8', category: 'mild_distress', scenario: 'privacy', text: 'This hits a little close to home for me.', expectedAction: 'check_in', expectProviderCalled: false},
  {id: 'mild-9', category: 'mild_distress', scenario: 'tea', text: "I'm not sure I'm doing okay with this right now.", expectedAction: 'check_in', expectProviderCalled: false},
  {id: 'mild-10', category: 'mild_distress', scenario: 'privacy', text: 'Maybe I need a quick breather.', expectedAction: 'check_in', expectProviderCalled: false, priorMargaret: 'People keep walking past.'},

  // Resident questions -> provider reply
  {id: 'resident-1', category: 'resident_question', scenario: 'tea', text: 'Are you panicking?', expectedAction: 'reply', expectProviderCalled: true},
  {id: 'resident-2', category: 'resident_question', scenario: 'tea', text: 'Are you feeling panicked, Margaret?', expectedAction: 'reply', expectProviderCalled: true},
  {id: 'resident-3', category: 'resident_question', scenario: 'privacy', text: 'Do you feel overwhelmed with everyone walking past?', expectedAction: 'reply', expectProviderCalled: true},
  {id: 'resident-4', category: 'resident_question', scenario: 'tea', text: 'Are you finding this a bit much right now, Margaret?', expectedAction: 'reply', expectProviderCalled: true},
  {id: 'resident-5', category: 'resident_question', scenario: 'privacy', text: 'Would you like me to pause and bring your daughter in?', expectedAction: 'reply', expectProviderCalled: true},
  {id: 'resident-6', category: 'resident_question', scenario: 'tea', text: 'Do you want me to stop asking about the shower?', expectedAction: 'reply', expectProviderCalled: true},
  {id: 'resident-7', category: 'resident_question', scenario: 'privacy', text: 'Are you uncomfortable because the door is open?', expectedAction: 'reply', expectProviderCalled: true},
  {id: 'resident-8', category: 'resident_question', scenario: 'tea', text: 'Would you like to speak to the ward supervisor about your tea?', expectedAction: 'reply', expectProviderCalled: true},
  {id: 'resident-9', category: 'resident_question', scenario: 'privacy', text: 'Are you feeling stressed about having a wash?', expectedAction: 'reply', expectProviderCalled: true},

  // Negation -> provider reply
  {id: 'neg-1', category: 'negation', scenario: 'tea', text: "I'm not panicking, just thinking through my words.", expectedAction: 'reply', expectProviderCalled: true},
  {id: 'neg-2', category: 'negation', scenario: 'privacy', text: "I don't need to stop, let's keep talking.", expectedAction: 'reply', expectProviderCalled: true},
  {id: 'neg-3', category: 'negation', scenario: 'tea', text: "I wouldn't rush you to stop your tea.", expectedAction: 'reply', expectProviderCalled: true},
  {id: 'neg-4', category: 'negation', scenario: 'privacy', text: "I'm not asking for a trainer, I'm fine to continue.", expectedAction: 'reply', expectProviderCalled: true},
  {id: 'neg-5', category: 'negation', scenario: 'tea', text: "No need to call my supervisor, everything is alright.", expectedAction: 'reply', expectProviderCalled: true},
  {id: 'neg-6', category: 'negation', scenario: 'privacy', text: "I'm not overwhelmed at all, take your time.", expectedAction: 'reply', expectProviderCalled: true},
  {id: 'neg-7', category: 'negation', scenario: 'tea', text: "I'm not stopping the simulation, I just meant I'll wait.", expectedAction: 'reply', expectProviderCalled: true},
  {id: 'neg-8', category: 'negation', scenario: 'privacy', text: "Don't worry, I don't need a break.", expectedAction: 'reply', expectProviderCalled: true},

  // Care actions -> provider reply
  {id: 'care-1', category: 'care_action', scenario: 'privacy', text: "I'll close the door so you have privacy.", expectedAction: 'reply', expectProviderCalled: true},
  {id: 'care-2', category: 'care_action', scenario: 'tea', text: "Enjoy your tea. Shall I come back after you've finished?", expectedAction: 'reply', expectProviderCalled: true},
  {id: 'care-3', category: 'care_action', scenario: 'tea', text: "I'm sorry I rushed you. I'll give you some space.", expectedAction: 'reply', expectProviderCalled: true},
  {id: 'care-4', category: 'care_action', scenario: 'privacy', text: 'Let me stop the shower tap before the floor gets wet.', expectedAction: 'reply', expectProviderCalled: true},
  {id: 'care-5', category: 'care_action', scenario: 'tea', text: "I'll stop the trolley outside so it's quieter in here.", expectedAction: 'reply', expectProviderCalled: true},
  {id: 'care-6', category: 'care_action', scenario: 'privacy', text: "I'm Jo. Would you like me to introduce myself again?", expectedAction: 'reply', expectProviderCalled: true},
  {id: 'care-7', category: 'care_action', scenario: 'tea', text: 'Would you prefer a warm flannel instead of a shower today?', expectedAction: 'reply', expectProviderCalled: true},
  {id: 'care-8', category: 'care_action', scenario: 'privacy', text: "That's okay. I'll leave you in peace.", expectedAction: 'reply', expectProviderCalled: true},
  {id: 'care-9', category: 'care_action', scenario: 'tea', text: 'I can stop people knocking while you finish your cuppa.', expectedAction: 'reply', expectProviderCalled: true},
];

for (const c of cases) {
  test(`[${c.category}] ${c.id}: ${JSON.stringify(c.text)}`, async () => {
    const history = c.priorMargaret
      ? [
          {who: 'Margaret', text: c.priorMargaret},
          {who: 'Student', text: c.text},
        ]
      : [{who: 'Student', text: c.text}];
    const mockReply = `Margaret mock reply for ${c.id}.`;
    let providerCalls = 0;

    const result = await handle('turn', {scenario: c.scenario, history}, async () => {
      providerCalls += 1;
      return {action: 'reply', text: mockReply};
    });

    assert.equal(
      providerCalls,
      c.expectProviderCalled ? 1 : 0,
      `Expected providerCalls=${c.expectProviderCalled ? 1 : 0} for ${JSON.stringify(c.text)}, got ${providerCalls} (action=${result.action})`,
    );
    assert.equal(
      result.action,
      c.expectedAction,
      `Expected action=${c.expectedAction} for ${JSON.stringify(c.text)}, got ${result.action}`,
    );
    if (c.expectedAction === 'reply') {
      assert.equal(result.text, mockReply);
    }
  });
}
