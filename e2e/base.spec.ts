import { expect, test } from '@playwright/test';

test('la app abre sin login', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByText(/iniciar sesión|contraseña|login/i)).toHaveCount(0);
});

test('sin desplazamiento horizontal', async ({ page }) => {
  for (const width of [320, 375, 768, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/');
    const sobra = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(sobra, `${width} px`).toBe(0);
  }
});

test.describe('red (TARJETAS.md §11)', () => {
  test('rechaza un Host no permitido', async ({ request }) => {
    const respuesta = await request.get('/', { headers: { Host: 'atacante.com' } });
    expect(respuesta.status()).toBe(400);
  });

  test('rechaza una escritura desde otro Origin y no abre CORS', async ({ request, baseURL }) => {
    const ajena = await request.post('/', { headers: { Origin: 'https://atacante.com' } });
    expect(ajena.status()).toBe(403);
    expect(ajena.headers()['access-control-allow-origin']).toBeUndefined();

    const sinOrigen = await request.post('/', { headers: { Origin: 'null' } });
    expect(sinOrigen.status()).toBe(403);

    // Desde la propia app sí pasa la revisión (la ruta no acepta POST, pero no es un 403)
    const propia = await request.post('/', { headers: { Origin: baseURL! } });
    expect(propia.status()).not.toBe(403);
  });
});
