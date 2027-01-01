import { router } from "expo-router";
import { Camera, ChevronLeft, Eye, Minus, Plus } from "lucide-react-native";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Switch, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { label, listingInputSchema, TENANT_PREFERENCES, type ListingDTO, type PropertyDTO, type TenantPreference } from "@/contracts";
import { DateField, isoDay } from "@/components/date-field";
import { Chip, Field, Input, MoneyInput, Segmented } from "@/components/form";
import { Pill } from "@/components/pill";
import { PropertyThumb } from "@/components/property-thumb";
import { Banner, Button, Card, IconButton, Screen } from "@/components/ui";
import { ApiError, offlineMessage } from "@/lib/api";
import { useListingStatus, useSaveListing } from "@/lib/listings";
import { usePalette } from "@/theme/colors";

type Kind = "RENT" | "SALE";
type Form = {
  kind: Kind;
  title: string;
  description: string;
  availableFrom: string;
  rentPaise: number | null;
  depositPaise: number | null;
  maintenancePaise: number | null;
  minScore: number | null;
  petsAllowed: boolean;
  preferredTenants: TenantPreference;
  salePricePaise: number | null;
  priceNegotiable: boolean;
};

const SCORE_MIN = 300;
const SCORE_MAX = 900;
const SCORE_STEP = 25;

function initial(property: PropertyDTO, l?: ListingDTO): Form {
  const bhk = property.bedrooms ? `${property.bedrooms}BHK ` : "";
  return {
    kind: l?.kind ?? "RENT",
    title: l?.title ?? `${bhk}${label(property.type).toLowerCase()} in ${property.locality}`.replace(/^./, (c) => c.toUpperCase()),
    description: l?.description ?? "",
    availableFrom: l ? l.availableFrom.slice(0, 10) : isoDay(new Date()),
    rentPaise: l?.rentPaise ?? null,
    depositPaise: l?.depositPaise ?? null,
    maintenancePaise: l?.maintenancePaise ?? null,
    minScore: l ? l.minScore : null,
    petsAllowed: l?.petsAllowed ?? false,
    preferredTenants: l?.preferredTenants ?? "ANY",
    salePricePaise: l?.salePricePaise ?? null,
    priceNegotiable: l?.priceNegotiable ?? true,
  };
}

/** Create or edit a listing for a property: price, availability, minimum HomeTrust and preferences, then save as draft or publish. */
export function ListingForm({ property, listing }: { property: PropertyDTO; listing?: ListingDTO }) {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const [f, setF] = useState<Form>(() => initial(property, listing));
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const save = useSaveListing();
  const status = useListingStatus(listing?.id ?? "");
  const set = <K extends keyof Form>(k: K, v: Form[K]) => {
    setF((x) => ({ ...x, [k]: v }));
    if (errors[k]) setErrors((e) => ({ ...e, [k]: undefined }));
  };
  const live = listing?.status === "ACTIVE";
  const locked = listing && !["DRAFT", "ACTIVE", "PAUSED"].includes(listing.status);
  const back = () => (router.canGoBack() ? router.back() : router.replace(`/property/${property.id}`));

  async function submit(publish: boolean) {
    const common = { propertyId: property.id, title: f.title, description: f.description, availableFrom: f.availableFrom, houseRules: listing?.houseRules ?? [] };
    const body =
      f.kind === "RENT"
        ? {
            ...common,
            kind: "RENT" as const,
            rentPaise: f.rentPaise ?? 0,
            depositPaise: f.depositPaise ?? 0,
            maintenancePaise: f.maintenancePaise ?? 0,
            minLeaseMonths: listing?.minLeaseMonths ?? 11,
            preferredTenants: f.preferredTenants,
            petsAllowed: f.petsAllowed,
            minScore: f.minScore,
          }
        : { ...common, kind: "SALE" as const, salePricePaise: f.salePricePaise ?? 0, priceNegotiable: f.priceNegotiable };
    const r = listingInputSchema.safeParse(body);
    if (!r.success) {
      const e = r.error.flatten().fieldErrors as Record<string, string[] | undefined>;
      setErrors({
        title: e.title ? "Give the listing a title of at least 5 letters" : undefined,
        rentPaise: e.rentPaise ? "Enter the monthly rent" : undefined,
        depositPaise: e.depositPaise ? "Enter the deposit (0 if none)" : undefined,
        salePricePaise: e.salePricePaise ? "Enter the asking price" : undefined,
      });
      return;
    }
    setErrors({});
    const { propertyId: _p, kind: _k, ...update } = body;
    try {
      const l = await save.mutateAsync({ id: listing?.id, create: body, update, publish });
      router.replace(`/property/${l.property.id}`);
    } catch (e) {
      setErrors({ form: e instanceof ApiError ? e.message : offlineMessage() });
    }
  }

  const photos = [...property.photos].sort((a, b) => a.sortOrder - b.sortOrder);

  return (
    <Screen edges={["top"]}>
      <View className="flex-row items-center gap-3 px-5 pb-3 pt-2">
        <IconButton icon={ChevronLeft} label="Back" onPress={back} />
        <Text className="flex-1 font-jk-800 text-[20px] tracking-tight text-fg" numberOfLines={1}>
          Listing · {property.title}
        </Text>
        {listing ? <Pill tone={live ? "good" : "muted"}>{label(listing.status)}</Pill> : null}
      </View>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} className="flex-1">
        <ScrollView contentContainerClassName="gap-5 px-5 pb-8 pt-1" keyboardShouldPersistTaps="handled">
          {listing?.takedown ? <Banner tone="bad">{`HomeLedger took this listing down: ${listing.takedown.reason}`}</Banner> : null}
          {locked ? <Banner>{`This listing is ${label(listing.status).toLowerCase()} and can't be edited.`}</Banner> : null}
          {errors.form ? <Banner tone="bad">{errors.form}</Banner> : null}

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-3">
            {photos.length ? (
              photos.slice(0, 6).map((ph, i) => (
                <View key={ph.id}>
                  <PropertyThumb id={property.id} photos={[ph]} width={i === 0 ? 150 : 96} height={96} />
                  {i === 0 ? (
                    <View className="absolute bottom-2 left-2 rounded-full bg-black/45 px-2 py-0.5">
                      <Text className="font-jk-700 text-[11px] text-white">Cover</Text>
                    </View>
                  ) : null}
                </View>
              ))
            ) : (
              <PropertyThumb id={property.id} photos={[]} width={150} height={96} />
            )}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Edit photos"
              onPress={() => router.push(`/property/edit/${property.id}`)}
              className="h-24 w-24 items-center justify-center rounded-2xl border border-dashed border-input bg-card"
            >
              <Camera size={24} color={p.muted} />
            </Pressable>
          </ScrollView>

          {!listing && property.type !== "PG_ROOM" ? (
            <Field label="Listing for">
              <Segmented options={[["RENT", "Rent"], ["SALE", "Sale"]] as const} value={f.kind} onChange={(v) => set("kind", v)} />
            </Field>
          ) : null}

          <Field label="Title" error={errors.title}>
            <Input value={f.title} onChangeText={(v) => set("title", v)} placeholder="e.g. Sunny 3BHK near HSR BDA complex" error={!!errors.title} maxLength={140} />
          </Field>

          {f.kind === "RENT" ? (
            <>
              <View className="flex-row gap-3">
                <Field label="Monthly rent" error={errors.rentPaise} className="flex-1">
                  <MoneyInput paise={f.rentPaise} onChange={(v) => set("rentPaise", v)} placeholder="36,000" error={!!errors.rentPaise} />
                </Field>
                <Field label="Deposit" error={errors.depositPaise} className="flex-1">
                  <MoneyInput paise={f.depositPaise} onChange={(v) => set("depositPaise", v)} placeholder="1,50,000" error={!!errors.depositPaise} />
                </Field>
              </View>
              <Field label="Maintenance a month (optional)">
                <MoneyInput paise={f.maintenancePaise} onChange={(v) => set("maintenancePaise", v)} placeholder="0" />
              </Field>
            </>
          ) : (
            <Field label="Asking price" error={errors.salePricePaise}>
              <MoneyInput paise={f.salePricePaise} onChange={(v) => set("salePricePaise", v)} placeholder="1,20,00,000" error={!!errors.salePricePaise} />
            </Field>
          )}

          <Field label="Available from">
            <DateField value={f.availableFrom} onChange={(v) => set("availableFrom", v)} />
          </Field>

          {f.kind === "RENT" ? <MinScoreCard value={f.minScore} onChange={(v) => set("minScore", v)} /> : null}

          <Card className="px-4 py-1">
            {f.kind === "RENT" ? (
              <ToggleRow text="Pets allowed" value={f.petsAllowed} onChange={(v) => set("petsAllowed", v)} />
            ) : (
              <ToggleRow text="Price negotiable" value={f.priceNegotiable} onChange={(v) => set("priceNegotiable", v)} last />
            )}
            {f.kind === "RENT" ? (
              <View className="gap-2.5 py-3.5">
                <Text className="font-jk-600 text-[16px] text-fg">Preferred tenants</Text>
                <View className="flex-row flex-wrap gap-2">
                  {TENANT_PREFERENCES.map((t) => (
                    <Chip key={t} text={label(t)} on={f.preferredTenants === t} onPress={() => set("preferredTenants", t)} />
                  ))}
                </View>
              </View>
            ) : null}
          </Card>

          <Field label="Description (optional)">
            <TextInput
              value={f.description}
              onChangeText={(v) => set("description", v)}
              placeholder="What makes the home nice to live in: light, views, the society, what's nearby."
              placeholderTextColor={p.muted}
              multiline
              maxLength={5000}
              textAlignVertical="top"
              className="min-h-[110px] rounded-field border border-input bg-card px-4 py-3.5 font-jk-500 text-[16px] text-fg"
            />
          </Field>

          {listing && (listing.status === "ACTIVE" || listing.status === "PAUSED") ? (
            <View className="gap-2">
              {status.error ? <Banner tone="bad">{status.error.message}</Banner> : null}
              <Button
                variant="secondary"
                icon={Eye}
                title={listing.status === "ACTIVE" ? "Pause listing (hide from search)" : "Resume listing"}
                loading={status.isPending}
                onPress={() => status.mutate(listing.status === "ACTIVE" ? "PAUSED" : "ACTIVE")}
              />
            </View>
          ) : null}
        </ScrollView>
        {!locked ? (
          <View className="flex-row gap-3 border-t border-border bg-bg px-5 pt-3" style={{ paddingBottom: Math.max(insets.bottom, 12) }}>
            {live ? (
              <Button title="Save changes" loading={save.isPending} onPress={() => submit(false)} className="shrink grow" />
            ) : (
              <>
                <Button variant="secondary" title="Save draft" disabled={save.isPending} onPress={() => submit(false)} className="shrink grow" />
                <Button title="Publish listing" loading={save.isPending} onPress={() => submit(true)} className="shrink grow" />
              </>
            )}
          </View>
        ) : null}
      </KeyboardAvoidingView>
    </Screen>
  );
}

function ToggleRow({ text, value, onChange, last }: { text: string; value: boolean; onChange: (v: boolean) => void; last?: boolean }) {
  const p = usePalette();
  return (
    <View className={`flex-row items-center justify-between py-3 border-border ${last ? "" : "border-b"}`}>
      <Text className="font-jk-600 text-[16px] text-fg">{text}</Text>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: p.primary, false: p.input }} thumbColor="#fff" />
    </View>
  );
}

/** Tap the track or the steppers. 300 means anyone can enquire (saved as no minimum). */
function MinScoreCard({ value, onChange }: { value: number | null; onChange: (v: number | null) => void }) {
  const p = usePalette();
  const [width, setWidth] = useState(1);
  const v = value ?? SCORE_MIN;
  const setScore = (n: number) => {
    const s = Math.min(SCORE_MAX, Math.max(SCORE_MIN, Math.round(n / SCORE_STEP) * SCORE_STEP));
    onChange(s <= SCORE_MIN ? null : s);
  };
  const frac = (v - SCORE_MIN) / (SCORE_MAX - SCORE_MIN);
  return (
    <Card className="p-4">
      <View className="flex-row items-center justify-between">
        <Text className="font-jk-800 text-[16px] text-fg">Minimum HomeTrust score</Text>
        <Text className="font-jk-800 text-[18px] text-primary">{value ?? "Any"}</Text>
      </View>
      <Text className="mt-1 font-jk-500 text-[14px] text-muted">A guide for applicants: below it, they can still enquire with a higher deposit or a guarantor.</Text>
      <View className="mt-4 flex-row items-center gap-3">
        <Pressable accessibilityLabel="Lower" onPress={() => setScore(v - SCORE_STEP)} className="h-9 w-9 items-center justify-center rounded-xl bg-soft">
          <Minus size={16} color={p.fg} />
        </Pressable>
        <Pressable
          accessibilityRole="adjustable"
          accessibilityLabel="Minimum score"
          accessibilityValue={{ min: SCORE_MIN, max: SCORE_MAX, now: v }}
          onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
          onPress={(e) => setScore(SCORE_MIN + (e.nativeEvent.locationX / width) * (SCORE_MAX - SCORE_MIN))}
          className="h-8 flex-1 justify-center"
        >
          <View className="h-2 rounded-full bg-soft">
            <View className="h-2 rounded-full bg-primary" style={{ width: `${frac * 100}%` }} />
          </View>
          <View className="absolute h-6 w-6 rounded-full border-[3px] border-primary bg-card" style={{ left: frac * width - 12 }} />
        </Pressable>
        <Pressable accessibilityLabel="Higher" onPress={() => setScore(v + SCORE_STEP)} className="h-9 w-9 items-center justify-center rounded-xl bg-soft">
          <Plus size={16} color={p.fg} />
        </Pressable>
      </View>
      <View className="mt-1 flex-row justify-between px-12">
        <Text className="font-jk-600 text-[13px] text-muted">300 · anyone</Text>
        <Text className="font-jk-600 text-[13px] text-muted">900</Text>
      </View>
    </Card>
  );
}
