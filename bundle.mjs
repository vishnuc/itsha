import {build} from 'esbuild';
import {mkdir,copyFile,cp,readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('.',import.meta.url)));
await mkdir('dist/guest',{recursive:true});
const demo=process.env.ITSHA_DEMO==='1'||process.env.ITSHA_DEMO==='true'?'1':'';
const common={
  external:['/placeholder.svg','/fonts/*','/app-icons-v10.svg','/app-line-v2.svg','/itsha-face.svg','/itsha-wordmark-light.svg','/itsha-wordmark-dark.svg','/icon.svg'],
  absWorkingDir:fileURLToPath(new URL('.',import.meta.url)),
  bundle:true,
  minify:true,
  platform:'browser',
  legalComments:'none',
  define:{
    'process.env':'{}',
    'process.env.NODE_ENV':'"production"',
    'process.env.ITSHA_APP_VERSION':'"self-hosted"',
    'process.env.ITSHA_DEMO':JSON.stringify(demo),
  },
};
await build({...common,entryPoints:['src/oss/entries/main.tsx'],format:'esm',outfile:'dist/app.js',jsx:'automatic',tsconfig:'tsconfig.json'});
await build({...common,entryPoints:['src/guest/engine.ts'],format:'iife',outfile:'dist/guest/engine.js',tsconfig:'tsconfig.json'});
const workers=JSON.parse(await readFile('workers.json','utf8'));
if(Object.keys(workers).length)await build({...common,entryPoints:workers,format:'esm',outdir:'dist/workers',tsconfig:'tsconfig.json'});
await cp('public','dist',{recursive:true});
await copyFile('index.html','dist/index.html');
