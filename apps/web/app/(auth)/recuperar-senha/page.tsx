'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { MailCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/field';
import { ErrorNote, InfoNote } from '@/components/ui/states';
import { requestPasswordResetAction } from '@/app/actions/auth';

export default function ForgotPasswordPage() {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<string | null>(null);

  return (
    <>
      <h1 className="font-display text-3xl font-bold">Recuperar senha</h1>
      <p className="mt-1 text-sm text-mist">Enviaremos um link para o e-mail cadastrado.</p>
      <InfoNote className="mt-4">
        Integrantes que entram com nome de usuário (sem e-mail) devem pedir a um líder uma nova senha temporária.
      </InfoNote>
      {sent ? (
        <div className="mt-6 flex flex-col items-center gap-3 text-center">
          <MailCheck className="size-10 text-brand-light" aria-hidden />
          <p className="text-sm">{sent}</p>
          <Link href="/login" className="text-sm text-brand-light hover:underline">Voltar para o login</Link>
        </div>
      ) : (
        <form
          className="mt-5 flex flex-col gap-4"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            const email = String(new FormData(e.currentTarget).get('email') ?? '');
            setError(null);
            start(async () => {
              const res = await requestPasswordResetAction({ email });
              if (!res.ok) setError(res.error);
              else setSent(res.message ?? 'Verifique seu e-mail.');
            });
          }}
        >
          {error && <ErrorNote>{error}</ErrorNote>}
          <Field label="E-mail" htmlFor="email">
            <Input id="email" name="email" type="email" autoComplete="email" required />
          </Field>
          <Button type="submit" loading={pending}>Enviar link</Button>
          <Link href="/login" className="text-center text-sm text-mist hover:text-brand-light">Voltar para o login</Link>
        </form>
      )}
    </>
  );
}
