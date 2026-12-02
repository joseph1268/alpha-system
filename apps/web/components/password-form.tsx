'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { KeyRound } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/field';
import { ErrorNote } from '@/components/ui/states';
import { updatePasswordAction } from '@/app/actions/auth';

/** Formulário de nova senha (primeiro acesso, redefinição e Minha conta). */
export function PasswordForm({ submitLabel = 'Salvar nova senha', redirectAfter = true }: { submitLabel?: string; redirectAfter?: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  return (
    <form
      className="flex flex-col gap-4"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const fd = new FormData(form);
        setError(null);
        start(async () => {
          const res = await updatePasswordAction({ password: String(fd.get('password') ?? ''), confirm: String(fd.get('confirm') ?? '') });
          if (!res.ok) {
            setError(res.error);
            setErrors(res.fieldErrors ?? {});
            return;
          }
          setErrors({});
          form.reset();
          toast.success(res.message ?? 'Senha alterada.');
          if (redirectAfter) {
            router.replace(res.data!.redirectTo);
            router.refresh();
          }
        });
      }}
    >
      {error && <ErrorNote>{error}</ErrorNote>}
      <Field label="Nova senha" htmlFor="password" error={errors.password} hint="Mínimo de 8 caracteres, com letras e números.">
        <Input id="password" name="password" type="password" autoComplete="new-password" aria-invalid={!!errors.password} />
      </Field>
      <Field label="Confirme a nova senha" htmlFor="confirm" error={errors.confirm}>
        <Input id="confirm" name="confirm" type="password" autoComplete="new-password" aria-invalid={!!errors.confirm} />
      </Field>
      <Button type="submit" loading={pending}>
        {!pending && <KeyRound />}
        {submitLabel}
      </Button>
    </form>
  );
}
