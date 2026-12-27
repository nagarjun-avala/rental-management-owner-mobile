import type { LucideIcon } from "lucide-react-native";
import { IndianRupee, Lock, Minus, Plus } from "lucide-react-native";
import { useState, type ComponentProps, type ReactNode } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { formatINR } from "@/contracts";
import { usePalette } from "@/theme/colors";

export function Field({ label: text, error, hint, className, children }: { label: string; error?: string; hint?: string; className?: string; children: ReactNode }) {
  const p = usePalette();
  return (
    <View className={`gap-2 ${className ?? ""}`}>
      <Text className="font-jk-700 text-[14px] text-fg">{text}</Text>
      {children}
      {error ? <Text className="font-jk-600 text-[13px] text-bad">{error}</Text> : null}
      {hint && !error ? (
        <View className="flex-row items-center gap-1.5">
          <Lock size={13} color={p.muted} />
          <Text className="font-jk-500 text-[13px] text-muted">{hint}</Text>
        </View>
      ) : null}
    </View>
  );
}

export function Input({ error, ...props }: ComponentProps<typeof TextInput> & { error?: boolean }) {
  const p = usePalette();
  const [focused, setFocused] = useState(false);
  return (
    <TextInput
      placeholderTextColor={p.muted}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      className={`h-14 rounded-field border bg-card px-4 font-jk-500 text-[16px] text-fg ${error ? "border-bad" : focused ? "border-primary" : "border-input"}`}
      {...props}
    />
  );
}

export function Chip({ text, on, onPress, icon: Icon }: { text: string; on: boolean; onPress: () => void; icon?: LucideIcon }) {
  const p = usePalette();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: on }}
      onPress={onPress}
      className={`h-11 flex-row items-center gap-2 rounded-full border px-4 ${on ? "border-fg bg-fg" : "border-border bg-card"}`}
    >
      {Icon ? <Icon size={16} color={on ? p.bg : p.fg} /> : null}
      <Text className={`font-jk-700 text-[14px] ${on ? "text-bg" : "text-fg"}`}>{text}</Text>
    </Pressable>
  );
}

export function Stepper({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const p = usePalette();
  return (
    <View className="h-14 flex-row items-center justify-between rounded-field border border-input bg-card px-2">
      <Pressable accessibilityRole="button" accessibilityLabel="Fewer" disabled={value <= 0} onPress={() => onChange(value - 1)} className="h-10 w-10 items-center justify-center rounded-xl bg-soft">
        <Minus size={18} color={value <= 0 ? p.muted : p.fg} />
      </Pressable>
      <Text className="font-jk-700 text-[17px] text-fg">{value}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel="More" disabled={value >= 20} onPress={() => onChange(value + 1)} className="h-10 w-10 items-center justify-center rounded-xl bg-soft">
        <Plus size={18} color={p.fg} />
      </Pressable>
    </View>
  );
}

/** Whole rupees typed, paise out. Shows Indian digit grouping as you type. */
export function MoneyInput({ paise, onChange, placeholder, error }: { paise: number | null; onChange: (paise: number | null) => void; placeholder?: string; error?: boolean }) {
  const p = usePalette();
  const [focused, setFocused] = useState(false);
  const text = paise == null ? "" : formatINR(paise).replace("₹", "");
  return (
    <View className={`h-14 flex-row items-center gap-2 rounded-field border bg-card px-4 ${error ? "border-bad" : focused ? "border-primary" : "border-input"}`}>
      <View className="shrink-0">
        <IndianRupee size={18} color={p.muted} />
      </View>
      <TextInput
        value={text}
        onChangeText={(t) => {
          const digits = t.replace(/[^0-9]/g, "").slice(0, 9);
          onChange(digits ? Number(digits) * 100 : null);
        }}
        keyboardType="number-pad"
        placeholder={placeholder}
        placeholderTextColor={p.muted}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        className="h-full min-w-0 flex-1 font-jk-500 text-[16px] text-fg"
      />
    </View>
  );
}

/** Pill tabs in a soft track (Rent/Sale, furnishing, late fee cap type). */
export function Segmented<T extends string>({ options, value, onChange }: { options: readonly (readonly [T, string])[]; value: T; onChange: (v: T) => void }) {
  return (
    <View className="flex-row rounded-2xl bg-soft p-1">
      {options.map(([v, text]) => (
        <Pressable
          key={v}
          accessibilityRole="radio"
          accessibilityState={{ checked: value === v }}
          onPress={() => onChange(v)}
          className={`h-11 flex-1 items-center justify-center rounded-xl ${value === v ? "bg-card shadow-sm shadow-navy/10" : "bg-soft shadow-none"}`}
        >
          <Text className={`font-jk-700 text-[15px] ${value === v ? "text-fg" : "text-muted"}`}>{text}</Text>
        </Pressable>
      ))}
    </View>
  );
}

/** A short number field with a unit or note after it, e.g. "5 | % on renewal". */
export function SuffixInput({ value, onChangeText, suffix, error }: { value: string; onChangeText: (v: string) => void; suffix: string; error?: boolean }) {
  const p = usePalette();
  const [focused, setFocused] = useState(false);
  return (
    <View className={`h-14 flex-row items-center gap-2 rounded-field border bg-card px-4 ${error ? "border-bad" : focused ? "border-primary" : "border-input"}`}>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        keyboardType="decimal-pad"
        placeholderTextColor={p.muted}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        className="h-full min-w-0 flex-1 font-jk-500 text-[16px] text-fg"
      />
      <Text className="shrink-0 font-jk-500 text-[15px] text-muted" numberOfLines={1}>
        {suffix}
      </Text>
    </View>
  );
}
