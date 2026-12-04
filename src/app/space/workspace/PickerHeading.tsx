import { WIcon } from "./WIcon.tsx";
import { CHROME } from "./icons.ts";
export function PickerHeading() {
    return <div className="tw-phead-copy">
    <span className="tw-picker-heading-icon" aria-hidden="true"><WIcon d={CHROME.gridadd}/></span>
    <div className="tw-picker-heading-text">
      <h2>Add to your Space</h2>
    </div>
  </div>;
}
