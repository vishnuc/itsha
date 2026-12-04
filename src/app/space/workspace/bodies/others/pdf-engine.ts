type Lib = typeof import("pdfjs-dist/legacy/build/pdf.mjs");
type ViewerLib = typeof import("pdfjs-dist/legacy/web/pdf_viewer.mjs");
type Doc = import("pdfjs-dist").PDFDocumentProxy;
type LoadingTask = import("pdfjs-dist").PDFDocumentLoadingTask;
type View = InstanceType<ViewerLib["PDFViewer"]>;
type Bus = InstanceType<ViewerLib["EventBus"]>;
type Links = InstanceType<ViewerLib["PDFLinkService"]>;
let libs: Promise<{
    lib: Lib;
    v: ViewerLib;
}> | null = null;
export function loadPdfJs() {
    libs ??= (async () => {
        const lib = await import("pdfjs-dist/legacy/build/pdf.mjs");
        (globalThis as {
            pdfjsLib?: Lib;
        }).pdfjsLib = lib;
        const v = await import("pdfjs-dist/legacy/web/pdf_viewer.mjs");
        lib.GlobalWorkerOptions.workerSrc = `/pdfjs/${lib.version}/pdf.worker.min.mjs`;
        return { lib, v };
    })().catch(e => { libs = null; throw e; });
    return libs;
}
export type Outline = {
    title: string;
    dest: unknown;
    url: string | null;
    items: Outline[];
};
export type Failure = {
    kind: "cors" | "notpdf" | "missing" | "denied" | "server" | "password" | "wrongpassword" | "offline" | "other";
    reason: string;
};
export type FindResult = {
    current: number;
    total: number;
    pending: boolean;
    notFound: boolean;
};
export type Events = {
    progress: (fraction: number | null) => void;
    ready: (info: {
        pages: number;
        title: string | null;
        outline: Outline[] | null;
    }) => void;
    failed: (f: Failure) => void;
    page: (n: number) => void;
    scale: (scale: number, preset: string) => void;
    painted: () => void;
    find: (r: FindResult) => void;
    scrolled: () => void;
};
export const PRESETS = ["auto", "page-width", "page-fit"] as const;
const isPreset = (v: string) => (PRESETS as readonly string[]).includes(v);
export function classify(e: unknown): Failure {
    const o = (e && typeof e === "object" ? e : {}) as {
        name?: string;
        status?: number;
        code?: number;
        missing?: boolean;
        message?: string;
    };
    if (typeof navigator !== "undefined" && navigator.onLine === false)
        return { kind: "offline", reason: "Offline. This ebook will open when you're back online." };
    if (o.name === "PasswordException")
        return o.code === 2 ? { kind: "wrongpassword", reason: "That password isn't right." } : { kind: "password", reason: "It's protected with a password." };
    if (o.name === "InvalidPDFException" || o.name === "FormatError")
        return { kind: "notpdf", reason: "That link doesn't lead to a PDF file." };
    if (o.name === "ResponseException") {
        if (o.status === 404 || o.missing)
            return { kind: "missing", reason: "The file isn't at that link any more (404)." };
        if (o.status === 401 || o.status === 403)
            return { kind: "denied", reason: `The site only shares it with people signed in there (${o.status}).` };
        if (o.status && o.status >= 500)
            return { kind: "server", reason: `The site that hosts it had a problem (${o.status}). Try again later.` };
        if (o.status && o.status !== 0)
            return { kind: "other", reason: `The site answered with an error (${o.status}).` };
    }
    if (o.name === "ResponseException" || o.name === "UnknownErrorException" || e instanceof TypeError || /fetch|network|cors/i.test(o.message ?? ""))
        return { kind: "cors", reason: "The site that hosts it doesn't let other sites open its files. Open the original instead." };
    return { kind: "other", reason: "Something went wrong while reading it." };
}
export function pdfTitle(url: string, meta?: string | null): string {
    const own = (meta ?? "").replace(/^Microsoft (Word|PowerPoint) - /i, "").replace(/\.(docx?|pptx?|pdf)$/i, "").trim();
    if (own.length >= 3 && own.length <= 160 && !/^(untitled|document|title|pdf|microsoft word)/i.test(own))
        return own;
    try {
        const last = decodeURIComponent(new URL(url).pathname.split("/").filter(Boolean).pop() ?? "");
        const name = last.replace(/\.pdf$/i, "").replace(/[_]+/g, " ").trim();
        if (name)
            return name.slice(0, 120);
    }
    catch { }
    return "Ebook";
}
export class PdfEngine {
    private view: View | null = null;
    private bus: Bus | null = null;
    private links: Links | null = null;
    private task: LoadingTask | null = null;
    private doc: Doc | null = null;
    private abort = new AbortController();
    private dead = false;
    private painted = false;
    private preset = "auto";
    private width = 0;
    private refitTimer: ReturnType<typeof setTimeout> | null = null;
    private ro: ResizeObserver | null = null;
    private zoomWant: {
        scale: number;
        x: number;
        y: number;
    } | null = null;
    private zoomRaf = 0;
    constructor(private container: HTMLDivElement, private viewerEl: HTMLDivElement, private on: Events) { }
    async open(url: string, at: {
        page: number;
        offset: number;
    }, zoom: string, password?: string) {
        try {
            await this.openDocument(url, at, zoom, password);
        }
        catch (error) {
            if (!this.dead)
                this.on.failed(classify(error));
        }
    }
    private async openDocument(url: string, at: {
        page: number;
        offset: number;
    }, zoom: string, password?: string) {
        let parts: {
            lib: Lib;
            v: ViewerLib;
        };
        try {
            parts = await loadPdfJs();
        }
        catch {
            if (!this.dead)
                this.on.failed({ kind: "other", reason: "The reader couldn't load. Check your connection and try again." });
            return;
        }
        if (this.dead)
            return;
        const { lib, v } = parts, signal = this.abort.signal;
        const bus = this.bus = new v.EventBus();
        const links = this.links = new v.PDFLinkService({ eventBus: bus, externalLinkTarget: v.LinkTarget.BLANK, externalLinkRel: "noopener noreferrer nofollow", ignoreDestinationZoom: true });
        const find = new v.PDFFindController({ eventBus: bus, linkService: links, updateMatchesCountOnProgress: true });
        const options: ConstructorParameters<ViewerLib["PDFViewer"]>[0] & {
            abortSignal: AbortSignal;
        } = {
            container: this.container, viewer: this.viewerEl, eventBus: bus, linkService: links, findController: find,
            textLayerMode: 1, annotationMode: lib.AnnotationMode.ENABLE, annotationEditorMode: lib.AnnotationEditorType.DISABLE,
            maxCanvasPixels: 16777216, enableSelectionRendering: false, abortSignal: signal,
        };
        const view = this.view = new v.PDFViewer(options);
        links.setViewer(view);
        this.preset = zoom;
        bus.on("pagesinit", () => {
            if (this.dead)
                return;
            this.applyScale(zoom);
            this.goTo(at.page, at.offset);
        });
        bus.on("pagechanging", (e: {
            pageNumber: number;
        }) => this.on.page(e.pageNumber));
        bus.on("scalechanging", (e: {
            scale: number;
            presetValue?: string;
        }) => this.on.scale(e.scale, e.presetValue ?? String(e.scale)));
        bus.on("pagerendered", (e: {
            cssTransform?: boolean;
        }) => {
            if (!this.painted && !e.cssTransform) {
                this.painted = true;
                this.on.painted();
            }
        });
        const found = (m: {
            current: number;
            total: number;
        } | undefined, state?: number) => this.on.find({ current: m?.current ?? 0, total: m?.total ?? 0, pending: state === 3, notFound: state === 1 });
        bus.on("updatefindmatchescount", (e: {
            matchesCount: {
                current: number;
                total: number;
            };
        }) => found(e.matchesCount));
        bus.on("updatefindcontrolstate", (e: {
            state: number;
            matchesCount: {
                current: number;
                total: number;
            };
        }) => found(e.matchesCount, e.state));
        this.container.addEventListener("scroll", () => this.on.scrolled(), { passive: true, signal });
        this.width = this.container.clientWidth;
        this.ro = new ResizeObserver(() => this.onResize());
        this.ro.observe(this.container);
        const assets = `/pdfjs/${lib.version}/`;
        const task = this.task = lib.getDocument({
            url, withCredentials: false, disableStream: true, disableAutoFetch: true, enableXfa: false,
            cMapUrl: `${assets}cmaps/`, cMapPacked: true, standardFontDataUrl: `${assets}standard_fonts/`, wasmUrl: `${assets}wasm/`, iccUrl: `${assets}iccs/`,
            useWasm: false,
            ...(password ? { password } : {}),
        });
        task.onProgress = ({ loaded, total }: {
            loaded: number;
            total: number;
        }) => {
            if (!this.dead)
                this.on.progress(total > 0 ? Math.min(1, loaded / total) : null);
        };
        let doc: Doc;
        try {
            doc = await task.promise;
        }
        catch (e) {
            if (!this.dead)
                this.on.failed(classify(e));
            return;
        }
        if (this.dead) {
            void task.destroy().catch(() => { });
            return;
        }
        this.doc = doc;
        view.setDocument(doc);
        links.setDocument(doc, null);
        this.on.ready({ pages: doc.numPages, title: null, outline: null });
        const [meta, outline] = await Promise.all([doc.getMetadata().catch(() => null), doc.getOutline().catch(() => null)]);
        if (this.dead)
            return;
        const info = meta?.info as {
            Title?: unknown;
        } | undefined;
        this.on.ready({ pages: doc.numPages, title: typeof info?.Title === "string" ? info.Title : null, outline: outline?.length ? (outline as unknown as Outline[]) : null });
    }
    destroy() {
        this.dead = true;
        if (this.refitTimer)
            clearTimeout(this.refitTimer);
        if (this.zoomRaf)
            cancelAnimationFrame(this.zoomRaf);
        this.ro?.disconnect();
        this.abort.abort();
        try {
            this.view?.setDocument(null as unknown as Doc);
        }
        catch { }
        void this.task?.destroy().catch(() => { });
        this.view = null;
        this.doc = null;
        this.task = null;
    }
    get ready() { return !!this.view && !!this.doc; }
    get pages() { return this.doc?.numPages ?? 0; }
    get scale() { return this.view?.currentScale ?? 1; }
    get scaleValue() { return this.view?.currentScaleValue ?? this.preset; }
    private safeStart() {
        return parseFloat(this.container.style.getPropertyValue("--tw-over-bar")) || 0;
    }
    position(): {
        page: number;
        offset: number;
    } {
        const view = this.view;
        if (!view || !this.doc)
            return { page: 1, offset: 0 };
        const n = view.currentPageNumber, div = view.getPageView(n - 1)?.div as HTMLElement | undefined;
        if (!div || !div.clientHeight)
            return { page: n, offset: 0 };
        const off = (this.container.scrollTop + this.safeStart() - div.offsetTop) / div.clientHeight;
        return { page: n, offset: Math.max(0, Math.min(.999, Math.round(off * 1000) / 1000)) };
    }
    goTo(page: number, offset = 0) {
        const view = this.view;
        if (!view || !this.doc)
            return;
        const n = Math.max(1, Math.min(this.doc.numPages, Math.floor(page) || 1));
        const div = view.getPageView(n - 1)?.div as HTMLElement | undefined;
        if (!div) {
            view.currentPageNumber = n;
            return;
        }
        const safeStart = this.safeStart();
        const top = div.offsetTop + Math.max(0, Math.min(1, offset)) * div.clientHeight - (offset ? 0 : 8);
        if (safeStart) {
            view.currentPageNumber = n;
            this.container.scrollTop = Math.max(0, top - safeStart);
        }
        else {
            this.container.scrollTop = top;
            view.currentPageNumber = n;
        }
    }
    nextPage(dir: 1 | -1) {
        if (!this.view)
            return;
        if (this.safeStart()) {
            this.goTo(this.view.currentPageNumber + dir);
            return;
        }
        if (dir > 0)
            this.view.nextPage();
        else
            this.view.previousPage();
    }
    setZoom(value: string) { this.preset = value; this.applyScale(value); }
    private applyScale(value: string) {
        const view = this.view;
        if (!view || !this.container.clientWidth)
            return;
        view.currentScaleValue = isPreset(value) ? value : String(Math.min(3, Math.max(.5, Number(value) || 1)));
    }
    step(dir: 1 | -1) {
        const s = this.scale, next = dir > 0 ? Math.floor(s * 10 + 1.0001) / 10 : Math.ceil(s * 10 - 1.0001) / 10;
        this.setZoom(String(Math.min(3, Math.max(.5, next))));
    }
    zoomBy(factor: number, clientX: number, clientY: number) {
        if (!this.view || !Number.isFinite(factor) || factor <= 0)
            return;
        this.zoomTo((this.zoomWant?.scale ?? this.view.currentScale) * factor, clientX, clientY);
    }
    zoomTo(scale: number, clientX: number, clientY: number) {
        if (!this.view || !Number.isFinite(scale))
            return;
        this.zoomWant = { scale: Math.min(3, Math.max(.5, scale)), x: clientX, y: clientY };
        if (this.zoomRaf)
            return;
        this.zoomRaf = requestAnimationFrame(() => {
            this.zoomRaf = 0;
            const want = this.zoomWant, view = this.view;
            this.zoomWant = null;
            if (!want || !view || this.dead || Math.abs(want.scale - view.currentScale) < .005)
                return;
            const parent = (this.container.offsetParent as HTMLElement | null)?.getBoundingClientRect() ?? { left: 0, top: 0 };
            this.preset = "custom";
            view.updateScale({ scaleFactor: want.scale / view.currentScale, origin: [want.x - parent.left, want.y - parent.top], drawingDelay: 250 });
        });
    }
    private onResize() {
        const w = this.container.clientWidth;
        if (!w || Math.abs(w - this.width) < 2)
            return;
        this.width = w;
        if (!isPreset(this.preset))
            return;
        if (this.refitTimer)
            clearTimeout(this.refitTimer);
        this.refitTimer = setTimeout(() => {
            this.refitTimer = null;
            if (!this.dead)
                this.applyScale(this.preset);
        }, 120);
    }
    rotate() {
        if (this.view) {
            this.view.pagesRotation = (this.view.pagesRotation + 90) % 360;
            if (isPreset(this.preset))
                this.applyScale(this.preset);
        }
    }
    outlineGo(item: Outline) {
        if (item.url) {
            try {
                const url = new URL(item.url);
                if (url.protocol === "https:" || url.protocol === "http:")
                    window.open(url.href, "_blank", "noopener,noreferrer");
            }
            catch { }
            return;
        }
        if (item.dest)
            void this.links?.goToDestination(item.dest as string);
    }
    find(query: string, again?: "next" | "prev") {
        this.bus?.dispatch("find", { source: this, type: again ? "again" : "", query, caseSensitive: false, entireWord: false, highlightAll: true, findPrevious: again === "prev", matchDiacritics: false });
    }
    closeFind() { this.bus?.dispatch("findbarclose", { source: this }); }
    progress() { const c = this.container, max = c.scrollHeight - c.clientHeight; return max > 0 ? Math.min(1, Math.max(0, c.scrollTop / max)) : 0; }
}
