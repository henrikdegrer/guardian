// Steps 6 to 10: connected notes, the hand that moves, two notes of C, G7 and F, and three beats in a bar.
import type { CheckItem, Exercise, Show, Step } from '../types';

type Alone = CheckItem['alone'];
type Loop = Extract<Exercise, { kind: 'loop' }>;

/** Some bars of a song, once, as a check plays them. `how` are its words when something else came before it. */
const once = (id: string, level: number, within: [number, number], from: number, how = ''): Loop => ({
  kind: 'loop', song: { id, view: 'tune', level, tempos: [from], how }, bars: within[1] - within[0] + 1, within, from, target: from + 4,
});

/** What to do for a question that comes back alone, where several questions of a step need the same. */
const AURA: Alone = { task: 'Play bars 1 to 4 of Aura Lea once, connected.', tools: [once('al', 1, [1, 4], 52)] };
const TWINKLE_STARTS: Show = { keys: { r: [[60, 1]] }, from: 60, to: 72 };
const TWINKLE: Alone = { task: 'Play bars 1 to 4 of Twinkle once, right hand.', tools: [once('tw', 1, [1, 4], 80)], show: TWINKLE_STARTS };
const ODE: Alone = { task: 'Play bars 1 to 4 of Ode to Joy once, with two notes in the left hand.', tools: [once('oj', 3, [1, 4], 66)] };
const SUSANNA: Alone = { task: 'Play bars 8 to 12 of Oh! Susanna once, with two notes in the left hand.', tools: [once('os', 3, [8, 12], 68)] };
const BONNIE: Alone = { task: 'Play bars 1 to 8 of My Bonnie once, with one low note in each bar.', tools: [once('bon', 2, [1, 8], 80)] };

export const part2: Step[] = [
  {
    id: 'connected-notes',
    stage: 'Beginner',
    title: 'Notes without a gap',
    goal: 'You can play a tune as one long line: every note lasts until the next one begins.',
    cue: 'One goes down, one comes up',
    chords: [],
    check: {
      task: 'Play C D E F G F E D C with your right hand, slowly and connected, and listen to the places between the notes. Then play bars 1 to 4 of Aura Lea once in the same way.',
      tools: [once('al', 1, [1, 4], 52)],
      items: [
        { ask: 'Did every note last until the next one began, without a gap?', card: 0, alone: AURA },
        { ask: 'Play three notes of the tune and stop on the third. Is only one key down?', fix: 0, alone: { task: 'Play G, A and B with fingers 1, 2 and 3, connected. Stop on B and look at the keys.', tools: [] } },
        { drill: 1, ask: 'At the end of bar 4, did your wrist float up and take the finger off the key?', card: 2, alone: AURA },
        { ask: 'Did the fingers that were not playing stay on their keys or just above them?', fix: 2, alone: AURA },
      ],
    },
    begin: 2,
    points: [
      { title: 'Walk from key to key', text: 'Play D with finger 2 and keep the key down. In the moment when finger 3 presses E, let D come up. Too early, and there is a gap. Too late, and both notes sound together. Your weight goes from finger to finger, as in walking.', show: { art: 'piano-walk' } },
      { title: 'A new place for the hand', text: 'Put your right thumb on the G above middle C. The five fingers now have G, A, B, C and D. The B is the key that Swedish books often call H. Aura Lea needs only these five keys, so your hand stays here.', show: { keys: { r: [[67, 1], [69, 2], [71, 3], [72, 4], [74, 5]] }, from: 60, to: 77 } },
      { title: 'One line, one breath', text: 'Hum bars 1 to 4 of Aura Lea on one breath. Now play them as you hummed them. On the last note, “tree”, let your wrist float up slowly until the finger leaves the key. That is where the tune breathes.', show: { art: 'piano-float' } },
      { title: 'The arm goes along', text: 'Play this line. On the way up, let your wrist move a little to the right, and on the way down back to the left. Then your arm is behind the finger that plays, and fingers 4 and 5 do not have to work alone.', show: { staff: { r: 'G4:1,1 A4:1 B4:1 C5:1 | D5:1,5 C5:1 B4:1 A4:1 | G4:4,1' } } },
      { title: 'Separate or connected', text: 'Play these two bars twice: first with a small lift after each note, then connected. Both are good, and a tune can use both. When a key comes twice, like the E at the start, it has to come up in between. Keep that gap small.', show: { staff: { r: 'E4:1,3 E4:1 F4:1 G4:1 | G4:1 F4:1 E4:1 D4:1' } } },
    ],
    mistakes: [
      { mistake: 'Two keys stay down together.', notice: 'The tune sounds blurred. Stop anywhere, and you see two keys down.', fix: 'Think of the finger that leaves, not of the one that arrives. Go slowly, and say “up” whenever a new key goes down.', show: { art: 'piano-walk' } },
      { mistake: 'Every note gets a push of its own.', notice: 'At every note your wrist dips and comes up again, and all the notes are equally heavy.', fix: 'Let the arm fall only on the first note of a line. After that the fingers step from key to key, and the wrist stays level.', show: { art: 'piano-bob' } },
      { mistake: 'The fingers fly up.', notice: 'While one finger plays, others point into the air, most often the little finger.', fix: 'Lay all five fingertips on their keys before you begin. After its note, each finger rests on the top of its key again. Why? Lay your hand on your knee and lift only the little finger: the wrist gets tight.', show: { art: 'piano-five' } },
      { mistake: 'You use other fingers every time.', notice: 'Play the same two bars three times and watch your hand. A key gets another finger.', fix: 'Choose one way. The numbers on the page are a good one. Play the two bars slowly three times with exactly these fingers. When a finger is wrong, stop and look, do not play on.' },
    ],
    drills: [
      { name: 'Five up and back', how: 'C D E F G F E D C with your right hand, one note for every two slow counts. It worked if you heard no gap and no two notes together. Do it five times.', goal: 'Five times without a gap and without a blur', kind: 'tries', show: { keys: { r: [[60, 1], [62, 2], [64, 3], [65, 4], [67, 5]] } } },
      { name: 'Aura Lea as one line', how: 'The wide steps are the hard ones. In bar 2, “in the spring” goes from D down to A and up again: finger 5, 2, 5. Hold each key until the next one is down.', goal: 'Bars 1 to 4 without a gap at 52', kind: 'loop', song: { id: 'al', view: 'tune', level: 1, tempos: [40, 52], how: '' }, bars: 2, within: [1, 4], from: 40, target: 52 },
    ],
    songs: [
      { id: 'al', view: 'tune', level: 1, tempos: [44, 52, 60], loop: [1, 4], how: 'Each bar has only two beats. The first note is long, the second very short, with two thick lines: “When the”. No key comes twice in a row, so every note can lead into the next. You may know it as Love Me Tender.' },
      { id: 'nw', view: 'tune', level: 1, tempos: [60, 66, 72], how: 'Listen only to how each note leads into the next. Two bars are one breath: let your wrist float up at the end of bars 2, 4 and 6. When a key comes twice, like G in bar 1, it comes up in between.' },
      { id: 'mm', view: 'tune', level: 1, tempos: [84, 100, 116], how: 'Right thumb on middle C, finger 4 on G and 5 on A. New is 6 over 8: each joined note is one count, not half. Count six in a bar, three for the last note. Your wrist goes left and right with the tune.' },
      { id: 'fj', view: 'tune', level: 1, bars: [1, 4], tempos: [72, 88], how: 'Put your thumb on the C above middle C. Every bar is one short line. Your thumb ends bar 1 and begins bar 2 on the same C, so there it has to come up.' },
      { id: 'kh', view: 'chords', level: 3, hand: 'l', tempos: [60, 70], how: 'Finger 5 goes on the deep C again, the second one below middle C. You play the deep notes, the app plays the chords. Connect them: each key stays down until the next one sounds. New is the D in bar 2, with finger 4.' },
    ],
    enough: ['Did bars 1 to 4 of Aura Lea sound like one line, with no more than one gap?'],
    note: 'Connected at a slow speed is worth more than fast.',
    fun: 'Play any five white keys side by side, up and down, connected. Begin loud, and play each round a little softer, until you can only just hear it.',
    rhythms: ['1 1 2 | 1 1 2', '1.5 0.5 2 | 1.5 0.5 2', '0.5 0.5 0.5 0.5 | 2', '0.75 0.25 0.5 0.5 | 0.5 0.5 1'],
    reads: [{ kind: 'read', starts: [67, 72], rhythm: '1 1 2 | 1 1 2' }],
    sessions: 5,
    turn: 1,
    from: [
      ['Piano Safari', 'https://www.pianosafari.com/field-notes/foundations-of-piano-technique'],
      ['Randall Faber', 'https://pianoadventures.com/blog/2016/02/01/level-1-articulation-and-the-wrist/'],
      ['Golandsky Institute', 'https://www.golandskyinstitute.org/resources/'],
    ],
  },
  {
    id: 'moving-hand',
    stage: 'Beginner',
    title: 'The hand moves',
    goal: 'You can move your right hand to a new place in the middle of a tune and stay in time.',
    cue: 'Look, move, then play',
    chords: [],
    check: {
      task: 'Play bars 1 to 4 of Twinkle with your right hand, then bars 8 to 11 of Oh! Susanna. Use the finger numbers on the page.',
      show: TWINKLE_STARTS,
      tools: [once('tw', 1, [1, 4], 80), once('os', 1, [8, 11], 72, 'Now bars 8 to 11 of Oh! Susanna with your right hand. Use the finger numbers on the page.')],
      items: [
        { ask: 'Did the first F of bar 3 in Twinkle come in time?', card: 1, alone: TWINKLE },
        { ask: 'Did finger 4 play the G in bar 1 of Twinkle, and the little finger the A?', fix: 0, alone: TWINKLE },
        { ask: 'Put finger 4 on that G. Is your thumb over D, and not still over C?', fix: 1, alone: { task: 'Play C twice with your thumb, then G with finger 4. Stay there and look at your thumb.', tools: [] } },
        { ask: 'Did you look down only when the hand had to move?', card: 2, alone: TWINKLE },
      ],
    },
    points: [
      { title: 'What the small numbers say', text: 'The number at a note is the finger that plays it. You always find one where your hand takes a new place, and at some other notes as a reminder. Twinkle begins with 1 on C. Then 4 on G: your hand has moved up one key.', show: { staff: { r: 'C4:1,1 C4:1 G4:1,4 G4:1 | A4:1,5 A4:1 G4:2' } } },
      { title: 'Move during the long note', text: 'In bar 2 of Twinkle, “star” lasts two beats. Play it on beat 3, and use beat 4 to bring finger 4 from G down to F. The long note may end a little early. A late F is much easier to hear.', show: { staff: { r: 'A4:1,5 A4:1 G4:2 | F4:1,4 F4:1 E4:1 E4:1', words: ['1', '2', '3, then go', '1', '2', '3', '4'] } } },
      { title: 'The eyes go first', text: 'Look at the new key before your hand sets off. In bar 3 of Twinkle it is F, just left of the three black keys. One look is enough. Then your eyes go back to the notes.', show: { keys: { r: [[65, 4]] }, from: 60, to: 72 } },
      { title: 'Six keys, five fingers', text: 'Twinkle uses six keys, from C to A. In bar 1 the hand goes up one key, so that the little finger gets the A. In bar 3 it comes back, because the thumb needs the C in bar 4. Bars 9 to 12 are the same.', show: { keys: { r: [60, 62, 64, 65, 67, 69] } } },
      { title: 'Land, do not grab', text: 'A hand that comes late grabs at the key, and that note is too loud. Set off early instead. The arm carries the hand sideways, close to the keys, and lets the finger down softly. Is the first note after a move as soft as the others?', show: { keys: { r: [[65, 4], [67, 4]] }, from: 60, to: 72 } },
    ],
    mistakes: [
      { mistake: 'Finger 5 plays every G.', notice: 'In bar 2 of Twinkle you have no finger left for the A.', fix: 'Say “four” out loud when the first G comes. In bar 5 the G has a 5 again, because no A follows there. The same key can have different fingers.' },
      { mistake: 'The finger moves, but the hand does not.', notice: 'In Twinkle your little finger reaches for the A. The hand bends outwards at the wrist, and the arm has stayed where it was.', fix: 'Take the arm along until the thumb lies over D and the little finger over A. Now all five fingers lie over five keys side by side, and the hand is straight again. Stop there once and look.', show: { art: 'piano-reach' } },
      { mistake: 'You stop before the move.', notice: 'In Twinkle you are in time until “star”, and the next bar comes late.', fix: 'Play only the long G and the first F, five times. Then bars 2 and 3. Then the whole line.' },
      { mistake: 'You sit too close.', notice: 'Your elbows are behind your ribs, and your hands have no room to go sideways.', fix: 'Sit tall and stretch your arms, without leaning, until your knuckles touch the wood behind the keys. Are the arms almost straight? If they are bent, move the bench back. When you play, your elbows are a little in front of you.', show: { art: 'piano-near' } },
    ],
    drills: [
      { name: 'Up and back again', how: 'Bars from the beginning of Twinkle. The hand goes up one key for the first G, and down again for the first F in bar 3.', goal: 'Bars 1 to 4 clean at 84', kind: 'loop', song: { id: 'tw', view: 'tune', level: 1, tempos: [60, 84], how: '' }, bars: 2, within: [1, 4], from: 60, target: 84 },
      { name: 'Oh! Susanna, the middle', how: 'In bar 9 finger 3 takes the F, so the little finger gets the A in bar 10. In bar 11 the hand comes back: finger 2 on E, thumb on C.', goal: 'Bars 9 to 12 clean at 76', kind: 'loop', song: { id: 'os', view: 'tune', level: 1, tempos: [56, 76], how: '' }, bars: 2, within: [9, 12], from: 56, target: 76 },
      { name: 'Which key is it?', how: 'Start from the nearest note you know: middle C, the G above it, or the next C. A is one white key above G. B is one key below the upper C.', goal: 'Nine of ten', kind: 'find', keys: [60, 64, 67, 69, 71, 72] },
    ],
    // The Can-can is only the second half of its theme here. The first half runs down a whole scale, so the whole dance comes in step 11.
    songs: [
      { id: 'tw', view: 'tune', level: 1, tempos: [66, 80, 92], loop: [1, 4], how: 'There are only four moves: up in bars 1 and 9, down in bars 3 and 11. In bars 5 to 8 the hand lies still, from C to G. Keep counting while it moves. After Play, a ring shows where the hand goes next.' },
      { id: 'os', view: 'tune', level: 1, tempos: [66, 80], loop: [8, 11], how: 'It starts with two quick notes on beat 4. Bar 8 is one long C for the thumb. While it sounds, find the F for bar 9 with finger 3.' },
      { id: 'fj', view: 'tune', level: 1, tempos: [72, 88], loop: [4, 7], how: 'The whole song this time. In bar 5 finger 4 takes the G, so that 5 gets the A. In bar 7 finger 4 is on C, and the thumb plays the G below.' },
      { id: 'tw', view: 'tune', level: 2, tempos: [56, 66, 76], loop: [2, 4], how: 'Now the right hand moves and the left one stays: C with 5, F with 2, G with 1. Low notes come on 1 and on 3, and in bars 1 and 9 only on 1.' },
      { id: 'cc', view: 'tune', level: 1, bars: [9, 16], tempos: [66, 80, 96], loop: [2, 5], how: 'The second half. Step 11 brings the rest. The hand moves twice, each time when a key comes again: G with 5, then 4, in bar 3, and D with 1, then 2, in bar 5. Is the second G as soft as the first?' },
      { id: 'sg', view: 'tune', level: 1, tempos: [72, 88, 104], loop: [5, 8], how: 'Your hand lies on D to A, and finger 4 begins on G. Only the thumb goes down, for the C in bars 8, 16 and 24, and back in the rest after it. The tune comes three times, each time with another rhythm.' },
    ],
    enough: ['Did you play Twinkle once from start to end, at 66 or faster, without stopping at a move?'],
    fun: 'Play the first line of Twinkle from another place: start with your thumb on the G above middle C. Find it by ear. You need only white keys.',
    rhythms: ['1 1 1 1 | 1 1 2', '1 1 1.5 0.5 | 1 1 1.5 0.5', '1 0.5 0.5 1 1 | 1 1 2'],
    reads: [
      { kind: 'read', starts: [67, 69, 72], rhythm: '1 1 1 1 | 2 2' },
      { kind: 'read', hand: 'l', starts: [48, 53], rhythm: '1 1 1 1 | 2 2' },
    ],
    sessions: 7,
    turn: 1,
    from: [
      ['Bruce Berr', 'https://pianoinspires.com/from-the-archives-how-do-you-teach-students-to-plan-fingering/'],
      ['Randall Faber', 'https://pianoadventures.com/blog/2016/02/02/synergy-at-the-primer-level/'],
      ['Golandsky Institute', 'https://www.golandskyinstitute.org/resources/'],
    ],
  },
  {
    id: 'c-and-g7',
    stage: 'Beginner',
    title: 'Two notes: C and G7',
    goal: 'You can play C and G7 with two notes in the left hand, softly, under a tune you know.',
    cue: 'Two keys, one sound',
    chords: ['C', 'G7'],
    check: {
      task: 'Left hand, two notes for each chord: change between C and G7 for one minute and count the changes. Then play bars 1 to 4 of Ode to Joy with both hands.',
      tools: [{ kind: 'changes', pairs: [['C', 'G7']], target: 30, enough: 20, hand: 'l', notes: 2 }, once('oj', 3, [1, 4], 66, 'Now bars 1 to 4 of Ode to Joy with both hands, with two notes for each chord.')],
      items: [
        { ask: 'Did you count 30 or more changes with C and G7?', card: 1 },
        { ask: 'Did the two notes of each chord sound at the same moment?', fix: 0, alone: ODE },
        { drill: 1, ask: 'Was the tune louder than the chords all the time?', fix: 1, alone: ODE },
        { drill: 1, ask: 'Did G7 come exactly on the 1 of bar 2 and bar 4?', card: 3, alone: ODE },
      ],
    },
    begin: 2,
    points: [
      { title: 'C: two notes you know', text: 'A chord is several notes that sound together. Put finger 5 on the C below middle C and your thumb on G. So far you have played them one at a time. Play both together: this is C. The other three fingers rest on their keys.', show: { keys: { l: [[48, 5], [55, 1]] } } },
      { title: 'G7: F and G', text: 'G7 is said “G seven”. The thumb plays G again. The little finger comes up, and finger 2 plays F. The two keys are neighbours, so it sounds a little rough. That is right: it makes you want to hear C again.', show: { keys: { l: [[53, 2], [55, 1]] } } },
      { title: 'Two keys, one movement', text: 'Lay both fingers on their keys first. Then let the arm sink until the keys are down, and stop pushing. The arm does the work, so both notes come together. The picture shows three keys. For you it is two of them, for now.', show: { art: 'piano-chord-good' } },
      { title: 'Move on 4, play on 1', text: 'On beat 4, lift your hand from the old chord and lay your fingers on the new keys without a sound. On 1 they only have to go down. The right hand plays on. Try it here, from C to G7.', show: { staff: { r: 'E4:1,3 E4:1 F4:1 G4:1 | G4:1 F4:1 E4:1 D4:1', l: 'C3+G3:3,5-1 -:1 | F3+G3:4,2-1' } } },
      { title: 'Letters above the notes', text: 'In your songs the name of the chord stands above the staff. It is valid until the next name. Bars 8 to 11 of Ode to Joy have two names each: G7 on 1, C on 3. Play bars 9 and 10 like that.', show: { staff: { r: 'D4:1,2 D4:1 E4:1 C4:1 | D4:1 E4:0.5 F4:0.5 E4:1 C4:1', l: 'F3+G3:2,2-1 C3+G3:2,5-1 | F3+G3:2,2-1 C3+G3:2,5-1', chords: ['G7 C', 'G7 C'] } } },
    ],
    mistakes: [
      { mistake: 'The two notes come one after the other.', notice: 'You hear two sounds close together, not one. Often the thumb is first.', fix: 'Touch both keys, wait a moment, then sink. If one note is always late, listen for that one.', show: { keys: { l: [[48, 5], [55, 1]] } } },
      { mistake: 'With two notes the left hand gets louder.', notice: 'You have to search for the tune under the chords.', fix: 'Play a chord so softly that one of its notes fails to sound. Then add just a little weight. That is the right amount. The right hand plays as before.' },
      { mistake: 'The hand stays stiff after the chord.', notice: 'The chord sounds already, but your thumb still pushes and the wrist feels locked.', fix: 'Keep the keys down and let your wrist go a little up and down. If it moves easily, you hold with just enough weight. Do this on every C for a while.', show: { art: 'piano-rest' } },
    ],
    drills: [
      { name: 'One minute of changes', how: 'Left hand alone. The thumb plays G every time, and only finger 5 and finger 2 take turns. From C to G7 is one change, and back to C is the next. Count them for one minute. Rest a little, then do a second minute.', goal: '24 changes in a minute', kind: 'changes', pairs: [['C', 'G7']], target: 24, hand: 'l', notes: 2 },
      { name: 'A chord on every 1', how: 'The beginning of Ode to Joy: C in bar 1, G7 in bar 2, then C and G7 again. If you miss a chord, let it go and be there for the next 1.', goal: 'Bars 1 to 4 clean at 72', kind: 'loop', song: { id: 'oj', view: 'tune', level: 3, tempos: [52, 72], how: '' }, bars: 2, within: [1, 4], from: 52, target: 72 },
      { name: 'Two chords in one bar', how: 'G7 on 1, C on 3. In bars 10 and 11 the right hand has two quick notes just before the C chord. In bar 12 the left hand rests for two beats and then plays only the G.', goal: 'Bars 9 to 12 clean at 60', kind: 'loop', song: { id: 'oj', view: 'tune', level: 3, tempos: [44, 60], how: '' }, bars: 2, within: [9, 12], from: 44, target: 60 },
    ],
    songs: [
      { id: 'fj', view: 'tune', level: 3, tempos: [66, 80], loop: [4, 7], how: 'Here the left hand never changes: C on every 1, eight times. So you can listen to it closely. Do both notes come together each time?' },
      { id: 'oj', view: 'tune', level: 3, bars: [1, 8], tempos: [56, 66, 76], loop: [5, 8], how: 'The first half. In bars 1 to 7 there is one chord in each bar, C and G7 in turn. Only bar 8 has two. Listen to the tune while you play, not to the chords.' },
      { id: 'bd', view: 'tune', level: 3, bars: [1, 4], tempos: [54, 64], how: 'The first line of a hymn, on four keys with fingers 1 to 4: the B just below middle C, then C, D and E. Play it alone first, then with C, G7, G7, C. In bar 3 only the A lies between your thumbs.' },
      { id: 'oj', view: 'tune', level: 3, tempos: [56, 66, 76], loop: [9, 12], how: 'Bars 13 to 16 are the same as bars 5 to 8, so the real work is in bars 9 to 12. Listen to the tune while you play, not to the chords.' },
    ],
    enough: ['Did you count 20 or more changes with C and G7?', 'Did you play Ode to Joy with chords once from start to end, even slowly?'],
    note: 'Soft chords matter more than fast changes.',
    fun: 'Hold C with your left hand and make up a tune with the right one, on the keys C to G. Change to G7 when you like. End on C.',
    rhythms: ['1 1 1 1 | 1.5 0.5 2', '1 0.5 0.5 1 1 | 1 1 2', '1.5 0.5 0.5 0.5 0.5 0.5 | 1 2 0.5 0.5'],
    reads: [
      { kind: 'read', starts: [60, 67], rhythm: '1 1 2 | 2 2' },
      { kind: 'read', hand: 'l', starts: [48, 55], rhythm: '1 1 2 | 4' },
    ],
    sessions: 8,
    from: [
      ['Randall Faber', 'https://pianoadventures.com/blog/2016/01/30/level-2b-the-power-of-primary-chords/'],
      ['Dorrough and Ellis', 'https://pianoinspires.com/wp-content/uploads/ninja-forms/131/Dorrough-Davis-Chart-Your-Course-Creative-Classroom-Activities-for-Teaching-Lead-Sheets-and-Chord-Charts.pdf'],
      ['Tim Topham', 'https://topmusic.co/using-ghosting-to-balance-the-hands/'],
    ],
  },
  {
    id: 'f-chord',
    stage: 'Beginner',
    title: 'F, the third chord',
    goal: 'You can play C, F and G7 with two notes, and When the Saints with both hands.',
    cue: 'For F the thumb goes up',
    chords: ['F'],
    check: {
      task: 'Left hand, two notes for each chord. One minute of C and F, then one minute of F and G7. Count the changes. Then play bars 8 to 12 of Oh! Susanna with both hands.',
      tools: [{ kind: 'changes', pairs: [['C', 'F'], ['F', 'G7']], target: 28, enough: 18, hand: 'l', notes: 2 }, once('os', 3, [8, 12], 68, 'Now bars 8 to 12 of Oh! Susanna with both hands, with two notes for each chord.')],
      items: [
        { ask: 'Did you count 28 or more changes with C and F?', card: 1 },
        { ask: 'Did you count 28 or more changes with F and G7?', card: 2 },
        { drill: 1, ask: 'Did F come on the 1 of bar 9, together with “Oh”?', fix: 1, alone: SUSANNA },
        { ask: 'Did F sound smooth every time, and never rough like G7?', fix: 0, alone: SUSANNA },
      ],
    },
    begin: 3,
    points: [
      { title: 'F: finger 2 and the thumb', text: 'F is the note F with finger 2 and A with the thumb. You know the first one from G7. The A is one white key above G. Play G7, then F: the rough sound is gone.', show: { keys: { l: [[53, 2], [57, 1]] } } },
      { title: 'From C to F', text: 'While you play C, finger 2 already lies over F. So the hand does not jump. The little finger comes up, finger 2 goes down where it is, and the thumb reaches one key further, from G to A.', show: { staff: { l: 'C3+G3:4,5-1 | F3+A3:4,2-1 | C3+G3:4,5-1' } } },
      { title: 'From F to G7', text: 'This is the smallest change of all. Finger 2 plays F again, and the thumb comes back from A to G. Play the four bars, and say out loud what the thumb does: up for F, back for G7.', show: { staff: { l: 'C3+G3:4,5-1 | F3+A3:4,2-1 | F3+G3:4,2-1 | C3+G3:4,5-1' } } },
      { title: 'Hear the change coming', text: 'Play these two bars, bars 8 and 9 of Oh! Susanna, but stay on C with your left hand. At “Oh! Susanna” it does not fit. Now play F there, and it does. Your ear can tell you that a new chord is needed.', show: { staff: { r: 'C4:4,1 | F4:2,3 F4:2', l: 'C3+G3:4,5-1 | F3+A3:4,2-1' } } },
      { title: 'Three chords, very many songs', text: 'C is home, F goes away from it, and G7 leads back. Hundreds of songs need no more than that. Twinkle, Oh! Susanna, When the Saints and Blott en dag are four of them, and all four come in this step.', show: { staff: { l: 'C3+G3:2,5-1 F3+A3:2,2-1 | F3+G3:2,2-1 C3+G3:2,5-1' } } },
    ],
    mistakes: [
      { mistake: 'The thumb stays on G when F comes.', notice: 'Your F sounds rough. You are playing F and G, and that is G7.', fix: 'Rest finger 2 on F and play only with the thumb: G, A, G, A, ten times. Then play both chords again.', show: { keys: { l: [[53, 2], [57, 1]] } } },
      { mistake: 'The tune stops until the left hand is ready.', notice: 'There is a gap before the 1 whenever the chord changes.', fix: 'In Oh! Susanna, hold the long note in bar 8 and lay the left hand on F during beats 3 and 4. Then play both hands on the 1 of bar 9 and stop. Five times.' },
      { mistake: 'The left hand follows the tune.', notice: 'In bar 11 of Oh! Susanna it plays G7, because the tune begins with a G.', fix: 'Say the chords of bars 9 to 12 without playing: F, F, C, G7. Then play the left hand alone, then both.' },
    ],
    drills: [
      { name: 'Two pairs with F', how: 'One minute of C and F, then one minute of F and G7. For C and F, watch the thumb. For F and G7, finger 2 stays over its key.', goal: '22 changes with each pair', kind: 'changes', pairs: [['C', 'F'], ['F', 'G7']], target: 22, hand: 'l', notes: 2 },
      { name: 'Oh! Susanna, both hands', how: 'F in bars 9 and 10, C in bar 11, G7 in bar 12. You begin with bars 8 and 9. In bar 11 the tune begins with a G, but the left hand is on C already. Both are right.', goal: 'Bars 8 to 12 clean at 72', kind: 'loop', song: { id: 'os', view: 'tune', level: 3, tempos: [52, 72], how: '' }, bars: 2, within: [8, 12], from: 52, target: 72 },
      { name: 'Blott en dag, the third line', how: 'Bars 9 to 12 with both hands: C, F, G7, C. At the end of bar 10, after a long note, your right thumb goes down to D. From F to G7 finger 2 of the left hand stays, and only the thumb moves.', goal: 'Bars 9 to 12 clean at 60', kind: 'loop', song: { id: 'bd', view: 'tune', level: 3, tempos: [44, 60], how: '' }, bars: 2, within: [9, 12], from: 44, target: 60 },
    ],
    // Blott en dag waits for the last card, and then it comes on the evening of its own exercise. In the second round the songs come in
    // the order of this list, so in the second place it comes once more before the step is over.
    songs: [
      { id: 'sa', view: 'tune', level: 3, tempos: [72, 84, 100], loop: [10, 13], how: 'Both hands know this song. Now every low note gets a second one. In bars 2, 4, 8 and 12 the tune is silent on 1, and the left hand plays there alone. F comes once, for two bars: 11 and 12.' },
      { id: 'bd', view: 'tune', level: 3, after: 5, tempos: [54, 64], loop: [9, 12], how: 'Bars 5 to 7 and 13 to 15 repeat 1 to 3. The hand moves after the long notes in bars 8, 10 and 12. In bar 9 it opens for high C. In bar 12 finger 4 takes over the E from finger 2.' },
      { id: 'os', view: 'tune', level: 3, tempos: [60, 72], loop: [8, 11], how: 'One chord in each bar, except bars 7 and 15: C on 1, G7 on 3. F lasts for two bars, 9 and 10, just where you sing “Oh! Susanna”.' },
      { id: 'tw', view: 'tune', level: 3, tempos: [52, 62, 72], loop: [2, 4], how: 'Two chords in nearly every bar, on 1 and on 3. Play the left hand of bars 2 to 4 alone first: F C, F C, G7 C. Then add the tune.' },
      { id: 'tb', view: 'chords', level: 3, hand: 'l', tempos: [66, 74], how: 'One deep note in each bar, the app plays the chords. After a few rounds look away from the page, and listen for the bars that leave C.' },
    ],
    enough: ['Did you count 18 or more changes with C and F?', 'Did you play When the Saints with chords once from start to end without stopping?'],
    note: 'A chord that comes late is no reason to stop.',
    fun: 'Left hand: C, F, G7, C, four slow beats each, round and round. Hum anything that fits.',
    rhythms: ['2 2 | 1 3', '2 2 | 1 2 1', '1.5 0.5 0.5 0.5 0.5 0.5 | 1 2 0.5 0.5'],
    reads: [
      { kind: 'read', starts: [60, 65, 67], rhythm: '1 1 1 1 | 2 2' },
      { kind: 'read', hand: 'l', starts: [48, 53, 55], rhythm: '2 2 | 1 1 2' },
    ],
    sessions: 7,
    turn: 1,
    from: [
      ['Faber, Adult Piano Adventures', 'https://pianoadventures.com/qr/ff1302/'],
      ['Dorrough and Ellis', 'https://pianoinspires.com/wp-content/uploads/ninja-forms/131/Dorrough-Davis-Chart-Your-Course-Creative-Classroom-Activities-for-Teaching-Lead-Sheets-and-Chord-Charts.pdf'],
    ],
  },
  {
    id: 'three-beats',
    stage: 'Beginner',
    title: 'Three beats in a bar',
    goal: 'You can play My Bonnie and Amazing Grace with both hands and feel the three beats.',
    cue: 'ONE, two, three',
    chords: [],
    check: {
      task: 'Play bars 1 to 8 of My Bonnie with both hands, with one low note in each bar. Count to three in your head all the way.',
      tools: [once('bon', 2, [1, 8], 80)],
      items: [
        { ask: 'Were you still in time with the app in bar 8?', fix: 1, alone: BONNIE },
        { ask: 'Did every low note last for all three beats?', fix: 2, alone: BONNIE },
        { ask: 'Did “My”, the last note of bar 4, come in time?', fix: 0, alone: BONNIE },
        { ask: 'Did the first note come alone, and the first low note with “Bon-”?', card: 1, alone: BONNIE },
      ],
    },
    begin: 2,
    points: [
      { title: 'ONE, two, three', text: 'The 3 at the start of the staff says that every bar has three beats. The left hand plays on 1 and holds the key through 2 and 3. Say it out loud: ONE two three. The 1 is a little heavier, the other two are light.', show: { staff: { r: 'E5:1,5 D5:1,4 C5:1,3 | D5:1,4 C5:1,3 A4:1,2', l: 'C3:3,5 | F3:3,2', beats: 3, words: ['ONE', 'two', 'three', 'ONE', 'two', 'three'] } } },
      { title: 'It begins on 3', text: 'The song begins “My Bonnie”, and the weight is on “Bon-”. So “My” comes on 3, before the first full bar. Count “one, two” and play. The left hand waits for the 1. Amazing Grace begins in the same way.', show: { staff: { r: '-:2 G4:1,1 | E5:1,5 D5:1,4 C5:1,3', l: '-:3 | C3:3,5', beats: 3, words: ['My', 'Bon-', 'nie', 'lies'] } } },
      { title: 'A rest is time to move', text: 'In bar 3 of My Bonnie the thumb plays G and then E, two keys down. In bar 4 the tune is silent for two beats. Use them: take the thumb back to G and let it wait. On beat 3 it only has to go down.', show: { staff: { r: 'G4:1,1 E4:2,1 | -:2 G4:1,1', beats: 3, words: ['o-', 'cean.', 'back to G', 'My'], rests: true } } },
      { title: 'A note that fills the bar', text: 'The low notes are hollow, with a stem and a dot. Without the dot they last two beats. The dot makes it three, a whole bar. Play these four bars and count aloud. Each key stays down until just before the next 1.', show: { staff: { l: 'C3:3,5 | F3:3,2 | G3:3,1 | C3:3,5', beats: 3 } } },
      { title: 'Listen until the note ends', text: 'A piano note fades from the moment you play it. In bar 2 of Amazing Grace, “grace” lasts two beats. Listen to it all the way, then play “how” only as loud as what is left. So a slow tune holds together.', show: { staff: { r: 'E5:2,5 D5:1,4 | C5:2,3 A4:1,2', beats: 3, words: ['grace', 'how', 'sweet', 'the'] } } },
    ],
    mistakes: [
      { mistake: 'Beat 3 is late, because the hand has to move.', notice: 'In My Bonnie the “My” at the end of bar 4 comes late, and so does the “Bon-” after it.', fix: 'Take only the last note of bar 4 and the first one of bar 5: G with the thumb, E with finger 5. Play them five times, then bars 4 and 5, then bars 3 to 5.' },
      { mistake: 'A fourth beat gets in.', notice: 'After a long note the app is one beat ahead of you.', fix: 'Leave the tune out. Play the low C on every 1 and say ONE two three, eight times without a break. Then add the right hand again.' },
      { mistake: 'The left hand lets go on 2.', notice: 'On beats 2 and 3 you hear only the tune.', fix: 'Say “play, hold, hold” instead of the numbers. On 3, look at your left hand once: is the key still down?' },
    ],
    drills: [
      { name: 'Low notes in three', how: 'The left hand plays C, F, C, C, one in each bar. Bar 3 is the hard one: the left hand comes back from F to C, and right after it the right thumb goes down to E.', goal: 'Bars 1 to 4 clean at 76', kind: 'loop', song: { id: 'bon', view: 'tune', level: 2, tempos: [56, 76], how: '' }, bars: 2, within: [1, 4], from: 56, target: 76 },
      { name: 'Echo in three', how: 'The rhythms of this step, on one key. Make the first note of every bar a little heavier than the rest. Then you always know where the 1 is.', goal: 'Every rhythm right on the second try', kind: 'echo', rhythms: ['1 1 1 | 3', '2 1 | 2 1', '3 | 2 1', '2 0.5 0.5 | 2 1'], tempo: 76 },
      { name: 'Chords in three', how: 'The beginning of the chorus of My Bonnie: C, C, F, G7, two notes on each 1. In bar 18 the right hand moves one key up, and finger 3 takes high C. From F to G7 only the left thumb moves, from A to G.', goal: 'Bars 17 to 20 clean at 72', kind: 'loop', song: { id: 'bon', view: 'tune', level: 3, tempos: [52, 72], how: '' }, bars: 4, within: [17, 20], from: 52, target: 72 },
    ],
    // After the verse with one low note comes the chorus with two, and not the verse once more: its long notes leave room for the first
    // chords in three, and then the whole song is known for step 17. The lullaby comes in without work for the left hand.
    songs: [
      { id: 'bon', view: 'tune', level: 2, bars: [1, 16], tempos: [66, 80, 96], loop: [2, 5], how: 'The low note is C in most bars. F comes in bars 2, 10 and 13, G in bars 7, 8 and 14. Your right hand begins with the thumb on the G above middle C, and finger 5 takes the high E.' },
      { id: 'ag', view: 'tune', level: 2, tempos: [56, 66, 72], loop: [5, 8], how: 'The hand moves in bars 5, 6, 10 and 13. The finger numbers show where to. In bar 8 the left hand plays the 1 alone, and “I” comes on 3. Bars 5 to 8 are a good place to begin.' },
      { id: 'bon', view: 'tune', level: 3, bars: [17, 32], tempos: [66, 80], loop: [3, 6], how: 'The chorus, with two low notes on each 1, as soft as the single note was. Half of the bars have one long note in the right hand, so there is time to look ahead. F comes twice, with the second “bring” of a line.' },
      { id: 'bra', view: 'tune', level: 5, hand: 'r', tempos: [60, 72], loop: [8, 10], how: 'You play only the tune, and the app plays the left hand. Begin with an open hand: thumb on E, finger 5 on high C. In bars 8 and 12 the thumb plays middle C twice, and then finger 5 takes high C.' },
    ],
    enough: ['Did you play the verse of My Bonnie with low notes from start to end without losing the count?'],
    note: 'Slow songs may stay slow.',
    fun: 'A small waltz: low C with the left hand on 1, E and G with the right on 2 and 3. Then low G, with F and G above it.',
    rhythms: ['1 1 1 | 3', '2 0.5 0.5 | 2 1', '3 | 2 1', '1 1 1 | 1 1 1'],
    reads: [
      { kind: 'read', starts: [67, 72], rhythm: '1 1 1 | 3' },
      { kind: 'read', starts: [67, 72], rhythm: '2 1 | 3' },
    ],
    sessions: 7,
    turn: 2,
    from: [
      ['Marilyn White Lowe', 'https://www.musical-u.com/learn/mind-before-fingers-with-marilyn-white-lowe-music-moves-for-piano/'],
      ['Craig Sale on Frances Clark', 'https://pianoinspires.com/mp-files/fpp-session-1-lecture-1-transcript.pdf/'],
    ],
  },
];
