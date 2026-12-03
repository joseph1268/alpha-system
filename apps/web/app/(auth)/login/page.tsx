import type { Metadata } from 'next';
import { LoginForm } from './login-form';
import { unit } from '@/lib/unit';

export const metadata: Metadata = { title: 'Entrar' };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; erro?: string }> }) {
  const { next, erro } = await searchParams;
  return (
    <>
      <h1 className="font-display text-3xl font-bold">{unit.copy.loginTitle}</h1>
      <p className="mt-1 text-sm text-mist">Use o usuário ou e-mail fornecido pelos líderes.</p>
      <LoginForm next={next} linkError={erro === 'link'} />
    </>
  );
}
