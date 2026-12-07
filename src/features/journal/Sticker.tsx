import { Text, View } from 'react-native';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';

import type { StickerKind } from '@/features/library/libraryStore';
import { localized, t } from '@/i18n';
import { fonts } from '@/theme';

export const stickerKinds: StickerKind[] = [
  'star',
  'heart',
  'cried',
  'favourite',
  'spoiler',
  'reread',
  'bookmark',
  'moon',
  'candle',
  'glasses',
  'flower',
  'cat',
  'coffee',
  'smile',
  'tape',
  'leaf',
];

// Stickers that are words on a pill, and the pill's colour.
type LabelKind = 'cried' | 'favourite' | 'spoiler' | 'reread';
const labels: Partial<Record<StickerKind, string>> = {
  cried: '#A9D3E8',
  favourite: '#F4B6C2',
  spoiler: '#F7C873',
  reread: '#BFE0C2',
};

export function isLabelSticker(kind: StickerKind): boolean {
  return kind in labels;
}

export const stickerLabel: Record<StickerKind, string> = localized((strings) => strings.journal.stickers);

// Small things to stick on a journal page, drawn on a 100×100 grid.
export function Sticker({ kind, size = 100 }: { kind: StickerKind; size?: number }) {
  const pill = labels[kind];
  if (pill) {
    return (
      <View
        style={{
          width: size * 1.5,
          height: size * 0.62,
          borderRadius: size * 0.31,
          backgroundColor: pill,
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
          {t().journal.stickerWords[kind as LabelKind]}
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
      {kind === 'bookmark' ? (
        // A ribbon bookmark with a notched end.
        <G>
          <Path d="M28 4 H72 V96 L50 78 L28 96 Z" fill="#FFFFFF" />
          <Path d="M34 10 H66 V84 L50 71 L34 84 Z" fill="#B5485D" />
          <Path d="M40 18 H60" stroke="#F4D7DD" strokeWidth={3} strokeLinecap="round" />
        </G>
      ) : null}
      {kind === 'moon' ? (
        // A crescent moon, for reading late.
        <G>
          <Path d="M60 10 A42 42 0 1 0 60 90 A44 44 0 0 1 60 10 Z" fill="#F2D27A" stroke="#FFFFFF" strokeWidth={7} strokeLinejoin="round" />
          <Circle cx={80} cy={26} r={4} fill="#F2D27A" stroke="#FFFFFF" strokeWidth={2} />
          <Circle cx={88} cy={52} r={3} fill="#F2D27A" stroke="#FFFFFF" strokeWidth={2} />
        </G>
      ) : null}
      {kind === 'candle' ? (
        <G>
          <Path d="M50 6 C 62 20, 64 32, 50 40 C 36 32, 38 20, 50 6Z" fill="#FFFFFF" />
          <Path d="M50 12 C 58 22, 59 30, 50 36 C 41 30, 42 22, 50 12Z" fill="#F29A38" />
          <Path d="M50 22 C 54 27, 54 31, 50 34 C 46 31, 46 27, 50 22Z" fill="#FFE29A" />
          <Rect x={33} y={40} width={34} height={56} rx={5} fill="#FFFFFF" />
          <Rect x={38} y={44} width={24} height={48} rx={3} fill="#F3E3C3" />
          <Path d="M50 36 V44" stroke="#3B2A20" strokeWidth={2.5} />
          <Path d="M42 52 C 42 58, 46 58, 46 64" stroke="#E6D0A6" strokeWidth={3} fill="none" strokeLinecap="round" />
        </G>
      ) : null}
      {kind === 'glasses' ? (
        // Reading glasses: a white edge first, then the frames.
        <G>
          <Circle cx={29} cy={56} r={19} fill="#FFFFFF" />
          <Circle cx={71} cy={56} r={19} fill="#FFFFFF" />
          <Path d="M44 50 Q 50 44 56 50" stroke="#FFFFFF" strokeWidth={11} fill="none" strokeLinecap="round" />
          <Circle cx={29} cy={56} r={14} fill="#CFE6F2" opacity={0.7} stroke="#2B2B2B" strokeWidth={5} />
          <Circle cx={71} cy={56} r={14} fill="#CFE6F2" opacity={0.7} stroke="#2B2B2B" strokeWidth={5} />
          <Path d="M43 51 Q 50 45 57 51" stroke="#2B2B2B" strokeWidth={5} fill="none" strokeLinecap="round" />
          <Path d="M15 50 L5 38 M85 50 L95 38" stroke="#2B2B2B" strokeWidth={5} strokeLinecap="round" />
          <Path d="M22 50 Q 26 46 30 48" stroke="#FFFFFF" strokeWidth={3} fill="none" strokeLinecap="round" />
        </G>
      ) : null}
      {kind === 'flower' ? (
        // A flower pressed between pages.
        <G>
          <Path d="M50 52 Q 46 74 54 96" stroke="#FFFFFF" strokeWidth={9} fill="none" strokeLinecap="round" />
          <Path d="M50 52 Q 46 74 54 96" stroke="#6A9A5B" strokeWidth={4} fill="none" strokeLinecap="round" />
          <Path d="M50 78 Q 64 70 70 76 Q 62 84 50 78Z" fill="#6A9A5B" stroke="#FFFFFF" strokeWidth={3} />
          {[0, 72, 144, 216, 288].map((angle) => (
            <Ellipse
              key={angle}
              cx={50}
              cy={22}
              rx={11}
              ry={17}
              fill="#E99BB0"
              stroke="#FFFFFF"
              strokeWidth={4}
              transform={`rotate(${angle} 50 38)`}
            />
          ))}
          <Circle cx={50} cy={38} r={8} fill="#F2C14E" stroke="#FFFFFF" strokeWidth={3} />
        </G>
      ) : null}
      {kind === 'cat' ? (
        // A cat's face, the reading companion.
        <G>
          <Path d="M14 30 L22 6 L40 24 Q 50 21 60 24 L78 6 L86 30 Q 94 46 90 62 Q 84 92 50 92 Q 16 92 10 62 Q 6 46 14 30Z" fill="#E6A15A" stroke="#FFFFFF" strokeWidth={7} strokeLinejoin="round" />
          <Path d="M24 14 L28 28 L36 24Z M76 14 L72 28 L64 24Z" fill="#F4C9A3" />
          <Ellipse cx={36} cy={54} rx={5} ry={7} fill="#2B2B2B" />
          <Ellipse cx={64} cy={54} rx={5} ry={7} fill="#2B2B2B" />
          <Path d="M46 66 H54 L50 71Z" fill="#B5485D" />
          <Path d="M50 71 Q 46 77 41 75 M50 71 Q 54 77 59 75" stroke="#3B2A20" strokeWidth={2.5} fill="none" strokeLinecap="round" />
          <Path d="M30 68 L12 66 M30 73 L14 77 M70 68 L88 66 M70 73 L86 77" stroke="#FFFFFF" strokeWidth={2} strokeLinecap="round" />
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
