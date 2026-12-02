'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Copy, KeyRound, UserPlus } from 'lucide-react';
import { suggestUsername } from '@alphas/shared';
import { Panel, PanelBody, PanelHeader } from '@/components/ui/panel';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/field';
import { Badge } from '@/components/ui/badge';
import { InfoNote } from '@/components/ui/states';
import { createMemberAccessAction, resetAccessAction, setAccountActiveAction } from '@/app/actions/accounts';

interface Account { id: string; username: string | null; active: boolean; must_change_password: boolean }

/** Acesso do integrante ao sistema (usuário + senha temporária). */
export function AccessPanel({ memberId, memberName, memberActive, account }: { memberId: string; memberName: string; memberActive: boolean; account: Account | null }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [credential, setCredential] = useState<{ username: string; password: string } | null>(null);
  const [usernameError, setUsernameError] = useState<string | undefined>();

  const credentialBox = credential && (
    <InfoNote className="flex flex-col gap-2">
      <p>Entregue estes dados pessoalmente ao integrante ou responsável. A senha não será exibida novamente e deverá ser trocada no primeiro acesso.</p>
      <p className="font-mono text-[13px]">Usuário: <strong>{credential.username}</strong><br />Senha temporária: <strong>{credential.password}</strong></p>
      <Button size="sm" variant="secondary" className="self-start" onClick={() => { void navigator.clipboard.writeText(`Usuário: ${credential.username}\nSenha temporária: ${credential.password}`); toast.success('Copiado.'); }}>
        <Copy />Copiar
      </Button>
    </InfoNote>
  );

  return (
    <Panel>
      <PanelHeader title="Acesso ao sistema" icon={<KeyRound />} />
      <PanelBody className="flex flex-col gap-4">
        {account ? (
          <>
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span>Usuário: <strong>{account.username ?? '—'}</strong></span>
              <Badge tone={account.active ? 'success' : 'neutral'}>{account.active ? 'Ativo' : 'Desativado'}</Badge>
              {account.must_change_password && <Badge tone="warning">Senha temporária</Badge>}
            </div>
            {credentialBox}
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="secondary" loading={pending} onClick={() => start(async () => {
                const res = await resetAccessAction(account.id);
                if (!res.ok) return void toast.error(res.error);
                setCredential({ username: res.data!.username ?? account.username ?? '', password: res.data!.password! });
                router.refresh();
              })}>Gerar nova senha temporária</Button>
              <Button size="sm" variant="ghost" loading={pending} onClick={() => start(async () => {
                const res = await setAccountActiveAction(account.id, !account.active);
                if (!res.ok) return void toast.error(res.error);
                toast.success(res.message);
                router.refresh();
              })}>{account.active ? 'Desativar acesso' : 'Reativar acesso'}</Button>
            </div>
          </>
        ) : credential ? (
          credentialBox
        ) : !memberActive ? (
          <p className="text-sm text-mist">Reative o integrante para criar o acesso.</p>
        ) : (
          <form
            className="flex flex-col gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              const username = String(new FormData(e.currentTarget).get('username') ?? '');
              start(async () => {
                const res = await createMemberAccessAction({ memberId, username });
                if (!res.ok) {
                  setUsernameError(res.fieldErrors?.username ?? res.error);
                  return;
                }
                setUsernameError(undefined);
                setCredential(res.data!);
                toast.success('Acesso criado.');
                router.refresh();
              });
            }}
          >
            <p className="text-sm text-mist">O integrante ainda não tem acesso. Crie um usuário para que ele acompanhe a própria pontuação.</p>
            <Field label="Nome de usuário" htmlFor="username" error={usernameError} hint="Letras minúsculas, números e ponto.">
              <Input id="username" name="username" defaultValue={suggestUsername(memberName)} autoCapitalize="none" spellCheck={false} />
            </Field>
            <Button type="submit" size="sm" loading={pending} className="self-start"><UserPlus />Criar acesso</Button>
          </form>
        )}
      </PanelBody>
    </Panel>
  );
}
