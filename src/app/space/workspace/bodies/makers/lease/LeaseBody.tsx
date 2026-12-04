"use client";
import { BusinessReview, useBusinessPreview, printBusinessDocument } from "../business-ui.tsx";
import { useMemo } from "react";
import { DateField, MakerChoice, MakerField, MakerFrame, MakerGroup, PaperPreview, RepeatRows, useMakerDoc } from "../kit.tsx";
import { SwitchRow, useToast } from "../../others/ui.tsx";
import { readLease, type LeaseDoc } from "./model.ts";
import { leaseDocument } from "./document.ts";
export default function LeaseBody() {
    const maker = useMakerDoc(readLease), { doc, set } = maker, toast = useToast(), document = useMemo(() => leaseDocument(doc), [doc]);
    const previewPaper = useBusinessPreview(document);
    const patch = (next: Partial<LeaseDoc>) => set(prev => ({ ...prev, ...next }));
    const monthlyDue = !(doc.term === "periodic" && doc.period !== "monthly");
    const issues = [...(!doc.landlord.trim() || !doc.tenant.trim() ? ["Add both parties’ details."] : []), ...(!doc.property.trim() ? ["Describe the property and rented space."] : []), ...(!doc.startDate || doc.term === "fixed" && !doc.endDate ? ["Complete the term dates."] : []), ...(doc.term === "fixed" && doc.startDate && doc.endDate && doc.endDate < doc.startDate ? ["The end date is before the start date."] : []), ...(!doc.rent.trim() ? ["Add rent, currency and payment details."] : []), ...(doc.term === "periodic" && doc.period !== "monthly" && !doc.paymentSchedule ? ["Enter the payment schedule for this period."] : [])];
    const editor = <div className="business-editor"><BusinessReview issues={issues}/>
 <p className="mk-note">A template, not legal advice. Laws differ by place; check yours.</p>
 <MakerGroup title="Agreement"><MakerField label="Title" value={doc.title} maxLength={80} onChange={title => patch({ title })}/><MakerChoice label="Rental type" value={doc.rentalType} options={[{ value: "residential", label: "Residential" }, { value: "room", label: "Room" }]} onChange={rentalType => patch({ rentalType })}/><MakerField label="Landlord" value={doc.landlord} maxLength={300} multiline onChange={landlord => patch({ landlord })}/><MakerField label="Tenant" value={doc.tenant} maxLength={300} multiline onChange={tenant => patch({ tenant })}/><MakerField label="Property address and rented space" value={doc.property} maxLength={500} multiline onChange={property => patch({ property })}/></MakerGroup>
 <MakerGroup title="Term"><MakerChoice label="Term" value={doc.term} options={[{ value: "fixed", label: "Fixed" }, { value: "periodic", label: "Periodic" }]} onChange={term => patch({ term })}/><DateField label="Start date" value={doc.startDate} onChange={startDate => patch({ startDate })}/>{doc.term === "fixed" ? <DateField label="End date" value={doc.endDate} onChange={endDate => patch({ endDate })}/> : <MakerChoice label="Period" value={doc.period} options={[{ value: "monthly", label: "Monthly" }, { value: "weekly", label: "Weekly" }, { value: "yearly", label: "Yearly" }]} onChange={period => patch({ period })}/>}</MakerGroup>
 <MakerGroup title="Payment"><MakerField label="Rent and payment details" value={doc.rent} maxLength={120} onChange={rent => patch({ rent })}/><MakerField label="Payment schedule" value={doc.paymentSchedule} maxLength={300} multiline placeholder="e.g. Every Friday, paid in advance" hint={monthlyDue ? "Overrides the monthly due day below when filled in." : undefined} onChange={paymentSchedule => patch({ paymentSchedule })}/><MakerField label="Deposit" value={doc.deposit} maxLength={120} onChange={deposit => patch({ deposit })}/>{monthlyDue && <MakerChoice label="Due day of month" value={String(doc.dueDay)} disabled={!!doc.paymentSchedule} options={Array.from({ length: 31 }, (_, i) => ({ value: String(i + 1), label: String(i + 1) }))} onChange={v => patch({ dueDay: Number(v) })}/>}</MakerGroup>
 <MakerGroup title="Terms"><MakerField label="Utilities" value={doc.utilities} maxLength={1500} multiline onChange={utilities => patch({ utilities })}/><MakerField label="House rules" value={doc.houseRules} maxLength={1500} multiline onChange={houseRules => patch({ houseRules })}/><MakerField label="Notice period" value={doc.noticePeriod} maxLength={300} multiline onChange={noticePeriod => patch({ noticePeriod })}/></MakerGroup>
 <MakerGroup title="Optional clauses"><RepeatRows items={doc.clauses} max={12} label="Clause" itemKey={c => c.id} create={() => ({ id: `clause-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, heading: "", text: "", enabled: true })} onChange={clauses => {
            const before = doc.clauses;
            const saved = set(prev => ({ ...prev, clauses }), clauses.length < before.length ? 0 : 600);
            if (clauses.length < before.length)
                toast.show(saved ? "Clause removed." : "This draft is too large to save.", () => { set(prev => ({ ...prev, clauses: before }), 0); });
        }} renderItem={(c, _i, change) => <><SwitchRow label="Include clause" on={c.enabled} onChange={enabled => change({ ...c, enabled })}/><MakerField label="Heading" value={c.heading} maxLength={120} onChange={heading => change({ ...c, heading })}/><MakerField label="Clause" value={c.text} maxLength={1000} multiline onChange={text => change({ ...c, text })}/></>}/></MakerGroup>
 <MakerGroup title="Signatures and paper"><DateField label="Agreement date" value={doc.signedDate} onChange={signedDate => patch({ signedDate })}/><p className="mk-note">The printed document includes signature and date lines for both parties.</p><MakerChoice label="Paper" value={doc.page} options={[{ value: "a4", label: "A4" }, { value: "letter", label: "US Letter" }]} onChange={page => patch({ page })}/></MakerGroup>
 </div>;
    return <MakerFrame name="Lease agreement" {...maker} editor={editor} toast={toast} preview={<PaperPreview {...previewPaper}/>} actions={[{ label: "Print or save PDF", icon: "page", disabled: maker.loading, onClick: async () => {
                    if (doc.term === "fixed" && doc.startDate && doc.endDate && doc.endDate < doc.startDate) {
                        toast.show("Correct the term dates before printing.");
                        return;
                    }
                    try {
                        await printBusinessDocument(document);
                    }
                    catch (e) {
                        toast.show(e instanceof Error ? e.message : "Printing could not open.");
                    }
                } }]}/>;
}
