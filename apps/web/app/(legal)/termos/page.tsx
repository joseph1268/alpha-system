import type { Metadata } from 'next';
import { CLUB_NAME } from '@alphas/shared';
import { unit } from '@/lib/unit';

export const metadata: Metadata = { title: 'Termos de uso' };

export default function TermsPage() {
  return (
    <>
      <h1>Termos de uso</h1>
      <p className="text-sm text-mist">{`${unit.appName} · Unidade ${unit.unitName} · `}{CLUB_NAME}</p>
      <p>{`O ${unit.appName} é o sistema interno de gestão da Unidade ${unit.unitName}. Ao acessá-lo, você concorda com estes termos.`}</p>

      <h2>Acesso</h2>
      <ul>
        <li>As contas são criadas exclusivamente pelos líderes da unidade. Não há cadastro público.</li>
        <li>Senhas são pessoais e intransferíveis. Senhas temporárias devem ser trocadas no primeiro acesso.</li>
        <li>Contas podem ser desativadas pela liderança, por exemplo, quando o integrante deixa a unidade.</li>
      </ul>

      <h2>Uso adequado</h2>
      <ul>
        <li>Use o sistema somente para atividades da unidade.</li>
        <li>Não compartilhe dados, fotos ou informações de outros integrantes fora do sistema.</li>
        <li>Comentários e avaliações devem ser claros, construtivos e respeitosos.</li>
      </ul>

      <h2>Avaliações e ranking</h2>
      <ul>
        <li>As avaliações semanais são feitas pelos líderes com base em critérios publicados no sistema.</li>
        <li>Avaliações finalizadas só podem ser alteradas por correção autorizada, com motivo registrado.</li>
        <li>O ranking existe para incentivar o crescimento coletivo. Avaliações pendentes não contam como zero.</li>
      </ul>

      <h2>Notificações</h2>
      <p>Avisos são exibidos dentro do sistema. O envio por push no celular depende de configuração da liderança e pode não estar disponível.</p>

      <h2>Privacidade</h2>
      <p>O tratamento de dados pessoais segue a nossa Política de privacidade.</p>

      <p className="mt-6 font-display text-lg tracking-wide text-brand-light">{unit.motto}</p>
      <p className="text-[13px] text-mist">Este texto é um modelo inicial e deve ser revisado pela direção do clube antes do uso em produção.</p>
    </>
  );
}
