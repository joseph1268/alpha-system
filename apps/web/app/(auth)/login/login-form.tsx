'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff, LogIn } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/field';
import { ErrorNote } from '@/components/ui/states';
import { signInAction } from '@/app/actions/auth';

export function LoginForm({ next, linkError }: { next?: string; linkError?: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(linkError ? 'O link expirou ou é inválido. Solicite um novo.' : null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [show, setShow] = useState(false);

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setError(null);
    start(async () => {
      const res = await signInAction({
        identifier: String(fd.get('identifier') ?? ''),
        password: String(fd.get('password') ?? ''),
        next,
      });
      if (!res.ok) {
        setError(res.error);
        setErrors(res.fieldErrors ?? {});
        return;
      }
      router.replace(res.data!.redirectTo);
      router.refresh();
    });
  }

  return (
    <form onSubmit={onSubmit} className="mt-6 flex flex-col gap-4" noValidate>
      {error && <ErrorNote>{error}</ErrorNote>}
      <Field label="Usuário ou e-mail" htmlFor="identifier" error={errors.identifier}>
        <Input id="identifier" name="identifier" autoComplete="username" autoCapitalize="none" spellCheck={false} required
          aria-invalid={!!errors.identifier} placeholder="ex.: joao.silva" />
      </Field>
      <Field label="Senha" htmlFor="password" error={errors.password}>
        <div className="relative">
          <Input id="password" name="password" type={show ? 'text' : 'password'} autoComplete="current-password" required
            aria-invalid={!!errors.password} className="pr-10" />
          <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-mist hover:text-ice"
            aria-label={show ? 'Ocultar senha' : 'Mostrar senha'}>
            {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        </div>
      </Field>
      <Button type="submit" size="lg" loading={pending} className="mt-1">
        {!pending && <LogIn />}
        Entrar
      </Button>
      <Link href="/recuperar-senha" className="text-center text-sm text-brand-light hover:underline">
        Esqueci minha senha
      </Link>
    </form>
  );
}
