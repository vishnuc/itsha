declare module '*.module.css' {const classes:Record<string,string>;export default classes;}
declare module '*.css' {}
declare module 'sql.js/dist/sql-wasm-browser.js' {export default function init(options:object):Promise<import('../guest/sqlite').SqlJsStatic>;}
declare module 'pdfjs-dist/legacy/build/pdf.worker.mjs' {export const WorkerMessageHandler:unknown;}
declare module 'utif' {
 export type IFD={width:number;height:number;data:Uint8Array;[key:string]:unknown};
 export function decode(buffer:ArrayBuffer):IFD[];
 export function decodeImage(buffer:ArrayBuffer,ifd:IFD):void;
 export function toRGBA8(ifd:IFD):Uint8Array;
 export function encodeImage(rgba:ArrayBuffer,width:number,height:number):ArrayBuffer;
}
declare module 'gifenc' {
 export function GIFEncoder():{writeFrame(index:Uint8Array,width:number,height:number,options:object):void;finish():void;bytes():Uint8Array;};
 export function quantize(rgba:Uint8Array|Uint8ClampedArray,maxColors:number,options?:object):number[][];
 export function applyPalette(rgba:Uint8Array|Uint8ClampedArray,palette:number[][],format?:string):Uint8Array;
}

interface Window {__itshaBootReads?: {account:string;reads:Map<string,Promise<Response>>;inventory?:Promise<Response>;tools?:Promise<Response>;network:typeof fetch;replicas:Map<string,Promise<Response|null>>;shell?:string;warmSpaceId?:string;warmStartedAt?:number};}
