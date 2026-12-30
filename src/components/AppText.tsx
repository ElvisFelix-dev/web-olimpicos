import { Text, type TextProps, StyleSheet } from 'react-native';
import { colors } from '@/theme/colors';

type Weight = 'regular' | 'medium' | 'bold' | 'black';
type Props = TextProps & { weight?: Weight; muted?: boolean; color?: string };

const fontByWeight: Record<Weight, string> = {
  regular: 'Roboto_400Regular',
  medium: 'Roboto_500Medium',
  bold: 'Roboto_700Bold',
  black: 'Roboto_900Black',
};

export function AppText({ weight = 'regular', muted = false, color, style, ...props }: Props) {
  return (
    <Text
      {...props}
      style={[styles.text, { fontFamily: fontByWeight[weight], color: color ?? (muted ? colors.textSecondary : colors.text) }, style]}
    />
  );
}

const styles = StyleSheet.create({ text: { fontSize: 14, includeFontPadding: false } });
