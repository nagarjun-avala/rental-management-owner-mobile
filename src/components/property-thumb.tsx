import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Building2 } from "lucide-react-native";
import { View } from "react-native";
import type { PhotoDTO } from "@/contracts";
import { reachableUrl } from "@/lib/config";

/** Soft gradients for homes without photos, picked from the property id so a home keeps its colour. */
const TINTS: [string, string][] = [
  ["#c7cbff", "#8f97f5"],
  ["#a7f3d0", "#5fd4a4"],
  ["#fde68a", "#f6b73c"],
  ["#fbcfe8", "#f29ac4"],
  ["#bae6fd", "#60b8ef"],
];

export function tintFor(id: string): [string, string] {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return TINTS[h % TINTS.length];
}

/** The first photo of a home, or a tinted placeholder with a building. */
export function PropertyThumb({ id, photos, width, height, radius = 16, iconSize = 34 }: { id: string; photos: PhotoDTO[]; width: number | `${number}%`; height: number; radius?: number; iconSize?: number }) {
  const first = [...photos].sort((a, b) => a.sortOrder - b.sortOrder)[0];
  if (first) return <Image source={{ uri: reachableUrl(first.url) }} style={{ width, height, borderRadius: radius }} contentFit="cover" transition={150} />;
  return (
    <LinearGradient colors={tintFor(id)} start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} style={{ width, height, borderRadius: radius, alignItems: "center", justifyContent: "center" }}>
      <View style={{ opacity: 0.55 }}>
        <Building2 size={iconSize} color="#ffffff" strokeWidth={1.5} />
      </View>
    </LinearGradient>
  );
}
