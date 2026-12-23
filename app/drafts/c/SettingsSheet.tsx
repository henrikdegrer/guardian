// The settings of the kit, with the one choice this draft adds: on which side the column stands. A right-handed guitarist
// may want it on the right, where the strumming hand is.
import { Sheet } from '../kit/Extras';
import type { Side } from './geometry';

export function SettingsSheet({ side, onSide, onClose }: { side: Side; onSide: (side: Side) => void; onClose: () => void }) {
  return (
    <Sheet title="Settings" onClose={onClose}>
      <ul className="sheet-list">
        <li><b>Plan and buttons</b><div className="seg" role="group" aria-label="Side of the plan and the buttons">{(['left', 'right'] as const).map((s) => <button type="button" key={s} aria-pressed={s === side} onClick={() => onSide(s)}>{s === 'left' ? 'On the left' : 'On the right'}</button>)}</div></li>
        <li><b>Claude key</b><span className="muted">One key for guitar and piano, kept on this iPad</span></li>
        <li><b>Practice days</b><span className="muted">Guitar 3 a week, piano 5 a week</span></li>
        <li><b>Look</b><span className="muted">Dark, light, or as the iPad is set</span></li>
        <li><b>Copy of your songs</b><span className="muted">Save to a file, or read one back</span></li>
      </ul>
      <p className="muted">The side of the plan can be changed here already. The rest only shows what will be here.</p>
    </Sheet>
  );
}
