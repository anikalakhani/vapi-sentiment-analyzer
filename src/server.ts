import "dotenv/config";
import express from "express";
import { analyzeSentiment } from "./sentiment.js";
import type { SentimentAnalysis, VapiWebhookPayload } from "./types.js";

const app = express();
app.use(express.json());

const PORT = process.env.PORT ? Number(process.env.PORT) : 3000;

// Endpoint Vapi calls with events about a phone call as it progresses.
app.post("/webhook", async (req, res) => {
  const message = (req.body as VapiWebhookPayload | undefined)?.message;

  // Vapi posts several event types to this same URL — we only act on the final report.
  if (message?.type !== "end-of-call-report") {
    res.status(200).send("ignored");
    return;
  }

  // Acknowledge right away so Vapi doesn't retry the webhook while Claude is still thinking.
  res.status(200).send("received");

  const transcript = message.artifact?.transcript;
  if (!transcript) {
    console.warn("End-of-call report had no transcript — skipping sentiment analysis.");
    return;
  }

  try {
    const result = await analyzeSentiment(transcript);
    printSentimentReport(message.call?.id, result);
  } catch (err) {
    console.error("Failed to analyze call sentiment:", err);
  }
});

// Formats a SentimentAnalysis result into a readable report and prints it to
// the console (e.g. star rating, AI performance, customer receptiveness, notes).
function printSentimentReport(
  callId: string | undefined,
  result: SentimentAnalysis,
): void {
  // Turn the 1-5 rating into a row of filled/empty stars, e.g. ★★★☆☆.
  const stars =
    "★".repeat(result.overall_rating) + "☆".repeat(5 - result.overall_rating);

  // Maps the raw status values from Claude's response to friendlier display text.
  const aiLabel: Record<SentimentAnalysis["ai_performance"]["status"], string> = {
    worked_well: "Worked well",
    minor_issues: "Minor issues",
    malfunctioned: "Malfunctioned",
  };

  const receptivenessLabel: Record<
    SentimentAnalysis["customer_receptiveness"]["status"],
    string
  > = {
    receptive: "Receptive",
    neutral: "Neutral",
    resistant: "Resistant",
  };

  console.log("\n" + "=".repeat(60));
  console.log(`CALL SENTIMENT REPORT${callId ? ` — Call ${callId}` : ""}`);
  console.log("=".repeat(60));
  console.log(`Overall Rating: ${stars}  (${result.overall_rating}/5)`);
  console.log();
  console.log(`AI Performance: ${aiLabel[result.ai_performance.status]}`);
  console.log(`  -> ${result.ai_performance.notes}`);
  console.log();
  console.log(
    `Customer Receptiveness: ${receptivenessLabel[result.customer_receptiveness.status]}`,
  );
  console.log(`  -> ${result.customer_receptiveness.notes}`);
  console.log();
  console.log("Other Notes:");
  console.log(`  -> ${result.other_notes || "None"}`);
  console.log("=".repeat(60) + "\n");
}

// Start the web server so it can start receiving Vapi webhook calls.
app.listen(PORT, () => {
  console.log(`Sentiment analysis webhook listening on http://localhost:${PORT}/webhook`);
});
