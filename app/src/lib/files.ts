// Gets a PDF or a picture ready to send: PDFs as they are, pictures scaled down so a phone photo stays small.
import type { SheetFile } from './claude';

const MAX_PDF_BYTES = 22 * 1024 * 1024; // the API takes 32 MB for the whole request, and base64 adds a third
const MAX_SIDE = 2200; // pixels; enough to read fret numbers on a full page

function base64(bytes: Uint8Array): string {
  let text = '';
  for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return window.btoa(text);
}

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('This picture could not be opened.'));
    };
    image.src = url;
  });
}

export const isPdf = (file: File) => file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
export const isPicture = (file: File) => file.type.startsWith('image/') || /\.(png|jpe?g|webp|gif|heic)$/i.test(file.name);

/** Reads the chosen file into the form the API takes. Throws an Error with a message for the player. */
export async function prepareFile(file: File): Promise<SheetFile> {
  if (isPdf(file)) {
    if (file.size > MAX_PDF_BYTES) throw new Error('This PDF is over 22 MB, too big to send. Use a photo or a screenshot of the one page.');
    return { kind: 'pdf', mediaType: 'application/pdf', data: base64(new Uint8Array(await file.arrayBuffer())) };
  }
  if (!isPicture(file)) throw new Error('Choose a PDF or a picture (a photo or a screenshot).');
  const image = await loadImage(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(image.naturalWidth, image.naturalHeight));
  if (scale === 1 && file.type === 'image/png' && file.size < 3 * 1024 * 1024) {
    return { kind: 'image', mediaType: 'image/png', data: base64(new Uint8Array(await file.arrayBuffer())) };
  }
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(image.naturalWidth * scale);
  canvas.height = Math.round(image.naturalHeight * scale);
  const context = canvas.getContext('2d');
  if (!context) throw new Error('This browser could not prepare the picture.');
  context.fillStyle = '#FFFFFF';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.92));
  if (!blob) throw new Error('This browser could not prepare the picture.');
  return { kind: 'image', mediaType: 'image/jpeg', data: base64(new Uint8Array(await blob.arrayBuffer())) };
}

/** Offers a file for download, for the backup of the player's songs. */
export function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
