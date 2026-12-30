import { StyleSheet, View } from 'react-native';
import { AppText } from './AppText';
import { colors } from '@/theme/colors';

type Props = { title: string; action?: string; onAction?: () => void };
export function SectionHeader({ title, action, onAction }: Props) {
  return <View style={styles.row}><AppText weight="bold" style={styles.title}>{title}</AppText>{action ? <AppText weight="medium" color={colors.primary} onPress={onAction}>{action}</AppText> : null}</View>;
}
const styles = StyleSheet.create({ row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }, title: { fontSize: 17 } });
