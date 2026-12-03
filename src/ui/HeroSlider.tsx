import { ArrowRight } from "lucide-react-native";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type ImageSourcePropType,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { caps } from "../lib/text";
import { color, font } from "../theme";
import { tap } from "./kit";

export type Slide = {
  key: string;
  badge: string;
  title: string;
  text: string;
  cta: string;
  image: ImageSourcePropType;
  onPress: () => void;
};

/** How long one slide stays before the next one comes in. */
const INTERVAL = 5500;
/** The picture is wider than the screen so it can drift behind the text while swiping. */
const PARALLAX = 0.15;

/**
 * Full-width slider at the top of the home screen.
 * Moves on by itself; each slide's picture slowly zooms in, the text slides up when it comes
 * in, and the active dot fills like a timer. Swiping pauses autoplay until the swipe ends.
 * With "Reduce motion" on, there is no zoom, no text motion and no autoplay.
 */
export function HeroSlider({ slides, height, overlay }: { slides: Slide[]; height: number; overlay?: ReactNode }) {
  const { width } = useWindowDimensions();
  const scrollRef = useRef<ScrollView>(null);
  const scrollX = useRef(new Animated.Value(0)).current;
  const timer = useRef(new Animated.Value(0)).current;
  const zoom = useRef(new Animated.Value(0)).current;
  const enter = useRef(new Animated.Value(1)).current;
  const [index, setIndex] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion).catch(() => {});
    const sub = AccessibilityInfo.addEventListener("reduceMotionChanged", setReduceMotion);
    return () => sub.remove();
  }, []);

  const goTo = useCallback(
    (next: number) => {
      scrollRef.current?.scrollTo({ x: next * width, animated: !reduceMotion });
      setIndex(next);
    },
    [width, reduceMotion],
  );

  // Text of the new slide rises in.
  useEffect(() => {
    if (reduceMotion) {
      enter.setValue(1);
      return;
    }
    enter.setValue(0);
    const anim = Animated.timing(enter, {
      toValue: 1,
      duration: 560,
      delay: 140,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    anim.start();
    return () => anim.stop();
  }, [index, reduceMotion, enter]);

  // Autoplay: the dot fills, the picture zooms, then the next slide.
  useEffect(() => {
    timer.setValue(0);
    zoom.setValue(0);
    if (dragging || reduceMotion || slides.length < 2) return;
    const anim = Animated.parallel([
      Animated.timing(timer, { toValue: 1, duration: INTERVAL, easing: Easing.linear, useNativeDriver: true }),
      Animated.timing(zoom, { toValue: 1, duration: INTERVAL + 900, easing: Easing.out(Easing.quad), useNativeDriver: true }),
    ]);
    anim.start(({ finished }) => {
      if (finished) goTo((index + 1) % slides.length);
    });
    return () => anim.stop();
  }, [index, dragging, reduceMotion, slides.length, goTo, timer, zoom]);

  const settleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (settleTimer.current) clearTimeout(settleTimer.current);
  }, []);

  const settleAt = (x: number) => {
    if (settleTimer.current) clearTimeout(settleTimer.current);
    setDragging(false);
    const next = Math.round(x / width);
    if (next !== index && next >= 0 && next < slides.length) setIndex(next);
  };
  const onSettle = (e: NativeSyntheticEvent<NativeScrollEvent>) => settleAt(e.nativeEvent.contentOffset.x);
  // Some platforms (web, a slow drag) end without momentum; don't leave autoplay paused.
  const onDragEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const x = e.nativeEvent.contentOffset.x;
    if (settleTimer.current) clearTimeout(settleTimer.current);
    settleTimer.current = setTimeout(() => settleAt(x), 700);
  };

  return (
    <View style={{ height, width }}>
      <Animated.ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        bounces={false}
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { x: scrollX } } }], { useNativeDriver: true })}
        onScrollBeginDrag={() => {
          if (settleTimer.current) clearTimeout(settleTimer.current);
          setDragging(true);
        }}
        onScrollEndDrag={onDragEnd}
        onMomentumScrollEnd={onSettle}
      >
        {slides.map((slide, i) => {
          const input = [(i - 1) * width, i * width, (i + 1) * width];
          const drift = scrollX.interpolate({
            inputRange: input,
            outputRange: [-width * PARALLAX * 2, 0, width * PARALLAX * 2],
            extrapolate: "clamp",
          });
          const scale = i === index ? zoom.interpolate({ inputRange: [0, 1], outputRange: [1.02, 1.12] }) : 1.02;
          const active = i === index;
          return (
            <View key={slide.key} style={{ width, height, overflow: "hidden", backgroundColor: color.navy }}>
              <Animated.Image
                source={slide.image}
                resizeMode="cover"
                accessibilityIgnoresInvertColors
                style={{
                  position: "absolute",
                  top: 0,
                  bottom: 0,
                  left: -width * PARALLAX,
                  width: width * (1 + PARALLAX * 2),
                  transform: [{ translateX: drift }, { scale }],
                }}
              />
              <Shade id={slide.key} />
              <Animated.View
                style={[
                  styles.copy,
                  {
                    opacity: active ? enter : 1,
                    transform: [{ translateY: active ? enter.interpolate({ inputRange: [0, 1], outputRange: [18, 0] }) : 0 }],
                  },
                ]}
              >
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{caps(slide.badge)}</Text>
                </View>
                <Text style={styles.title} accessibilityRole="header">
                  {caps(slide.title)}
                </Text>
                <Text style={styles.text}>{slide.text}</Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={slide.cta}
                  onPress={() => {
                    tap();
                    slide.onPress();
                  }}
                  style={({ pressed }) => [styles.cta, { transform: [{ scale: pressed ? 0.97 : 1 }] }]}
                >
                  <Text style={styles.ctaText}>{caps(slide.cta)}</Text>
                  <ArrowRight size={18} color={color.onGold} strokeWidth={2.4} />
                </Pressable>
              </Animated.View>
            </View>
          );
        })}
      </Animated.ScrollView>

      {overlay}

      <View style={styles.dots}>
        {slides.map((slide, i) => (
          <Pressable
            key={slide.key}
            accessibilityRole="button"
            accessibilityLabel={`Slayd ${i + 1}`}
            hitSlop={10}
            onPress={() => goTo(i)}
            style={[styles.dot, i === index && styles.dotActive]}
          >
            {i === index ? (
              <Animated.View
                style={[
                  styles.dotFill,
                  { transform: [{ scaleX: dragging || reduceMotion ? 1 : timer }] },
                ]}
              />
            ) : null}
          </Pressable>
        ))}
      </View>
    </View>
  );
}

/** Darkens the top (for the header) and fades the bottom into the page colour (for the text). */
function Shade({ id }: { id: string }) {
  return (
    <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" preserveAspectRatio="none">
      <Defs>
        <LinearGradient id={`v-${id}`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={color.page} stopOpacity="0.7" />
          <Stop offset="0.28" stopColor={color.page} stopOpacity="0.05" />
          <Stop offset="0.55" stopColor={color.page} stopOpacity="0.35" />
          <Stop offset="1" stopColor={color.page} stopOpacity="1" />
        </LinearGradient>
        <LinearGradient id={`h-${id}`} x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor={color.navy} stopOpacity="0.55" />
          <Stop offset="0.7" stopColor={color.navy} stopOpacity="0" />
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width="100%" height="100%" fill={`url(#h-${id})`} />
      <Rect x="0" y="0" width="100%" height="100%" fill={`url(#v-${id})`} />
    </Svg>
  );
}

const styles = StyleSheet.create({
  copy: { position: "absolute", left: 20, right: 20, bottom: 46, alignItems: "flex-start" },
  badge: { backgroundColor: color.gold, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 5, marginBottom: 12 },
  badgeText: { fontFamily: font.display, fontSize: 12, letterSpacing: 1.1, color: color.onGold },
  title: { fontFamily: font.displayBlack, fontSize: 42, lineHeight: 42, color: color.ink, letterSpacing: 0.2 },
  text: { fontFamily: font.body, fontSize: 15, lineHeight: 22, color: color.soft, marginTop: 10, maxWidth: 320 },
  cta: {
    marginTop: 18,
    height: 50,
    paddingHorizontal: 20,
    borderRadius: 14,
    backgroundColor: color.ink,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  ctaText: { fontFamily: font.displayHeavy, fontSize: 16, letterSpacing: 0.5, color: color.onGold },
  dots: { position: "absolute", left: 20, bottom: 20, flexDirection: "row", alignItems: "center", gap: 6 },
  dot: { width: 8, height: 4, borderRadius: 2, backgroundColor: "rgba(255,255,255,0.35)", overflow: "hidden" },
  dotActive: { width: 30, backgroundColor: "rgba(255,255,255,0.22)" },
  dotFill: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: color.gold,
    transformOrigin: "left",
  },
});
