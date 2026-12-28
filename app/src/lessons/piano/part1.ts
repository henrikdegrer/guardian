// Foundations: from the first good sound to two whole songs with both hands.
import type { CheckItem, Exercise, Placed, Step } from '../types';

/** Where the hands lie in all five steps: five white keys for five fingers. */
const RIGHT_FIVE: Placed[] = [[60, 1], [62, 2], [64, 3], [65, 4], [67, 5]];
const LEFT_FIVE: Placed[] = [[48, 5], [50, 4], [52, 3], [53, 2], [55, 1]];

const FALLING_D: Exercise = { kind: 'tries', show: { keys: { r: [[62, 3]], l: [[50, 3]] } } };
const NEW_LINE: Exercise = { kind: 'read', starts: [60, 67], rhythm: '1 1 2 | 1 1 2' };

/** What to do for a question that comes back alone, where several questions of a step need the same. They come back in every month, so none of these songs is a carol. */
const FIVE_NOTES: CheckItem['alone'] = { task: 'Let finger 3 fall on a D and listen until the note fades, first with the right hand, then with the left. Do it five times.', tools: [FALLING_D] };
const NOAK_TUNE: CheckItem['alone'] = { task: 'Play the tune of Gubben Noak from start to end at 80. Right hand, the thumb begins on C.', tools: [{ kind: 'song', song: { id: 'gn', view: 'tune', level: 1, tempos: [80], how: '' }, minutes: 1 }] };
const ODE_TUNE: CheckItem['alone'] = { task: 'Play the tune of Ode to Joy from start to end at 72. The left thumb takes the low G in bar 12.', tools: [{ kind: 'song', song: { id: 'oj', view: 'tune', level: 1, tempos: [72], how: 'Now the tune of Ode to Joy from start to end at 72. The left thumb takes the low G in bar 12.' }, minutes: 1 }] };
const MARY_BOTH: CheckItem['alone'] = { task: 'Play Mary Had a Little Lamb with both hands at 72, one low note in each bar.', tools: [{ kind: 'song', song: { id: 'ml', view: 'tune', level: 2, tempos: [72], how: '' }, minutes: 1 }] };
const SAINTS_BOTH: CheckItem['alone'] = { task: 'Play When the Saints with both hands at 84. The low notes are C with finger 5, F with 2, G with the thumb. In bar 14 there are two: C on 1, G on 3.', tools: [{ kind: 'song', song: { id: 'sa', view: 'tune', level: 2, tempos: [84], how: '' }, minutes: 1 }] };
const ODE_BOTH: CheckItem['alone'] = { task: 'Play Ode to Joy with both hands at 72. In bars 8 to 11, and in the last bar, there are two low notes: G on 1, C on 3.', tools: [{ kind: 'song', song: { id: 'oj', view: 'tune', level: 2, tempos: [72], how: 'Now Ode to Joy with both hands at 72. In bars 8 to 11, and in the last bar, there are two low notes: G on 1, C on 3.' }, minutes: 1 }] };

export const part1: Step[] = [
  {
    id: 'sit-and-sound',
    stage: 'Foundations',
    title: 'Sitting and one good sound',
    goal: 'You can sit well at the piano, find C and D at once, and play a full note without pushing.',
    cue: 'Let the arm fall',
    chords: [],
    check: {
      task: 'Sit down to play and look at your forearms. Turn your head away, look back and put a finger on middle C. Then let finger 3, the middle finger, fall on the D beside it, and after that finger 3 of the left hand on the next D to the left. Do it five times.',
      tools: [FALLING_D],
      first: 'First play one more note with finger 3. While it rings, take that wrist with the other hand and move it up and down. Then answer.',
      items: [
        { ask: 'Did all the notes sound full, and about equally loud?', card: 3, alone: FIVE_NOTES },
        { ask: 'While the last note rang, was your wrist loose enough to move up and down?', fix: 1, alone: { task: 'Let finger 3 fall on a D, five times with each hand. While the last note rings, take that wrist with the other hand and move it up and down.', tools: [FALLING_D] } },
        { ask: 'With your hands on the keys, are your elbows at least as high as the white keys?', card: 0, alone: { task: 'Sit down to play, put both hands on the keys and look at your elbows from the side, in a mirror or in a photo.', tools: [] } },
        { ask: 'Did you find middle C and D without counting keys?', card: 2, alone: { task: 'Turn your head away, look back and put a finger on middle C. Then play every D on the piano, from the lowest to the highest.', tools: [], show: null } },
      ],
    },
    points: [
      { title: 'Set the bench once', text: 'Sit on the front half of the bench, feet flat on the floor. Move it until your elbows are a little in front of you, and as high as the white keys or slightly higher. Too low? Use a firm cushion. Write the height down.', show: { art: 'piano-seat' } },
      { title: 'Your hand has its shape already', text: 'Let your right arm hang and look at your hand. The fingers are a little round, all by themselves. Bring exactly this hand to the keys. Do not pull the fingers in. The thumb touches its key with the side of its tip.', show: { art: 'piano-hand' } },
      { title: 'Find C and D', text: 'The black keys come in groups of two and three. The white key just left of a group of two is C. The one between the two is D. This repeats all along the piano. The C nearest the middle is called middle C.', show: { keys: { r: [60, 62], l: [48, 50] }, from: 48, to: 71 } },
      { title: 'One good sound', text: 'Lift your forearm a little and let the hand hang. Now let the arm fall, so that the middle finger lands on a D. When you hear the note, all the work is done. Rest there, then let the wrist float up and take the finger along.', show: { art: ['piano-lift', 'piano-drop', 'piano-rest'] } },
      { title: 'The thumb is 1', text: 'In both hands the thumb is 1 and the little finger is 5. On some other instruments the index finger is 1, here it is 2. For your first songs, put your right thumb on middle C and one finger on each white key up to G.', show: { hands: true } },
    ],
    mistakes: [
      { mistake: 'You sit too low.', notice: 'Your wrist hangs below the keys, or your shoulders creep up after a few minutes.', fix: 'Raise the bench by two or three centimetres, or add a cushion. Then play five notes and look again: from the elbow to the back of the hand it is almost one straight line.', show: { art: 'piano-seat' } },
      { mistake: 'You go on pushing after the note has sounded.', notice: 'Your fingertip turns white, and the forearm stays hard while the note rings.', fix: 'Pushing cannot change a note that already sounds. Keep only the little weight that holds the key down. Test it: take your wrist with the other hand and move it up and down. It should follow easily.', show: { art: 'piano-rest' } },
      { mistake: 'The last joint of the finger gives way.', notice: 'It bends inwards when the key goes down.', fix: 'Press thumb and finger 3 together so that they make a round O. That is how firm the fingertip should be. Keep that feeling and play five soft notes.', show: { art: 'piano-tip' } },
      { mistake: 'The hand lies flat.', notice: 'Look from the side: are your knuckles lower than your wrist, or do your fingers lie flat on the keys?', fix: 'Let the arm hang and look at your hand. Bring exactly this hand back to the keys. Do not pull the fingers in. The back of the hand is a bridge, and the fingers only hang from it.', show: { art: 'piano-flat' } },
    ],
    drills: [
      { name: 'Five slow notes', how: 'Use your middle finger, number 3. Lift, let it fall on the D beside middle C, listen until the note gets quieter, float up. Then the same with the left hand, on the next D to the left. That is one try. Stop if something hurts.', goal: 'Five full notes, all about equally loud.', ...FALLING_D },
    ],
    songs: [
      { id: 'gn', view: 'tune', level: 1, bars: [1, 4], tempos: [60, 72], how: 'Right thumb on middle C. Fingers: 1 1 1 3, then 2 2 2 4, then 3 3 2 2, and a long 1. A bar lies between upright lines. The app counts to four and plays along. Is it the tune you know?' },
      { id: 'oj', view: 'tune', level: 1, bars: [1, 4], tempos: [60, 72], how: 'Right thumb on middle C. The tune walks from finger to finger: 3 3 4 5, then 5 4 3 2, then 1 1 2 3, and last 3 2 2. Numbers under the notes are the count. After Play the keys show your fingers.' },
      { id: 'jb', view: 'tune', level: 1, bars: [1, 4], tempos: [60, 72], how: 'Right thumb on middle C, finger 3 on E. Bars 1 and 2 are all E: short, short, long. Bar 3 jumps up and then far down: 3 5 1 2. Bar 4 is one long 3. Count to four while it sounds.' },
    ],
    enough: ['Did at least three of five notes sound full?', 'Can you find a D without counting keys?'],
    note: 'Five notes on D also open every session from now on.',
    fun: 'Hold the right pedal down with your foot and play only black keys, slowly, high and low. They all sound well together.',
    rhythms: ['1 1 2', '2 1 1', '1 1 2 | 2 2', '1 1 1 1 | 2 2'],
    sessions: 2,
    from: [
      ['Doug Hanvey', 'https://www.leilaviss.com/blog/fresh-ideas/technique-fundamentals-according-to-the-taubman-approach'],
      ['Piano Safari', 'https://www.pianosafari.com/field-notes/foundations-of-piano-technique'],
      ['Randall Faber', 'https://pianoadventures.com/blog/2016/02/01/level-1-articulation-and-the-wrist/'],
      ['TopMusic', 'https://topmusic.co/4-tips-for-teaching-beginner-technique/'],
    ],
  },
  {
    id: 'tune-by-ear',
    stage: 'Foundations',
    title: 'A whole tune by ear',
    goal: 'You can play a whole tune with your right hand, by ear and in time, such as Gubben Noak or Jingle Bells.',
    cue: 'Listen first, then play',
    chords: [],
    check: {
      task: 'Put your right thumb on middle C and one finger on each white key up to G. The thumb begins. Play the tune of Gubben Noak from start to end at 80, and look at the notes as little as you can.',
      show: { keys: { r: RIGHT_FIVE } },
      tools: NOAK_TUNE.tools,
      items: [
        { drill: 3, ask: 'Did you get from bar 1 to bar 12 without stopping?', fix: 0, alone: NOAK_TUNE },
        { drill: 3, ask: 'Were at most three notes wrong?', card: 4, alone: NOAK_TUNE },
        { drill: 2, ask: 'Did the long C in bar 4 last until the next 1?', fix: 1, alone: NOAK_TUNE },
        { drill: 3, ask: 'Did you look at your hand only once or twice?', fix: 2, alone: NOAK_TUNE },
      ],
    },
    points: [
      { title: 'Ears first', text: 'In an exercise by ear you hear a few notes three times. The first time, only listen. Then hum along. Then find them on the piano. Was it the same? You decide, because the app cannot hear you. Only after that do you see the notes.', show: { keys: { r: [[64, 3]] } } },
      { title: 'Five fingers, five keys', text: 'All tunes in this step lie on these five keys, so your hand never moves. Fingers that are not playing rest on their keys. In bar 3 of Jingle Bells you jump from finger 5 to finger 1. Do not look: the thumb is already there.', show: { keys: { r: RIGHT_FIVE } } },
      { title: 'Let the key come up', text: 'In Gubben Noak the same key often comes again at once, and so does G in the slow Largo. Such a key has to go almost all the way up first. Go up with it, then let the hand fall. Small gaps are fine for now.', show: { art: 'piano-drop' } },
      { title: 'Count to four', text: 'A beat is the steady pulse you could walk to. Here four beats make one bar. In Jingle Bells “all” starts on 3 and lasts a little past 4. “The” is short and comes just before the next 1. “Way” fills a whole bar.', show: { staff: { r: 'E4:1,3 G4:1,5 C4:1.5,1 D4:0.5,2 | E4:4,3', words: ['1', '2', '3, 4', 'and', '1, 2, 3, 4'] } } },
      { title: 'Two misses? Make it smaller', text: 'If the same bit goes wrong twice, do not try it a third time. Take half of it, for example only bar 6 of Gubben Noak: 5 4 4. When that is right three times in a row, add the next bar: 2 2 2 2.', show: { staff: { r: 'G4:2,5 F4:1,4 F4:1,4 | D4:1,2 D4:1,2 D4:1,2 D4:1,2' } } },
    ],
    mistakes: [
      { mistake: 'You start again from bar 1 after every slip.', notice: 'Bar 1 is perfect, and you have hardly played bar 8.', fix: 'Leave the slip behind and come in again on the next 1. When the tune is over, go back to that one bar, and then play it together with the bar before it.' },
      { mistake: 'Long notes are too short.', notice: 'After a long note in the Largo, or after “way” in Jingle Bells, you are ahead of the app.', fix: 'Keep the key down and count out loud until the note is over. Here are bars 1 and 4 of the Largo: 3, 4 for the long G, and 1, 2, 3, 4 for the D.', show: { staff: { r: 'E4:1.5,3 G4:0.5,5 G4:2 | D4:4,2', words: ['1, 2', 'and', '3, 4', '1, 2, 3, 4'] } } },
      { mistake: 'You look at your hand for every note.', notice: 'Your head goes up and down all the time.', fix: 'Look once, put the thumb on C, and then look straight ahead. Play 1 2 3 4 5 and back until your fingers trust their keys. Then play the tune.', show: { keys: { r: RIGHT_FIVE } } },
      { mistake: 'The thumb hangs off the keys.', notice: 'While the other fingers play, your thumb hangs in the air in front of the keys.', fix: 'Lay it back on its C, on the side of its tip, and do not press. All five fingers stay over their five keys.', show: { art: 'piano-edge' } },
    ],
    drills: [
      { name: 'The first line by ear', how: 'The beginning of Jingle Bells. Finger 3 begins on E. First comes bar 1. Bar 2 is the same, so bar 3 is next, then bars 3 and 4, then the whole line. In bar 3, listen for the jump up and the big jump down.', goal: 'Bars 1 to 4 right without the notes', kind: 'copy', song: { id: 'jb', view: 'tune', level: 1, tempos: [66], how: '' }, bits: [[1, 1], [3, 3], [3, 4], [1, 4]] },
      { name: 'The second line and the end', how: 'Jingle Bells goes on. Finger 4 begins on F and stays there for a while. Listen for the moment when the tune moves. Bars 9 to 14 are bars 1 to 6 again. So next comes the end, bars 15 and 16. It begins with finger 5.', goal: 'Bars 5 to 8 and 13 to 16 right without the notes', kind: 'copy', song: { id: 'jb', view: 'tune', level: 1, tempos: [66], how: '' }, bits: [[5, 6], [7, 8], [15, 16], [13, 16]] },
      { name: 'Only the rhythm', how: 'Three rhythms, all on G. The first is “jingle all the way”. The other two are the first half of a slow tune, the Largo. Listen for the long notes, and keep the key down just as long.', goal: 'All three sound like the ones you heard', kind: 'echo', rhythms: ['1 1 1.5 0.5 | 4', '1.5 0.5 2 | 1.5 0.5 2', '1.5 0.5 1.5 0.5 | 4'], tempo: 72 },
      { name: 'Gubben Noak by ear', how: 'The middle of the tune, bars 5 to 8. Finger 3 begins on E and plays the same key four times. Listen for the jump up to a long note. After these bars the beginning comes again.', goal: 'Bars 5 to 8 right without the notes', kind: 'copy', song: { id: 'gn', view: 'tune', level: 1, tempos: [66], how: '' }, bits: [[5, 6], [7, 8], [5, 8]] },
    ],
    // The card, the exercise and the song of an evening are about the same tune, and the first evening belongs to Gubben Noak. Its
    // exercise was added last, so it has the last place.
    order: [3, 0, 2, 1],
    // After a "Not yet" the songs come again in the order of this list: first Gubben Noak, because the questions at the end are
    // about it, and then the whole of Jingle Bells and not its first half. On its first evening it waits for its card.
    songs: [
      { id: 'gn', view: 'tune', level: 1, loop: [5, 8], tempos: [66, 80, 96], how: 'The beginning is from step 1. The middle goes 3 3 3 3, 5 4 4, 2 2 2 2, 4 3. Then the beginning comes back. When you play the same key again, let it come up first.' },
      { id: 'jb', view: 'tune', level: 1, after: 4, loop: [13, 16], tempos: [72, 80], how: 'Bars 9 to 14 are the same as 1 to 6. Only the end is different: bar 15 goes 5 5 4 2, and bar 16 is the thumb on C. Start with bars 13 to 16, then play everything.' },
      { id: 'jb', view: 'tune', level: 1, bars: [1, 8], tempos: [60, 72], how: 'The first four bars are from step 1. From bar 5 finger 4 plays the same key five times, until “is” in bar 6: “Oh, what fun it is”. Bar 7 goes 3 2 2 3. Listen to all eight bars once before you play.' },
      { id: 'nw', view: 'tune', level: 1, tempos: [52, 60], how: 'Listen to it once before you play. Fingers: 3 5 5, 3 2 1, 2 3 5 3, and a long 2. Bars 5 and 6 are like bars 1 and 2. The end is 2 3 2 1, and a long 1.' },
      { id: 'gn', view: 'tune', level: 4, hand: 'r', after: 5, tempos: [72, 88], how: 'You play the tune, and the app plays a left hand under it. Now it is a whole piece. The left hand first changes in bar 2. Can you hear it? Hold the long C in bar 4 and in bar 12 for four beats.' },
    ],
    enough: ['Did you play a whole line by ear, without looking at the notes?', 'Did you play Gubben Noak or Jingle Bells from start to end without starting over?'],
    note: 'Three wrong notes are allowed.',
    fun: 'Look for another tune on the same five keys. “Imse vimse spindel” begins with the thumb: C C C D, then E.',
    // From the songs of the step, and so in the next one. In the usual order each comes on the evening of its song.
    rhythms: ['1 1 1 0.5 0.5 | 1 1 1 1', '1 1 1 1 | 2 2', '1 1 1 1 | 2 1 1', '1 1 2 | 1 1 2', '1.5 0.5 2 | 1.5 0.5 2'],
    sessions: 5,
    turn: 1,
    from: [
      ['Piano Safari', 'https://www.pianosafari.com/field-notes/the-rationale-for-rote-teaching'],
      ['Noa Kageyama', 'https://bulletproofmusician.com/to-listen-or-not-to-listen-does-listening-to-a-recording-help-us-learn-faster-and-play-more-accurately/'],
      ['Duke, Simmons and Cash', 'https://bulletproofmusician.com/8-things-top-practicers-do-differently/'],
    ],
  },
  {
    id: 'read-by-step',
    stage: 'Foundations',
    title: 'Reading step by step',
    goal: 'You can read notes that stay or move to the next key, and play the tune of Ode to Joy from the page.',
    cue: 'Up, down or the same?',
    chords: [],
    check: {
      task: 'First a new line that you have never seen. Say “up”, “down” or “same” for each note, then play the line. After that, play the tune of Ode to Joy from start to end at 72. The left thumb takes the low G in bar 12.',
      show: { staff: { r: 'C4:2 G4:2', words: ['middle C', 'G'] } },
      tools: [NEW_LINE, ...ODE_TUNE.tools],
      items: [
        { drill: 1, ask: 'Did you play the new line with at most one wrong key?', card: 1, alone: { task: 'Read one new line. Say “up”, “down” or “same” first, then play it.', tools: [NEW_LINE] } },
        { ask: 'Did your eyes stay on the notes nearly all the time?', card: 4, alone: ODE_TUNE },
        { drill: 2, ask: 'Did you get to the end of Ode to Joy without stopping?', fix: 2, alone: ODE_TUNE },
        { drill: 2, ask: 'Did the low G in bar 12 come right on beat 3?', fix: 1, alone: { task: 'Play bars 9 to 12 of Ode to Joy, round and round. Listen to the low G in bar 12.', tools: [{ kind: 'song', song: { id: 'oj', view: 'tune', level: 1, bars: [9, 12], tempos: [72], how: '' }, minutes: 1 }] } },
      ],
    },
    points: [
      { title: 'Two places to know', text: 'Notes stand on five lines, the staff. Middle C has its own short line, just below. G lies on the second line from below. The big sign at the start, the treble clef, curls around that line. From these two notes you can find the others.', show: { staff: { r: 'C4:2,1 G4:2,5', words: ['middle C', 'G'] } } },
      { title: 'Up, down or the same', text: 'From a line to the space beside it is one step: the next white key and the next finger. Up on the page is to the right on the piano. Find the first note, then only say which way it goes. The names can wait.', show: { staff: { r: 'E4:1,3 E4:1 F4:1 G4:1 | G4:1 F4:1 E4:1 D4:1', words: ['start', 'same', 'up', 'up', 'same', 'down', 'down', 'down'] } } },
      { title: 'How long a note lasts', text: 'A filled note with a stem, the thin line: one beat. Hollow, with a stem: two. Hollow, without a stem: four. With a flag, or joined by a thick line: half a beat. A dot adds half: one becomes one and a half, two become three.', show: { staff: { r: 'E4:1 E4:0.5 E4:0.5 E4:2 | E4:1.5 E4:0.5 E4:2 | E4:3 E4:1 | E4:4', words: ['1', '½', '½', '2', '1½', '½', '2', '3', '1', '4'] } } },
      { title: 'One note for the left thumb', text: 'In bar 12 of Ode to Joy the tune goes down to the G below middle C, and the left thumb plays it. That G lies between the first two of three black keys. Put the thumb there before you start. Then it only has to fall.', show: { staff: { r: 'C4:1,1 D4:1,2 -:2', l: '-:2 G3:2,1' } } },
      { title: 'Eyes on the page', text: 'Look down once to place your hand, then look only at the notes. Unsure where you are? Slide your fingers towards the black keys and feel: there is none between fingers 3 and 4, E and F. Do the keys on the screen distract you? Tap Fingers.', show: { art: 'piano-look' } },
      { title: 'Signs for silence', text: 'A rest means silence. The wavy sign lasts one beat. A block on a line: two. A block that hangs from a line: the whole bar. Let the key up and count on. These are bars 2 and 12 of When the Saints, and a silent bar.', show: { staff: { r: '-:1 C4:1,1 E4:1,3 F4:1 | -:2 E4:1,3 F4:1 | -:4', words: ['1', '2', '3', '4', '1, 2', '3', '4', '1, 2, 3, 4'], rests: true } } },
    ],
    mistakes: [
      { mistake: 'You look for the name of every note.', notice: 'You think “E, E, F, G”, and there is a small stop before each one.', fix: 'Name only the first note. Then say “same, up, up” in a steady beat, first without playing, then while you play.' },
      { mistake: 'The left thumb is late in bar 12.', notice: 'In Ode to Joy there is a hole in the tune before the low G.', fix: 'Look for the G before you start, not in bar 12. Then play only bar 12 a few times: right 1, right 2, left 1. Three notes, one after the other, as if one hand played them.', show: { keys: { r: [[60, 1], [62, 2]], l: [[55, 1]] } } },
      { mistake: 'Your eyes wait on the note you are playing.', notice: 'Every new note is a surprise, and you stop most often at a bar line.', fix: 'Use the long notes. Bar 4 of Ode to Joy ends with two beats on D. While it sounds, look at the start of bar 5.', show: { staff: { r: 'E4:1.5,3 D4:0.5 D4:2 | E4:1 E4:1 F4:1 G4:1', words: ['', '', 'look ahead', '', '', '', ''] } } },
    ],
    drills: [
      { name: 'Hear it, then see it', how: 'The first line of Ode to Joy. Finger 3 begins on E. Copy it by ear. When you see the notes, follow them with your eyes while you play it again: the tune goes up, down to C, and up again.', goal: 'Bars 1 to 4 by ear, then with your eyes on the notes', kind: 'copy', song: { id: 'oj', view: 'tune', level: 1, tempos: [66], how: '' }, bits: [[1, 2], [3, 4], [1, 4]] },
      { name: 'Find the key', how: 'Start from the place you know. D is one step above C, and E two. F is one step below G. Find the key first, then look whether it was right.', goal: 'Eight of ten at the first try', kind: 'find', keys: [60, 62, 64, 65, 67] },
      { name: 'The third line', after: 4, how: 'Finger 2 begins on D. In bars 10 and 11 fingers 3 and 4 play two quick notes, which together last one beat. Bar 12 ends with the left thumb on the low G.', goal: 'Bars 9 to 12 clean, with the right keys and in time, at speed 72', kind: 'loop', song: { id: 'oj', view: 'tune', level: 1, tempos: [52, 72], how: '' }, bars: 2, within: [9, 12], from: 52, target: 72 },
    ],
    // The whole Ode to Joy and Vi äro musikanter wait for the card about the left thumb, and When the Saints for the one about rests.
    // Ode to Joy stands first, because it is the first one to come again: a question at the end is about it.
    songs: [
      { id: 'oj', view: 'tune', level: 1, after: 4, loop: [9, 12], tempos: [60, 72, 80], how: 'Only bars 9 to 12 are new, so begin with those. The last note of bar 12 is for the left thumb: the G below middle C. Bars 13 to 16 are the same as 5 to 8. The small blocks mean silence.' },
      { id: 'oj', view: 'tune', level: 1, bars: [1, 8], tempos: [60, 72], how: 'Say “up, down, same” through the first line once before you play. Bars 5 to 7 are the same as 1 to 3. Bars 4 and 8 have the same rhythm, but bar 8 is one step lower and ends on C.' },
      { id: 'ml', view: 'tune', level: 1, tempos: [60, 72, 88], how: 'Finger 3 begins on E. Say “same, up, down” first. The tune jumps only twice: up to G in bar 4, finger 5, and back to E in bar 5. Filled notes last one beat, hollow ones two, the last one four. Do yours?' },
      { id: 'vm', view: 'tune', level: 1, after: 4, tempos: [66, 80, 92], how: 'Left thumb on the G below middle C, right thumb on C. The left thumb has the first note and the last of bar 4. The wavy sign is one beat of silence, a block is longer. Bars 5 to 7 repeat 1 to 3.' },
      { id: 'sa', view: 'tune', level: 1, after: 6, tempos: [72, 84, 100], how: 'The same five keys. In the last count say 1, then begin on beats 2, 3, 4 with fingers 1, 3, 4. Count the rests aloud: one beat in bars 2, 4 and 8, two in bar 12. Is it really silent there?' },
    ],
    enough: ['Can you say “up, down, same” for a new line before you play it?', 'Did you play the tune of Ode to Joy to the end?'],
    note: 'Reading grows slowly, a line in every session. It never has to be finished before you go on.',
    fun: 'Close your eyes and find a C, only by feeling for two black keys. Then find all the others, from low to high.',
    rhythms: ['1.5 0.5 1 1 | 2 1 1', '2 2 | 4', '1 1 1 1 | 1.5 0.5 2', '1 1 1 1 | 1 1 2', '1 0.5 0.5 1 1 | 1 1 2'],
    reads: [
      { kind: 'read', starts: [60, 67], rhythm: '1 1 2 | 1 1 2' },
      { kind: 'read', starts: [60, 64, 67], rhythm: '1 1 1 1 | 2 2' },
    ],
    sessions: 6,
    turn: 1,
    begin: 2,
    from: [
      ['Piano Safari', 'https://www.pianosafari.com/field-notes/foundations-of-music-literacy-intervallic-reading-part-2'],
      ['Craig Sale', 'https://pianoinspires.com/mp-files/fpp-session-1-lecture-1-transcript.pdf/'],
      ['Tim Topham', 'https://topmusic.co/my-adult-piano-teaching-checklist-for-ultimate-success/'],
    ],
  },
  {
    id: 'both-hands',
    stage: 'Foundations',
    title: 'Both hands together',
    goal: 'You can play an easy song with both hands, such as Mary Had a Little Lamb: the tune, and one low note in each bar.',
    cue: 'A low note on every 1',
    chords: [],
    check: {
      task: 'Play Mary Had a Little Lamb with both hands at 72, twice through. Right finger 3 begins on E. The left hand plays one note on each 1 and holds it: C, C, G, C, and then the same again.',
      show: { keys: { r: RIGHT_FIVE, l: LEFT_FIVE } },
      tools: MARY_BOTH.tools,
      items: [
        { ask: 'Did both hands come down together on the 1, in nearly every bar?', card: 1, alone: MARY_BOTH },
        { ask: 'Did each low note last until the next bar?', fix: 0, alone: MARY_BOTH },
        { ask: 'Did you get through the eight bars at least once without stopping?', card: 4, alone: MARY_BOTH },
        { drill: 2, ask: 'Was the low note softer than the tune?', card: 5, alone: MARY_BOTH },
      ],
    },
    points: [
      { title: 'Where the left hand lives', text: 'Find the next C to the left of middle C. Your left little finger, 5, goes there. The others follow to the right, and the thumb is on G. For the first song you only need these two: finger 5 and the thumb.', show: { keys: { l: LEFT_FIVE } } },
      { title: 'Together on the 1', text: 'On 1 both hands fall at the same moment: right E, left C. Then the right hand plays on, and the left hand does nothing but hold its key. On the next 1 both fall together again.', show: { staff: { r: 'E4:1,3 D4:1 C4:1 D4:1 | E4:1 E4:1 E4:2', l: 'C3:4,5 | C3:4' } } },
      { title: 'The lower staff', text: 'The left hand has a staff of its own. Its big sign is the bass clef, and the two dots stand above and below the line where F sits. G is in the space just above F. C is in the second space from below.', show: { staff: { l: 'C3:1,5 F3:1,2 G3:2,1', words: ['C', 'F', 'G'] } } },
      { title: 'Tap it before you play it', evening: 3, text: 'Tap bar 2 of When the Saints on your thighs. Start with the right hand down. On 1 it comes up while the left hand goes down and stays. Then the right hand taps 2, 3, 4: “go march-ing”. When it works twice, play the bar.', show: { staff: { r: '-:1 C4:1,1 E4:1,3 F4:1,4', l: 'C3:4,5', words: ['1', '2', '3', '4'], rests: true } } },
      { title: 'Stop on the next 1', text: 'Most stops happen between two bars. So play bar 6 of When the Saints with both hands, then the first beat of bar 7, and stop there. Hold it. Are both keys right? Then start from that beat and go on to the next 1.', show: { staff: { r: 'C4:2,1 E4:2,3 | D4:1,2 -:1 -:2', l: 'C3:4,5 | G3:1,1 -:1 -:2', words: ['1, 2', '3, 4', 'stop'] } } },
      { title: 'A left hand without a sound', text: 'Play the tune as usual. On each 1 the left finger only touches its key and does not press it down. After two rounds give it a little weight, just enough for a soft note. That is how quiet it should be.', show: { art: 'piano-ghost' } },
    ],
    mistakes: [
      { mistake: 'The left hand lets go when the right hand moves.', notice: 'The low note is gone by beat 3, and you hear only the tune.', fix: 'Play one bar, stop on beat 3 and look at your left hand. Is the key still down? Try bar 4 of Mary Had a Little Lamb, where the right hand jumps.' },
      { mistake: 'The left hand copies the right hand.', notice: 'In bar 1 of Mary Had a Little Lamb you hear the low C four times and not once.', fix: 'Play only the first two notes of bar 1: both hands, then right alone. Say “both, right” as you play. When that is safe, play the whole bar: both, right, right, right.', show: { staff: { r: 'E4:1,3 D4:1,2 C4:1,1 D4:1,2', l: 'C3:4,5', words: ['both', 'right', 'right', 'right'] } } },
      { mistake: 'You wait until each hand is perfect by itself.', notice: 'Each hand can play its part, but you have hardly tried them together.', fix: 'Playing together is a skill of its own. Two bars are enough to begin with. The first day feels slow and clumsy. That is normal, and what you learn with both hands stays well overnight.' },
      { mistake: 'Your shoulders creep up.', notice: 'After a line with both hands your shoulders are nearer to your ears than before.', fix: 'Before a hard bar, pull both shoulders up on purpose while you breathe in. Breathe out and let them sink. Then play the bar, a little slower. Feel where your shoulders are after it.', show: { art: 'piano-shoulders' } },
    ],
    drills: [
      { name: 'First line, both hands', how: 'Mary Had a Little Lamb. In bars 1 and 2 the left hand plays the same low C, so you can think of the tune. In bar 3 the tune goes to D, and the left thumb plays G. In bar 4 it is C again.', goal: 'Bars 1 to 4 clean at 72', kind: 'loop', song: { id: 'ml', view: 'tune', level: 2, tempos: [52, 72], how: '' }, bars: 2, within: [1, 4], from: 52, target: 72 },
      { name: 'The low F, both hands', how: 'When the Saints, bars 9 to 12. The low note is C, then F with finger 2, which is new. You begin with bars 10 and 11. On “num” the tune has G over this F. It sounds a little strange for one beat, but it is right.', goal: 'Bars 9 to 12 clean at 72', kind: 'loop', song: { id: 'sa', view: 'tune', level: 2, tempos: [56, 72], how: '' }, bars: 2, within: [9, 12], start: 10, from: 56, target: 72 },
      { name: 'Touch, then sound', how: 'Bars 1 to 4 of Mary Had a Little Lamb, without the app. In the first round the left finger only touches its key on each 1. In the second round it plays very softly. These two rounds count as one try.', goal: 'The tune is clearly louder than the low notes.', kind: 'tries', show: { keys: { r: [[64, 3]], l: [[48, 5], [55, 1]] } } },
    ],
    // Two hands at once are new enough, so each song for both has two evenings, one after the other. When the Saints waits for the
    // card about its bar 2, which comes with the exercise for the low F, and it stops before bar 14, which has two low notes. Then
    // Gubben Noak is a rest: the player has only the tune, known since step 2, and hears low notes as soft as the card of that
    // evening wants them. It has one speed and so one evening. The last evening goes to Mary Had a Little Lamb.
    songs: [
      { id: 'ml', view: 'tune', level: 2, tempos: [56, 66, 76], how: 'A whole tune with both hands, and only two low notes: C with finger 5, G with the thumb. G comes in bars 3 and 7, when the tune goes to D. Say “thumb” before it. Does every low note last until the next 1?' },
      { id: 'sa', view: 'tune', level: 2, bars: [1, 12], after: 4, loop: [6, 9], tempos: [60, 72, 84], how: 'In the last count say 1, then begin on 2, 3, 4. The low note is C, then G on the second “in”, C again on “be”, F on “num-ber”. After “when the” the tune goes back to “saints”. The end comes in step 5.' },
      { id: 'gn', view: 'tune', level: 2, hand: 'r', tempos: [80], how: 'You play the tune, and the app plays the low notes. Listen to how soft they are. In bars 3, 8 and 11 there are two of them, and the second one comes on beat 3. Can you hear the change?' },
      { id: 'oj', view: 'tune', level: 2, bars: [1, 4], tempos: [56, 64, 72], how: 'The low note changes in every bar: C, G, C, G. That is little finger, thumb, little finger, thumb, and the hand stays where it is. In bar 2 both hands play a G: right finger 5, left thumb.' },
    ],
    enough: ['Did you play Mary Had a Little Lamb, or the first part of When the Saints, with both hands without stopping?', 'Does the left key stay down until the next 1?'],
    note: 'Slow is fine here. The next step uses the same low notes.',
    fun: 'Hold the low C with the left hand. Make up a tune with the right hand on its five keys. When the C has faded, play it again.',
    // One from each song of the step: Gubben Noak, Mary Had a Little Lamb, Ode to Joy and When the Saints. An evening has one of
    // them. In the usual order it is from the song of that evening on about half of the evenings.
    rhythms: ['2 1 1 | 1 1 1 1', '1 1 1 1 | 1 1 2', '1 1 1 1 | 1.5 0.5 2', '2 2 | 1 3'],
    reads: [
      { kind: 'read', starts: [62, 65], rhythm: '1 1 2 | 1 1 2' },
      { kind: 'read', hand: 'l', starts: [48, 55], rhythm: '2 2 | 4', after: 3 },
    ],
    sessions: 8,
    turn: 2,
    begin: 2,
    from: [
      ['Graham Fitch', 'https://bulletproofmusician.com/graham-fitch-on-playful-practice-and-muscle-memory-you-can-trust/'],
      ['Sheryl Iott', 'https://pianoinspires.com/5-things-you-might-not-know-about-practicing-the-piano/'],
      ['Tim Topham', 'https://topmusic.co/using-ghosting-to-balance-the-hands/'],
      ['Yokoi and others', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5338615/'],
    ],
  },
  {
    id: 'two-whole-songs',
    stage: 'Foundations',
    title: 'Two whole songs',
    goal: 'You can play When the Saints and Ode to Joy with both hands to the end, with the tune louder than the low notes.',
    cue: 'The tune sings, the left whispers',
    chords: [],
    check: {
      task: 'Play When the Saints with both hands at 84, and then Ode to Joy at 72. The low notes are C with finger 5, F with 2, G with the thumb. In bar 14 of When the Saints there are two: C on 1, G on 3.',
      show: { keys: { l: [[48, 5], [53, 2], [55, 1]] } },
      tools: [...SAINTS_BOTH.tools, ...ODE_BOTH.tools],
      items: [
        { ask: 'Did you play Ode to Joy to the end without stopping?', card: 3, alone: ODE_BOTH },
        { drill: 1, ask: 'Did the low note change on beat 3 in bars 8 to 11 of Ode to Joy?', card: 2, alone: { task: 'Play bars 8 to 11 of Ode to Joy with both hands, round and round. G on 1, C on 3.', tools: [{ kind: 'song', song: { id: 'oj', view: 'tune', level: 2, bars: [8, 11], tempos: [72], how: '' }, minutes: 1 }] } },
        { drill: 2, ask: 'Was the tune louder than the low notes all the time?', card: 4, alone: ODE_BOTH },
        { ask: 'Did the left hand find C, F and G in When the Saints without your eyes?', card: 0, alone: SAINTS_BOTH },
      ],
    },
    points: [
      { title: 'Three low notes, one place', text: 'When the Saints and Ode to Joy need only three low notes: C with finger 5, F with 2, G with the thumb. F comes only in bars 11 and 12 of When the Saints. Close your eyes and play C, F, G, C a few times.', show: { keys: { l: [[48, 5], [53, 2], [55, 1]] } } },
      { title: 'Think of it on 4', text: 'A new low note begins in your head, one beat early. In bar 10 of When the Saints, say “low F” on beat 4. Then the low F falls on the next 1 by itself. Practise from beat 4 into the 1, not from 1 to 4.', show: { staff: { r: 'E4:2,3 G4:2,5 | G4:1,5 F4:3,4', l: 'C3:4,5 | F3:4,2', words: ['1, 2', '3, low F', '1', '2, 3, 4'] } } },
      { title: 'Two low notes in one bar', text: 'In bars 8 to 11 of Ode to Joy, and in the last bar, the left hand plays G on 1 and C on 3. Begin with bar 9, the easiest. On 3 the right hand goes up to E and the left hand down to C.', show: { staff: { r: 'D4:1,2 D4:1 E4:1 C4:1', l: 'G3:2,1 C3:2,5', words: ['1', '2', '3', '4'] } } },
      { title: 'One line, not the whole song', text: 'When you play a whole song, you mostly practise bars that you can already play. So choose the four bars where you stopped last time, and play them until they are right three times in a row. Then start one bar earlier and play past them.' },
      { title: 'The tune sings', text: 'Low notes are strong by nature, so the left hand needs less than you think. Let the right arm be heavy and the left arm light. Play E and the low C together and listen: which one stands out? It should be the E.', show: { keys: { r: [[64, 3]], l: [[48, 5]] } } },
      { title: 'Sleep on it', text: 'What does not work today often goes better tomorrow, because your brain goes on learning while you sleep. If you play on after a session, end with the hard bars, once and slowly, and not with another new tune. That can disturb what you have just learned.' },
    ],
    mistakes: [
      { mistake: 'The left hand is as loud as the tune.', notice: 'You hear a row of low notes, and the tune is hard to follow.', fix: 'Play the line twice with a left hand that only touches the keys, as in step 4. Then let it sound, but begin with the fingertips on the keys. From there a note is soft.', show: { art: 'piano-ghost' } },
      { mistake: 'You slow down before every new low note.', notice: 'The app is on the 1 before you are.', fix: 'Take only the two bars around that change, at a speed where nothing waits. Bars 10 and 11 of When the Saints are a good place. When it runs, add one bar in front.' },
      { mistake: 'In Ode to Joy the change on 3 is forgotten.', notice: 'On beat 3 of bar 9 only the right hand moves.', fix: 'Play bars 8 to 11 with the left hand alone and count out loud: G on 1, C on 3. After two rounds add the right hand, first only in bar 9.', show: { staff: { l: 'G3:2,1 C3:2,5 | G3:2 C3:2', words: ['1', '3', '1', '3'] } } },
    ],
    drills: [
      { name: 'From low note to low note', how: 'The end of When the Saints, bars 12 to 15. You begin with bars 14 and 15. Bar 14 has two low notes, C on 1 and G on 3. On 3 both hands move: do they sound as one? Bars 12 and 13 have F and C.', goal: 'Bars 12 to 15 clean at 84', kind: 'loop', song: { id: 'sa', view: 'tune', level: 2, tempos: [60, 84], how: '' }, bars: 2, within: [12, 15], start: 14, from: 60, target: 84 },
      { name: 'Two low notes in a bar', after: 3, how: 'In bars 9 to 11 of Ode to Joy the left hand plays G on 1 and C on 3. In bar 12 it waits for two beats. Then the left thumb plays the last note, as loud as the tune.', goal: 'Bars 9 to 12 clean at 66', kind: 'loop', song: { id: 'oj', view: 'tune', level: 2, tempos: [48, 66], how: '' }, bars: 2, within: [9, 12], from: 48, target: 66 },
      { name: 'As soft as you can', how: 'The first line of Ode to Joy, without the app. The right hand sings. The left hand plays C, G, C, G as softly as the piano allows. If a low note stays silent now and then, that is fine.', goal: 'The tune is clearly louder, from the first bar to the last.', kind: 'tries', show: { keys: { r: [[64, 3]], l: [[48, 5], [55, 1]] } } },
    ],
    // As in step 4 each piece for both hands has two evenings, one after the other, and the two songs of the step come first. Ode to
    // Joy and Gubben Noak have several bars with two low notes and wait for the card about them. When the Saints has one such bar,
    // near its end, and the exercise of its two evenings begins there. The low notes under the names of chords come last.
    songs: [
      { id: 'oj', view: 'tune', level: 2, after: 3, loop: [8, 11], tempos: [56, 66, 76], how: 'Bars 8 to 11 first: G on 1, C on 3. Bar 16 has the same two notes. In bar 12 the left hand does not play on the 1. It waits for beat 3, where its G belongs to the tune.' },
      { id: 'sa', view: 'tune', level: 2, loop: [12, 15], tempos: [60, 72, 84, 96], how: 'Bar 14 is the only one with two low notes: C on 1, and G with the thumb on 3, together with the D of the right hand. So begin with bars 12 to 15.' },
      { id: 'gn', view: 'tune', level: 2, after: 3, loop: [1, 4], tempos: [60, 72, 84], how: 'Bars 1 to 4 come again at the end, so play them first. Bar 3 has two low notes, C on 1 and G on 3. In bar 8 it is G, then C, and both hands change on 3. Do they sound as one?' },
      { id: 'vm', view: 'tune', level: 2, tempos: [66, 76, 88], how: 'The left thumb begins, and in bar 4 it comes in once more on beat 4. These two notes are as loud as the tune. The low notes on each 1 are soft: C, C, G, C, four times. Say “thumb” before each G.' },
      { id: 'lb', view: 'chords', level: 3, hand: 'l', after: 6, tempos: [56, 66], how: 'You are the bass player. The letters are names of chords. Play the note with the same letter, on 1 and on 3. Finger 5 plays the second C below middle C, 2 plays F, 1 plays G. For Am the thumb moves to A.' },
    ],
    enough: ['Did you play When the Saints or Ode to Joy with both hands from start to end?', 'Was the tune louder than the low notes?'],
    note: 'It may be slow, and it may have wrong notes.',
    fun: 'Play the tune of Gubben Noak one octave higher: begin with the thumb on the next C to the right. There it sounds like a music box.',
    // From Gubben Noak, When the Saints, Vi äro musikanter and Ode to Joy. In this order about half of the evenings have the one
    // from their own song.
    rhythms: ['1 1 1 1 | 2 2', '2 2 | 1 3', '1.5 0.5 1 1 | 2 1 1', '1 1 1 1 | 1 0.5 0.5 1 1'],
    reads: [
      { kind: 'read', starts: [60, 64, 67], rhythm: '1 1 1 1 | 1 1 2' },
      { kind: 'read', hand: 'l', starts: [48, 52, 55], rhythm: '1 1 2 | 2 2' },
    ],
    sessions: 9,
    turn: 2,
    from: [
      ['Tim Topham', 'https://topmusic.co/using-ghosting-to-balance-the-hands/'],
      ['Duke, Simmons and Cash', 'https://bulletproofmusician.com/8-things-top-practicers-do-differently/'],
      ['Sarah Allen', 'https://www.sciencedaily.com/releases/2013/04/130415124804.htm'],
      ['Dorrough and Ellis', 'https://pianoinspires.com/wp-content/uploads/ninja-forms/131/Dorrough-Davis-Chart-Your-Course-Creative-Classroom-Activities-for-Teaching-Lead-Sheets-and-Chord-Charts.pdf'],
    ],
  },
];
