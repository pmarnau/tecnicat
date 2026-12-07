import {cp,mkdir} from 'node:fs/promises';
import {createRequire} from 'node:module';
import path from 'node:path';
const require=createRequire(import.meta.url),root=path.dirname(require.resolve('pdfjs-dist/package.json'));
await mkdir('public/pdfjs',{recursive:true});
await cp(path.join(root,'build/pdf.worker.min.mjs'),'public/pdfjs/pdf.worker.min.mjs');
for(const dir of ['cmaps','standard_fonts','wasm'])await cp(path.join(root,dir),'public/pdfjs/'+dir,{recursive:true});
