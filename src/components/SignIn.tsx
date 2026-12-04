'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowRight, Eye, EyeOff, Shield } from 'lucide-react';

const demoEmail = process.env.NEXT_PUBLIC_DEMO_EMAIL;
const demoPassword = process.env.NEXT_PUBLIC_DEMO_PASSWORD;

export function SignIn({ security = false }: { security?: boolean }) {
  const router = useRouter();
  const params = useSearchParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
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
      <header className="border-b bg-white text-[#24364B]">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-3 px-5 sm:px-8">
          <Shield size={20} className="text-primary" aria-hidden="true" />
          <span className="font-semibold">HFME</span>
          <span className="border-l border-border pl-3 text-sm text-muted-foreground">Human Friction Mapping Engine</span>
        </div>
      </header>
      <main className="min-h-[calc(100svh-3.5rem)] bg-[#F1F3F6] px-4 py-8 sm:px-8 sm:py-16">
        <section aria-labelledby="signin-title" className="mx-auto grid max-w-lg overflow-hidden rounded-sm border bg-white md:max-w-4xl md:grid-cols-[minmax(0,0.85fr)_minmax(0,1fr)]">
          <div className="border-b bg-[#E8EFF7] px-6 py-6 sm:px-9 md:border-b-0 md:border-r md:px-10 md:py-11">
            <span className="mb-5 hidden h-0.5 w-8 bg-[#0078D4] md:block" aria-hidden="true" />
            <p className="text-xl font-semibold leading-tight text-[#24364B] md:max-w-56 md:text-3xl">
              {security ? 'Security workspace' : 'Workflow workspace'}
            </p>
            <p className="mt-2 max-w-xs text-sm leading-relaxed text-muted-foreground md:mt-4">
              {security
                ? 'Review IoT events, investigate threats, and replay labeled datasets.'
                : 'Monitor workflow friction and review live analysis.'}
            </p>
            {demoEmail && demoPassword && (
              <div className="mt-5 border-t border-[#CBD8E7] pt-4 md:mt-8">
                <h2 className="text-sm font-semibold text-[#24364B]">Demo account</h2>
                <dl className="mt-2 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-sm">
                  <dt className="text-muted-foreground">Email</dt>
                  <dd className="break-all"><code>{demoEmail}</code></dd>
                  <dt className="text-muted-foreground">Password</dt>
                  <dd className="break-all"><code>{demoPassword}</code></dd>
                </dl>
                <button type="button" disabled={pending} onClick={() => {
                  setEmail(demoEmail);
                  setPassword(demoPassword);
                  setShowPassword(false);
                  setError('');
                }} className="mt-3 rounded-sm border border-[#A8BDD7] bg-white px-3 py-2 text-sm font-medium text-primary hover:bg-accent disabled:opacity-60">
                  Fill demo credentials
                </button>
              </div>
            )}
          </div>
          <div className="px-6 py-7 sm:px-9 md:px-10 md:py-11">
            <h1 id="signin-title" className="mb-6 text-2xl font-semibold leading-tight">Sign in</h1>
            <form onSubmit={submit} className="space-y-4">
              <label className="block text-sm font-medium">
                Email
                <input name="email" type="email" required autoComplete="username"
                  value={email} onChange={(event) => setEmail(event.target.value)}
                  className="mt-1 block min-h-11 w-full rounded-sm border border-input px-3 py-2.5 text-sm" />
              </label>
              <div>
                <label htmlFor="signin-password" className="block text-sm font-medium">Password</label>
                <div className="relative mt-1">
                  <input id="signin-password" name="password" type={showPassword ? 'text' : 'password'}
                    required autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)}
                    className="block min-h-11 w-full rounded-sm border border-input py-2.5 pl-3 pr-12 text-sm" />
                  <button type="button" onClick={() => setShowPassword((value) => !value)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'} aria-controls="signin-password"
                    className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-sm text-muted-foreground hover:bg-secondary focus-visible:-outline-offset-2">
                    {showPassword ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
                  </button>
                </div>
              </div>
              {error && <p role="alert" className="rounded-sm bg-red-50 px-3 py-2 text-sm text-destructive">{error}</p>}
              <button type="submit" disabled={pending}
                className="min-h-11 w-full rounded-sm bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#005EA8] disabled:opacity-60">
                {pending ? 'Signing in…' : 'Sign in'}
              </button>
            </form>
            <div className="mt-6 border-t pt-4">
              <Link href={security ? '/login' : '/iot-login'} className="inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline">
                {security ? 'Workflow sign-in' : 'Security sign-in'}
                <ArrowRight size={15} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>
      </main>
    </>
  );
}
