import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import { AuthForm } from '@/components/auth/AuthForm';

export const revalidate = 0;

export default async function MasukPage() {
  const session = await getSession();
  if (session) redirect('/');
  return (
    <Suspense>
      <AuthForm />
    </Suspense>
  );
}
