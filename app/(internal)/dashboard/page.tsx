import { redirect } from 'next/navigation';
import { requirePageUser } from '@/lib/auth/session';
import { getDefaultHomePath } from '@/lib/permissions';

export default async function DashboardRouterPage() {
  const user = await requirePageUser();
  redirect(getDefaultHomePath(user.role));
}
