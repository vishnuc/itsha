import { Annotation, type Range, type Text } from "@codemirror/state";
import { Decoration, EditorView, ViewPlugin, WidgetType, type DecorationSet, type ViewUpdate } from "@codemirror/view";
export const discreteEdit = Annotation.define<boolean>();
class ListMarker extends WidgetType {
    constructor(readonly label: string) { super(); }
    eq(other: ListMarker) { return this.label === other.label; }
    toDOM() {
        const el = document.createElement("span");
        el.className = "wn-live-marker";
        el.setAttribute("aria-hidden", "true");
        if (this.label)
            el.textContent = this.label;
        else {
            const dot = document.createElement("span");
            dot.className = "wn-live-dot";
            el.append(dot);
        }
        return el;
    }
    ignoreEvent() { return false; }
}
class TaskMarker extends WidgetType {
    constructor(readonly at: number, readonly checked: boolean, readonly disabled: boolean) { super(); }
    eq(other: TaskMarker) { return this.at === other.at && this.checked === other.checked && this.disabled === other.disabled; }
    toDOM(view: EditorView) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "wn-live-task";
        button.contentEditable = "false";
        button.setAttribute("role", "checkbox");
        button.setAttribute("aria-checked", String(this.checked));
        button.setAttribute("aria-label", this.checked ? "Mark incomplete" : "Mark complete");
        button.setAttribute("aria-disabled", String(this.disabled));
        const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        svg.setAttribute("viewBox", "0 0 24 24");
        svg.setAttribute("aria-hidden", "true");
        const box = document.createElementNS(svg.namespaceURI, "rect");
        for (const [key, value] of Object.entries({ x: "4", y: "4", width: "16", height: "16", rx: "4" }))
            box.setAttribute(key, value);
        svg.append(box);
        if (this.checked) {
            const check = document.createElementNS(svg.namespaceURI, "path");
            check.setAttribute("d", "m8 12 3 3 5-6");
            svg.append(check);
        }
        button.append(svg);
        button.addEventListener("mousedown", event => event.preventDefault());
        button.addEventListener("click", () => {
            if (this.disabled || view.state.readOnly || view.compositionStarted)
                return;
            const source = view.state.doc.sliceString(this.at - 1, this.at + 2);
            if (!/^\[[ xX]\]$/.test(source))
                return;
            view.dispatch({ changes: { from: this.at, to: this.at + 1, insert: this.checked ? " " : "x" }, annotations: discreteEdit.of(true) });
        });
        return button;
    }
    ignoreEvent() { return true; }
}
function fences(doc: Text) {
    const code = new Set<number>();
    let fence = "", number = 0;
    for (const line of doc.iterLines()) {
        number++;
        const marker = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
        if (fence) {
            code.add(number);
            if (marker && marker[1][0] === fence[0] && marker[1].length >= fence.length && !marker[2].trim())
                fence = "";
        }
        else if (marker) {
            code.add(number);
            fence = marker[1];
        }
        else if (/^(?: {4}|\t)/.test(line) && !/^\s*(?:[-*+] |\d+[.)] )/.test(line))
            code.add(number);
    }
    return code;
}
function build(view: EditorView, code: Set<number>): DecorationSet {
    const out: Range<Decoration>[] = [], visited = new Set<number>();
    const mark = (a: number, b: number, cls: string) => {
        if (b > a)
            out.push(Decoration.mark({ class: cls }).range(a, b));
    };
    const active = (a: number, b: number) => view.hasFocus && view.state.selection.ranges.some(s => s.from <= b && s.to >= a);
    const syntax = (a: number, b: number, reveal: boolean) => {
        if (reveal || view.compositionStarted)
            mark(a, b, "wn-live-syntax");
        else if (b > a)
            out.push(Decoration.replace({}).range(a, b));
    };
    const inline = (text: string, base: number, reveal: boolean, depth = 0) => {
        const stack = new Map<string, {
            at: number;
            length: number;
        }[]>();
        let budget = text.length * 4;
        for (let i = 0; i < text.length;) {
            const c = text[i];
            if (c === "\\" && /[!"#$%&'()*+,\-./:;<=>?@[\]\\^_`{|}~]/.test(text[i + 1] ?? "")) {
                syntax(base + i, base + i + 1, reveal);
                i += 2;
                continue;
            }
            if (c === "`") {
                let size = 1;
                while (text[i + size] === "`")
                    size++;
                let end = text.indexOf("`".repeat(size), i + size);
                while (end >= 0 && (text[end - 1] === "`" || text[end + size] === "`"))
                    end = text.indexOf("`".repeat(size), end + size);
                if (end >= 0) {
                    syntax(base + i, base + i + size, reveal);
                    syntax(base + end, base + end + size, reveal);
                    mark(base + i + size, base + end, "wn-live-code");
                    i = end + size;
                    continue;
                }
                i += size;
                continue;
            }
            if (c === "[" && depth < 8) {
                let end = i + 1, nesting = 1;
                for (; end < text.length; end++) {
                    if (--budget < 0)
                        return;
                    if (text[end] === "\\") {
                        end++;
                        continue;
                    }
                    if (text[end] === "[")
                        nesting++;
                    if (text[end] === "]" && --nesting === 0)
                        break;
                }
                if (end < text.length && text[end + 1] === "(") {
                    let close = end + 2, level = 1;
                    for (; close < text.length; close++) {
                        if (--budget < 0)
                            return;
                        if (text[close] === "\\") {
                            close++;
                            continue;
                        }
                        if (text[close] === "(")
                            level++;
                        else if (text[close] === ")" && --level === 0)
                            break;
                    }
                    if (close < text.length) {
                        syntax(base + i, base + i + 1, reveal);
                        syntax(base + end, base + close + 1, reveal);
                        mark(base + i + 1, base + end, "wn-live-link");
                        inline(text.slice(i + 1, end), base + i + 1, reveal, depth + 1);
                        i = close + 1;
                        continue;
                    }
                }
            }
            if (c === "*" || c === "_" || (c === "~" && text[i + 1] === "~")) {
                let length = 1;
                while (text[i + length] === c)
                    length++;
                if (length > 3 || (c === "~" && length !== 2)) {
                    i += length;
                    continue;
                }
                const key = c.repeat(length), before = text[i - 1] ?? "", after = text[i + length] ?? "";
                const word = (s: string) => /[\p{L}\p{N}]/u.test(s);
                const canOpen = !!after && !/\s/.test(after) && !(c === "_" && word(before) && word(after));
                const canClose = !!before && !/\s/.test(before) && !(c === "_" && word(before) && word(after));
                const pending = stack.get(key) ?? [];
                if (canClose && pending.length) {
                    const open = pending.pop()!;
                    syntax(base + open.at, base + open.at + open.length, reveal);
                    syntax(base + i, base + i + length, reveal);
                    mark(base + open.at + open.length, base + i, c === "~" ? "wn-live-strike" : length === 3 ? "wn-live-strong wn-live-em" : length === 2 ? "wn-live-strong" : "wn-live-em");
                }
                else if (canOpen)
                    pending.push({ at: i, length });
                stack.set(key, pending);
                i += length;
                continue;
            }
            i++;
        }
    };
    for (const visible of view.visibleRanges) {
        for (let pos = view.state.doc.lineAt(visible.from).from; pos <= visible.to;) {
            const line = view.state.doc.lineAt(pos);
            if (!visited.has(line.number)) {
                visited.add(line.number);
                const value = line.text, reveal = active(line.from, line.to);
                if (code.has(line.number)) {
                    out.push(Decoration.line({ class: "wn-live-fence" }).range(line.from));
                    if (/^ {0,3}(?:`{3,}|~{3,})/.test(value))
                        mark(line.from, line.to, "wn-live-syntax");
                }
                else {
                    let start = 0;
                    const heading = /^( {0,3})(#{1,6})[\t ]+/.exec(value);
                    const list = /^(\s*)([-*+•]|\d+[.)])([\t ]+)(?:\[([ xX])\]([\t ]+|$))?/.exec(value);
                    const quote = /^( {0,3}>[\t ]?)+/.exec(value);
                    if (heading) {
                        out.push(Decoration.line({ class: `wn-live-h${heading[2].length}`, attributes: { role: "heading", "aria-level": String(heading[2].length) } }).range(line.from));
                        syntax(line.from, line.from + heading[0].length, reveal);
                        start = heading[0].length;
                    }
                    else if (list) {
                        const from = line.from + list[1].length, to = line.from + list[0].length;
                        const editingMarker = view.hasFocus && view.state.selection.ranges.some(s => s.from <= to && s.to >= from);
                        if (!editingMarker && !view.compositionStarted) {
                            const width = list[4] !== undefined ? "29px" : /^\d/.test(list[2]) ? `max(1.4em, ${list[2].length}ch + .45em)` : "1.4em";
                            out.push(Decoration.line({ class: "wn-live-list", attributes: { style: `--wn-live-indent: ${width}` } }).range(line.from));
                        }
                        if (list[4] !== undefined) {
                            const at = from + list[2].length + list[3].length + 1;
                            const widget = new TaskMarker(at, list[4] !== " ", view.state.readOnly);
                            if (editingMarker || view.compositionStarted) {
                                syntax(from, to, true);
                                out.push(Decoration.widget({ widget, side: 1 }).range(to));
                            }
                            else
                                out.push(Decoration.replace({ widget }).range(from, to));
                            if (list[4] !== " ")
                                mark(to, line.to, "wn-live-complete");
                        }
                        else if (editingMarker || view.compositionStarted)
                            syntax(from, to, true);
                        else
                            out.push(Decoration.replace({ widget: new ListMarker(/^\d/.test(list[2]) ? list[2] : "") }).range(from, to));
                        start = list[0].length;
                    }
                    else if (quote) {
                        out.push(Decoration.line({ class: "wn-live-quote" }).range(line.from));
                        syntax(line.from, line.from + quote[0].length, reveal);
                        start = quote[0].length;
                    }
                    inline(value.slice(start), line.from + start, reveal);
                }
            }
            if (line.to === view.state.doc.length)
                break;
            pos = line.to + 1;
        }
    }
    return Decoration.set(out, true);
}
export const liveMarkdown = ViewPlugin.fromClass(class {
    code: Set<number>;
    decorations: DecorationSet;
    constructor(view: EditorView) { this.code = fences(view.state.doc); this.decorations = build(view, this.code); }
    update(update: ViewUpdate) {
        if (update.docChanged)
            this.code = fences(update.state.doc);
        if (update.view.compositionStarted) {
            this.decorations = this.decorations.map(update.changes);
            return;
        }
        if (update.docChanged || update.viewportChanged || update.selectionSet || update.focusChanged || update.transactions.length)
            this.decorations = build(update.view, this.code);
    }
}, { decorations: plugin => plugin.decorations });
