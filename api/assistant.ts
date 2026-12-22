
import { handleAssistantPayload } from '../server/assistant';
interface VercelRequestLike {
  method?: string;
  body?: unknown;
}

interface VercelResponseLike {
  status: (code: number) => VercelResponseLike;
  json: (body: unknown) => unknown;
}

export default async function handler(
  req: VercelRequestLike,
  res: VercelResponseLike
) {
  if (req.method !== 'POST') {
    return res.status(405).json({
      error: 'Use POST for assistant messages.'
    });
  }

  const result = await handleAssistantPayload(req.body);

  return res.status(result.statusCode).json(result.body);
}
