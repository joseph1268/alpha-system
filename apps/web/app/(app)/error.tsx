'use client';

import { AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/states';

export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <EmptyState
      icon={<AlertTriangle />}
      title="Não foi possível carregar esta página"
      description={error.message && !error.message.includes('digest') ? error.message : 'Verifique sua conexão e tente novamente.'}
      action={<Button onClick={reset}>Tentar novamente</Button>}
    />
  );
}
