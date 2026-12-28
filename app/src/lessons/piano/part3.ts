import type { CheckItem, Exercise, Show, Step } from '../types';

/** The eight keys from C to C with the thumb passing under. */
const EIGHT: Show = { keys: { r: [[60, 1], [62, 2], [64, 3], [65, 1], [67, 2], [69, 3], [71, 4], [72, 5]] } };
/** The left hand on the whole chords. */
const C_LEFT: Show = { keys: { l: [[48, 5], [52, 3], [55, 1]] } };
const FOUR_CHORDS: Show = { pedal: ['C', 'F', 'G7', 'C'] };

const NEW_LINE: Exercise = { kind: 'read', starts: [60, 64, 67], rhythm: '1 1 2 | 1 1 2', skips: true };
const LULLABY: Exercise = { kind: 'song', song: { id: 'bra', view: 'tune', level: 2, tempos: [72], how: 'Now Brahms’ Lullaby for a minute, with one low note in each bar. Keep your eyes on the notes.' }, minutes: 1 };
const SAINTS: Exercise = { kind: 'song', song: { id: 'sa', view: 'tune', level: 4, tempos: [72], how: 'Now When the Saints for a minute with these chords. Listen for the tune: is it louder than the chords?' }, minutes: 1 };
const LET_IT_BE: Exercise = { kind: 'song', song: { id: 'lb', view: 'chords', level: 3, tempos: [66], how: 'Now Let It Be for a minute with both hands, a deep note on the left and the chord on the right.' }, minutes: 1 };

/** What to do for a question that comes back alone, where several questions of a step need the same. */
const UP_AND_DOWN: CheckItem['alone'] = { task: 'Right hand: play the eight white keys from middle C to the next C and back, slowly, with the fingers in the picture.', tools: [{ kind: 'tries', show: EIGHT }] };
const FOUR_WITH_FOOT: CheckItem['alone'] = { task: 'Left hand: play C, F, G7 and C, three notes each, four slow counts for every chord, and join them with the right pedal.', tools: [{ kind: 'tries', show: FOUR_CHORDS }] };

export const part3: Step[] = [
  {
    id: 'thumb-under',
    stage: 'Beginner',
    title: 'The thumb passes under',
    goal: 'You can play more than five keys in a row, because the thumb passes under the hand and the fingers pass over the thumb.',
    cue: 'The thumb sets off early',
    chords: [],
    check: {
      task: 'Play the second half of Happy Birthday once with both hands, two notes for each chord. After that, play the eight white keys from middle C to the next C and back with your right hand. The picture shows the fingers.',
      show: EIGHT,
      tools: [{ kind: 'loop', song: { id: 'hb', view: 'tune', level: 3, tempos: [72], how: '' }, bars: 4, within: [5, 8], from: 72, target: 84 }],
      first: 'First play the eight keys from middle C up and back. Up: 1 2 3 1 2 3 4 5. Down: the same fingers backwards. Then answer.',
      items: [
        { ask: 'Were the eight keys connected, up and down, also where the thumb passes?', fix: 1, alone: UP_AND_DOWN },
        { ask: 'Did your elbow stay loose at your side when the thumb passed under?', fix: 2, alone: UP_AND_DOWN },
        { drill: 1, ask: 'Did you get from bar 5 to bar 6 of Happy Birthday without a stop?', card: 2, alone: { task: 'Play bars 5 to 8 of Happy Birthday once with both hands.', tools: [{ kind: 'loop', song: { id: 'hb', view: 'tune', level: 3, tempos: [72], how: '' }, bars: 4, within: [5, 8], from: 72, target: 84 }] } },
      ],
    },
    points: [
      { title: 'Eight keys, five fingers', text: 'From one C to the next there are eight white keys, and you have five fingers. So after finger 3 the thumb passes under the hand and plays F. Then there are enough fingers for the rest: 2, 3, 4, 5.', show: EIGHT },
      { title: 'The thumb sets off early', text: 'When finger 2 plays D, the thumb lets go of C and starts to move under the hand. When finger 3 plays E, the thumb is already waiting above F. Then it only has to go down.', show: { art: 'piano-thumb-good' } },
      { title: 'Going down: over the thumb', text: 'On the way down the thumb stays on its key until a finger has reached over it. In Happy Birthday it is finger 2: bar 5 ends on C with the thumb, and bar 6 begins on B with finger 2.', show: { staff: { r: 'G5:1,5 E5:1,3 C5:1,1 | B4:1,2 A4:1,1 F5:0.75,5 F5:0.25', beats: 3 } } },
      { title: 'From G to the high G', text: 'In bar 4 of Happy Birthday the thumb plays “hap-py” on G. The next note is the G above it, with finger 5. Open your hand while the thumb is still playing. Is that too far? Then let the whole hand jump.', show: { keys: { r: [[67, 1], [79, 5]] }, from: 60, to: 84 } },
      { title: 'A dance that is a scale', text: 'A scale is a row of keys, one after the other. In the Can-can the tune jumps up to high C and runs down a whole scale to middle C: 5 4 3 2 1, and then finger 3 goes over the thumb to E.', show: { staff: { r: 'C4:1,1 C5:1,5 B4:1,4 A4:1,3 | G4:1,2 F4:1,1 E4:1,3 D4:1,2 | C4:4,1' } } },
      { title: 'The arm carries the hand', text: 'The thumb does not travel alone. While it passes under, your forearm glides a little to the right. When F sounds, all five fingers are above their new keys: F, G, A, B, C. The wrist stays level.', show: { keys: { r: [[65, 1], [67, 2], [69, 3], [71, 4], [72, 5]] }, from: 60, to: 76 } },
      { title: 'Sharp, flat and natural', text: '♯, sharp: play the next key to the right, here the black one. ♭, flat: play the next key to the left. ♮, natural: the white key again. A sign counts until the bar ends. At the start of a row it counts in every bar.', show: { staff: { r: 'D#5:0.5,4 B4:0.5,2 D#5:1,4 D5:0.5,4 Bb4:0.5,2 D5:1,4', words: ['D sharp', 'B', 'D sharp', 'D', 'B flat', 'D'] } } },
    ],
    mistakes: [
      { mistake: '“Hap-py” takes two beats.', notice: 'Count along: “birth-” should come on the next 1, but it comes one beat late.', fix: 'Both notes belong to beat 3, the first one long and the second one very short. Say “one, two, hap-py” in time a few times. Then play it just as you said it.' },
      { mistake: 'There is a gap before the thumb.', notice: 'C, D and E are connected, and then it is silent for a moment before F.', fix: 'Play only E and F, back and forth, with 3 and 1. Hold E until F sounds. After ten times put C and D in front again.', show: { art: 'piano-thumb-good' } },
      { mistake: 'The elbow swings out to help the thumb.', notice: 'Your upper arm moves away from your side, and the note with the thumb is louder than the others.', fix: 'Send the thumb off one note earlier and let the forearm glide sideways. Play the four notes very slowly and look only at your elbow.', show: { art: 'piano-thumb' } },
    ],
    drills: [
      { name: 'Four notes, then eight', how: 'Right hand: C D E F with 1 2 3 1, and back with 3 2 1. Hold every note until the next one sounds. When this is smooth, go on after F: G A B C with 2 3 4 5, and all the way back.', goal: 'Four of five without a gap at the thumb', kind: 'tries', show: EIGHT },
      { name: 'From “birthday dear” to the end', how: 'The second half of Happy Birthday with both hands, first bars 5 and 6. The right hand goes over the thumb from C to B, and at the same moment the left hand changes to F.', goal: 'Bars 5 to 8 clean at 72', kind: 'loop', song: { id: 'hb', view: 'tune', level: 3, tempos: [50, 72], how: '' }, bars: 2, within: [5, 8], from: 50, target: 72 },
      { name: 'Finger 3 over the thumb', how: 'First only bars 8 and 9 of the Can-can. F with the thumb, then finger 3 goes over it to E. When that is safe, bar 7 joins in, and you have the way from middle C up to high C and all the way down.', goal: 'Bars 7 to 9 clean at 72', kind: 'loop', song: { id: 'cc', view: 'tune', level: 1, tempos: [52, 72], how: '' }, bars: 2, within: [7, 9], start: 8, from: 52, target: 72 },
    ],
    songs: [
      { id: 'hb', view: 'tune', level: 1, loop: [5, 6], tempos: [60, 72, 90], how: 'Sing it once before you play. It begins on beat 3, with “hap-py”. In bar 5 the hand goes down G, E, C with 5, 3, 1, and then finger 2 goes over the thumb to B.' },
      { id: 'hb', view: 'tune', level: 3, loop: [5, 8], tempos: [60, 72, 84], how: 'The left hand comes in on “birth-”, not on “hap-py”. Every chord is held for the whole bar. Only bar 7 has two: C, and G7 on beat 3.' },
      { id: 'cc', view: 'tune', level: 1, loop: [7, 9], tempos: [60, 76, 92], how: 'The whole dance. The second half is from step 7. In bar 7 the thumb plays middle C, finger 5 takes high C, and the tune runs down all eight keys. Play the run alone first. Each key stays down until the next one sounds.' },
      { id: 'tw', view: 'tune', level: 3, tempos: [66, 80], how: 'Nothing passes under here. In bars 1 and 9 the arm carries the hand one key up. Then finger 4 plays G, because A comes next. The left hand stays soft while the right one travels.' },
      { id: 'mou', view: 'tune', level: 1, after: 7, loop: [2, 3], tempos: [44, 54, 66], how: 'Four bars, twice. In bar 2 fingers 4, 2 and 4 slide one key down and play the same again. Do you hear the slide? In bar 3 the thumb takes C right after the E, so finger 5 reaches the high A.' },
      { id: 'can', view: 'tune', level: 4, hand: 'r', loop: [2, 3], tempos: [60, 72, 84], how: 'You play the tune, two beats for each note, and the app plays the chords. Nearly all of it moves from key to key. In bar 3 finger 2 goes over the thumb to G, in bar 7 finger 3 to E.' },
    ],
    enough: ['Did C D E F and back work without a gap in three of five tries?', 'Did you play the tune of Happy Birthday to the end without a stop, at any speed?'],
    note: 'A thumb that is a little louder than the others is fine for now.',
    fun: 'Play Happy Birthday by ear and begin on C instead of G. You need only one black key, and it comes near the end.',
    rhythms: ['1 1 1 | 2 0.75 0.25', '1 1 1 1 | 2 2', '2 2 | 1 1 1 1', '0.5 0.5 0.5 0.5 0.5 0.5 1 | 0.5 0.5 1 0.5 0.5 1'],
    reads: [{ kind: 'read', starts: [60, 62], rhythm: '1 1 1 1 | 1 1 2' }],
    sessions: 7,
    begin: 3,
    turn: 1,
    from: [
      ['Doug Hanvey on the Taubman approach', 'https://www.leilaviss.com/blog/fresh-ideas/technique-fundamentals-according-to-the-taubman-approach'],
      ['Bruce Berr', 'https://pianoinspires.com/from-the-archives-how-do-you-teach-students-to-plan-fingering/'],
      ['Jennifer MacRitchie and others', 'https://www.frontiersin.org/articles/10.3389/fpsyg.2019.02868/pdf'],
    ],
  },
  {
    id: 'read-jumps',
    stage: 'Beginner',
    title: 'Jumps on the page',
    goal: 'You can see a jump in the notes and play it with the right finger, without naming every note.',
    cue: 'See the jump, then play',
    chords: [],
    check: {
      task: 'First a new line with jumps that you have never seen. Say “step”, “jump” or “same” for each note, then play it. After that play Brahms’ Lullaby for a minute with one low note in each bar, and keep your eyes on the notes.',
      tools: [NEW_LINE, LULLABY],
      items: [
        { drill: 2, ask: 'Did you play the new line with at most one wrong key?', card: 0, alone: { task: 'Read one new line with jumps. Say “step”, “jump” or “same” first, then play it.', tools: [NEW_LINE] } },
        { drill: 2, ask: 'Did you play on without a stop at the wide jumps into bar 9 and bar 13?', card: 4, alone: { task: 'Play Brahms’ Lullaby for a minute with one low note in each bar. Watch the jumps into bar 9 and bar 13.', tools: [LULLABY] } },
        { ask: 'Did your right hand stay in one place from bar 4 to the rest in bar 6?', fix: 1, alone: { task: 'Play bars 4 to 6 of Brahms’ Lullaby once with one low note in each bar. Watch your right hand.', tools: [{ kind: 'loop', song: { id: 'bra', view: 'tune', level: 2, tempos: [72], how: '' }, bars: 3, within: [4, 6], from: 72, target: 84 }] } },
      ],
    },
    points: [
      { title: 'From line to line', text: 'You know the step: from a line to the space beside it. From a line to the next line is a small jump, and one white key is left out. From space to space it is the same. Brahms’ Lullaby begins with one, from E to G.', show: { staff: { r: '-:2 E4:0.5,1 E4:0.5 | G4:1.5,2 E4:0.5,1 E4:1', beats: 3, words: ['start', 'same', 'jump', 'jump', 'same'] } } },
      { title: 'C, E and G, left hand', text: 'In the lower staff C, E and G stand in three spaces, one above the other. So each time one key is left out, and the fingers are 5, 3 and 1. Remember this picture. It is a whole chord, one note at a time.', show: { staff: { l: 'C3:1,5 E3:1,3 G3:1,1 E3:1,3 | C3:4,5' } } },
      { title: 'Four notes to know by sight', text: 'Middle C and G you know from step 3. Here are two more: high C is in the third space from below, and high F on the top line. Find any other note from the nearest of these four.', show: { staff: { r: 'C4:1 G4:1 C5:1 F5:1', words: ['middle C', 'G', 'high C', 'high F'] } } },
      { title: 'Leave a finger out too', evening: 4, text: 'As long as the hand stays in its place, the fingers do what the notes do. In bar 2 of Drunken Sailor the tune climbs from D to F to A. Each time a key is left out, and a finger with it: 1, 3, 5.', show: { staff: { r: 'A4:1,5 D4:1,1 F4:1,3 A4:1,5', words: ['drunk-', 'en', 'sail-', 'or'] } } },
      { title: 'Wide jumps: look where they land', text: 'Do not count the lines of a wide jump. Name the note where it lands. In bar 8 of Brahms’ Lullaby the thumb plays middle C, and the next note is high C. Finger 5 played it just before the rest, so it knows the way back.', show: { staff: { r: 'C5:1,5 -:1 C4:0.5,1 C4:0.5 | C5:2,5 A4:0.5,3 F4:0.5,1', beats: 3, words: ['high C', 'middle C', '', 'high C', '', ''] } } },
      { title: 'The same bars again', text: 'Look for what comes back before you play a new page. In Brahms’ Lullaby bars 13 and 14 are bars 9 and 10 once more. In My Bonnie the first four bars return as bars 9 to 12. What you know already you need not read.', show: { staff: { r: 'C5:2,5 A4:0.5,3 F4:0.5,1 | G4:2,2 E4:0.5,3 C4:0.5,1', beats: 3, words: ['früh,', 'wenn', 'Gott', 'will,', 'wirst', 'du'] } } },
    ],
    mistakes: [
      { mistake: 'You name every note before you play it.', notice: 'The tune stops at every note, also where the next key is just beside the last one.', fix: 'Say only “step”, “jump” or “same”, with up or down. You need a name for the first note of a line and after a wide jump, nowhere else.' },
      { mistake: 'The hand moves although every key lies under a finger.', notice: 'In bars 4 and 5 of Brahms’ Lullaby your thumb does not stay above D.', fix: 'Lay your fingers on D, E, F, G and A. Play the two bars slowly and let the fingers that are not playing touch their keys.', show: { keys: { r: [[62, 1], [64, 2], [65, 3], [67, 4], [69, 5]] }, from: 60, to: 72 } },
      { mistake: 'Every jump becomes a small one.', notice: '“Mit” in bar 4 of Brahms’ Lullaby sounds wrong, because you play E instead of D.', fix: 'Look at the note itself: it hangs under the lowest line. From G with finger 4 down to D with the thumb, two keys are left out.', show: { staff: { r: 'A4:1,5 G4:1,4 D4:0.5,1 E4:0.5,2', beats: 3, words: ['dacht,', '', 'mit', ''] } } },
    ],
    drills: [
      { name: 'Jump without moving', how: 'Bars 4 to 6 of Brahms’ Lullaby, first two of them. Lay your right hand on D, E, F, G, A and leave it there. Only the last F gets finger 2, because the hand sets off for bar 7. The left thumb plays G in every bar.', goal: 'Bars 4 to 6 clean at 72', kind: 'loop', song: { id: 'bra', view: 'tune', level: 2, tempos: [54, 72], how: '' }, bars: 2, within: [4, 6], from: 54, target: 72 },
      { name: 'The last line', how: 'Bars 5 to 8 of Tryggare kan ingen vara. The left hand plays F, C, G7, C. The tune jumps up to high C, down to E and down to B. In bar 7 only the A lies between your thumbs.', goal: 'Bars 5 to 8 clean at 62', kind: 'loop', song: { id: 'try', view: 'tune', level: 3, tempos: [44, 62], how: '' }, bars: 2, within: [5, 8], from: 44, target: 62 },
      { name: 'Find the key', after: 3, how: 'One written note at a time. Think of the nearest note you know by sight. The low E is one small jump above middle C, and the high E is one small jump above high C.', goal: '9 of 10 right', kind: 'find', keys: [60, 64, 67, 72, 76, 77] },
    ],
    songs: [
      { id: 'bra', view: 'tune', level: 2, loop: [8, 9], tempos: [60, 72, 84], how: 'One low note on each 1. The hardest jumps go into bars 9 and 13: the thumb plays middle C twice, and then finger 5 takes high C. Look at it during the rest in bar 8 and during the long G in bar 12.' },
      { id: 'try', view: 'tune', level: 3, loop: [4, 5], tempos: [54, 66, 76], how: 'A short hymn, two notes for each chord. Bars 1 to 7 all have the same rhythm, so look at the jumps. The widest one goes into bar 5: from middle C with the thumb up to A with finger 4.' },
      { id: 'bun', view: 'tune', level: 2, loop: [10, 13], tempos: [66, 80, 96], how: 'A famous song, here without its words. Begin with an open hand: C, E, G and high C with 1, 2, 3 and 5. Three of these four you know by sight. In bar 12 the tune rests, and the left hand plays alone.' },
      { id: 'ds', view: 'tune', level: 2, loop: [5, 8], tempos: [72, 88, 104], how: 'The left hand is slow: D, D, C, C, D, D, A, D. In bar 5 finger 2 takes over the A from finger 5, so that the hand can climb in bar 6. In bar 7 finger 2 goes over the thumb to E.' },
      { id: 'cr', view: 'chords', level: 3, hand: 'l', tempos: [66, 80], how: 'You play the deep notes, the app plays the chords. C is for finger 5 and F for finger 2. A and G are both for the thumb: from bar 2 to bar 3 it moves one key down.' },
    ],
    enough: ['Did you find 7 or more of the ten written notes?', 'Did you play Brahms’ Lullaby to the end with one low note in each bar, at any speed?'],
    note: 'It is fine if you still count from a note you know.',
    fun: 'Play the first line of Ode to Joy by ear with two keys at once: the note of the tune, and the white key a small jump below it.',
    rhythms: ['2 0.5 0.5 | 2 0.5 0.5', '1 1.5 0.5 | 1 1 0.5 0.5', '1 1 0.5 0.5 | 1 1 0.5 0.5', '1 0.5 0.5 1 0.5 0.5 | 1 1 1 1'],
    reads: [
      { kind: 'read', starts: [60, 64, 67], rhythm: '1 1 2 | 1 1 2', skips: true },
      { kind: 'read', starts: [48, 52], rhythm: '2 2 | 1 1 2', skips: true, hand: 'l' },
    ],
    sessions: 8,
    turn: 1,
    from: [
      ['Piano Safari on reading', 'https://www.pianosafari.com/field-notes/foundations-of-music-literacy-intervallic-reading-part-2'],
      ['Randall Faber', 'https://pianoadventures.com/blog/2016/02/02/synergy-at-the-primer-level/'],
      ['Teachers of adults, collected by Tim Topham', 'https://topmusic.co/my-adult-piano-teaching-checklist-for-ultimate-success/'],
    ],
  },
  {
    id: 'whole-chords',
    stage: 'Improver',
    title: 'Three notes, softly',
    goal: 'You can play C, G7 and F with three notes in the left hand, and the tune is still louder.',
    cue: 'Sink in, do not press',
    begin: 3,
    chords: [],
    check: {
      task: 'Left hand, three notes for each chord: change between C and G7 for one minute and count the changes, then between C and F. After that play When the Saints for a minute with these chords.',
      show: C_LEFT,
      tools: [{ kind: 'changes', pairs: [['C', 'G7'], ['C', 'F']], hand: 'l', notes: 3, target: 30, enough: 22 }, SAINTS],
      items: [
        { ask: 'Did you count 30 or more changes with C and G7?', card: 1 },
        { ask: 'Did you count 30 or more changes with C and F?', card: 2 },
        { drill: 1, ask: 'Was the tune of When the Saints louder than the chords from start to end?', card: 7, alone: { task: 'Play When the Saints for a minute with three notes in each chord. Listen only to the tune.', tools: [SAINTS], show: C_LEFT } },
        { ask: 'Can you move your wrist a little up and down while you hold a chord?', fix: 2, alone: { task: 'Play C with three notes in the left hand and hold it. Let your wrist move a little up and down. Then do the same with G7 and F.', tools: [] } },
      ],
    },
    points: [
      { title: 'One more note in each chord', text: 'You already play two notes of every chord. Now the third one comes: E in the middle of C, the low B under G7, and C under F. Begin with C and fingers 5, 3 and 1. All three go down together.', show: C_LEFT },
      { title: 'From C to G7', text: 'The thumb stays on G. The little finger moves one key down, from C to B. Finger 3 lifts from E, and finger 2 plays F, the key beside it. All of it is one small movement.', show: { keys: { l: [[47, 5], [53, 2], [55, 1]] } } },
      { title: 'From C to F', text: 'Now it is the little finger that stays, on C. The thumb moves one key up, from G to A. Finger 3 lifts, and finger 2 plays F.', show: { keys: { l: [[48, 5], [53, 2], [57, 1]] } } },
      { title: 'Sink in, do not press', text: 'In step 8 the arm took two keys down. Now it is three. Let the forearm become heavy, so that they sink slowly, all the way. Then try C with a quick push of the fingers. The slow way sounds soft and full, the quick one hard.', show: { art: 'piano-chord' } },
      { title: 'Four bars, the same change', text: 'In bars 8 to 11 of Ode to Joy every bar has two chords: G7 on 1 and C on 3. The left hand does exactly the same four times. Play it alone until it goes by itself, then add the tune.', show: { staff: { r: 'D4:1,2 D4:1 E4:1 C4:1 | D4:1 E4:0.5 F4:0.5 E4:1 C4:1', l: 'B2+F3+G3:2,5-2-1 C3+E3+G3:2,5-3-1 | B2+F3+G3:2,5-2-1 C3+E3+G3:2,5-3-1' } } },
      { title: 'The shape before the keys', text: 'C is 5, 3, 1. G7 and F are both 5, 2, 1, but in F the thumb lies further from finger 2. Form each shape in the air, just above the keys, and only then come down. Five times each, without the tune.', show: { staff: { l: 'C3+E3+G3:1,5-3-1 B2+F3+G3:1,5-2-1 C3+F3+A3:2,5-2-1', words: ['C', 'G7', 'F'] } } },
      { title: 'From F to G7', text: 'Finger 2 stays on F. The little finger and the thumb both move one key down: C to B, and A to G. In Blott en dag you need this change from bar 10 to bar 11.', show: { keys: { l: [[47, 5], [53, 2], [55, 1]] } } },
      { title: 'Too loud? Leave one out', text: 'Three keys easily cover the tune. If you can only hear the chords, play them for a day without the middle note, with 5 and 1 alone. The two outer fingers still learn their way. Then put the middle note back.', show: { keys: { l: [[48, 5], [55, 1]] } } },
    ],
    mistakes: [
      { mistake: 'One of the three notes does not sound.', notice: 'The chord is thinner than the last one. Often it is the little finger that is missing.', fix: 'Play the three keys one after the other, from the little finger to the thumb, and hold them all. Then play them together, just as deep, with a little more weight towards the little finger.', show: { art: 'piano-chord' } },
      { mistake: 'The fingers look for their keys one by one.', notice: 'You hear three notes in a row instead of one chord.', fix: 'Leave the tune out. Touch the three new keys without a sound, wait until every finger is there, and play. Make the wait shorter each time.', show: { art: 'piano-ghost' } },
      { mistake: 'The wrist gets stiff.', notice: 'While you hold a chord, your wrist cannot move, and the forearm gets tired within one song.', fix: 'Once a chord sounds you need very little weight to hold it. Hold C and let the wrist float up and down a little, three times. Then go on with the song.', show: { art: 'piano-rest' } },
    ],
    drills: [
      { name: 'What stays, what moves', how: 'Left hand alone. One minute of C and G7: the thumb stays. Then one minute of C and F: the little finger stays.', goal: '26 with each pair. 20 is enough to go on.', kind: 'changes', pairs: [['C', 'G7'], ['C', 'F']], hand: 'l', notes: 3, target: 26 },
      { name: 'The first line with chords', how: 'Bars 1 to 4 of Ode to Joy. You begin with bars 1 and 2. When G7 comes in bar 2, the right hand only plays its G once more. So you can give all your attention to the left hand.', goal: 'Bars 1 to 4 clean at 72', kind: 'loop', song: { id: 'oj', view: 'tune', level: 4, tempos: [52, 72], how: '' }, bars: 2, within: [1, 4], from: 52, target: 72 },
      { name: 'Finger 2 stays', how: 'Left hand alone, F and G7. Finger 2 keeps touching the F key and only plays it again. The little finger and the thumb move one key, both in the same direction.', goal: '26 in a minute', kind: 'changes', pairs: [['F', 'G7']], hand: 'l', notes: 3, target: 26 },
    ],
    // No tune is new here, because the left hand has enough to learn. The lullaby stops at 56, so that the first evening with it and the
    // pedal in step 14 begins at a calm speed. Oh! Susanna is a page of chords: the player knows its tune and can sing it.
    songs: [
      { id: 'sa', view: 'tune', level: 4, loop: [12, 15], tempos: [66, 80, 92], how: 'Bars 1 to 6 are all C, so listen for how soft the chords can be. Most changes come in bars 12 to 15: F, C, C and G7, C. Think of the next shape on the beat before.' },
      { id: 'oj', view: 'tune', level: 4, loop: [8, 11], tempos: [56, 66, 76], how: 'One chord in each bar up to bar 7. In bars 8 to 11 and in bar 16 a second one comes on beat 3. In bar 12 the left hand plays one note of the tune, the low G.' },
      { id: 'bd', view: 'tune', level: 4, after: 7, loop: [9, 12], tempos: [54, 64], how: 'Bars 9 to 12 have a new chord in every bar: C, F, G7, C. Learn them with the left hand alone. From F to G7 finger 2 stays. At the end of bar 8 pass the right thumb under finger 2 to E.' },
      { id: 'bra', view: 'tune', level: 4, loop: [8, 11], tempos: [50, 56], how: 'As softly as you can. The first three bars are C and the next four G7, so the left hand hardly moves. Use that to look at the notes and not at your hand. From bar 8 on every bar has a new chord.' },
      { id: 'os', view: 'chords', level: 3, loop: [9, 12], tempos: [66, 80], how: 'Sing the tune: “Oh, I” comes before the 1. The right hand has the chords now, one octave (eight keys) higher: C and F with fingers 1, 3, 5, and G7 with 1, 4, 5. The left hand plays one deep note under each chord.' },
    ],
    enough: ['Did you count 20 or more changes with C and G7?', 'Did you play one tune to the end with three notes in every chord, at any speed?'],
    note: 'A chord that comes a little late is fine, as long as the tune goes on.',
    fun: 'Left hand: C, F, G7, C, four beats each. With the right hand play only G, in any rhythm you like. It fits all of them.',
    rhythms: ['2 2 | 1 3', '1 0.5 0.5 1 1 | 1 0.5 0.5 1 1', '1.5 0.5 0.5 0.5 0.5 0.5 | 1 2 0.5 0.5', '2 0.5 0.5 | 2 0.5 0.5'],
    reads: [{ kind: 'read', starts: [60, 65, 67], rhythm: '1 1 1 1 | 2 2', skips: true }],
    sessions: 10,
    turn: 2,
    from: [
      ['Randall Faber on the first chords', 'https://pianoadventures.com/blog/2016/01/30/level-2b-the-power-of-primary-chords/'],
      ['Dorrough and Ellis', 'https://pianoinspires.com/wp-content/uploads/ninja-forms/131/Dorrough-Davis-Chart-Your-Course-Creative-Classroom-Activities-for-Teaching-Lead-Sheets-and-Chord-Charts.pdf'],
      ['Tim Topham on ghosting', 'https://topmusic.co/using-ghosting-to-balance-the-hands/'],
    ],
  },
  {
    id: 'pedal',
    stage: 'Improver',
    title: 'The right pedal',
    goal: 'You can join your chords with the right pedal, without a gap and without a blur.',
    cue: 'Foot up with the chord',
    begin: 3,
    chords: [],
    check: {
      task: 'Play Brahms’ Lullaby for a minute with three notes in each chord and with the right pedal. After that play C, F, G7 and C with the left hand alone, four slow counts each, and join them with the pedal.',
      show: FOUR_CHORDS,
      tools: [{ kind: 'song', song: { id: 'bra', view: 'tune', level: 4, tempos: [66], how: '' }, minutes: 1 }],
      first: 'First play C, F, G7 and C with the left hand and the pedal, four slow counts each. Then answer.',
      items: [
        { ask: 'Did every chord sound until the next one began?', fix: 1, alone: FOUR_WITH_FOOT },
        { ask: 'Was every new chord clear, with nothing left of the one before?', card: 4, alone: FOUR_WITH_FOOT },
        { ask: 'Did your heel stay on the floor and your foot on the pedal all the time?', card: 0, alone: FOUR_WITH_FOOT },
      ],
    },
    points: [
      { title: 'The heel stays on the floor', text: 'Right foot: heel on the floor, the front of the foot on the right pedal. Press it down, play C and take your hand away. The chord goes on. Let the pedal come up, and it stops. The foot always keeps touching the pedal.', show: { art: 'piano-pedal' } },
      { title: 'Down just after the chord', text: 'First the chord, then the foot, while your fingers still hold the keys. Now the pedal keeps the sound, and your hand is free to go to the next chord early. The line in the picture shows when the pedal is down.', show: { pedal: ['C', 'F'] } },
      { title: 'Up exactly with the next one', text: 'The new chord goes down and the foot comes up, both at the same moment. That ends the old chord. Then the foot goes down again. This is called changing the pedal. Say “up, down” as you do it, with “up” on the 1.', show: FOUR_CHORDS },
      { title: 'Same chord, new pedal', text: 'Brahms’ Lullaby begins with three bars of C, and then G7 comes four times. Change the pedal on every 1 all the same. The tune has moved on, and its old notes should not ring into the new bar.', show: { pedal: ['C', 'C', 'C', 'G7'] } },
      { title: 'Two chords at once', text: 'Play F and then G7, and keep the pedal down. That cloud of sound is what you do not want. Now change the pedal between them. Listen for a second after every change: is only the new chord there?', show: { pedal: ['F', 'G7'] } },
      { title: 'Songs without the pedal', text: 'The pedal is good for long notes and for jumps. A tune that goes from one key to the next, like Ode to Joy, gets blurred by it, and a quick song sounds heavy. Play those without your foot.', show: { staff: { r: 'E4:1,3 E4:1 F4:1 G4:1 | G4:1 F4:1 E4:1 D4:1' } } },
    ],
    mistakes: [
      { mistake: 'Hand and foot go down together.', notice: 'Each chord still has something of the last one in it.', fix: 'They move in opposite directions: the hand goes down, the foot comes up. Try it without a sound, with your hand on your knee, ten times. Then play.', show: { pedal: ['C', 'F'] } },
      { mistake: 'There is a gap between the chords.', notice: 'It is silent for a moment before each new chord.', fix: 'The hand may leave early, but the foot may not. Keep the pedal down until the new keys are all the way down.', show: { pedal: ['C', 'F'] } },
      { mistake: 'The pedal knocks.', notice: 'You hear a thud with every change, also when you do not play.', fix: 'Move only the ankle, slowly in both directions, and never let the foot leave the pedal. Find the place where the sound begins to stay. You do not have to press much deeper than that.', show: { art: 'piano-pedal' } },
    ],
    drills: [
      { name: 'Four chords with the foot', how: 'Left hand: C, F, G7, C, counting to four for each. On 1 play, and the foot comes up. On 2 press the pedal. On 4 lift your hand and go to the next chord. All four chords are one try.', goal: 'Four of five without a gap or a blur', kind: 'tries', show: FOUR_CHORDS },
      { name: 'One chord, many pedals', how: 'Bars 4 to 7 of Brahms’ Lullaby. You begin with bars 4 and 5. The left hand has only G7, so you can think of your foot: up on 1, down on 2, and it stays down on 3.', goal: 'Bars 4 to 7 clean at 66', kind: 'loop', song: { id: 'bra', view: 'tune', level: 4, tempos: [50, 66], how: '' }, bars: 2, within: [4, 7], from: 50, target: 66 },
      { name: 'Back and forth with the pedal', how: 'Left hand: C and F, three notes each, two slow counts for every chord. Join them with the pedal and go back and forth four times. That is one try. The little finger stays on C, so listen to your foot.', goal: 'Four of five without a gap or a blur', kind: 'tries', show: { pedal: ['C', 'F', 'C', 'F'] } },
    ],
    // The lullaby waits for the card that speaks of it, and the Canon for the one about tunes that get blurred. So the first evening with
    // the pedal has the Largo, the easiest tune with whole chords there is. The lullaby stands first, because the check is about it.
    songs: [
      { id: 'bra', view: 'tune', level: 4, after: 4, loop: [8, 9], tempos: [54, 60, 66, 72], how: 'A new pedal on every 1. It holds the chord while your hands travel: the left hand may leave its keys on beat 3, and in bars 10, 12 and 14 the right hand may leave the long G early.' },
      { id: 'can', view: 'tune', level: 2, after: 6, loop: [1, 4], tempos: [56, 66, 76], how: 'Every note lasts two beats and gets its own low note and its own pedal, on 1 and on 3. So nothing blurs, although the tune goes from key to key. The low notes are C, G, A, E, F, C, F, G, twice.' },
      { id: 'nw', view: 'tune', level: 4, loop: [2, 3], tempos: [50, 60], how: 'The tune from step 2 comes back with whole chords. The right hand stays on five keys, so think of the foot: a new pedal on every 1. In bars 2, 3, 6 and 7 it blurs a little. That is not your foot’s fault.' },
      { id: 'ag', view: 'tune', level: 4, loop: [7, 9], tempos: [54, 66], how: 'A new pedal on every 1. The tune often plays notes of the chord, C and E, and they may ring together. In bar 8 the left hand begins alone. Listen there: is the change clean?' },
    ],
    enough: ['Were C, F, G7 and C joined without a gap in three of five tries?', 'Did you play one song to the end with the pedal, at any speed?'],
    note: 'A little blur now and then is normal in the first weeks.',
    fun: 'Press the pedal, play one deep C and listen until it is quite silent. How many seconds does your piano hold it?',
    rhythms: ['1.5 0.5 2 | 1.5 0.5 2', '2 0.5 0.5 | 2 0.5 0.5', '2 1 | 3', '2 2 | 4'],
    reads: [
      { kind: 'read', starts: [67, 72], rhythm: '2 2 | 4' },
      { kind: 'read', starts: [60, 67], rhythm: '1 1 1 1 | 2 2', skips: true },
    ],
    sessions: 6,
    turn: 1,
    from: [
      ['Sheryl Iott', 'https://pianoinspires.com/5-things-you-might-not-know-about-practicing-the-piano/'],
      ['Noa Kageyama on judging yourself first', 'https://bulletproofmusician.com/how-being-too-quick-to-offer-feedback-can-degrade-learning/'],
    ],
  },
  {
    id: 'songs-from-chords',
    stage: 'Improver',
    title: 'Songs from chord names',
    goal: 'You can play famous songs from their chord names, with a deep note on the left and three notes on the right.',
    cue: 'Deep note left, chord right',
    chords: ['Am', 'G', 'Dm'],
    check: {
      task: 'Right hand, three notes for each chord: change between C and G for one minute and count the changes, then between Am and F. After that play Let It Be for a minute with both hands, a deep note on the left and the chord on the right.',
      tools: [{ kind: 'changes', pairs: [['C', 'G'], ['Am', 'F']], hand: 'r', notes: 3, target: 30, enough: 22 }, LET_IT_BE],
      first: 'First play Dm with your right hand. Then answer.',
      items: [
        { ask: 'Did you count 30 or more changes with C and G?', card: 1 },
        { ask: 'Did you count 30 or more changes with Am and F?', card: 2 },
        { drill: 1, ask: 'Did both hands play together at every chord of Let It Be?', fix: 0, alone: { task: 'Play Let It Be for a minute with both hands. Listen for whether the deep note and the chord come together.', tools: [LET_IT_BE] } },
        { ask: 'Did you find Dm at once, without looking it up?', card: 4, alone: { task: 'Play C with your right hand, then Dm, then C again. Do not look them up.', tools: [], show: null } },
      ],
    },
    points: [
      { title: 'What a name asks for', text: 'Most songs in this step show only chord names. C means: a deep C for the left hand, and C, E, G for the right hand. A small m, as in Am, is said “minor” and sounds darker.', show: { keys: { r: [[60, 1], [64, 3], [67, 5]], l: [[36, 5]] } } },
      { title: 'C and G', text: 'The little finger stays on G. The other two notes go one key down: C to B with the thumb, and E to D. D gets finger 2. You had G7 before. G is the same chord with D instead of F.', show: { keys: { r: [[59, 1], [62, 2], [67, 5]] } } },
      { title: 'C, Am, F: one note moves', text: 'From C to Am only the top note moves, from G up to A. E now gets finger 2. From Am to F only the middle one moves, from E up to F, with finger 3. The thumb stays on C all the time.', show: { staff: { r: 'C4+E4+G4:1,1-3-5 C4+E4+A4:1,1-2-5 C4+F4+A4:2,1-3-5', words: ['C', 'Am', 'F'] } } },
      { title: 'Five deep notes', text: 'The left hand lies far down, with the little finger on C. D gets finger 4, F finger 2 and G the thumb. For A the thumb goes one key further. Learn these five without looking, and your eyes are free for the names.', show: { keys: { l: [[36, 5], [38, 4], [41, 2], [43, 1], [45, 1]] }, to: 60 } },
      { title: 'Dm', text: 'Play C with your right hand. Now move the whole hand one key to the right: D, F and A, with the same fingers, 1, 3 and 5. That is D minor.', show: { keys: { r: [[62, 1], [65, 3], [69, 5]], l: [[38, 4]] } } },
      { title: 'Read the next name early', text: 'A chord needs your eyes only at its start. As soon as it sounds, look at the next name and think: what stays, what moves? When the beat comes, your hands already know.', show: { staff: { r: 'C4+E4+G4:2,1-3-5 B3+D4+G4:2,1-2-5 | C4+E4+A4:2,1-2-5 C4+F4+A4:2,1-3-5', words: ['C', 'G', 'Am', 'F'] } } },
      { title: 'And now with the pedal', text: 'Let It Be is slow enough for the pedal. Every new name gets a new pedal, so here the foot moves twice in each bar. Add it last, when both hands know the way.', show: { pedal: ['C', 'G', 'Am', 'F'], both: true } },
      { title: 'Where is the tune?', text: 'These pages show only the chords. The tune comes from you: sing it, hum it, or only hear it in your head. Begin when your hands get through four bars by themselves. Your voice does not have to be beautiful.' },
      { title: 'A chord on every beat', text: 'When a song like I’m Yours goes well, let the right hand play its chord on every beat, lightly, and keep the fingers on the keys. The deep note comes only on the 1 and when the name changes. Now you hear the beat of the song.', show: { staff: { r: 'C4+E4+G4:1,1-3-5 C4+E4+G4:1 B3+D4+G4:1,1-2-5 B3+D4+G4:1', l: 'C2:2,5 G2:2,1' } } },
    ],
    begin: 3,
    mistakes: [
      { mistake: 'The deep note and the chord do not come together.', notice: 'At a change you hear two sounds, one shortly after the other.', fix: 'Take one change, for example C to G. Put both hands on the new keys without a sound, wait, and play them together. Five times, then play on.' },
      { mistake: 'The whole hand jumps up at every change.', notice: 'You look for three keys every time, although at many changes one or two of them stay.', fix: 'Play C, Am, F, C, round and round. The thumb keeps touching its C and only plays it again.', show: { keys: { r: [[60, 1], [65, 3], [69, 5]] } } },
      { mistake: 'You stop until the right hand has found its chord.', notice: 'The app is already at the next name.', fix: 'Play the deep note in time, whatever the right hand does. The left hand keeps the song going, and the chord joins in again at the next name.' },
      { mistake: 'In G the thumb stays on C.', notice: 'G sounds as if it is not finished.', fix: 'For G the thumb belongs on B, the white key just to the left of middle C. Play B alone, then the whole chord.', show: { keys: { r: [[59, 1], [62, 2], [67, 5]] } } },
    ],
    drills: [
      { name: 'Move only what has to move', how: 'Right hand alone. One minute each of C and G, C and Am, and Am and F. Before each change ask yourself which finger can stay.', goal: '26 with each pair. 20 is enough to go on.', kind: 'changes', pairs: [['C', 'G'], ['C', 'Am'], ['Am', 'F']], hand: 'r', notes: 3, target: 26 },
      { name: 'Four bars of Let It Be', how: 'Both hands. Every chord lasts two beats: C G, Am F, C G, F C. You begin with bars 1 and 2. After five clean rounds bar 3 is added, and then bar 4.', goal: 'Bars 1 to 4 clean at 66', kind: 'loop', song: { id: 'lb', view: 'chords', level: 3, tempos: [50, 66], how: '' }, bars: 2, within: [1, 4], from: 50, target: 66 },
      { name: 'The first line of Country Roads', how: 'Both hands: C, Am, G, and in bar 4 F and C. From Am to G everything moves one key down with the same fingers, also the left thumb.', goal: 'Bars 1 to 4 clean at 76', kind: 'loop', song: { id: 'cr', view: 'chords', level: 3, tempos: [56, 76], how: '' }, bars: 2, within: [1, 4], from: 56, target: 76 },
    ],
    // Drunken Sailor waits for the card about singing over the chords, and Den blomstertid for the last one. In the second round they
    // come before most of the others, because they stand near the front.
    songs: [
      { id: 'iy', view: 'chords', level: 3, tempos: [60, 70, 76], how: 'Four bars, round and round: C, G, Am, F. One chord in each bar gives you time to look ahead. Play the first rounds with the right hand alone, then add the deep notes. Can you do a round without looking at your hands?' },
      { id: 'ds', view: 'chords', level: 3, after: 8, loop: [5, 8], tempos: [66, 84, 100], how: 'The tune is from step 12: sing it over the chords. Each chord lasts two bars, until Am in bar 7. From Dm to C the whole right hand moves one key down, with the same fingers. Play the chord again on the second 1.' },
      { id: 'blo', view: 'tune', level: 2, after: 9, loop: [9, 12], tempos: [66, 84], how: 'A tune again, one low note for each chord. For Am, in bars 2, 6 and 13, it is A, with the thumb. The tune moves mostly by step, up to high A in bar 9. Learn bars 9 to 12 first, right hand alone.' },
      { id: 'lb', view: 'chords', level: 2, tempos: [54, 62, 70], how: 'The whole song, with the right hand alone. Every chord lasts two beats. Bars 1 to 4 come again as bars 5 to 8. The chorus, the part that comes back, begins with something new: Am and G in bar 9.' },
      { id: 'cr', view: 'chords', level: 3, tempos: [60, 72, 82], how: 'One chord in each bar, but bars 4 and 8 have two: F and C. The chorus from bar 9 is a good place to start singing.' },
      { id: 'kh', view: 'chords', level: 3, loop: [1, 2], tempos: [56, 64, 70], how: 'The longest way is from G to Dm, into bar 2: every finger moves. The right thumb goes from B to D and the left hand from thumb to finger 4. Learn this one change alone first.' },
      { id: 'lb', view: 'chords', level: 3, tempos: [54, 62, 70], how: 'Now the deep notes as well. From bar 1 to bar 2 the left thumb goes from G to A. If a chord is late, play the deep note in time and go on.' },
    ],
    enough: ['Did you count 20 or more changes with C and G?', 'Did you play one song for two minutes with both hands, without losing the count?'],
    note: 'A few chords that come late or are missing are fine.',
    fun: 'Play C, G, Am, F round and round and hum over it. I’m Yours fits. Which other songs do you find?',
    rhythms: ['2 2 | 2 2', '1 0.5 0.5 1 0.5 0.5 | 1 1 1 1', '1 1 1 1 | 2 1 1', '1 1 1 1 | 3 1'],
    reads: [{ kind: 'read', starts: [60, 64, 67], rhythm: '1 1 2 | 2 2', skips: true }],
    sessions: 10,
    turn: 1,
    from: [
      ['Dorrough and Ellis', 'https://pianoinspires.com/wp-content/uploads/ninja-forms/131/Dorrough-Davis-Chart-Your-Course-Creative-Classroom-Activities-for-Teaching-Lead-Sheets-and-Chord-Charts.pdf'],
      ['Graham Fitch', 'https://bulletproofmusician.com/graham-fitch-on-playful-practice-and-muscle-memory-you-can-trust/'],
      ['Faber, Adult Piano Adventures', 'https://pianoadventures.com/qr/ff1302/'],
    ],
  },
];
