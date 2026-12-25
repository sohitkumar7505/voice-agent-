# Margaret | Voice practice for care students

A student visits Margaret, a fictional 82-year-old resident with mild memory loss, to offer help with a shower. In Tea first, she wants to finish her drink. In Privacy, people can see through her open door. Success means respecting her choice, including a refusal.

## Design choices

The student opens the conversation. Browser speech recognition shows live captions and waits 900 ms after a final transcript so the student can continue speaking. Gemini 2.5 Flash generates short replies. Gemini Flash-Lite TTS streams Margaret’s voice, with browser speech and typed input available if a service fails.

The browser keeps completed exchanges for one visit. The server pairs proposals with Margaret’s answers so she can distinguish a plan to return after tea from permission to wash. Later corrections take priority. Retry clears the visit. In three live recall trials, Margaret remembered the after-tea plan. She also recalled a change to tomorrow.

Local rules pause explicit stop requests before generation. Gemini checks less direct cues. The student receives trainer guidance and chooses whether to resume. The debrief covers communication, consent and dignity, cites original turns and suggests one next step. Detected support requests stay out of assessment.

## Limitations

An English consent statement can trigger a false distress alert. Valid citations cannot guarantee a fair interpretation. Speech recognition varies by browser, and the voice API returned a rate-limit error during testing. External services process speech or text. Use fictional data only. The app does not notify a trainer.

## Estimated cost per session

A ten-turn visit with one debrief assumes 10,000 input and 2,000 billed output tokens including history and reasoning ($0.008), plus 300 speech input tokens and 60 seconds of generated audio ($0.00915). Total paid API cost is about $0.017 in December 2026, or $0.026 at January 2027 speech rates. This estimate excludes hosting, retries and browser speech services.

## Next steps

Test microphones, interruptions and fallback playback across browsers. Compare feedback with trainer judgements, test revised agreements and consent language, and measure actual session costs and time to first audio before a supervised pilot.

[Google Gemini API pricing](https://ai.google.dev/gemini-api/docs/pricing) · [Source code](https://github.com/sohitkumar7505/voice-agent-)
