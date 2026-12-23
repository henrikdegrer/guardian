// A test page for the shared music view: kit.html?i=piano&s=silent&v=notes&l=3&show=line
import { createRoot } from 'react-dom/client';
import './theme.css';
import { ChordBox, Keys, Neck } from './Pictures';
import { BarLine, CountIn, Dots, Levels, Tempo } from './Bits';
import { Helper, Shapes } from './Helper';
import { Line, Page } from './Sheet';
import { pieceById, type Instrument, type View } from './piece';
import { hardPart, useMusic } from './useMusic';

const q = new URLSearchParams(location.search);
if (q.get('look') === 'light') document.documentElement.dataset.look = 'light';
const piece = pieceById((q.get('i') as Instrument) ?? 'guitar', q.get('s') ?? 'jb');

function Demo() {
  const music = useMusic(piece, { view: (q.get('v') as View) ?? undefined, level: q.has('l') ? Number(q.get('l')) : undefined, loop: q.has('loop') ? hardPart(piece) : null });
  const min = Number(q.get('min') ?? 8);
  return (
    <div style={{ height: '100dvh', display: 'grid', gridTemplate: 'minmax(0,1fr) auto auto / minmax(0,1fr)', padding: 20, gap: 14 }}>
      {q.get('show') === 'line' ? <Line music={music} words={!q.has('nowords')} /> : <Page music={music} minBars={min} words={!q.has('nowords')} focus={q.has('focus')} shapes={q.has('boxes')} />}
      {q.has('helper') ? <Helper music={music} width={innerWidth - 40} height={q.has('hh') ? Number(q.get('hh')) : 210} /> : q.has('shapes') ? <Shapes music={music} /> : <i />}
      <div style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
        <button type="button" className="btn main" onClick={music.toggle}>{music.playing ? 'Stop' : 'Play'}</button>
        <span id="where">{music.now ? `${music.now.counting ? 'count' : 'bar'} ${music.now.counting ? music.now.count : music.now.bar + 1}` : 'stopped'}</span>
        {q.has('bits') && <><CountIn music={music} /><Tempo music={music} /><Levels music={music} /><Dots of={5} level={3} /><BarLine music={music} /></>}
        {q.has('pictures') && (
          <>
            {['G', 'C', 'D7', 'F', 'Bm'].map((c) => <ChordBox key={c} name={c} size={100} />)}
            <Neck width={360} height={150} dots={[{ string: 2, fret: 3, kind: 'now' }, { string: 3, fret: 0, kind: 'next' }]} />
            <Keys width={420} height={120} from={48} to={72} lit={new Map([[60, { hand: 'r', finger: 1 }], [64, { hand: 'r', finger: 3 }], [48, { hand: 'l', finger: 5 }], [66, { hand: 'r', soft: true }]])} />
          </>
        )}
      </div>
    </div>
  );
}
createRoot(document.getElementById('root')!).render(<Demo />);
