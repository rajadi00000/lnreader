import { useCallback, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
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
  const focalStartX = useSharedValue(0);
  const focalStartY = useSharedValue(0);

  const setZoom = useCallback(
    (value: boolean) => {
      setZoomed(value);
      onZoomChange(value);
    },
    [onZoomChange],
  );

  const gesture = useMemo(() => {
    // Focal points are relative to the image centre, the transform origin.
    const zoomTo = (target: number, focalX = 0, focalY = 0) => {
      'worklet';
      const ratio = target / scale.get();
      const x =
        target > 1
          ? clamp(focalX - (focalX - translateX.get()) * ratio, width, target)
          : 0;
      const y =
        target > 1
          ? clamp(focalY - (focalY - translateY.get()) * ratio, height, target)
          : 0;
      scale.set(withTiming(target));
      translateX.set(withTiming(x));
      translateY.set(withTiming(y));
      savedScale.set(target);
      savedX.set(x);
      savedY.set(y);
      runOnJS(setZoom)(target > 1);
    };

    const pinch = Gesture.Pinch()
      .onStart(event => {
        savedScale.set(scale.get());
        savedX.set(translateX.get());
        savedY.set(translateY.get());
        focalStartX.set(event.focalX - width / 2);
        focalStartY.set(event.focalY - height / 2);
      })
      .onUpdate(event => {
        const next = Math.min(
          Math.max(savedScale.get() * event.scale, 1),
          MAX_SCALE,
        );
        const ratio = next / savedScale.get();
        // Keeps the content under the fingers there, following them as they move.
        scale.set(next);
        translateX.set(
          clamp(
            event.focalX -
              width / 2 -
              (focalStartX.get() - savedX.get()) * ratio,
            width,
            next,
          ),
        );
        translateY.set(
          clamp(
            event.focalY -
              height / 2 -
              (focalStartY.get() - savedY.get()) * ratio,
            height,
            next,
          ),
        );
      })
      .onEnd(() => zoomTo(scale.get()));

    const pan = Gesture.Pan()
      .enabled(zoomed)
      .maxPointers(1)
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
      .onEnd(event =>
        scale.get() > 1
          ? zoomTo(1)
          : zoomTo(DOUBLE_TAP_SCALE, event.x - width / 2, event.y - height / 2),
      );

    const singleTap = Gesture.Tap().onEnd(() => runOnJS(onTap)());

    return Gesture.Simultaneous(
      Gesture.Simultaneous(pinch, pan),
      Gesture.Exclusive(doubleTap, singleTap),
    );
  }, [
    focalStartX,
    focalStartY,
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

  // Gestures sit on an untransformed view so their coordinates ignore the zoom.
  return (
    <GestureDetector gesture={gesture}>
      <View style={{ width, height }}>
        <Animated.View style={[styles.image, animatedStyle]}>
          <Image
            source={{ uri: failed && fallbackUri ? fallbackUri : uri }}
            placeholder={fallbackUri ? { uri: fallbackUri } : undefined}
            onError={() => setFailed(true)}
            style={styles.image}
            contentFit="contain"
            transition={150}
          />
        </Animated.View>
      </View>
    </GestureDetector>
  );
};

export default ZoomableImage;

const styles = StyleSheet.create({
  image: {
    flex: 1,
  },
});
