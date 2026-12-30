import { Pressable, StyleSheet, ViewStyle } from 'react-native';
import Animated, { FadeIn, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { AppText } from './AppText';
import { colors } from '@/theme/colors';
import { radius, spacing } from '@/theme/spacing';

type Props = { label: string; icon: keyof typeof Ionicons.glyphMap; onPress?: () => void; secondary?: boolean; disabled?: boolean; style?: ViewStyle };
export function ActionButton({ label, icon, onPress, secondary = false, disabled = false, style }: Props) {
  const scale = useSharedValue(1);
  const animatedStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <Animated.View entering={FadeIn.duration(280)} style={[animatedStyle, style]}>
      <Pressable disabled={disabled} onPress={onPress} onPressIn={() => { if (!disabled) scale.value = withSpring(0.97); }} onPressOut={() => { scale.value = withSpring(1); }} style={[styles.button, secondary ? styles.secondary : styles.primary, disabled && { opacity: 0.55 }]}>
        <Ionicons name={icon} size={18} color={secondary ? colors.text : colors.white} />
        <AppText weight="bold" style={styles.label}>{label}</AppText>
      </Pressable>
    </Animated.View>
  );
}
const styles = StyleSheet.create({ button: { minHeight: 48, borderRadius: radius.md, paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9 }, primary: { backgroundColor: colors.primary }, secondary: { backgroundColor: colors.surfaceElevated, borderWidth: 1, borderColor: colors.border }, label: { fontSize: 13 } });
