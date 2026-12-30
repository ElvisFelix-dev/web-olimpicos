import { FadeInDown, FadeIn, ZoomIn } from 'react-native-reanimated';

export const screenEnter = FadeIn.duration(260);
export const cardEnter = FadeInDown.duration(380);
export const resultEnter = ZoomIn.springify().damping(13);
