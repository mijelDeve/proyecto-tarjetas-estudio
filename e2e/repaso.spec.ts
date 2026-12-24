import { expect, test, type Page } from '@playwright/test';

const unico = (nombre: string, proyecto: string) => `${nombre} ${proyecto}`;

/** Crea un mazo e importa sus tarjetas con el formato `pregunta::respuesta,`. */
async function mazoConTarjetas(page: Page, nombre: string, lista: string, cuantas: number) {
  await page.goto('/mazos');
  await page.getByRole('button', { name: 'Nuevo mazo' }).click();
  await page.getByLabel('Nombre').fill(nombre);
  await page.getByRole('button', { name: 'Crear', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: nombre })).toBeVisible();
  await page.getByRole('link', { name: 'Pegar o importar' }).click();
  await page.getByLabel('Lista').fill(lista);
  await expect(page.getByLabel('Formato')).toContainText('pregunta::respuesta,');
  await page.getByRole('button', { name: `Crear ${cuantas} tarjetas` }).click();
  await expect(page.getByText(`${cuantas} tarjetas activas`)).toBeVisible();
}

/** Revela con Espacio y califica con la tecla, respetando la pausa tras revelar. */
async function responder(page: Page, tecla: '1' | '2' | '3' | '4') {
  await page.keyboard.press('Space');
  await expect(page.getByRole('group', { name: '¿La recordaste?' })).toBeVisible();
  await page.waitForTimeout(350);
  await page.keyboard.press(tecla);
}

test.beforeEach(async ({ page }) => {
  // Las pruebas comparten la base: un límite alto de nuevas evita que se agote entre ellas
  await page.goto('/ajustes');
  await page.getByLabel('Tarjetas nuevas').fill('500');
  await page.getByRole('button', { name: 'Guardar ajustes' }).click();
  await expect(page.getByText('Ajustes guardados')).toBeVisible();
});

test('importar con :: y estudiar: revelar, calificar, deshacer y terminar', async ({
  page,
}, info) => {
  const nombre = unico('Números', info.project.name);
  await mazoConTarjetas(page, nombre, 'uno::one,\ndos::two,\ntres::three', 3);

  await page.getByRole('link', { name: 'Estudiar', exact: true }).click();
  await expect(page.getByText('1 de 3')).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Principal' })).toHaveCount(0);
  await expect(page.getByText('uno')).toBeVisible();
  await expect(page.getByRole('group', { name: '¿La recordaste?' })).toHaveCount(0);

  // Tocar «Mostrar respuesta»: la pregunta sigue visible y aparecen los cuatro botones
  await page.getByRole('button', { name: 'Mostrar respuesta' }).click();
  await expect(page.getByText('one')).toBeVisible();
  await expect(page.getByText('uno')).toBeVisible();
  const bien = page.getByRole('button', { name: /^Bien, vuelve en/ });
  await expect(bien).toBeVisible();
  await page.waitForTimeout(350);
  await bien.click();
  await expect(page.getByText('2 de 3')).toBeVisible();

  // Deshacer (Z) vuelve a mostrar la misma tarjeta
  await page.keyboard.press('z');
  await expect(page.getByText('1 de 3')).toBeVisible();
  await expect(page.getByText('uno')).toBeVisible();

  // «Otra vez» la devuelve dentro de la misma sesión
  await responder(page, '1');
  await expect(page.getByText('dos')).toBeVisible();
  await responder(page, '3');
  await expect(page.getByText('tres')).toBeVisible();
  await responder(page, '3');
  // Tras fallarla, vuelve; «Fácil» la saca del aprendizaje
  await expect(page.getByText('uno')).toBeVisible();
  await responder(page, '4');

  await expect(page.getByRole('heading', { name: 'Listo por ahora' })).toBeVisible();
  await expect(page.getByText('Repasaste 4 tarjetas y recordaste 3.')).toBeVisible();
  await page.getByRole('button', { name: 'Terminar' }).click();
  await expect(page.getByRole('heading', { level: 1, name: nombre })).toBeVisible();

  // Ya no queda nada pendiente en este mazo
  await page.goto('/');
  await expect(page.getByRole('link', { name: new RegExp(nombre) })).toHaveCount(0);
});

test('Hoy muestra lo pendiente; «Difícil» se explica la primera vez; reiniciar avance', async ({
  page,
}, info) => {
  const nombre = unico('Capitales', info.project.name);
  await mazoConTarjetas(page, nombre, '¿Capital de Perú?::Lima,\n¿Capital de Chile?::Santiago', 2);

  await page.goto('/');
  await expect(page.getByRole('link', { name: 'Estudiar', exact: true })).toBeVisible();
  const fila = page.getByRole('link', { name: new RegExp(nombre) });
  await expect(fila).toContainText('2 tarjetas');
  await fila.click();
  await expect(page.getByText('1 de 2')).toBeVisible();

  await page.keyboard.press('Space');
  await page.waitForTimeout(350);
  await page.getByRole('button', { name: /^Difícil, vuelve en/ }).click();
  await expect(
    page.getByRole('dialog', { name: '«Difícil» es para cuando la recordaste' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'La recordé: Difícil' }).click();
  await expect(page.getByText('2 de 2')).toBeVisible();

  // Esc sale sin perder nada: vuelve al mazo. La calificada sigue pendiente solo si vuelve antes
  // del cambio de día (depende de la hora en que corre la prueba)
  await page.keyboard.press('Escape');
  await expect(page.getByRole('heading', { level: 1, name: nombre })).toBeVisible();
  await page.goto('/');
  await expect(page.getByRole('link', { name: new RegExp(nombre) })).toContainText(
    /[12] tarjetas?$/,
  );

  // Reiniciar avance, con confirmación, desde Editar
  await page.goto('/mazos');
  await page
    .getByRole('main')
    .getByRole('link', { name: new RegExp(nombre) })
    .first()
    .click();
  const tarjeta = page.getByRole('listitem').filter({ hasText: '¿Capital de Perú?' });
  await tarjeta.getByRole('button', { name: /Acciones de/ }).click();
  await page.getByRole('menuitem', { name: 'Editar' }).click();
  await page.getByRole('button', { name: 'Reiniciar avance' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Reiniciar avance' }).click();
  await expect(page.getByText('Avance reiniciado')).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('ajustes: valida la retención y la zona horaria', async ({ page }) => {
  await page.goto('/ajustes');
  await page.getByLabel('Zona horaria').fill('Marte/Base');
  await page.getByRole('button', { name: 'Guardar ajustes' }).click();
  await expect(page.getByText('Usa una zona horaria como America/Lima.')).toBeVisible();
  await page.getByLabel('Zona horaria').fill('America/Lima');
  await page.getByText('85 %').click();
  await page.getByRole('button', { name: 'Guardar ajustes' }).click();
  await expect(page.getByText('Ajustes guardados')).toBeVisible();
  await page.reload();
  await expect(page.getByRole('radio', { name: '85 %' })).toBeChecked();
});
