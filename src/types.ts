// Shape of a single event Vapi sends to our webhook. Vapi sends many event
// types through the same payload shape, so most fields are optional and we
// only rely on the ones we actually use ("type", "call.id", "artifact.transcript").
export interface VapiMessage {
  type: string;
  endedReason?: string;
  call?: {
    id?: string;
    [key: string]: unknown;
  };
  artifact?: {
    transcript?: string;
    messages?: Array<{ role: string; message: string }>;
    [key: string]: unknown;
  };
  [key: string]: unknown;
}

// The top-level JSON body Vapi POSTs to our webhook endpoint.
export interface VapiWebhookPayload {
  message: VapiMessage;
}

// The structured result Claude returns after analyzing a call transcript.
// This mirrors the JSON schema passed to the model in sentiment.ts, so the
// two must be kept in sync.
export interface SentimentAnalysis {
  overall_rating: 1 | 2 | 3 | 4 | 5;
  ai_performance: {
    status: "worked_well" | "minor_issues" | "malfunctioned";
    notes: string;
  };
  customer_receptiveness: {
    status: "receptive" | "neutral" | "resistant";
    notes: string;
  };
  other_notes: string;
}
