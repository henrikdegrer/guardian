// Three songs that start with one tap.
import { PlayIcon } from '../music/icons';
import type { AnyPiece } from '../music/piece';
import type { Offer } from './songs';

export const Three = ({ offers, onSong }: { offers: Offer[]; onSong: (piece: AnyPiece) => void }) => (
  <ul className="bp-three" aria-label="Songs that start at once">
    {offers.map(({ label, piece }) => (
      <li key={piece.id}>
        <button type="button" data-song={piece.id} onClick={() => onSong(piece)}><PlayIcon size={30} /><small>{label}</small><b>{piece.title}</b></button>
      </li>
    ))}
  </ul>
);
