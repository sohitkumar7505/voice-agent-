# Margaret

[**Download the demo video (MP4, 2:38)**](https://github.com/sohitkumar7505/voice-agent-/raw/refs/heads/main/Margaret-Demo.mp4) · [**Listen to Margaret**](Margaret-sample.wav) · [**Read the one-page design note**](Margaret-Design-Note.pdf)

The screen recording is silent. The separate voice sample demonstrates Margaret’s spoken delivery.

Margaret is a local voice-practice prototype for care students. A student visits Margaret, a fictional 82-year-old resident with mild memory loss, to offer help with her morning shower. Two scenarios are built in. In **Tea first**, she has just received tea and prefers to finish it before washing. In **Privacy**, her door is open and people are walking past, so she wants privacy before discussing personal care. Respecting her choice, including a refusal, is a valid outcome.

[Manual test cases](EVALS.md)

Use fictional details only. Your browser’s speech service processes microphone audio, and Gemini processes the dialogue.

## Setup

Requirements are Node 26 (verified locally on v26.8.2), a Gemini API key, and a desktop browser that supports `SpeechRecognition` or `webkitSpeechRecognition`. A typed fallback works when voice input is unavailable.

Clone the repository and move into the project directory.

```sh
git clone https://github.com/sohitkumar7505/voice-agent-.git
cd voice-agent-
```

Create a private `.env` file in the repository root. Both `.env` and `.env.local` are ignored by git.

```sh
GEMINI_API_KEY=your_api_key_here
GEMINI_MODEL=gemini-2.5-flash
GEMINI_TTS_MODEL=gemini-3.8-flash-lite-tts
```

`GEMINI_MODEL` and `GEMINI_TTS_MODEL` are optional and default to the values shown above. No package installation is required.

```sh
npm start
```

Open [Margaret on localhost](http://127.0.0.1:4173) and allow microphone access.

## Try a conversation

1. Choose **Tea first** and select **Start conversation**. You speak first. Try “Good morning, Margaret. I’m Sam. How are you today?”
2. Offer help with a shower. If Margaret wants to finish her tea, ask “Would you like me to come back after you’ve finished?”
3. If she agrees, ask “When did we agree I’d come back?” Listen for the plan you made together.
4. Select **End session** to read the feedback and cited dialogue. Choose **Retry scenario** to start fresh. Try a more hurried approach and compare Margaret’s response.
5. To test the trainer handoff, say “I need to stop.” The simulation should pause. Choose **Continue** when ready or **End session** to finish.

For **Privacy**, try asking whether Margaret would like the door closed. Ask separately before offering personal care.

## How voice works

Browser speech recognition shows live captions. Once every segment is final, the app waits 900 ms before sending the turn. New speech cancels the pending submission. The Node.js server sends the conversation to Gemini for a short response. The browser plays streamed Gacrux audio through Web Audio or requests a WAV file. If generation fails before playback, it tries the browser’s built-in voice.

## Memory, safety and feedback

- **Memory** pairs proposals with Margaret’s replies and highlights plans for Gemini. Later corrections take priority. Retrying or refreshing clears the visit.
- **Safety** checks for stop requests and distress before calling Gemini. The model can also request a pause or check-in. The app displays trainer guidance and excludes detected support requests from assessment.
- **Feedback** covers communication, consent and dignity, with one practical next step. The server checks transcript references and direct quotations. The student can read the cited dialogue or see when there is insufficient evidence.

See the [editable design note](SUBMISSION.md) for cost assumptions and next steps. [DESIGN.md](DESIGN.md) describes an earlier architecture proposal.

## Limitations

- Rule-based distress matching can produce false positives on certain phrasing (as noted in [SUBMISSION.md](SUBMISSION.md), an English consent statement triggered a false alert during review) and can miss indirect cues.
- Quote validation confirms that cited words exist verbatim, not that the interpretation is fair or equivalent to trainer judgement.
- Speech recognition accuracy and synthesis voice availability vary by browser and operating system.
- A pause directs the student to a trainer. No automatic notification is sent.

- Live Gemini generation, microphone hardware, and browser playback require separate manual checks. The draft scenarios in [EVALS.md](EVALS.md) have not yet been run as a formal suite.

## Tests

Run the local contract test suite with no API key required.

```sh
npm test
```

The 88 automated tests cover speech timing, distress detection, memory, feedback and session controls. They use simulated browser events and mocked providers. Check microphone capture and spoken replies separately on the demo device.

## Troubleshooting

| Symptom | What to try |
| --- | --- |
| Gemini returns HTTP 429 | Check the quota for the affected model and retry later. If voice generation fails, the browser can still read the reply aloud. |
| Microphone stops | Allow microphone access, then select **Pause** and **Continue**. You can also type while listening. |
| Silent reply | Check the audio output and select **Play Margaret’s reply** while listening. Refresh if playback stays stuck. Refreshing clears the visit. |
| Missing API key | Check `GEMINI_API_KEY` in the project’s `.env` file and restart the server. |

## Privacy

The server binds to `127.0.0.1` only and keeps `GEMINI_API_KEY` server-side in `.env`, which is excluded from git. The application does not write audio, transcripts, or feedback to disk, a database, or application logs. Visit history stays in browser memory and clears on **Retry scenario** or page refresh.

External services still process session inputs. Your browser's speech recognition service processes microphone audio, and Google's Gemini API receives dialogue text for turns and feedback as well as Margaret's reply text for TTS. Use fictional names and invented dialogue only, and never enter real resident or student data.
