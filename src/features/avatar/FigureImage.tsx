import { Image } from 'expo-image';
import { type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';

import { type Avatar, inCafeLight } from './avatar';
import type { Figure, FigurePart } from './figures';

type FigureImageProps = {
  figure: Figure;
  avatar: Avatar;
  width: number;
  height: number;
  style?: StyleProp<ViewStyle>;
};

const ORDER: FigurePart[] = ['trousers', 'sweater', 'hair', 'eyes', 'lips'];

// A character in the reader's colours: the figure, then each part's shape
// tinted with its colour in the café's light, then the part's folds over it.
export function FigureImage({ figure, avatar, width, height, style }: FigureImageProps) {
  const size = { width, height };
  return (
    <View style={[size, style]} pointerEvents="none">
      <Image source={figure.base} contentFit="fill" style={styles.layer} />
      {ORDER.map((part) => {
        const layer = figure.parts[part];
        if (!layer) return null;
        return [
          <Image
            key={`${part}-shape`}
            source={layer.shape}
            contentFit="fill"
            tintColor={inCafeLight(avatar[part])}
            style={styles.layer}
          />,
          <Image key={`${part}-shade`} source={layer.shade} contentFit="fill" style={styles.layer} />,
        ];
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  layer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
});
