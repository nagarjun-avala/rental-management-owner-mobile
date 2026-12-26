import { router, useLocalSearchParams } from "expo-router";
import { ChevronLeft, CircleCheck, Info, Minus, Plus, Send } from "lucide-react-native";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { formatINR, leaseInputSchema, type EnquiryDTO, type LateFeeCapType, type ListingDTO } from "@/contracts";
import { DateField, isoDay } from "@/components/date-field";
import { Field, Input, MoneyInput, Segmented, SuffixInput } from "@/components/form";
import { Loading } from "@/components/loading";
import { PropertyThumb } from "@/components/property-thumb";
import { Banner, Button, Card, IconButton, Screen } from "@/components/ui";
import { ApiError, offlineMessage } from "@/lib/api";
import { useEnquiry, useListing, useSendLease, type LeaseBody } from "@/lib/listings";
import { useRepairCap } from "@/lib/properties";
import { usePalette } from "@/theme/colors";

const ordinal = (n: number) => `${n}${n % 10 === 1 && n !== 11 ? "st" : n % 10 === 2 && n !== 12 ? "nd" : n % 10 === 3 && n !== 13 ? "rd" : "th"}`;

/** From an applicant (enquiryId) or straight from a listing (listingId, tenant typed by email). */
export default function NewLease() {
  const { enquiryId, listingId } = useLocalSearchParams<{ enquiryId?: string; listingId?: string }>();
  const enq = useEnquiry(enquiryId);
  const listing = useListing(enquiryId ? enq.enquiry?.listingId : listingId);
  if (listing.data && (!enquiryId || enq.enquiry)) return <LeaseForm listing={listing.data} enquiry={enq.enquiry} />;
  return <Loading error={listing.error?.message ?? enq.error?.message} />;
}

function plusMonths(iso: string, months: number) {
  const [y, m, d] = iso.split("-").map(Number);
  return isoDay(new Date(y, m - 1 + months, d - 1));
}

function LeaseForm({ listing, enquiry }: { listing: ListingDTO; enquiry?: EnquiryDTO }) {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const send = useSendLease();
  const cap = useRepairCap(listing.property.id).data;
  const today = isoDay(new Date());
  const start0 = enquiry?.moveInDate?.slice(0, 10) ?? (listing.availableFrom.slice(0, 10) > today ? listing.availableFrom.slice(0, 10) : today);
  const [email, setEmail] = useState(enquiry?.fromUser.email ?? "");
  const [start, setStart] = useState(start0);
  const [end, setEnd] = useState(plusMonths(start0, listing.minLeaseMonths ?? 11));
  const [rent, setRent] = useState<number | null>(listing.rentPaise);
  const [maint, setMaint] = useState<number | null>(listing.maintenancePaise ?? 0);
  const [deposit, setDeposit] = useState<number | null>(listing.depositPaise);
  const [dueDay, setDueDay] = useState(5);
  const [lateFee, setLateFee] = useState<number | null>(null);
  const [capType, setCapType] = useState<LateFeeCapType>("PERCENT_OF_RENT");
  const [capValue, setCapValue] = useState("5");
  const [capFixed, setCapFixed] = useState<number | null>(null);
  const [increase, setIncrease] = useState("5");
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const first = (enquiry?.fromUser.name ?? "").split(" ")[0];
  const capBps = Math.round(Number(capValue.replace(",", ".")) * 100) || 0;

  async function submit() {
    const body: LeaseBody = {
      listingId: listing.id,
      tenantEmail: email,
      enquiryId: enquiry?.id,
      startDate: start,
      endDate: end,
      rentPaise: rent ?? 0,
      maintenancePaise: maint ?? 0,
      depositPaise: deposit ?? 0,
      rentDueDay: dueDay,
      escalationBps: Math.round(Number(increase.replace(",", ".")) * 100) || 0,
      lateFeePerDayPaise: lateFee ?? 0,
      lateFeeCapType: lateFee ? capType : "NONE",
      lateFeeCapBps: lateFee && capType === "PERCENT_OF_RENT" ? capBps : 0,
      lateFeeCapPaise: lateFee && capType === "FIXED" ? (capFixed ?? 0) : 0,
    };
    const r = leaseInputSchema.safeParse(body);
    if (!r.success) {
      const e = r.error.flatten().fieldErrors as Record<string, string[] | undefined>;
      setErrors({
        tenantEmail: e.tenantEmail ? "Enter the tenant's email" : undefined,
        endDate: e.endDate?.[0],
        rentPaise: e.rentPaise ? "Enter the monthly rent" : undefined,
        escalationBps: e.escalationBps ? "Between 0% and 50%" : undefined,
        cap: (e.lateFeeCapBps ?? e.lateFeeCapPaise)?.[0],
      });
      return;
    }
    setErrors({});
    try {
      await send.mutateAsync(body);
      router.replace(`/property/${listing.property.id}`);
    } catch (e) {
      setErrors({ form: e instanceof ApiError ? e.message : offlineMessage() });
    }
  }

  return (
    <Screen edges={["top"]}>
      <View className="flex-row items-center gap-3 px-5 pb-3 pt-2">
        <IconButton icon={ChevronLeft} label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace("/homes"))} />
        <Text className="flex-1 font-jk-800 text-[22px] tracking-tight text-fg">New lease</Text>
      </View>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} className="flex-1">
        <ScrollView contentContainerClassName="gap-5 px-5 pb-8 pt-1" keyboardShouldPersistTaps="handled">
          {errors.form ? <Banner tone="bad">{errors.form}</Banner> : null}
          <Card className="flex-row items-center gap-3 p-3">
            <PropertyThumb id={listing.property.id} photos={listing.property.photos} width={52} height={52} radius={12} iconSize={20} />
            <View className="flex-1">
              <Text className="font-jk-700 text-[16px] text-fg" numberOfLines={1}>
                {listing.property.title}
              </Text>
              <Text className="font-jk-500 text-[13px] text-muted" numberOfLines={1}>
                {enquiry ? `Tenant: ${enquiry.fromUser.email}` : listing.property.locality}
              </Text>
            </View>
            {enquiry ? <CircleCheck size={22} color={p.good} /> : null}
          </Card>

          {!enquiry ? (
            <Field label="Tenant's email" error={errors.tenantEmail}>
              <Input value={email} onChangeText={setEmail} placeholder="They need a HomeLedger tenant account" autoCapitalize="none" keyboardType="email-address" error={!!errors.tenantEmail} />
            </Field>
          ) : null}

          <View className="flex-row gap-3">
            <Field label="Start date" className="flex-1">
              <DateField
                value={start}
                onChange={(v) => {
                  setStart(v);
                  if (end <= v) setEnd(plusMonths(v, 11));
                }}
              />
            </Field>
            <Field label="End date" error={errors.endDate} className="flex-1">
              <DateField value={end} onChange={setEnd} min={start} error={!!errors.endDate} />
            </Field>
          </View>
          <View className="flex-row gap-3">
            <Field label="Monthly rent" error={errors.rentPaise} className="flex-1">
              <MoneyInput paise={rent} onChange={setRent} error={!!errors.rentPaise} />
            </Field>
            <Field label="Maintenance" className="flex-1">
              <MoneyInput paise={maint} onChange={setMaint} placeholder="0" />
            </Field>
          </View>
          <View className="flex-row gap-3">
            <Field label="Deposit" className="flex-[1.3]">
              <MoneyInput paise={deposit} onChange={setDeposit} placeholder="0" />
            </Field>
            <Field label="Rent due day" className="flex-1">
              <View className="h-14 flex-row items-center justify-between rounded-field border border-input bg-card px-2">
                <Pressable accessibilityLabel="Earlier day" disabled={dueDay <= 1} onPress={() => setDueDay(dueDay - 1)} className="h-10 w-9 items-center justify-center rounded-xl bg-soft">
                  <Minus size={16} color={p.fg} />
                </Pressable>
                <Text className="font-jk-700 text-[16px] text-fg">{ordinal(dueDay)}</Text>
                <Pressable accessibilityLabel="Later day" disabled={dueDay >= 28} onPress={() => setDueDay(dueDay + 1)} className="h-10 w-9 items-center justify-center rounded-xl bg-soft">
                  <Plus size={16} color={p.fg} />
                </Pressable>
              </View>
            </Field>
          </View>

          <Field label="Late fee a day (optional)">
            <MoneyInput paise={lateFee} onChange={setLateFee} placeholder="0, after 3 days' grace" />
          </Field>
          {lateFee ? (
            <Field label="Late fee cap" error={errors.cap}>
              <Segmented
                options={[
                  ["NONE", "No cap"],
                  ["PERCENT_OF_RENT", "% of rent"],
                  ["FIXED", "Fixed ₹"],
                ] as const}
                value={capType}
                onChange={setCapType}
              />
              {capType === "PERCENT_OF_RENT" ? (
                <>
                  <SuffixInput value={capValue} onChangeText={setCapValue} suffix="% of the month's rent" error={!!errors.cap} />
                  <Text className="font-jk-500 text-[13px] text-muted">At most {formatINR(Math.floor(((rent ?? 0) * capBps) / 10_000))} of late fees on one invoice.</Text>
                </>
              ) : capType === "FIXED" ? (
                <MoneyInput paise={capFixed} onChange={setCapFixed} placeholder="1,000" />
              ) : null}
            </Field>
          ) : null}

          <Field label="Yearly increase" error={errors.escalationBps}>
            <SuffixInput value={increase} onChangeText={setIncrease} suffix="% on renewal" error={!!errors.escalationBps} />
          </Field>

          <View className="flex-row gap-3 rounded-card border border-border bg-card p-4">
            <Info size={18} color={p.info} />
            <Text className="flex-1 font-jk-500 text-[13px] leading-[19px] text-muted">
              {first || "The tenant"} gets the lease in the HomeLedger app to accept. Notice period 30 days, no lock-in.
              {cap ? ` The repair credit limit comes from the property (${cap.effectiveBps / 100}%).` : ""}
            </Text>
          </View>
        </ScrollView>
        <View className="border-t border-border bg-bg px-5 pt-3" style={{ paddingBottom: Math.max(insets.bottom, 12) }}>
          <Button icon={Send} title={first ? `Send lease to ${first}` : "Send lease"} loading={send.isPending} onPress={submit} />
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}

