import {defineConfig} from 'vite';
import {resolve} from 'node:path';
export default defineConfig({build:{rollupOptions:{input:{laboratory:resolve(import.meta.dirname,'index.html'),film:resolve(import.meta.dirname,'film.html')}}}});
