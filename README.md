# Margaret baseline

Requires Node 26 and a desktop browser supporting SpeechRecognition and speech synthesis. In this directory create a private .env containing GEMINI_API_KEY and optionally GEMINI_MODEL. Run:

```sh
node --env-file-if-exists=.env server.ts
```

Open http://127.0.0.1:4173 and choose Tea first or Privacy. Use fictional dialogue only. The baseline uses browser live recognition, a local Node TypeScript server, Gemini text generation and browser playback. Browser voice service availability varies; a typed fallback exercises the conversation route. The server binds to loopback only. No application transcript persistence. No automatic trainer notifications.

Run local contract checks with `node --test *.test.ts`. Use EVALS.md for manual acceptance. The on-screen timing measures last transcript update to playback start. Recognition events can lag speech or occur while someone is hesitating. Verify true last-word-to-audio latency with a timed fictional recording. The 1.5–3 s target is provisional. Live Gemini, hardware and voice behaviour require a separate integration run.
