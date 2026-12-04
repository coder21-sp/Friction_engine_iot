'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Shield } from 'lucide-react';

export function SignIn({ security = false }: { security?: boolean }) {
  const router = useRouter();
  const params = useSearchParams();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const fallback = security ? '/iot-security' : '/';

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    setPending(true);
    setError('');
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: fields.get('email'), password: fields.get('password') }),
      });
      if (!response.ok) {
        setError(response.status === 401 ? 'Email or password is incorrect.' : 'Sign-in is unavailable. Try again.');
        return;
      }
      const requested = params.get('next');
      const destination = requested ? new URL(requested, window.location.origin) : null;
      const internalPath = destination?.origin === window.location.origin && !destination.pathname.startsWith('//');
      router.replace(internalPath ? destination.pathname + destination.search : fallback);
      router.refresh();
    } catch {
      setError('Sign-in is unavailable. Try again.');
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <header className="flex h-14 items-center gap-3 bg-[#24364B] px-6 font-semibold text-white">
        <Shield size={20} aria-hidden="true" /> HFME
      </header>
      <main className="mx-auto max-w-md px-5 py-14">
        <h1 className="text-3xl font-semibold">Sign in</h1>
        <form onSubmit={submit} className="mt-6 space-y-4">
          <label className="block text-sm font-medium">
            Email
            <input name="email" type="email" required autoComplete="username" className="mt-1 block w-full rounded-sm border p-2.5" />
          </label>
          <label className="block text-sm font-medium">
            Password
            <input name="password" type="password" required autoComplete="current-password" className="mt-1 block w-full rounded-sm border p-2.5" />
          </label>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <button type="submit" disabled={pending} className="rounded-sm bg-primary px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">
            {pending ? 'Signing in…' : 'Sign in'}
          </button>
        </form>
        <Link href={security ? '/login' : '/iot-login'} className="mt-5 inline-block text-sm text-primary hover:underline">
          {security ? 'Workflow sign-in' : 'Security sign-in'}
        </Link>
      </main>
    </>
  );
}
