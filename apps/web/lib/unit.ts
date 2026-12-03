import { getUnit } from '@alphas/shared';

/**
 * Unidade desta publicação (NEXT_PUBLIC_UNIT, embutida no build).
 * Sem valor = Alphas. Cada unidade é publicada como um projeto separado.
 */
export const unit = getUnit(process.env.NEXT_PUBLIC_UNIT);
