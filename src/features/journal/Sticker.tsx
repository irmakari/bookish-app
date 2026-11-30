import { Text, View } from 'react-native';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';

import type { StickerKind } from '@/features/library/libraryStore';
import { fonts } from '@/theme';

export const stickerKinds: StickerKind[] = ['star', 'heart', 'cried', 'favourite', 'coffee', 'smile', 'tape', 'leaf'];

export const stickerLabel: Record<StickerKind, string> = {
  star: 'Yıldız',
  heart: 'Kalp',
  cried: 'Ağladım',
  coffee: 'Kahve lekesi',
  tape: 'Bant',
  favourite: 'Favori',
  smile: 'Gülümse',
  leaf: 'Yaprak',
};

// Small things to stick on a journal page, drawn on a 100×100 grid.
export function Sticker({ kind, size = 100 }: { kind: StickerKind; size?: number }) {
  if (kind === 'cried' || kind === 'favourite') {
    const cried = kind === 'cried';
    return (
      <View
        style={{
          width: size * 1.5,
          height: size * 0.62,
          borderRadius: size * 0.31,
          backgroundColor: cried ? '#A9D3E8' : '#F4B6C2',
          borderWidth: size * 0.04,
          borderColor: '#FFFFFF',
          alignItems: 'center',
          justifyContent: 'center',
          shadowColor: '#000000',
          shadowOpacity: 0.18,
          shadowRadius: 4,
          shadowOffset: { width: 0, height: 2 },
        }}
      >
        <Text style={{ fontFamily: fonts.handStrong, fontSize: size * 0.26, color: '#2A1F1A' }}>
          {cried ? 'burada ağladım' : 'en sevdiğim'}
        </Text>
      </View>
    );
  }

  return (
    <Svg width={size} height={kind === 'tape' ? size * 0.36 : size} viewBox={kind === 'tape' ? '0 0 100 36' : '0 0 100 100'}>
      {kind === 'star' ? (
        <G>
          <Path d="M50 6 L62 37 L95 38 L69 58 L78 91 L50 72 L22 91 L31 58 L5 38 L38 37 Z" fill="#FFFFFF" />
          <Path d="M50 14 L60 40 L87 41 L66 57 L73 84 L50 68 L27 84 L34 57 L13 41 L40 40 Z" fill="#F2C14E" />
        </G>
      ) : null}
      {kind === 'heart' ? (
        <G>
          <Path d="M50 92 C 15 66, 4 44, 14 25 C 24 8, 44 10, 50 26 C 56 10, 76 8, 86 25 C 96 44, 85 66, 50 92Z" fill="#FFFFFF" />
          <Path d="M50 84 C 20 62, 11 44, 19 29 C 27 15, 44 17, 50 32 C 56 17, 73 15, 81 29 C 89 44, 80 62, 50 84Z" fill="#D9534F" />
          <Ellipse cx={34} cy={32} rx={6} ry={4} fill="#FFFFFF" opacity={0.5} />
        </G>
      ) : null}
      {kind === 'coffee' ? (
        <G opacity={0.55}>
          <Circle cx={50} cy={50} r={40} fill="none" stroke="#8B5A2B" strokeWidth={7} />
          <Circle cx={50} cy={50} r={33} fill="#B07A45" opacity={0.25} />
          <Circle cx={86} cy={30} r={4} fill="#8B5A2B" />
          <Circle cx={20} cy={84} r={3} fill="#8B5A2B" />
        </G>
      ) : null}
      {kind === 'smile' ? (
        <G>
          <Circle cx={50} cy={50} r={44} fill="#FFFFFF" />
          <Circle cx={50} cy={50} r={38} fill="#F7D046" />
          <Circle cx={37} cy={42} r={5} fill="#3B2A20" />
          <Circle cx={63} cy={42} r={5} fill="#3B2A20" />
          <Path d="M32 58 Q 50 78 68 58" stroke="#3B2A20" strokeWidth={5} fill="none" strokeLinecap="round" />
        </G>
      ) : null}
      {kind === 'tape' ? (
        // Washi tape: a striped strip with torn ends.
        <G opacity={0.85}>
          <Path d="M2 4 L98 4 L95 10 L99 16 L95 22 L99 28 L96 32 L2 32 L5 26 L1 20 L5 14 L1 8 Z" fill="#F4B6C2" />
          {[10, 26, 42, 58, 74, 90].map((x) => (
            <Rect key={x} x={x} y={4} width={6} height={28} fill="#FFFFFF" opacity={0.55} />
          ))}
        </G>
      ) : null}
      {kind === 'leaf' ? (
        <G>
          <Path d="M20 85 C 15 45, 45 12, 88 12 C 88 55, 60 88, 20 85Z" fill="#FFFFFF" />
          <Path d="M26 78 C 24 46, 48 20, 80 19 C 79 52, 56 78, 26 78Z" fill="#6A9A5B" />
          <Path d="M28 76 L 74 26" stroke="#3E6239" strokeWidth={2.5} />
        </G>
      ) : null}
    </Svg>
  );
}
