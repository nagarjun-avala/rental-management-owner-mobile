import * as Location from "expo-location";
import { Crosshair, Trash2 } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { LeafletMap, type LeafletMapHandle } from "@/components/leaflet-map";
import { CITY_CENTRES } from "@/lib/city-centres";
import { usePalette } from "@/theme/colors";

export type Pin = { latitude: number; longitude: number };

const round6 = (n: number) => Math.round(n * 1e6) / 1e6;
const centreOf = (city: string) => CITY_CENTRES[city.trim().toLowerCase()];

/**
 * "Pin on map" for the property form: tap the map or drag the pin, or use the phone's location (best when standing
 * at the home). Tenants see only the area, about 1 km wide, and find the home in map search.
 * onTouching lets the form stop scrolling while a finger is on the map, so panning moves the map, not the page.
 */
export function PinPicker({ pin, onChange, city, onTouching }: { pin: Pin | null; onChange: (p: Pin | null) => void; city: string; onTouching: (on: boolean) => void }) {
  const p = usePalette();
  const map = useRef<LeafletMapHandle>(null);
  const [locating, setLocating] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [start] = useState(() => {
    const c = centreOf(city);
    return c ? { latitude: c[0], longitude: c[1], zoom: 12 } : undefined;
  });

  // Typed a known city before placing a pin: move there.
  useEffect(() => {
    const c = centreOf(city);
    if (c && !pin) map.current?.flyTo(c[0], c[1], 12);
    // Only when the city changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [city]);

  async function useMyLocation() {
    setNote(null);
    const perm = await Location.requestForegroundPermissionsAsync();
    if (perm.status !== "granted") return setNote("Location is off for HomeLedger. Tap the map instead, or allow it in Settings.");
    setLocating(true);
    try {
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      const next = { latitude: round6(pos.coords.latitude), longitude: round6(pos.coords.longitude) };
      onChange(next);
      map.current?.setPick(next);
      map.current?.flyTo(next.latitude, next.longitude, 17);
    } catch {
      setNote("Couldn't get your location. Tap the map instead.");
    } finally {
      setLocating(false);
    }
  }

  function remove() {
    onChange(null);
    map.current?.setPick(null);
  }

  return (
    <View className="gap-2">
      <View className="flex-row items-center justify-between">
        <Text className="font-jk-700 text-[14px] text-fg">Pin on map (optional)</Text>
        <View className="flex-row gap-2">
          <Pressable accessibilityRole="button" onPress={useMyLocation} disabled={locating} className="flex-row items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 active:opacity-80">
            {locating ? <ActivityIndicator size="small" color={p.primary} /> : <Crosshair size={14} color={p.fg} />}
            <Text className="font-jk-700 text-[13px] text-fg">My location</Text>
          </Pressable>
          {pin ? (
            <Pressable accessibilityRole="button" accessibilityLabel="Remove pin" onPress={remove} className="flex-row items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 active:opacity-80">
              <Trash2 size={14} color={p.bad} />
            </Pressable>
          ) : null}
        </View>
      </View>
      <View
        className="h-64 overflow-hidden rounded-2xl border border-border"
        onTouchStart={() => onTouching(true)}
        onTouchEnd={() => onTouching(false)}
        onTouchCancel={() => onTouching(false)}
      >
        <LeafletMap ref={map} mode="pick" pick={pin} center={start} onEvent={(e) => e.type === "pick" && onChange({ latitude: e.latitude, longitude: e.longitude })} />
      </View>
      <Text className="font-jk-500 text-[12px] text-muted">
        {note ?? (pin ? "Tenants see the area, about 1 km wide, never the exact spot. Drag the pin to adjust." : "Tap the map where the home is so tenants find it in map search.")}
      </Text>
    </View>
  );
}
