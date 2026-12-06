import type { ImageSourcePropType } from 'react-native';

// The characters' pictures, in layers: the figure with everything that keeps
// its colour (skin, shoes, the book, the chair), and for each part that takes
// the reader's colour its shape and its folds. FigureImage tints each shape
// with the chosen colour and lays the folds over it. Made by
// docs/kafe/araclar/export_layers.py.

export type FigureLayer = { shape: ImageSourcePropType; shade: ImageSourcePropType };
export type FigurePart = 'hair' | 'sweater' | 'trousers' | 'eyes' | 'lips';
export type Figure = {
  base: ImageSourcePropType;
  parts: Partial<Record<FigurePart, FigureLayer>>;
};

// Side-on on a wooden chair.
export const READER_WOMAN: Figure = {
  base: require('../../../assets/cafe/readers/reader-w.png'),
  parts: {
    hair: {
      shape: require('../../../assets/cafe/readers/reader-w-hair.png'),
      shade: require('../../../assets/cafe/readers/reader-w-hair-shade.png'),
    },
    sweater: {
      shape: require('../../../assets/cafe/readers/reader-w-sweater.png'),
      shade: require('../../../assets/cafe/readers/reader-w-sweater-shade.png'),
    },
    trousers: {
      shape: require('../../../assets/cafe/readers/reader-w-trousers.png'),
      shade: require('../../../assets/cafe/readers/reader-w-trousers-shade.png'),
    },
  },
};

export const READER_MAN: Figure = {
  base: require('../../../assets/cafe/readers/reader-m.png'),
  parts: {
    hair: {
      shape: require('../../../assets/cafe/readers/reader-m-hair.png'),
      shade: require('../../../assets/cafe/readers/reader-m-hair-shade.png'),
    },
    sweater: {
      shape: require('../../../assets/cafe/readers/reader-m-sweater.png'),
      shade: require('../../../assets/cafe/readers/reader-m-sweater-shade.png'),
    },
    trousers: {
      shape: require('../../../assets/cafe/readers/reader-m-trousers.png'),
      shade: require('../../../assets/cafe/readers/reader-m-trousers-shade.png'),
    },
  },
};

// Facing us on a wooden chair, and the same without the chair.
export const FRONT_WOMAN: Figure = {
  base: require('../../../assets/cafe/readers/front-w.png'),
  parts: {
    hair: {
      shape: require('../../../assets/cafe/readers/front-w-hair.png'),
      shade: require('../../../assets/cafe/readers/front-w-hair-shade.png'),
    },
    sweater: {
      shape: require('../../../assets/cafe/readers/front-w-sweater.png'),
      shade: require('../../../assets/cafe/readers/front-w-sweater-shade.png'),
    },
    trousers: {
      shape: require('../../../assets/cafe/readers/front-w-trousers.png'),
      shade: require('../../../assets/cafe/readers/front-w-trousers-shade.png'),
    },
  },
};

export const FRONT_MAN: Figure = {
  base: require('../../../assets/cafe/readers/front-m.png'),
  parts: {
    hair: {
      shape: require('../../../assets/cafe/readers/front-m-hair.png'),
      shade: require('../../../assets/cafe/readers/front-m-hair-shade.png'),
    },
    sweater: {
      shape: require('../../../assets/cafe/readers/front-m-sweater.png'),
      shade: require('../../../assets/cafe/readers/front-m-sweater-shade.png'),
    },
    trousers: {
      shape: require('../../../assets/cafe/readers/front-m-trousers.png'),
      shade: require('../../../assets/cafe/readers/front-m-trousers-shade.png'),
    },
  },
};

export const ARMFRONT_WOMAN: Figure = {
  base: require('../../../assets/cafe/readers/armfront-w.png'),
  parts: {
    hair: {
      shape: require('../../../assets/cafe/readers/front-w-hair.png'),
      shade: require('../../../assets/cafe/readers/front-w-hair-shade.png'),
    },
    sweater: {
      shape: require('../../../assets/cafe/readers/front-w-sweater.png'),
      shade: require('../../../assets/cafe/readers/front-w-sweater-shade.png'),
    },
    trousers: {
      shape: require('../../../assets/cafe/readers/front-w-trousers.png'),
      shade: require('../../../assets/cafe/readers/front-w-trousers-shade.png'),
    },
  },
};

export const ARMFRONT_MAN: Figure = {
  base: require('../../../assets/cafe/readers/armfront-m.png'),
  parts: {
    hair: {
      shape: require('../../../assets/cafe/readers/front-m-hair.png'),
      shade: require('../../../assets/cafe/readers/front-m-hair-shade.png'),
    },
    sweater: {
      shape: require('../../../assets/cafe/readers/front-m-sweater.png'),
      shade: require('../../../assets/cafe/readers/front-m-sweater-shade.png'),
    },
    trousers: {
      shape: require('../../../assets/cafe/readers/front-m-trousers.png'),
      shade: require('../../../assets/cafe/readers/front-m-trousers-shade.png'),
    },
  },
};

// Curled up in the green armchair, and in a cream one.
export const ARM_WOMAN: Figure = {
  base: require('../../../assets/cafe/readers/arm-w.png'),
  parts: {
    hair: {
      shape: require('../../../assets/cafe/readers/arm-w-hair.png'),
      shade: require('../../../assets/cafe/readers/arm-w-hair-shade.png'),
    },
    sweater: {
      shape: require('../../../assets/cafe/readers/arm-w-sweater.png'),
      shade: require('../../../assets/cafe/readers/arm-w-sweater-shade.png'),
    },
    trousers: {
      shape: require('../../../assets/cafe/readers/arm-w-trousers.png'),
      shade: require('../../../assets/cafe/readers/arm-w-trousers-shade.png'),
    },
  },
};

export const ARM_MAN: Figure = {
  base: require('../../../assets/cafe/readers/arm-m.png'),
  parts: {
    hair: {
      shape: require('../../../assets/cafe/readers/arm-m-hair.png'),
      shade: require('../../../assets/cafe/readers/arm-m-hair-shade.png'),
    },
    sweater: {
      shape: require('../../../assets/cafe/readers/arm-m-sweater.png'),
      shade: require('../../../assets/cafe/readers/arm-m-sweater-shade.png'),
    },
    trousers: {
      shape: require('../../../assets/cafe/readers/arm-m-trousers.png'),
      shade: require('../../../assets/cafe/readers/arm-m-trousers-shade.png'),
    },
  },
};

export const ARMCREAM_WOMAN: Figure = {
  base: require('../../../assets/cafe/readers/armcream-w.png'),
  parts: {
    hair: {
      shape: require('../../../assets/cafe/readers/arm-w-hair.png'),
      shade: require('../../../assets/cafe/readers/arm-w-hair-shade.png'),
    },
    sweater: {
      shape: require('../../../assets/cafe/readers/arm-w-sweater.png'),
      shade: require('../../../assets/cafe/readers/arm-w-sweater-shade.png'),
    },
    trousers: {
      shape: require('../../../assets/cafe/readers/arm-w-trousers.png'),
      shade: require('../../../assets/cafe/readers/arm-w-trousers-shade.png'),
    },
  },
};

export const ARMCREAM_MAN: Figure = {
  base: require('../../../assets/cafe/readers/armcream-m.png'),
  parts: {
    hair: {
      shape: require('../../../assets/cafe/readers/arm-m-hair.png'),
      shade: require('../../../assets/cafe/readers/arm-m-hair-shade.png'),
    },
    sweater: {
      shape: require('../../../assets/cafe/readers/arm-m-sweater.png'),
      shade: require('../../../assets/cafe/readers/arm-m-sweater-shade.png'),
    },
    trousers: {
      shape: require('../../../assets/cafe/readers/arm-m-trousers.png'),
      shade: require('../../../assets/cafe/readers/arm-m-trousers-shade.png'),
    },
  },
};

// Perched on a bar stool, the stool left out: they sit on the café's own.
export const STOOL_WOMAN: Figure = {
  base: require('../../../assets/cafe/readers/stool-w.png'),
  parts: {
    hair: {
      shape: require('../../../assets/cafe/readers/stool-w-hair.png'),
      shade: require('../../../assets/cafe/readers/stool-w-hair-shade.png'),
    },
    sweater: {
      shape: require('../../../assets/cafe/readers/stool-w-sweater.png'),
      shade: require('../../../assets/cafe/readers/stool-w-sweater-shade.png'),
    },
    trousers: {
      shape: require('../../../assets/cafe/readers/stool-w-trousers.png'),
      shade: require('../../../assets/cafe/readers/stool-w-trousers-shade.png'),
    },
  },
};

// Standing, facing us, for the avatar editor: with eyes and lips, which
// only show this big. The man has no lip colour: his are barely coloured.
export const STAND_WOMAN: Figure = {
  base: require('../../../assets/cafe/readers/stand-w.png'),
  parts: {
    hair: {
      shape: require('../../../assets/cafe/readers/stand-w-hair.png'),
      shade: require('../../../assets/cafe/readers/stand-w-hair-shade.png'),
    },
    sweater: {
      shape: require('../../../assets/cafe/readers/stand-w-sweater.png'),
      shade: require('../../../assets/cafe/readers/stand-w-sweater-shade.png'),
    },
    trousers: {
      shape: require('../../../assets/cafe/readers/stand-w-trousers.png'),
      shade: require('../../../assets/cafe/readers/stand-w-trousers-shade.png'),
    },
    eyes: {
      shape: require('../../../assets/cafe/readers/stand-w-eyes.png'),
      shade: require('../../../assets/cafe/readers/stand-w-eyes-shade.png'),
    },
    lips: {
      shape: require('../../../assets/cafe/readers/stand-w-lips.png'),
      shade: require('../../../assets/cafe/readers/stand-w-lips-shade.png'),
    },
  },
};

export const STAND_MAN: Figure = {
  base: require('../../../assets/cafe/readers/stand-m.png'),
  parts: {
    hair: {
      shape: require('../../../assets/cafe/readers/stand-m-hair.png'),
      shade: require('../../../assets/cafe/readers/stand-m-hair-shade.png'),
    },
    sweater: {
      shape: require('../../../assets/cafe/readers/stand-m-sweater.png'),
      shade: require('../../../assets/cafe/readers/stand-m-sweater-shade.png'),
    },
    trousers: {
      shape: require('../../../assets/cafe/readers/stand-m-trousers.png'),
      shade: require('../../../assets/cafe/readers/stand-m-trousers-shade.png'),
    },
    eyes: {
      shape: require('../../../assets/cafe/readers/stand-m-eyes.png'),
      shade: require('../../../assets/cafe/readers/stand-m-eyes-shade.png'),
    },
  },
};

// The standing pictures' sizes, for the editor to keep their shape.
export const STAND_SIZE = { woman: { width: 348, height: 884 }, man: { width: 315, height: 863 } };
