import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/auth/session';
import { getDefaultHomePath } from '@/lib/permissions';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const user = await getSessionUser();
  if (!user) {
    redirect('/login');
  }
  redirect(getDefaultHomePath(user.role));
}
