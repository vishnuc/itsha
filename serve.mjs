import './bundle.mjs';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, extname } from 'node:path';
const base=resolve('dist');
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.wasm':'application/wasm','.svg':'image/svg+xml','.mjs':'text/javascript','.woff2':'font/woff2','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.ico':'image/x-icon'};
createServer(async(req,res)=>{try{const name=decodeURIComponent(new URL(req.url,'http://localhost').pathname);const file=resolve(base,'.'+(name==='/'||name==='/space'?'/index.html':name));if(!file.startsWith(base+'/')){res.writeHead(403).end();return;}res.setHeader('Content-Type',types[extname(file)]??'application/octet-stream');res.end(await readFile(file));}catch{res.writeHead(404).end();}}).listen(Number(process.env.PORT??3000),process.env.HOST??'127.0.0.1',()=>console.log('Self-hosted app ready on port '+(process.env.PORT??3000)));
