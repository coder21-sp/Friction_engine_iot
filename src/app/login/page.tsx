import { Suspense } from 'react';
import { SignIn } from '@/components/SignIn';

export default function LoginPage() {
  return <Suspense fallback={<main className="p-6" role="status">Loading sign-in…</main>}><SignIn /></Suspense>;
}
