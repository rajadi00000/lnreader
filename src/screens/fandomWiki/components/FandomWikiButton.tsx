import { ComponentType, useState } from 'react';
import { useMMKVString } from 'react-native-mmkv';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { NovelInfo } from '@database/types';
import { useBoolean } from '@hooks';
import { getString } from '@i18n/translations';
import type { RootStackParamList } from '@navigators/types';
import { ThemeColors } from '@theme/types';
import { MaterialDesignIconName } from '@type/icon';
import { showToast } from '@utils/showToast';
import { fandomNovelKey, fandomSearchUrl, findFandomWiki } from '../fandomApi';
import FandomWikiDialog from './FandomWikiDialog';

const FANDOM_WIKI_PREFIX = 'FANDOM_WIKI';

export interface WikiButtonProps {
  onPress: () => void;
  onLongPress?: () => void;
  icon: MaterialDesignIconName;
  label: string;
  color?: string;
  theme: ThemeColors;
}

export interface FandomWikiButtonProps {
  novel: Pick<NovelInfo, 'name'>;
  theme: ThemeColors;
  /** The host screen's button, so this one matches its siblings. */
  Button: ComponentType<WikiButtonProps>;
}

const FandomWikiButton = ({ novel, theme, Button }: FandomWikiButtonProps) => {
  const { navigate } =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  // Keyed by title, not source, so the link survives migrating the novel.
  const [fandomUrl, setFandomUrl] = useMMKVString(
    `${FANDOM_WIKI_PREFIX}_${fandomNovelKey(novel.name)}`,
  );
  const [searching, setSearching] = useState(false);
  const dialog = useBoolean();

  const openWiki = (url: string) =>
    navigate('FandomWikiScreen', { url, title: novel.name });

  const handlePress = async () => {
    if (fandomUrl) {
      openWiki(fandomUrl);
      return;
    }
    if (searching) return;
    setSearching(true);
    showToast(getString('novelScreen.fandom.searching'));
    const found = await findFandomWiki(novel.name);
    setSearching(false);
    if (found) {
      setFandomUrl(found);
      openWiki(found);
    } else {
      showToast(getString('novelScreen.fandom.notFound'));
      dialog.setTrue();
    }
  };

  const handleSave = (url: string | undefined) => {
    setFandomUrl(url);
    dialog.setFalse();
  };

  const handleSearch = () => {
    dialog.setFalse();
    navigate('WebviewScreen', {
      name: novel.name,
      url: fandomSearchUrl(novel.name),
      pluginId: '',
    });
  };

  return (
    <>
      <Button
        theme={theme}
        onPress={handlePress}
        onLongPress={dialog.setTrue}
        icon={searching ? 'timer-sand' : 'book-open-page-variant-outline'}
        label={getString('novelScreen.fandom.wiki')}
        color={fandomUrl ? theme.primary : undefined}
      />
      {dialog.value ? (
        <FandomWikiDialog
          fandomUrl={fandomUrl}
          onDismiss={dialog.setFalse}
          onSave={handleSave}
          onSearch={handleSearch}
        />
      ) : null}
    </>
  );
};

export default FandomWikiButton;
