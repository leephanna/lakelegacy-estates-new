import { handleLead } from '../../../../lib/lead-server.mjs';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  const { status, body } = await handleLead(request, process.env);
  return Response.json(body, { status });
}
