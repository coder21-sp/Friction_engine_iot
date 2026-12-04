'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowRight, Eye, EyeOff, LockKeyhole, Shield } from 'lucide-react';

export function SignIn({ security = false }: { security?: boolean }) {
  const router = useRouter();
  const params = useSearchParams();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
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
      <main className="flex min-h-[calc(100svh-3.5rem)] items-start justify-center bg-[#F1F3F6] px-4 py-10 sm:px-6 sm:py-16">
        <section aria-labelledby="signin-title" className="w-full max-w-md rounded-sm border border-t-2 border-t-[#0078D4] bg-white p-6 shadow-sm sm:p-8">
          <div className="mb-6 flex items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-sm bg-accent text-primary">
              <LockKeyhole size={19} aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h1 id="signin-title" className="text-2xl font-semibold leading-tight">Sign in</h1>
              <p className="mt-0.5 text-sm text-muted-foreground">{security ? 'Security workspace' : 'Workflow workspace'}</p>
            </div>
          </div>
          <form onSubmit={submit} className="space-y-4">
            <label className="block text-sm font-medium">
              Email
              <input name="email" type="email" required autoComplete="username"
                className="mt-1 block w-full rounded-sm border border-input px-3 py-2.5" />
            </label>
            <div>
              <label htmlFor="signin-password" className="block text-sm font-medium">Password</label>
              <div className="relative mt-1">
                <input id="signin-password" name="password" type={showPassword ? 'text' : 'password'}
                  required autoComplete="current-password" className="block w-full rounded-sm border border-input py-2.5 pl-3 pr-12 text-sm" />
                <button type="button" onClick={() => setShowPassword((value) => !value)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'} aria-controls="signin-password"
                  className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-sm text-muted-foreground hover:bg-secondary focus-visible:-outline-offset-2">
                  {showPassword ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
                </button>
              </div>
            </div>
            {error && <p role="alert" className="rounded-sm bg-red-50 px-3 py-2 text-sm text-destructive">{error}</p>}
            <button type="submit" disabled={pending}
              className="w-full rounded-sm bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#005EA8] disabled:opacity-60">
              {pending ? 'Signing in…' : 'Sign in'}
            </button>
          </form>
          <div className="mt-6 border-t pt-4">
            <Link href={security ? '/login' : '/iot-login'} className="inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline">
              {security ? 'Workflow sign-in' : 'Security sign-in'}
              <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>
        </section>
      </main>
    </>
  );
}
