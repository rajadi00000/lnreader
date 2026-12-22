import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { Share, StyleSheet, View } from 'react-native';
import { Appbar as PaperAppbar } from 'react-native-paper';
import WebView from 'react-native-webview';
import type { ShouldStartLoadRequest } from 'react-native-webview/lib/WebViewTypes';
import * as Linking from 'expo-linking';

import {
  Appbar,
  ErrorScreenV2,
  LoadingScreenV2,
  Menu,
  SafeAreaView,
} from '@components';
import { useBackHandler } from '@hooks';
import { useTheme } from '@hooks/persisted';
import { getString } from '@i18n/translations';
import { ThemeColors } from '@theme/types';
import { showToast } from '@utils/showToast';
import {
  FandomPage,
  findFandomImageIndex,
  isFandomImageUrl,
  parseFandomUrl,
} from './fandomApi';
import {
  loadFandomPage,
  removeSavedPage,
  savedPageKey,
  savePageOffline,
  useSavedPages,
} from './offlinePages';
import { FandomWikiScreenProps } from './types';
import { buildWikiHtml } from './wikiHtml';

type LoadResult = { page: FandomPage } | { error: unknown };

// Pages kept alive under the current one so going back keeps their scroll position.
const MAX_MOUNTED_PAGES = 5;

interface WikiPageViewProps {
  page: FandomPage;
  theme: ThemeColors;
  onRequest: (page: FandomPage, request: ShouldStartLoadRequest) => boolean;
}

const WikiPageView = memo(({ page, theme, onRequest }: WikiPageViewProps) => {
  // A new `source` reloads the page, which would lose the scroll position.
  const source = useMemo(
    () => ({ html: buildWikiHtml(page, theme), baseUrl: page.url }),
    [page, theme],
  );
  return (
    <WebView
      source={source}
      originWhitelist={['*']}
      javaScriptEnabled={false}
      setSupportMultipleWindows={false}
      onShouldStartLoadWithRequest={request => onRequest(page, request)}
      style={{ backgroundColor: theme.background }}
      containerStyle={styles.fill}
    />
  );
});

const FandomWikiScreen = ({ route, navigation }: FandomWikiScreenProps) => {
  const theme = useTheme();
  const [history, setHistory] = useState([route.params.url]);
  const [results, setResults] = useState<Record<string, LoadResult>>({});

  const currentUrl = history[history.length - 1];
  const result = results[currentUrl];
  const page = result && 'page' in result ? result.page : undefined;

  useEffect(() => {
    if (result) {
      return;
    }
    loadFandomPage(currentUrl).then(
      loaded =>
        setResults(prev => ({ ...prev, [currentUrl]: { page: loaded } })),
      error => setResults(prev => ({ ...prev, [currentUrl]: { error } })),
    );
  }, [currentUrl, result]);

  const retry = (url: string) => setResults(({ [url]: _, ...rest }) => rest);

  const goBack = useCallback(() => {
    if (history.length > 1) {
      setHistory(prev => prev.slice(0, -1));
    } else {
      navigation.goBack();
    }
  }, [history.length, navigation]);
  // Handlers of the screen underneath (e.g. the reader) would otherwise get the press.
  useBackHandler(
    useCallback(() => {
      if (!navigation.isFocused()) {
        return false;
      }
      goBack();
      return true;
    }, [goBack, navigation]),
  );

  const shownUrl = page?.url ?? currentUrl;

  const savedPages = useSavedPages();
  const pageKey = page ? savedPageKey(page.url) : undefined;
  const isSaved = !!pageKey && !!savedPages[pageKey];
  const [saving, setSaving] = useState(false);
  const [menuVisible, setMenuVisible] = useState(false);

  const toggleSaved = async () => {
    if (!page || !pageKey || saving) {
      return;
    }
    if (isSaved) {
      await removeSavedPage(pageKey);
      showToast(getString('novelScreen.fandom.savedRemoved'));
      return;
    }
    setSaving(true);
    showToast(getString('novelScreen.fandom.saving'));
    try {
      await savePageOffline(page);
      showToast(getString('novelScreen.fandom.saved'));
    } catch {
      showToast(getString('novelScreen.fandom.saveFailed'));
    } finally {
      setSaving(false);
    }
  };

  const runMenuAction = (action: () => void) => {
    setMenuVisible(false);
    action();
  };

  const handleRequest = useCallback(
    (from: FandomPage, { url }: ShouldStartLoadRequest) => {
      if (url === from.url || /^(about|data):/.test(url)) {
        return true;
      }
      const imageIndex = findFandomImageIndex(from.images, url);
      if (imageIndex >= 0) {
        navigation.navigate('WikiImageViewer', {
          images: from.images,
          index: imageIndex,
        });
        return false;
      }
      if (isFandomImageUrl(url)) {
        navigation.navigate('WikiImageViewer', {
          images: [{ url }],
          index: 0,
        });
        return false;
      }
      const target = parseFandomUrl(url);
      if (target) {
        const current = parseFandomUrl(from.url);
        const samePage =
          target.wikiUrl === current?.wikiUrl && target.title === current.title;
        if (samePage && url.includes('#')) {
          return true;
        }
        if (!samePage) {
          setHistory(prev => [...prev, url]);
        }
        return false;
      }
      if (/^https?:\/\//i.test(url)) {
        Linking.openURL(url);
      }
      return false;
    },
    [navigation],
  );

  const renderContent = (url: string) => {
    const entry = results[url];
    if (!entry) {
      return <LoadingScreenV2 theme={theme} />;
    }
    if ('error' in entry) {
      return (
        <ErrorScreenV2
          error={entry.error}
          actions={[
            {
              iconName: 'refresh',
              title: getString('common.retry'),
              onPress: () => retry(url),
            },
            {
              iconName: 'earth',
              title: getString('webview.openInBrowser'),
              onPress: () => Linking.openURL(url),
            },
          ]}
        />
      );
    }
    return (
      <WikiPageView page={entry.page} theme={theme} onRequest={handleRequest} />
    );
  };

  const firstMounted = Math.max(0, history.length - MAX_MOUNTED_PAGES);

  return (
    <SafeAreaView excludeTop>
      <Appbar
        title={page?.title ?? route.params.title ?? ''}
        handleGoBack={goBack}
        theme={theme}
        mode="small"
      >
        <PaperAppbar.Action
          icon={
            saving
              ? 'progress-download'
              : isSaved
                ? 'download-circle'
                : 'download-circle-outline'
          }
          iconColor={isSaved ? theme.primary : theme.onSurface}
          accessibilityLabel={getString(
            isSaved
              ? 'novelScreen.fandom.removeSaved'
              : 'novelScreen.fandom.savePage',
          )}
          disabled={!pageKey}
          onPress={toggleSaved}
        />
        <Menu
          visible={menuVisible}
          onDismiss={() => setMenuVisible(false)}
          anchor={
            <PaperAppbar.Action
              icon="dots-vertical"
              iconColor={theme.onSurface}
              accessibilityLabel={getString('common.moreOptions')}
              onPress={() => setMenuVisible(true)}
            />
          }
        >
          <Menu.Item
            title={getString('novelScreen.fandom.savedPages')}
            onPress={() =>
              runMenuAction(() => navigation.navigate('FandomSavedPages'))
            }
          />
          <Menu.Item
            title={getString('webview.share')}
            onPress={() =>
              runMenuAction(() => Share.share({ message: shownUrl }))
            }
          />
          <Menu.Item
            title={getString('webview.openInBrowser')}
            onPress={() => runMenuAction(() => Linking.openURL(shownUrl))}
          />
        </Menu>
      </Appbar>
      <View style={styles.fill}>
        {history.slice(firstMounted).map((url, offset) => {
          const index = firstMounted + offset;
          const isTop = index === history.length - 1;
          return (
            <View
              key={index}
              style={[
                StyleSheet.absoluteFill,
                { backgroundColor: theme.background },
                !isTop && styles.hidden,
              ]}
              pointerEvents={isTop ? 'auto' : 'none'}
              importantForAccessibility={isTop ? 'auto' : 'no-hide-descendants'}
            >
              {renderContent(url)}
            </View>
          );
        })}
      </View>
    </SafeAreaView>
  );
};

export default FandomWikiScreen;

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  hidden: {
    opacity: 0,
  },
});
