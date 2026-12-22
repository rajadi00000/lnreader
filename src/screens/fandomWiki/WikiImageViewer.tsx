import { useCallback, useEffect, useRef, useState } from 'react';
import {
  FlatList,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Share,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Linking from 'expo-linking';

import { IconButtonV2 } from '@components';
import { useBackHandler } from '@hooks';
import { useTheme } from '@hooks/persisted';
import { getString } from '@i18n/translations';
import { FandomImage } from './fandomApi';
import { WikiImageViewerProps } from './types';
import ZoomableImage from './components/ZoomableImage';

const CHROME_COLOR = '#ffffff';

// Kept out of navigation params since saved copies embed whole images.
const imageSets = new Map<number, FandomImage[]>();
let nextImageSetId = 0;

export const registerWikiImages = (images: FandomImage[]) => {
  const id = nextImageSetId++;
  imageSets.set(id, images);
  return id;
};

const WikiImageViewer = ({ route, navigation }: WikiImageViewerProps) => {
  const { imageSetId, index: initialIndex } = route.params;
  const [images] = useState(() => imageSets.get(imageSetId) ?? []);
  const theme = useTheme();
  const { width, height } = useWindowDimensions();
  const { top, bottom } = useSafeAreaInsets();
  const [index, setIndex] = useState(initialIndex);
  const [zoomed, setZoomed] = useState(false);
  const [chromeVisible, setChromeVisible] = useState(true);
  const listRef = useRef<FlatList<FandomImage>>(null);

  const image = images[index];
  const toggleChrome = useCallback(() => setChromeVisible(v => !v), []);

  useEffect(() => () => void imageSets.delete(imageSetId), [imageSetId]);

  useEffect(() => {
    if (!images.length) {
      navigation.goBack();
    }
  }, [images.length, navigation]);

  // Paging offsets depend on the width, so stay on the same image after rotating.
  useEffect(() => {
    listRef.current?.scrollToOffset({ offset: index * width, animated: false });
  }, [index, width]);

  useBackHandler(
    useCallback(() => {
      navigation.goBack();
      return true;
    }, [navigation]),
  );

  const handleScrollEnd = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    setIndex(Math.round(event.nativeEvent.contentOffset.x / width));
  };

  if (!image) {
    return <View style={styles.container} />;
  }

  return (
    <View style={styles.container}>
      <FlatList<FandomImage>
        ref={listRef}
        data={images}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        scrollEnabled={!zoomed}
        initialScrollIndex={initialIndex}
        getItemLayout={(_, i) => ({
          length: width,
          offset: width * i,
          index: i,
        })}
        keyExtractor={item => item.url}
        onMomentumScrollEnd={handleScrollEnd}
        renderItem={({ item }) => (
          <ZoomableImage
            uri={item.url}
            fallbackUri={item.savedUrl}
            width={width}
            height={height}
            onZoomChange={setZoomed}
            onTap={toggleChrome}
          />
        )}
      />
      {chromeVisible ? (
        <>
          <View style={[styles.topBar, { paddingTop: top }]}>
            <IconButtonV2
              name="close"
              color={CHROME_COLOR}
              accessibilityLabel={getString('common.close')}
              onPress={navigation.goBack}
              theme={theme}
            />
            <Text style={styles.counter}>
              {images.length > 1 ? `${index + 1} / ${images.length}` : ''}
            </Text>
            <IconButtonV2
              name="share-variant"
              color={CHROME_COLOR}
              accessibilityLabel={getString('webview.share')}
              onPress={() => Share.share({ message: image.url })}
              theme={theme}
            />
            <IconButtonV2
              name="open-in-new"
              color={CHROME_COLOR}
              accessibilityLabel={getString('webview.openInBrowser')}
              onPress={() => Linking.openURL(image.url)}
              theme={theme}
            />
          </View>
          {image.caption ? (
            <View style={[styles.bottomBar, { paddingBottom: bottom + 12 }]}>
              <Text style={styles.caption}>{image.caption}</Text>
            </View>
          ) : null}
        </>
      ) : null}
    </View>
  );
};

export default WikiImageViewer;

const styles = StyleSheet.create({
  bottomBar: {
    backgroundColor: 'rgba(0,0,0,0.6)',
    bottom: 0,
    left: 0,
    paddingHorizontal: 16,
    paddingTop: 12,
    position: 'absolute',
    right: 0,
  },
  caption: {
    color: CHROME_COLOR,
    textAlign: 'center',
  },
  container: {
    backgroundColor: '#000000',
    flex: 1,
  },
  counter: {
    color: CHROME_COLOR,
    flex: 1,
    fontSize: 16,
    marginLeft: 8,
  },
  topBar: {
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.6)',
    flexDirection: 'row',
    left: 0,
    paddingHorizontal: 4,
    position: 'absolute',
    right: 0,
    top: 0,
  },
});
