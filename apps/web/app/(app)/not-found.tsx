import Link from 'next/link';
import { SearchX } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/states';

export default function NotFound() {
  return (
    <EmptyState
      icon={<SearchX />}
      title="Página não encontrada"
      description="O registro não existe ou você não tem permissão para acessá-lo."
      action={<Button asChild><Link href="/dashboard">Ir para o dashboard</Link></Button>}
    />
  );
}
