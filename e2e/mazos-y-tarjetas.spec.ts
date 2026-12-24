import { expect, test, type Page } from '@playwright/test';

/** Nombres únicos por proyecto: móvil y escritorio comparten la base de e2e. */
const unico = (nombre: string, proyecto: string) => `${nombre} ${proyecto}`;

async function crearMazo(page: Page, nombre: string) {
  await page.goto('/mazos');
  await page.getByRole('button', { name: 'Nuevo mazo' }).click();
  await page.getByLabel('Nombre').fill(nombre);
  await page.getByRole('button', { name: 'Crear', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: nombre })).toBeVisible();
  return page.url().split('/').at(-1)!;
}

test('mazos y submazos: crear, renombrar, mover, archivar y restaurar', async ({ page }, info) => {
  const idiomas = unico('Idiomas', info.project.name);
  await crearMazo(page, idiomas);

  await page.getByRole('button', { name: `Acciones de «${idiomas}»` }).click();
  await page.getByRole('menuitem', { name: 'Nuevo submazo' }).click();
  await page.getByLabel('Nombre').fill('Inglés');
  await page.getByRole('button', { name: 'Crear', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Inglés' })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Ruta' })).toContainText(idiomas);

  await page.getByRole('button', { name: 'Acciones de «Inglés»' }).click();
  await page.getByRole('menuitem', { name: 'Renombrar' }).click();
  await page.getByLabel('Nombre').fill('Inglés B2');
  await page.getByRole('button', { name: 'Guardar' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Inglés B2' })).toBeVisible();

  // Mover al nivel principal
  await page.getByRole('button', { name: 'Acciones de «Inglés B2»' }).click();
  await page.getByRole('menuitem', { name: 'Mover a…' }).click();
  await page.getByLabel('Dentro de').selectOption({ label: 'Ningún mazo (nivel principal)' });
  await page.getByRole('button', { name: 'Mover', exact: true }).click();
  await expect(page.getByRole('navigation', { name: 'Ruta' })).not.toContainText(idiomas);

  // Archivar y restaurar
  await page.getByRole('button', { name: 'Acciones de «Inglés B2»' }).click();
  await page.getByRole('menuitem', { name: 'Archivar' }).click();
  await page.getByRole('button', { name: 'Archivar' }).click();
  await expect(page).toHaveURL(/\/mazos$/);
  const archivados = page.getByRole('region', { name: 'Archivados' });
  await expect(archivados).toContainText('Inglés B2');
  await archivados
    .getByRole('listitem')
    .filter({ hasText: 'Inglés B2' })
    .getByRole('button', { name: 'Restaurar' })
    .click();
  await expect(archivados.getByText('Inglés B2')).toHaveCount(0);
});

test('crear rápido: guardar y crear otra conserva mazo y tipo', async ({ page }, info) => {
  const nombre = unico('Animales', info.project.name);
  const mazoId = await crearMazo(page, nombre);
  await page.getByRole('link', { name: 'Crear tarjeta' }).click();
  await expect(page.getByLabel('Mazo', { exact: true })).toHaveValue(mazoId);

  await page.getByRole('radio', { name: 'Ida y vuelta' }).check({ force: true });
  await page.getByLabel('Frente').fill('perro');
  await page.getByLabel('Reverso').fill('dog');
  const previa = page.getByRole('region', { name: 'Vista previa' });
  await expect(previa).toContainText('2 tarjetas');
  await expect(previa).toContainText('Vuelta');

  await page.getByLabel('Reverso').press('Control+Enter');
  await expect(page.getByText('2 tarjetas creadas')).toBeVisible();
  await expect(page.getByLabel('Frente')).toBeFocused();
  await expect(page.getByLabel('Frente')).toHaveValue('');
  await expect(page.getByRole('radio', { name: 'Ida y vuelta' })).toBeChecked();
  await expect(page.getByLabel('Mazo', { exact: true })).toHaveValue(mazoId);

  // Aviso de duplicado, sin impedir guardar
  await page.getByLabel('Frente').fill('Perro');
  await expect(page.getByText('Ya tienes una tarjeta con este frente')).toBeVisible();
  await page.getByLabel('Reverso').fill('hound');
  await page.getByRole('button', { name: 'Guardar', exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/mazos/${mazoId}$`));
  await expect(page.getByText('4 tarjetas activas')).toBeVisible();
});

test('completar espacios: se marcan seleccionando texto', async ({ page }, info) => {
  await crearMazo(page, unico('Geografía', info.project.name));
  await page.getByRole('link', { name: 'Crear tarjeta' }).click();
  await page.getByRole('radio', { name: 'Completar' }).check({ force: true });
  const texto = page.getByLabel('Texto');
  await texto.fill('La capital de Perú es Lima');

  const seleccionar = (palabra: string) =>
    texto.evaluate((campo: HTMLTextAreaElement, p) => {
      const i = campo.value.indexOf(p);
      campo.focus();
      campo.setSelectionRange(i, i + p.length);
    }, palabra);
  await seleccionar('Perú');
  await page.getByRole('button', { name: 'Espacio', exact: true }).click();
  await seleccionar('Lima');
  await page.getByRole('button', { name: 'Espacio', exact: true }).click();
  await expect(texto).toHaveValue('La capital de {{1::Perú}} es {{2::Lima}}');

  const previa = page.getByRole('region', { name: 'Vista previa' });
  await expect(previa).toContainText('2 tarjetas');
  await expect(previa.getByText('Espacio 1')).toBeVisible();
  await page.getByRole('button', { name: 'Guardar', exact: true }).click();
  await expect(page.getByText('2 tarjetas activas')).toBeVisible();

  // Editar: quitar un espacio retira su tarjeta
  await page
    .getByRole('link', { name: /La capital de Perú es Lima/ })
    .first()
    .click();
  await texto.fill('La capital de {{1::Perú}} es Lima');
  await page.getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(page.getByText('Guardado: 1 retirada')).toBeVisible();
  await expect(page.getByText('1 tarjeta activa')).toBeVisible();
});

test('errores junto al campo, Markdown sin HTML, pausar y eliminar', async ({ page }, info) => {
  await crearMazo(page, unico('Software', info.project.name));
  await page.getByRole('link', { name: 'Crear tarjeta' }).click();
  await page.getByRole('button', { name: 'Guardar', exact: true }).click();
  await expect(page.getByText('Escribe el frente de la tarjeta.')).toBeVisible();
  await expect(page.getByLabel('Frente')).toBeFocused();

  await page.getByLabel('Frente').fill('¿Qué es un **puerto**? <img src=x onerror=alert(1)>');
  await page.getByLabel('Reverso').fill('Una `interfaz` del dominio');
  const previa = page.getByRole('region', { name: 'Vista previa' });
  await expect(previa.locator('strong')).toHaveText('puerto');
  await expect(previa.locator('code')).toHaveText('interfaz');
  await expect(previa.locator('img')).toHaveCount(0);
  await page.getByRole('button', { name: 'Guardar', exact: true }).click();

  const fila = page.getByRole('listitem').filter({ hasText: '¿Qué es un puerto?' });
  await fila.getByRole('button', { name: /Acciones de/ }).click();
  await page.getByRole('menuitem', { name: 'Pausar' }).click();
  await expect(fila).toContainText('En pausa');
  await expect(page.getByText('0 tarjetas activas')).toBeVisible();

  await fila.getByRole('button', { name: /Acciones de/ }).click();
  await page.getByRole('menuitem', { name: 'Eliminar' }).click();
  await page.getByRole('button', { name: 'Eliminar' }).click();
  await expect(page.getByText('Este mazo aún no tiene tarjetas.')).toBeVisible();
});

test('pegar una lista con vista previa', async ({ page }, info) => {
  await crearMazo(page, unico('Vocabulario', info.project.name));
  await page.getByRole('link', { name: 'Pegar o importar' }).click();
  await page.getByLabel('Lista').fill('casa ; house\nsin separador\nárbol ; tree; plant');
  await expect(page.getByText('2 listas para crear')).toBeVisible();
  await expect(page.getByText('Línea 2: Falta el «;»')).toBeVisible();
  await page.getByRole('button', { name: 'Crear 2 tarjetas' }).click();
  await expect(page.getByText('2 tarjetas activas')).toBeVisible();
  await expect(page.getByRole('listitem').filter({ hasText: 'tree; plant' })).toBeVisible();
});
