import { Suspense } from 'react';
import { SignIn } from '@/components/SignIn';

export default function SecurityLoginPage() {
  return <Suspense fallback={<main className="p-6" role="status">Loading sign-in…</main>}><SignIn security /></Suspense>;
}
