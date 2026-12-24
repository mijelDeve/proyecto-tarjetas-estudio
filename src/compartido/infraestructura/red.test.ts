import { describe, expect, it } from 'vitest';
import { hostsPermitidos, nombreDelHost, revisarPeticion } from './red';

const permitidos = hostsPermitidos('100.64.0.10, Tarjetas.Casa');

describe('hostsPermitidos', () => {
  it('siempre incluye los nombres locales y normaliza los configurados', () => {
    expect([...hostsPermitidos(undefined)]).toEqual(['localhost', '127.0.0.1', '[::1]']);
    expect(permitidos.has('tarjetas.casa')).toBe(true);
    expect(permitidos.has('100.64.0.10')).toBe(true);
  });
});

describe('nombreDelHost', () => {
  it('quita el puerto, también en IPv6', () => {
    expect(nombreDelHost('100.64.0.10:3700')).toBe('100.64.0.10');
    expect(nombreDelHost('[::1]:3700')).toBe('[::1]');
    expect(nombreDelHost('Tarjetas.Casa')).toBe('tarjetas.casa');
  });
});

describe('revisarPeticion: Host', () => {
  it('acepta un Host configurado o local, con cualquier puerto', () => {
    for (const host of ['100.64.0.10:3700', 'tarjetas.casa', 'localhost:3700', '127.0.0.1:3000']) {
      expect(revisarPeticion({ metodo: 'GET', host, origen: null }, permitidos)).toBeNull();
    }
  });

  it('rechaza un Host desconocido (DNS rebinding) o ausente', () => {
    expect(
      revisarPeticion({ metodo: 'GET', host: 'atacante.com', origen: null }, permitidos),
    ).toMatchObject({ motivo: 'host', estado: 400 });
    expect(revisarPeticion({ metodo: 'GET', host: null, origen: null }, permitidos)).toMatchObject({
      motivo: 'host',
    });
    // Un subdominio no es el mismo host
    expect(
      revisarPeticion({ metodo: 'GET', host: 'x.tarjetas.casa', origen: null }, permitidos),
    ).toMatchObject({ motivo: 'host' });
  });
});

describe('revisarPeticion: Origin en escrituras', () => {
  const host = '100.64.0.10:3700';

  it('acepta una escritura desde la propia app', () => {
    for (const metodo of ['POST', 'PUT', 'PATCH', 'DELETE']) {
      expect(
        revisarPeticion({ metodo, host, origen: 'http://100.64.0.10:3700' }, permitidos),
      ).toBeNull();
    }
  });

  it('rechaza otra página, otro puerto, origen nulo o ausente', () => {
    for (const origen of [
      'https://atacante.com',
      'http://100.64.0.10:9999',
      'http://localhost:3700',
      'null',
      'file://x',
      null,
    ]) {
      expect(revisarPeticion({ metodo: 'POST', host, origen }, permitidos)).toMatchObject({
        motivo: 'origen',
        estado: 403,
      });
    }
  });

  it('las lecturas no exigen Origin', () => {
    expect(
      revisarPeticion({ metodo: 'GET', host, origen: 'https://atacante.com' }, permitidos),
    ).toBeNull();
  });
});
