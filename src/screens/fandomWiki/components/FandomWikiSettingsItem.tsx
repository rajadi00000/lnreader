import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { List } from '@components';
import { useTheme } from '@hooks/persisted';
import { getString } from '@i18n/translations';
import type { RootStackParamList } from '@navigators/types';
import { formatBackupSize } from '@screens/settings/SettingsBackupScreen/Components/RemoteBackupSteps';
import { useSavedPages } from '../offlinePages';

/** Settings entry for the space taken by wiki pages saved for offline reading. */
const FandomWikiSettingsItem = () => {
  const theme = useTheme();
  const { navigate } =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const pages = Object.values(useSavedPages());
  const size = pages.reduce((total, page) => total + page.size, 0);

  return (
    <List.Item
      title={getString('novelScreen.fandom.savedPages')}
      description={
        pages.length
          ? getString('novelScreen.fandom.savedSummary', {
              pages: pages.length,
              size: formatBackupSize(size),
            })
          : getString('novelScreen.fandom.noSavedPages')
      }
      onPress={() => navigate('FandomSavedPages')}
      theme={theme}
    />
  );
};

export default FandomWikiSettingsItem;
