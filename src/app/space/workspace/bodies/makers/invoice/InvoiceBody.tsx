"use client";
import { useEffect, useMemo, useState } from "react";
import { DateField, MakerChoice, MakerField, MakerFrame, MakerGroup, NumberField, PaperPreview, RepeatRows, currencyDigits, formatMoney, useMakerDoc, type MakerAction, type MakerOption } from "../kit.tsx";
import { useToast } from "../../others/ui.tsx";
import { ACCENTS, CURRENCIES, dueFor, httpsLogo, invoiceTotals, nextInvoice, nextInvoiceNumber, readInvoice, today, type InvoiceDoc, type InvoiceItem, type InvoiceTax, type InvoiceTerm } from "./model.ts";
import { BusinessReview, useBusinessPreview, printBusinessDocument } from "../business-ui.tsx";
import "./invoice.css";
import { invoiceDocument } from "./document.ts";
const TERMS: MakerOption<InvoiceTerm>[] = [{ value: "receipt", label: "Due on receipt" }, ...(["7", "15", "30", "60"] as const).map(value => ({ value, label: `Net ${value}` })), { value: "custom", label: "Choose due date" }];
const STATUS: MakerOption<InvoiceDoc["status"]>[] = [{ value: "draft", label: "Draft" }, { value: "sent", label: "Sent" }, { value: "paid", label: "Paid" }];
const TEMPLATES: MakerOption<InvoiceDoc["template"]>[] = [{ value: "classic", label: "Classic" }, { value: "modern", label: "Modern" }, { value: "minimal", label: "Minimal" }];
function LogoField({ value, onChange }: {
    value: string;
    onChange: (value: string) => void;
}) {
    const [draft, setDraft] = useState(value), [error, setError] = useState(false);
    useEffect(() => { setDraft(value); }, [value]);
    return <MakerField label="Logo link" type="url" value={draft} maxLength={700} placeholder="https://" hint={error ? "Use a complete HTTPS image link." : "Optional business logo link. No upload."} onChange={next => { setDraft(next); setError(false); }} onBlur={() => {
            const logo = httpsLogo(draft);
            if (draft && !logo)
                setError(true);
            else
                onChange(logo);
        }}/>;
}
export default function InvoiceBody({ wkey }: {
    wkey: string;
}) {
    void wkey;
    const maker = useMakerDoc(readInvoice), { doc, set, canEdit } = maker, toast = useToast();
    const totals = useMemo(() => invoiceTotals(doc), [doc]);
    const document = useMemo(() => invoiceDocument(doc), [doc]);
    const previewPaper = useBusinessPreview(document);
    const currencyOptions = useMemo(() => {
        const names = typeof Intl.DisplayNames === "function" ? new Intl.DisplayNames(undefined, { type: "currency" }) : null;
        return CURRENCIES.map(value => ({ value, label: `${value} — ${names?.of(value) ?? value}` }));
    }, []);
    const patch = (next: Partial<InvoiceDoc>, wait = 600) => set(prev => ({ ...prev, ...next }), wait);
    const from = (next: Partial<InvoiceDoc["from"]>) => set(prev => ({ ...prev, from: { ...prev.from, ...next } }));
    const billTo = (next: Partial<InvoiceDoc["billTo"]>) => set(prev => ({ ...prev, billTo: { ...prev.billTo, ...next } }));
    const changeWithUndo = (next: InvoiceDoc, message: string) => {
        const before = doc;
        const saved = set(next, 0);
        toast.show(saved ? message : "This draft is too large to save.", () => { set(before, 0); });
    };
    const actions: MakerAction[] = [
        { label: "Print or save PDF", icon: "page", disabled: maker.loading, onClick: async () => {
                try {
                    await printBusinessDocument(document);
                }
                catch (error) {
                    toast.show(error instanceof Error ? error.message : "Printing could not open.");
                }
            } },
        ...(canEdit ? [
            { label: "Start next invoice here", icon: "replace", onClick: () => changeWithUndo(nextInvoice(doc), "Next invoice created in this document.") },
            { label: "Clear", icon: "clear", danger: true, onClick: () => changeWithUndo(readInvoice(null), "Invoice cleared.") }
        ] : [])
    ];
    const money = (value: bigint) => formatMoney(value, doc.currency);
    const summary = (label: string, value: bigint) => <div className="mk-summary" key={label}><span>{label}</span><strong>{money(value)}</strong></div>;
    const review = [
        ...(!doc.from.name.trim() ? ["Add your business name."] : []), ...(!doc.billTo.name.trim() ? ["Add the client name."] : []),
        ...(!doc.number.trim() ? ["Add an invoice number."] : []), ...(!doc.issueDate || !doc.dueDate ? ["Add issue and due dates."] : []),
        ...(doc.issueDate && doc.dueDate && doc.dueDate < doc.issueDate ? ["The due date is before the issue date."] : []),
        ...(!doc.items.length || doc.items.some(i => !i.description.trim()) ? ["Describe each line item."] : []),
        ...(doc.items.some(i => !Number(i.quantity)) ? ["A line item has zero quantity."] : []),
        ...(doc.status === "paid" && totals.balance > BigInt(0) ? ["Status is Paid, but a balance remains. Update Amount paid to match your records."] : []),
        ...(doc.from.logo ? ["The linked logo needs internet access. Check it appears before printing."] : [])
    ];
    const changeRows = (next: Partial<InvoiceDoc>, removed: boolean) => removed ? changeWithUndo(readInvoice({ ...doc, ...next }), "Line removed.") : patch(next);
    const editor = <div className="business-editor"><section className="iv-overview" aria-label="Invoice summary"><div><span>{doc.status === "paid" ? "Marked paid" : doc.status === "sent" ? "Sent" : "Draft invoice"}</span><strong>{doc.number || "No number"}</strong></div><div><span>{totals.balance < BigInt(0) ? "Local_c9a95c748d6c" : "Balance due"}</span><strong>{money(totals.balance < BigInt(0) ? -totals.balance : totals.balance)}</strong></div></section><BusinessReview issues={review}/>
    <MakerGroup title="From">
      <MakerField label="Business name" value={doc.from.name} maxLength={120} onChange={name => from({ name })}/>
      <MakerField label="Address" multiline value={doc.from.address} maxLength={500} onChange={address => from({ address })}/>
      <MakerField label="Email" type="email" value={doc.from.email} maxLength={160} onChange={email => from({ email })}/>
      <MakerField label="Phone" type="tel" value={doc.from.phone} maxLength={60} onChange={phone => from({ phone })}/>
      <MakerField label="Tax ID" value={doc.from.taxId} maxLength={80} onChange={taxId => from({ taxId })}/>
      <LogoField value={doc.from.logo} onChange={logo => from({ logo })}/>
    </MakerGroup>
    <MakerGroup title="Bill to">
      <MakerField label="Client name" value={doc.billTo.name} maxLength={120} onChange={name => billTo({ name })}/>
      <MakerField label="Address" multiline value={doc.billTo.address} maxLength={500} onChange={address => billTo({ address })}/>
      <MakerField label="Email" type="email" value={doc.billTo.email} maxLength={160} onChange={email => billTo({ email })}/>
    </MakerGroup>
    <MakerGroup title="Invoice">
      <MakerField label="Number" value={doc.number} maxLength={40} onChange={number => patch({ number })} hint={`Next: ${nextInvoiceNumber(doc.number)}`}/>
      <DateField label="Issue date" value={doc.issueDate} onChange={issueDate => patch({ issueDate, ...(doc.terms !== "custom" ? { dueDate: dueFor(issueDate, doc.terms) } : {}) })}/>
      <MakerChoice label="Terms" value={doc.terms} options={TERMS} onChange={terms => patch({ terms, ...(terms !== "custom" ? { dueDate: dueFor(doc.issueDate, terms) } : {}) }, 0)}/>
      <DateField label="Due date" value={doc.dueDate} onChange={dueDate => patch({ dueDate, terms: "custom" })}/>
      <MakerChoice label="Currency" value={doc.currency} options={currencyOptions} onChange={currency => patch({ currency }, 0)}/>
      <p className="mk-note">Currency changes relabel amounts without converting them. Status is a record; it does not send the invoice or collect payment.</p>
      <MakerChoice label="Status" value={doc.status} options={STATUS} onChange={status => patch({ status, paidDate: status === "paid" ? today() : "" }, 0)}/>
      {doc.status === "paid" && <DateField label="Marked paid" value={doc.paidDate} onChange={paidDate => patch({ paidDate })}/>}
    </MakerGroup>
    <MakerGroup title="Line items">
      <RepeatRows<InvoiceItem> label="Item" items={doc.items} max={100} itemKey={item => item.id} create={() => ({ id: crypto.randomUUID(), description: "", quantity: "1", price: "0" })} onChange={items => changeRows({ items }, items.length < doc.items.length)} renderItem={(item, index, change) => <>
        <MakerField label="Description" multiline value={item.description} maxLength={400} onChange={description => change({ ...item, description })}/>
        <NumberField label="Quantity" value={item.quantity} onChange={quantity => change({ ...item, quantity })}/>
        <NumberField label="Unit price" decimals={currencyDigits(doc.currency)} value={item.price} onChange={price => change({ ...item, price })}/>
        {summary("Amount", totals.lines[index])}
      </>}/>
    </MakerGroup>
    <MakerGroup title="Adjustments">
      <MakerChoice label="Discount" value={doc.discount.mode} options={[{ value: "amount", label: "Amount" }, { value: "percent", label: "Percent" }]} onChange={mode => patch({ discount: { ...doc.discount, mode } }, 0)}/>
      <NumberField label={doc.discount.mode === "percent" ? "Discount percent" : "Discount amount"} decimals={doc.discount.mode === "percent" ? 4 : currencyDigits(doc.currency)} value={doc.discount.value} onChange={value => patch({ discount: { ...doc.discount, value } })}/>
      <NumberField label="Shipping" decimals={currencyDigits(doc.currency)} value={doc.shipping} onChange={shipping => patch({ shipping })}/>
      <NumberField label="Amount paid" decimals={currencyDigits(doc.currency)} value={doc.paid} onChange={paid => patch({ paid })}/>
    </MakerGroup>
    <MakerGroup title="Taxes">
      <RepeatRows<InvoiceTax> label="Tax" items={doc.taxes} max={4} itemKey={tax => tax.id} create={() => ({ id: crypto.randomUUID(), name: "Tax", rate: "0" })} onChange={taxes => changeRows({ taxes }, taxes.length < doc.taxes.length)} renderItem={(tax, _index, change) => <>
        <MakerField label="Name" value={tax.name} maxLength={40} placeholder="GST" onChange={name => change({ ...tax, name })}/>
        <NumberField label="Rate percent" value={tax.rate} onChange={rate => change({ ...tax, rate })}/>
      </>}/>
      <p className="mk-note">Taxes apply separately to the subtotal after discount. Shipping is added after tax.</p>
    </MakerGroup>
    <MakerGroup title="Totals">
      {summary("Subtotal", totals.subtotal)}{summary("Discount", -totals.discount)}
      {doc.taxes.map((tax, i) => summary(`${tax.name || "Tax"} (${tax.rate || "0"}%)`, totals.taxes[i]))}
      {summary("Shipping", totals.shipping)}{summary("Total", totals.total)}{summary("Amount paid", totals.paid)}
      {summary(totals.balance < BigInt(0) ? "Local_c9a95c748d6c" : "Balance due", totals.balance < BigInt(0) ? -totals.balance : totals.balance)}
    </MakerGroup>
    <MakerGroup title="Notes and payment instructions">
      <MakerField label="Notes" multiline value={doc.notes} maxLength={1400} onChange={notes => patch({ notes })}/>
      <MakerField label="Payment instructions" multiline value={doc.paymentInstructions} maxLength={1400} onChange={paymentInstructions => patch({ paymentInstructions })} placeholder="Bank details or how your client can pay you"/>
      <p className="mk-note">For your records; Itsha never takes or moves payments.</p>
    </MakerGroup>
    <MakerGroup title="Appearance">
      <MakerChoice label="Template" value={doc.template} options={TEMPLATES} onChange={template => patch({ template }, 0)}/>
      <MakerChoice label="Accent" value={doc.accent} options={ACCENTS} onChange={accent => patch({ accent }, 0)}/>
      <MakerChoice label="Page size" value={doc.page} options={[{ value: "a4", label: "A4" }, { value: "letter", label: "US Letter" }]} onChange={page => patch({ page }, 0)}/>
    </MakerGroup>
  </div>;
    return <MakerFrame name="Invoice" {...maker} editor={editor} preview={<PaperPreview {...previewPaper}/>} actions={actions} toast={toast}/>;
}
