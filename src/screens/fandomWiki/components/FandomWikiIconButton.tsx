import { StyleSheet, View } from 'react-native';
import { Pressable } from 'react-native-gesture-handler';
import MaterialCommunityIcons from '@react-native-vector-icons/material-design-icons';
import Color from 'color';

import FandomWikiButton, {
  FandomWikiButtonProps,
  WikiButtonProps,
} from './FandomWikiButton';

// Same look as IconButtonV2, which has no long press for editing the link.
const WikiIconButton = ({
  onPress,
  onLongPress,
  icon,
  label,
  color,
  theme,
}: WikiButtonProps) => (
  <View style={styles.container}>
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      style={styles.pressable}
      onPress={onPress}
      onLongPress={onLongPress}
      android_ripple={{ color: Color(theme.primary).alpha(0.12).string() }}
    >
      <MaterialCommunityIcons
        name={icon}
        size={24}
        color={color ?? theme.onSurface}
      />
    </Pressable>
  </View>
);

const FandomWikiIconButton = (props: Omit<FandomWikiButtonProps, 'Button'>) => (
  <FandomWikiButton {...props} Button={WikiIconButton} />
);

export default FandomWikiIconButton;

const styles = StyleSheet.create({
  container: {
    borderRadius: 50,
    overflow: 'hidden',
  },
  pressable: {
    padding: 12,
  },
});
