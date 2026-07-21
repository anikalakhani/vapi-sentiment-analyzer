import Anthropic from "@anthropic-ai/sdk";
import type { SentimentAnalysis } from "./types.js";

// Reads the ANTHROPIC_API_KEY environment variable automatically.
const client = new Anthropic();

const MODEL = "claude-haiku-4-5";

// Instructions telling Claude how to read a call transcript and what to look for.
const SYSTEM_PROMPT = `You analyze transcripts of AI-run sales calls for a sales team that monitors call success. Write for a sales audience: plain language, no jargon, straight to the point.

Rate the call overall on a 1-5 scale:
1 = the customer was very frustrated or angry
5 = the customer was very satisfied

Then break the call down into these categories:
- ai_performance: did the AI caller function properly (stayed on script, understood the customer, didn't glitch or repeat itself)?
- customer_receptiveness: was the customer open to hearing about the product/solution being offered?
- other_notes: anything else worth flagging that doesn't fit the above (e.g. objections raised, next steps, red flags, a standout moment)

Base your analysis only on what's in the transcript.`;

// Defines the exact JSON shape Claude must reply with, so the response can be
// parsed straight into a SentimentAnalysis object without any guesswork.
const RESPONSE_SCHEMA = {
  type: "object",
  properties: {
    overall_rating: {
      type: "integer",
      enum: [1, 2, 3, 4, 5],
      description:
        "1 = customer was very frustrated/angry, 5 = customer was very satisfied",
    },
    ai_performance: {
      type: "object",
      properties: {
        status: {
          type: "string",
          enum: ["worked_well", "minor_issues", "malfunctioned"],
        },
        notes: {
          type: "string",
          description: "Two to three sentences explaining the status",
        },
      },
      required: ["status", "notes"],
      additionalProperties: false,
    },
    customer_receptiveness: {
      type: "object",
      properties: {
        status: {
          type: "string",
          enum: ["receptive", "neutral", "resistant"],
        },
        notes: {
          type: "string",
          description: "Two to three sentences explaining the status",
        },
      },
      required: ["status", "notes"],
      additionalProperties: false,
    },
    other_notes: {
      type: "string",
      description:
        "Any other relevant observations. Empty string if there's nothing else worth flagging.",
    },
  },
  required: [
    "overall_rating",
    "ai_performance",
    "customer_receptiveness",
    "other_notes",
  ],
  additionalProperties: false,
} as const;

// Sends a call transcript to Claude and gets back a structured sentiment
// report (rating, AI performance, customer receptiveness, notes).
export async function analyzeSentiment(
  transcript: string,
): Promise<SentimentAnalysis> {
  const response = await client.messages.create({
    model: MODEL,
    max_tokens: 1024,
    system: SYSTEM_PROMPT,
    output_config: {
      format: {
        type: "json_schema",
        schema: RESPONSE_SCHEMA,
      },
    },
    messages: [
      {
        role: "user",
        content: `Here is the call transcript:\n\n${transcript}`,
      },
    ],
  });

  // Claude's reply comes back as a list of content blocks; with this schema
  // we expect exactly one block containing the JSON text.
  const block = response.content[0];
  if (block?.type !== "text") {
    throw new Error("Expected a text block from Claude but got something else.");
  }

  return JSON.parse(block.text) as SentimentAnalysis;
}
