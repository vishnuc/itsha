import type { SnippetDoc } from "./model.ts";
export const SNIPPET_CSP = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: https:; font-src data: https:; media-src data: https:; connect-src 'none'; frame-src 'none'; object-src 'none'; worker-src 'none'; form-action 'none'; base-uri 'none'";
export const SNIPPET_HEIGHT_MAX = 12000;
export const SNIPPET_BG = /^rgb\((?:25[0-5]|2[0-4]\d|1\d{2}|[1-9]?\d), (?:25[0-5]|2[0-4]\d|1\d{2}|[1-9]?\d), (?:25[0-5]|2[0-4]\d|1\d{2}|[1-9]?\d)\)$/;
export function snippetSource(doc: SnippetDoc, token: string): string {
    const data = JSON.stringify({ html: doc.html, css: doc.css, js: doc.js, token }).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
    return `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${SNIPPET_CSP}"><meta name="referrer" content="no-referrer"><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0;min-height:0}html{overflow:hidden}body{display:flow-root;font:16px/1.5 system-ui,sans-serif;overflow-wrap:anywhere}*,*::before,*::after{box-sizing:border-box}img,video,svg,canvas{max-width:100%}</style></head><body><script>
(()=>{'use strict';const data=${data};
const send=parent.postMessage.bind(parent), token=data.token;
// Do not leave the channel token in a readable bootstrap script for the untrusted JS to copy.
document.currentScript?.remove();delete data.token;
// Transfer a private control port with the first ordinary look message. The public message shape,
// token, origin and source checks stay unchanged; user JS never receives this port or the token.
const channel=new MessageChannel(),control=channel.port1,tell=control.postMessage.bind(control);
let transferred=false,focusAllowed=false;
const hasFocus=Document.prototype.hasFocus.bind(document),apply=Reflect.apply,timeOrigin=performance.timeOrigin;
control.onmessage=e=>{const d=e.data;if(d?.type==='lock')focusAllowed=false;else if(d?.type==='focus'&&hasFocus())focusAllowed=true};
const gesture=e=>{if(!e.isTrusted)return;focusAllowed=true;tell({type:'gesture',at:timeOrigin+e.timeStamp})};
addEventListener('pointerdown',gesture,true);
addEventListener('keydown',e=>{if(e.key==='Tab')gesture(e)},true);
addEventListener('blur',()=>{focusAllowed=false;tell({type:'leave'})});
// Safari/WebKit constructs BroadcastChannel even in this opaque origin (Chromium refuses); it is isolated,
// but no snippet needs it, so all three platforms remove it before user JS (2026-11-02 iPhone corpus run).
try{Object.defineProperty(window,'BroadcastChannel',{value:function BroadcastChannel(){throw new DOMException('BroadcastChannel is unavailable in an opaque snippet.','SecurityError')},writable:false,configurable:false})}catch{}
// A script may move focus WITHIN the snippet the person entered, never enter it from the app.
// Capture the native methods before user JS and make the guards non-replaceable. Real pointer and
// sequential keyboard focus use the browser's default action, so inputs need no synthetic clicks.
for(const owner of [HTMLElement.prototype,SVGElement.prototype,Window.prototype,window]){
 const original=owner.focus;if(typeof original!=='function')continue;
 Object.defineProperty(owner,'focus',{value:function(...args){if(focusAllowed&&hasFocus())return apply(original,this,args)},writable:false,configurable:false});
}
// Cancel ordinary links/submissions. Sandbox independently denies forms/popups/top navigation;
// neither these DOM guards nor the meta CSP can prohibit arbitrary JS from navigating its own frame.
addEventListener('click',e=>{if(e.target instanceof Element&&e.target.closest('a,area'))e.preventDefault()},true);
addEventListener('submit',e=>e.preventDefault(),true);
// Only trusted bootstrap runs before the parent's initial iframe load. Start all user content
// (including HTML event handlers) in the next local task, without waiting for a parent handshake.
// Otherwise location.assign during startup can replace srcdoc before its first load is observed.
addEventListener('load',e=>{if(e.isTrusted&&e.target===document)setTimeout(run,0)},{once:true});
function run(){
const template=document.createElement('template');template.innerHTML=data.html;
// HTML scripts are inert: executable code belongs in the separate JS field. Disallow nested
// browsing contexts and head directives before insertion. Later meta policies cannot loosen an active CSP.
for(const el of template.content.querySelectorAll('script,meta,base,iframe,frame,frameset,object,embed,link'))el.remove();
const style=document.createElement('style');style.textContent=data.css;document.head.append(style);
// The page's own elements are the body's children, so CSS written for a whole page (a body grid with a
// navbar, sidebar and footer) lays out as it would in a browser tab (2026-10-30).
const body=document.body,html=document.documentElement;body.prepend(template.content);
// Height of the page itself, not of the frame: the root box (content-sized) and the body's overflow. A page
// sized by 100vh settles at the frame's height instead of growing it.

// behind the frame while the document loads, so a light page on a dark board never flashes the board first.
const solid=v=>/${SNIPPET_BG.source}/.test(v)?v:'';const paint=()=>solid(getComputedStyle(html).backgroundColor)||solid(getComputedStyle(body).backgroundColor);
let queued=false,last=-1,lastBg=null;const measure=()=>{queued=false;if(!body.isConnected||!html.getClientRects().length)return;const b=body.getBoundingClientRect(),under=parseFloat(getComputedStyle(body).marginBottom)||0;const h=Math.min(${SNIPPET_HEIGHT_MAX},Math.max(1,Math.ceil(Math.max(html.getBoundingClientRect().height,b.top+body.scrollHeight+under))));const bg=paint();if(h!==last||bg!==lastBg){last=h;lastBg=bg;const ports=transferred?[]:[channel.port2];transferred=true;send({type:'itsha-snippet-height',token,height:h,bg},'*',ports)}};
const schedule=()=>{if(!queued){queued=true;requestAnimationFrame(measure)}};
new ResizeObserver(schedule).observe(body);new MutationObserver(schedule).observe(body,{subtree:true,childList:true,attributes:true,characterData:true});addEventListener('load',schedule,true);document.fonts.ready.then(schedule);schedule();
// Runtime errors stay inside the opaque frame; the parent accepts height (and background) messages only.
const failure=message=>{let box=document.getElementById('itsha-snippet-error');if(!box){box=document.createElement('pre');box.id='itsha-snippet-error';box.style.cssText='white-space:pre-wrap;padding:12px;margin:0;font:13px/1.5 monospace';document.body.append(box)}box.textContent='JavaScript: '+String(message).slice(0,800);schedule()};
addEventListener('error',e=>failure(e.message));addEventListener('unhandledrejection',e=>failure(e.reason instanceof Error?e.reason.message:'Unhandled promise rejection'));
// Only a local inline script. External imports/fetch/workers are denied by CSP.
const script=document.createElement('script');script.textContent=data.js;document.body.append(script);
}
})();<\/script></body></html>`;
}
