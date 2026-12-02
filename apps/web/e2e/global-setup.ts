import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import {
  PASSWORD, categories, createLeader, createMember, fullItems, pastSundays, resetDatabase,
} from '../../../tests/integration/helpers';

/**
 * Prepara o banco LOCAL com dados fictícios de teste (nomes claramente marcados
 * como "Teste"), para que telas e gráficos tenham conteúdo verificável.
 */
export default async function globalSetup() {
  await resetDatabase();
  const leader = await createLeader('Líder E2E');
  const cats = await categories();
  const sundays = pastSundays(6).reverse();
  const names = ['Teste Alfa', 'Teste Bravo', 'Teste Charlie', 'Teste Delta'];
  for (const [n, name] of names.entries()) {
    const { member } = await createMember(name, { entryDate: '2024-01-07' });
    for (const [w, sunday] of sundays.entries()) {
      const scoreFor = (i: number) => ((i + n + w) % 4 === 0 ? 20 : (i * n + w) % 7 === 0 ? 0 : 40) as 0 | 20 | 40;
      const { error } = await leader.client.rpc('save_evaluation', {
        p_member_id: member.id, p_sunday: sunday, p_items: fullItems(cats, scoreFor), p_finalize: true,
      });
      if (error) throw error;
    }
  }
  const dir = join(__dirname, '.state');
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'leader.json'), JSON.stringify({ email: leader.email, password: PASSWORD }));
}
