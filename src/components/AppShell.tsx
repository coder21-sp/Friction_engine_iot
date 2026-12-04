'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useTransition } from 'react';
import { Activity, LayoutDashboard, LogOut, Settings, Shield, Workflow } from 'lucide-react';


import { ConnectionBadge } from '@/components/live/ConnectionBadge';

const NAV_ITEMS = [
  { href: '/', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/workflows', label: 'Workflows', icon: Workflow },
  { href: '/iot-security', label: 'IoT Security', icon: Activity },
  { href: '/admin', label: 'Admin', icon: Settings },
];

export function AppShell({
  connectionStatus,
  connectionTimestamp,
  children,
}: {
  connectionStatus?: 'connecting' | 'live' | 'reconnecting' | 'error';
  connectionTimestamp?: string | null;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function signOut() {
    startTransition(async () => {
      await fetch('/api/auth/logout', { method: 'POST' });
      router.push('/login');
      router.refresh();
    });
  }

  return (
    <div className="min-h-screen bg-white text-foreground">
      <header className="sticky top-0 z-50 flex min-h-14 flex-wrap items-center justify-between gap-3 bg-[#24364B] px-4 py-2 text-white sm:px-6">
        <Link href="/" className="flex items-center gap-3 font-semibold">
          <Shield size={22} aria-hidden="true" />
          HFME <span className="hidden border-l border-white/30 pl-3 text-sm font-normal text-blue-100 sm:inline">Security workspace</span>
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          {connectionStatus && (
            <div className="rounded bg-card text-foreground">
              <ConnectionBadge status={connectionStatus} timestamp={connectionTimestamp} />
            </div>
          )}
          <button type="button" disabled={isPending} onClick={signOut}
            className="flex items-center gap-2 rounded px-3 py-2 text-sm hover:bg-white/10 disabled:opacity-60">
            <LogOut size={16} aria-hidden="true" /> Sign out
          </button>
        </div>
      </header>
      <div className="md:grid md:min-h-[calc(100vh-3.5rem)] md:grid-cols-[13rem_minmax(0,1fr)]">
        <nav aria-label="Workspace" className="flex flex-wrap gap-1 border-b bg-[#F1F3F6] p-3 md:block md:space-y-1 md:border-b-0 md:border-r md:py-6">
          {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
            const active = pathname === href || (href !== '/' && pathname.startsWith(href + '/'));
            return (
              <Link key={href} href={href} aria-current={active ? 'page' : undefined}
                className={`flex items-center gap-2.5 rounded border-l-2 px-3 py-2.5 text-sm ${active ? 'border-primary bg-accent font-semibold text-primary' : 'border-transparent text-muted-foreground hover:bg-secondary hover:text-foreground'}`}>
                <Icon size={17} aria-hidden="true" /> {label}
              </Link>
            );
          })}
        </nav>
        <main className="console-content mx-auto w-full max-w-[96rem] px-4 py-7 sm:px-6 lg:px-8">{children}</main>
      </div>
    </div>
  );
}
