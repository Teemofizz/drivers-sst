import { cp, mkdir, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
const desktop = fileURLToPath(new URL('.', import.meta.url));
await rm(new URL('ui/', import.meta.url), { recursive: true, force: true });
await mkdir(new URL('ui/', import.meta.url), { recursive: true });
await cp(new URL('../admin-local/dist/', import.meta.url), new URL('ui/', import.meta.url), { recursive: true });
console.log(`Interfaz incluida en la app de escritorio: ${desktop}ui`);
