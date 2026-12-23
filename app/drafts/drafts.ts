// What the overview says about each draft.
export const drafts: { id: 'a' | 'b' | 'c'; name: string; what: string; strong: string; weak: string; chosen?: boolean }[] = [
  {
    id: 'a', name: 'Big Page', chosen: true,
    what: 'The iPad is a music stand. One card and one button start the day, then a still page of large music fills the screen. Tap anywhere to pause, and the controls appear below it. Full screen shows the notes alone, as much of the song as can be read well.',
    strong: 'Calm, with the most music in view. While you play there is only the page, a thin line and a pause sign.',
    weak: 'Every change needs a pause first, and long songs show no help for the fingers while the music plays.',
  },
  {
    id: 'b', name: 'Moving Line',
    what: 'The music moves from right to left past one fixed mark. Your instrument stays in view below it. From the exercise on, practice goes on by itself.',
    strong: 'Very large music. Your eyes stay in one place, and finger help and buttons never leave the screen.',
    weak: 'You only see about two bars ahead, never the whole song, and the music never stands still.',
  },
  {
    id: 'c', name: 'Plan and Music',
    what: 'Today’s plan, the finger help and one large button stay in a column at the side. The music beside it stands still, four bars at a time, very large.',
    strong: 'You always see what is done, what comes next and where the fingers go.',
    weak: 'Only four bars are in view, and the column takes almost a fifth of the screen all the time.',
  },
];
