import { Image, StyleSheet, Text, View } from "react-native";
import Animated, { useAnimatedProps, useAnimatedStyle } from "react-native-reanimated";
import Svg, { Circle, Defs, G, Line, LinearGradient, Mask, Path, RadialGradient, Rect, Stop } from "react-native-svg";
import type { LaunchArtProps } from "./launch-screen";
import { backOut, easeInOut, easeOut, lerp, seg, settle, TILE } from "./motion";

const icon = require("../../../assets/images/splash-icon.png");
const A = "#fcc54a";
const B = "#c2410c";
const HOUSE = "M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z";
/** Length of HOUSE in its 24-unit box, for the line-drawing dash. */
const HOUSE_LEN = 61.6;
/** Size of the drawn outline before it shrinks into the tile. */
const DRAW = 130;
const GRID = 390;
const AnimatedPath = Animated.createAnimatedComponent(Path);

/**
 * Owner launch art, "Blueprint": the splash tile folds away, a faint grid appears, the house is drawn in one stroke
 * with a dimension label and the keyhole pops in, then the tile blooms back from the centre.
 */
export function BlueprintArt({ t, cx, cy, dark }: LaunchArtProps) {
  const tile = useAnimatedStyle(() => {
    const fold = easeInOut(seg(t.value, 200, 480));
    return { opacity: 1 - fold, transform: [{ scale: 1 - fold }] };
  });
  const grid = useAnimatedStyle(() => ({ opacity: seg(t.value, 350, 650) * (1 - seg(t.value, 1500, 1800)) }));
  const label = useAnimatedStyle(() => ({ opacity: seg(t.value, 350, 650) * (1 - seg(t.value, 1500, 1800)) * seg(t.value, 700, 1000) }));
  const outline = useAnimatedStyle(() => {
    const bloom = easeOut(seg(t.value, 1350, 1700));
    return { opacity: t.value >= 450 ? 1 - bloom : 0, transform: [{ scale: lerp(1, (TILE * 0.6) / DRAW, bloom) }] };
  });
  const stroke = useAnimatedProps(() => ({ strokeDashoffset: HOUSE_LEN * (1 - easeInOut(seg(t.value, 450, 1250))) }));
  const keyhole = useAnimatedStyle(() => ({ transform: [{ scale: backOut(seg(t.value, 1150, 1400)) }] }));
  const bloomBox = useAnimatedStyle(() => {
    const r = easeOut(seg(t.value, 1350, 1700)) * 80;
    const { dy } = settle(t.value, 1650);
    return { left: cx - r, top: cy + dy - r, width: 2 * r, height: 2 * r, borderRadius: r };
  });
  const bloomTile = useAnimatedStyle(() => {
    const r = easeOut(seg(t.value, 1350, 1700)) * 80;
    const { size } = settle(t.value, 1650);
    return { left: r - size / 2, top: r - size / 2, width: size, height: size };
  });

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Animated.View style={[{ position: "absolute", left: cx - GRID / 2, top: cy - GRID / 2 }, grid]}>
        <Svg width={GRID} height={GRID}>
          <Defs>
            <RadialGradient id="bp-fade" cx="50%" cy="50%" r="50%">
              <Stop offset="0.35" stopColor="#ffffff" />
              <Stop offset="1" stopColor="#000000" />
            </RadialGradient>
            <Mask id="bp-mask">
              <Rect width={GRID} height={GRID} fill="url(#bp-fade)" />
            </Mask>
          </Defs>
          <G mask="url(#bp-mask)" stroke={B} strokeOpacity={dark ? 0.22 : 0.12} strokeWidth={1}>
            {Array.from({ length: 13 }, (_, i) => (
              <Line key={`v${i}`} x1={15 + i * 30} y1={0} x2={15 + i * 30} y2={GRID} />
            ))}
            {Array.from({ length: 13 }, (_, i) => (
              <Line key={`h${i}`} x1={0} y1={15 + i * 30} x2={GRID} y2={15 + i * 30} />
            ))}
          </G>
        </Svg>
      </Animated.View>

      <Animated.View style={[{ position: "absolute", left: cx - 60, top: cy + 92, width: 120, alignItems: "center" }, label]}>
        <View style={styles.dimension}>
          <View style={styles.rule} />
          <View style={[styles.tick, { left: 0 }]} />
          <View style={[styles.tick, { right: 0 }]} />
        </View>
        <Text style={styles.label}>PLOT 3B · OWNER</Text>
      </Animated.View>

      <Animated.View style={[{ position: "absolute", left: cx - DRAW / 2, top: cy - DRAW / 2, width: DRAW, height: DRAW }, outline]}>
        <Svg width={DRAW} height={DRAW} viewBox="0 0 24 24">
          <Defs>
            <LinearGradient id="bp-stroke" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor={A} />
              <Stop offset="1" stopColor={B} />
            </LinearGradient>
          </Defs>
          <AnimatedPath
            d={HOUSE}
            fill="none"
            stroke="url(#bp-stroke)"
            strokeWidth={1.6}
            strokeLinejoin="round"
            strokeDasharray={[HOUSE_LEN, HOUSE_LEN]}
            animatedProps={stroke}
          />
        </Svg>
        <Animated.View style={[StyleSheet.absoluteFill, { transformOrigin: "50% 62.5%" }, keyhole]}>
          <Svg width={DRAW} height={DRAW} viewBox="0 0 24 24">
            <Circle cx={12} cy={12.6} r={2.3} fill={B} />
            <Path d="M10.9 13.6h2.2l.55 4.4a.6.6 0 0 1-.6.7h-2.1a.6.6 0 0 1-.6-.7z" fill={B} />
          </Svg>
        </Animated.View>
      </Animated.View>

      <Animated.View style={[styles.bloom, bloomBox]}>
        <Animated.View style={[{ position: "absolute" }, bloomTile]}>
          <Image source={icon} style={styles.fill} />
        </Animated.View>
      </Animated.View>

      <Animated.Image source={icon} style={[styles.tile, { left: cx - TILE / 2, top: cy - TILE / 2 }, tile]} />
    </View>
  );
}

const styles = StyleSheet.create({
  dimension: { width: 120, height: 12, justifyContent: "center" },
  rule: { height: 1.2, backgroundColor: A },
  tick: { position: "absolute", top: 0, width: 1.2, height: 12, backgroundColor: A },
  label: { marginTop: 4, fontFamily: "PlusJakartaSans_700Bold", fontSize: 10, letterSpacing: 0.4, color: A },
  bloom: { position: "absolute", overflow: "hidden" },
  fill: { width: "100%", height: "100%" },
  tile: { position: "absolute", width: TILE, height: TILE },
});
