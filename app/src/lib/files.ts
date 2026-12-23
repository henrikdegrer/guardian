// Gets the pages of a sheet ready to look at and to send: a PDF as it is, a picture scaled down,
// so that a photo from the camera stays small.
import type { StoredPage } from './draft';

const MB = 1024 * 1024;
const MAX_REQUEST = 30 * MB; // characters of base64 for all pages together. The API takes more, but this already is a long wait on a home connection.
const MAX_SIDE = 2200; // pixels; about the most Claude looks at for a page, and enough to read fret numbers and small notes
export const MAX_PAGES = 8;

/** One thing the player added, ready to send: a photo or picture of a page, or a PDF. */
export interface SheetPage extends StoredPage {
  id: number;
  /** The picture as an address for an <img>; empty for a PDF. */
  picture: string;
  /** The picture as it was added, and how many quarter turns clockwise it has had since. */
  original: string;
  turns: number;
}

let lastId = 0;

const addressOf = ({ kind, mediaType, data }: StoredPage) => (kind === 'image' ? `data:${mediaType};base64,${data}` : '');

/** A page that was stored on the device, as the app needs it on the screen. */
export function toPage(stored: StoredPage): SheetPage {
  const picture = addressOf(stored);
  return { ...stored, id: ++lastId, picture, original: picture, turns: 0 };
}

function loadImage(address: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('This picture could not be opened.'));
    image.src = address;
  });
}

function readAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const address = reader.result as string;
      resolve(address.slice(address.indexOf(',') + 1));
    };
    reader.onerror = () => reject(new Error('This file could not be read.'));
    reader.readAsDataURL(file);
  });
}

/** Draws a picture at a size Claude can use, turned clockwise by a number of quarter turns, and returns it as a JPEG. */
function draw(image: HTMLImageElement, turns = 0): string {
  const scale = Math.min(1, MAX_SIDE / Math.max(image.naturalWidth, image.naturalHeight));
  const width = Math.round(image.naturalWidth * scale);
  const height = Math.round(image.naturalHeight * scale);
  const canvas = document.createElement('canvas');
  canvas.width = turns % 2 ? height : width;
  canvas.height = turns % 2 ? width : height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('This browser could not prepare the picture.');
  context.fillStyle = '#FFFFFF';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.translate(canvas.width / 2, canvas.height / 2);
  context.rotate((turns * Math.PI) / 2);
  context.drawImage(image, -width / 2, -height / 2, width, height);
  const address = canvas.toDataURL('image/jpeg', 0.92);
  canvas.width = 0; // Safari keeps the memory of a canvas until it is made small
  canvas.height = 0;
  const start = 'data:image/jpeg;base64,';
  if (!address.startsWith(start)) throw new Error('This browser could not prepare the picture.');
  return address.slice(start.length);
}

const isPdf = (file: File) => file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
const isPicture = (file: File) => file.type.startsWith('image/') || /\.(png|jpe?g|webp|gif|heic|heif)$/i.test(file.name);

/**
 * Gets a file the player took or chose ready, at once: Safari may delete a photo from the camera after a minute.
 * Throws an Error with a message for the player.
 */
export async function openPage(file: File): Promise<SheetPage> {
  if (isPdf(file)) return toPage({ name: file.name, kind: 'pdf', mediaType: 'application/pdf', data: await readAsBase64(file) });
  if (!isPicture(file)) throw new Error('Choose a PDF or a picture (a photo or a screenshot).');
  const url = URL.createObjectURL(file);
  try {
    const image = await loadImage(url);
    // A screenshot that is small enough already goes as it is, without a loss of sharpness.
    const asIs = file.type === 'image/png' && file.size < 3 * MB && Math.max(image.naturalWidth, image.naturalHeight) <= MAX_SIDE;
    return toPage({ name: file.name, kind: 'image', mediaType: asIs ? 'image/png' : 'image/jpeg', data: asIs ? await readAsBase64(file) : draw(image) });
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** The page turned a quarter clockwise. Every turn starts from the picture as it was added, so turning often does not blur it. */
export async function turnPage(page: SheetPage): Promise<SheetPage> {
  const turned = { ...page, mediaType: 'image/jpeg' as const, data: draw(await loadImage(page.original), page.turns + 1), turns: page.turns + 1 };
  return { ...turned, picture: addressOf(turned) };
}

/** True when the pages together are small enough to send in one request. */
export const fitsInOneRequest = (pages: SheetPage[]) => pages.reduce((sum, page) => sum + page.data.length, 0) <= MAX_REQUEST;

/** True where a file button can open the camera: the browsers of iPads, iPhones and Android devices know this, those of computers do not. */
export const canTakePhotos = () => 'capture' in HTMLInputElement.prototype;

/**
 * Gives the player a file, for the backup of their songs. A tablet asks where to put it, because an app on its Home Screen can not
 * always download. Without such a question it is a download, and nobody tells the app whether that worked.
 */
export async function giveFile(name: string, text: string): Promise<'kept' | 'closed' | 'downloaded'> {
  const file = new File([text], name, { type: 'application/json' });
  if (canTakePhotos() && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return 'kept';
    } catch (error) {
      if ((error as Error).name === 'AbortError') return 'closed';
    }
  }
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 40_000);
  return 'downloaded';
}
