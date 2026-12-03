import { describe, expect, it } from 'vitest';
import { getUnit, pwaManifest } from '@alphas/shared';

describe('manifesto do app instalável (PWA)', () => {
  it('cada unidade tem nome, cores e ícones próprios', () => {
    const l = pwaManifest(getUnit('leoas'));
    expect(l.name).toBe('LEOAS SYSTEM');
    expect(l.short_name).toBe('Leoas');
    expect(l.display).toBe('standalone');
    expect(l.start_url).toBe('/dashboard');
    expect(l.background_color).toBe('#070605');
    expect(l.icons.map((i) => i.src)).toEqual(['/brand/leoas-pwa-192.png', '/brand/leoas-pwa-512.png', '/brand/leoas-pwa-maskable.png']);
    expect(l.icons.find((i) => i.purpose === 'maskable')?.sizes).toBe('512x512');

    const a = pwaManifest(getUnit('alphas'));
    expect(a.name).toBe('ALPHAS SYSTEM');
    expect(a.short_name).toBe('Alphas');
    expect(a.icons[0]!.src).toBe('/brand/alphas-pwa-192.png');
  });
});
