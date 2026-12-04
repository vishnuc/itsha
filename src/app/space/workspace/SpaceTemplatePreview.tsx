import type { SpaceTemplateId } from "./space-templates.ts";
export function SpaceTemplatePreview({ template }: {
    template: SpaceTemplateId;
}) {
    return <span className={`sl-preview sl-preview-${template}`} aria-hidden="true">
    {template === "local_3e860f41a5ea" ? <><i className="sl-preview-main"><b /><b /><b /></i><span><i><b /><b /></i><i><b /></i></span></>
            : template === "lifestyle" ? <><i className="sl-preview-main"><b /><b /></i><span><span><i /><i /></span><span><i /><i /></span></span></>
                : <><span><i className="sl-preview-main"><b /><b /><b /></i><i><b /></i></span><span><i className="sl-preview-main sl-preview-grid"/><i className="sl-preview-timer"><b /></i></span></>}
  </span>;
}
