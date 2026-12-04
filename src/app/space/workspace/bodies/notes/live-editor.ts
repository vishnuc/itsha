import { Compartment, EditorState, EditorSelection, Transaction } from "@codemirror/state";
import { EditorView, keymap, placeholder } from "@codemirror/view";
import { standardKeymap, insertNewline } from "@codemirror/commands";
import { liveMarkdown, discreteEdit } from "./live-markdown.ts";
import type { LiveTextProps } from "./LiveText.tsx";
import type { NoteField } from "./field.ts";
export function mountLiveEditor(parent: HTMLElement, props: () => LiveTextProps) {
    const config = new Compartment();
    let external = false, dead = false;
    const options = () => [
        EditorState.readOnly.of(!!props().readOnly),
        EditorView.editable.of(!props().readOnly),
        EditorView.contentAttributes.of({
            class: `wn-live-input ${props().segment === undefined ? "wn-ed-body" : "wn-seg"}${props().fieldClass ? ` ${props().fieldClass}` : ""}`,
            "aria-label": props().label, "aria-readonly": String(!!props().readOnly),
            "data-view-control": "", tabindex: "0", ...(props().segment === undefined ? {} : { "data-seg": String(props().segment) }),
            spellcheck: "true", autocorrect: "on", autocapitalize: "sentences",
        }),
        placeholder(props().placeholder ?? "")
    ];
    parent.hidden = false;
    const view = new EditorView({ parent, state: EditorState.create({ doc: props().value, extensions: [
                config.of(options()), EditorView.lineWrapping, liveMarkdown,
                EditorState.transactionFilter.of(tr => {
                    if (!tr.docChanged || external)
                        return tr;
                    if (props().readOnly)
                        return [];
                    if (props().maxLength !== undefined && tr.newDoc.length > props().maxLength! && tr.newDoc.length > tr.startState.doc.length) {
                        queueMicrotask(() => {
                            if (!dead)
                                props().onLimit();
                        });
                        return [];
                    }
                    return tr;
                }),
                EditorView.domEventHandlers({
                    keydown(event) {
                        if (event.isComposing || view.compositionStarted)
                            return false;
                        props().onKeyDown({ key: event.key, metaKey: event.metaKey, ctrlKey: event.ctrlKey,
                            shiftKey: event.shiftKey, altKey: event.altKey, currentTarget: field, nativeEvent: event,
                            preventDefault: () => event.preventDefault() });
                        return event.defaultPrevented;
                    },
                    beforeinput(event) {
                        if (event.inputType === "historyUndo" || event.inputType === "historyRedo") {
                            event.preventDefault();
                            if (!props().readOnly && !view.compositionStarted)
                                props().onUndo(event.inputType === "historyRedo");
                            return true;
                        }
                        return false;
                    },
                    focus() { props().onField(field); },
                    compositionend() {
                        requestAnimationFrame(() => {
                            if (!dead && !view.compositionStarted) {
                                sync();
                                view.dispatch({});
                            }
                        });
                    },
                }),
                keymap.of([{ key: "Enter", run: insertNewline, shift: insertNewline }, ...standardKeymap.filter(binding => binding.key !== "Enter")]),
                EditorView.scrollHandler.of((editor, range, options) => {
                    const scroller = parent.closest<HTMLElement>(".wn-flow") ?? editor.scrollDOM;
                    const caret = editor.coordsAtPos(range.head);
                    if (!caret)
                        return true;
                    const frame = scroller.getBoundingClientRect(), margin = 12;
                    if (options.y === "center")
                        scroller.scrollTop += (caret.top + caret.bottom - frame.top - frame.bottom) / 2;
                    else if (caret.top < frame.top + margin)
                        scroller.scrollTop -= frame.top + margin - caret.top;
                    else if (caret.bottom > frame.bottom - margin)
                        scroller.scrollTop += caret.bottom - frame.bottom + margin;
                    if (caret.left < frame.left + margin)
                        scroller.scrollLeft -= frame.left + margin - caret.left;
                    else if (caret.right > frame.right - margin)
                        scroller.scrollLeft += caret.right - frame.right + margin;
                    return true;
                }),
                EditorView.updateListener.of(update => {
                    if (update.docChanged && !external)
                        props().onChange(update.state.doc.toString(), update.transactions.some(tr => tr.annotation(discreteEdit)));
                    if (update.selectionSet || update.focusChanged || update.docChanged) {
                        props().onField(field);
                        field.dispatchEvent(new Event("note-selection", { bubbles: true }));
                    }
                })
            ] }) });
    const field = view.contentDOM as NoteField;
    Object.defineProperties(field, {
        value: { get: () => view.state.doc.toString() },
        selectionStart: { get: () => view.state.selection.main.from, set: (start: number) => field.setSelectionRange(start, Math.max(start, view.state.selection.main.to)) },
        selectionEnd: { get: () => view.state.selection.main.to, set: (end: number) => field.setSelectionRange(view.state.selection.main.from, end) },
    });
    field.setSelectionRange = (start, end) => {
        const size = view.state.doc.length;
        view.dispatch({ selection: EditorSelection.single(Math.max(0, Math.min(size, start)), Math.max(0, Math.min(size, end))), scrollIntoView: view.hasFocus });
    };
    field.replaceNoteText = (from, to, text, start, end) => {
        if (props().readOnly || view.compositionStarted)
            return;
        view.focus();
        view.dispatch({ changes: { from, to, insert: text }, selection: EditorSelection.single(start, end),
            scrollIntoView: true, annotations: [Transaction.userEvent.of("input"), discreteEdit.of(true)] });
    };
    field.noteComposing = () => view.compositionStarted;
    field.revealNoteSelection = () => view.dispatch({ effects: EditorView.scrollIntoView(view.state.selection.main, { y: "center" }) });
    const scroll = parent.closest<HTMLElement>(".wn-flow") ?? view.scrollDOM;
    const scrollFirst = () => field.toggleAttribute("data-kb-exclusive", scroll.scrollTop > 0);
    scroll.addEventListener("scroll", scrollFirst, { passive: true });
    field.addEventListener("touchstart", scrollFirst, { passive: true });
    scrollFirst();
    let previous = props();
    const sync = () => {
        const next = props();
        if (view.compositionStarted)
            return;
        if (next.readOnly !== previous.readOnly || next.label !== previous.label || next.placeholder !== previous.placeholder) {
            view.dispatch({ effects: config.reconfigure(options()) });
        }
        const old = view.state.doc.toString(), value = next.value;
        if (old !== value) {
            let from = 0, endOld = old.length, endNew = value.length;
            while (from < endOld && from < endNew && old[from] === value[from])
                from++;
            while (endOld > from && endNew > from && old[endOld - 1] === value[endNew - 1]) {
                endOld--;
                endNew--;
            }
            external = true;
            try {
                view.dispatch({ changes: { from, to: endOld, insert: value.slice(from, endNew) } });
            }
            finally {
                external = false;
            }
        }
        previous = next;
        view.requestMeasure();
    };
    props().onField(field);
    return {
        sync,
        restore(start: number, end: number, scrollTop: number) {
            field.setSelectionRange(start, end);
            view.scrollDOM.scrollTop = scrollTop;
            scrollFirst();
        },
        destroy() { dead = true; scroll.removeEventListener("scroll", scrollFirst); field.removeEventListener("touchstart", scrollFirst); view.destroy(); },
    };
}
