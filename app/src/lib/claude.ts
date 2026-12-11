// Talks to Claude from the browser with the user's own key. The key and the songs stay on this device;
// a file leaves it only when the user presses "Read with Claude".
import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { Sheet, type SheetData } from './sheet';

export const DEFAULT_MODEL = 'claude-opus-5-5';

// If the model declines a page for policy reasons, the API may retry on the model Anthropic recommends.
const FALLBACK_BETA = 'server-side-fallback-2026-07-01';

const SYSTEM = `You turn a page of guitar music into data for a practice app. The player has this sheet and wants it in their own app, so they can see the tab, hear it and loop the hard bars. Read the page carefully and report what is printed. When something is unclear, say so instead of guessing.

The page may hold a tab staff (six lines with fret numbers), ordinary notation, chord names over the bars, lyrics, or only lyrics with chord names.

How to fill in the answer:
- title and artist: as printed. Use an empty string when one is missing.
- key: like "G major" or "A minor". An empty string if you cannot tell.
- beats_per_bar and beat_unit: from the time signature. 4/4 is 4 and quarter, 3/4 is 3 and quarter, 6/8 is 6 and eighth. Every note length ("beats") is counted in this unit: in 4/4 a quarter note is 1 and an eighth note is 0.5; in 6/8 an eighth note is 1 and a dotted quarter is 3.
- tempo: beats per minute in the same unit if it is printed, otherwise a calm practice tempo.
- capo: the fret, or 0.
- strum: a strumming or picking pattern if one is printed; otherwise a simple one that fits the time signature.
- bars: every bar in playing order. For each bar:
  - chords: the chord name over the bar, in the usual short form: G, Am, D7, Cadd9, F#m, Bb, D/F#. Two chords in one bar are separated by a space. If no chord is printed over a bar, repeat the one before it.
  - notes: the melody of the bar, one note after another. Each note has string (1 is the high e string, 6 is the low E string), fret, beats, and text (the syllable sung on that note, or an empty string). A rest is string 0 and fret 0. The beats of a bar add up to beats_per_bar; only the last bar may be shorter.
  - If the tab shows several notes at once, keep the melody note, which is usually the highest, and leave the accompaniment out.
  - If the page has ordinary notation but no tab, place each note in open position, on frets 0 to 4 where that is possible. If the notation is written for voice or piano, move the melody down an octave so it fits there.
  - unsure and why: set unsure to true for a bar you could not read with confidence and say why in a few words. Otherwise use false and an empty string.
- pickup: the notes before the first full bar, in the same form. Empty if there are none.
- has_tab: true if you gave the melody notes. If the page has only chords and lyrics, set has_tab to false and leave notes empty in every bar.
- remarks: one or two plain sentences for the player about anything to check against the sheet, or an empty string.
- found: false if the page is not sheet music, tab or a chord sheet. Then leave the other fields empty.`;

export interface SheetFile {
  kind: 'pdf' | 'image';
  mediaType: 'application/pdf' | 'image/jpeg' | 'image/png' | 'image/webp' | 'image/gif';
  /** Base64, without line breaks. */
  data: string;
}

export interface ReadResult {
  sheet: SheetData;
  usage: { input: number; output: number };
  model: string;
}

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
    return new ReadFailure('The file is too big to send. Use a photo or a screenshot of the one page.', 'too-big');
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
    if (error.status === 529 || (error.status !== undefined && error.status >= 500)) {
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
  apiKey: string;
  model: string;
  file: SheetFile;
  /** What the player typed about which song or page to read. */
  hint: string;
  signal?: AbortSignal;
  /** Called while the answer arrives, with the number of characters so far. */
  onProgress?: (characters: number) => void;
}

/** Sends one PDF or image to Claude and returns the song it read. */
export async function readSheet(request: ReadRequest): Promise<ReadResult> {
  const page =
    request.file.kind === 'pdf'
      ? { type: 'document' as const, source: { type: 'base64' as const, media_type: 'application/pdf' as const, data: request.file.data } }
      : {
          type: 'image' as const,
          source: { type: 'base64' as const, media_type: request.file.mediaType as Exclude<SheetFile['mediaType'], 'application/pdf'>, data: request.file.data },
        };
  const hint = request.hint.trim();
  const ask = hint ? `Here is the page. The player adds: ${hint}` : 'Here is the page.';
  try {
    const stream = client(request.apiKey).beta.messages.stream(
      {
        model: request.model || DEFAULT_MODEL,
        max_tokens: 64000,
        betas: [FALLBACK_BETA],
        fallbacks: 'default',
        thinking: { type: 'adaptive' },
        output_config: { effort: 'high', format: betaZodOutputFormat(Sheet) },
        system: SYSTEM,
        messages: [{ role: 'user', content: [page, { type: 'text', text: ask }] }],
      },
      { signal: request.signal },
    );
    stream.on('text', (_delta, snapshot) => request.onProgress?.(snapshot.length));
    let stopReason: string | null = null;
    stream.on('streamEvent', (event) => {
      if (event.type === 'message_delta') stopReason = event.delta.stop_reason;
    });
    const refused = () => new ReadFailure('Claude declined to read this file, so nothing was imported.', 'refused');
    const tooLong = () => new ReadFailure('The song was too long to read in one go. Try one page at a time.', 'too-long');
    const unreadable = () => new ReadFailure('Claude answered, but not in a form the app can use. Try again.', 'unreadable');
    const ended = (reason: string | null) => {
      if (reason === 'refusal') throw refused();
      if (reason === 'max_tokens' || reason === 'model_context_window_exceeded') throw tooLong();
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
    if (!sheet.found) throw new ReadFailure('Claude did not find sheet music, a tab or a chord sheet in this file.', 'not-music');
    return { sheet, usage: { input: message.usage.input_tokens, output: message.usage.output_tokens }, model: message.model };
  } catch (error) {
    throw explain(error);
  }
}
