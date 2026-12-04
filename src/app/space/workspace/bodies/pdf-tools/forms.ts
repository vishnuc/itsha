import type { PDFDocument } from "pdf-lib";
type Lib = typeof import("pdf-lib");
export type FormField = {
    name: string;
    kind: "text" | "check" | "choice" | "multi";
    value: string | boolean | string[];
    options?: string[];
    maxLength?: number;
    multiline?: boolean;
    required: boolean;
    readOnly: boolean;
};
export function readFields(lib: Lib, doc: PDFDocument): {
    fields: FormField[];
    warning: string;
} {
    const form = doc.getForm(), fields: FormField[] = [];
    if (form.hasXFA())
        return { fields, warning: "XFA forms cannot be filled here. Export a standard PDF form from its original app." };
    let unsupported = false;
    for (const f of form.getFields()) {
        const base = { name: f.getName(), required: f.isRequired(), readOnly: f.isReadOnly() };
        if (f instanceof lib.PDFTextField) {
            try {
                fields.push({ ...base, kind: "text", value: f.getText() ?? "", maxLength: f.getMaxLength(), multiline: f.isMultiline() });
            }
            catch {
                unsupported = true;
            }
        }
        else if (f instanceof lib.PDFCheckBox)
            fields.push({ ...base, kind: "check", value: f.isChecked() });
        else if (f instanceof lib.PDFDropdown || f instanceof lib.PDFOptionList)
            fields.push({ ...base, kind: f.isMultiselect() ? "multi" : "choice", options: f.getOptions(), value: f.isMultiselect() ? f.getSelected() : f.getSelected()[0] ?? "" });
        else if (f instanceof lib.PDFRadioGroup)
            fields.push({ ...base, kind: "choice", options: f.getOptions(), value: f.getSelected() ?? "" });
        else
            unsupported = true;
    }
    return { fields, warning: unsupported ? "Some rich text, button or certificate fields cannot be edited here. Exports do not retain certificate signatures." : "" };
}
export function flattenFields(lib: Lib, doc: PDFDocument, fields: FormField[]) {
    const form = doc.getForm();
    if (form.hasXFA())
        throw new Error("XFA form export is unsupported");
    for (const spec of fields) {
        const f = form.getField(spec.name);
        if (f.isReadOnly())
            continue;
        if (f instanceof lib.PDFTextField) {
            if (f.getText() !== spec.value)
                f.setText(String(spec.value));
        }
        else if (f instanceof lib.PDFCheckBox) {
            if (spec.value)
                f.check();
            else
                f.uncheck();
        }
        else if (f instanceof lib.PDFDropdown || f instanceof lib.PDFOptionList) {
            if (spec.value === "" || Array.isArray(spec.value) && !spec.value.length)
                f.clear();
            else
                f.select(spec.value as string | string[]);
        }
        else if (f instanceof lib.PDFRadioGroup) {
            if (spec.value)
                f.select(String(spec.value));
            else
                f.clear();
        }
    }
    if (form.getFields().length)
        form.flatten();
}
