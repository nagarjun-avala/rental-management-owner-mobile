import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react-native";
import { useState } from "react";
import { Modal, Pressable, Text, View } from "react-native";
import { usePalette } from "@/theme/colors";

const WEEK = ["M", "T", "W", "T", "F", "S", "S"];

/** YYYY-MM-DD for a calendar day, without time zone surprises. */
export const isoDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const parse = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1);
};
export const dayLabel = (s: string) => parse(s).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

/** A field that shows a date and opens a small month calendar to pick another. Value is YYYY-MM-DD. */
export function DateField({ value, onChange, min, max, error }: { value: string; onChange: (v: string) => void; min?: string; max?: string; error?: boolean }) {
  const p = usePalette();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Date ${dayLabel(value)}`}
        onPress={() => setOpen(true)}
        className={`h-14 flex-row items-center gap-3 rounded-field border bg-card px-4 ${error ? "border-bad" : "border-input"}`}
      >
        <CalendarDays size={20} color={p.muted} />
        <Text className="font-jk-500 text-[16px] text-fg">{dayLabel(value)}</Text>
      </Pressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable className="flex-1 items-center justify-center bg-black/50 px-6" onPress={() => setOpen(false)}>
          <Pressable className="w-full max-w-[360px] rounded-card bg-card p-4" onPress={() => undefined}>
            <Calendar
              value={value}
              min={min}
              max={max}
              onPick={(v) => {
                onChange(v);
                setOpen(false);
              }}
            />
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

function Calendar({ value, min, max, onPick }: { value: string; min?: string; max?: string; onPick: (v: string) => void }) {
  const p = usePalette();
  const [month, setMonth] = useState(() => {
    const d = parse(value);
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const lead = (month.getDay() + 6) % 7; // Monday first
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const cells: (number | null)[] = [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);
  const shift = (n: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + n, 1));
  return (
    <View>
      <View className="mb-3 flex-row items-center justify-between">
        <Pressable accessibilityLabel="Previous month" hitSlop={8} onPress={() => shift(-1)} className="h-9 w-9 items-center justify-center rounded-lg bg-soft">
          <ChevronLeft size={18} color={p.fg} />
        </Pressable>
        <Text className="font-jk-800 text-[16px] text-fg">{month.toLocaleDateString("en-IN", { month: "long", year: "numeric" })}</Text>
        <Pressable accessibilityLabel="Next month" hitSlop={8} onPress={() => shift(1)} className="h-9 w-9 items-center justify-center rounded-lg bg-soft">
          <ChevronRight size={18} color={p.fg} />
        </Pressable>
      </View>
      <View className="flex-row">
        {WEEK.map((w, i) => (
          <Text key={i} className="flex-1 text-center font-jk-700 text-[12px] text-muted">
            {w}
          </Text>
        ))}
      </View>
      <View className="mt-1 flex-row flex-wrap">
        {cells.map((d, i) => {
          if (!d) return <View key={i} style={{ width: `${100 / 7}%` }} className="h-10" />;
          const iso = isoDay(new Date(month.getFullYear(), month.getMonth(), d));
          const off = (!!min && iso < min) || (!!max && iso > max);
          const on = iso === value;
          return (
            <Pressable key={i} disabled={off} onPress={() => onPick(iso)} style={{ width: `${100 / 7}%` }} className="h-10 items-center justify-center">
              <View className={`h-9 w-9 items-center justify-center rounded-full ${on ? "bg-primary" : "bg-card"}`}>
                <Text className={`font-jk-600 text-[14px] ${on ? "text-white" : off ? "text-muted opacity-40" : "text-fg"}`}>{d}</Text>
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
