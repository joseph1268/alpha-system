import type { Metadata } from 'next';
import { requireUser } from '@/lib/auth';
import { PasswordForm } from '@/components/password-form';

export const metadata: Metadata = { title: 'Primeiro acesso' };

export default async function FirstAccessPage() {
  const { profile } = await requireUser({ allowPasswordChange: true });
  return (
    <>
      <h1 className="font-display text-3xl font-bold">Bem-vindo, {profile.full_name.split(' ')[0]}!</h1>
      <p className="mb-5 mt-1 text-sm text-mist">
        Sua senha atual é temporária. Crie uma senha pessoal para continuar — não compartilhe com ninguém.
      </p>
      <PasswordForm submitLabel="Criar minha senha" />
    </>
  );
}
