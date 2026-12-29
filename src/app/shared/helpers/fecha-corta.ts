/**
 * `dd/MM HH:mm` en hora de Argentina (UTC-3, sin horario de verano) de un ISO de la API, sin
 * depender de la zona ni del ICU del navegador. '' si la fecha no es válida.
 */
export function fechaCorta(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const local = new Date(d.getTime() - 3 * 60 * 60_000);
  const dos = (n: number) => String(n).padStart(2, '0');
  return `${dos(local.getUTCDate())}/${dos(local.getUTCMonth() + 1)} ${dos(local.getUTCHours())}:${dos(local.getUTCMinutes())}`;
}
