import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

// Phone photos are far larger than any page shows them. Before going up,
// a picture's longest side is brought down to this, which keeps it sharp
// on any screen and a few hundred kilobytes instead of many megabytes.
export const LONGEST_SIDE = 2048;

// The address of a copy no larger than LONGEST_SIDE on its longest side,
// as JPEG. A picture already that small, or one that cannot be read here,
// is returned as it is.
export async function shrinkPhoto(uri: string, longest = LONGEST_SIDE): Promise<string> {
  try {
    const original = await ImageManipulator.manipulate(uri).renderAsync();
    if (Math.max(original.width, original.height) <= longest) return uri;
    const side = original.width >= original.height ? { width: longest } : { height: longest };
    const image = await ImageManipulator.manipulate(original).resize(side).renderAsync();
    const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.8 });
    return saved.uri;
  } catch {
    return uri;
  }
}
