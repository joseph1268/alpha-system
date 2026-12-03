import type { Metadata } from 'next';
import { CLUB_NAME } from '@alphas/shared';
import { unit } from '@/lib/unit';

export const metadata: Metadata = { title: 'Política de privacidade' };

export default function PrivacyPage() {
  return (
    <>
      <h1>Política de privacidade</h1>
      <p className="text-sm text-mist">{`${unit.appName} · Unidade ${unit.unitName} · `}{CLUB_NAME}</p>
      <p>
        {`Esta política explica como o ${unit.appName} trata dados pessoais dos integrantes da Unidade ${unit.unitName}, em conformidade com a Lei Geral de Proteção de Dados (Lei nº 13.709/2018 — LGPD). Como a maioria dos integrantes é criança ou adolescente, o tratamento observa o melhor interesse do menor (art. 14 da LGPD).`}
      </p>

      <h2>Quem é o controlador</h2>
      <p>O {CLUB_NAME}{`, por meio da liderança da Unidade ${unit.unitName}, é responsável pelas decisões sobre o tratamento dos dados neste sistema.`}</p>

      <h2>Quais dados tratamos</h2>
      <ul>
        <li>Cadastro: nome, data de nascimento, data de entrada, classe, cargo, foto (opcional) e observações administrativas.</li>
        <li>Dados de contato e do responsável: telefone, endereço, nome e telefone do responsável — visíveis somente aos líderes.</li>
        <li>Acompanhamento: avaliações semanais, comentários dos líderes, presença em atividades, missões e conquistas.</li>
        <li>Acesso: nome de usuário ou e-mail (líderes), registros de acesso e histórico de alterações administrativas.</li>
      </ul>

      <h2>Para que usamos</h2>
      <ul>
        <li>Organizar a unidade, acompanhar o desenvolvimento de cada integrante e comunicar atividades.</li>
        <li>Gerar relatórios internos e o ranking da unidade, que nunca exibe telefones, endereços ou dados dos responsáveis.</li>
        <li>Garantir a segurança do sistema e a rastreabilidade de alterações (auditoria).</li>
      </ul>
      <p>Os dados de crianças e adolescentes são tratados com o consentimento específico de pelo menos um dos pais ou responsável legal, coletado pela liderança no momento do cadastro.</p>

      <h2>Quem tem acesso</h2>
      <ul>
        <li>Líderes: acesso aos dados necessários à administração da unidade.</li>
        <li>Integrantes: somente aos próprios dados, à agenda, às missões, ao mural, às conquistas e ao ranking permitido.</li>
        <li>As permissões são verificadas no servidor e no banco de dados (regras de segurança por linha), e não apenas na tela.</li>
      </ul>
      <p>Os dados não são vendidos nem compartilhados com terceiros para fins comerciais. A infraestrutura de hospedagem e banco de dados atua como operadora, sob contrato.</p>

      <h2>Fotos e imagens</h2>
      <p>Fotos ficam em armazenamento privado, acessível somente a usuários autenticados por meio de links temporários. Imagens de menores só devem ser publicadas com autorização do responsável.</p>

      <h2>Por quanto tempo guardamos</h2>
      <p>Enquanto o integrante fizer parte da unidade e pelo período necessário ao histórico do clube. Integrantes desligados ficam inativos; a eliminação definitiva pode ser solicitada a qualquer momento.</p>

      <h2>Seus direitos</h2>
      <p>O titular e seu responsável podem solicitar à liderança da unidade:</p>
      <ul>
        <li>confirmação e acesso aos dados (exportação em arquivo);</li>
        <li>correção de dados incompletos, inexatos ou desatualizados;</li>
        <li>eliminação dos dados, quando aplicável;</li>
        <li>informações sobre compartilhamento e revogação do consentimento.</li>
      </ul>
      <p>As solicitações de exportação e eliminação são executadas no sistema e ficam registradas na auditoria.</p>

      <h2>Segurança</h2>
      <p>Conexões criptografadas, senhas armazenadas com hash pelo serviço de autenticação, troca obrigatória de senhas temporárias, controle de acesso por papel e registro de alterações administrativas.</p>

      <h2>Alterações</h2>
      <p>Esta política pode ser atualizada. A versão vigente estará sempre disponível nesta página.</p>
      <p className="mt-6 text-[13px] text-mist">Este texto é um modelo inicial e deve ser revisado pela direção do clube antes do uso em produção.</p>
    </>
  );
}
