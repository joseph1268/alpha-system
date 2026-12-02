import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getServerClient } from '@/lib/supabase/server';
import { PasswordForm } from '@/components/password-form';

export const metadata: Metadata = { title: 'Definir senha' };

export default async function ResetPasswordPage() {
  const supabase = await getServerClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect('/login?erro=link');
  return (
    <>
      <h1 className="font-display text-3xl font-bold">Definir nova senha</h1>
      <p className="mb-5 mt-1 text-sm text-mist">Conta: {data.user.email}</p>
      <PasswordForm />
    </>
  );
}
