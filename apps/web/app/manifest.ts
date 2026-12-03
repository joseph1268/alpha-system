import type { MetadataRoute } from 'next';
import { pwaManifest } from '@alphas/shared';
import { unit } from '@/lib/unit';

/** Permite instalar o site como app ("Adicionar à tela inicial"). */
export default function manifest(): MetadataRoute.Manifest {
  return pwaManifest(unit);
}
