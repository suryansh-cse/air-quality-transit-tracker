
import { handleAssistantPayload } from "../../server/assistant";

export async function handler(event: {
  httpMethod: string;
  body: string | null;
}) {
  if (event.httpMethod !== "POST") {
    return {
      statusCode: 405,
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        error: "Use POST for assistant messages.",
      }),
    };
  }

  let payload;

  try {
    payload = event.body ? JSON.parse(event.body) : null;
  } catch {
    return {
      statusCode: 400,
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        error: "The message could not be read.",
      }),
    };
  }

  const result = await handleAssistantPayload(payload);

  return {
    statusCode: result.statusCode,
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(result.body),
  };
}
