import { notFound, redirect } from 'next/navigation';

import { IoTSecurityDashboard } from '@/components/iot/IoTSecurityDashboard';
import { getServerSession } from '@/lib/auth';
import { SECURITY_VIEWS } from '@/lib/security-views';

export const dynamic = 'force-dynamic';

export default async function SecurityViewPage({ params }: { params: Promise<{ view: string }> }) {
  const { view } = await params;
  const page = SECURITY_VIEWS.find((item) => item.id === view && item.id !== 'overview');
  if (!page) notFound();

  if (!(await getServerSession())) redirect(`/iot-login?next=${encodeURIComponent(page.href)}`);

  return <IoTSecurityDashboard key={page.id} view={page.id} />;
}
