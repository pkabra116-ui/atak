# Atak (अटक) — get stuck, say it better

A voice-first English speaking game for young Indians who understand English but freeze while speaking it.
Built for **India Runs on Voice** (Scaler × Wispr Flow), Education track.

## Three Takes
1. **Say it your way** (60s): persuade a character. No script.
2. **Say it better** (45s): hear yourself and a clearer version, learn one phrase, then retake with the script hidden.
3. **Curveball** (30s): answer a surprise follow-up built from what you said.

Then see how pace, pauses, fillers and Speak Score changed.

## Why voice
Typing gives time to think and edit. Speaking shows hesitation, pace and missing words.

## How it works
- Browser records audio and converts it to 16 kHz WAV.
- Pauses and speaking time are measured in the browser from the audio.
- One Netlify function sends the audio to the Gemini API for transcript and coaching. The key stays on the server.
- Speak Score = half fluency (pace, pauses, fillers), half clarity (AI judged). Accent is not scored. It is a practice signal, not a certified assessment.

## Deploy on Netlify
1. Get a free API key from Google AI Studio.
2. In Netlify: Add new project → Import from GitHub → pick this repo. (Drag-and-drop will not deploy the function.)
3. Add environment variable `GEMINI_API_KEY`. Optional: `GEMINI_MODEL`.
4. Deploy (redeploy if you added the key afterwards).

Local: `npx netlify-cli dev` with the key in a `.env` file. Never commit `.env`.

## Privacy
- This app does not store recordings. They stay in the page until you leave or start over.
- Audio is sent to Google's Gemini API for processing. Free-tier data may be used by Google, so do not say personal details.
- Streak and best score are saved only in your browser.
- Prototype for testers aged 18+. Parental consent for younger users is planned, not built.

## Limits and next steps
English only. Needs internet. Duels, leagues, parental consent and Indian-language fallback are not built yet.
