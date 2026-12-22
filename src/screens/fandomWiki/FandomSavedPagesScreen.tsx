import { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { Appbar as PaperAppbar } from 'react-native-paper';

import {
  Appbar,
  ConfirmationDialog,
  EmptyView,
  IconButtonV2,
  SafeAreaView,
} from '@components';
import { useTheme } from '@hooks/persisted';
import { getString } from '@i18n/translations';
import { formatBackupSize } from '@screens/settings/SettingsBackupScreen/Components/RemoteBackupSteps';
import {
  removeAllSavedPages,
  removeSavedPage,
  SavedPageInfo,
  useSavedPages,
} from './offlinePages';
import { FandomSavedPagesProps } from './types';

const wikiHost = (url: string) => url.replace(/^https:\/\//, '').split('/')[0];

const FandomSavedPagesScreen = ({ navigation }: FandomSavedPagesProps) => {
  const theme = useTheme();
  const savedPages = useSavedPages();
  const [confirmVisible, setConfirmVisible] = useState(false);

  const pages = useMemo(
    () => Object.values(savedPages).sort((a, b) => b.savedAt - a.savedAt),
    [savedPages],
  );
  const totalSize = formatBackupSize(
    pages.reduce((total, page) => total + page.size, 0),
  );

  const renderItem = ({ item }: { item: SavedPageInfo }) => (
    <Pressable
      android_ripple={{ color: theme.rippleColor }}
      style={styles.row}
      onPress={() =>
        navigation.navigate('FandomWikiScreen', {
          url: item.url,
          title: item.title,
        })
      }
    >
      <View style={styles.rowText}>
        <Text
          numberOfLines={1}
          style={[styles.title, { color: theme.onSurface }]}
        >
          {item.title}
        </Text>
        <Text
          numberOfLines={1}
          style={[styles.subtitle, { color: theme.onSurfaceVariant }]}
        >
          {`${wikiHost(item.url)} · ${formatBackupSize(item.size)}`}
        </Text>
      </View>
      <IconButtonV2
        name="delete-outline"
        accessibilityLabel={getString('common.delete')}
        onPress={() => removeSavedPage(item.key)}
        theme={theme}
      />
    </Pressable>
  );

  return (
    <SafeAreaView excludeTop>
      <Appbar
        title={getString('novelScreen.fandom.savedPages')}
        handleGoBack={navigation.goBack}
        theme={theme}
        mode="small"
      >
        {pages.length ? (
          <PaperAppbar.Action
            icon="delete-sweep-outline"
            iconColor={theme.onSurface}
            accessibilityLabel={getString('novelScreen.fandom.deleteAll')}
            onPress={() => setConfirmVisible(true)}
          />
        ) : null}
      </Appbar>
      {pages.length ? (
        <FlatList
          data={pages}
          keyExtractor={item => item.key}
          renderItem={renderItem}
          ListHeaderComponent={
            <Text style={[styles.summary, { color: theme.onSurfaceVariant }]}>
              {getString('novelScreen.fandom.savedSummary', {
                pages: pages.length,
                size: totalSize,
              })}
            </Text>
          }
        />
      ) : (
        <EmptyView
          icon="(・・)"
          description={getString('novelScreen.fandom.noSavedPages')}
          theme={theme}
        />
      )}
      <ConfirmationDialog
        visible={confirmVisible}
        title={getString('novelScreen.fandom.deleteAll')}
        message={getString('novelScreen.fandom.deleteAllConfirm', {
          size: totalSize,
        })}
        confirmLabel={getString('common.delete')}
        onConfirm={removeAllSavedPages}
        onDismiss={() => setConfirmVisible(false)}
      />
    </SafeAreaView>
  );
};

export default FandomSavedPagesScreen;

const styles = StyleSheet.create({
  row: {
    alignItems: 'center',
    flexDirection: 'row',
    paddingLeft: 16,
    paddingRight: 4,
    paddingVertical: 8,
  },
  rowText: {
    flex: 1,
  },
  subtitle: {
    fontSize: 13,
    marginTop: 2,
  },
  summary: {
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  title: {
    fontSize: 16,
  },
});
