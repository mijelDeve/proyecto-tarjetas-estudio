/** Cuándo volvería a aparecer, en corto: «10 min», «14 h», «4 d», «3 sem», «2 mes», «1,5 a». */
export function intervaloCorto(desde: Date, hasta: Date): string {
  const minutos = Math.max(1, Math.round((hasta.getTime() - desde.getTime()) / 60_000));
  if (minutos < 60) return `${minutos} min`;
  const horas = minutos / 60;
  if (horas < 22) return `${Math.round(horas)} h`;
  const dias = Math.max(1, Math.round(horas / 24));
  if (dias < 14) return `${dias} d`;
  if (dias < 60) return `${Math.round(dias / 7)} sem`;
  if (dias < 365) return `${Math.round(dias / 30)} mes`;
  const anios = Math.round((dias / 365) * 10) / 10;
  return `${String(anios).replace('.', ',')} a`;
}

/** «unos 7 min», «menos de 1 min», «1 h 10 min». */
export function duracionAproximada(ms: number): string {
  const minutos = Math.round(ms / 60_000);
  if (minutos < 1) return 'menos de 1 min';
  if (minutos < 60) return `unos ${minutos} min`;
  const h = Math.floor(minutos / 60);
  const m = minutos % 60;
  return m === 0 ? `unas ${h} h` : `unas ${h} h ${m} min`;
}
