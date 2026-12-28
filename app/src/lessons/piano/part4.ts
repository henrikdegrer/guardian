import type { CheckItem, Exercise, Show, Step } from '../types';

/** What to do for a question that comes back alone, where several questions of a step need the same. */
const RASAT: Exercise = { kind: 'loop', song: { id: 'vin', view: 'tune', level: 3, tempos: [68], how: '' }, bars: 4, within: [1, 4], from: 68, target: 80 };
const MOBILE: Exercise = { kind: 'loop', song: { id: 'don', view: 'tune', level: 3, tempos: [84], how: 'Now the first four bars of La donna è mobile in the same way. Hold every long note for its whole length.' }, bars: 4, within: [1, 4], from: 84, target: 96 };
const ROLL: Exercise = { kind: 'loop', song: { id: 'bra', view: 'tune', level: 5, tempos: [68], how: '' }, bars: 8, within: [1, 8], from: 68, target: 80 };
const WIND: Exercise = { kind: 'loop', song: { id: 'vk', view: 'tune', level: 4, tempos: [68], how: 'Now the last four bars of Vem kan segla with both hands.' }, bars: 4, within: [13, 16], from: 68, target: 80 };
const SAINTS: Exercise = { kind: 'song', song: { id: 'sa', view: 'tune', level: 4, tempos: [88], how: '' }, minutes: 1 };
const NIGHT: Exercise = { kind: 'song', song: { id: 'sn', view: 'tune', level: 5, tempos: [72], how: '' }, minutes: 1 };
const FAIR: Exercise = { kind: 'loop', song: { id: 'sf', view: 'tune', level: 2, tempos: [66], how: '' }, bars: 4, within: [1, 4], from: 66, target: 84 };
const FAIR_NEXT: Exercise = { ...FAIR, within: [5, 8] };
const FAIR_LATER: Exercise = { ...FAIR, within: [9, 12] };

/** How Vintern rasat begins. The card has only its second bar, and the check begins with the first. */
const RASAT_BEGINS: Show = { staff: { r: 'C5:1,2 C5:1 E5:1.5,4 D5:0.5,3 | D5:0.75,3 C5:0.25,2 B4:0.75,1 C5:0.25,2 D5:1,3 D5:1', words: ['Vin-', 'tern', 'ra-', 'sat', 'ut', 'bland', 'vå-', 'ra', 'fjäl-', 'lar,'] } };
const SING_RASAT: CheckItem['alone'] = { task: 'Play bars 1 to 4 of Vintern rasat with two notes in the left hand. Sing the words, or say them in time.', tools: [RASAT] };
/** Where both hands lie when Brahms’ Lullaby begins. */
const LULLABY_STARTS: Show = { keys: { r: [[64, 1]], l: [[48, 5], [52, 3], [55, 1]] } };
const EIGHT_BARS: CheckItem['alone'] = { task: 'Play the first eight bars of Brahms’ Lullaby with broken chords.', tools: [ROLL], show: LULLABY_STARTS };
const ALL_OF_IT: CheckItem['alone'] = { task: 'Play When the Saints with whole chords from the first bar to the last.', tools: [SAINTS] };
const FIRST_LINES: CheckItem['alone'] = { task: 'Play the first line of four carols by heart, one after the other.', tools: [] };

export const part4: Step[] = [
  {
    id: 'dotted-notes',
    stage: 'Improver',
    title: 'Long, then short',
    goal: 'You can play a long note and a short one in time, in Vintern rasat and La donna è mobile.',
    cue: 'The short note leads on',
    chords: [],
    check: {
      task: 'Play bars 1 to 4 of Vintern rasat with both hands, two notes in the left. Then play the first four bars of La donna è mobile in the same way. Hold every long note for its whole length.',
      show: RASAT_BEGINS,
      tools: [RASAT, MOBILE],
      items: [
        { drill: 1, ask: 'In “ut bland”, was the second note much shorter than the first?', card: 2, alone: { ...SING_RASAT!, show: RASAT_BEGINS } },
        { drill: 2, ask: 'Did you hold “le”, the end of “mobile”, until bar 2 was over?', card: 4, alone: { task: 'Play the first four bars of La donna è mobile with two notes in the left hand.', tools: [MOBILE], show: { staff: { r: 'E5:1,3 E5:1 E5:1 | G5:0.75,5 F5:0.25,4 D5:2,2', beats: 3, words: ['La', 'don-', 'na è', 'mo-', 'bi-', 'le'] } } } },
        { drill: 1, ask: 'Was the note after each short one together with the click?', fix: 1, alone: SING_RASAT },
        { drill: 1, ask: 'Did your left hand hold its two keys while the short notes were played?', fix: 2, alone: SING_RASAT },
      ],
    },
    points: [
      { title: 'The dot adds half', text: 'A quarter note lasts one beat. With a dot after it, it lasts one and a half. The short note after it fills up the second beat. You have played this many times, for example at the beginning of the Largo from the New World.', show: { staff: { r: 'E4:1.5,3 G4:0.5,5 G4:2,5 | E4:1.5,3 D4:0.5,2 C4:2,1', words: ['one (two)', 'and', 'three', 'one (two)', 'and', 'three'] } } },
      { title: 'Say “one, two-and”', text: 'Say “one, two-and, three, four” as evenly as a clock. Play on “one”, hold the key through “two”, and play the short note on “and”. This is bar 1 of Auld Lang Syne. Tap it on your knee before you play it.', show: { staff: { r: 'C5:1.5,2 C5:0.5 C5:1 E5:1,4', words: ['one (two)', 'and', 'three', 'four'] } } },
      { title: 'The same pair, smaller', text: 'In Vintern rasat the words “ut bland våra” are two pairs, and each pair fits into one single beat: long, then very short. You know this from “Happy” in Happy Birthday. Do not count it. Sing the words and play what you sing.', show: { staff: { r: 'D5:0.75,3 C5:0.25,2 B4:0.75,1 C5:0.25,2 D5:1,3 D5:1', words: ['ut', 'bland', 'vå-', 'ra', 'fjäl-', 'lar,'] } } },
      { title: 'The short note leads on', text: 'A short note belongs to the note after it. In La donna è mobile “bi” leads on to “le”: “mo-bi-le”. Play only these two notes a few times, short and long. Then put the notes before them back.', show: { staff: { r: 'E5:1,3 E5:1 E5:1 | G5:0.75,5 F5:0.25,4 D5:2,2', beats: 3, words: ['La', 'don-', 'na è', 'mo-', 'bi-', 'le'] } } },
      { title: 'Slow, and still long', text: 'At a slow speed a long note seems endless, and most people leave it too early. Near the end of Vintern rasat, “och i lunden” has two of them. “Lun-” starts on beat 3. Count “three, four-and”. The short “den” comes on that “and”, not before.', show: { staff: { r: 'D5:1.5,2 D5:0.5 D5:1.5 D5:0.5', l: 'F3+G3:4,2-1', words: ['one (two)', 'and', 'three (four)', 'and'] } } },
    ],
    mistakes: [
      { mistake: 'The long note and the short one become nearly equal.', notice: 'The short note comes too early. When you sing along, your voice and your finger do not meet.', fix: 'Leave out the short note and only hold the long one, for its whole length. Then put the short one in, as late as you can.' },
      { mistake: 'The short note pushes you forward.', notice: 'The next note comes before the click.', fix: 'The click is the steady beat that the app plays. The note after the short one belongs exactly on it. Play up to that note and stop there. If the two meet, go on to the next pair.' },
      { mistake: 'The left hand joins in with the short note.', notice: 'The chord stops, or sounds a second time, when the short note comes.', fix: 'Play the left hand on the piano and tap the rhythm of the tune on your knee with the right. When the chord stays down, play both hands.' },
    ],
    drills: [
      { name: 'Long and short, by ear', how: 'The app plays a rhythm on one key and you play it back. In the first two the short note comes after a beat and a half. In the last one both notes share a beat.', goal: 'All three rhythms sound the same as in the app', kind: 'echo', rhythms: ['1.5 0.5 2 | 1.5 0.5 2', '1.5 0.5 1 1 | 2 2', '0.75 0.25 1 | 0.75 0.25 1'], tempo: 66 },
      { name: 'Two sizes of long and short', how: 'The first line of Vintern rasat. “Ra-sat” is the large pair, over two beats. “Ut bland våra” are two small pairs, each inside one beat. The left hand plays once in each bar and holds, and in bar 3 again on beat 3.', goal: 'Bars 1 to 4, five clean rounds at 72', kind: 'loop', song: { id: 'vin', view: 'tune', level: 3, tempos: [50, 72], how: '' }, bars: 2, within: [1, 4], from: 50, target: 72 },
      { name: 'Into the long note', how: 'The first line of La donna è mobile. “Mo-bi-” is the small pair, and it runs into the long “le”. The right hand stays on C, D, E, F and G. The left hand plays once in each bar and holds.', goal: 'Bars 1 to 4, five clean rounds at 88', kind: 'loop', song: { id: 'don', view: 'tune', level: 3, tempos: [60, 88], how: '' }, bars: 2, within: [1, 4], from: 60, target: 88 },
    ],
    // La donna è mobile waits for the card that speaks of it. It stands first, so it comes a second time, and the check asks for it.
    // Vintern rasat comes in halves: sixteen bars with a new rhythm are too much for one evening.
    songs: [
      { id: 'don', view: 'tune', level: 3, bars: [1, 8], after: 4, loop: [5, 8], tempos: [72, 84, 96], how: 'The first half, in three. The small pair comes in every second bar and runs into a long note. In bar 5 the thumb plays C, and in bar 6 finger 4 takes the same key, so that the hand can go down to G.' },
      { id: 'au', view: 'tune', level: 3, loop: [5, 7], tempos: [66, 84], how: 'Long and short at the start of almost every bar, until the rhythm goes by itself. In bars 5, 9 and 13 the thumb goes down to C, so that the hand lies ready for the next bar.' },
      { id: 'vin', view: 'tune', level: 3, bars: [1, 8], tempos: [60], how: 'The first half. The right hand lies on B, C, D, E and F until bar 7, where the thumb goes down to G. In bar 3 the F chord comes on beat 3, with “blom-”. Sing along, and the quick notes come by themselves.' },
      { id: 'vin', view: 'tune', level: 3, bars: [9, 16], loop: [1, 4], tempos: [60], how: 'The second half. The hand jumps at the end of three bars: from G up to E, up to F, and up to E again. Each time you have one beat. Find the key with your eyes while the thumb plays its last G.' },
      { id: 'sb', view: 'chords', level: 3, tempos: [66, 84], how: 'Stand By Me from its chords, so that you do not forget them. When it goes well, play each low note three times: long on 1, short on the “and” after 2, and again on 3.' },
      { id: 'vin', view: 'tune', level: 3, loop: [7, 10], tempos: [60, 72, 84], how: 'Both halves in one. They meet between bar 8 and bar 9: the last word, “sjö”, has a rest after it, and there you can breathe. In bars 3, 7, 10, 12 and 14 the left hand changes on beat 3.' },
    ],
    enough: ['Did you play bars 1 to 4 of Vintern rasat at 60 with both hands, without a stop?', 'Can you hear for yourself whether a short note came too early?'],
    fun: 'Play the first line of Twinkle, Twinkle and make every pair of equal notes long and short. The tune begins to skip.',
    rhythms: ['1.5 0.5 1 1 | 1.5 0.5 1 1', '1 1 1.5 0.5 | 0.75 0.25 0.75 0.25 1 1', '1 1 1 | 0.75 0.25 2', '0.75 0.25 2 | 1 1 1'],
    reads: [{ kind: 'read', starts: [60, 67], rhythm: '1.5 0.5 2 | 1.5 0.5 2' }],
    sessions: 7,
    begin: 2,
    turn: 1,
    from: [
      ['Craig Sale on Frances Clark', 'https://pianoinspires.com/mp-files/fpp-session-1-lecture-1-transcript.pdf/'],
      ['Sheryl Iott', 'https://pianoinspires.com/5-things-you-might-not-know-about-practicing-the-piano/'],
      ['Piano Safari', 'https://www.pianosafari.com/field-notes/the-rationale-for-rote-teaching'],
    ],
  },
  {
    id: 'broken-chords',
    stage: 'Improver',
    title: 'One note at a time',
    goal: 'You can play the chords of the left hand one note at a time, evenly and softly, under a tune.',
    cue: 'One shape, three fingers in turn',
    chords: [],
    check: {
      task: 'Play the first eight bars of Brahms’ Lullaby with broken chords: the left hand plays the three notes of each chord one after the other, one on every beat.',
      show: LULLABY_STARTS,
      tools: [ROLL],
      items: [
        { ask: 'Did the left hand play one even note on every beat, through all eight bars?', fix: 0, alone: EIGHT_BARS },
        { ask: 'Was the little finger on B at the start of bar 4 without a wait?', card: 1, alone: EIGHT_BARS },
        { drill: 2, ask: 'Was the tune clearly louder than the left hand?', card: 2, alone: EIGHT_BARS },
        { drill: 1, ask: 'Does your left forearm feel as loose as before you started?', fix: 2, alone: EIGHT_BARS },
      ],
    },
    points: [
      { title: 'The fingers take turns', text: 'Play C once with 5, 3 and 1. Then play the same keys one by one, from low to high, one on each beat. That is a broken chord. G7 and F go the same way, with 5, 2 and 1. Brahms’ Lullaby needs only these three.', show: { staff: { l: 'C3:1,5 E3:1,3 G3:1,1 | B2:1,5 F3:1,2 G3:1,1', beats: 3 } } },
      { title: 'Be there before the bar line', text: 'All three fingers lie over their keys before the first one plays. While the thumb plays the last note of the bar, the little finger already moves to the next low note. From C to G7 that is one key down, to B.', show: { keys: { l: [[47, 5], [53, 2], [55, 1]] } } },
      { title: 'The thumb is too loud', text: 'The thumb is the heaviest finger, and here it plays the notes that matter least. Give the low note a little weight and let the thumb only touch its key. In bar 17 of My Bonnie the G of the tune has to ring above all three.', show: { staff: { r: 'G4:3,1 | C5:3,3', l: 'C3:1,5 E3:1,3 G3:1,1 | C3:1,5 E3:1,3 G3:1,1', beats: 3, words: ['Bring', 'back,'] } } },
      { title: 'Four beats: low, high, middle, high', text: 'Ode to Joy has one beat more, so the thumb plays twice. For C the fingers are 5, 1, 3, 1, and for G7 they are 5, 1, 2, 1. Say the numbers in time first, then play them.', show: { staff: { l: 'C3:1,5 G3:1,1 E3:1,3 G3:1,1 | B2:1,5 G3:1,1 F3:1,2 G3:1,1' } } },
      { title: 'Let the forearm turn', text: 'Do not lift each finger high. Let your forearm turn a little, as when you unlock a door: left for the little finger, right for the thumb. The movement is small. You feel it more than you see it.', show: { staff: { l: 'C3:1,5 G3:1,1 E3:1,3 G3:1,1', words: ['left', 'right', 'left', 'right'] } } },
      { title: 'Now add the pedal', text: 'When the notes are even without it, add the pedal. The foot goes down just after the low note and comes up with the next low note. In between, the three notes add up to a whole chord again.', show: { pedal: ['C', 'C', 'G7', 'C'] } },
    ],
    mistakes: [
      { mistake: 'The three notes are not even.', notice: 'Count aloud: only the low note comes on its beat. The other two come too soon or too late.', fix: 'Left hand alone: play the chord once with all three keys together, then broken, then together again. Say the finger numbers aloud and evenly.' },
      { mistake: 'The left hand waits for the short notes of the tune.', notice: 'In bar 1 of Brahms’ Lullaby the left thumb comes late, after the short E.', fix: 'The short E falls between beats 2 and 3. Tap it on your knees and count “one, two-and, three”. The left hand taps every beat. The right hand taps on “one”, “and” and “three”. Then play that one bar.', show: { staff: { r: 'G4:1.5,2 E4:0.5,1 E4:1', l: 'C3:1,5 E3:1,3 G3:1,1', beats: 3, words: ['one (two)', 'and', 'three'] } } },
      { mistake: 'The left forearm gets stiff.', notice: 'After a line it feels tight, and the little finger hits its key instead of sinking in.', fix: 'Stop and let the arm hang. Then play only the low note of each bar for one line, and let the wrist float up after it. Now add the other two notes.', show: { art: 'piano-float' } },
    ],
    drills: [
      { name: 'Low, middle, high', how: 'The first four bars of Brahms’ Lullaby, and more when they go well. The left hand never stops, also when the tune rests in bar 2. In bar 4 the little finger goes down to B.', goal: 'Bars 1 to 8, five clean rounds at 76', kind: 'loop', song: { id: 'bra', view: 'tune', level: 5, tempos: [56, 76], how: '' }, bars: 4, within: [1, 8], from: 56, target: 76 },
      { name: 'Left hand alone, in four', how: 'One bar of C and one bar of G7: 5, 1, 3, 1 and 5, 1, 2, 1. That is one try. Close your eyes for it and listen: are all eight notes even?', goal: 'All eight notes even, in four of five tries', kind: 'tries', show: { staff: { l: 'C3:1,5 G3:1,1 E3:1,3 G3:1,1 | B2:1,5 G3:1,1 F3:1,2 G3:1,1' } } },
      { name: 'Two hands, note for note', how: 'In bars 1 to 3 of Ode to Joy both hands play one note on every beat, always together. Only in bar 4 a short D comes in between, after beat 2.', goal: 'Bars 1 to 4, five clean rounds at 72', kind: 'loop', song: { id: 'oj', view: 'tune', level: 5, tempos: [52, 72], how: '' }, bars: 2, within: [1, 4], from: 52, target: 72 },
    ],
    // O store Gud begins with its refrain, which has all the moves of the right hand. Let It Be waits for the card about the pedal: a low
    // note and a broken chord are what the pedal adds up there.
    songs: [
      { id: 'bra', view: 'tune', level: 5, loop: [8, 11], tempos: [56, 64, 72], how: 'Think of rocking a child: low, middle, high, the same in every bar. In bar 16 the left hand plays the whole chord once, and everything comes to rest.' },
      { id: 'ag', view: 'tune', level: 5, loop: [6, 8], tempos: [56, 66, 72], how: 'In bars 7 and 8 the tune holds a long note and then rests. The left hand goes on alone with B, F, G. Keep it as soft and even as before.' },
      { id: 'bon', view: 'tune', level: 5, loop: [12, 15], tempos: [72, 88, 104], how: 'The whole song, verse and chorus. From bar 12 to bar 15 every bar has a new chord: C, F, G7, C. In bar 16 the left hand plays alone. In the chorus the tune has long notes: listen there to the left hand.' },
      { id: 'oj', view: 'tune', level: 5, loop: [8, 11], tempos: [56, 66, 76], how: 'In bars 8 to 11 each chord has only two notes: B and G, then C and G. In bar 12 the left hand rests for two beats and then plays the last note of that line, the low G.' },
      { id: 'osg', view: 'tune', level: 3, bars: [9, 16], loop: [2, 3], tempos: [52, 60], how: 'The refrain. The small hook on beat 3 is half a beat of silence: come in on “and”. In bars 1 and 5 the left hand goes to F on beat 3. After the first “O store” the right thumb goes far down to D.' },
      { id: 'lb', view: 'chords', level: 5, after: 6, tempos: [56, 66], how: 'Here the right hand breaks the chord, two notes for each. The low note is in the left hand already, so for C the right hand only plays E and G.' },
      { id: 'osg', view: 'tune', level: 3, loop: [8, 11], tempos: [56, 66, 75], how: 'Now with the verse. There the right hand lies on E, F, G and A with fingers 1 to 4, until the rest in bar 8. Bars 5 to 7 are the same as 1 to 3. Add the pedal last, on 1 and 3.' },
    ],
    enough: ['Did you play bars 1 to 8 of Brahms’ Lullaby with broken chords at 60, without a stop?'],
    fun: 'Hold the right pedal down. Left hand C, E, G, right hand the next C, E, G. Then the left hand crosses over to the C above.',
    rhythms: ['1 1.5 0.5 | 1 1 0.5 0.5', '2 1 | 3', '3 | 2 1', '1 1 1 | 3'],
    reads: [
      { kind: 'read', starts: [48, 53], rhythm: '1 1 1 | 3', skips: true, hand: 'l' },
      { kind: 'read', starts: [67, 72], rhythm: '1.5 0.5 1 | 3' },
    ],
    sessions: 8,
    from: [
      ['Dorrough and Ellis', 'https://pianoinspires.com/wp-content/uploads/ninja-forms/131/Dorrough-Davis-Chart-Your-Course-Creative-Classroom-Activities-for-Teaching-Lead-Sheets-and-Chord-Charts.pdf'],
      ['Tim Topham', 'https://topmusic.co/using-ghosting-to-balance-the-hands/'],
      ['Sheryl Iott', 'https://pianoinspires.com/5-things-you-might-not-know-about-practicing-the-piano/'],
    ],
  },
  {
    id: 'minor-songs',
    stage: 'Improver',
    title: 'Songs in minor',
    goal: 'You can play Vem kan segla förutan vind with Am, Dm and E7 in the left hand.',
    cue: 'Hand further in for black keys',
    chords: ['E7'],
    begin: 2,
    check: {
      task: 'Change between Am and E7 with the left hand, three notes each, for one minute, and count the changes. Then play the last four bars of Vem kan segla with both hands.',
      tools: [{ kind: 'changes', pairs: [['Am', 'E7']], hand: 'l', notes: 3, target: 26, enough: 18 }, WIND],
      first: 'First play Am, Dm, Am with your left hand. Then answer.',
      items: [
        { ask: 'Did you count 26 or more changes with Am and E7?', card: 1 },
        { ask: 'Did all three notes of E7 sound together in bar 13?', fix: 0, alone: { task: 'Play E7 with the left hand, take the hand away and play it again, five times. Then play the last four bars of Vem kan segla.', tools: [WIND] } },
        { drill: 2, ask: 'Did the right hand get through bar 14, with its two black keys, without a stop?', card: 3, alone: { task: 'Play the last four bars of Vem kan segla with both hands.', tools: [WIND] } },
        { drill: 1, ask: 'Did you find Dm without looking it up?', card: 2, alone: { task: 'Play Am with your left hand, then Dm, then Am again. Do not look them up.', tools: [], show: null } },
      ],
    },
    points: [
      { title: 'From C to Am: one key', text: 'Play C with the left hand. Now move only the thumb, one key up from G to A. That is Am, and it sounds darker. Dark chords are called minor, in Swedish moll. Bright ones like C are major, in Swedish dur.', show: { keys: { l: [[48, 5], [52, 3], [57, 1]] } } },
      { title: 'E7 has a black key', text: 'E7 is D, E and G sharp, with fingers 5, 4 and 2. G sharp is the middle one of the three black keys. Move the whole hand a little further in, away from you, so that finger 2 reaches it without stretching.', show: { keys: { l: [[50, 5], [52, 4], [56, 2]] } } },
      { title: 'Dm: the thumb stays', text: 'From Am to Dm the thumb stays on A. Fingers 5 and 3 both go one key up, to D and F. Let the thumb rest without pressing, and move the other two at the same moment.', show: { keys: { l: [[50, 5], [53, 3], [57, 1]] } } },
      { title: 'Two black keys in bar 14', text: 'In Vem kan segla the tune drops from B with finger 4 to E, and the thumb takes it. Then it climbs over F sharp and G sharp with fingers 2 and 3 to A. Move the hand further in already when the thumb plays.', show: { staff: { r: 'B4:2,4 B4:1 | E4:1,1 F#4:1,2 G#4:1,3 | A4:3,4', beats: 3, words: ['u-', 'tan', 'att', 'fäl-', 'la', 'tå-'] } } },
      { title: 'E7 leads home to Am', text: 'Play E7 and wait. It sounds like a question. Now play Am: G sharp has moved up to A, the next key, and the question is answered. Songs in minor often end this way. Vem kan segla does, in bars 13 to 15.', show: { staff: { l: 'D3+E3+G#3:2,5-4-2 C3+E3+A3:2,5-3-1', words: ['question', 'answer'] } } },
    ],
    mistakes: [
      { mistake: 'G sharp is missing in E7.', notice: 'You hear only two notes, or finger 2 slips off the black key.', fix: 'The hand is too far out. Put finger 2 on G sharp first, and let the little finger and finger 4 find their white keys beside it. Then lift and play all three at once.', show: { keys: { l: [[50, 5], [52, 4], [56, 2]] } } },
      { mistake: 'The long notes in bars 7 and 8 lose their count.', notice: 'In Vem kan segla you go on too early, or you wait and do not know when bar 9 begins.', fix: 'Count “one, two, three” aloud in both bars. The left hand plays Am again on the 1 of bar 8, and that chord shows you the way.' },
      { mistake: 'You search for the shape after the bar has begun.', notice: 'The tune sounds alone on beat 1 and the chord comes behind it.', fix: 'Leave the old chord on beat 3 and use that beat to move. A chord that ends a little early is not noticed. A late one is.' },
    ],
    drills: [
      { name: 'Am and E7', how: 'Change between Am and E7 for one minute and count. All three fingers move, so lift the hand a little and let it land in the new shape at once. Rest, then do a second minute.', goal: '22 changes in a minute', kind: 'changes', pairs: [['Am', 'E7']], hand: 'l', notes: 3, target: 22 },
      { name: 'One easy pair, one hard', how: 'One minute of Am and Dm, where the thumb stays on A. Then one minute of Am and E7, where every finger moves.', goal: '22 changes in a minute with each pair', kind: 'changes', pairs: [['Am', 'Dm'], ['Am', 'E7']], hand: 'l', notes: 3, target: 22 },
      { name: 'Over the black keys', how: 'The end of Vem kan segla, with two notes in the left hand. E7 is E and G sharp here, fingers 4 and 2. The right hand climbs over the same G sharp, one octave higher.', goal: 'Bars 13 to 16, five clean rounds at 74', kind: 'loop', song: { id: 'vk', view: 'tune', level: 3, tempos: [54, 74], how: '' }, bars: 2, within: [13, 16], from: 54, target: 74 },
    ],
    // Greensleeves begins in the middle: these sixteen bars have the dark and the bright half of it, and the rest is nearly the same. The
    // Mountain King has two notes in the left hand and not three. The E in the middle of Am would rub against D sharp for a whole beat.
    songs: [
      { id: 'vk', view: 'tune', level: 2, loop: [13, 15], tempos: [60, 74, 90], how: 'One low note in each bar: A with the thumb, D with finger 4, E with finger 3. Play four bars as one long line, as if you sang them in one breath.' },
      { id: 'vk', view: 'tune', level: 4, loop: [13, 15], tempos: [56, 68, 80], how: 'Now whole chords. Every chord lasts for at least two bars, so there is time. Think of the next shape while the second bar goes by.' },
      { id: 'gre', view: 'tune', level: 3, bars: [9, 24], loop: [4, 7], tempos: [66, 80], how: 'An old English song, from the middle: the verse ends, the refrain begins, bright, on C. G is new for the left hand: B and G, with 5 and 1. Bar 6 has both black keys, with 3 and 2. E7 leaves the end open.' },
      { id: 'fe', view: 'tune', level: 2, bars: [1, 8], loop: [2, 4], tempos: [54, 66, 80], how: 'The famous beginning. Count three in a bar, two quick notes to each count. The sign with two hooks is half a count of silence. Fingers 5 and 4 take turns on E and D sharp. Left hand: Am, E7, Am, one note each.' },
      { id: 'var', view: 'tune', level: 2, loop: [9, 12], tempos: [60, 72, 84], how: 'Minor does not have to be slow or sad. This one dances. Nearly every bar has small pairs, long and very short. In bars 9 and 11 finger 5 follows right after the thumb, so open your hand in time.' },
      { id: 'mou', view: 'tune', level: 3, loop: [1, 4], tempos: [44, 54, 66, 80], how: 'The tune is from step 11. The left hand has two notes now: Am for three bars, and in bar 4 only the thumb moves, from A to G: that is C. Bar 2 sounds strange, and that is right.' },
      { id: 'zo', view: 'chords', level: 3, tempos: [60, 72, 84], how: 'Four chords that go round: Am, F, C, G. The right thumb stays on middle C for three of them and goes down to B only for G.' },
    ],
    enough: ['Did you count 18 or more changes with Am and E7?', 'Did you play Vem kan segla to the end with both hands at 60?'],
    fun: 'Play Frère Jacques, and each time E comes, take the black key to the left of it. One key, and the whole song turns dark.',
    rhythms: ['1 1 1 | 3', '2 1 | 2 1', '1.5 0.5 1 | 2 1', '1 0.75 0.25 0.75 0.25 | 1 0.75 0.25 0.75 0.25'],
    reads: [{ kind: 'read', starts: [69, 72], rhythm: '1 1 1 | 3' }],
    sessions: 8,
    turn: 1,
    from: [
      ['Dorrough and Ellis', 'https://pianoinspires.com/wp-content/uploads/ninja-forms/131/Dorrough-Davis-Chart-Your-Course-Creative-Classroom-Activities-for-Teaching-Lead-Sheets-and-Chord-Charts.pdf'],
      ['Duke, Simmons and Cash', 'https://bulletproofmusician.com/8-things-top-practicers-do-differently/'],
    ],
  },
  {
    id: 'play-through',
    stage: 'Improver',
    title: 'Play it to the end',
    goal: 'You can play a song from the first bar to the last without stopping, whatever happens on the way.',
    cue: 'Never back, always forward',
    chords: [],
    check: {
      task: 'Play When the Saints with whole chords from the first bar to the last. Do not stop and do not go back, whatever happens.',
      tools: [SAINTS],
      first: 'First put both hands on the keys for bar 9 and begin there, without the app. Then answer.',
      items: [
        { drill: 1, ask: 'Did you get from the first bar to the last without stopping or going back?', card: 0, alone: ALL_OF_IT },
        { drill: 1, ask: 'Was every slip over within one bar (no slip at all is a yes)?', fix: 0, alone: ALL_OF_IT },
        { drill: 2, ask: 'Were you as fast in the last line as in the first?', fix: 1, alone: ALL_OF_IT },
        { ask: 'Could you begin in bar 9 straight away, with both hands?', card: 2, alone: { task: 'Put both hands on the keys for bar 9 of When the Saints and begin there. Then do the same with bar 13.', tools: [] } },
      ],
    },
    points: [
      { title: 'A wrong note is soon over', text: 'A wrong note lasts one beat, and then it is gone. A stop is what people hear. So do not look down to see what happened. Keep your eyes on the next bar and play its first note.', show: { art: 'piano-look' } },
      { title: 'The hardest bar sets the speed', text: 'Before you begin, play the hardest place once. In Blott en dag that may be bars 9 to 12, with a new chord in every bar. The speed at which this works is the speed for the whole song.', show: { staff: { r: 'G4:1.5,3 G4:0.5 G4:0.5 G4:0.5 C5:0.5,5 B4:0.5,4 | B4:1,4 A4:2,3 D4:0.5,1 E4:0.5,2', l: 'C3+E3+G3:4,5-3-1 | C3+F3+A3:4,5-2-1' } } },
      { title: 'Three places to come back in', text: 'Choose three bars in each song where you can always begin. In When the Saints these are bars 5, 9 and 13. Start from each one without playing what comes before it. If you get lost, wait for the next of these places and join in there.', show: { staff: { r: 'G4:2,5 E4:2,3 | C4:4,1 | G4:2,5 E4:2,3', l: 'C3+E3+G3:4,5-3-1 | C3+E3+G3:4,5-3-1 | C3+E3+G3:4,5-3-1', words: ['bar 5', '', 'bar 9', 'bar 13', ''] } } },
      { title: 'Practise the joins', text: 'Many stops happen where one line ends and the next begins, because you rarely practise that place. In Brahms’ Lullaby it is the way from bar 8 to bar 9: the thumb on middle C, finger 5 on high C, and a new chord below.', show: { staff: { r: 'C5:1,5 -:1 C4:0.5,1 C4:0.5 | C5:2,5 A4:0.5,3 F4:0.5,1', l: 'C3:1,5 E3:1,3 G3:1,1 | C3:1,5 F3:1,2 A3:1,1', beats: 3 } } },
      { title: 'Record today, listen tomorrow', text: 'Lay your phone on a chair and record one song, once, to the end. Do not listen today. Tomorrow you hear it almost as a stranger would. Look for two things: one that you like, and one bar to work on.', show: { say: 'one thing you like,\none bar to work on' } },
      { title: 'For someone, if you like', text: 'You may want to play for one person. Choose a song that has been easy for weeks, not the newest one. Hear its first bar in your head, then begin. Afterwards, do not explain what went wrong. Most of it only you heard.' },
    ],
    mistakes: [
      { mistake: 'You go back to correct a note.', notice: 'The same two or three notes sound twice, and the app has moved on without you.', fix: 'Let the note go. If one hand is lost, play only the other until the next bar begins. Mark the bar in your mind and work on it after the end, not before.' },
      { mistake: 'You get faster where it is easy.', notice: 'In bars 1 to 8 of When the Saints you are ahead of the app, and in bar 11 you have to wait.', fix: 'Hum bars 11 to 14 before you begin and take that speed. In the long notes of bars 7 and 9 count all four beats.' },
      { mistake: 'You stop because the left hand has lost its chord.', notice: 'The tune was right, and still both hands stood still.', fix: 'Practise this on purpose: play one line and leave the left hand out in one bar. The tune goes on, and the left hand joins in again on the next 1.' },
    ],
    drills: [
      { name: 'From one line to the next', how: 'Bars 8 and 9 of Brahms’ Lullaby, where the first half ends and the second begins. Then a bar is added in front and one behind. After the thumb on middle C open your hand at once, so that high C comes on time.', goal: 'Bars 7 to 10, five clean rounds at 76', kind: 'loop', song: { id: 'bra', view: 'tune', level: 5, tempos: [56, 76], how: '' }, bars: 2, within: [7, 10], start: 8, from: 56, target: 76 },
      { name: 'No stopping', how: 'Blott en dag with whole chords, round and round. Leave out what you like, but do not stop and do not repeat anything. The last C lasts three beats: breathe out there.', goal: 'One whole round without a stop', kind: 'song', song: { id: 'bd', view: 'tune', level: 4, loop: [9, 12], tempos: [58, 62, 66], how: '' }, minutes: 3 },
      { name: 'When the click goes quiet', how: 'Play When the Saints from memory, the right hand is enough. Keep going when the click falls silent. When it comes back, listen: do you still meet it?', goal: 'Together again with the click three times out of four', kind: 'click', beats: 4, tempo: 72, click: 'drop' },
    ],
    // O store Gud waits for the last card and stands second. So it comes on two evenings near the end of the step.
    songs: [
      { id: 'sa', view: 'tune', level: 4, loop: [10, 13], tempos: [84, 100], how: 'You know every note of this one, so practise only one thing: going on. If you fall out, come in again in bar 5, 9 or 13.' },
      { id: 'osg', view: 'tune', level: 4, after: 6, loop: [8, 11], tempos: [56, 66, 75], how: 'The big one for the end. Each chord has three notes, so keep them soft. A new pedal on 1 and on 3 keeps the tune clear. The refrain from bar 9 may be the fullest place.' },
      { id: 'ag', view: 'tune', level: 5, loop: [6, 8], tempos: [60, 66, 72], how: 'Before you play it through, start once in bar 5, once in bar 9 and once in bar 13. If the left hand gets lost, let the tune go on and come in again on the next 1.' },
      { id: 'vin', view: 'tune', level: 3, loop: [9, 12], tempos: [66, 80, 92], how: 'Two notes in the left hand, as in step 16. If a chord is late, leave it out and come in again on the next 1. The words help you: whoever goes on singing does not get lost.' },
      { id: 'bra', view: 'tune', level: 5, loop: [8, 9], tempos: [68, 76], how: 'If the broken chord gets lost, play only its low note on each 1 until you are back. Nobody will miss the other two.' },
      { id: 'rn', view: 'chords', level: 3, loop: [17, 20], tempos: [72, 90], how: 'The verse stays on C for so long that it is easy to lose count. The chorus, the part that comes back, begins in bar 17, with a new chord in nearly every bar. Try its first bars once before you play the whole song.' },
    ],
    enough: ['Did you play one song with both hands to the end without a stop, on two different days?'],
    fun: 'Play a song you know well as softly as you can. Then play it once more, as if the room were full of people.',
    rhythms: ['2 2 | 4', '2 1 | 3', '1 1 1.5 0.5 | 0.75 0.25 0.75 0.25 1 1', '2 0.5 0.5 | 2 0.5 0.5'],
    reads: [{ kind: 'read', starts: [60, 64, 67], rhythm: '1 1 1 1 | 1.5 0.5 2', skips: true }],
    sessions: 8,
    turn: 1,
    from: [
      ['Duke, Simmons and Cash', 'https://bulletproofmusician.com/8-things-top-practicers-do-differently/'],
      ['Noa Kageyama', 'https://bulletproofmusician.com/evidence-that-youre-probably-not-great-at-performing-and-critiquing-your-performance-at-the-same-time/'],
      ['Teachers of adults, collected by Tim Topham', 'https://topmusic.co/my-adult-piano-teaching-checklist-for-ultimate-success/'],
    ],
  },
  {
    id: 'christmas-set',
    stage: 'Improver',
    title: 'Four carols in a row',
    goal: 'You can play four carols one after the other and begin each of them by heart.',
    cue: 'Hear it first, then begin',
    chords: [],
    winter: true,
    check: {
      task: 'Play four carols, each one once, and begin each of them without looking at the page. The first is Silent Night with broken chords, here with the app. The other three are your choice.',
      show: { say: 'first Silent Night,\nthen three of your own choice' },
      tools: [NIGHT],
      first: 'First play your three other carols, one after the other. Then answer.',
      items: [
        { drill: 1, ask: 'Did you get to the end of every carol without a stop?', fix: 1, alone: { task: 'Play Silent Night with broken chords from the first bar to the last. Then play one more carol of your choice.', tools: [NIGHT] } },
        { ask: 'Did you play the first line of each one without looking at the page?', card: 1, alone: FIRST_LINES },
        { ask: 'Was the first bar right at once, in at least three of the four?', fix: 0, alone: FIRST_LINES },
        { drill: 2, ask: 'Could you play the quickest bars of each carol without slowing down?', card: 3, alone: { task: 'Play the quickest bars of two carols, and then both carols from the start.', tools: [] } },
      ],
    },
    points: [
      { title: 'Choose your four', text: 'Begin with an easy one, then a slow one, then a quick one. End with the one that everybody can sing. For example: Jingle Bells, Silent Night, Räven raskar över isen, Nu tändas tusen juleljus. All four come in this step. Choose yours when you know them.', show: { say: 'easy, slow, quick,\nand one for everybody' } },
      { title: 'The first line by heart', text: 'By heart means from memory, without the page. Learn the first four bars of each carol like this, both hands. Play them from the page, look away, play them again. For the left hand, learn the chord names in order. From bar 5 on you may read.' },
      { title: 'Hands first, then count', text: 'Put both hands on the keys of the first bar before you count. Jingle Bells begins with finger 3 on E, and 5, 3, 1 on the C chord. Then count one bar in your head, and begin.', show: { keys: { r: [[64, 3]], l: [[48, 5], [52, 3], [55, 1]] } } },
      { title: 'Four songs, four speeds', text: 'After a quick carol you will want to play the slow one too fast. Sing a line of the new song in your head first. For Joy to the World take bars 12 to 15, where the quickest notes are, and not the beginning.', show: { staff: { r: 'E4:0.5,3 E4:0.5 E4:0.5 E4:0.25 F4:0.25,4 | G4:1.5,5 F4:0.25,4 E4:0.25,3', beats: 2, words: ['heaven', 'and', 'na-', 'ture', '', 'sing', 'and', ''] } } },
      { title: 'The quiet between two songs', text: 'Hold the last chord for its whole length and let your wrist float up from the keys. Hands in your lap, one slow breath. Only then look at the next song. A little silence belongs to the music, and it gives your hands time.', show: { art: 'piano-float' } },
      { title: 'When others sing along', text: 'Play the first line once alone, so that everybody hears the first note and the speed. Then start again, and they join in. Two notes in the left hand, or one, are enough. Singers need a steady beat more than full chords.' },
    ],
    mistakes: [
      { mistake: 'You start before you are ready.', notice: 'The first bar goes wrong and the second one is fine.', fix: 'Practise only the start: hands in your lap, hands on the keys, one bar in your head, play bar 1, stop. Do it five times with the same carol.' },
      { mistake: 'The first carol gets all the practice.', notice: 'Number one is safe, and number four falls apart.', fix: 'When you have your four, begin with the last one every second time and go backwards.' },
      { mistake: 'By heart, only the right hand knows the way.', notice: 'The tune goes on and the left hand asks what comes next.', fix: 'Say the chords while you play only the left hand. For the first half of Jingle Bells: C, C, C, C, F, C, G7, G7. Then add the tune.' },
    ],
    drills: [
      { name: 'First lines by heart', how: 'Play these four bars from the page. Then look away and play them again with both hands. That is one try. When two of them worked, begin another carol, if you know one by heart already.', goal: 'All five tries without looking', kind: 'tries', show: { staff: { r: 'E4:1,3 E4:1 E4:2 | E4:1 E4:1 E4:2 | E4:1 G4:1,5 C4:1.5,1 D4:0.5,2 | E4:4,3', l: 'C3+E3+G3:4,5-3-1 | C3+E3+G3:4 | C3+E3+G3:4 | C3+E3+G3:4' } } },
      { name: 'Soft, fuller, soft', after: 5, how: 'Silent Night with broken chords. Play the first round softly, the second with a fuller tune, the third softly again. Only the sound changes. The speed stays.', goal: 'Three rounds without a stop, and you hear the difference', kind: 'song', song: { id: 'sn', view: 'tune', level: 5, loop: [21, 22], tempos: [60, 66, 72, 80], how: '' }, minutes: 3 },
      { name: 'Joy to the World climbs back', how: 'Joy to the World begins with a scale down. Then it climbs: G, A, B, C. The left hand has a new pair in each bar: C and G, F and A, F and G, C and G. Hold each long note until the short one comes.', goal: 'Bars 4 to 7, five clean rounds at 66', kind: 'loop', song: { id: 'jw', view: 'tune', level: 3, tempos: [48, 66], how: '' }, bars: 2, within: [4, 7], from: 48, target: 66 },
    ],
    // Of these carols only the tune of Jingle Bells comes in earlier steps. So each begins slowly, and the exercise with the whole of
    // Silent Night waits until this song had an evening. In fourteen evenings every song comes twice: the last question asks for that.
    songs: [
      { id: 'jb', view: 'tune', level: 4, loop: [7, 9], tempos: [60, 72, 80, 88], how: 'A good one to begin with. You learn its first four bars by heart in an exercise, so look at the page only from bar 5 on. Then come F, C, G7 and G7. At 88 it goes half as fast as people sing it.' },
      { id: 'sn', view: 'tune', level: 5, loop: [21, 22], tempos: [50, 60, 72, 84], how: 'The left hand rocks as in Brahms’ Lullaby. During the long notes in bars 4 and 16 look for the high D. Begin softly. “Sleep in heavenly peace” in bars 17 to 20 is the fullest place.' },
      { id: 'jw', view: 'tune', level: 3, loop: [12, 15], tempos: [44, 54, 66], how: 'The brightest of them. Both hands begin together, with the little finger on high C. In bar 3 finger 3 goes over the thumb to E, as in the Can-can. Let the first chord sound full, and be softer again from bar 8 on.' },
      { id: 'ot', view: 'tune', level: 4, loop: [4, 5], tempos: [50, 58, 66, 84], how: 'Good for the end, because many people know it. In bars 4, 5 and 12 the left hand changes on beat 2. The last line is the first line again. Let it be the fullest.' },
      { id: 'nt', view: 'tune', level: 2, loop: [4, 5], tempos: [52, 60, 68, 76], how: 'Everybody can sing this one. Both lines begin with fingers 1, 5 5 4 4, 3 2 1 1. During the rest in bar 4 look at the high G: your little finger jumps there. Bars 1, 3, 5 and 6 have two low notes.' },
      { id: 'rr', view: 'tune', level: 3, loop: [6, 8], tempos: [60, 72, 84, 110], how: 'The quick one. In bar 5 finger 2 takes the G, so the little finger gets high C. The left hand changes on beat 2 in bars 2, 4, 8 and 16, in bar 7 on 3. Bars 13 to 15 repeat 5 to 7.' },
      { id: 'fn', view: 'chords', level: 4, tempos: [72, 84, 110], how: 'Sing it, or ask someone to. Keep the chords light, although they come on every beat. F, G, C, C goes round, and only bar 12 has Am in place of the second C.' },
    ],
    enough: ['Can you play four carols to the end without a stop, each one on two different days?', 'Can you begin two of them by heart?'],
    note: 'An easier version is welcome in a set. The people who listen hear the song, not the level.',
    fun: 'Play the first line of Jingle Bells with your thumb on G instead of C. The fingers stay the same, and so does the song.',
    rhythms: ['1 1 2 | 1 1 2', '0.75 0.25 1 1 | 3', '1.5 0.5 1 | 3', '1.5 0.5 2 | 1 1 2'],
    reads: [{ kind: 'read', starts: [60, 67, 72], rhythm: '1 1 2 | 1 1 2', skips: true }],
    sessions: 14,
    begin: 2,
    turn: 1,
    from: [
      ['Graham Fitch', 'https://bulletproofmusician.com/graham-fitch-on-playful-practice-and-muscle-memory-you-can-trust/'],
      ['MacRitchie and others', 'https://www.frontiersin.org/articles/10.3389/fpsyg.2019.02868/pdf'],
      ['Teachers of adults, collected by Tim Topham', 'https://topmusic.co/my-adult-piano-teaching-checklist-for-ultimate-success/'],
    ],
  },
  {
    id: 'song-of-your-own',
    stage: 'Improver',
    title: 'A song of your own',
    goal: 'You can learn a new song by yourself, for example one that you photographed.',
    cue: 'Ears first, then one bar',
    chords: ['Em'],
    check: {
      task: 'Here are the first four bars of Scarborough Fair, with one low note in each bar. Learn them in about five minutes, in your own order. Then play them once with the app.',
      show: { staff: { r: 'D4:2,1 D4:1 | A4:0.5,5 A4:1.5 A4:1 | E4:1.5,2 F4:0.5 E4:1 | D4:3,1', l: 'D3:3,4 | D3:3,4 | C3:3,5 | D3:3,4', beats: 3, words: ['Are', 'you', 'go-', 'ing', 'to', 'Scar-', 'bor-', 'ough', 'Fair'] } },
      tools: [FAIR],
      items: [
        { ask: 'Is there a song you can play to the end that no lesson has given you?', card: 3, alone: { task: 'Play a song that you chose and learned by yourself.', tools: [] } },
        { drill: 1, ask: 'Could you play the four bars with both hands after a few minutes?', card: 2, alone: { task: 'Here come bars 5 to 8 of Scarborough Fair, with one low note for each chord. Try them in your own order, and then play them once with the app.', tools: [FAIR_NEXT] } },
        { drill: 1, ask: 'Did you know which bar would be the hardest before you played it?', card: 1, alone: { task: 'Here come bars 9 to 12 of Scarborough Fair. Choose the hardest bar before you play a note. Then play all four once with the app.', tools: [FAIR_LATER], show: null } },
        { drill: 1, ask: 'When a bar went wrong, did you work on that bar instead of starting again?', fix: 0, alone: { task: 'Here come bars 5 to 8 of Scarborough Fair. Try them by yourself first, and watch what you do after a mistake. Then play them once with the app.', tools: [FAIR_NEXT] } },
      ],
    },
    points: [
      { title: 'Listen with a question', text: 'Hear a new song three times before you touch a key, with one question each time. Which bars are the same? Where does the tune go highest? Where does the left hand change? After that, much of the song is no longer new.', show: { say: 'what comes again?\nwhere is the top?\nwhere does the left hand change?' } },
      { title: 'Find the three hardest bars', text: 'Look before you play: black keys, a new finger number, two chords in a bar. Bar 7 of Auld Lang Syne has two chords, a dotted note and a hand that moves. Choose three bars like this and begin tomorrow with those.', show: { staff: { r: 'C5:1.5,3 A4:0.5,2 A4:1 G4:1,1', l: 'C3+F3+A3:2,5-2-1 B2+F3+G3:2,5-2-1', words: ['auld', '', 'lang', ''] } } },
      { title: 'The order that works', text: 'First the tune alone, one line. Then one low note for each chord, both hands together, one bar at a time, up to the 1 of the next bar. Two notes and whole chords come later, when the tune runs by itself.', show: { say: 'tune, one low note,\ntwo notes, whole chord' } },
      { title: 'From paper to the app', text: 'Go to Songs, tap Add a song, photograph the pages and choose Piano. For the first time take one page: a tune with chord names above it. When it has been read, compare it with the paper bar by bar. A wrong note is easy to miss.', show: { say: 'Songs\nAdd a song\nPiano' } },
      { title: 'Make your sheet easier', text: 'With chord names on the sheet, the app makes easier levels: 1 the tune alone, 2 one low note, 3 two notes, 4 whole chords. If a left hand is printed too, that is level 5, often more than you need. Level 2 or 3 is enough.', show: { say: '2: one low note\n3: two notes\n5: as printed' } },
      { title: 'One new thing at a time', text: 'Count what is new in a song: a chord, a rhythm, a black key, a jump. One new thing makes a good next song. With three, keep it for later. In Pachelbel’s Canon it is one chord, Em: E and G, the upper two keys of C.', show: { keys: { l: [[52, 2], [55, 1]] } } },
      { title: 'Decide the next day', text: 'A song that works in the evening is not always there in the morning. Call it finished when you can play it to the end as the first thing on another day. Then let it rest for a week and play it again.' },
    ],
    mistakes: [
      { mistake: 'You always begin with bar 1.', notice: 'The first line is good, and towards the end you read every note.', fix: 'Learn the last four bars first, then the four before them. That way you always play towards something you know.' },
      { mistake: 'The song is too hard for now.', notice: 'After three sessions, four slow bars still do not hold together.', fix: 'Go down one level, or play only the tune. If that is too much as well, take another song. This one will still be there later.' },
      { mistake: 'You start many songs and finish none.', notice: 'You can play the beginning of five songs, and none of them to the end.', fix: 'Choose one new song and stay with it until it is finished. For a change, play old ones.' },
    ],
    drills: [
      { name: 'A song by ear', how: 'The beginning of Spring by Vivaldi, only by ear, without its notes. Your thumb begins on middle C. Bars 3 and 4 are the same as bars 1 and 2, so listen for that. Bar 2 begins with one long G.', goal: 'The first four bars by ear', kind: 'copy', song: { id: 'vs', view: 'tune', level: 1, tempos: [60, 80], how: '' }, bits: [[1, 2], [3, 4], [1, 4]] },
      { name: 'Hardest bars: Auld Lang Syne', how: 'Bars 7 and 8 first: F, G7 and C, while the right hand comes down to G. Then the bars before them. In bar 7 the little finger goes from C down to B.', goal: 'Bars 5 to 8, five clean rounds at 84', kind: 'loop', song: { id: 'au', view: 'tune', level: 4, tempos: [60, 84], how: '' }, bars: 2, within: [5, 8], start: 7, from: 60, target: 84 },
      { name: 'Hardest bars: Greensleeves', how: 'Do not begin at bar 1 today. In bars 12 to 15 every bar has a new chord: G, Am, E7, Am. G is B, D and G here, with fingers 5, 3 and 1. In bar 14 finger 3 goes over the thumb to G sharp.', goal: 'Bars 12 to 15, five clean rounds at 88', kind: 'loop', song: { id: 'gre', view: 'tune', level: 4, tempos: [60, 88], how: '' }, bars: 2, within: [12, 15], from: 60, target: 88 },
    ],
    // The Canon waits for the card that shows its one new chord. Für Elise waits as well: its beginning is known from step 18, and in the
    // second place it comes once more when the step takes longer.
    songs: [
      { id: 'vs', view: 'tune', level: 3, loop: [5, 8], tempos: [80, 104], how: 'Bars 3 and 4 are bars 1 and 2 again, and bars 9 and 10 are bars 7 and 8, so there is less to learn than you think. In bars 5, 7, 9 and 12 the left hand changes on beat 3.' },
      { id: 'fe', view: 'tune', level: 2, after: 5, loop: [9, 12], tempos: [72, 88, 104], how: 'The beginning is from step 18, and bars 13 to 19 are bars 1 to 7 again. Learn bars 9 to 12 first. In bars 9 to 11 the same figure comes three times, each time one key lower.' },
      { id: 'au', view: 'tune', level: 4, loop: [5, 8], tempos: [72, 90], how: 'You know the tune, so only the left hand is new. Bars 13 to 16 are nearly the same as 5 to 8, so the work on the hard bars counts twice.' },
      { id: 'gre', view: 'tune', level: 4, loop: [12, 15], tempos: [72, 88, 100], how: 'Most of it is from step 18, now with whole chords. Take it in three pieces: bars 1 to 8, 9 to 16 and 17 to 32. In bars 11 and 12, and in 27 and 28, the same notes have other fingers than before.' },
      { id: 'sf', view: 'tune', level: 3, loop: [5, 8], tempos: [66, 84], how: 'A new song for you to work out. Two places need care: in bar 5 the tune waits for one beat, and in bar 7 the left hand changes to B and G on beat 2.' },
      { id: 'can', view: 'tune', level: 5, after: 6, loop: [1, 4], tempos: [60, 72], how: 'New is the chord Em. In this song it is E and G, with fingers 2 and 1. The left hand plays one note on every beat, two for each chord. Play it alone first, it sounds like a song itself.' },
      { id: 'hl', view: 'chords', level: 3, loop: [11, 14], tempos: [110, 140], how: 'The count goes to six, in two waves of three. Bar 10 has two chords. In bar 14 the right hand plays E7: D, E and G sharp with fingers 1, 2 and 4. Sing along if you like.' },
    ],
    enough: ['Did you learn one new song by yourself and play it to the end on two different days?'],
    note: 'This step has no real end. When one song is finished, the next one can begin.',
    fun: 'Think of a tune you can hum and look for it with one finger. Begin on E or on G. Then try a low C under it.',
    rhythms: ['1 1 1 0.5 0.5 | 3 0.5 0.5', '1 0.5 0.5 1 1 | 1 2 1', '1.5 0.5 1 1 | 1.5 0.5 1 1', '1.5 0.5 1 | 2 1'],
    reads: [
      { kind: 'read', starts: [60, 64, 67, 72], rhythm: '1 1 1 1 | 1.5 0.5 2', skips: true },
      { kind: 'read', starts: [48, 53], rhythm: '1 1 1 1 | 2 2', skips: true, hand: 'l' },
    ],
    sessions: 10,
    turn: 1,
    from: [
      ['Cash and others, told by Noa Kageyama', 'https://bulletproofmusician.com/to-listen-or-not-to-listen-does-listening-to-a-recording-help-us-learn-faster-and-play-more-accurately/'],
      ['Graham Fitch', 'https://bulletproofmusician.com/graham-fitch-on-playful-practice-and-muscle-memory-you-can-trust/'],
      ['Dorrough and Ellis', 'https://pianoinspires.com/wp-content/uploads/ninja-forms/131/Dorrough-Davis-Chart-Your-Course-Creative-Classroom-Activities-for-Teaching-Lead-Sheets-and-Chord-Charts.pdf'],
    ],
  },
];
