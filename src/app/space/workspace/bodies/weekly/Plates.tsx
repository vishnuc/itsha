"use client";
import { useMemo, useState } from "react";
import { Btn, IconBtn, SK } from "../studio/Studio.tsx";
import { keepKeyboard } from "../../phone-viewport.ts";
import { weightText } from "./model.ts";
import { plateLoad } from "./training.ts";
import { Sheet } from "./ui.tsx";
export function Plates({ unit, weight, onUse, onClose }: {
    unit: string;
    weight: number;
    onUse: (weight: number) => void;
    onClose: () => void;
}) {
    const metric = unit === "kg", sizes = metric ? [25, 20, 15, 10, 5, 2.5, 1.25] : [45, 35, 25, 10, 5, 2.5];
    const [target, setTarget] = useState(String(weight || (metric ? 20 : 45)));
    const [bar, setBar] = useState(metric ? 20 : 45);
    const [available, setAvailable] = useState(sizes);
    const number = Number(target.replace(",", ".")), valid = target.trim() && Number.isFinite(number) && number >= bar && number <= 5000;
    const load = useMemo(() => valid ? plateLoad(number, bar, available) : null, [valid, number, bar, available]);
    return <Sheet name="plates" title="Plate calculator" half onClose={onClose} right={<IconBtn icon={SK.close} label="Close plate calculator" onClick={onClose}/>} footer={<Btn tone="primary" wide disabled={!load} {...keepKeyboard} onClick={() => {
                if (load) {
                    onUse(load.loaded);
                    onClose();
                }
            }}>Use {load ? `${weightText(load.loaded)} ${unit}` : "weight"}</Btn>}>
    <label className="wkw-field"><span className="wkw-label">Total weight ({unit})</span><input inputMode="decimal" aria-label={`Total barbell weight in ${unit}`} value={target} onChange={e => setTarget(e.target.value)}/></label>
    <label className="wkw-setrow"><span>Bar weight</span><span className="ws-select"><select aria-label="Bar weight" value={bar} onChange={e => setBar(Number(e.target.value))}>
      {(metric ? [0, 10, 15, 20] : [0, 15, 25, 35, 45]).map(v => <option key={v} value={v}>{v} {unit}</option>)}
    </select></span></label>
    <div className="wkw-field"><span className="wkw-label">Available plate sizes</span><div className="wkw-chips">{sizes.map(s => <button key={s} type="button" aria-pressed={available.includes(s)} className={available.includes(s) ? "on" : undefined} {...keepKeyboard} onClick={() => setAvailable(a => a.includes(s) ? a.filter(n => n !== s) : [...a, s])}>{s} {unit}</button>)}</div></div>
    {load ? <div className="wkw-plate-result" role="status"><b>{weightText(load.loaded)} {unit} total</b><span>{bar} {unit} bar + {weightText((load.loaded - bar) / 2)} {unit} each side</span>
      <h4>On each side, heaviest first</h4>{load.plates.length ? <ol>{load.plates.map(p => <li key={p.weight}><span>{p.weight} {unit}</span><b>× {p.count}</b></li>)}</ol> : <p>Bar only</p>}
      {load.short > 0 && <p>{weightText(load.short)} {unit} below your target with these plates.</p>}
    </div> : <p className="wkw-err" role="status">Enter a total from {bar} to 5,000 {unit}.</p>}
    <p className="stu-note">Includes the bar and both sides. Assumes enough pairs of each selected size; collars are excluded.</p>
  </Sheet>;
}
