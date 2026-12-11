#!/usr/bin/env python3
"""Turns a LilyPond melody (relative mode, one voice) into bar lines for songs.txt.

    python3 tools/melodies/ly2tab.py SPEC.json

SPEC.json holds: "start" (the \\relative pitch, like "c'"), "notes" (the LilyPond notes),
"beats" (beats per bar), "unit" (4 when the beat is a quarter note, 8 for an eighth),
"partial" (beats of pickup, 0 for none), "shift" (semitones to transpose),
"flats" (true to spell with flats) and "words" (the syllables in order; "--" is ignored).

A slurred or tied note continues the word before it. The script prints the range it
ends up with, so the shift can be chosen to fit the open position (E2 to about A4).
"""
import json
import re
import sys

STEPS = 'cdefgab'
SEMIS = {'c': 0, 'd': 2, 'e': 4, 'f': 5, 'g': 7, 'a': 9, 'b': 11}
SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
FLAT = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B']


def reference(text):
    m = re.fullmatch(r"([a-g])([',]*)", text)
    octave = 3 + m.group(2).count("'") - m.group(2).count(',')
    return STEPS.index(m.group(1)), octave


def parse(spec):
    step, octave = reference(spec.get('start', "c'"))
    unit = spec.get('unit', 4)
    text = re.sub(r'\\(bar|tempo|clef|key|time|partial)\s*("[^"]*"|[\w.=\s]*?\d+)?', ' ', spec['notes'])
    text = re.sub(r'\\[a-zA-Z]+|[\[\]|]', ' ', text)
    events, beats, slur = [], unit / 4, False
    for token in text.split():
        m = re.fullmatch(r"(r|s)(\d+)?(\.*)|([a-g])(isis|eses|is|es|s)?([',]*)(\d+)?(\.*)([()~]*)", token)
        if not m:
            raise SystemExit(f'cannot read "{token}"')
        number, dots = (m.group(2), m.group(3)) if m.group(1) else (m.group(7), m.group(8))
        if number:
            beats = unit / int(number) * (1 + sum(0.5 ** (i + 1) for i in range(len(dots))))
        if m.group(1):
            events.append({'midi': None, 'beats': beats})
            continue
        new = STEPS.index(m.group(4))
        octave += round((step - new) / 7)  # the nearest octave: never more than a fourth away
        step = new
        octave += m.group(6).count("'") - m.group(6).count(',')
        accidental = {'is': 1, 'isis': 2, 'es': -1, 's': -1, 'eses': -2, None: 0}[m.group(5)]
        marks = m.group(9)
        events.append({'midi': 12 * (octave + 1) + SEMIS[m.group(4)] + accidental + spec.get('shift', 0), 'beats': beats,
                       'held': slur, 'tie': '~' in marks})
        if '(' in marks:
            slur = True
        if ')' in marks:
            slur = False
    return events


def main():
    spec = json.load(open(sys.argv[1]))
    names = FLAT if spec.get('flats') else SHARP
    words = [w for w in spec.get('words', '').split() if w not in ('--', '__')]
    events = parse(spec)
    per_bar, position = spec['beats'], spec['beats'] - spec.get('partial', 0) if spec.get('partial') else 0
    lines, current, tied, w = [], [], False, 0
    low, high = 200, 0
    for e in events:
        if e['midi'] is None or tied:
            token = f"r:{e['beats']:g}"
        else:
            low, high = min(low, e['midi']), max(high, e['midi'])
            if e['held']:
                word = '-'
            else:
                word = words[w] if w < len(words) else '?'
                w += 1
            token = f"{names[e['midi'] % 12]}{e['midi'] // 12 - 1}:{word}:{e['beats']:g}"
        tied = e.get('tie', False)
        current.append(token)
        position += e['beats']
        if position > per_bar + 1e-6:
            raise SystemExit(f'a note crosses a bar line near: {" ".join(current)}')
        if abs(position - per_bar) < 1e-6:
            lines.append(current)
            current, position = [], 0
    if current:
        lines.append(current)
    first = 'pick ' if spec.get('partial') else 'bar '
    for i, bar in enumerate(lines):
        print((first if i == 0 else 'bar ') + ' '.join(bar))
    print(f'# {len(lines) - (1 if spec.get("partial") else 0)} bars, {w} of {len(words)} words used, range {names[low % 12]}{low // 12 - 1} to {names[high % 12]}{high // 12 - 1}', file=sys.stderr)


if __name__ == '__main__':
    main()
