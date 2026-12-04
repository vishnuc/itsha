"use client";
import { useEffect, useRef, useState } from "react";
import { useWidget } from "../../widget-context.tsx";
import { usePanelCommand, describePanelFiles, settlePanelRender } from "../../../../../local/adapters/unit_5faf58fc95d2bd86.ts";
import { ScrollDropZone, Bar, useCoarse } from "../others/ui.tsx";
import { Btn, IconBtn, Notice, SK, bytes } from "../studio/Studio.tsx";
import { OutputPreview, QueueUndo, useKeptState, useQueueUndo } from "./queue-tools.tsx";
import { ConverterFile, ConverterFoot, ConverterFrame, fileStatus, outputMeta } from "./converter-frame.tsx";
import Options from "./Options.tsx";
import { ACCEPT, MAX_FILES, MAX_TOTAL_BYTES, encodableFormats, extensionOf, resizedSize, type EncodeOptions, type OutputFormat } from "./codecs.ts";
import { convertImage, download, downloadZip, inspectImage } from "./jobs.ts";
import "./image-convert.css";
import "../media-fields/media-fields.css";
type Item = {
    id: number;
    file: File;
    status: "queued" | "opening" | "ready" | "converting" | "done" | "error";
    thumbnail?: string;
    width?: number;
    height?: number;
    error?: string;
    result?: {
        blob: Blob;
        name: string;
    };
};
const DEFAULT: EncodeOptions = { format: "png", quality: 90, resize: { mode: "keep" }, background: "#ffffff", icoSizes: [16, 32, 48, 64, 128, 256], bmpDepth: 24 };
const MAX_RESULTS = 256 * 1024 * 1024;
const message = (error: unknown) => error instanceof Error ? error.message : "This image could not be processed.";
const aborted = (error: unknown) => error instanceof Error && error.name === "AbortError";
let nextId = 0;
const OPEN_CANCELED = "Opening canceled. Try again when ready.";
const reviveItems = (items: Item[]) => items.map((item): Item => item.status === "converting" ? { ...item, status: "ready" } : item.status === "opening" || item.status === "queued" ? { ...item, status: "error", error: OPEN_CANCELED } : item.error === "Opening cancelled. Try again when ready." ? { ...item, error: OPEN_CANCELED } : item);
const releaseItems = (items: Item[]) => items.forEach(item => {
    if (item.thumbnail)
        URL.revokeObjectURL(item.thumbnail);
});
export default function ImageConvertBody({ wkey }: {
    wkey: string;
}) {
    const widget = useWidget(), coarse = useCoarse(), canEdit = widget?.canEdit ?? false, keep = widget?.id ?? wkey;
    const [items, setItems] = useKeptState<Item[]>(keep, "items", [], reviveItems, releaseItems), [options, setOptions] = useKeptState<EncodeOptions>(keep, "options", DEFAULT), [keepName, setKeepName] = useKeptState(keep, "keepName", true);
    const [formats, setFormats] = useState<OutputFormat[]>([]), [error, setError] = useState(""), [notice, setNotice] = useState("");
    const [busy, setBusy] = useState<"opening" | "converting" | "zip" | null>(null), [dropping, setDropping] = useState(false);
    const picker = useRef<HTMLInputElement>(null), live = useRef<Item[]>(items), job = useRef<AbortController | null>(null), depth = useRef(0);
    const alive = useRef(true), urls = useRef(new Set<string>());
    const undo = useQueueUndo(items, setItems), [previewId, setPreviewId] = useState<number>();
    function publish(next: Item[]) {
        live.current = next;
        if (alive.current)
            setItems(next);
    }
    function patch(id: number, change: Partial<Item>) { publish(live.current.map(item => item.id === id ? { ...item, ...change } : item)); }
    useEffect(() => { live.current = items; }, [items]);
    useEffect(() => {
        if (!canEdit)
            job.current?.abort();
    }, [canEdit]);
    useEffect(() => {
        const retained = new Set([...items, ...(undo.snapshot ?? [])].flatMap(item => item.thumbnail ? [item.thumbnail] : []));
        urls.current.forEach(url => {
            if (!retained.has(url)) {
                URL.revokeObjectURL(url);
                urls.current.delete(url);
            }
        });
    }, [items, undo.snapshot]);
    useEffect(() => {
        alive.current = true;
        for (const item of live.current)
            if (item.thumbnail)
                urls.current.add(item.thumbnail);
        let current = true;
        void encodableFormats().then(native => {
            if (!current)
                return;
            setFormats([...native, "gif", "bmp", ...(native.includes("png") ? ["ico" as const] : []), "tiff"]);
            if (!native.includes("png"))
                setOptions(value => value.format === "png" ? { ...value, format: native[0] ?? "bmp" } : value);
        }).catch(() => {
            if (current)
                setError("This browser cannot create image canvases. Try an up-to-date browser.");
        });
        return () => {
            current = false;
            alive.current = false;
            job.current?.abort();
            const shown = new Set(live.current.flatMap(item => item.thumbnail ? [item.thumbnail] : []));
            urls.current.forEach(url => {
                if (!shown.has(url))
                    URL.revokeObjectURL(url);
            });
            urls.current.clear();
        };
    }, []);
    function begin(kind: NonNullable<typeof busy>) {
        if (job.current || !canEdit)
            return null;
        const controller = new AbortController();
        job.current = controller;
        setBusy(kind);
        setError("");
        setNotice("");
        return controller;
    }
    function finish(controller: AbortController) {
        if (job.current === controller) {
            job.current = null;
            if (alive.current)
                setBusy(null);
        }
    }
    function cancel() { job.current?.abort(); }
    function changeOptions(next: EncodeOptions, names = keepName) {
        if (job.current || !canEdit)
            return;
        undo.forget();
        setPreviewId(undefined);
        setOptions(next);
        setKeepName(names);
        setNotice("");
        publish(live.current.map(item => ({ ...item, result: undefined, status: item.width ? "ready" : item.status, error: item.width ? undefined : item.error })));
    }
    async function intake(files: File[]) {
        if (!files.length)
            return;
        const controller = begin("opening");
        if (!controller)
            return;
        undo.forget();
        try {
            if (live.current.length + files.length > MAX_FILES)
                throw new Error("Choose up to 20 images per batch. Remove some files first.");
            if ([...live.current.map(item => item.file), ...files].reduce((sum, file) => sum + file.size, 0) > MAX_TOTAL_BYTES)
                throw new Error("Keep the batch under 120 MB. Each image can be up to 60 MB.");
            const added: Item[] = files.map(file => ({ id: ++nextId, file, status: "queued" }));
            publish([...live.current, ...added]);
            for (const item of added) {
                if (controller.signal.aborted)
                    break;
                patch(item.id, { status: "opening" });
                try {
                    const info = await inspectImage(item.file, controller.signal);
                    if (controller.signal.aborted || !alive.current)
                        break;
                    const url = URL.createObjectURL(info.thumbnail);
                    urls.current.add(url);
                    patch(item.id, { status: "ready", thumbnail: url, width: info.width, height: info.height });
                }
                catch (e) {
                    if (aborted(e))
                        break;
                    patch(item.id, { status: "error", error: message(e) });
                }
            }
        }
        catch (e) {
            if (alive.current)
                setError(message(e));
        }
        finally {
            if (controller.signal.aborted) {
                publish(live.current.map(item => item.status === "opening" || item.status === "queued" ? { ...item, status: "error", error: OPEN_CANCELED } : item));
                if (alive.current)
                    setNotice("Opening canceled.");
            }
            finish(controller);
        }
    }
    function remove(id: number) {
        if (job.current || !canEdit)
            return;
        undo.remove(item => item.id !== id);
        setNotice("");
    }
    async function retryOpening(item: Item) {
        const controller = begin("opening");
        if (!controller)
            return;
        undo.forget();
        patch(item.id, { status: "opening", error: undefined });
        try {
            const info = await inspectImage(item.file, controller.signal);
            if (controller.signal.aborted || !alive.current)
                return;
            const url = URL.createObjectURL(info.thumbnail);
            urls.current.add(url);
            patch(item.id, { status: "ready", thumbnail: url, width: info.width, height: info.height });
        }
        catch (e) {
            if (alive.current)
                patch(item.id, { status: "error", error: aborted(e) ? OPEN_CANCELED : message(e) });
        }
        finally {
            if (controller.signal.aborted && alive.current)
                patch(item.id, { status: "error", error: OPEN_CANCELED });
            finish(controller);
        }
    }
    function clear() {
        if (job.current || !canEdit)
            return;
        undo.clear();
        setError("");
        setNotice("");
    }
    async function convert(firstOnly = false) {
        const controller = begin("converting");
        if (!controller)
            return;
        undo.forget();
        try {
            if (options.format === "ico" && !options.icoSizes.length)
                throw new Error("Choose at least one icon size.");
            const candidates = live.current.filter(item => item.width && !item.result), pending = firstOnly ? candidates.slice(0, 1) : candidates;
            if (!pending.length)
                throw new Error("Add an image this browser can open.");
            if (options.format !== "ico")
                for (const item of pending)
                    resizedSize(item.width!, item.height!, options.resize);
            const used = new Set(live.current.flatMap(item => item.result ? [item.result.name.toLowerCase()] : []));
            let total = live.current.reduce((sum, item) => sum + (item.result?.blob.size ?? 0), 0), count = 0;
            for (const item of pending) {
                if (controller.signal.aborted)
                    break;
                patch(item.id, { status: "converting", error: undefined });
                try {
                    const blob = await convertImage(item.file, options, controller.signal);
                    if (controller.signal.aborted || !alive.current)
                        break;
                    if (total + blob.size > MAX_RESULTS)
                        throw new Error("Results exceed 256 MB. Remove files or choose a smaller output size.");
                    total += blob.size;
                    const original = item.file.name.replace(/\.[^.]+$/, "").replace(/[\\/\u0000-\u001f:*?"<>|]/g, "").trim().replace(/^\.+/, "").slice(0, 160) || "image";
                    const base = keepName ? original : "converted-image", ext = extensionOf(options.format);
                    let name = `${base}.${ext}`, suffix = 2;
                    while (used.has(name.toLowerCase()))
                        name = `${base}-${suffix++}.${ext}`;
                    used.add(name.toLowerCase());
                    patch(item.id, { status: "done", result: { blob, name } });
                    count++;
                    if (firstOnly)
                        setPreviewId(item.id);
                }
                catch (e) {
                    if (aborted(e))
                        break;
                    patch(item.id, { status: "error", error: message(e) });
                }
            }
            if (alive.current)
                setNotice(controller.signal.aborted ? "Conversion canceled. Finished files are ready to download." : `${count} ${count === 1 ? "image converted" : "images converted"}.`);
        }
        catch (e) {
            if (alive.current)
                setError(message(e));
        }
        finally {
            publish(live.current.map(item => item.status === "converting" ? { ...item, status: "ready" } : item));
            finish(controller);
        }
    }
    const results = items.flatMap(item => item.result ? [item.result] : []), pendingCount = items.filter(item => item.width && !item.result).length;
    const preview = items.find(item => item.id === previewId && item.result);
    const first = items.find(item => item.width && !item.result);
    function targetSize(item: Item) {
        try {
            const size = resizedSize(item.width!, item.height!, options.resize);
            return `${size.width.toLocaleString()} × ${size.height.toLocaleString()}`;
        }
        catch {
            return "Check resize settings";
        }
    }
    async function zip() {
        const controller = begin("zip");
        if (!controller)
            return;
        try {
            await downloadZip(results, controller.signal);
            if (alive.current)
                setNotice("ZIP ready to download.");
        }
        catch (e) {
            if (!aborted(e) && alive.current)
                setError(message(e));
        }
        finally {
            finish(controller);
        }
    }
    const local_c08c6acfff81 = useRef({ items, options, keepName, formats, intake, convert });
    local_c08c6acfff81.current = { items, options, keepName, formats, intake, convert };
    usePanelCommand("imageconvert", {
        describe: () => describePanelFiles(live.current.map(item => item.file), { options, keepName }),
        preflight: (command, incoming) => job.current ? "Finish the current image operation first." : command.arguments.format && !local_c08c6acfff81.current.formats.includes(command.arguments.format) ? "This browser cannot export that image format." : command.arguments.action === "export" && !live.current.length && !incoming.length ? "Add images to this exact converter first." : undefined,
        execute: async (command, ctx) => {
            const args = command.arguments, before = live.current.length;
            if (ctx.files.length) {
                await local_c08c6acfff81.current.intake(ctx.files);
                await settlePanelRender(ctx.signal);
                if (live.current.length !== before + ctx.files.length || live.current.some(item => !item.width))
                    throw Error("Some approved images could not be opened. Check this converter before preparing another request.");
            }
            if (!ctx.current())
                throw Error("The active account, Space or converter changed.");
            const previous = local_c08c6acfff81.current.options;
            const next: EncodeOptions = { ...previous, ...(args.format ? { format: args.format } : {}), ...(args.quality !== undefined ? { quality: args.quality } : {}), ...(args.resize ? { resize: args.resize } : {}), ...(args.background ? { background: args.background } : {}) };
            changeOptions(next, args.keep_name ?? local_c08c6acfff81.current.keepName);
            await settlePanelRender(ctx.signal);
            if (!ctx.current())
                throw Error("The selected converter changed.");
            if (args.action === "configure")
                return { applied: true, text: "Image converter settings updated in this app." };
            const abort = () => job.current?.abort();
            ctx.signal.addEventListener("abort", abort, { once: true });
            try {
                await local_c08c6acfff81.current.convert();
            }
            finally {
                ctx.signal.removeEventListener("abort", abort);
            }
            await settlePanelRender(ctx.signal);
            const results = live.current.flatMap(item => item.result ? [item.result] : []);
            if (!results.length || live.current.some(item => !item.result))
                throw Error("Some images could not be converted. Completed files remain in the converter; check it before preparing another request.");
            return { applied: true, text: `${results.length} converted image${results.length === 1 ? "" : "s"} ready to download.`, artifacts: results.map(result => ctx.artifact(result.blob, result.name)) };
        },
    });
    return <div className="tf ot stu ic" data-wkey={wkey} data-coarse={coarse || undefined} data-drop={dropping || undefined} onDragEnter={event => {
            if (!event.dataTransfer.types.includes("Files") || !canEdit)
                return;
            event.preventDefault();
            event.stopPropagation();
            depth.current++;
            setDropping(true);
        }} onDragOver={event => {
            if (!event.dataTransfer.types.includes("Files"))
                return;
            event.preventDefault();
            event.stopPropagation();
            event.dataTransfer.dropEffect = busy || !canEdit ? "none" : "copy";
        }} onDragLeave={event => {
            event.stopPropagation();
            depth.current = Math.max(0, depth.current - 1);
            if (!depth.current)
                setDropping(false);
        }} onDrop={event => {
            if (!event.dataTransfer.types.includes("Files"))
                return;
            event.preventDefault();
            event.stopPropagation();
            depth.current = 0;
            setDropping(false);
            if (!busy && canEdit)
                void intake([...event.dataTransfer.files]);
        }}>
    <Bar name="Image converter" mobilePrimary={<IconBtn icon={SK.plus} label="Add images" disabled={!!busy || !canEdit} onClick={() => picker.current?.click()}/>} mobileItems={[{ label: "Remove all images", icon: SK.trash, disabled: !!busy || !canEdit || !items.length, onSelect: clear }]}><IconBtn icon={SK.plus} label="Add images" disabled={!!busy || !canEdit} onClick={() => picker.current?.click()}/><IconBtn icon={SK.trash} label="Remove all images" disabled={!!busy || !canEdit || !items.length} onClick={clear}/></Bar>
    <input ref={picker} className="ic-file" type="file" multiple accept={ACCEPT} aria-label="Choose images" disabled={!!busy || !canEdit} onChange={event => { const files = [...event.target.files ?? []]; event.target.value = ""; void intake(files); }}/>
    {error && <Notice tone="error" onDismiss={() => setError("")}>{error}</Notice>}
    {undo.snapshot && <QueueUndo disabled={!!busy || !canEdit} onUndo={undo.restore} onDismiss={undo.forget}/>}
    {!canEdit && <Notice>This app is read-only.</Notice>}
    {!items.length ? <ScrollDropZone icon={SK.image} title="Convert images" line="Change formats, resize and download a fresh copy." action={{ label: "Choose files", disabled: !!busy || !canEdit, onClick: () => picker.current?.click() }} formats={["JPG", "PNG", "WebP", "GIF", "BMP", "ICO", "AVIF", "SVG", "TIFF", "HEIC"]}/>
            : <ConverterFrame label="Images" inspector={<><Options options={options} onChange={changeOptions} formats={formats} keepName={keepName} onKeepName={keep => changeOptions(options, keep)} disabled={!!busy || !canEdit}/>
        {first && <div className="cq-preflight"><p>{options.format === "ico" ? `${options.icoSizes.length} icon sizes` : targetSize(first)} · output for {first.file.name}</p><Btn icon={SK.compare} disabled={!!busy || !canEdit || !formats.length} onClick={() => void convert(true)}>Preview first image</Btn><p>Encode one file to check size and quality.</p></div>}</>} note="First frame or page only; AVIF and HEIC reading depends on this browser." foot={<ConverterFoot summary={busy ? undefined : notice || `${items.length} ${items.length === 1 ? "image" : "images"}`} busy={busy ? { label: busy === "opening" ? "Opening images…" : busy === "zip" ? "Preparing ZIP…" : "Converting images…", onCancel: cancel } : undefined} primary={pendingCount ? { label: `Convert ${pendingCount} ${pendingCount === 1 ? "file" : "files"}`, disabled: !canEdit || !formats.length, onClick: () => void convert() }
                        : results.length ? { label: "Download all", disabled: !canEdit, onClick: () => results.length === 1 ? download(results[0].blob, results[0].name) : void zip() } : undefined} secondary={pendingCount && results.length ? { label: "Download all", disabled: !canEdit, onClick: () => results.length === 1 ? download(results[0].blob, results[0].name) : void zip() } : undefined}/>}>
        {preview?.result && <OutputPreview key={preview.id} source={preview.file} result={preview.result.blob} name={preview.result.name} kind="image" detail={options.format === "ico" ? "Multiple icon sizes" : `${targetSize(preview)} pixels`}/>}
        {items.map(item => <ConverterFile key={item.id} name={item.file.name} kind="image" ext={item.file.name.split(".").pop()} error={item.error} thumb={item.thumbnail ? <img src={item.thumbnail} alt="" width={52} height={52}/> : undefined} meta={<>{item.width ? `${item.width.toLocaleString()} × ${item.height?.toLocaleString()} · ` : ""}{item.result ? outputMeta(item.file.size, item.result.blob.size) : bytes(item.file.size)}</>} status={item.error ? fileStatus("error", "Failed") : item.result ? fileStatus("done", "Done") : item.status === "converting" ? fileStatus("busy", "Converting") : item.status === "opening" ? fileStatus("busy", "Opening") : fileStatus("idle", item.status === "queued" ? "Waiting" : "Ready")} progress={item.status === "opening" || item.status === "converting" ? -1 : undefined} actions={<>{!item.width && item.status === "error" && <IconBtn icon={SK.reset} label={`Retry opening ${item.file.name}`} disabled={!!busy || !canEdit} onClick={() => void retryOpening(item)}/>}{item.result && <><IconBtn icon={SK.compare} disabled={!!busy} label={`Preview ${item.result.name}`} pressed={previewId === item.id} onClick={() => setPreviewId(previewId === item.id ? undefined : item.id)}/><IconBtn icon={SK.download} label={`Download ${item.result.name}`} disabled={!!busy || !canEdit} onClick={() => download(item.result!.blob, item.result!.name)}/></>}
            <IconBtn icon={SK.close} label={`Remove ${item.file.name}`} disabled={!!busy || !canEdit} onClick={() => remove(item.id)}/></>}/>)}
      </ConverterFrame>}
    {dropping && <div className="cf-drop">Drop images to add them</div>}
  </div>;
}
