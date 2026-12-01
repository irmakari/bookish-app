import { ImageManipulator, type ImageRef, SaveFormat } from 'expo-image-manipulator';
import { decode } from 'jpeg-js';

import { type Box, centreCrop, findBook, mainColour, type Pixels } from './bookPhotoAnalysis';

export type { Box } from './bookPhotoAnalysis';

export type CoverPhoto = {
  uri: string;
  // The cover's main colour, for the book's spine on the shelf.
  spine: string;
};

// A photo read and looked at, ready for the reader to set the frame on.
export type CoverDraft = {
  image: ImageRef;
  width: number;
  height: number;
  // Where the book seems to be, in the photo's own pixels.
  suggested: Box;
  sample: Pixels;
};

// Small enough to look at in a blink, large enough to find a book's edges.
const SAMPLE_WIDTH = 160;
// Covers are shown at most about this tall; more is only upload weight.
const COVER_HEIGHT = 1200;

function bytes(base64: string): Uint8Array {
  const text = atob(base64);
  const out = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i++) out[i] = text.charCodeAt(i);
  return out;
}

async function sample(original: ImageRef): Promise<Pixels> {
  const image = await ImageManipulator.manipulate(original).resize({ width: SAMPLE_WIDTH }).renderAsync();
  const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.9, base64: true });
  const decoded = decode(bytes(saved.base64 ?? ''), { useTArray: true, formatAsRGBA: true });
  return { width: decoded.width, height: decoded.height, data: decoded.data };
}

function scaleBox(box: Box, scale: number): Box {
  return {
    x: Math.round(box.x * scale),
    y: Math.round(box.y * scale),
    width: Math.round(box.width * scale),
    height: Math.round(box.height * scale),
  };
}

// Reads a photo of a book as it came from the camera or the gallery and
// guesses where the book is in it: its own edges when they stand out from
// the background, otherwise the middle of the photo in book proportions.
export async function draftCover(uri: string): Promise<CoverDraft> {
  // Read once, turned upright, so sizes are the ones the crop will see.
  const image = await ImageManipulator.manipulate(uri).renderAsync();
  const pixels = await sample(image);
  const found = findBook(pixels);
  const suggested = found
    ? scaleBox(found, image.width / pixels.width)
    : centreCrop(image.width, image.height);
  return { image, width: image.width, height: image.height, suggested, sample: pixels };
}

// The main colour inside a frame, for the spine.
export function spineColour(draft: CoverDraft, box: Box): string {
  const small = scaleBox(box, draft.sample.width / draft.width);
  return mainColour(draft.sample, {
    x: Math.max(0, small.x),
    y: Math.max(0, small.y),
    width: Math.max(1, Math.min(small.width, draft.sample.width - small.x)),
    height: Math.max(1, Math.min(small.height, draft.sample.height - small.y)),
  });
}

// Cuts the photo to the frame and saves it as the cover.
export async function cropCover(draft: CoverDraft, box: Box): Promise<CoverPhoto> {
  const originX = Math.max(0, Math.round(box.x));
  const originY = Math.max(0, Math.round(box.y));
  const crop = {
    originX,
    originY,
    width: Math.max(1, Math.min(Math.round(box.width), draft.width - originX)),
    height: Math.max(1, Math.min(Math.round(box.height), draft.height - originY)),
  };
  let context = ImageManipulator.manipulate(draft.image).crop(crop);
  if (crop.height > COVER_HEIGHT) context = context.resize({ height: COVER_HEIGHT });
  const image = await context.renderAsync();
  const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.8 });
  return { uri: saved.uri, spine: spineColour(draft, box) };
}
