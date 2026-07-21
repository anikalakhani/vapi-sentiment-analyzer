# Call Sentiment Analyzer

Receives Vapi.ai's "end of call report" webhook, sends the transcript to Claude, and prints a sentiment report to the console.

## What is Vapi?

[Vapi](https://vapi.ai) is a platform for building AI voice agents — it handles the phone call itself (speech-to-text, the conversation with an LLM, text-to-speech) so you can have an AI "agent" make or receive real phone calls. When a call ends, Vapi can send an "end of call report" webhook to a server you control, containing the full transcript and metadata about the call. This repo is that server: it's the piece that receives Vapi's webhook and turns the raw transcript into a useful report.

Build an agent on https://dashboard.vapi.ai/composer.

## Example use case

Imagine a sales team that uses a Vapi AI agent to make outbound calls offering an upgrade to existing customers. Nobody has time to listen to or read every call transcript, but the team still wants to know, at a glance:

- Did the AI agent perform well, or did it glitch, go off-script, or misunderstand the customer?
- Was the customer receptive to the offer, neutral, or resistant?
- Were there any red flags, objections, or standout moments worth following up on?

With this server running, every completed call automatically gets scored and summarized the moment it ends — no one has to manually review the transcript to catch a malfunctioning AI agent or a customer who raised a serious objection.

## Setup

```bash
npm install
cp .env.example .env
```

Fill in `.env`:

- `ANTHROPIC_API_KEY` — your Anthropic API key
- `PORT` — defaults to 3000

## Run it

```bash
npm run dev
```

You should see:

```
Sentiment analysis webhook listening on http://localhost:3000/webhook
```

## Expose it to Vapi (local testing)

Vapi needs to reach your server over the internet, so tunnel your local port with ngrok (or the tool of your choice):

```bash
ngrok http 3000
```

ngrok will print a public URL like `https://abcd1234.ngrok-free.app`. Your webhook URL is that plus `/webhook`.

## Configure the webhook in Vapi

In the Vapi dashboard, on the assistant (or org-level) Server URL settings:

1. Set **Server URL** to `https://<your-ngrok-url>/webhook`.
2. Make sure the **End of Call Report** server message type is enabled (it's on by default) — that's the event this server listens for.

Vapi also POSTs other event types (status updates, live transcript chunks, etc.) to the same URL. The server ignores everything except `end-of-call-report`.

## Test without making a real call

```bash
curl -X POST http://localhost:3000/webhook \
  -H "Content-Type: application/json" \
  -d '{
    "message": {
      "type": "end-of-call-report",
      "call": { "id": "test-call-123" },
      "artifact": {
        "transcript": "AI: Hi, this is Alex calling about upgrading your plan. User: Oh, I am pretty happy with what I have already. AI: Totally understand — can I share what is new in the upgraded tier? User: Sure, go ahead, I am open to hearing it."
      }
    }
  }'
```

Within a few seconds you should see a formatted sentiment report printed in the terminal running `npm run dev`.

## What it does

1. Vapi calls your `/webhook` endpoint when a call ends, with the full transcript.
2. `analyzeSentiment` (in `src/sentiment.ts`) sends the transcript to Claude Haiku 4.5, constrained to a JSON schema so the response always has a consistent shape.
3. The server formats and prints:
   - An overall 1-5 rating (1 = customer very frustrated, 5 = customer very satisfied)
   - Whether the AI caller functioned properly
   - Whether the customer was receptive to hearing about the offering
   - Any other notable observations

## Next steps (not built yet)

- Persist reports somewhere other than the console (database, Slack channel, dashboard) if the team wants a history beyond what's in the terminal.
- This endpoint currently accepts any POST request with the right shape — no request authentication. If Vapi's dashboard exposes a signing/secret option again later, it's worth adding a check back in so random traffic to your public URL can't trigger fake reports.
- Offer objection handling for more cases.
- Visually improve the output.
