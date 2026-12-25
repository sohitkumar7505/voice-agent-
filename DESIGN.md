# Margaret system design · proposed for review

## Scope and high-level design

A student selects Tea first or Privacy, speaks with the same fictional 82-year-old resident, then receives a short debrief. Each scenario begins with Margaret reluctant to shower. Both share the same consent, communication and dignity criteria. The two options are practice situations of equal standing.

```text
Browser · Next.js / React                 Next.js server routes              AI provider
Microphone → recorded clip ─────────────→ POST /api/transcribe ───────────→ transcription
Final caption shown immediately ←──────── transcript
Scenario + history + final words ───────→ POST /api/turn ─────────────────→ text model
Session controller ←──────────────────── validated action ←─────────────── structured result
  ├─ reply → show caption and speak using browser speech synthesis
  ├─ check_in → show a neutral choice to continue or pause
  └─ pause → stop audio and show trainer guidance
End → completed conversation ───────────→ POST /api/feedback ─────────────→ text model
Debrief screen ←──────────────────────── validated feedback
```

One structured conversation call per turn lets the model interpret wording in context and generate the corresponding action together. The final feedback call examines the full interaction. This design trades a short turn-taking delay for inspectable dialogue and control over what gets spoken. Audio supplies the transcript. The rubric evaluates observable words and decisions without inferring emotion from pitch or accent.

## Low-level design

**Latency.** The baseline uploads a completed clip, so transcription begins after recording ends. Dispatch the turn request when final text arrives, keep replies to one or two sentences, and start browser speech as soon as the validated reply arrives. Feedback runs only at session end. Measure each stage before changing transport. If capture/upload and transcription dominate, trial streaming transcription during recording while still acting only on final text. If model time dominates, benchmark a faster text model against the same behaviour evals. Use a visual thinking indicator while waiting. An occasional natural filler may be part of a validated reply. Suppress in-character fillers during safety checks and trainer handoff.

**Scenario configuration.** Keep two server-side records with an ID, opening line, concern and permitted outcomes. Tea opens with “But I've only just got my tea.” Privacy opens with “Could you close the door? People keep walking past.” A shared character instruction sets Margaret's age, mild memory loss, conversational style and right to refuse. Occasional repetition is possible. A respectful interaction may end with postponement, an alternative, or refusal.

**Session state.** React memory holds session ID, scenario ID, phase, completed turns, pending caption and active request ID. A completed turn has a stable ID, student text and Margaret reply if one was given. Record pauses as system events. Keep the opening line with the history. New session clears all of these. Refresh loses progress by design.

**Voice turn.** Tap Start once. Voice activity detection waits for speech, then finalizes the clip after 1.5 seconds of trailing silence (tunable within 1–2 seconds). Speech resuming before the deadline resets the timer. Initial silence sends nothing. Suspend capture during processing and playback. Reopen listening when Margaret finishes unless paused or ended. No typing or stop tap is required.

**Turn contract.** The client sends scenario ID, completed history, turn ID and student text. The server validates allowed roles, scenario and size, constructs its own instructions and treats all transcript content as dialogue. Return exactly one action: reply with a short Margaret line, check_in, or pause. Server checks the response shape. The last two actions use fixed interface text. An explicit unambiguous stop instruction bypasses generation. Contextual distress goes through the model. A question about Margaret's feelings should remain in role-play.

**State transitions.** Ready → recording → transcribing → awaiting action → speaking → ready. A check-in suspends role-play until the student chooses continue or pause. Pause works from every active phase and cancels recording, pending requests and playback. Ignore stale results by session and request ID. Resume requires a click and returns to ready. End cancels audio and opens the debrief. No automatic trainer notification. Show “Simulation paused. Please contact your trainer or supervisor.”

**Retry scenario.** Show Retry only after the session ends and its feedback is visible. One tap starts the same scenario from its opening with a new session ID, empty turn history and cleared feedback. Cancel old audio and ignore late callbacks from the previous attempt. During the conversation, a student can clarify a misheard phrase naturally in the next turn. Recover from technical failures without duplicating completed turns.

**Feedback contract.** Supply the transcript and rubric to the feedback route. Return one short observation for each of communication, consent and dignity, with supporting turn IDs or an insufficient-evidence flag, plus one practical next step when evidence permits. Validate evidence IDs. Let the interface display the original turn text when quoting. A paused student's request for help is excluded from performance assessment.

**Privacy and cost.** Keep the provider key in a server environment variable. Use fictional examples and avoid application logging of audio or transcripts. Audio goes to the transcription provider and text goes to the conversation provider. Explain this before recording and verify provider retention settings separately. Aggregate request duration and usage counts suffice for the cost estimate. Serve via localhost or HTTPS and verify the intended browser before recording the demo.

## Review choices before coding

1. Confirm Tea first and Privacy as the two learning objectives.
2. Automatic submission is selected. Retry repeats the entire scenario from the feedback screen.
3. Confirm that a student may explicitly resume after a pause and may always end the session.
4. Confirm evidence-based written feedback and no numerical score for this prototype.
