import React, { memo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import MaterialCommunityIcons from '@react-native-vector-icons/material-design-icons';
import { useMMKVString } from 'react-native-mmkv';

import { NovelInfo } from '@database/types';
import { useNavigation } from '@react-navigation/native';
import { useBoolean } from '@hooks';
import { ThemeColors } from '@theme/types';
import { getString } from '@i18n/translations';
import SetCategoryModal from '../SetCategoriesModal';
import { NovelScreenProps } from '@navigators/types';
import { useTrackedNovel, useTracker } from '@hooks/persisted';
import Animated, { ZoomIn, ZoomOut } from 'react-native-reanimated';
import { MaterialDesignIconName } from '@type/icon';
import { useNovelAction } from '@screens/novel/NovelContext';
import { useLibraryActions } from '@components/Context/LibraryContext';
import {
  daysUntilNextUpdate,
  toLocalDay,
} from '@services/updates/releaseSchedule';
import { setNovelFetchInterval } from '@services/updates/novelSchedule';
import { fandomSearchUrl, findFandomWiki } from '@services/fandom';
import { showToast } from '@utils/showToast';
import NextUpdateDialog from './NextUpdateDialog';
import FandomWikiDialog from './FandomWikiDialog';

const FANDOM_WIKI_PREFIX = 'FANDOM_WIKI';

const NButton = ({
  onPress,
  onLongPress,
  icon,
  label,
  color,
  theme,
}: {
  onPress: () => void;
  onLongPress?: () => void;
  icon: MaterialDesignIconName;
  label: string;
  color?: string;
  theme: ThemeColors;
}) => {
  return (
    <Animated.View
      entering={ZoomIn.duration(150)}
      exiting={ZoomOut.duration(150)}
      collapsable={false}
      style={styles.buttonContainer}
    >
      <Pressable
        android_ripple={{ color: theme.rippleColor }}
        onPress={onPress}
        onLongPress={onLongPress}
        style={styles.button}
      >
        <MaterialCommunityIcons
          name={icon}
          color={color ?? theme.outline}
          size={24}
        />
        <Text style={[styles.buttonLabel, { color: color ?? theme.outline }]}>
          {label}
        </Text>
      </Pressable>
    </Animated.View>
  );
};
const Button = memo(NButton);

interface NovelScreenButtonGroupProps {
  novel: NovelInfo | (Omit<NovelInfo, 'id'> & { id: 'NO_ID' });
  theme: ThemeColors;
  handleTrackerSheet: () => void;
  handleFollowNovel: () => void;
}

const NovelScreenButtonGroup: React.FC<NovelScreenButtonGroupProps> = ({
  novel,
  handleTrackerSheet,
  handleFollowNovel,
  theme,
}) => {
  const { inLibrary, isLocal } = novel;
  const { navigate } = useNavigation<NovelScreenProps['navigation']>();
  const { tracker } = useTracker();
  const { trackedNovel } = useTrackedNovel(novel.id);
  const setNovel = useNovelAction('setNovel');
  const { refetchLibrary } = useLibraryActions();

  const followButtonColor = inLibrary ? theme.primary : theme.outline;
  const trackerButtonColor = trackedNovel ? theme.primary : theme.outline;

  const handleOpenWebView = async () => {
    navigate('WebviewScreen', {
      name: novel.name,
      url: novel.path,
      pluginId: novel.pluginId,
      isNovel: true,
    });
  };
  const [fandomUrl, setFandomUrl] = useMMKVString(
    `${FANDOM_WIKI_PREFIX}_${novel.pluginId}_${novel.path}`,
  );
  const [searchingFandom, setSearchingFandom] = useState(false);
  const fandomDialog = useBoolean();

  const openFandomPage = (url: string) =>
    navigate('WebviewScreen', {
      name: novel.name,
      url,
      pluginId: '',
    });
  const handleOpenFandomWiki = async () => {
    if (fandomUrl) {
      openFandomPage(fandomUrl);
      return;
    }
    if (searchingFandom) return;
    setSearchingFandom(true);
    showToast(getString('novelScreen.fandom.searching'));
    const found = await findFandomWiki(novel.name);
    setSearchingFandom(false);
    if (found) {
      setFandomUrl(found);
      openFandomPage(found);
    } else {
      showToast(getString('novelScreen.fandom.notFound'));
      fandomDialog.setTrue();
    }
  };
  const handleSaveFandomUrl = (url: string | undefined) => {
    setFandomUrl(url);
    fandomDialog.setFalse();
  };
  const handleSearchFandom = () => {
    fandomDialog.setFalse();
    openFandomPage(fandomSearchUrl(novel.name));
  };

  const handleMigrateNovel = () =>
    novel.id !== 'NO_ID' &&
    navigate('MigrateNovel', {
      novel: novel,
    });
  const handleCategoriesUpdated = async () => {
    if (!novel.inLibrary && novel.id !== 'NO_ID') {
      setNovel({ ...novel, inLibrary: true });
    }
    await refetchLibrary();
  };

  const {
    value: setCategoryModalVisible,
    setTrue: showSetCategoryModal,
    setFalse: closeSetCategoryModal,
  } = useBoolean();
  const nextUpdateDialog = useBoolean();

  const showNextUpdate = inLibrary && !isLocal;
  const fetchInterval = novel.fetchInterval ?? 0;
  const daysUntilUpdate = showNextUpdate
    ? daysUntilNextUpdate(novel, toLocalDay(new Date()))
    : null;
  let nextUpdateLabel = getString('novelScreen.nextUpdate.notApplicable');
  if (daysUntilUpdate === 0) {
    nextUpdateLabel = getString('novelScreen.nextUpdate.soon');
  } else if (daysUntilUpdate !== null) {
    nextUpdateLabel = getString('time.days', { count: daysUntilUpdate });
  }
  const handleIntervalChange = async (days: number) => {
    if (novel.id === 'NO_ID') return;
    const schedule = await setNovelFetchInterval(novel.id, days);
    if (schedule) {
      setNovel({ ...novel, ...schedule });
    }
  };

  return (
    <>
      <View style={styles.buttonGroupContainer}>
        <Button
          theme={theme}
          onPress={handleFollowNovel}
          onLongPress={showSetCategoryModal}
          icon={inLibrary ? 'heart' : 'heart-outline'}
          label={getString(
            inLibrary ? 'novelScreen.inLibaray' : 'novelScreen.addToLibaray',
          )}
          color={followButtonColor}
        />
        {showNextUpdate ? (
          <Button
            theme={theme}
            onPress={nextUpdateDialog.setTrue}
            icon="timer-sand-empty"
            label={nextUpdateLabel}
            color={fetchInterval < 0 ? theme.primary : undefined}
          />
        ) : null}
        {tracker ? (
          <Button
            theme={theme}
            onPress={handleTrackerSheet}
            icon={trackedNovel ? 'check' : 'sync'}
            label={
              trackedNovel
                ? getString('novelScreen.tracked')
                : getString('novelScreen.tracking')
            }
            color={trackerButtonColor}
          />
        ) : null}
        {inLibrary && !isLocal ? (
          <Button
            theme={theme}
            onPress={handleMigrateNovel}
            icon="swap-vertical-variant"
            label={getString('novelScreen.migrate')}
          />
        ) : null}
        {!isLocal ? (
          <Button
            theme={theme}
            onPress={handleOpenWebView}
            icon="earth"
            label={'WebView'}
          />
        ) : null}
        <Button
          theme={theme}
          onPress={handleOpenFandomWiki}
          onLongPress={fandomDialog.setTrue}
          icon="book-open-page-variant-outline"
          label={getString('novelScreen.fandom.wiki')}
          color={fandomUrl ? theme.primary : undefined}
        />
      </View>
      {fandomDialog.value ? (
        <FandomWikiDialog
          fandomUrl={fandomUrl}
          onDismiss={fandomDialog.setFalse}
          onSave={handleSaveFandomUrl}
          onSearch={handleSearchFandom}
        />
      ) : null}
      {showNextUpdate && nextUpdateDialog.value ? (
        <NextUpdateDialog
          visible
          onDismiss={nextUpdateDialog.setFalse}
          daysUntilUpdate={daysUntilUpdate}
          fetchInterval={fetchInterval}
          onIntervalChange={handleIntervalChange}
        />
      ) : null}
      {novel.id !== 'NO_ID' && setCategoryModalVisible ? (
        <SetCategoryModal
          novelIds={[novel.id]}
          closeModal={closeSetCategoryModal}
          onSuccess={handleCategoriesUpdated}
          visible
        />
      ) : null}
    </>
  );
};

export default memo(NovelScreenButtonGroup);

const styles = StyleSheet.create({
  button: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
  },
  buttonContainer: {
    borderRadius: 50,
    flex: 1,
    marginHorizontal: 4,
    overflow: 'hidden',
  },
  buttonGroupContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginHorizontal: 16,
    paddingTop: 8,
  },
  buttonLabel: {
    fontSize: 12,
    marginTop: 4,
    textAlign: 'center',
  },
});
