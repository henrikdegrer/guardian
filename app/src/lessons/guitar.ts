// The road for the guitar: 20 steps from the first note to a bass note that walks. The order, the words and the exercises are our own.
// The ideas behind them come from the teachers and pages that every step names. See docs/TEACHING.md.
import type { CheckItem, Step } from './types';

/** Strums, one mark for every half beat, or in 6/8 for every beat. */
const EVERY = 'D-D-D-D-';
const EVEN = 'DUDUDUDU';
const GAP = 'D-DU-UDU';
const EASY = 'D-DUD-DU';
const WALTZ = 'D-DUDU';
const SIX = 'D--D--';
/** The strum with a gap, with a muted stroke in place of the strokes down on beats 2 and 4. */
const MUTED = 'D-XU-UXU';
/** Only between the beats. */
const BETWEEN = '-D-D-D-D';
/** The bass string of the chord, then a strum: in four and in three. */
const BASS = 'B-D-B-D-';
const BASS3 = 'B-D-D-';
/** G with four fingers, the shape that shares two of them with Cadd9, Em7 and the rest. */
const G4 = { G: 'G 1-2-3-4' };

/** A text to read out loud while the strum goes on. */
const BREAD = 'On Sunday mornings my neighbour bakes bread, and the whole staircase smells of it. By nine o’clock two loaves stand in the window to cool. The first one goes to whoever rings the bell. I have learned to be quick.';

/** What to do for a question that comes back alone, where several questions of a step need the same. */
const CHANGE_ON_1: CheckItem['alone'] = { task: 'Take Em and D6/9, or two other chords you know. One strum on each 1 and a new chord in every bar, for one minute.', tools: [{ kind: 'click', beats: 4, tempo: 82 }] };
const RING_E: CheckItem['alone'] = { task: 'Play E and pick its six strings one by one. Take your hand off and do it again, five times.', tools: [{ kind: 'strings', chords: ['E'] }] };
const LET_RING: CheckItem['alone'] = { task: 'Play E, strum once and let it ring.', tools: [] };
const EVERY_BEAT: CheckItem['alone'] = { task: 'Take two chords you know well. Strum down on every beat and change in every bar, for one minute. The click falls silent for two bars out of four. Keep going.', tools: [{ kind: 'click', beats: 4, tempo: 82, click: 'drop' }] };
const ODE: CheckItem['alone'] = { task: 'Play bars 1 to 8 of Ode to Joy once.', tools: [{ kind: 'loop', song: { id: 'oj', view: 'tune', level: 2, tempos: [72], how: '' }, bars: 8, within: [1, 8], from: 72, target: 72 }] };
const DOWN_UP: CheckItem['alone'] = { task: 'Hold Em and strum down and up for one minute. The click goes twice as fast, so every strum has its own.', tools: [{ kind: 'strum', marks: EVEN, beats: 4, chords: ['Em'], from: 80, target: 80, click: 'double' }] };
const CHORUS: CheckItem['alone'] = { task: 'Play the chorus of Country Roads for one minute, down and up.', tools: [{ kind: 'song', song: { id: 'cr', view: 'chords', part: 'Chorus', strum: EVEN, tempos: [74], how: '' }, minutes: 1 }] };
const WITH_CHANGES: CheckItem['alone'] = { task: 'Play the strum for one minute and change between G and C in every bar. The click falls silent for two bars out of four.', tools: [{ kind: 'strum', marks: GAP, beats: 4, chords: ['G', 'C'], from: 80, target: 80, click: 'drop' }] };
const SAILOR: CheckItem['alone'] = { task: 'Play the tune of Drunken Sailor twice. Strokes down on the beats, strokes up in between. Every quick note has its own click.', tools: [{ kind: 'song', song: { id: 'ds', view: 'tune', level: 2, tempos: [88], how: '' }, minutes: 1, click: 'double' }] };
const BY_HEART: CheckItem['alone'] = { task: 'Play one of your songs from start to end without the chart.', tools: [] };

export const steps: Step[] = [
  {
    id: 'sit-and-tune',
    stage: 'Foundations',
    title: 'Sitting, tuning, first notes',
    goal: 'You can sit so that the guitar stays still, tune it, and play your first notes from tab.',
    cue: 'Let the guitar rest',
    chords: [],
    check: {
      task: 'Check the tuning again: does every string still have its right note? Sit ready to play, take your left hand off the neck and count slowly to ten. Look down at the neck. Then play the note in the picture.',
      show: { note: [2, 3] },
      tools: [],
      items: [
        { ask: 'Did all six strings have their right note within about two minutes?', card: 2, alone: { task: 'Do the tuning of all six strings and look at the clock.', tools: [] } },
        { ask: 'With your left hand off the neck, did the guitar stay still and your shoulders down?', fix: 0, alone: { task: 'Sit ready to play, take your left hand off the neck and count slowly to ten.', tools: [] } },
        { ask: 'When you look down, do you see the edge of the neck and not its whole front?', fix: 1, alone: { task: 'Sit ready to play and look down at the neck.', tools: [] } },
        { ask: 'Did you play the note straight away: string 2, fret 3?', card: 3, alone: { task: 'Find string 2, fret 3, and pick it.', tools: [] } },
      ],
    },
    points: [
      { title: 'The guitar holds itself', text: 'Sit on a chair without arms. Rest the curve of the guitar on your right thigh and lay your right forearm over its body. The neck points slightly upwards. Your left hand stays free and never carries the guitar. The picture shows you as in a mirror.', show: { art: 'hold' } },
      { title: 'Keep it upright', text: 'Do not tip the guitar back to see your fingers. That bends your left wrist, and your fingers then touch strings they should leave alone. Keep the front of the guitar upright and look over the edge instead.', show: { art: 'tilt' } },
      { title: 'The right note first', text: 'From thick to thin: 6 is E, 5 A, 4 D, 3 G, 2 B and 1 E. Tap one to hear it, or use a tuner. Turn the peg of that string until yours sounds the same. Too high? Go below it and come up again.', show: { tune: true } },
      { title: 'Your first tab', text: 'A tab draws the six strings as lines, the thinnest on top. A number is a fret: the space between two metal strips, counted from the tuning pegs. 0 is an open string, no finger. Finger 1, your first finger, plays fret 1.', show: { sketch: 'first-tab' } },
    ],
    mistakes: [
      { mistake: 'The left hand carries the neck.', notice: 'You let go and the neck sinks.', fix: 'Pull the guitar closer to your stomach and let your right forearm rest on it with a little weight. With a heavy electric, wear the strap even when you sit.', show: { art: 'free' } },
      { mistake: 'The guitar is tipped back.', notice: 'Looking down, you see the whole front of the neck. In a mirror your left wrist is bent almost to a right angle.', fix: 'Set the guitar upright and bring your left elbow back to your side. Put the finger down first, then look.', show: { art: 'tilt' } },
    ],
    drills: [
      { name: 'Let go', how: 'Sit ready to play. Take your left hand off the neck, shake it out, count to five, put it back and pluck string 3 with your thumb. Five times.', goal: 'Five times in a row nothing moves and your shoulders stay down.', kind: 'tries', show: { art: 'free' } },
    ],
    songs: [
      { id: 'bl', view: 'tune', level: 1, tempos: [62, 74], how: 'The app counts to four and plays a blues. The upright lines divide the music into bars. At the start of each bar you pluck one open string: 5 (A), 4 (D) or 6 (E). 62 is the speed. A smaller number is slower.' },
      {
        id: 'gn', view: 'tune', level: 1, loop: [5, 8], tempos: [60, 72, 84], how: 'Again only the first note of each bar, now on strings 3 (G) and 2 (B). Finger 2 plays fret\u00a02. In bar 6 finger 3 plays fret\u00a03, in bar 8 finger 1 plays fret\u00a01. After Play, a ring marks the next note.',
        carol: { id: 'jb', view: 'tune', level: 1, loop: [13, 16], tempos: [72, 84, 96], how: 'Again only the first note of each bar, now on string 2 (B) and string 3 (G). Finger 1 plays fret 1 and finger 2 plays fret 2. Near the end finger 3 plays fret 3 once. After Play, a ring marks the next note.' },
      },
    ],
    enough: ['Does the guitar stay still when your left hand lets go?', 'Can you do the tuning without help?'],
    note: 'Both come back at the start of every session.',
    fun: 'Brush your thumb down across all the open strings, once softly, once loud, and let them ring.',
    sessions: 2,
    from: [
      ['Justin Sandercoe', 'https://www.justinguitar.com/guitar-lessons/holding-the-guitar-b1-304'],
      ['Aaron Shearer Foundation', 'https://www.aaronshearerfoundation.org/classroom-guitar-teaching-tips/'],
      ['Tony Polecastro', 'https://tonypolecastro.com/wp-content/uploads/2024/05/Guitar-in-30-Days.pdf'],
    ],
  },
  {
    id: 'two-chords-one-song',
    stage: 'Foundations',
    title: 'Two chords, one song',
    goal: 'You can play A Horse with No Name with two easy chords and one strum in each bar.',
    cue: 'Strum on 1, then move',
    chords: ['Em', 'D6/9'],
    check: {
      task: 'Choose two chords you know, for example G and C, or Em and Am. Strum once, which means brush across the strings, on the first beat of each bar. Change in every bar, for one minute. You do not know two chords yet? Then take the lesson.',
      show: { chords: ['Em', 'Am'] },
      tools: [{ kind: 'click', beats: 4, tempo: 82 }],
      items: [
        { ask: 'Did your strum come on the first beat of every bar?', fix: 0, alone: CHANGE_ON_1 },
        { ask: 'Did you change without looking at a chord box?', card: 1, alone: CHANGE_ON_1 },
        { ask: 'Pick the strings of both chords one by one. Does each of them ring?', fix: 1, alone: { task: 'Play Em and pick its six strings one by one. Then do the same with D6/9.', tools: [{ kind: 'strings', chords: ['Em'] }, { kind: 'strings', chords: ['D6/9'] }] } },
        { ask: 'Did the pick stay in its place between thumb and finger?', card: 0, alone: CHANGE_ON_1 },
      ],
    },
    points: [
      { title: 'Hold the pick lightly', text: 'Lay the pick, a small plastic triangle, on the side of your first finger and put your thumb on top. Let only 5 to 8 millimetres show, and hold it lightly. Now brush it down across all six strings, from thick to thin. That is a strum.', show: { art: ['pick-1', 'pick-2', 'pick-good'] } },
      { title: 'Em and D6/9', text: 'A chord is several strings that sound together. The box shows the neck standing up, string 6 on the left. Dots are fingertips, numbers are fingers. Em, said E minor: fingers 2 and 3 at fret 2. For D6/9 they step apart, to strings 6 and 3.', show: { sketch: 'read-box' } },
      { title: 'Small steps', text: 'D6/9 is a hard name for an easy chord. Lift both fingers only a little and let them step apart at the same moment. Sore fingertips are normal in the first weeks. Pain in your wrist, hand or arm is not: stop and rest.', show: { chords: ['Em', 'D6/9'], way: true }, rare: 'D6/9' },
      { title: 'Strum on 1, then move', text: 'A beat is the pulse you tap your foot to. Here four beats make one bar. Strum on beat 1, then count 2, 3, 4 while your fingers move. Late? Keep counting and join in on the next 1.', show: { strum: [{ marks: 'D-------', beats: 4, chord: 'Em', notes: { 4: 'fingers move' } }, { marks: 'D-------', beats: 4, chord: 'D6/9' }] } },
    ],
    mistakes: [
      { mistake: 'You wait until the chord is perfect.', notice: 'The app is already in the next bar when you strum.', fix: 'Strum on 1 with whatever is there. Go down to 62 and count out loud.' },
      { mistake: 'A finger leans on the string next to it.', notice: 'One string only gives a dull thud.', fix: 'Set the guitar upright and curve the finger more, so that only its tip touches.', show: { art: 'tip' } },
      { mistake: 'You pinch the pick.', notice: 'The tips of your thumb and finger turn white, and the other fingers stick out stiffly.', fix: 'Loosen your grip until the pick almost falls. Then hold it just a little firmer than that.', show: { art: 'pick' } },
    ],
    drills: [
      { name: 'Step apart, step back', how: 'Strum Em, step apart, strum D6/9, step back, and so on. Count every change for one minute. Rest a little, then do a second minute.', goal: '20 changes in a minute', kind: 'changes', pairs: [['Em', 'D6/9']], target: 20 },
    ],
    songs: [
      { id: 'hn', view: 'chords', tempos: [62, 74, 82], how: 'Count 1, 2, 3, 4 and strum once on each 1. On the other three beats your fingers move.' },
      { id: 'oj', view: 'tune', level: 1, tempos: [72, 80], how: 'Only the first note of each bar, on string 1 (the thin E) and string 2 (B).' },
      {
        id: 'gn', view: 'tune', level: 1, loop: [5, 8], tempos: [84, 100, 120], how: 'The first note of each bar, in the end as fast as people sing it. In bars 6, 7 and 8 fingers 3, 2 and 1 take turns.',
        carol: { id: 'jb', view: 'tune', level: 1, loop: [13, 16], tempos: [108, 126, 144], how: 'Still only the first note of each bar, now nearly as fast as people sing it. The app plays the rest of the tune softly.' },
      },
    ],
    enough: ['Did you count 20 or more changes in a minute?', 'Did you play the song for two minutes without losing the count?'],
    note: 'A little buzz is fine. That is the next step.',
    fun: 'Film 30 seconds of A Horse with No Name with your phone. In the step “Five songs by heart” you watch it again.',
    sessions: 3,
    begin: 2,
    from: [
      ['Lauren Bateman', 'https://www.laurenbateman.com/course/'],
      ['Justin Sandercoe', 'https://www.justinguitar.com/guitar-lessons/bars-strumming-on-1-b1-111'],
      ['Steve Stine', 'https://guitarzoom.com/blog/easy-3-chord-songs-for-beginners'],
    ],
  },
  {
    id: 'light-clean-touch',
    stage: 'Foundations',
    title: 'A light, clean touch',
    goal: 'You can make every string of a chord ring without pressing hard.',
    cue: 'As light as it rings',
    chords: ['E'],
    check: {
      task: 'Play an E chord and pick its six strings one by one. Take your hand off, put it back on and pick them again. Do this five times.',
      tools: [{ kind: 'strings', chords: ['E'] }],
      items: [
        { ask: 'Did all six strings ring in at least four of the five tries?', fix: 1, alone: RING_E },
        { ask: 'Can you move your thumb a little while the chord rings?', card: 2, alone: LET_RING },
        { ask: 'Press a little less. Does the chord begin to buzz straight away?', card: 3, alone: LET_RING },
        { ask: 'Does your hand feel as fresh as before?', fix: 0, alone: RING_E },
      ],
    },
    points: [
      { title: 'E, one finger more', text: 'Hold Em and add finger 1 on string 3, fret 1. Now it is E. Strum both and listen: one finger turns a dark chord into a bright one. Dark chords are called minor, bright ones major. A small m means minor.', show: { chords: ['Em', 'E'], way: true } },
      { title: 'On the tip, near the wire', text: 'Stand on your fingertips, as if you held a ball, with short nails. Put each tip just behind the fret wire, the metal strip nearer the body of the guitar. There you need the least pressure. A flat finger mutes the string next to it.', show: { art: ['tip-good', 'wire-good'] } },
      { title: 'A quiet thumb', text: 'Rest the pad of your thumb on the back of the neck, roughly behind finger 2. Keep a small gap between your palm and the neck. The thumb is there to support, not to squeeze.', show: { art: 'thumb' } },
      { title: 'As light as it will ring', text: 'Press one note. Ease off slowly until it buzzes, then add just enough to make it clear again. That is all you need. Most players press much harder, and that tires the hand and slows every change.', show: { art: 'press' } },
    ],
    mistakes: [
      { mistake: 'You press too hard.', notice: 'White fingertips, deep grooves and a tired hand within one song. Or a chord sounds wrong although every open string has its right note.', fix: 'For a week, begin with one minute of this: press less until a note buzzes, then just enough to ring. If only one of your guitars is hard to press, ask a guitar shop to check how high its strings are.', show: { art: 'press' } },
      { mistake: 'One string stays dead, so you press everything harder.', notice: 'It is always the same string that thuds.', fix: 'Go through this order: nails short? Guitar upright? Finger curved? Close to the wire? Then move only the finger that causes it.', show: { art: 'wire' } },
    ],
    drills: [
      { name: 'Buzz and back', how: 'Put finger 1 on string 3, fret 5, and let it ring. Ease off until it buzzes and come back until it is clear, three times. The same with fingers 2, 3 and 4. Then play E and tap the strings that do not ring.', goal: 'All six strings of E in four of five tries', kind: 'strings', chords: ['E'] },
    ],
    songs: [
      { id: 'wt', view: 'chords', wide: true, mine: ['E'], tempos: [80, 104], how: 'You play only E, one strum when it comes. The app plays the faint chords, A and D. So you have three bars to put E down again.' },
      { id: 'sb', view: 'chords', mine: ['Em'], tempos: [84, 100], how: 'You play only Em, one strum on the first beat of bars 3 and 4. The app plays the faint chords.' },
      { id: 'hn', view: 'chords', tempos: [82, 90], how: 'One strum on each first beat. This time listen for all the strings, not for speed.' },
      {
        id: 'gn', view: 'tune', level: 2, bars: [1, 4], tempos: [60, 72], how: 'Every note, but only the first four bars, round and round. In bar 2 finger 2 plays the same note three times: press a little less each time, as long as it rings clear.',
        carol: { id: 'jb', view: 'tune', level: 2, bars: [1, 4], tempos: [60, 72], how: 'Now every note, but only the first four bars, round and round. Follow the tab with your eyes first, then play. Listen to each note: is it clear, does it buzz, or is it dull?' },
      },
      { id: 'au', view: 'tune', level: 1, tempos: [72, 84], how: 'The first note of each bar, on strings 1, 2 and 3. Press each one only as hard as it needs to ring.' },
    ],
    enough: ['Do all the strings of E ring in four of five tries?'],
    note: 'Sore fingertips are normal and fade after a few weeks. Pain in your wrist, hand or arm is not: stop, rest, and check how you sit.',
    sessions: 4,
    from: [
      ['Andy Crowley', 'https://www.andyguitar.co.uk/videos/4-steps-to-perfect-fretting-technique'],
      ['Justin Sandercoe', 'https://www.justinguitar.com/guitar-lessons/how-to-play-the-e-chord-b1-201'],
      ['Douglas Niedt', 'https://douglasniedt.com/lefthandrelaxedpart1.html'],
    ],
  },
  {
    id: 'steady-hand',
    stage: 'Foundations',
    title: 'The hand never stops',
    goal: 'You can strum down on every beat, loose and in time, and keep going when the chord changes.',
    cue: 'The hand never stops',
    chords: [],
    check: {
      task: 'Take two chords you know well. Strum down on every beat, four times in each bar, for one minute, and change in every bar. The click falls silent for two bars out of four. Keep going until it comes back.',
      show: { strum: [{ marks: EVERY, beats: 4 }] },
      tools: [{ kind: 'click', beats: 4, tempo: 82, click: 'drop' }],
      items: [
        { ask: 'Did your right hand keep going, also at every chord change?', card: 1, alone: EVERY_BEAT },
        { ask: 'Were you still together when the click came back, at least four times out of five?', card: 2, alone: EVERY_BEAT },
        { ask: 'Does your right forearm still feel soft?', fix: 1, alone: EVERY_BEAT },
      ],
    },
    points: [
      { title: 'Swing, do not push', text: 'Your forearm rests lightly on the edge of the guitar and swings from the elbow. Keep the wrist loose, like a slow, lazy wave. The hand drops through the strings and only brushes them. Do not try to be loud yet.', show: { art: 'strum' } },
      { title: 'Your hand is the clock', text: 'Go down on every beat and back up without touching the strings. Keep swinging even when a chord is late or wrong. A wrong chord is soon forgotten, but everybody notices a stop.', show: { strum: [{ marks: EVERY, beats: 4 }] } },
      { title: 'Count with the click', text: 'The steady tick is called a click or metronome. It marks the beats and never slows down. At 60 there is one beat each second. Count out loud. When you are right on it, you hardly hear it any more.', show: { strum: [{ marks: EVERY, beats: 4, notes: { 0: 'click', 2: 'click', 4: 'click', 6: 'click' } }] } },
    ],
    mistakes: [
      { mistake: 'The right hand waits for the left.', notice: 'At a chord change your strum freezes.', fix: 'Strum on 1, 2 and 3. On 4 let the hand swing past the strings while the left hand moves. Add beat 4 later.', show: { strum: [{ marks: 'D-D-D---', beats: 4, notes: { 6: 'change' } }] } },
      { mistake: 'The arm gets stiff.', notice: 'Your forearm is hard and the strum sounds hard and broken.', fix: 'Stop and let the arm hang for two breaths. Hold the pick more lightly and start again, softer.', show: { art: 'pick' } },
    ],
    drills: [
      { name: 'Swing and click', how: 'Left hand flat on the strings, so that they only click. Strum down on every beat for a minute. After a clean minute go up a little. In the last minute look out of the window.', goal: 'One minute at 80 without a stop', kind: 'strum', marks: EVERY, beats: 4, from: 60, target: 80 },
    ],
    songs: [
      { id: 'hn', view: 'chords', strum: 'D-D-D---', full: true, tempos: [60, 74, 82], how: 'Strum on 1, 2 and 3 and move on 4. When a chord is late, keep strumming.' },
      { id: 'zo', view: 'chords', strum: EVERY, mine: ['Em'], tempos: [66, 84], how: 'Play only Em: four strums in the first of every four bars. In the other three keep swinging above the strings. The app plays the faint chords.' },
      {
        id: 'sa', view: 'chords', strum: EVERY, mine: [], both: true, tempos: [72, 88], how: 'You are the drummer: left hand flat on the strings, one strum down on every beat. The app plays the chords and the tune. When the tune waits, go on.',
        carol: { id: 'ld', view: 'chords', strum: EVERY, mine: [], tempos: [66, 84], how: 'You are the drummer: left hand flat on the strings, one strum down on every beat. The app plays the chords, G and C. You learn them in steps 8 and 9.' },
      },
      { id: 'ds', view: 'tune', level: 1, tempos: [84, 96], how: 'The first note of each bar. Count the other three beats out loud.' },
      { id: 'bl', view: 'tune', level: 1, tempos: [82, 90], how: 'The open strings again, this time with the pick, each one right on the 1.' },
    ],
    enough: ['Did you strum on quiet strings for one minute at 80 without a stop?', 'Did you play a song for two minutes with three or four strums in each bar, without a stop?'],
    note: 'A missed chord is fine. A stop is not.',
    fun: 'Put on a song you love, on your phone. Left hand flat on the strings, one strum on every beat. You are in the band.',
    sessions: 3,
    from: [
      ['Justin Sandercoe', 'https://www.justinguitar.com/guitar-lessons/strumming-mechanics-b1-204'],
      ['Lauren Bateman', 'https://www.laurenbateman.com/strumming-lesson-for-beginners/'],
    ],
  },
  {
    id: 'one-finger-stays',
    stage: 'Foundations',
    title: 'One finger stays',
    goal: 'You can change between A, D and E while one finger keeps its string.',
    cue: 'One finger leads the way',
    chords: ['A', 'D', 'E5', 'A5'],
    check: {
      task: 'Change between A and D for one minute, one strum for each chord, and count the changes. Do the same with D and E. Then strum D ten times without looking at your right hand.',
      tools: [{ kind: 'changes', pairs: [['A', 'D'], ['D', 'E']], target: 30, enough: 20 }],
      first: 'First strum D ten times without looking at your right hand. Then answer.',
      items: [
        { ask: 'Did you count 30 or more changes with A and D, and 30 or more with D and E?', card: 2 },
        { ask: 'Did you change without looking at a chord box?', fix: 2, alone: { task: 'Change between A and D for one minute, then between D and E. Do not look at the boxes.', tools: [{ kind: 'changes', pairs: [['A', 'D'], ['D', 'E']], target: 30, enough: 20 }] } },
        { ask: 'Pick the strings one by one. Do all five ring in A, and all four in D?', fix: 1, alone: { task: 'Play A and pick strings 5 to 1 one by one. Then play D and pick strings 4 to 1.', tools: [{ kind: 'strings', chords: ['A'] }, { kind: 'strings', chords: ['D'] }] } },
        { ask: 'Did D sound clear, without the thick strings 5 and 6?', fix: 0, alone: { task: 'Strum D ten times without looking at your right hand.', tools: [] } },
      ],
    },
    points: [
      { title: 'A: three side by side', text: 'Finger 2 on string 4, finger 1 on string 3 and finger 3 on string 2, all at fret 2. Finger 1 ends up a little further from the wire. That is fine. Strum from string 5. You learned A with other fingers? Then keep it.', show: { either: ['A', 'A 1-2-3'] } },
      { title: 'D: a small triangle', text: 'Finger 1 on string 3 and finger 2 on string 1, both at fret 2. Finger 3 goes on string 2, fret 3. The triangle points towards the body of the guitar. Strum only the four thin strings.', show: { chords: ['D'] } },
      {
        title: 'The finger that stays',
        text: 'From A to D, finger 1 does not move at all, and finger 3 slides one fret along string 2. From A or D to E, finger 1 slides one fret towards the pegs. It never leaves string 3. The others follow.',
        show: { chords: ['A', 'D', 'E'], way: true },
        other: { 'A 1-2-3': 'From A to D, finger 3 stays on string 2 and slides one fret towards the body. From D to E, finger 1 stays on string 3 and slides one fret towards the pegs. Between A and E no finger stays, so lift them all and land together.' },
      },
      { title: 'Land together', text: 'When you know a shape, lift your fingers about a centimetre, hold the shape in the air, and put them all down at the same moment. That is what makes a change quick, not faster fingers.', show: { sketch: 'land' } },
      { title: 'Two fingers, big sound', text: 'On the electric, keep the two fingers of Em but strum only strings 6, 5 and 4. That is E5. Move both fingers one string over and start at string 5. That is A5. Only two different notes, and it already sounds like rock.', show: { chords: ['E5', 'A5'], way: true } },
    ],
    mistakes: [
      { mistake: 'The thick strings boom under D.', notice: 'There is a deep hum under the chord.', fix: 'Start the strum at string 4. Ten slow strums while you watch, then ten without looking.', show: { chords: ['D'] } },
      { mistake: 'String 1 is dead in D.', notice: 'The thinnest string only thuds.', fix: 'Finger 3 is leaning on it. Stand it on its tip and check that the guitar is upright.', show: { art: 'tip' } },
      { mistake: 'One finger always lands last.', notice: 'You can say which one it is.', fix: 'Let that finger lead for ten changes. Then land all of them together again.', show: { sketch: 'land' } },
    ],
    drills: [
      { name: 'Count the changes', how: 'Strum A, change, strum D, change back, and count every change for one minute. Then a minute with D and E, and one more with the slower pair.', goal: '30 with A and D. 20 is enough to go on.', kind: 'changes', pairs: [['A', 'D'], ['D', 'E']], target: 20 },
      { name: 'Four bars, round and round', how: 'The four bars of Wild Thing, one strum on each first beat. Five rounds are a set.', goal: 'Five clean rounds at 80', kind: 'loop', song: { id: 'wt', view: 'chords', wide: true, tempos: [60, 80], how: '' }, bars: 4, within: [1, 4], from: 60, target: 80 },
      { name: 'Hover and land', how: 'Hold the shape of D a centimetre above the strings. Put all the fingers down at the same moment and strum. Five times D, five times A, five times E.', goal: 'Four of five land together', kind: 'tries', show: { sketch: 'land' } },
    ],
    songs: [
      { id: 'wt', view: 'chords', wide: true, strum: EVERY, tempos: [72, 88, 104], how: 'One finger keeps its string in every change and leads the way. The full strum is four strokes down in each bar.' },
      { id: 'tb', view: 'chords', wide: true, strum: EVERY, tempos: [74], how: 'Each chord lasts at least two bars, so there is time. Think of the next shape before its bar comes.' },
      { id: 'wt', view: 'chords', wide: true, strum: EVERY, swap: { A: 'A5', E: 'E5' }, electric: true, tempos: [80, 104], how: 'The same song on the electric: A5 for A, E5 for E, and D as you know it.' },
      {
        id: 'os', view: 'chords', last: true, swap: { E7: 'E' }, loop: [7, 8], tempos: [52, 66, 80], how: 'One strum on each first beat. Only bars 7 and 15 have two chords, A and E. There E comes on beat 3: change while you count 2, then strum again.',
        carol: { id: 'uh', view: 'chords', last: true, swap: { E7: 'E' }, tempos: [52, 66, 80], how: 'One strum on each first beat. Bars 3, 7, 8 and 16 have two chords. There the second chord comes on beat 3: change while you count 2, then strum again.' },
      },
      { id: 'oj', view: 'tune', level: 2, bars: [1, 4], tempos: [60, 72], how: 'The first four bars, every note. Say string and fret before you play them.' },
      {
        id: 'gn', view: 'tune', level: 2, bars: [1, 8], loop: [5, 8], tempos: [72, 84], how: 'The first eight bars, every note. In bar 6 finger 3 plays fret 3, then finger 1 plays fret 1.',
        carol: { id: 'jb', view: 'tune', level: 2, bars: [1, 8], tempos: [72, 84], how: 'The first eight bars, every note.' },
      },
    ],
    enough: ['Did you count 20 or more changes with both pairs?', 'Did you play one song for two minutes without losing the count?'],
    note: 'Still below 20 after three weeks? Go on anyway.',
    sessions: 8,
    begin: 2,
    from: [
      ['Andy Crowley on power chords', 'https://www.andyguitar.co.uk/videos/lesson-1-easy-power-chords-e5-and-a5'],
      ['Justin Sandercoe', 'https://www.justinguitar.com/guitar-lessons/how-to-use-anchor-fingers-b1-109'],
      ['Andy Crowley on E and A', 'https://www.andyguitar.co.uk/online-lessons/03-changing-between-e-a-chords/'],
    ],
  },
  {
    id: 'tune-from-tab',
    stage: 'Foundations',
    title: 'A whole tune from tab',
    goal: 'You can play a whole tune from tab in time, with one finger for each fret.',
    cue: 'Eyes ahead, fingers down',
    chords: [],
    check: {
      task: 'Say string and fret of these four bars of Ode to Joy without playing. Bars 5 to 8 are the same, only the end is different. Then play all eight once at 72.',
      show: { tab: 'oj', bars: [1, 4] },
      tools: [{ kind: 'loop', song: { id: 'oj', view: 'tune', level: 2, tempos: [72], how: '' }, bars: 8, within: [1, 8], from: 72, target: 72 }],
      items: [
        { ask: 'Did you reach bar 8 without stopping?', fix: 0, alone: ODE },
        { ask: 'Were at most two notes wrong?', card: 1, alone: ODE },
        { ask: 'Did each note ring until the next one started?', fix: 1, alone: ODE },
        { ask: 'Was fret 1 always finger 1, and fret 3 always finger 3?', card: 0, alone: ODE },
      ],
    },
    points: [
      { title: 'One finger for each fret', text: 'Keep your left hand in one place. Finger 1 plays fret 1, finger 2 fret 2, finger 3 fret 3 and finger 4 fret 4. The fingers that rest stay close to the strings.', show: { sketch: 'frets' } },
      { title: 'Read before you play', text: 'Follow the tab with your eyes first. Say string and fret out loud: “string 3 open, string 3 open”. In bar 2: “string 3, fret 2”. The words or counts under the notes give you the rhythm. Then play it, slower than you think you need.', show: { tab: 'gn', bars: [1, 2], under: 'counts' } },
      { title: 'Small strokes down', text: 'Pick each note with a small stroke towards the floor. Only the tip of the pick goes past the string. Rest your little finger or the side of your hand lightly on the guitar. Then your hand finds the strings, and your eyes stay on the tab.', show: { art: 'depth' } },
      { title: 'Pass the note on', text: 'Keep a finger down until the next note sounds, then relax it. That makes a tune sing. If you lift too early, there is a small hole after every note.', show: { sketch: 'blocks' } },
    ],
    mistakes: [
      { mistake: 'You go back to bar 1 after every slip.', notice: 'The first bars are perfect and the last ones are not.', fix: 'Repeat only the two bars where it goes wrong until a set of five is clean. Then start one bar earlier and play on.', show: { sketch: 'loops' } },
      { mistake: 'You lift each finger too early.', notice: 'You hear a small gap after every note.', fix: 'Play four bars very slowly and listen to the end of each note, not to its start.', show: { sketch: 'blocks' } },
      { mistake: 'The resting fingers fly up.', notice: 'Play four notes slowly and look at your left hand. The fingers that rest stand far from the strings, the little finger most of all.', fix: 'Do not force them down. Play four bars very slowly, and let the resting fingers hang over their frets, about a centimetre above the string. This takes months. Look at it now and then, not every day.', show: { art: 'close' } },
    ],
    drills: [
      { name: 'Two bars round', how: 'Bars from Gubben Noak, round and round. Five rounds are a set. It begins with two bars. When all five rounds are clean, the piece grows by one bar. When it cannot grow any more, it gets faster.', goal: 'Bars 1 to 4 clean at 80', kind: 'loop', song: { id: 'gn', view: 'tune', level: 2, tempos: [60, 80], how: '' }, bars: 2, within: [1, 4], from: 60, target: 80 },
    ],
    songs: [
      {
        id: 'gn', view: 'tune', level: 2, loop: [5, 8], tempos: [72, 88, 104], how: 'The whole tune. Bars 5 to 8 are the hardest: there fingers 3, 1 and 2 take turns. The end is bars 1 to 4 again.',
        carol: { id: 'jb', view: 'tune', level: 2, loop: [13, 16], tempos: [72, 84, 96], how: 'The whole tune, all 16 bars. It uses only two strings. Bars 13 to 16 are the hardest, because the end is new.' },
      },
      { id: 'oj', view: 'tune', level: 2, loop: [10, 11], tempos: [60, 72], how: 'Bars 10 and 11 are the hardest: they have two quick notes each.' },
      { id: 'rf', view: 'tune', level: 2, electric: true, tempos: [66, 84, 100], how: 'A riff is a short line that keeps coming back. In bars 5 and 6 the same frets move one string over. Do you have the tab of a riff you love? Photograph it, and the app plays it with you.' },
      {
        id: 'vk', view: 'tune', level: 2, loop: [13, 15], tempos: [72, 96], how: 'It counts to three, without quick notes. Finger 4 plays fret 4. Bar 14 is the hardest: it begins on string 5.',
        carol: { id: 'wk', view: 'tune', level: 2, tempos: [72, 96], how: 'It has no quick notes at all, and it counts to three.' },
      },
      { id: 'tb', view: 'chords', strum: EVERY, tempos: [74], how: 'Chords again, so that your changes stay quick. This time each chord gets one bar.' },
      { id: 'hn', view: 'chords', strum: EVERY, tempos: [90, 100], how: 'Two easy chords. The full strum is four strokes down in each bar.' },
    ],
    enough: ['Did you play one whole tune at 72 without starting over?'],
    note: 'Three wrong notes are allowed.',
    sessions: 5,
    from: [
      ['Justin Sandercoe', 'https://www.justinguitar.com/guitar-lessons/peter-gunn-theme-b1-207'],
      ['Aaron Shearer', 'https://www.aaronshearerfoundation.org/wp-content/uploads/2022/09/Shearer-Method-Book-I-preview.pdf'],
      ['Griff Hamlin', 'https://bluesguitarunleashed.com/blog/keeping-notes-ringing/'],
    ],
  },
  {
    id: 'down-and-up',
    stage: 'Beginner',
    title: 'Down and up',
    goal: 'You can strum down and up without a break, on chords you know well.',
    cue: 'Down on the beat, up between',
    chords: [],
    check: {
      task: 'Hold Em and strum down and up for one minute, eight even strums in each bar. The click goes twice as fast, so every strum has its own. Then play Wild Thing for one minute with the same strum.',
      tools: [
        { kind: 'strum', marks: EVEN, beats: 4, chords: ['Em'], from: 80, target: 80, click: 'double' },
        { kind: 'song', song: { id: 'wt', view: 'chords', wide: true, strum: EVEN, tempos: [74], how: '' }, minutes: 1 },
      ],
      items: [
        { ask: 'Did every strum have its own click?', fix: 1, alone: DOWN_UP },
        { ask: 'Did the pick move through the strings on the way up without getting stuck?', card: 2, alone: DOWN_UP },
        { drill: 2, ask: 'Did your hand keep swinging when the chord changed?', card: 1, alone: { task: 'Play Wild Thing for one minute, down and up.', tools: [{ kind: 'song', song: { id: 'wt', view: 'chords', wide: true, strum: EVEN, tempos: [74], how: '' }, minutes: 1 }] } },
      ],
    },
    points: [
      { title: 'The up stroke is already there', text: 'Your hand swings back up after every beat anyway. Now let it touch the strings on the way. Brush only the two or three thinnest. Count one-and-two-and: down on the numbers, up on each “and”.', show: { strum: [{ marks: EVEN, beats: 4 }] } },
      { title: 'Leave a little early', text: 'Let go of the chord on the last up stroke of the bar. The open strings ring for a moment while your fingers travel, and the new chord lands on beat 1. That short open sound is normal.', show: { strum: [{ marks: EVEN, beats: 4, chord: 'A', notes: { 7: 'open strings' } }, { marks: EVEN, beats: 4, chord: 'D' }] } },
      { title: 'Tilt the pick', text: 'Let the pick lean a little, so that it slides over the strings in both directions. Hold it loosely. A pick that is held hard gets stuck on the way up.', show: { sketch: 'angle' } },
      { title: 'D is down, U is up', text: 'Strums are written in letters. D is down, U is up, and each group here is one beat. D‑DU‑D‑DU means: down, down-up, down, down-up. Say it out loud before you play it.', show: { strum: [{ marks: EASY, beats: 4 }] } },
    ],
    mistakes: [
      { mistake: 'The up strokes hit all the strings.', notice: 'They are as loud as the down strokes, or the pick gets stuck.', fix: 'Aim only at strings 1 to 3 on the way up, and let less of the pick show.', show: { art: 'depth' } },
      { mistake: 'The strums are not even.', notice: 'You hear long, short, long, short.', fix: 'Set the click to twice the speed, so that every strum has its own click, and count out loud.', show: { strum: [{ marks: EVEN, beats: 4 }] } },
    ],
    drills: [
      { name: 'Add the ups', how: 'Left hand flat on the strings. Down on the beats and up in between, for a minute. After a clean minute go up by 4.', goal: 'One even minute at 80', kind: 'strum', marks: EVEN, beats: 4, from: 60, target: 80, click: 'double' },
      { name: 'On a real chord', how: 'The same on Em. On the way up brush only the thin strings.', goal: 'One even minute at 84', kind: 'strum', marks: EVEN, beats: 4, chords: ['Em'], from: 64, target: 84 },
      { name: 'Through the change', how: 'Two bars of Wild Thing, down and up, round and round. Let go of the chord on the last up stroke, and at the change listen only to your right hand.', goal: 'Five clean rounds at 80', kind: 'loop', song: { id: 'wt', view: 'chords', wide: true, strum: EVEN, tempos: [60, 80], how: '' }, bars: 2, within: [1, 4], from: 60, target: 80 },
    ],
    songs: [
      { id: 'iy', view: 'chords', strum: EVEN, mine: [], tempos: [60, 68, 76], how: 'You are the drummer again: left hand flat on the strings, down and up all the way. The app plays the chords.' },
      { id: 'hn', view: 'chords', strum: EVEN, full: true, tempos: [60, 80, 100], how: 'Light strums, down and up. If a chord comes late, let your hand keep swinging.' },
      {
        id: 'bm', view: 'chords', part: 'Verse', strum: EVEN, first: true, mine: ['D'], tempos: [74, 90], how: 'Play only D, with even strums, down and up. A comes in bars 2, 6, 10 and 14: there keep swinging above the strings. The app plays the faint chord.',
        carol: { id: 'lc', view: 'chords', strum: EVEN, swap: { Bm: 'D' }, mine: ['D'], tempos: [74, 90], how: 'Play only D: four bars of even strums, down and up. In the four bars of Em and A keep swinging above the strings. The app plays the faint chords.' },
      },
      { id: 'tb', view: 'chords', strum: EASY, tempos: [74], how: 'The full strum here is down, down-up, down, down-up.' },
      {
        id: 'bm', view: 'chords', part: 'Verse', last: true, strum: EVEN, first: true, tempos: [74, 90, 108], how: 'Now you play both chords, D and A. From D to A finger 3 slides one fret along string 2. The full strum is even, down and up.',
        carol: { id: 'lc', view: 'chords', last: true, strum: EVEN, swap: { Bm: 'D' }, tempos: [74, 90, 108], how: 'Now you play all the chords, Em and A as well. The full strum is even, down and up.' },
      },
      { id: 'oj', view: 'tune', level: 2, tempos: [72, 80], how: 'The whole tune, every note.' },
      { id: 'rf', view: 'tune', level: 2, electric: true, tempos: [84, 100, 112], how: 'The riff, a little faster. Every note is a stroke down.' },
    ],
    enough: ['Did you strum down and up for one even minute at 72?', 'Did you play one song for two minutes with this strum?'],
    sessions: 8,
    from: [
      ['Justin Sandercoe', 'https://www.justinguitar.com/guitar-lessons/all-about-up-strums-b1-306'],
      ['Andy Crowley', 'https://www.andyguitar.co.uk/videos/strumming-basics-spreads-and-the-beat'],
      ['Max Rich', 'https://goodguitarist.com/8-strumming-mistakes-that-will-ruin-your-sound/'],
    ],
  },
  {
    id: 'wide-g',
    stage: 'Beginner',
    title: 'G, the wide one',
    goal: 'You can play a full G and reach it from D and from A in time.',
    cue: 'All fingers land together',
    chords: ['G', 'G small'],
    check: {
      task: 'Change between D and G for one minute and count the changes. Then play Twist and Shout for one minute, one strum on each first beat.',
      tools: [
        { kind: 'changes', pairs: [['D', 'G']], target: 30, enough: 20 },
        { kind: 'song', song: { id: 'ts', view: 'chords', wide: true, tempos: [100], how: '' }, minutes: 1 },
      ],
      items: [
        { ask: 'Did you count 30 or more changes with D and G?', card: 1 },
        { drill: 1, ask: 'Do all six strings of G ring when you pick them one by one?', fix: 0, alone: { task: 'Play G and pick its six strings one by one. Take your hand off and do it again, five times.', tools: [{ kind: 'strings', chords: ['G'] }] } },
        { drill: 2, ask: 'Did every bar of the song get its strum?', card: 1, alone: { task: 'Play Twist and Shout for one minute, one strum on each first beat.', tools: [{ kind: 'song', song: { id: 'ts', view: 'chords', wide: true, tempos: [100], how: '' }, minutes: 1 }] } },
      ],
    },
    points: [
      { title: 'G uses all six strings', text: 'Finger 2 on string 5, fret 2. Finger 3 on string 6, fret 3. Finger 4, the little one, on string 1, fret 3. The three strings in the middle stay open. Strum all six.', show: { chords: ['G'] } },
      { title: 'From D to G', text: 'In D, finger 2 sits at fret 2, and finger 3 one string thicker at fret 3: a little stair. G has the same stair on strings 5 and 6. Move both fingers as one piece, then add finger 4.', show: { chords: ['D', 'G'], way: true }, other: {
        'G 1-2-3': 'Finger 3 moves one string over, to string 1, and stays at fret 3. Fingers 1 and 2 travel to strings 5 and 6. Lift all three and land them together.',
        'G 1-2-3-4': 'Finger 3 does not move at all: it stays on string 2, fret 3. Fingers 1 and 2 travel to strings 5 and 6, and finger 4 comes down on string 1.',
      } },
      { title: 'Which G is yours?', text: 'Do you play G with fingers 1, 2 and 3? That is a good G. With all four fingers, finger 3 even stays where it is in D. Learn the one with 2, 3 and 4 as well: from there the way to C is the shortest.', show: { either: ['G', 'G 1-2-3', 'G 1-2-3-4'] } },
      { title: 'A small G for now', text: 'If G is still too far, use a small one: only finger 3 on string 1, fret 3, and strum the four thin strings. It is a real G. Go back to the big one when your hand is ready.', show: { chords: ['G small'] } },
    ],
    mistakes: [
      { mistake: 'A finger leans on string 4.', notice: 'There is a thud in the middle of the strum.', fix: 'Let your thumb sink lower behind the neck and bring your wrist slightly forward. Now the fingers have room to arch over the middle strings.', show: { art: 'thumb' } },
      { mistake: 'String 1 rattles in G.', notice: 'Pick it alone: it buzzes.', fix: 'Put the finger on string 1 right behind the fret wire and keep it curved. Do not squeeze with the whole hand. The little finger gets stronger within a few weeks.', show: { art: 'wire' } },
    ],
    drills: [
      { name: 'D to G, G to A', how: 'One minute with D and G, one minute with G and A, then the slower pair once more. The words between the boxes say what your fingers do.', goal: '30 with D and G. 20 is enough to go on.', kind: 'changes', pairs: [['D', 'G'], ['G', 'A']], target: 20 },
      { name: 'From your knee', how: 'Put your left hand on your knee. Count three beats, set G on the next one and strum. Five times.', goal: 'Four of five are there on the beat', kind: 'tries', show: { chords: ['G'] } },
      { name: 'Four bars, round and round', how: 'The four bars of Twist and Shout: D, G, A, A. One strum on each first beat. Five rounds are a set.', goal: 'Five clean rounds at 88', kind: 'loop', song: { id: 'ts', view: 'chords', wide: true, tempos: [60, 88], how: '' }, bars: 4, within: [1, 4], from: 60, target: 88 },
    ],
    songs: [
      { id: 'ts', view: 'chords', wide: true, strum: EVERY, tempos: [72, 88, 104, 124], how: 'D, G and A, round and round. A lasts two bars, so you have more time there.' },
      { id: 'bm', view: 'chords', strum: EVERY, first: true, loop: [20, 23], tempos: [80, 100, 120], how: 'From D to A one finger slides along its string. Bars 20 to 23 are the hardest: D, A, G, D.' },
      {
        id: 'bon', view: 'chords', both: true, swap: { A7: 'A' }, loop: [12, 15], tempos: [60, 76, 92], how: 'It counts to three, with one strum on each 1. The app plays the tune. Bars 12 to 15 are the hardest: D, G, A, D, a bar each.',
        carol: { id: 'fn', view: 'chords', swap: { Bm: 'D' }, tempos: [80, 100], how: 'One strum on each first beat.' },
      },
      { id: 'au', view: 'tune', level: 2, tempos: [72, 90], how: 'The whole tune, on strings 1 to 4.' },
      { id: 'bl', view: 'tune', level: 2, bars: [1, 2], electric: true, tempos: [62, 74, 86], how: 'Only the first two bars, round and round. They are the same: finger 1 plays fret 2, finger 3 fret 4. The first note of each pair is long, the second short. Listen to one round first, then copy it.' },
    ],
    enough: ['Did you count 20 or more changes with D and G?', 'Did you play one song for two minutes without losing the count?'],
    note: 'The small G counts too.',
    sessions: 9,
    from: [
      ['Nate Savage', 'https://guitarlessons.com/guitar-lessons/beginner-guitar-quick-start-series/two-more-guitar-chords/'],
      ['Andy Crowley', 'https://www.andyguitar.co.uk/videos/g-chord-changes-beginner-electric'],
      ['Steve Stine', 'https://guitarzoom.com/blog/g-c-d-chord-trick'],
    ],
  },
  {
    id: 'c-and-am',
    stage: 'Beginner',
    title: 'C and Am',
    goal: 'You can play C and Am, and change between C and G in time.',
    cue: 'Finger 3 leads the way',
    chords: ['Am', 'C', 'Fmaj7'],
    check: {
      task: 'Change between C and G for one minute and count the changes. Then do the same with Am and C. At the end strum both chords a few times and listen to the thickest string.',
      tools: [{ kind: 'changes', pairs: [['C', 'G'], ['Am', 'C']], target: 30, enough: 20 }],
      first: 'First strum C and Am a few times and listen to the thickest string. Then answer.',
      items: [
        { ask: 'Did you count 30 or more changes with C and G?', card: 2 },
        { ask: 'Did you count 30 or more changes with Am and C?', fix: 1 },
        { drill: 2, ask: 'Do all five strings of C ring, also string 1 and string 3?', fix: 0, alone: { task: 'Play C and pick strings 5 to 1 one by one. Take your hand off and do it again, five times.', tools: [{ kind: 'strings', chords: ['C'] }] } },
        { ask: 'Does string 6 stay silent when you strum C and Am?', fix: 2, alone: { task: 'Strum C and Am a few times and listen to the thickest string.', tools: [] } },
      ],
    },
    points: [
      { title: 'Am: E, one string over', text: 'You know this shape already. Take E and move all three fingers one string over, towards the thin strings. Finger 1 is now on string 2, fret 1. Strum from string 5.', show: { chords: ['E', 'Am'], way: true } },
      { title: 'C: only finger 3 moves', text: 'From Am, fingers 1 and 2 stay where they are. Finger 3 travels to string 5, fret 3. It is a stretch, and for most people the hardest chord so far. Give it a few weeks. Strum from string 5.', show: { chords: ['Am', 'C'], way: true } },
      {
        title: 'C to G: move the stair',
        text: 'Finger 2 at fret 2, finger 3 one string thicker at fret 3: the little stair again. In C it sits on strings 4 and 5, in G on 5 and 6. Move it as one piece. For G finger 1 lifts and finger 4 comes down.',
        show: { chords: ['C', 'G'], way: true },
        other: {
          'G 1-2-3': 'With fingers 1, 2 and 3 for G nothing moves as one piece here, so lift all the fingers and land together. Or try the G with 2, 3 and 4 for this change: then fingers 2 and 3 keep their form and only move one string over.',
          'G 1-2-3-4': 'With this G nothing moves as one piece here, so lift all the fingers and land together. Or try the G with 2, 3 and 4 for this change: then fingers 2 and 3 keep their form and only move one string over.',
        },
      },
      { title: 'Songs that count to three', text: 'Some songs have three beats in a bar, like a waltz. Count 1, 2, 3 and lean on the 1. The strum is D‑DU‑DU: down, down-up, down-up. Amazing Grace and Happy Birthday go this way.', show: { strum: [{ marks: WALTZ, beats: 3 }] } },
      { title: 'An easy F', text: 'From C, finger 1 stays. Fingers 2 and 3 move one string towards the thin side: the stair again. Strum the four thin strings. This is Fmaj7, said F major seven. Where a chart says F, play it for now.', show: { chords: ['C', 'Fmaj7'], way: true } },
    ],
    mistakes: [
      { mistake: 'String 1 or string 3 is dead in C.', notice: 'Pick them alone and they only thud.', fix: 'String 1: stand finger 1 up. String 3: stand finger 2 up. A lower thumb gives both more room.', show: { art: 'tip' } },
      { mistake: 'You let go of the whole chord between Am and C.', notice: 'All your fingers leave the strings, although two of them could stay.', fix: 'Make ten very slow changes in which fingers 1 and 2 never leave the strings.', show: { chords: ['Am', 'C'], way: true } },
      { mistake: 'The thickest string hums under C.', notice: 'Hold C and pick string 6 alone: it rings on.', fix: 'Let the very tip of finger 3 touch string 6, so that it only clicks. For A, Am and D begin the strum at the right string. Later the tip of your thumb can touch string 6 from above.', show: { art: 'mute' } },
      { mistake: 'Your shoulder creeps up at the hard chord.', notice: 'When C comes, a shoulder rises, the neck of the guitar sinks, you bend over it, or you hold your breath.', fix: 'Stop on C. Breathe out and let both shoulders sink. Take your left hand off and let it hang for a moment. Then set C again, only as firmly as it needs to ring.', show: { art: 'hold' } },
    ],
    drills: [
      { name: 'Two pairs', how: 'One minute of Am and C, one minute of C and G, then the slower pair once more.', goal: '30 with C and G. 20 is enough to go on.', kind: 'changes', pairs: [['Am', 'C'], ['C', 'G']], target: 20 },
      { name: 'Four bars, round and round', how: 'The four bars of Riptide: Am, G, C, C. One strum on each first beat. Five rounds are a set.', goal: 'Five clean rounds at 84', kind: 'loop', song: { id: 'rt', view: 'chords', wide: true, tempos: [60, 84], how: '' }, bars: 4, within: [1, 4], from: 60, target: 84 },
      { name: 'From your knee', how: 'Put your left hand on your knee. Count three beats, set C on the next one and strum. Five times. Finger 3 has the longest way, so let it lead.', goal: 'Four of five are there on the beat', kind: 'tries', show: { chords: ['C'] } },
    ],
    songs: [
      { id: 'rt', view: 'chords', wide: true, strum: EVERY, tempos: [72, 86, 100], how: 'Am, G and C, round and round. C lasts two bars, so you have more time there.' },
      {
        id: 'rn', view: 'chords', part: 'Verse', strum: EVERY, tempos: [72, 84, 100], how: 'The verse has only two chords, C and G: four strums down in each bar. C lasts long, so there is time to listen: do strings 1 and 3 ring?',
        carol: { id: 'ld', view: 'chords', strum: EVERY, tempos: [72, 84], how: 'Two chords, G and C: four strums down in each bar, like a slow march.' },
      },
      { id: 'ag', view: 'chords', strum: WALTZ, tempos: [48, 60, 72], how: 'It counts to three. The full strum is D‑DU‑DU.' },
      { id: 'kh', view: 'chords', wide: true, strum: EVERY, tempos: [70], how: 'A slow song with many changes. In the bars where D goes to Am or C no finger stays: lift them all and land together.' },
      { id: 'lb', view: 'chords', part: 'Verse', wide: true, swap: { F: 'Fmaj7' }, tempos: [60, 70], how: 'The verse, one strum on each first beat. The easy F comes in bars 4 and 7, and again in 12 and 15.' },
      { id: 'sf', view: 'tune', level: 2, tempos: [60, 78], how: 'In bars 5 to 10 your hand sits one fret towards the body: finger 1 plays fret 2, finger 2 fret 3 and finger 4 fret 5. In bar 11 it goes back.' },
      { id: 'ag', view: 'tune', level: 2, tempos: [54, 66], how: 'Now the tune. Let every note ring until the next one.' },
    ],
    enough: ['Did you count 20 or more changes with C and G?', 'Did you play one song for two minutes without losing the count?'],
    note: 'One buzzing string in C is fine for now.',
    sessions: 12,
    begin: 2,
    from: [
      ['Justin Sandercoe', 'https://www.justinguitar.com/guitar-lessons/songs-for-module-5-b1-507'],
      ['Andy Crowley', 'https://www.andyguitar.co.uk/videos/02-easy-f-chord-fmaj7'],
      ['Steve Stine', 'https://guitarzoom.com/blog/guitar-chords-for-beginners'],
    ],
  },
  {
    id: 'never-a-late-beat',
    stage: 'Beginner',
    title: 'Never a late beat',
    goal: 'You can get through a whole song without stopping and repair the bar where you get stuck.',
    cue: 'Never stop, join back in',
    chords: [],
    check: {
      task: 'Play the chorus of Country Roads for three minutes, down and up. The app goes round until the time is up. Count how often your right hand stops.',
      tools: [{ kind: 'song', song: { id: 'cr', view: 'chords', part: 'Chorus', strum: EVEN, tempos: [74], how: '' }, minutes: 3 }],
      items: [
        { ask: 'Did your right hand keep going the whole time?', card: 0, alone: CHORUS },
        { drill: 1, ask: 'Did at most two chords in each round come late?', card: 1, alone: CHORUS },
        { drill: 2, ask: 'Were you still together with the app at the end?', fix: 0, alone: CHORUS },
      ],
    },
    points: [
      { title: 'Late fingers, never a late beat', text: 'If a chord is not ready, the right hand goes on without it. Put the fingers down when they get there. Listeners hardly hear a missing chord, but they do hear a gap in the beat.', show: { strum: [{ marks: EVEN, beats: 4, chord: 'C', lands: 1 }] } },
      { title: 'D to C: the stair jumps', text: 'No finger stays here. But fingers 2 and 3 make the same little stair in both chords: strings 1 and 2 in D, strings 4 and 5 in C. Move it as one piece. For C it lands first, because the strum starts there.', show: { chords: ['D', 'C'], way: true } },
      { title: 'Repair the bar, not the song', text: 'Notice where your hand stops. Loop that bar together with the one before it, slowly. After a clean set of five add a bar on each side. Then play the whole song again. This helps more than starting again at bar 1.', show: { sketch: 'loops' } },
    ],
    mistakes: [
      { mistake: 'You slow down in hard bars and rush the easy ones.', notice: 'After a chord change you have to look for the click again.', fix: 'Take the whole song at the speed of the hardest bar, and tap your foot.' },
      { mistake: 'You go back to put a wrong chord right.', notice: 'You play one chord twice, and the app is a bar ahead of you.', fix: 'Let the wrong chord go and look ahead to the next one.' },
    ],
    drills: [
      { name: 'Loop and widen', how: 'Bars from the chorus of Country Roads. It begins with bars 6 and 7, where D goes to C. Five rounds are a set. When all five are clean, a bar is added on each side. When it cannot grow any more, it gets faster.', goal: 'Bars 5 to 8 clean at 80', kind: 'loop', song: { id: 'cr', view: 'chords', part: 'Chorus', strum: EVEN, tempos: [60, 80], how: '' }, bars: 2, within: [5, 8], start: 6, from: 60, target: 80 },
      { name: 'Two hard pairs', how: 'One minute of D and C, one minute of G and Em, then the slower pair once more. The words between the boxes say what your fingers do.', goal: '20 with each pair', kind: 'changes', pairs: [['D', 'C'], ['G', 'Em']], target: 20 },
      { name: 'Alone for two bars', how: 'Strum G and C, down and up, a bar each. The click falls silent for two bars out of four. Be there when it comes back.', goal: 'Together again four times out of five, at 84', kind: 'strum', marks: EVEN, beats: 4, chords: ['G', 'C'], from: 68, target: 84, click: 'drop' },
    ],
    songs: [
      { id: 'sb', view: 'chords', strum: EVEN, full: true, tempos: [60, 84, 100, 119], how: 'The same four chords all the way, down and up. G and Em last two bars each.' },
      { id: 'cr', view: 'chords', part: 'Chorus', strum: EVEN, full: true, loop: [2, 4], tempos: [60, 74, 82], how: 'The chorus, down and up. A new chord in every bar. When one comes late, your hand goes on without it.' },
      { id: 'jp', view: 'chords', strum: EASY, full: true, tempos: [60, 72, 86, 100], how: 'Down, down-up, down, down-up, all the way through.' },
      { id: 'pf', view: 'chords', strum: SIX, tempos: [120, 150, 190], how: 'It counts to six in each bar. Strum down on 1 and 4. In the verse most chords last two bars, in the chorus there is a new one in every bar.' },
      { id: 'ag', view: 'tune', level: 2, tempos: [72], how: 'Do not go back, whatever happens.' },
      { id: 'au', view: 'tune', level: 2, tempos: [84, 100], how: 'Nearly at the speed people sing it.' },
    ],
    enough: ['Did you play two different songs for three minutes each, with one stop at most?'],
    sessions: 7,
    from: [
      ['Justin Sandercoe', 'https://www.justinguitar.com/guitar-lessons/forcing-chord-changes-b1-606'],
      ['Tom Hess', 'https://tomhess.net/Articles/AnAnalysisOfSuck.aspx'],
      ['Noa Kageyama', 'https://bulletproofmusician.com/8-things-top-practicers-do-differently/'],
    ],
  },
  {
    id: 'chords-that-lead-home',
    stage: 'Beginner',
    title: 'Chords that lead home',
    goal: 'You can play D7, A7 and E7 and use them in a blues and in songs that everybody knows.',
    cue: 'Listen for home',
    chords: ['D7', 'A7', 'E7'],
    check: {
      task: 'Change between G and D7 for one minute and count the changes. Then play the whole blues twice, four strums down in each bar.',
      tools: [
        { kind: 'changes', pairs: [['G', 'D7']], target: 30, enough: 20 },
        { kind: 'song', song: { id: 'bl', view: 'chords', strum: EVERY, tempos: [74], how: '' }, minutes: 1 },
      ],
      items: [
        { ask: 'Did you count 30 or more changes with G and D7?', card: 3 },
        { drill: 2, ask: 'From bar 4 to bar 5 of the blues, did you get from A7 to D7 without a stop?', card: 2, alone: { task: 'Play the whole blues twice, four strums down in each bar.', tools: [{ kind: 'song', song: { id: 'bl', view: 'chords', strum: EVERY, tempos: [74], how: '' }, minutes: 1 }] } },
        { drill: 1, ask: 'In the last four bars, did you find E7, D7 and A7 without looking them up?', card: 1, alone: { task: 'Play the last four bars of the blues.', tools: [{ kind: 'loop', song: { id: 'bl', view: 'chords', strum: EVERY, tempos: [74], how: '' }, bars: 4, within: [9, 12], from: 74, target: 74 }] } },
      ],
    },
    points: [
      { title: 'D7: finger 1 stays', text: 'A 7th chord sounds restless and wants to move on. D7 leads home to G. Finger 1 on string 2, fret 1. Fingers 2 and 3 on strings 3 and 1, fret 2. From C or Am, finger 1 stays. Strum four strings.', show: { chords: ['C', 'D7'], way: true } },
      { title: 'A7 and E7: leave a gap', text: 'A7: fingers 2 and 3 on strings 4 and 2, fret 2. String 3 between them rings open. It leads home to D. E7: play E and lift finger 3, so that string 4 rings open. It leads home to A.', show: { chords: ['A7', 'E7'] } },
      { title: 'A7 to D7: hop', text: 'This is the tricky change in the blues, from bar 4 to bar 5. Fingers 2 and 3 hop together one string towards the thin side and stay at fret 2. Finger 1 lands between them, on string 2, fret 1.', show: { chords: ['A7', 'D7'], way: true } },
      { title: 'D7 to G', text: 'No finger can stay here. Let fingers 2 and 3 land first, on strings 5 and 6, because the strum starts there. Finger 4 may follow. Or use the small G: finger 3 just slides one fret along string 1.', show: { chords: ['D7', 'G', 'G small'] }, other: {
        'G 1-2-3': 'Finger 3 stays on string 1 and slides from fret 2 to fret 3. Let fingers 1 and 2 land first, on strings 5 and 6, because the strum starts there. Or use the small G: finger 3 makes the same slide, and the others just lift.',
        'G 1-2-3-4': 'No finger can stay here. Let fingers 1 and 2 land first, on strings 5 and 6, because the strum starts there. Fingers 3 and 4 may follow. Or use the small G: finger 3 just slides one fret along string 1.',
      } },
    ],
    mistakes: [
      { mistake: 'You mix up D and D7.', notice: 'Play string 2 alone. In D your finger is at fret 3, in D7 at fret 1.', fix: 'Look at the triangle. In D it points to the body of the guitar, in D7 to the tuning pegs.', show: { chords: ['D', 'D7'] } },
      { mistake: 'The open string in the gap is muted.', notice: 'String 3 thuds in A7, or string 4 in E7.', fix: 'A finger next to it is leaning over. Stand it on its tip.', show: { art: 'tip' } },
    ],
    drills: [
      { name: 'Home and back', how: 'One minute of G and D7, one minute of A7 and D7, then the slower pair once more.', goal: '30 with G and D7. 20 is enough to go on.', kind: 'changes', pairs: [['G', 'D7'], ['A7', 'D7']], target: 20 },
      { name: 'The end of the blues', how: 'The last four bars of the blues: E7, D7, A7, E7. A new chord in every bar. Five rounds are a set.', goal: 'Five clean rounds at 84', kind: 'loop', song: { id: 'bl', view: 'chords', strum: EVERY, tempos: [60, 84], how: '' }, bars: 4, within: [9, 12], from: 60, target: 84 },
      { name: 'The hop', how: 'Bars 4 and 5 of the blues, from A7 to D7, round and round. Fingers 2 and 3 hop as one.', goal: 'Five clean rounds at 80', kind: 'loop', song: { id: 'bl', view: 'chords', strum: EVERY, tempos: [56, 80], how: '' }, bars: 2, within: [4, 5], from: 56, target: 80 },
    ],
    songs: [
      { id: 'hb', view: 'chords', strum: WALTZ, first: true, tempos: [48, 60, 72], how: 'The song you will need most often. It counts to three.' },
      { id: 'os', view: 'chords', strum: EVERY, first: true, tempos: [72, 86, 100], how: 'A, D and E7. In bars 9 to 12 the chords change most.' },
      { id: 'bl', view: 'chords', strum: EVERY, loop: [9, 12], tempos: [74, 90], how: 'A blues: twelve bars that go round and round. The last four are the hardest. It sounds good on the electric.' },
      {
        id: 'gn', view: 'chords', strum: EASY, first: true, changed: { 7: 'A7' }, loop: [6, 9], tempos: [72, 80, 96], how: 'Bars 6 to 9 are the hardest: D7, A7, D7, G. Fingers 2 and 3 hop over to A7 and back. Listen to how A7 leads to D7, and D7 home to G.',
        carol: { id: 'jb', view: 'chords', strum: EASY, loop: [7, 8], tempos: [72, 80, 96], how: 'Bars 7 and 8 are the hardest: there A7 goes to D7.' },
      },
      {
        id: 'bra', view: 'chords', strum: WALTZ, both: true, loop: [9, 12], tempos: [48, 60, 72, 80], how: 'It counts to three. The app plays the tune. Bars 9 to 12 are the hardest: C, G, D7, G.',
        carol: { id: 'sn', view: 'chords', strum: WALTZ, loop: [17, 20], tempos: [48, 60, 72, 84], how: 'Slow, and it counts to three. Bars 17 to 20 are the hardest.' },
      },
      { id: 'al', view: 'tune', level: 2, tempos: [54, 70], how: 'You may know this tune as Love Me Tender.' },
      { id: 'hb', view: 'tune', level: 2, tempos: [72, 100], how: 'Now the tune. The next birthday will come.' },
    ],
    enough: ['Did you count 20 or more changes with G and D7?', 'Did you play one song for two minutes without losing the count?'],
    sessions: 9,
    begin: 2,
    from: [
      ['Andy Crowley', 'https://www.andyguitar.co.uk/videos/song-1-jingle-bells'],
      ['Lauren Bateman', 'https://www.laurenbateman.com/easy-beginner-christmas-songs/'],
      ['RGT guitar exams', 'https://www.rgt.org/blog/rgt-grade-1-acoustic-guitar-exam-outline'],
    ],
  },
  {
    id: 'strum-with-a-gap',
    stage: 'Beginner',
    title: 'The strum with a gap',
    goal: 'You can play the strum D‑DU‑UDU while you think about something else.',
    cue: 'Miss on three',
    chords: [],
    check: {
      task: 'Hold G and play D‑DU‑UDU for one minute. After half a minute read the text out loud and keep playing. Then play one more minute and change between G and C in every bar. The click falls silent for two bars out of four.',
      read: BREAD,
      tools: [
        { kind: 'strum', marks: GAP, beats: 4, chords: ['G'], from: 80, target: 80 },
        { kind: 'strum', marks: GAP, beats: 4, chords: ['G', 'C'], from: 80, target: 80, click: 'drop' },
      ],
      items: [
        { drill: 2, ask: 'Did the strum go on while you read?', card: 1, alone: { task: 'Hold G and play the strum for one minute. After half a minute read the text out loud and keep playing.', read: BREAD, tools: [{ kind: 'strum', marks: GAP, beats: 4, chords: ['G'], from: 80, target: 80 }] } },
        { ask: 'On beat 3, did your hand swing past the strings without touching them?', fix: 0, alone: { task: 'Hold G and play the strum for one minute.', tools: [{ kind: 'strum', marks: GAP, beats: 4, chords: ['G'], from: 80, target: 80 }] } },
        { drill: 1, ask: 'Did you get through every chord change without a stop?', card: 2, alone: WITH_CHANGES },
        { drill: 2, ask: 'Were you still together when the click came back, at least four times out of five?', card: 0, alone: WITH_CHANGES },
      ],
    },
    points: [
      { title: 'Miss on beat three', text: 'Start with D‑DU‑DU‑DU. On beat 3 let your hand swing down past the strings without touching them. What you hear is down, down-up, up-down-up. That is D‑DU‑UDU, the strum of a great many songs. The last group, UDU, fills beats 3 and 4.', show: { strum: [{ marks: GAP, beats: 4 }] } },
      { title: 'Say it, then play it', text: 'Say it in time: one, two-and, and-four-and. Clap it. Then strum it with the left hand flat on the strings. Only then add a chord. A new strum belongs on chords you already know well.', show: { say: 'one, two-and,\nand-four-and' } },
      { title: 'When the strum breaks', text: 'If you lose the strum at a change, play four strums down in that bar and go back to the pattern in the next one. Four plain strums in time sound better than a pattern with a hole in it.', show: { strum: [{ marks: EVERY, beats: 4, label: 'The bar with the change' }, { marks: GAP, beats: 4, label: 'The next bar' }] } },
    ],
    mistakes: [
      { mistake: 'Your hand stops in the gap.', notice: 'It hangs in the air on beat 3, and the next up stroke comes late.', fix: 'Make the empty swing bigger than the others, and say “miss” as it goes by.', show: { strum: [{ marks: GAP, beats: 4, notes: { 4: 'miss' } }] } },
      { mistake: 'Every strum is equally loud.', notice: 'All your songs sound the same.', fix: 'Lean a little on beats 2 and 4. Let the others stay soft.', show: { strum: [{ marks: 'd-Du-uDu', beats: 4 }] } },
    ],
    drills: [
      { name: 'Miss on three', how: 'Left hand flat on the strings. Play the strum for a minute and say “miss” on beat 3. After a clean minute go up by 4.', goal: 'One minute at 80 without a stop', kind: 'strum', marks: GAP, beats: 4, from: 60, target: 80 },
      { name: 'With a change in every bar', how: 'Now with chords: one bar of G, one bar of C.', goal: 'One minute at 80 without a stop', kind: 'strum', marks: GAP, beats: 4, chords: ['G', 'C'], from: 60, target: 80 },
      { name: 'Talk over it', how: 'Hold Em, strum, and tell the room what you did today. The click falls silent for two bars out of four.', goal: 'Together again four times out of five, at 84', kind: 'strum', marks: GAP, beats: 4, chords: ['Em'], from: 64, target: 84, click: 'drop' },
    ],
    songs: [
      { id: 'sh', view: 'chords', wide: true, strum: GAP, mine: ['G'], tempos: [60, 72, 84], how: 'Play only G: two bars of the new strum. In the bars of D and C keep swinging above the strings. The app plays the faint chords.' },
      { id: 'kh', view: 'chords', wide: true, strum: GAP, full: true, tempos: [60, 70], how: 'Slow enough to hear every part of the strum. If a chord comes late, let your hand keep swinging.' },
      { id: 'sh', view: 'chords', wide: true, strum: GAP, full: true, tempos: [60, 72, 84, 98], how: 'Now all three chords, round and round. If C comes late, let your hand keep swinging.' },
      { id: 'be', view: 'chords', strum: GAP, loop: [17, 20], tempos: [80, 100, 126], how: 'A new chord in every bar. After four rounds of G, C, G and D comes a new line: C, D, G, Em. That line is the hardest.' },
      {
        id: 'sg', view: 'chords', strum: GAP, full: true, tempos: [60, 80, 100, 120], how: 'The song you will need at midsummer. It has only two chords, G and D7, so you can think about the strum.',
        carol: { id: 'ru', view: 'chords', part: 'Verse', strum: GAP, full: true, tempos: [60, 80, 100, 120], how: 'The verse has only two chords, G and D7, so you can think about the strum.' },
      },
      { id: 'os', view: 'tune', level: 2, tempos: [66, 84], how: 'The tune, as a rest for the strumming hand. In bars 1, 2, 5, 6, 13 and 14 one quick note follows a long one.' },
      {
        id: 'bun', view: 'tune', level: 2, tempos: [70, 90, 110], how: 'A quiet tune that counts to three. In half of the bars one note lasts all three beats: let it ring to the end.',
        carol: { id: 'am', view: 'tune', level: 2, tempos: [70, 90], how: 'A quiet tune that counts to three.' },
      },
    ],
    enough: ['Did the strum go on for one minute at 72 while you looked away and talked?', 'Did you play one song for two minutes with this strum?'],
    sessions: 12,
    from: [
      ['Justin Sandercoe', 'https://www.justinguitar.com/guitar-lessons/the-strumming-pattern-b1-404'],
      ['Andy Crowley', 'https://www.andyguitar.co.uk/videos/most-common-strumming-ever'],
      ['Justin Horenstein', 'https://www.guitarworld.com/acoustic-nation/acoustic-nation-lesson-sunday-strum-episode-8-right-hand-flow'],
    ],
  },
  {
    id: 'tunes-down-and-up',
    stage: 'Beginner',
    title: 'Tunes, down and up',
    goal: 'You can play the quick notes of a tune with down and up strokes.',
    cue: 'Small strokes, down and up',
    chords: [],
    check: {
      task: 'Play the tune of Drunken Sailor twice. Strokes down on the beats, strokes up on the quick notes in between. The click goes twice as fast, so every quick note has its own.',
      tools: [{ kind: 'song', song: { id: 'ds', view: 'tune', level: 2, tempos: [88], how: '' }, minutes: 1, click: 'double' }],
      items: [
        { ask: 'Did every quick note have its own click?', card: 1, alone: SAILOR },
        { ask: 'Was every quick note between two beats a stroke up?', fix: 0, alone: SAILOR },
        { drill: 1, ask: 'Did you get through twice without a stop?', card: 0, alone: SAILOR },
        { ask: 'Were the other strings quiet?', fix: 1, alone: SAILOR },
      ],
    },
    points: [
      { title: 'The same swing, much smaller', text: 'Notes on the beat go down, notes on the “and” go up, just as in strumming. Keep the movement tiny: the pick only just passes the string. A big swing is what makes quick notes hard.', show: { sketch: 'small' } },
      { title: 'Count the tune first', text: 'The first bar of Drunken Sailor is one, two-and, three, four-and, all on the same note. Say it, tap it, then pick it. Under the tab stand the counts, with an arrow for each stroke.', show: { tab: 'ds', bars: [1, 2], under: 'strokes' } },
      { title: 'Swap parts', text: 'Play the tune while the app strums softly. Then strum while the app plays the tune. That way you hear how the two fit together, as if you played with a friend.', show: { sketch: 'swap' } },
      { title: 'Long and short on purpose', text: 'In a blues the two notes of a beat are not equal: the first is long, the second short. Here that is right, and musicians call it swing. Listen to one round of the song before you play it.', show: { tab: 'bl', bars: [1, 1], under: 'counts' } },
    ],
    mistakes: [
      { mistake: 'Every quick note is a stroke down.', notice: 'Your hand gets tight and the quick notes come too late.', fix: 'Go down to 60 and say “down, up” out loud as you pick.', show: { tab: 'ds', bars: [1, 1], under: 'strokes' } },
      { mistake: 'Other strings ring along, most of all on the electric.', notice: 'Stop after a line, and something goes on humming.', fix: 'Let the side of your right hand rest lightly on the thick strings you are not using. Turn down the distortion, the rough sound of the amp.', show: { art: 'rest' } },
    ],
    drills: [
      { name: 'Down, up on one string', how: 'String 3, open. Down on the beats and up in between, for a minute. Then the same on strings 2 and 4. After a clean minute go up by 4.', goal: 'Eight even notes in each bar at 88', kind: 'strum', marks: EVEN, beats: 4, string: 3, from: 60, target: 88 },
      { name: 'Two quick bars', how: 'Bars from Drunken Sailor, round and round, first two of them. Five rounds are a set. When all five are clean, the piece grows by one bar. When it cannot grow any more, it gets faster.', goal: 'Bars 1 to 4 clean at 88', kind: 'loop', song: { id: 'ds', view: 'tune', level: 2, tempos: [60, 88], how: '' }, bars: 2, within: [1, 4], from: 60, target: 88 },
    ],
    songs: [
      { id: 'ds', view: 'tune', level: 2, tempos: [72, 88, 96], how: 'Strokes down on the beats, strokes up on the quick notes in between.' },
      { id: 'bl', view: 'tune', level: 2, electric: true, tempos: [62, 74, 82], how: 'All twelve bars. In bars 5, 6 and 10 your hand sits one fret towards the pegs: finger 1 plays fret 1, finger 2 fret 2 and finger 4 fret 4. The first note of each pair is long, the second short.' },
      { id: 'cr', view: 'chords', strum: GAP, tempos: [66, 74], how: 'Now the verse as well. In bars 4 and 8 two chords share the bar: C for beats 1 and 2, then G. The full strum is D‑DU‑UDU: its gap on beat 3 is your time to change.' },
      { id: 'os', view: 'tune', level: 2, tempos: [72, 88, 100], how: 'You know this tune. Now play it with strokes down and up.' },
      {
        id: 'mou', view: 'tune', level: 2, last: true, both: true, tempos: [50, 60, 72, 80], how: 'Bars 3 and 7 have eight quick notes: down, up, down, up. The app strums the chords softly under your tune.',
        carol: { id: 'dh', view: 'tune', level: 2, last: true, both: true, tempos: [70, 90], how: 'Bars 3, 7, 11 and 15 are the quickest. The app strums the chords softly under your tune.' },
      },
      {
        id: 'mou', view: 'chords', strum: EVERY, full: true, both: true, tempos: [60, 76, 92, 108], how: 'Swap parts: the app plays the tune and you strum. It is Em all the way, with G in bars 4 and 8. In the theatre this music begins slowly and gets faster and faster. Do the same.',
        carol: { id: 'dh', view: 'chords', strum: EVERY, first: true, both: true, tempos: [70, 90], how: 'Swap parts: the app plays the tune and you strum.' },
      },
    ],
    enough: ['Did you play one tune with quick notes at 80, with the right strokes and without a stop?'],
    sessions: 8,
    from: [
      ['Justin Sandercoe', 'https://www.justinguitar.com/classes/beginner-guitar-course-grade-one'],
      ['Jamie Andreas', 'https://www.guitarprinciples.com/want-fast-accurate-picking-do-this/'],
      ['Trinity College London', 'https://www.trinitycollege.com/resource?id=7932'],
    ],
  },
  {
    id: 'four-fingers-b7',
    stage: 'Beginner',
    title: 'Four fingers: B7',
    goal: 'You can put down four fingers at once for B7 and play We Wish You a Merry Christmas.',
    cue: 'Finger 2 stays',
    chords: ['B7'],
    winter: true,
    check: {
      task: 'Change between Em and B7 for one minute and count the changes. Then play We Wish You a Merry Christmas for one minute, one strum on each first beat.',
      tools: [
        { kind: 'changes', pairs: [['Em', 'B7']], target: 25, enough: 20 },
        { kind: 'song', song: { id: 'ww', view: 'chords', swap: { 'C D7': 'D7' }, tempos: [80], how: '' }, minutes: 1 },
      ],
      items: [
        { ask: 'Did you count 25 or more changes with Em and B7?', card: 0 },
        { ask: 'Do five strings ring in B7, while string 6 stays silent?', fix: 0, alone: { task: 'Play B7 and pick strings 5 to 1 one by one. Take your hand off and do it again, five times.', tools: [{ kind: 'strings', chords: ['B7'] }] } },
        { drill: 2, ask: 'Did you get through the song without a stop?', card: 2, alone: { task: 'Play We Wish You a Merry Christmas for one minute, one strum on each first beat.', tools: [{ kind: 'song', song: { id: 'ww', view: 'chords', swap: { 'C D7': 'D7' }, tempos: [80], how: '' }, minutes: 1 }] } },
      ],
    },
    points: [
      { title: 'Finger 2 is already there', text: 'From Em, finger 2 stays on string 5, fret 2. Finger 1 goes to string 4, fret 1. Fingers 3 and 4 go to strings 3 and 1, both at fret 2. String 2 rings open. Strum from string 5.', show: { chords: ['Em', 'B7'], way: true }, rare: 'B7' },
      { title: 'Learn it in two halves', text: 'First put down only fingers 2 and 1. Then add 3 and 4 together. When both halves are safe, hold the whole shape in the air and put it down all at once.', show: { halves: 'B7', first: [1, 2] } },
      { title: 'B7 leads home to Em', text: 'B7 does for Em what D7 does for G: it pulls you home. Carols in a minor key, which means built around a minor chord, are full of it. Play Em, B7, Em slowly and listen. In Swedish books B7 is H7, and Bm is Hm.', show: { chords: ['B7', 'Em'], way: true } },
    ],
    mistakes: [
      { mistake: 'String 2 is dead.', notice: 'The open string between fingers 3 and 4 only thuds.', fix: 'Stand both fingers up and bring your wrist a little forward.', show: { art: 'tip' } },
      { mistake: 'Finger 4 arrives late.', notice: 'The thinnest string comes in after the others.', fix: 'Make ten slow changes in which finger 4 goes first.', show: { halves: 'B7', first: [4] } },
    ],
    drills: [
      { name: 'From your knee', how: 'Put your left hand on your knee. Count three beats, set B7 on the next one and strum. Five times.', goal: 'Four of five are there on the beat', kind: 'tries', show: { halves: 'B7', first: [1, 2] } },
      { name: 'Out and home', how: 'Em, B7, Em, B7, one strum for each. Count the changes for one minute, rest, and do it once more.', goal: '25 with Em and B7. 20 is enough to go on.', kind: 'changes', pairs: [['Em', 'B7']], target: 20 },
      { name: 'The two bars that matter', how: 'Bars 5 and 6 of We Wish You a Merry Christmas, from B7 to Em, round and round.', goal: 'Five clean rounds at 80', kind: 'loop', song: { id: 'ww', view: 'chords', swap: { 'C D7': 'D7' }, tempos: [56, 80], how: '' }, bars: 2, within: [5, 6], from: 56, target: 80 },
    ],
    songs: [
      { id: 'ww', view: 'chords', strum: WALTZ, swap: { 'C D7': 'D7' }, loop: [4, 6], tempos: [60, 80, 100], how: 'It counts to three. Bars 4 to 6 are the hardest: D, B7, Em. The full strum is D‑DU‑DU.' },
      { id: 'wk', view: 'chords', strum: WALTZ, first: true, tempos: [60, 84], how: 'It counts to three. B7 comes in bars 3 and 7. The full strum is D‑DU‑DU.' },
      { id: 'gr', view: 'chords', tempos: [48, 60], how: 'Many bars have two chords, so there is more to do here. Such a bar gets two strums, the first chord on beat 1 and the second on beat 3.' },
      { id: 'zo', view: 'chords', strum: GAP, full: true, tempos: [66, 84], how: 'Something else between the carols: Em, C, G and D go round and round.' },
      { id: 'gr', view: 'tune', level: 2, tempos: [72, 90], how: 'The tune, steady and not too slow.' },
      { id: 'wk', view: 'tune', level: 2, tempos: [84, 108], how: 'The tune. It has no quick notes.' },
    ],
    enough: ['Did you count 20 or more changes with Em and B7?', 'Did you play We Wish You a Merry Christmas twice in a row at 60?'],
    sessions: 8,
    from: [
      ['Justin Sandercoe', 'https://justinguitar.com/guitar-lessons/one-minute-changes-stage-4-bc-144'],
      ['Tony Polecastro', 'https://tonypolecastro.com/wp-content/uploads/2024/05/Guitar-in-30-Days.pdf'],
      ['RGT guitar exams', 'https://www.rgt.org/blog/rgt-grade-1-acoustic-guitar-exam-outline'],
    ],
  },
  {
    id: 'five-songs-by-heart',
    stage: 'Beginner',
    title: 'Five songs by heart',
    goal: 'You can play five songs from start to end without looking at the screen.',
    cue: 'Look up only when lost',
    chords: [],
    check: {
      task: 'Choose a song you know. Play it once with the chart, once without it and once with it again. Then start in the middle, without the chart. At the end play the first lines of four other songs from memory.',
      tools: [{ kind: 'heart' }],
      first: 'First start your song in the middle, without the chart. Then play the first lines of four other songs. Then answer.',
      items: [
        { ask: 'Did you play the song without looking at the chart?', card: 1, alone: BY_HEART },
        { ask: 'Did you get through without a stop?', fix: 0, alone: BY_HEART },
        { ask: 'After the start in the middle, were you together with the song within one bar?', card: 1, alone: { task: 'Start one of your songs in the middle, without the chart.', tools: [] } },
        { drill: 1, ask: 'Did you play the first lines of five songs?', card: 0, alone: { task: 'Play the first lines of five songs, one after the other, without a chart.', tools: [] } },
      ],
    },
    points: [
      { title: 'Finish a few, leave the rest', text: 'Choose five songs you like: three with chords and two tunes. A simple song you can finish is worth more than ten beginnings. New songs can wait until these five are yours.', show: { sketch: 'five' } },
      { title: 'Learn it in lines', text: 'Cover the chart and play the first line. Look only when you are lost. Then the next line, then both together. Now and then start in the middle. Otherwise you only know the beginning.', show: { sketch: 'covered' } },
      { title: 'Soft and loud', text: 'Play the first round softly and the next one a little louder. Keep the speed the same. It is a small change, and it sounds like music instead of an exercise.', show: { strum: [{ marks: 'd-du-udu', beats: 4, label: 'First round: soft' }, { marks: GAP, beats: 4, label: 'Next round: full' }] } },
    ],
    mistakes: [
      { mistake: 'You start again whenever you slip.', notice: 'You know the beginning well and hardly ever reach the end.', fix: 'Play for someone, or film one song with your phone, and carry on whatever happens.' },
      { mistake: 'You forget your old songs.', notice: 'You no longer know every bar of a song from last month.', fix: 'Play one old song in each session. The app brings it up for you.' },
    ],
    drills: [
      { name: 'Chart away', how: 'Play one song with the chart, once without, once with. Tap the bars where you had to look, and repeat those without the chart.', goal: 'The same song without looking in two sessions in a row', kind: 'heart' },
      { name: 'Five first lines', how: 'Name a song and play its first line without the chart. Five songs, one after the other.', goal: 'Five first lines without looking', kind: 'tries' },
    ],
    songs: [
      { id: 'hb', view: 'chords', strum: WALTZ, first: true, tempos: [80, 100], how: 'The song you will need most often. In bar 7 stay on G, as before. When that is easy, play one single strum of D7 on beat 3.' },
      { id: 'hn', view: 'chords', strum: EVEN, tempos: [100, 122], how: 'Light strums, down and up, on two easy chords. Have you got a film from step 2? Then watch it before you play.' },
      { id: 'cr', view: 'chords', strum: GAP, tempos: [74, 82], how: 'Verse and chorus by heart.' },
      { id: 'kh', view: 'chords', strum: EVERY, tempos: [60, 70], how: 'Only four bars, again and again. This time as on the record: in bars 1 and 3 G and D share the bar, two beats each.' },
      { id: 'bl', view: 'chords', strum: EVERY, tempos: [90, 100], how: 'Every guitarist you meet knows the twelve bars.' },
      { id: 'ag', view: 'tune', level: 2, tempos: [72], how: 'The tune by heart. Let every note ring until the next one.' },
      { id: 'ds', view: 'tune', level: 2, tempos: [88, 100, 112], how: 'By heart, with strokes down and up. It has only eight bars.' },
    ],
    enough: ['Can you play five songs without the chart, each one on two different days?'],
    note: 'A song counts when you can fill about two minutes with it, with a beginning and an end.',
    fun: 'Film 30 seconds of A Horse with No Name. If you have a film from step 2, watch that one first and compare.',
    sessions: 12,
    from: [
      ['Justin Sandercoe', 'https://www.justinguitar.com/guitar-lessons/how-to-pass-grade-1-b1-710'],
      ['Andy Crowley', 'https://www.andyguitar.co.uk/videos/9-finale-what-to-know-before-moving-on'],
      ['Allen Mathews', 'https://classicalguitarshed.com/7-mistakes-learning-new-pieces/'],
    ],
  },
  {
    id: 'one-finger-two-strings',
    stage: 'Improver',
    title: 'One finger, two strings',
    goal: 'You can hold down two strings with one finger and play a small F.',
    cue: 'Roll it on its side',
    chords: ['Dm', 'F'],
    check: {
      task: 'Put down the small F and pick its four strings one by one. Take your hand off and do it again, five times. Then change between C and F for one minute and count the changes. At the end play Dm once and pick its four strings.',
      tools: [{ kind: 'strings', chords: ['F'] }, { kind: 'changes', pairs: [['C', 'F']], target: 20 }],
      first: 'First play Dm and pick its four strings. Then answer.',
      items: [
        { ask: 'Did all four strings of F ring in at least four of the five tries?', fix: 1, alone: { task: 'Put down the small F and pick its four strings one by one. Take your hand off and do it again, five times.', tools: [{ kind: 'strings', chords: ['F'] }] } },
        { ask: 'Did you count 20 or more changes with C and F?', card: 1 },
        { ask: 'Do your wrist and hand feel fine afterwards?', fix: 0, alone: { task: 'Change between C and F for one minute.', tools: [{ kind: 'changes', pairs: [['C', 'F']], target: 20 }] } },
        { ask: 'Can you play Dm, and do its four strings ring?', card: 3, alone: { task: 'Play Dm and pick its four strings one by one. Take your hand off and do it again, five times.', tools: [{ kind: 'strings', chords: ['Dm'] }] } },
      ],
    },
    points: [
      { title: 'Lay finger 1 down', text: 'Until now each finger held one string. Now finger 1 holds two. This is called a barre. Roll it a little onto the side next to your thumb, close to the wire. Try it first at fret 5 on strings 1 and 2.', show: { art: 'small-barre' } },
      { title: 'The small F', text: 'Start from Fmaj7, the easy F. Fingers 2 and 3 stay. Finger 1 lies down across strings 1 and 2 at fret 1. Strum the four thin strings. Work for one minute at a time, then shake the hand out. Stop for today when it hurts.', show: { chords: ['Fmaj7', 'F'] } },
      { title: 'When F does not ring', text: 'Let string 1 ring open and you are back at Fmaj7, the easy F. It fits most of these songs. Use it as long as you like. F takes most people weeks, and some people months.', show: { chords: ['F', 'Fmaj7'], way: true } },
      { title: 'Dm, the dark D', text: 'Finger 2 on string 3, fret 2. Finger 3 on string 2, fret 3. Finger 1 on string 1, fret 1. Strum the four thin strings. It is the minor form of D: dark instead of bright. From Dm to F finger 2 stays.', show: { chords: ['D', 'Dm'] } },
    ],
    mistakes: [
      { mistake: 'You squeeze with the whole hand.', notice: 'Your thumb aches and the chord still buzzes.', fix: 'Bring your left elbow closer to your body and let the weight of your arm pull. Work for one minute at a time, then shake the hand out.', show: { art: 'press' } },
      { mistake: 'One of the two strings lies in the fold of a finger joint.', notice: 'It is always the same one that thuds.', fix: 'Often the finger lies too far over the neck. Pull it back until the fold is beside the neck and both strings ring.', show: { art: 'small-barre' } },
    ],
    drills: [
      { name: 'Down the neck', how: 'Finger 1 flat on strings 1 and 2 at fret 5: pick both. Then frets 4, 3, 2 and 1. Now build F five times and tap the strings that do not ring.', goal: 'All four strings of F in three of five tries', kind: 'strings', chords: ['F'] },
      { name: 'Two pairs with F', how: 'One minute of C and F, one minute of F and Am, then the slower pair once more. When your hand gets tired, play the easy F.', goal: '20 with C and F', kind: 'changes', pairs: [['C', 'F'], ['F', 'Am']], target: 20 },
      { name: 'In and out of F', how: 'Bars 3 to 5 of Let It Be: Am, F, C. One strum for each chord. Five rounds are a set.', goal: 'Five clean rounds at 72', kind: 'loop', song: { id: 'lb', view: 'chords', part: 'Verse', wide: true, tempos: [52, 72], how: '' }, bars: 3, within: [3, 5], from: 52, target: 72 },
    ],
    songs: [
      { id: 'lb', view: 'chords', wide: true, strum: EVERY, tempos: [60, 70], how: 'Verse and chorus. F comes in every line, so let your eyes read one bar ahead. When F does not ring, play Fmaj7 and go on.' },
      { id: 'ds', view: 'chords', strum: EVEN, tempos: [72, 90], how: 'You know the tune. These are its chords: Dm, C and Am.' },
      { id: 'rn', view: 'chords', strum: GAP, tempos: [84, 100, 116], how: 'The verse has only C and G. The chorus begins on F in bar 17, so set your hand in time.' },
      { id: 'hr', view: 'chords', strum: SIX, tempos: [88, 120, 160], how: 'It counts to six in each bar. Strum down on 1 and 4. F comes in bars 4, 12 and 18.' },
      { id: 'hl', view: 'chords', strum: SIX, tempos: [100, 132, 171], how: 'Six in each bar again. F comes in bars 5, 10 and 12, and at the start of the chorus. In bar 10 G follows on 4.' },
      { id: 'ag', view: 'tune', level: 5, tempos: [48, 60, 72], how: 'The blue numbers are the chord, the number above them is the tune. Strum down through them and stop at the string of the tune. Keep the chord down as long as you can. In bar 8 the chord comes alone.' },
      { id: 'sf', view: 'tune', level: 2, tempos: [84, 96], how: 'Now at a flowing speed.' },
    ],
    enough: ['Did F ring in three of five tries?', 'Did you play one song for two minutes with F or with Fmaj7?'],
    sessions: 15,
    begin: 2,
    from: [
      ['Justin Sandercoe', 'https://www.justinguitar.com/guitar-lessons/the-f-chord-b2-901'],
      ['Andy Crowley', 'https://www.andyguitar.co.uk/videos/1-f-barre-chord'],
      ['Steve Stine', 'https://guitarzoom.com/blog/how-to-play-barre-chords'],
    ],
  },
  {
    id: 'one-finger-more-or-less',
    stage: 'Improver',
    title: 'One finger more or less',
    goal: 'You can change the sound of D and A with one finger, and put a capo in the right place.',
    cue: 'Only one finger moves',
    chords: ['Dsus4', 'Dsus2', 'Asus4', 'Asus2'],
    check: {
      task: 'Change between D and Dsus4 for one minute and count the changes: finger 4 goes down on string 1 and comes off again, one strum for each. Do the same with A and Asus4. Then play D, Dsus4, D and Dsus2 with the strum D‑DU‑UDU, one bar each.',
      tools: [{ kind: 'changes', pairs: [['D', 'Dsus4'], ['A', 'Asus4']], target: 40, enough: 30 }, { kind: 'strum', marks: GAP, beats: 4, chords: ['D', 'Dsus4', 'D', 'Dsus2'], from: 72, target: 72 }],
      items: [
        { ask: 'Did you count 40 or more changes with D and Dsus4, and 40 or more with A and Asus4?', card: 0 },
        { drill: 0, ask: 'Did fingers 1 and 3 stay on their strings while finger 4 came and went?', fix: 0, alone: { task: 'Hold D. Put finger 4 on string 1 at fret 3 and take it off again, ten times, with a strum for each. Watch fingers 1 and 3.', tools: [] } },
        { drill: 1, ask: 'Did the strum go on without a stop through D, Dsus4, D and Dsus2?', card: 3, alone: { task: 'Play D, Dsus4, D and Dsus2 for one minute, one bar each, with the strum D‑DU‑UDU.', tools: [{ kind: 'strum', marks: GAP, beats: 4, chords: ['D', 'Dsus4', 'D', 'Dsus2'], from: 72, target: 72 }] } },
        { drill: 3, apart: true, ask: 'Do you know where a capo goes, and what it does to your chords?', card: 4, alone: { task: 'Put a capo right behind the wire of fret 2 and play G. Does it sound higher, and does every string ring? No capo? Then say out loud where it goes and what it does to your chords.', tools: [] } },
      ],
    },
    points: [
      { title: 'D with finger 4', text: 'Hold D. Put finger 4 on string 1 at fret 3. Finger 2 can stay where it is, one fret behind it. This is Dsus4. It sounds open, as if it were waiting for something. Lift finger 4 and D is back. Strum four strings.', show: { chords: ['D', 'Dsus4'], way: true } },
      { title: 'The same with A', text: 'Hold A. Put finger 4 on string 2 at fret 3: Asus4. Finger 3 can stay behind it. Now lift fingers 4 and 3, so that string 2 rings open: Asus2. Fingers 1 and 2 stay down all the time. Strum from string 5.', show: { chords: ['Asus4', 'A', 'Asus2'] } },
      { title: 'D without finger 2', text: 'Hold D and lift finger 2, so that string 1 rings open. This is Dsus2. Put the finger back and you are home again. Play D, Dsus4, D, Dsus2 slowly: string 1 plays a small tune, and fingers 1 and 3 never move.', show: { chords: ['D', 'Dsus2'], way: true } },
      { title: 'Colour in time', text: 'Keep the strum D‑DU‑UDU and give each chord one bar: D, Dsus4, D, Dsus2. Move the finger with the last up stroke of the bar, so that the new note is there on beat 1. The strumming hand never waits for it.', show: { strum: [{ marks: GAP, beats: 4, chord: 'D' }, { marks: GAP, beats: 4, chord: 'Dsus4' }] } },
      { title: 'The capo', text: 'A capo is a clamp for all six strings. Put it right behind the wire of a fret, straight across, and only as tight as it has to be. Your chords keep their shapes and sound higher. Pick the six strings one by one: each should ring.', show: { sketch: 'capo' } },
      { title: 'Capo on, capo off', text: 'In a lesson the app plays without a capo, so play along without one. In Songs it is different. Open a song, tap About and set the fret of your capo under “Too low to sing?”. Then the app plays as high as you do.', show: { sketch: 'capo' } },
    ],
    begin: 2,
    turn: 2,
    mistakes: [
      { mistake: 'The other fingers move too.', notice: 'The whole chord wobbles or thuds, when only one note should change.', fix: 'Hold D without strumming. Put finger 4 down and lift it ten times, and watch fingers 1 and 3. They stay where they are. Then do the same with a strum.', show: { chords: ['D', 'Dsus4'], way: true } },
      { mistake: 'Finger 4 lies flat.', notice: 'In Dsus4 string 1 buzzes or stays dull.', fix: 'Bend its last joint and land on the tip, close to the wire. It is your weakest finger. It grows stronger by being used, not by pressing harder.', show: { art: 'tip' } },
      { mistake: 'The strum waits for the finger.', notice: 'There is a small hole in the strum every time the colour changes.', fix: 'Let the hand swing on and let the finger be late. A late note inside a steady strum sounds better than a strum with a hole in it.', show: { strum: [{ marks: GAP, beats: 4, chord: 'D' }, { marks: GAP, beats: 4, chord: 'Dsus4' }] } },
      { mistake: 'The capo makes the guitar sound sour.', notice: 'With the capo on, chords sound wrong that were fine without it, or one string buzzes.', fix: 'Tune the guitar, then put the capo on again: right behind the wire, straight across, no tighter than needed. Is one string still off? Turn its peg a little, and tune again when the capo is off.', show: { sketch: 'capo' } },
    ],
    drills: [
      { name: 'On and off', how: 'D, Dsus4, D, Dsus4: one strum for each, and only finger 4 moves. Count the changes for one minute. Then one minute of A and Asus4, then the slower pair once more.', goal: '40 with D and Dsus4. 30 is enough to go on.', kind: 'changes', pairs: [['D', 'Dsus4'], ['A', 'Asus4']], target: 30 },
      { name: 'A small tune in D', how: 'One bar each of D, Dsus4, D and Dsus2, with the strum D‑DU‑UDU. Listen to string 1: up, home, down, home. After a clean minute go up by 4.', goal: 'One minute at 84 without a stop', kind: 'strum', marks: GAP, beats: 4, chords: ['D', 'Dsus4', 'D', 'Dsus2'], from: 64, target: 84 },
      { name: 'The same in A', how: 'One bar each of A, Asus4, A and Asus2. Now the small tune is on string 2. The fingers on strings 4 and 3 stay down all the time.', goal: 'One minute at 84 without a stop', kind: 'strum', marks: GAP, beats: 4, chords: ['A', 'Asus4', 'A', 'Asus2'], from: 64, target: 84 },
      { name: 'Capo on', how: 'Put the capo on at fret 2, right behind the wire and straight across. Pick the six strings one by one, then take it off. Five times. No capo? Play D, Dsus4, D and Dsus2 instead, one strum for each.', goal: 'Four of five times all six strings ring', kind: 'tries', show: { sketch: 'capo' } },
    ],
    songs: [
      { id: 'ff', view: 'chords', wide: true, strum: GAP, full: true, tempos: [60, 72, 84], how: 'Four bars, round and round: D, Dsus4, D, Asus4. From D to Asus4 fingers 1 and 3 stay. Only finger 2 hops, from string 1 over to string 4. The box shows other fingers for Asus4: here yours are there already.' },
      { id: 'ff', view: 'chords', strum: GAP, tempos: [60, 72, 84], how: 'Now two chords share each bar, and the second one comes on beat 3. On the record a capo sits on fret 3. Here the app plays without one, so leave it off.' },
      { id: 'jp', view: 'chords', strum: GAP, changed: { 7: 'Dsus2' }, tempos: [100, 116, 133], how: 'The last two bars of this song are both D. Here the first of them is Dsus2: lift finger 2, and put it back for the last bar.' },
      { id: 'tb', view: 'chords', strum: GAP, changed: { 2: 'Asus2', 6: 'Asus2' }, tempos: [66, 74], how: 'The first two lines begin with two bars of A. Here the second of them is Asus2: lift finger 3. When D comes, it lands on the same string, one fret higher.' },
      {
        id: 'ts', view: 'chords', wide: true, strum: GAP, full: true, changed: { 2: 'A Asus2' }, tempos: [80, 100, 120], how: 'Four bars, round and round: D, G, A and Asus2. For Asus2 lift finger 3, so that string 2 rings open. Then comes D, and finger 3 lands on the same string, one fret higher than in A.',
        carol: { id: 'uh', view: 'chords', strum: EVERY, first: true, changed: { 2: 'Asus2', 6: 'Asus2' }, tempos: [80, 100], how: 'Bars 1 and 2 are both A, and so are bars 5 and 6. Here the second bar of each pair is Asus2: lift finger 3. Then comes D, where it lands on the same string, one fret higher.' },
      },
      { id: 'sa', view: 'tune', level: 2, tempos: [96, 120], how: 'A tune for the picking hand. It begins with three notes before the first bar, and the long notes last a whole bar.' },
      { id: 'os', view: 'tune', level: 2, tempos: [88, 100], how: 'A tune you know, with strokes down and up. In bars 1, 2, 5, 6, 13 and 14 one quick note follows a long one.' },
    ],
    enough: ['Did you count 30 or more changes with D and Dsus4?', 'Did you play Free Fallin’ for two minutes without a hole in the strum?'],
    fun: 'Have you got a capo? Put it on fret 3 and play Free Fallin’ on your own, without the app. That is where it sits on the record.',
    sessions: 6,
    from: [
      ['Justin Sandercoe', 'https://www.justinguitar.com/classes/beginner-guitar-course-grade-two'],
      ['Guitar Tricks', 'https://www.guitartricks.com/course/fundamentals2_lisa'],
      ['Wikipedia: Capo', 'https://en.wikipedia.org/wiki/Capo_(musical_device)'],
    ],
  },
  {
    id: 'fingers-that-stay',
    stage: 'Improver',
    title: 'Fingers that stay',
    goal: 'You can play the verse of Wonderwall while fingers 3 and 4 stay on their strings.',
    cue: 'Fingers 3 and 4 stay',
    chords: ['G 1-2-3-4', 'Em7', 'A7sus4', 'Cadd9'],
    check: {
      task: 'Change between Cadd9 and G with four fingers for one minute and count the changes. Fingers 3 and 4 stay down all the time. Then play the verse of Wonderwall for one minute, four strums down in each bar.',
      tools: [
        { kind: 'changes', pairs: [['Cadd9', 'G 1-2-3-4']], target: 40, enough: 30 },
        { kind: 'song', song: { id: 'wo', view: 'chords', part: 'Verse', wide: true, strum: EVERY, shapes: G4, tempos: [72], how: '' }, minutes: 1 },
      ],
      items: [
        { ask: 'Did you count 40 or more changes with Cadd9 and G 1-2-3-4?', card: 2 },
        { drill: 1, ask: 'Did fingers 3 and 4 stay down from the first change to the last?', fix: 0, alone: { task: 'Change between Cadd9 and G with four fingers for one minute. Look at fingers 3 and 4 the whole time.', tools: [{ kind: 'changes', pairs: [['Cadd9', 'G 1-2-3-4']], target: 40, enough: 30 }] } },
        { drill: 2, ask: 'Did you get through the verse of Wonderwall without a stop?', card: 3, alone: { task: 'Play the verse of Wonderwall for one minute, four strums down in each bar.', tools: [{ kind: 'song', song: { id: 'wo', view: 'chords', part: 'Verse', wide: true, strum: EVERY, shapes: G4, tempos: [72], how: '' }, minutes: 1 }] } },
        { ask: 'Does your hand feel fine afterwards?', fix: 1, alone: { task: 'Change between Cadd9 and G with four fingers for one minute. Press only as hard as the notes need.', tools: [{ kind: 'changes', pairs: [['Cadd9', 'G 1-2-3-4']], target: 40, enough: 30 }] } },
      ],
    },
    points: [
      { title: 'G with four fingers', text: 'Finger 2 on string 6, fret 3. Finger 1 on string 5, fret 2. Fingers 3 and 4 side by side at fret 3, on strings 2 and 1. The app calls this G 1‑2‑3‑4. For Em7 only finger 2 moves: to string 4, fret 2.', show: { chords: ['G 1-2-3-4', 'Em7'], way: true } },
      { title: 'Dsus4 and A7sus4', text: 'Fingers 3 and 4 are where they were in G. For Dsus4 lift finger 2 and put finger 1 on string 3, fret 2. Strum from string 4. For A7sus4 finger 1 moves one string over, to string 4. Strum that one from string 5.', show: { chords: ['Dsus4', 'A7sus4'], way: true } },
      { title: 'Cadd9', text: 'From G, fingers 1 and 2 each move one string towards the thin side: finger 2 to string 5, finger 1 to string 4. Nothing else happens. Cadd9 is a C with one bright note more. Strum from string 5.', show: { chords: ['G 1-2-3-4', 'Cadd9'], way: true } },
      { title: 'One shape, four chords', text: 'Look at the four boxes. Fingers 3 and 4 are the same in all of them: two notes that ring through the whole song. Only fingers 1 and 2 change. Both are down in Em7 and G, only finger 1 in Dsus4 and A7sus4.', show: { chords: ['Em7', 'G 1-2-3-4', 'Dsus4', 'A7sus4'] } },
      { title: 'Two fingers get tired', text: 'Fingers that never lift have no rest. Press only as hard as a clear note needs, close to the wire. Between two rounds let the hand hang down and shake it out. Stop for today when it hurts.', show: { art: 'press' } },
    ],
    begin: 2,
    turn: 2,
    mistakes: [
      { mistake: 'Fingers 3 and 4 lift with the others.', notice: 'At every change the two thin strings fall silent for a moment.', fix: 'Pick only strings 2 and 1, again and again, while fingers 1 and 2 change the chord in slow motion. The two notes have to ring through every change.', show: { chords: ['G 1-2-3-4', 'Cadd9'], way: true } },
      { mistake: 'You squeeze, and the hand aches.', notice: 'After one song the side of your hand below finger 4 hurts.', fix: 'Shake the hand out. Then press less, close to the wire, and bring your left elbow a little closer to your body, so that finger 4 reaches its string without stretching.', show: { art: 'press' } },
      { mistake: 'An open string in the middle is dead.', notice: 'String 3 only thuds, in Cadd9 or in A7sus4.', fix: 'Stand fingers 1 and 3 on their tips: one of them leans on string 3. Then pick that string alone until it rings.', show: { art: 'tip' } },
    ],
    drills: [
      { name: 'One finger walks', how: 'One minute of Em7 and G with four fingers, where only finger 2 moves. One minute of Dsus4 and A7sus4, where only finger 1 moves. Then the slower pair once more. Fingers 3 and 4 never leave their strings.', goal: '40 with each pair. 30 is enough to go on.', kind: 'changes', pairs: [['Em7', 'G 1-2-3-4'], ['Dsus4', 'A7sus4']], target: 30 },
      { name: 'One string over', how: 'One minute of Cadd9 and G with four fingers, one minute of Em7 and Cadd9, then the slower pair once more. Fingers 3 and 4 stay down through all of it.', goal: '40 with Cadd9 and G. 30 is enough to go on.', kind: 'changes', pairs: [['Cadd9', 'G 1-2-3-4'], ['Em7', 'Cadd9']], target: 30 },
      { name: 'Two stay, the rest walk', how: 'One bar each of Em7, Cadd9, Dsus4 and A7sus4, with the strum D‑DU‑UDU. Once in every round look at fingers 3 and 4: they have not moved. After a clean minute go up by 4.', goal: 'One minute at 84 without a stop', kind: 'strum', marks: GAP, beats: 4, chords: ['Em7', 'Cadd9', 'Dsus4', 'A7sus4'], from: 64, target: 84 },
    ],
    songs: [
      { id: 'wo', view: 'chords', part: 'Verse', wide: true, strum: EVERY, shapes: G4, full: true, tempos: [60, 72, 87], how: 'The verse: Em7, G, Dsus4 and A7sus4, a bar each. G is the one with four fingers. Fingers 3 and 4 stay down from the first bar to the last.' },
      { id: 'wo', view: 'chords', part: 'Verse', strum: GAP, shapes: G4, tempos: [60, 72, 87], how: 'The verse again, now with two chords in each bar: Em7 and G, then Dsus4 and A7sus4. The second chord of a bar comes on beat 3.' },
      { id: 'wo', view: 'chords', strum: GAP, shapes: G4, loop: [5, 6], tempos: [60, 72, 87], how: 'Verse and chorus. The chorus begins in bar 5 with Cadd9. From Cadd9 to Em7 fingers 1 and 2 change places. On the record a capo sits on fret 2. Here the app plays without one, so leave it off.' },
      { id: 'ag', view: 'chords', strum: WALTZ, swap: { C: 'Cadd9' }, shapes: G4, tempos: [54, 66, 72], how: 'An old song with the new shapes: G with four fingers, and Cadd9 where it used to have C. From G to D finger 3 can stay as well. It counts to three.' },
      {
        id: 'pf', view: 'chords', strum: 'DddDdd', swap: { C: 'Cadd9', Em: 'Em7' }, shapes: G4, tempos: [120, 150, 190], how: 'Fingers 3 and 4 stay down through G, Em7 and Cadd9. For D finger 3 stays and finger 4 lifts. It counts to six. The full strum is strong on 1 and 4, with light strokes in between.',
        carol: { id: 'sn', view: 'chords', strum: WALTZ, swap: { C: 'Cadd9', Em: 'Em7' }, shapes: G4, tempos: [60, 72, 84], how: 'A carol with Cadd9, Em7 and G with four fingers. Fingers 3 and 4 only lift for D7. It counts to three.' },
      },
      { id: 'ds', view: 'tune', level: 2, tempos: [88, 100, 112], how: 'A tune you know, with strokes down and up. Open strings and frets 1 and 2 do most of it, so fingers 3 and 4 can rest.' },
      { id: 'au', view: 'tune', level: 2, tempos: [84, 100], how: 'Another tune you know, as a rest for the left hand. The long notes at the end of each line last three beats.' },
    ],
    enough: ['Did you count 30 or more changes with Cadd9 and G 1-2-3-4?', 'Did you play the verse of Wonderwall for two minutes while fingers 3 and 4 stayed down?'],
    sessions: 8,
    from: [
      ['Justin Sandercoe', 'https://www.justinguitar.com/classes/beginner-guitar-course-grade-two'],
      ['Andy Crowley', 'https://www.andyguitar.co.uk/courses/improver-courses'],
      ['Guitar Tricks', 'https://www.guitartricks.com/course/fundamentals2_lisa'],
    ],
  },
  {
    id: 'the-muted-stroke',
    stage: 'Improver',
    title: 'The muted stroke',
    goal: 'You can mute single strokes inside a strum, and strum between the beats.',
    cue: 'Hand and pick land together',
    chords: [],
    check: {
      task: 'Hold G and play the strum with the muted strokes for one minute: down, mute-up, up-mute-up. Then hold A and strum only between the beats for one minute, with your foot on the beat.',
      tools: [
        { kind: 'strum', marks: MUTED, beats: 4, chords: ['G'], from: 72, target: 72 },
        { kind: 'strum', marks: BETWEEN, beats: 4, chords: ['A'], from: 72, target: 72 },
      ],
      items: [
        { ask: 'Were the strokes on beats 2 and 4 muted, with no notes in them, in at least four bars out of five?', card: 0, alone: { task: 'Hold G and play the strum with the muted strokes for one minute: down, mute-up, up-mute-up.', tools: [{ kind: 'strum', marks: MUTED, beats: 4, chords: ['G'], from: 72, target: 72 }] } },
        { drill: 2, ask: 'Did your hand keep swinging after every muted stroke, without a hole in the strum?', fix: 1, alone: { task: 'Hold G and play the strum with the muted strokes for one minute. Listen to the up stroke after each of them.', tools: [{ kind: 'strum', marks: MUTED, beats: 4, chords: ['G'], from: 72, target: 72 }] } },
        { drill: 1, ask: 'Between the beats, did your foot stay on the beat for the whole minute?', card: 2, alone: { task: 'Hold A and strum only between the beats for one minute. Your foot taps on the beat.', tools: [{ kind: 'strum', marks: BETWEEN, beats: 4, chords: ['A'], from: 72, target: 72 }] } },
      ],
    },
    points: [
      { title: 'A stroke that only clicks', text: 'Strum down, and let the side of your right hand land on all six strings at the same moment, between sound hole and bridge. You hear a dry click and no notes: a muted stroke. If notes ring on, move the hand towards the sound hole.', show: { art: 'chop' } },
      { title: 'Muted on 2 and 4', text: 'Take the strum you know: down, down-up, up-down-up. Mute the strokes down on beats 2 and 4. Beat 1 rings and the up strokes ring. The muted strokes sit where a drummer hits the small drum. Say it: ring, mute-up, up-mute-up.', show: { strum: [{ marks: MUTED, beats: 4, notes: { 2: 'mute', 6: 'mute' } }] } },
      { title: 'Between the beats', text: 'Now the other way round: nothing on the beat, a short stroke down on every “and”. Tap your foot on the beat and strum while it is in the air. Your hand swings up with the beat and down in between. This is the pulse of reggae.', show: { strum: [{ marks: BETWEEN, beats: 4, notes: { 0: 'foot', 2: 'foot', 4: 'foot', 6: 'foot' } }] } },
      { title: 'Keep it short', text: 'A stroke between the beats should not ring for long. Right after it, lay the side of your hand on the strings, and lift it for the next one. Ring, stop, ring, stop. The silence on the beat belongs to the rhythm.', show: { strum: [{ marks: BETWEEN, beats: 4, notes: { 0: 'stop', 1: 'ring', 2: 'stop', 3: 'ring', 4: 'stop', 5: 'ring', 6: 'stop', 7: 'ring' } }] } },
    ],
    begin: 2,
    turn: 2,
    mistakes: [
      { mistake: 'The muted stroke still has notes in it.', notice: 'On beats 2 and 4 you hear a soft chord and no dry click.', fix: 'Move the hand a little towards the sound hole and lay it on all six strings. Then play eight muted strokes in a row, slowly. Hand and pick arrive together: a hand that comes late lets the notes through.', show: { art: 'chop' } },
      { mistake: 'The strum stops for the muted stroke.', notice: 'After it there is a small hole, and the next up stroke comes late.', fix: 'Play four bars of the strum as you know it. Then mute only the stroke on beat 2. When that runs, mute the one on beat 4 as well.', show: { strum: [{ marks: 'D-XU-UDU', beats: 4, label: 'First only on 2' }, { marks: MUTED, beats: 4, label: 'Then on 2 and 4' }] } },
      { mistake: 'Your strokes slide onto the beat.', notice: 'After a few bars the chord sounds at the moment your foot comes down.', fix: 'Stop. Tap four beats with the foot alone, then start again and say “and” out loud with every stroke. Go slower until it holds for eight bars.', show: { strum: [{ marks: BETWEEN, beats: 4, notes: { 1: 'and', 3: 'and', 5: 'and', 7: 'and' } }] } },
      { mistake: 'You hit the strings with your hand.', notice: 'The muted stroke is louder than the strums around it, or the side of your hand is sore.', fix: 'Let the hand fall, do not hit. A muted stroke needs less force than a strum. Try it so softly that you can hardly hear it, then a little more.' },
    ],
    drills: [
      { name: 'Ring, mute', how: 'Hold G. Four strokes down in a bar: beats 1 and 3 ring, beats 2 and 4 are muted. After a clean minute go up by 4.', goal: 'One minute at 80, with no notes in the muted strokes', kind: 'strum', marks: 'D-X-D-X-', beats: 4, chords: ['G'], from: 60, target: 80 },
      { name: 'Only the “and”', how: 'A, D, A and E, a bar each. Your foot taps on the beat, and your hand strums down between the beats, short, on the thin strings.', goal: 'One minute at 74, and the foot stays on the beat', kind: 'strum', marks: BETWEEN, beats: 4, chords: ['A', 'D', 'A', 'E'], from: 54, target: 74 },
      { name: 'Muted inside the strum', how: 'One bar of G, one bar of C, with the whole strum: down, mute-up, up-mute-up. If it falls apart, play a bar of plain strokes down and come back.', goal: 'One minute at 76 without a stop', kind: 'strum', marks: MUTED, beats: 4, chords: ['G', 'C'], from: 56, target: 76 },
      { name: 'Alone for two bars', how: 'Hold Em and play the strum with the muted strokes. The click of the app falls silent for two bars out of four. Your muted strokes keep the time until it comes back.', goal: 'Together again four times out of five, at 76', kind: 'strum', marks: MUTED, beats: 4, chords: ['Em'], from: 60, target: 76, click: 'drop' },
    ],
    songs: [
      { id: 'iy', view: 'chords', strum: MUTED, full: true, tempos: [60, 68, 76], how: 'G, D, Em and C, a bar each, with muted strokes on beats 2 and 4. The record has muted strokes too, and a capo on fret 4. Here the app plays without one.' },
      { id: 'tb', view: 'chords', strum: BETWEEN, full: true, tempos: [60, 66, 74], how: 'Only between the beats, short and light. Every chord lasts at least a bar, so your mind is free for the foot: it taps on the beat and the hand answers.' },
      { id: 'sb', view: 'chords', strum: MUTED, full: true, tempos: [66, 84, 100], how: 'G and Em last two bars each, so there is time to listen to the muted strokes. They should be as even as a clock.' },
      { id: 'rt', view: 'chords', wide: true, strum: MUTED, tempos: [72, 86, 102], how: 'Am, G, C and C again, with the muted strokes. If the change to G costs you one of them, leave it out and catch the next.' },
      { id: 'bl', view: 'tune', level: 2, electric: true, tempos: [74, 82, 90], how: 'All twelve bars of the riff: long-short, long-short. On the electric, rest the side of your hand on the thick strings you do not play, close to the bridge.' },
      { id: 'fe', view: 'tune', level: 2, loop: [1, 4], tempos: [66, 88, 108], how: 'The start of a famous piano piece. Your left hand has little to do in this step, so here is work for it: fret 4 on string 2 is for finger 4. It counts to three. Slow is right.' },
      { id: 'al', view: 'tune', level: 2, tempos: [70, 84], how: 'A slow tune, as a rest for the strumming hand.' },
    ],
    enough: ['Did you play the strum for one minute at 72 without a hole, and without notes in the muted strokes?', 'Did you play one song for two minutes between the beats, with your foot on the beat?'],
    sessions: 8,
    from: [
      ['Justin Sandercoe', 'https://www.justinguitar.com/classes/intermediate-guitar-course-grade-four'],
      ['Wikipedia: Skank', 'https://en.wikipedia.org/wiki/Skank_(guitar)'],
      ['Wikipedia: Strum', 'https://en.wikipedia.org/wiki/Strum'],
    ],
  },
  {
    id: 'bass-note-then-strum',
    stage: 'Improver',
    title: 'Bass note, then strum',
    goal: 'You can pick the bass note, strum the rest, and walk on the thick strings to the next chord.',
    cue: 'One string, then the rest',
    chords: ['C7', 'G7'],
    check: {
      task: 'Play G, C, D and G, a bar each, with bass and strum for one minute: the bass string on 1 and 3, a strum on 2 and 4. Look at the screen, not at your hand. Then play Bass walk in C twice, and strum where the tab has a gap.',
      tools: [
        { kind: 'strum', marks: BASS, beats: 4, chords: ['G', 'C', 'D', 'G'], from: 80, target: 80 },
        { kind: 'song', song: { id: 'bw', view: 'tune', level: 2, tempos: [72], how: '' }, minutes: 1 },
      ],
      items: [
        { ask: 'Did you hit the right bass string in at least four bars out of five, without looking at your hand?', fix: 0, alone: { task: 'Play G, C, D and G with bass and strum for one minute. Look at the screen, not at your hand.', tools: [{ kind: 'strum', marks: BASS, beats: 4, chords: ['G', 'C', 'D', 'G'], from: 80, target: 80 }] } },
        { ask: 'Did bass and strum go on through every change for the whole minute, without a stop?', card: 0, alone: { task: 'Play G, C, D and G with bass and strum for one minute, a bar each.', tools: [{ kind: 'strum', marks: BASS, beats: 4, chords: ['G', 'C', 'D', 'G'], from: 80, target: 80 }] } },
        { drill: 2, ask: 'In Bass walk in C, did all three walks arrive on the 1 of the next bar, both times through?', card: 3, alone: { task: 'Play Bass walk in C twice. Strum where the tab has a gap.', tools: [{ kind: 'song', song: { id: 'bw', view: 'tune', level: 2, tempos: [72], how: '' }, minutes: 1 }] } },
        { drill: 1, ask: 'Pick the strings of C7 and G7 one by one. Does each of them ring?', card: 2, alone: { task: 'Play C7 and pick its strings one by one. Then do the same with G7.', tools: [{ kind: 'strings', chords: ['C7'] }, { kind: 'strings', chords: ['G7'] }] } },
      ],
    },
    points: [
      { title: 'One string, then the rest', text: 'Every chord has a lowest note, its bass note: string 6 under G and E, string 5 under C and A, string 4 under D. Pick that string alone on 1 and 3. Strum the thin strings lightly on 2 and 4.', show: { strum: [{ marks: BASS, beats: 4, chord: 'G', notes: { 0: 'string 6', 4: 'string 6' } }, { marks: BASS, beats: 4, chord: 'C', notes: { 0: 'string 5', 4: 'string 5' } }] } },
      { title: 'Two bass notes in turn', text: 'Now another bass note comes on 3. C and A: string 5, then 4. D: string 4, then 3. G: string 6, then 4. E and E7: string 6, then 5. The app plays the lower one both times. You take turns.', show: { strum: [{ marks: BASS, beats: 4, chord: 'C', notes: { 0: 'string 5', 4: 'string 4' } }, { marks: BASS, beats: 4, chord: 'G', notes: { 0: 'string 6', 4: 'string 4' } }] } },
      { title: 'C7 and G7 lead on', text: 'C7 is C with finger 4 on string 3, fret 3. It wants to move on, to F. For G7 hold C and move fingers 3 and 2 one string towards the thick side and finger 1 over to string 1. G7 leads home to C.', show: { chords: ['C', 'C7', 'G7'], way: true } },
      { title: 'Three notes walk', text: 'From G or G7 to C the bass can walk. On beat 3 lift finger 2 and pick string 5 open. On beat 4 put it back: fret 2. On 1 finger 3 lands on fret 3, the bass note of C. Count: 3, 4, 1.', show: { tab: 'bw', bars: [6, 7], under: 'counts' } },
      { title: 'Bass and strum in three', text: 'In a song that counts to three the bass note comes once, on 1, and two light strums follow on 2 and 3. With two bass notes in turn, the other one comes in the next bar.', show: { strum: [{ marks: BASS3, beats: 3, chord: 'G', notes: { 0: 'string 6' } }, { marks: BASS3, beats: 3, chord: 'G', notes: { 0: 'string 4' } }] } },
      { title: 'The same walk to F', text: 'From C7 to F the same fingers walk on string 4: open, fret 2, and on the 1 fret 3, the bass note of F. From F back to C the walk goes down: string 4, fret 2, then open, then string 5, fret 3.', show: { tab: 'bw', bars: [2, 3], under: 'counts' } },
    ],
    begin: 2,
    turn: 2,
    mistakes: [
      { mistake: 'The pick hits the wrong string.', notice: 'The bass note is not the lowest note of the chord, or two strings sound at once.', fix: 'Play only the bass notes of G, C and D, a bar each, without strums and without looking. When eight bars in a row are right, put the strums back.', show: { strum: [{ marks: 'B---B---', beats: 4, label: 'First only the bass notes' }, { marks: BASS, beats: 4, label: 'Then with the strums' }] } },
      { mistake: 'The pick gets stuck on the bass string.', notice: 'The bass note twangs or comes late, and the strum after it stumbles.', fix: 'Let less of the pick show and pick the string with a small stroke towards the floor. The hand keeps swinging as in a strum, only smaller.', show: { art: 'depth' } },
      { mistake: 'The strum is as loud as the bass note.', notice: 'You hear chords on every beat and no bass line under them.', fix: 'Strum only strings 3, 2 and 1, and more softly than the bass note. Say “bass, strum” as you play, the first word louder.' },
      { mistake: 'The walk comes late.', notice: 'The three notes are right, but the next chord arrives after the 1.', fix: 'Your left hand may leave the chord early: let go on beat 3 and give the fingers to the walk. Play the walk alone four times, then with the bar before it.', show: { tab: 'bw', bars: [2, 3], under: 'counts' } },
    ],
    drills: [
      { name: 'Bass, strum', how: 'G, C, D and G, a bar each: the bass string on 1 and 3, a light strum on 2 and 4. Look at the screen, not at your hand. After a clean minute go up by 4.', goal: 'One minute at 80 with the right bass strings', kind: 'strum', marks: BASS, beats: 4, chords: ['G', 'C', 'D', 'G'], from: 60, target: 80 },
      { name: 'To the 7th and home', how: 'One minute of C and C7, where only finger 4 moves. One minute of G7 and C, where three fingers move, each to the string next to it. Then the slower pair once more.', goal: '20 with G7 and C', kind: 'changes', pairs: [['C', 'C7'], ['G7', 'C']], target: 20 },
      { name: 'The walk, round and round', how: 'Bars 2 and 3 of Bass walk in C first. Strum where the tab has a gap. Five rounds are a set. When all five are clean, the piece grows by one bar. When it is whole, it gets faster. If F does not ring, play Fmaj7.', goal: 'Bars 2 to 5 clean at 80', kind: 'loop', song: { id: 'bw', view: 'tune', level: 2, tempos: [56, 80], how: '' }, bars: 2, within: [2, 5], from: 56, target: 80 },
      { name: 'Four chords, four bass notes', how: 'C, C7, F and G7, a bar each, with bass and strum. The bass notes are on strings 5, 5, 4 and 6. If F does not ring, play Fmaj7: its bass note is on the same string.', goal: 'One minute at 76 with the right bass strings', kind: 'strum', marks: BASS, beats: 4, chords: ['C', 'C7', 'F', 'G7'], from: 56, target: 76 },
    ],
    songs: [
      { id: 'jp', view: 'chords', strum: BASS, full: true, tempos: [80, 108, 133], how: 'G, C and D, a bar each. The bass notes are on strings 6, 5 and 4. The last two bars are both D, so string 4 comes four times in a row there.' },
      { id: 'os', view: 'chords', strum: BASS, tempos: [60, 80, 100], how: 'A, D and E7 with bass and strum: string 5 under A, string 4 under D, string 6 under E7. In bars 7 and 15 the chord changes in the middle, and each chord gets one bass note and one strum.' },
      { id: 'sa', view: 'chords', strum: BASS, tempos: [80, 100, 120], how: 'Long rows of G: take two bass notes in turn, string 6, then string 4. Before the C in bar 11 you can walk, on beats 3 and 4: string 5 open, then fret 2. The app does not walk with you.' },
      { id: 'ag', view: 'chords', strum: BASS3, tempos: [54, 66, 72], how: 'In three: bass, strum, strum, with one bass note in a bar. Where G lasts longer than one bar, take turns: string 6, string 4, string 6.' },
      {
        id: 'bra', view: 'chords', strum: BASS3, changed: { 8: 'G7', 12: 'G7' }, loop: [8, 9], tempos: [54, 66, 80], how: 'In three: bass, strum, strum. In bars 8 and 12 G7 leads on to C. There you can walk, on beats 2 and 3: string 5 open, then fret 2. The app does not walk with you.',
        carol: { id: 'lu', view: 'chords', strum: BASS3, tempos: [60, 76, 92], how: 'A carol in three: bass, strum, strum. Where G7 lasts two bars, you can walk to C in the second one: string 5 open and fret 2, on beats 2 and 3. The app does not walk with you.' },
      },
      { id: 'bw', view: 'tune', level: 2, after: 6, tempos: [56, 68, 80], how: 'Our own exercise. The app plays only the bass notes in the tab. Where no number stands, strum the thin strings: on 2 and 4, and in the bars with a walk only on 2. Let the last note ring.' },
      { id: 'sf', view: 'tune', level: 2, tempos: [84, 96], how: 'A tune you know, on the three thin strings, as a rest from the bass strings. Let every long note ring to its end.' },
    ],
    enough: ['Did you hit the right bass string in four bars out of five, without looking at your hand?', 'Did you play Bass walk in C twice, and did every walk arrive on the 1?'],
    fun: 'Play a song you know by heart with bass and strum, without the app. Where a chord lasts long, take two bass notes in turn.',
    sessions: 8,
    from: [
      ['Hal Leonard Guitar Method', 'https://www.halleonard.com/product/699020/hal-leonard-guitar-method-book-2'],
      ['Wikipedia: Carter Family picking', 'https://en.wikipedia.org/wiki/Carter_Family_picking'],
    ],
  },
];
