import { useCallback, useMemo, useState } from 'react';
import { StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

const MAX_SCALE = 4;
const DOUBLE_TAP_SCALE = 2.5;

interface ZoomableImageProps {
  uri: string;
  /** Saved copy, shown while loading and when offline. */
  fallbackUri?: string;
  width: number;
  height: number;
  onZoomChange: (zoomed: boolean) => void;
  onTap: () => void;
}

const clamp = (value: number, size: number, scale: number) => {
  'worklet';
  const max = (size * (scale - 1)) / 2;
  return Math.min(Math.max(value, -max), max);
};

const ZoomableImage = ({
  uri,
  fallbackUri,
  width,
  height,
  onZoomChange,
  onTap,
}: ZoomableImageProps) => {
  const [zoomed, setZoomed] = useState(false);
  const [failed, setFailed] = useState(false);
  const scale = useSharedValue(1);
  const savedScale = useSharedValue(1);
  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);
  const savedX = useSharedValue(0);
  const savedY = useSharedValue(0);

  const setZoom = useCallback(
    (value: boolean) => {
      setZoomed(value);
      onZoomChange(value);
    },
    [onZoomChange],
  );

  const gesture = useMemo(() => {
    const zoomTo = (target: number) => {
      'worklet';
      const x = target > 1 ? clamp(translateX.get(), width, target) : 0;
      const y = target > 1 ? clamp(translateY.get(), height, target) : 0;
      scale.set(withTiming(target));
      translateX.set(withTiming(x));
      translateY.set(withTiming(y));
      savedScale.set(target);
      savedX.set(x);
      savedY.set(y);
      runOnJS(setZoom)(target > 1);
    };

    const pinch = Gesture.Pinch()
      .onUpdate(event => {
        scale.set(
          Math.min(Math.max(savedScale.get() * event.scale, 1), MAX_SCALE),
        );
      })
      .onEnd(() => zoomTo(scale.get()));

    const pan = Gesture.Pan()
      .enabled(zoomed)
      .averageTouches(true)
      .onUpdate(event => {
        translateX.set(
          clamp(savedX.get() + event.translationX, width, scale.get()),
        );
        translateY.set(
          clamp(savedY.get() + event.translationY, height, scale.get()),
        );
      })
      .onEnd(() => {
        savedX.set(translateX.get());
        savedY.set(translateY.get());
      });

    const doubleTap = Gesture.Tap()
      .numberOfTaps(2)
      .onEnd(() => zoomTo(scale.get() > 1 ? 1 : DOUBLE_TAP_SCALE));

    const singleTap = Gesture.Tap().onEnd(() => runOnJS(onTap)());

    return Gesture.Simultaneous(
      Gesture.Simultaneous(pinch, pan),
      Gesture.Exclusive(doubleTap, singleTap),
    );
  }, [
    height,
    onTap,
    savedScale,
    savedX,
    savedY,
    scale,
    setZoom,
    translateX,
    translateY,
    width,
    zoomed,
  ]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: translateX.get() },
      { translateY: translateY.get() },
      { scale: scale.get() },
    ],
  }));

  return (
    <GestureDetector gesture={gesture}>
      <Animated.View style={[{ width, height }, animatedStyle]}>
        <Image
          source={{ uri: failed && fallbackUri ? fallbackUri : uri }}
          placeholder={fallbackUri ? { uri: fallbackUri } : undefined}
          onError={() => setFailed(true)}
          style={styles.image}
          contentFit="contain"
          transition={150}
        />
      </Animated.View>
    </GestureDetector>
  );
};

export default ZoomableImage;

const styles = StyleSheet.create({
  image: {
    flex: 1,
  },
});
