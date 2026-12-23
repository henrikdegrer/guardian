// Talks to Claude from the browser with the user's own key. The key and the songs stay on this device;
// a page leaves it only when the user presses "Read with Claude".
import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import type { Instrument } from '../music/piece';
import { PIANO_INSTRUCTIONS, PianoSheet, type PianoSheetData } from '../piano/sheet';
import type { StoredPage } from './draft';
import { Sheet, type SheetData } from './sheet';

export const DEFAULT_MODEL = 'claude-opus-5-5';

// If the model declines a page for policy reasons, the API may retry on the model Anthropic recommends.
const FALLBACK_BETA = 'server-side-fallback-2026-07-01';

const SYSTEM = `You turn sheet music into data for a guitar practice app. The player has this sheet and wants it in their own app, so they can see the tab, hear it and loop the hard bars. Read the sheet carefully and report what is printed. When something is unclear, say so instead of guessing.

The sheet may hold a tab staff (six lines with fret numbers), ordinary notation, chord names over the bars, lyrics, or only lyrics with chord names.

It comes as a PDF or as pictures, often photos taken with a tablet. A photo can be tilted, turned, curved near the spine or partly in shadow. It can show two facing pages; read the left one first. Leave out the table, the edge of another page and anything else that is not part of the song. Several pages are one song in the order given: the key, the time signature and the chord carry on from one page to the next, and a bar that shows on two photos counts once. If a page seems to be missing or out of order, say so in remarks. If the sheet holds more than one song, read the one the player names, or else the first one that begins on it, and say so in remarks.

How to fill in the answer:
- title and artist: as printed. Use an empty string when one is missing.
- key: like "G major" or "A minor". An empty string if you cannot tell.
- beats_per_bar and beat_unit: from the time signature. 4/4 is 4 and quarter, 3/4 is 3 and quarter, 6/8 is 6 and eighth. Where the half note is the beat, count quarter notes instead: cut time (2/2) is 4 and quarter. Every note length ("beats") is counted in this unit: in 4/4 a quarter note is 1 and an eighth note is 0.5; in 6/8 an eighth note is 1 and a dotted quarter is 3. If the time signature changes, use the one most bars have and say in remarks which bars differ.
- tempo: beats per minute in that unit. A printed tempo may have to be converted: a half note at 80 in cut time is 160, a dotted quarter at 60 in 6/8 is 180. If none is printed, a calm practice tempo: about 80 in 4/4, about 130 in 6/8.
- capo: the fret, or 0.
- strum: a strumming or picking pattern if one is printed; otherwise a simple one that fits the time signature.
- bars: every bar in the order it is played. Write out repeats, first and second endings, D.C., D.S. and coda, also from one page to another, with the words of that time through. Give a repeated part twice, however many verses are printed under it. Verses under the same notes without a repeat sign are given once, with the words of the first verse. When a repeat goes back to a pickup, the pickup notes fill up the bar before it. If this makes more than about 150 bars, give each part once instead and say in remarks what is repeated. For each bar:
  - chords: the chord name over the bar, in the usual short form: G, Am, D7, Cadd9, F#m, Bb, D/F#. Two chords in one bar are separated by a space. If no chord is printed over a bar, repeat the one before it. If the sheet has no chord names at all, use an empty string in every bar. Write the names the English way: many books from Scandinavia and central Europe print H for B and B for Bb (the key signature shows which is meant), Fis for F#, Es for Eb, or a small letter for a minor chord.
  - notes: the melody of the bar, one note after another. Each note has string (1 is the high e string, 6 is the low E string), fret, beats, and text (the syllable sung on that note, or an empty string). A rest is string 0 and fret 0. A note that is only held on by a tie is given like a rest, because the app strikes every other note. The beats of a whole bar add up to beats_per_bar; only the last bar, and a bar you could not see all of, may be shorter.
  - If the tab shows several notes at once, keep the melody note, which is usually the highest, and leave the accompaniment out.
  - If the sheet has ordinary notation but no tab, read the treble staff the way a guitarist does: middle C, on the first line below the staff, is string 5 fret 3, and the E in the top space is string 1 fret 0. Read a melody for voice or piano the same way; it then sounds an octave lower, which is right for a guitar. Take the voice if there is one, otherwise the top line of the upper staff. Place each note on frets 0 to 4 where that is possible. If the tune lies too high or too low for that, move all of it by an octave, never single notes, and say so in remarks.
  - why and unsure: for a bar you could not read with confidence, for example because it is blurred, in shadow or cut off, set unsure to true and say why in a few words, with the place: "cut off at the right edge, page 2, line 3". Otherwise use an empty string and false. Never make up what is cut off or hidden: give the notes you can see and let that bar be shorter.
- pickup: the notes before the first full bar, in the same form. Empty if there are none.
- has_tab: true if you gave the melody notes. If the sheet has only chords and lyrics, set has_tab to false and leave notes empty in every bar.
- If something you need is not printed, work it out. Most sheets with only words and chords have no bar lines: give each chord name one bar, unless you know that the song holds it longer or changes faster. Without a time signature, use the usual one of the song, otherwise 4 and quarter. If a tab prints no note lengths, take them from the spacing and the words. Say in remarks what you worked out; it is no reason to mark every bar as unsure.
- remarks: one to three plain sentences for the player about anything to check against the sheet, or an empty string. If there are several pages, say which page you mean.
- found: false if there is no sheet music, tab or chord sheet to see, or if a whole page is too unclear to read, even when the other pages are fine. Then say in remarks which page it is and what is wrong, and leave the other fields empty.`;

/** What Claude is asked for each instrument, and the form of its answer. */
const READING = {
  guitar: { system: SYSTEM, format: betaZodOutputFormat(Sheet), wants: 'sheet music, a tab or a chord sheet' },
  piano: { system: PIANO_INSTRUCTIONS, format: betaZodOutputFormat(PianoSheet), wants: 'sheet music or a chord sheet' },
};

export type ReadResult = {
  usage: { input: number; output: number };
  model: string;
} & ({ instrument: 'guitar'; sheet: SheetData } | { instrument: 'piano'; sheet: PianoSheetData });

export type FailureKind = 'key' | 'refused' | 'too-long' | 'not-music' | 'unreadable' | 'too-big' | 'busy' | 'offline' | 'stopped' | 'other';

/** A failure with a message that is ready to show to the player. */
export class ReadFailure extends Error {
  constructor(message: string, readonly kind: FailureKind) {
    super(message);
  }
}

const client = (apiKey: string) => new Anthropic({ apiKey, dangerouslyAllowBrowser: true, maxRetries: 2 });

/** Turns anything that went wrong into a message for the player. The most specific errors are checked first. */
export function explain(error: unknown): ReadFailure {
  if (error instanceof ReadFailure) return error;
  if (error instanceof Anthropic.APIUserAbortError) return new ReadFailure('Stopped.', 'stopped');
  if (error instanceof Anthropic.AuthenticationError) {
    return new ReadFailure('Claude did not accept the API key.', 'key');
  }
  if (error instanceof Anthropic.PermissionDeniedError) {
    return new ReadFailure('This API key is not allowed to use that model. Pick another model in Settings.', 'key');
  }
  if (error instanceof Anthropic.NotFoundError) {
    return new ReadFailure('Claude does not know the model chosen in Settings. Pick another one there.', 'key');
  }
  if (error instanceof Anthropic.ContentTooLargeError) {
    return new ReadFailure('The sheet is too big to send. Use fewer pages, or a photo of the one page instead of a big PDF.', 'too-big');
  }
  if (error instanceof Anthropic.RateLimitError) {
    return new ReadFailure('Claude is getting too many requests from this key right now. Wait a minute and try again.', 'busy');
  }
  if (error instanceof Anthropic.BadRequestError) {
    return new ReadFailure(`Claude could not take the request: ${error.message}`, 'other');
  }
  if (error instanceof Anthropic.APIConnectionError) {
    return new ReadFailure('Claude could not be reached. Check the internet connection and try again.', 'offline');
  }
  if (error instanceof Anthropic.APIError) {
    if (error.status === 402) return new ReadFailure('The Claude account behind this key needs credit before it can be used.', 'key');
    // An error in the middle of an answer has no status of its own, only a type.
    if ((error.status ?? 0) >= 500 || ['overloaded_error', 'api_error', 'timeout_error', 'rate_limit_error'].includes(error.type ?? '')) {
      return new ReadFailure('Claude is busy or had a problem. Try again in a minute.', 'busy');
    }
    return new ReadFailure(`Claude returned an error: ${error.message}`, 'other');
  }
  return new ReadFailure(error instanceof Error ? error.message : 'Something went wrong.', 'other');
}

export interface ModelChoice {
  id: string;
  name: string;
}

/** The models this key can use that can read pictures and PDFs and answer in a fixed form. Also a check that the key works. */
export async function listModels(apiKey: string): Promise<ModelChoice[]> {
  try {
    const models: ModelChoice[] = [];
    for await (const model of client(apiKey).models.list()) {
      const caps = model.capabilities;
      if (caps && caps.image_input.supported && caps.pdf_input.supported && caps.structured_outputs.supported && caps.thinking.types.adaptive.supported) {
        models.push({ id: model.id, name: model.display_name });
      }
    }
    return models;
  } catch (error) {
    throw explain(error);
  }
}

export interface ReadRequest {
  /** Who plays from this sheet. */
  instrument: Instrument;
  apiKey: string;
  model: string;
  /** The pages in reading order. */
  pages: StoredPage[];
  /** What the player typed about which song or page to read. */
  hint: string;
  signal?: AbortSignal;
  /** Called while the answer arrives, with the number of characters so far. */
  onProgress?: (characters: number) => void;
}

const contentBlock = ({ mediaType, data }: StoredPage) =>
  mediaType === 'application/pdf'
    ? { type: 'document' as const, source: { type: 'base64' as const, media_type: mediaType, data } }
    : { type: 'image' as const, source: { type: 'base64' as const, media_type: mediaType, data } };

/** Sends the pages of one song to Claude and returns the song it read. */
export async function readSheet(request: ReadRequest): Promise<ReadResult> {
  const { instrument } = request;
  const { system, format, wants } = READING[instrument];
  const count = request.pages.length;
  // Several pages are numbered, so Claude can keep them in order and name one in its remarks. A PDF can hold more than one page.
  const word = request.pages.some((page) => page.kind === 'pdf') ? 'part' : 'page';
  const pages = request.pages.flatMap((page, i) =>
    count > 1 ? [{ type: 'text' as const, text: `${page.kind === 'pdf' ? 'Document' : 'Image'} ${i + 1} (${word} ${i + 1} of ${count}):` }, contentBlock(page)] : [contentBlock(page)],
  );
  const hint = request.hint.trim();
  const ask = `${count > 1 ? `These ${count} ${word}s are one song, in order.` : 'Here is the sheet.'}${hint ? ` The player adds: ${hint}` : ''}`;
  try {
    const stream = client(request.apiKey).beta.messages.stream(
      {
        model: request.model || DEFAULT_MODEL,
        max_tokens: 128000, // room for the thinking and for every note; only what is used is billed
        betas: [FALLBACK_BETA],
        fallbacks: 'default',
        thinking: { type: 'adaptive' },
        output_config: { effort: 'high', format },
        system,
        messages: [{ role: 'user', content: [...pages, { type: 'text', text: ask }] }],
      },
      { signal: request.signal },
    );
    stream.on('text', (_delta, snapshot) => request.onProgress?.(snapshot.length));
    let stopReason: string | null = null;
    stream.on('streamEvent', (event) => {
      if (event.type === 'message_delta') stopReason = event.delta.stop_reason;
    });
    const refused = () => new ReadFailure('Claude declined to read this sheet, so nothing was imported.', 'refused');
    const tooLong = () => new ReadFailure('The song was too long to read in one go. Try fewer pages at a time.', 'too-long');
    const unreadable = () => new ReadFailure('Claude answered, but not in a form the app can use. Try again.', 'unreadable');
    const ended = (reason: string | null) => {
      if (reason === 'refusal') throw refused();
      if (reason === 'max_tokens' || reason === 'model_context_window_exceeded') throw tooLong();
      if (reason && reason !== 'end_turn') throw unreadable(); // stopped for another reason, so the song may not be whole
    };
    const message = await stream.finalMessage().catch((error: unknown) => {
      // An answer that was declined or cut off is not complete JSON, so the SDK cannot parse it.
      // The stop reason says what really happened.
      ended(stopReason);
      if (error instanceof Anthropic.AnthropicError && !(error instanceof Anthropic.APIError) && /parse structured output/i.test(error.message)) throw unreadable();
      throw error;
    });
    ended(message.stop_reason);
    const sheet = message.parsed_output;
    if (!sheet) throw unreadable();
    if (!sheet.found) {
      const reason = sheet.remarks.trim();
      throw new ReadFailure(`Claude did not find ${wants} it could read.${reason ? ` It says: ${reason}` : ''}`, 'not-music');
    }
    return { instrument, sheet, usage: { input: message.usage.input_tokens, output: message.usage.output_tokens }, model: message.model } as ReadResult;
  } catch (error) {
    throw explain(error);
  }
}
