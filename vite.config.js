import {defineConfig} from 'vite';
import {resolve} from 'node:path';
export default defineConfig({base:'./',build:{rollupOptions:{input:{mine:resolve(import.meta.dirname,'index.html'),laboratory:resolve(import.meta.dirname,'lab.html'),film:resolve(import.meta.dirname,'film.html')}}}});
