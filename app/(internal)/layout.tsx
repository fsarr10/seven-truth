import { requirePageUser } from '@/lib/auth/session';
import { getAppSettings } from '@/lib/settings';
import { AppShell } from '@/components/AppShell';

export const dynamic = 'force-dynamic';

export default async function InternalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [user, settings] = await Promise.all([
    requirePageUser(),
    getAppSettings(),
  ]);

  return (
    <AppShell user={user} companyName={settings.companyName}>
      {children}
    </AppShell>
  );
}
