import { PublicExperience } from '@/components/PublicExperience';

export default async function PublicHomePage({
  searchParams,
}: {
  searchParams: Promise<{ contactSent?: string; contactError?: string }>;
}) {
  const sp = await searchParams;

  return (
    <PublicExperience
      initialContactSent={sp.contactSent}
      initialContactError={sp.contactError}
    />
  );
}
