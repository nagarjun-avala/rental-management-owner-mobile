import { Image } from "expo-image";
import { router } from "expo-router";
import { ArrowRight, Car, Check, ChevronLeft, Droplets, Dumbbell, ImagePlus, Lock, Minus, Plus, ShieldCheck, Trees, Wifi, X, Zap, Building, type LucideIcon } from "lucide-react-native";
import { useState, type ComponentProps, type ReactNode } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { FURNISHING, label, PROPERTY_TYPES, propertyInputSchema, type Furnishing, type PropertyDTO, type PropertyType } from "@/contracts";
import { Banner, Button, IconButton, Screen } from "@/components/ui";
import { ApiError, offlineMessage } from "@/lib/api";
import { reachableUrl } from "@/lib/config";
import { MAX_PHOTOS, useDeletePhoto, useProperty as useSavedProperty, useSaveProperty, useUploadPhotos } from "@/lib/properties";
import { pickImages } from "@/lib/upload";
import { usePalette } from "@/theme/colors";

const AMENITIES: { name: string; icon: LucideIcon }[] = [
  { name: "Parking", icon: Car },
  { name: "Power backup", icon: Zap },
  { name: "24h water", icon: Droplets },
  { name: "Lift", icon: Building },
  { name: "Security", icon: ShieldCheck },
  { name: "Gym", icon: Dumbbell },
  { name: "Garden", icon: Trees },
  { name: "Wi-Fi", icon: Wifi },
];
const FURNISH_SHORT: Record<Furnishing, string> = { UNFURNISHED: "Unfurnished", SEMI_FURNISHED: "Semi", FULLY_FURNISHED: "Full" };

type Form = {
  title: string;
  type: PropertyType;
  bedrooms: number;
  bathrooms: number;
  areaSqft: string;
  furnishing: Furnishing;
  addressLine1: string;
  locality: string;
  city: string;
  state: string;
  pincode: string;
  amenities: string[];
};

function initial(p?: PropertyDTO): Form {
  return {
    title: p?.title ?? "",
    type: p?.type ?? "APARTMENT",
    bedrooms: p?.bedrooms ?? 2,
    bathrooms: p?.bathrooms ?? 2,
    areaSqft: p?.areaSqft ? String(p.areaSqft) : "",
    furnishing: p?.furnishing ?? "SEMI_FURNISHED",
    addressLine1: p?.addressLine1 ?? "",
    locality: p?.locality ?? "",
    city: p?.city ?? "",
    state: p?.state ?? "",
    pincode: p?.pincode ?? "",
    amenities: p?.amenities ?? [],
  };
}

/** Add or edit a property in two steps like the design: details, then photos. */
export function PropertyForm({ property }: { property?: PropertyDTO }) {
  const [step, setStep] = useState<1 | 2>(1);
  const [saved, setSaved] = useState<PropertyDTO | undefined>(property);
  const back = () => (step === 2 ? setStep(1) : router.canGoBack() ? router.back() : router.replace("/homes"));
  return (
    <Screen edges={["top"]}>
      <View className="flex-row items-center gap-3 px-5 pb-3 pt-2">
        <IconButton icon={ChevronLeft} label="Back" onPress={back} />
        <Text className="flex-1 font-jk-800 text-[22px] tracking-tight text-fg">{property ? "Edit property" : "Add a property"}</Text>
        <Text className="font-jk-600 text-[14px] text-muted">{step} of 2</Text>
      </View>
      <View className="mb-2 flex-row gap-2 px-5">
        <View className="h-1.5 flex-1 rounded-full bg-primary" />
        <View className={`h-1.5 flex-1 rounded-full ${step === 2 ? "bg-primary" : "bg-border"}`} />
      </View>
      {step === 1 ? (
        <DetailsStep
          property={saved}
          onSaved={(p) => {
            setSaved(p);
            setStep(2);
          }}
        />
      ) : saved ? (
        <PhotosStep propertyId={saved.id} />
      ) : null}
    </Screen>
  );
}

function DetailsStep({ property, onSaved }: { property?: PropertyDTO; onSaved: (p: PropertyDTO) => void }) {
  const insets = useSafeAreaInsets();
  const [f, setF] = useState<Form>(() => initial(property));
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const save = useSaveProperty();
  const set = <K extends keyof Form>(k: K, v: Form[K]) => {
    setF((x) => ({ ...x, [k]: v }));
    if (errors[k]) setErrors((e) => ({ ...e, [k]: undefined }));
  };

  async function next() {
    const input = {
      title: f.title,
      type: f.type,
      bedrooms: f.bedrooms,
      bathrooms: f.bathrooms,
      areaSqft: f.areaSqft.trim() ? Number(f.areaSqft.replace(/[,\s]/g, "")) : undefined,
      furnishing: f.furnishing,
      addressLine1: f.addressLine1,
      locality: f.locality,
      city: f.city,
      state: f.state,
      pincode: f.pincode.trim(),
      amenities: f.amenities,
    };
    const r = propertyInputSchema.safeParse(input);
    if (!r.success) {
      const e = r.error.flatten().fieldErrors;
      setErrors({
        title: e.title ? "Give it a name of at least 3 letters" : undefined,
        areaSqft: e.areaSqft ? "Enter the area in whole square feet" : undefined,
        addressLine1: e.addressLine1 ? "Enter the street address" : undefined,
        locality: e.locality ? "Enter the locality" : undefined,
        city: e.city ? "Enter the city" : undefined,
        state: e.state ? "Enter the state" : undefined,
        pincode: e.pincode?.[0],
      });
      return;
    }
    setErrors({});
    try {
      onSaved(await save.mutateAsync({ id: property?.id, input: r.data }));
    } catch (e) {
      if (e instanceof ApiError && Object.keys(e.fieldErrors).length) {
        const fe = e.fieldErrors;
        setErrors(Object.fromEntries(Object.entries(fe).map(([k, v]) => [k, v?.[0]])));
      } else setErrors({ form: e instanceof ApiError ? e.message : offlineMessage() });
    }
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} className="flex-1">
      <ScrollView contentContainerClassName="gap-5 px-5 pb-8 pt-3" keyboardShouldPersistTaps="handled">
        {errors.form ? <Banner tone="bad">{errors.form}</Banner> : null}
        <Field label="Property name" error={errors.title}>
          <Input value={f.title} onChangeText={(v) => set("title", v)} placeholder="e.g. Maple Court 4B" error={!!errors.title} />
        </Field>

        <Field label="Type">
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2">
            {PROPERTY_TYPES.map((t) => (
              <Chip key={t} text={label(t)} on={f.type === t} onPress={() => set("type", t)} />
            ))}
          </ScrollView>
        </Field>

        <View className="flex-row gap-3">
          <Field label="Bedrooms" className="flex-1">
            <Stepper value={f.bedrooms} onChange={(v) => set("bedrooms", v)} />
          </Field>
          <Field label="Bathrooms" className="flex-1">
            <Stepper value={f.bathrooms} onChange={(v) => set("bathrooms", v)} />
          </Field>
        </View>
        <Field label="Area, sq ft (optional)" error={errors.areaSqft}>
          <Input value={f.areaSqft} onChangeText={(v) => set("areaSqft", v)} placeholder="e.g. 1,200" keyboardType="number-pad" error={!!errors.areaSqft} />
        </Field>

        <Field label="Furnishing">
          <View className="flex-row rounded-2xl bg-soft p-1">
            {FURNISHING.map((v) => (
              <Pressable
                key={v}
                accessibilityRole="radio"
                accessibilityState={{ checked: f.furnishing === v }}
                onPress={() => set("furnishing", v)}
                className={`h-11 flex-1 items-center justify-center rounded-xl ${f.furnishing === v ? "bg-card shadow-sm shadow-navy/10" : ""}`}
              >
                <Text className={`font-jk-700 text-[15px] ${f.furnishing === v ? "text-fg" : "text-muted"}`}>{FURNISH_SHORT[v]}</Text>
              </Pressable>
            ))}
          </View>
        </Field>

        <View className="flex-row gap-3">
          <Field label="Locality" error={errors.locality} className="flex-[1.6]">
            <Input value={f.locality} onChangeText={(v) => set("locality", v)} placeholder="HSR Layout" error={!!errors.locality} />
          </Field>
          <Field label="PIN code" error={errors.pincode} className="flex-1">
            <Input value={f.pincode} onChangeText={(v) => set("pincode", v)} placeholder="560102" keyboardType="number-pad" maxLength={6} error={!!errors.pincode} />
          </Field>
        </View>
        <View className="flex-row gap-3">
          <Field label="City" error={errors.city} className="flex-1">
            <Input value={f.city} onChangeText={(v) => set("city", v)} placeholder="Bengaluru" error={!!errors.city} />
          </Field>
          <Field label="State" error={errors.state} className="flex-1">
            <Input value={f.state} onChangeText={(v) => set("state", v)} placeholder="Karnataka" error={!!errors.state} />
          </Field>
        </View>
        <Field label="Full address" error={errors.addressLine1} hint="Only shown to your tenant after a lease is signed.">
          <Input value={f.addressLine1} onChangeText={(v) => set("addressLine1", v)} placeholder="Flat, building, street" error={!!errors.addressLine1} />
        </Field>

        <Field label="Amenities">
          <View className="flex-row flex-wrap gap-2">
            {[...AMENITIES, ...f.amenities.filter((a) => !AMENITIES.some((x) => x.name === a)).map((name) => ({ name, icon: Check }))].map((a) => {
              const on = f.amenities.includes(a.name);
              return <Chip key={a.name} icon={a.icon} text={a.name} on={on} onPress={() => set("amenities", on ? f.amenities.filter((x) => x !== a.name) : [...f.amenities, a.name])} />;
            })}
          </View>
        </Field>
      </ScrollView>
      <View className="border-t border-border bg-bg px-5 pt-3" style={{ paddingBottom: Math.max(insets.bottom, 12) }}>
        <Button title={property ? "Save and edit photos" : "Next: photos"} icon={ArrowRight} loading={save.isPending} onPress={next} />
      </View>
    </KeyboardAvoidingView>
  );
}

function PhotosStep({ propertyId }: { propertyId: string }) {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const { data: property } = useSavedProperty(propertyId);
  const upload = useUploadPhotos(propertyId);
  const del = useDeletePhoto(propertyId);
  const photos = [...(property?.photos ?? [])].sort((a, b) => a.sortOrder - b.sortOrder);
  const room = MAX_PHOTOS - photos.length;

  async function add() {
    const files = await pickImages(Math.min(room, 10));
    if (files.length) upload.mutate(files);
  }

  return (
    <>
      <ScrollView contentContainerClassName="gap-4 px-5 pb-8 pt-3">
        <Text className="font-jk-500 text-[15px] leading-[22px] text-muted">
          Add up to {MAX_PHOTOS} photos. The first one is the cover on your listing. Bright, wide shots of each room work best.
        </Text>
        {upload.error ? <Banner tone="bad">{upload.error.message}</Banner> : null}
        {del.error ? <Banner tone="bad">{del.error.message}</Banner> : null}
        <View className="flex-row flex-wrap gap-3">
          {photos.map((ph, i) => (
            <View key={ph.id} className="w-[47%]">
              <Image source={{ uri: reachableUrl(ph.url) }} style={{ width: "100%", aspectRatio: 4 / 3, borderRadius: 14 }} contentFit="cover" />
              {i === 0 ? (
                <View className="absolute left-2 top-2 rounded-full bg-black/55 px-2.5 py-1">
                  <Text className="font-jk-700 text-[11px] text-white">Cover</Text>
                </View>
              ) : null}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Remove photo"
                disabled={del.isPending}
                onPress={() => del.mutate(ph.id)}
                className="absolute right-2 top-2 h-8 w-8 items-center justify-center rounded-full bg-black/55"
              >
                <X size={16} color="#fff" />
              </Pressable>
            </View>
          ))}
          {room > 0 ? (
            <Pressable
              accessibilityRole="button"
              onPress={add}
              disabled={upload.isPending}
              className="w-[47%] items-center justify-center gap-2 rounded-[14px] border border-dashed border-input bg-card active:opacity-85"
              style={{ aspectRatio: 4 / 3 }}
            >
              {upload.isPending ? <ActivityIndicator color={p.primary} /> : <ImagePlus size={26} color={p.primary} />}
              <Text className="font-jk-700 text-[14px] text-primary">{upload.isPending ? "Uploading…" : "Add photos"}</Text>
            </Pressable>
          ) : null}
        </View>
      </ScrollView>
      <View className="border-t border-border bg-bg px-5 pt-3" style={{ paddingBottom: Math.max(insets.bottom, 12) }}>
        <Button title={photos.length ? "Done" : "Skip for now"} variant={photos.length ? "primary" : "secondary"} disabled={upload.isPending} onPress={() => router.replace(`/property/${propertyId}`)} />
      </View>
    </>
  );
}

function Field({ label: text, error, hint, className, children }: { label: string; error?: string; hint?: string; className?: string; children: ReactNode }) {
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

function Input({ error, ...props }: ComponentProps<typeof TextInput> & { error?: boolean }) {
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

function Chip({ text, on, onPress, icon: Icon }: { text: string; on: boolean; onPress: () => void; icon?: LucideIcon }) {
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

function Stepper({ value, onChange }: { value: number; onChange: (v: number) => void }) {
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
