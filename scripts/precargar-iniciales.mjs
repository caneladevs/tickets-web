// Corre después de `ng build` (ver package.json). Angular solo declara `modulepreload` para 10
// archivos iniciales y los más pesados pueden quedar afuera: el navegador recién los descubre al
// ejecutar main. Agrega a index.html los que main importa de forma estática y no están declarados.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const carpeta = process.argv[2] ?? 'dist/tickets-web/browser';
const rutaIndex = join(carpeta, 'index.html');
const html = readFileSync(rutaIndex, 'utf8');
const main = html.match(/src="(main-[\w-]+\.js)"/)?.[1];
if (!main) throw new Error(`No encontré main en ${rutaIndex}`);

const iniciales = new Set();
const pendientes = [main];
while (pendientes.length) {
  const js = readFileSync(join(carpeta, pendientes.pop()), 'utf8');
  // `from"./x.js"` e `import"./x.js"`; los import() dinámicos llevan paréntesis y no entran.
  for (const [, archivo] of js.matchAll(/(?:from|import)\s*"\.\/([\w-]+\.js)"/g)) {
    if (iniciales.has(archivo)) continue;
    iniciales.add(archivo);
    pendientes.push(archivo);
  }
}

const faltan = [...iniciales].filter((archivo) => !html.includes(`href="${archivo}"`));
const etiquetas = faltan.map((archivo) => `<link rel="modulepreload" href="${archivo}">`).join('');
writeFileSync(rutaIndex, html.replace('</head>', `${etiquetas}</head>`));
console.log(`Precarga: ${iniciales.size} archivos iniciales, ${faltan.length} agregados`);
