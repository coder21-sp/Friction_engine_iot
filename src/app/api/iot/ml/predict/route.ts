import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/session-guards';

export async function POST(request: Request) {
  const auth = await requireAdmin();
  if (auth.response) return auth.response;
  const base = process.env.AI_SERVICE_URL;
  const key = process.env.AI_INTERNAL_API_KEY;
  if (!base || !key) return NextResponse.json({ error: 'Inference is unavailable.' }, { status: 503 });
  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Enter valid JSON.' }, { status: 400 });
  }
  try {
    const result = await fetch(base.replace(/\/+$/, '') + '/iot/ml/predict', {
      method: 'POST', cache: 'no-store', signal: AbortSignal.timeout(10000),
      headers: { 'Content-Type': 'application/json', 'X-HFME-AI-Key': key }, body: JSON.stringify(body),
    });
    if (result.status === 422) return NextResponse.json({ error: 'Invalid flow, workflow or provenance.' }, { status: 422 });
    if (result.ok) return NextResponse.json(await result.json());
  } catch {
    // An unavailable inference service must not produce a substitute score.
  }
  return NextResponse.json({ error: 'Inference is unavailable.' }, { status: 503 });
}
