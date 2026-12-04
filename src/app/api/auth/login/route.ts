import { NextRequest, NextResponse } from 'next/server';

import { buildSession, getSessionCookieOptions, signSession } from '@/lib/auth';
import { authenticateAccount } from '@/lib/accounts';

export async function POST(request: NextRequest) {
  try {
    const { email, password } = await request.json();

    if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
      return NextResponse.json({ error: 'Email and password are required.' }, { status: 400 });
    }

    const user = await authenticateAccount(email.trim().toLowerCase(), password);
    if (!user) {
      return NextResponse.json({ error: 'Invalid credentials.' }, { status: 401 });
    }

    const response = NextResponse.json({
      ok: true,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });

    response.cookies.set(
      'hfme_session',
      await signSession(
        buildSession({
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
        })
      ),
      getSessionCookieOptions(request.headers.get('x-forwarded-proto') === 'https' || request.nextUrl.protocol === 'https:')
    );

    return response;
  } catch (error) {
    console.error('Login failed:', error);
    return NextResponse.json({ error: 'Unable to sign in right now.' }, { status: 500 });
  }
}
