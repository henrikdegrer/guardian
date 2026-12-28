#!/usr/bin/env python3
"""Builds the song data from tools/melodies/songs.txt and chords.txt.

    python3 tools/melodies/build.py            # updates the app
    python3 tools/melodies/build.py DIR ...    # also updates the mockup screens in DIR

It writes app/src/data/library.json for the app, when the app folder exists. For
every DIR it also writes the block between "// MELODIES:BEGIN" and
"// MELODIES:END" in the screens Songs.dc.html and SongPlay.dc.html (CHORD_SHAPES
and MELODIES). The mockup in docs/mockup is no longer updated: it keeps the songs
it had, so that the numbers in its texts stay right.

Every bar and every chord is checked before anything is written.
"""
import json
import pathlib
import re
import sys
from fractions import Fraction

ROOT = pathlib.Path(__file__).resolve().parents[2]
HERE = ROOT / 'tools' / 'melodies'
SCREENS = ['Songs.dc.html', 'SongPlay.dc.html']
APP_DATA = ROOT / 'app' / 'src' / 'data'
OPEN = {1: 64, 2: 59, 3: 55, 4: 50, 5: 45, 6: 40}  # MIDI pitch of each open string, 1 = high e
STEPS = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}
SHELVES = ('mine', 'xmas', 'famous')
INDENT = '    '


def number(text, where):
    try:
        value = float(Fraction(text))  # .5 or 1/3
    except (ValueError, ZeroDivisionError):
        raise SystemExit(f'{where}: "{text}" is not a number')
    return int(value) if value == int(value) else value


def position(pitch, where):
    """String and fret in open position for a pitch like F#3, or an explicit 4/2."""
    if re.fullmatch(r'[1-6]/\d{1,2}', pitch):
        string, fret = pitch.split('/')
        return int(string), int(fret)
    m = re.fullmatch(r'([A-G])([#b]?)(\d)', pitch)
    if not m:
        raise SystemExit(f'{where}: "{pitch}" is not a pitch (like G3 or F#3) or string/fret (like 4/2)')
    midi = 12 * (int(m.group(3)) + 1) + STEPS[m.group(1)] + {'#': 1, 'b': -1, '': 0}[m.group(2)]
    for string in range(1, 7):
        fret = midi - OPEN[string]
        if 0 <= fret <= 4:
            return string, fret
    if midi > OPEN[1]:
        return 1, midi - OPEN[1]
    raise SystemExit(f'{where}: {pitch} is lower than the guitar goes')


def note(token, where):
    parts = token.split(':')
    if parts[0] == 'r' and len(parts) == 2:
        return [0, 0, '', number(parts[1], where)]
    if len(parts) != 3:
        raise SystemExit(f'{where}: "{token}" should look like PITCH:syllable:beats or r:beats')
    string, fret = position(parts[0], where)
    syllable = '–' if parts[1] == '-' else parts[1].replace('~', ' ')
    return [string, fret, syllable, number(parts[2], where)]


def notes(tokens, where):
    """A row of notes. "Si- -" is one syllable on two notes: the line under the second one is hyphen enough."""
    row = [note(t, where) for t in tokens]
    for this, after in zip(row, row[1:]):
        if len(this[2]) > 1 and this[2].endswith('-') and after[2] == '–':
            this[2] = this[2][:-1]
    return row


def part(text, where):
    m = re.fullmatch(r'(\d+) (\S.*)', text)
    if not m:
        raise SystemExit(f'{where}: "{text}" should look like "9 Chorus", with the first bar of the part')
    return {'bar': int(m.group(1)), 'name': m.group(2)}


def parse_songs(text):
    songs = []
    for lineno, raw in enumerate(text.splitlines(), 1):
        line = raw.strip()
        if not line or line.startswith('#'):
            continue
        key, _, rest = line.partition(' ')
        where = f'songs.txt line {lineno}'
        if key == 'song':
            fields = [f.strip() for f in rest.split('|')]
            if len(fields) != 3:
                raise SystemExit(f'{where}: song needs "id | title | meta"')
            songs.append({'id': fields[0], 'title': fields[1], 'meta': fields[2], 'shelf': 'mine', 'pick': [], 'bars': [], 'line': lineno})
            continue
        if not songs:
            raise SystemExit(f'{where}: "{key}" comes before the first song')
        song = songs[-1]
        if key == 'shelf':
            if rest.strip() not in SHELVES:
                raise SystemExit(f'{where}: shelf must be one of {", ".join(SHELVES)}')
            song['shelf'] = rest.strip()
        elif key == 'time':
            fields = [f.strip() for f in rest.split('|')]
            song['beats'] = number(fields[0], where)
            for field in fields[1:]:
                name, _, value = field.partition(' ')
                song[name] = number(value, where) if name == 'tempo' else value.strip()
        elif key == 'chords':
            song['chords'] = [c.strip() for c in rest.split('|')]
        elif key == 'parts':
            song['parts'] = [part(p.strip(), where) for p in rest.split(',')]
        elif key == 'record':
            by, *more = [f.strip() for f in rest.split('|')]
            song['record'] = {'by': by, 'capo': 0}
            for field in more:
                name, _, value = field.partition(' ')
                if name != 'capo' or not value.isdigit():
                    raise SystemExit(f'{where}: a record needs "artist, year | capo 2"')
                song['record']['capo'] = int(value)
        elif key == 'pick':
            song['pick'] = notes(rest.split(), where)
        elif key == 'bar':
            song['bars'].append(notes(rest.split(), where))
        else:
            raise SystemExit(f'{where}: unknown line "{key}"')
    return songs


def parse_shapes(text):
    """chords.txt -> {name: {string: 'x' or [fret, finger]}}; an open string is [0]."""
    shapes = {}
    for lineno, raw in enumerate(text.splitlines(), 1):
        line = raw.strip()
        if not line or line.startswith('#'):
            continue
        where = f'chords.txt line {lineno}'
        fields = line.rsplit(None, 2)  # a name may have spaces, like "G 1-2-3"
        if len(fields) != 3 or len(fields[1]) != 6 or len(fields[2]) != 6:
            raise SystemExit(f'{where}: expected "name frets fingers" with six characters each')
        name, frets, fingers = fields
        shape = {}
        for i, (fret, finger) in enumerate(zip(frets, fingers)):
            string = str(6 - i)
            if fret == 'x':
                shape[string] = 'x'
            elif fret == '0':
                shape[string] = [0]
            elif fret in '1234' and finger in '1234':
                shape[string] = [int(fret), int(finger)]
            else:
                raise SystemExit(f'{where}: string {string} needs a fret 1-4 with a finger 1-4, x, or 0')
        if all(v == 'x' for v in shape.values()):
            raise SystemExit(f'{where}: {name} has no played string')
        shapes[name] = shape
    return shapes


def check(song, shapes):
    where = f'{song["id"]} (songs.txt line {song["line"]})'
    for field in ('beats', 'tempo', 'strum', 'chords'):
        if field not in song:
            raise SystemExit(f'{where}: missing "{field}"')
    for bar in song['chords']:
        for chord in bar.replace('*', '').split():
            if chord not in shapes:
                raise SystemExit(f'{where}: chord {chord} has no shape in chords.txt')
    starts = [p['bar'] for p in song.get('parts', [])]
    if starts and (starts[0] != 1 or starts != sorted(set(starts)) or starts[-1] > len(song['chords'])):
        raise SystemExit(f'{where}: the parts must begin at bar 1 and follow each other inside the song')
    if not song['bars']:
        if song['pick']:
            raise SystemExit(f'{where}: a pickup needs bar lines')
        return
    if len(song['chords']) != len(song['bars']):
        raise SystemExit(f'{where}: {len(song["chords"])} chord bars but {len(song["bars"])} tab bars')
    for i, bar in enumerate(song['bars'], 1):
        total = sum(n[3] for n in bar)
        last = i == len(song['bars'])
        if (last and total > song['beats'] + 0.01) or (not last and abs(total - song['beats']) > 0.01):
            raise SystemExit(f'{where}: bar {i} has {total:g} beats, not {song["beats"]}')
    if song['pick'] and sum(n[3] for n in song['pick']) >= song['beats']:
        raise SystemExit(f'{where}: the pickup is a whole bar or longer')


def q(value):
    return json.dumps(value, ensure_ascii=False)


def block(songs, shapes):
    lines = [
        INDENT + '// MELODIES:BEGIN generated by tools/melodies/build.py from songs.txt and chords.txt there. Edit those, not this block.',
        INDENT + '// A chord shape is string -> "x" (not played) or [fret, finger]; an open string is [0].',
        INDENT + 'const CHORD_SHAPES = {',
    ]
    names = list(shapes)
    for i, name in enumerate(names):
        lines.append(f'{INDENT}  {q(name)}: {q(shapes[name])}' + (',' if i < len(names) - 1 else ''))
    lines += [
        INDENT + '};',
        INDENT + '// A note is [string (1 = high e), fret, syllable, beats]; string 0 is a rest. chords has one entry per bar.',
        INDENT + '// A song with an empty tab is a chord chart only.',
        INDENT + 'const MELODIES = {',
    ]
    for i, s in enumerate(songs):
        end = ',' if i < len(songs) - 1 else ''
        head = f"{INDENT}  {s['id']}: {{ title: {q(s['title'])}, meta: {q(s['meta'])}, shelf: {q(s['shelf'])}, beats: {s['beats']}, tempo: {s['tempo']}, strum: {q(s['strum'])},"
        lines.append(head)
        if not s['bars']:
            lines.append(f"{INDENT}    chords: {q(s['chords'])}, pick: [], tab: [] }}{end}")
            continue
        lines.append(f"{INDENT}    chords: {q(s['chords'])},")
        lines.append(f"{INDENT}    pick: {q(s['pick'])},")
        lines.append(f'{INDENT}    tab: [')
        for j, bar in enumerate(s['bars']):
            lines.append(f'{INDENT}      {q(bar)}' + (',' if j < len(s['bars']) - 1 else ''))
        lines.append(f'{INDENT}    ] }}{end}')
    lines.append(INDENT + '};')
    lines.append(INDENT + '// MELODIES:END')
    return '\n'.join(lines)


def inject(path, code):
    text = path.read_text()
    pattern = re.compile(r'^[ \t]*// MELODIES:BEGIN.*?// MELODIES:END[^\n]*$', re.S | re.M)
    if not pattern.search(text):
        raise SystemExit(f'{path}: no "// MELODIES:BEGIN" ... "// MELODIES:END" lines to replace')
    path.write_text(pattern.sub(lambda m: code, text, count=1))


def app_library(songs, shapes):
    return {
        'shapes': shapes,
        'songs': [{'id': s['id'], 'title': s['title'], 'meta': s['meta'], 'shelf': s['shelf'], 'beats': s['beats'], 'tempo': s['tempo'],
                   'strum': s['strum'], 'chords': s['chords'], 'pick': s['pick'], 'tab': s['bars'],
                   **{key: s[key] for key in ('parts', 'record') if key in s}} for s in songs],
    }


def main():
    songs = parse_songs((HERE / 'songs.txt').read_text())
    shapes = parse_shapes((HERE / 'chords.txt').read_text())
    ids = [s['id'] for s in songs]
    if len(ids) != len(set(ids)):
        raise SystemExit('two songs have the same id')
    for song in songs:
        check(song, shapes)
    code = block(songs, shapes)
    for folder in map(pathlib.Path, sys.argv[1:]):
        for name in SCREENS:
            inject(folder / name, code)
            print('updated', folder / name)
    if APP_DATA.is_dir():
        (APP_DATA / 'library.json').write_text(json.dumps(app_library(songs, shapes), ensure_ascii=False, separators=(',', ':')) + '\n')
        print('updated', APP_DATA / 'library.json')
    with_tab = [s for s in songs if s['bars']]
    print(f'{len(songs)} songs: {len(with_tab)} with a tab, {len(songs) - len(with_tab)} chord charts; {len(shapes)} chord shapes')


if __name__ == '__main__':
    main()
