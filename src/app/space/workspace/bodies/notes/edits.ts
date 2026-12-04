import type { NoteField } from "./field.ts";
type Fallback = (value: string) => void;
export function replace(el: NoteField, from: number, to: number, text: string, selFrom: number, selTo: number, fallback: Fallback) {
    if (el.noteComposing?.())
        return;
    if (el.replaceNoteText) {
        el.replaceNoteText(from, to, text, selFrom, selTo);
        return;
    }
    el.focus({ preventScroll: true });
    el.setSelectionRange(from, to);
    let ok = false;
    try {
        ok = document.execCommand("insertText", false, text);
    }
    catch {
        ok = false;
    }
    if (!ok) {
        const v = el.value.slice(0, from) + text + el.value.slice(to);
        fallback(v);
        requestAnimationFrame(() => el.setSelectionRange(selFrom, selTo));
        return;
    }
    el.setSelectionRange(selFrom, selTo);
}
const TASK = /^(\s*)[-*+]\s+\[[ xX]\]\s?/;
const BULLET = /^(\s*)(?:[-*+•]|\d+[.)])\s+/;
const HEAD = /^#{1,6}\s+/;
function lines(el: NoteField, fn: (ls: string[]) => string[], fallback: Fallback) {
    const v = el.value, a = el.selectionStart, b = el.selectionEnd;
    const from = v.lastIndexOf("\n", a - 1) + 1;
    let to = v.indexOf("\n", b > a && v[b - 1] === "\n" ? b - 1 : b);
    if (to < 0)
        to = v.length;
    const before = v.slice(from, to).split("\n");
    const after = fn(before).join("\n");
    const collapsed = a === b && before.length === 1;
    if (collapsed) {
        const end = from + after.length;
        replace(el, from, to, after, end, end, fallback);
    }
    else
        replace(el, from, to, after, from, from + after.length, fallback);
}
export function toggleChecklist(el: NoteField, fallback: Fallback) {
    lines(el, (ls) => {
        const filled = ls.filter((l) => l.trim());
        const all = filled.length > 0 && filled.every((l) => TASK.test(l));
        return ls.map((l) => {
            if (all)
                return l.replace(TASK, "$1");
            if (!l.trim() && ls.length > 1)
                return l;
            if (TASK.test(l))
                return l;
            const m = BULLET.exec(l);
            return m ? `${m[1]}- [ ] ${l.slice(m[0].length)}` : `- [ ] ${l.replace(HEAD, "")}`;
        });
    }, fallback);
}
export function toggleList(el: NoteField, fallback: Fallback) {
    lines(el, (ls) => {
        const filled = ls.filter((l) => l.trim());
        const all = filled.length > 0 && filled.every((l) => BULLET.test(l) && !TASK.test(l));
        return ls.map((l) => {
            if (all)
                return l.replace(BULLET, "$1");
            if (!l.trim() && ls.length > 1)
                return l;
            const t = TASK.exec(l);
            if (t)
                return `${t[1]}- ${l.slice(t[0].length)}`;
            if (BULLET.test(l))
                return l;
            return `- ${l.replace(HEAD, "")}`;
        });
    }, fallback);
}
export function toggleHeading(el: NoteField, fallback: Fallback) {
    lines(el, (ls) => {
        const filled = ls.filter((l) => l.trim());
        const all = filled.length > 0 && filled.every((l) => /^##\s+/.test(l));
        return ls.map((l) => {
            if (all)
                return l.replace(HEAD, "");
            if (!l.trim() && ls.length > 1)
                return l;
            return `## ${l.replace(HEAD, "").replace(TASK, "$1").replace(BULLET, "$1").trimStart()}`;
        });
    }, fallback);
}
export function toggleTicks(el: NoteField, fallback: Fallback) {
    lines(el, (ls) => {
        const tasks = ls.filter((l) => TASK.test(l));
        if (!tasks.length)
            return ls;
        const allDone = tasks.every((l) => /\[[xX]\]/.test(l));
        return ls.map((l) => (TASK.test(l) ? l.replace(/\[[ xX]\]/, allDone ? "[ ]" : "[x]") : l));
    }, fallback);
}
export function toggleBold(el: NoteField, fallback: Fallback) {
    const v = el.value, a = el.selectionStart, b = el.selectionEnd;
    const sel = v.slice(a, b);
    if (sel.startsWith("**") && sel.endsWith("**") && sel.length >= 4) {
        const inner = sel.slice(2, -2);
        replace(el, a, b, inner, a, a + inner.length, fallback);
        return;
    }
    if (v.slice(a - 2, a) === "**" && v.slice(b, b + 2) === "**") {
        replace(el, a - 2, b + 2, sel, a - 2, b - 2, fallback);
        return;
    }
    replace(el, a, b, `**${sel}**`, a + 2, b + 2, fallback);
}
export function toggleInline(el: NoteField, fallback: Fallback, mark: string) {
    const v = el.value, a = el.selectionStart, b = el.selectionEnd, size = mark.length;
    const selected = v.slice(a, b);
    const singleStar = mark === "*";
    if (selected.length >= size * 2 && selected.startsWith(mark) && selected.endsWith(mark)
        && (!singleStar || (!selected.startsWith("**") && !selected.endsWith("**")))) {
        const inner = selected.slice(size, -size);
        replace(el, a, b, inner, a, a + inner.length, fallback);
    }
    else if (a >= size && v.slice(a - size, a) === mark && v.slice(b, b + size) === mark
        && (!singleStar || (v[a - 2] !== "*" && v[b + 1] !== "*"))) {
        replace(el, a - size, b + size, selected, a - size, b - size, fallback);
    }
    else
        replace(el, a, b, mark + selected + mark, a + size, b + size, fallback);
}
export function toggleQuote(el: NoteField, fallback: Fallback) {
    lines(el, ls => {
        const filled = ls.filter(l => l.trim());
        const all = filled.length > 0 && filled.every(l => /^>\s?/.test(l));
        return ls.map(l => all ? l.replace(/^>\s?/, "") : `> ${l}`);
    }, fallback);
}
export function toggleNumbered(el: NoteField, fallback: Fallback) {
    lines(el, ls => {
        const filled = ls.filter(l => l.trim());
        const all = filled.length > 0 && filled.every(l => /^\s*\d+[.)]\s/.test(l));
        return ls.map((l, i) => all ? l.replace(/^\s*\d+[.)]\s+/, "") : `${i + 1}. ${l.replace(TASK, "$1").replace(BULLET, "$1").replace(HEAD, "")}`);
    }, fallback);
}
export function continueList(el: NoteField, fallback: Fallback): boolean {
    const v = el.value, a = el.selectionStart, b = el.selectionEnd;
    if (a !== b)
        return false;
    const from = v.lastIndexOf("\n", a - 1) + 1;
    const head = v.slice(from, a);
    const task = /^(\s*)([-*+])\s+\[[ xX]\]\s?/.exec(head);
    const bullet = task ? null : /^(\s*)([-*+•]|(\d+)([.)]))\s+/.exec(head);
    const m = task ?? bullet;
    if (!m)
        return false;
    let end = v.indexOf("\n", a);
    if (end < 0)
        end = v.length;
    const rest = v.slice(from + m[0].length, end);
    if (!rest.trim() && a >= from + m[0].length && !v.slice(a, end).trim()) {
        replace(el, from, end, "", from, from, fallback);
        return true;
    }
    const mark = task ? `${m[1]}${m[2]} [ ] ` : bullet![3] ? `${m[1]}${Number(bullet![3]) + 1}${bullet![4]} ` : `${m[1]}${m[2]} `;
    const ins = `\n${mark}`;
    replace(el, a, a, ins, a + ins.length, a + ins.length, fallback);
    return true;
}
