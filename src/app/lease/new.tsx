import { router, useLocalSearchParams } from "expo-router";
import { ChevronLeft, CircleCheck, Info, Minus, Plus, Send } from "lucide-react-native";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { formatINR, inviteInputSchema, leaseInputSchema, leaseTermsSchema, type EnquiryDTO, type LateFeeCapType, type LeaseDTO, type ListingDTO } from "@/contracts";
import { DateField, isoDay } from "@/components/date-field";
import { Field, Input, MoneyInput, Segmented, SuffixInput } from "@/components/form";
import { Loading } from "@/components/loading";
import { PropertyThumb } from "@/components/property-thumb";
import { Banner, Button, Card, IconButton, Screen } from "@/components/ui";
import { ApiError, offlineMessage } from "@/lib/api";
import { useEnquiry, useListing, useSendLease, type LeaseBody } from "@/lib/listings";
import { useRepairCap } from "@/lib/properties";
import { usePalette } from "@/theme/colors";
import { shareInvite, useCreateInvite } from "@/lib/invites";
import { increasedRent, renewalStart } from "@/lib/leases";
import { useLeases } from "@/lib/queries";

const ordinal = (n: number) => `${n}${n % 10 === 1 && n !== 11 ? "st" : n % 10 === 2 && n !== 12 ? "nd" : n % 10 === 3 && n !== 13 ? "rd" : "th"}`;

/**
 * From an applicant (enquiryId), straight from a listing (listingId: tenant typed by email, or invited if they
 * have no account), or as a renewal of a lease (renewFrom).
 */
export default function NewLease() {
  const { enquiryId, listingId, renewFrom } = useLocalSearchParams<{ enquiryId?: string; listingId?: string; renewFrom?: string }>();
  const enq = useEnquiry(enquiryId);
  const leases = useLeases();
  const from = leases.data?.items.find((l) => l.id === renewFrom);
  const listing = useListing(renewFrom ? from?.listingId : enquiryId ? enq.enquiry?.listingId : listingId);
  if (listing.data && (!enquiryId || enq.enquiry) && (!renewFrom || from)) return <LeaseForm listing={listing.data} enquiry={enq.enquiry} from={from} />;
  return <Loading error={listing.error?.message ?? enq.error?.message ?? leases.error?.message} />;
}

function plusMonths(iso: string, months: number) {
  const [y, m, d] = iso.split("-").map(Number);
  return isoDay(new Date(y, m - 1 + months, d - 1));
}

function LeaseForm({ listing, enquiry, from }: { listing: ListingDTO; enquiry?: EnquiryDTO; from?: LeaseDTO }) {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const send = useSendLease(from?.id);
  const createInvite = useCreateInvite();
  const [invite, setInvite] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const cap = useRepairCap(listing.property.id).data;
  const today = isoDay(new Date());
  const start0 = from ? renewalStart(from) : (enquiry?.moveInDate?.slice(0, 10) ?? (listing.availableFrom.slice(0, 10) > today ? listing.availableFrom.slice(0, 10) : today));
  const [email, setEmail] = useState(enquiry?.fromUser.email ?? "");
  const [start, setStart] = useState(start0);
  const [end, setEnd] = useState(plusMonths(start0, from ? 11 : (listing.minLeaseMonths ?? 11)));
  const [rent, setRent] = useState<number | null>(from ? increasedRent(from) : listing.rentPaise);
  const [maint, setMaint] = useState<number | null>(from ? from.maintenancePaise : (listing.maintenancePaise ?? 0));
  const [deposit, setDeposit] = useState<number | null>(from ? from.depositPaise : listing.depositPaise);
  const [dueDay, setDueDay] = useState(from?.rentDueDay ?? 5);
  const [lateFee, setLateFee] = useState<number | null>(from?.lateFeePerDayPaise || null);
  const [capType, setCapType] = useState<LateFeeCapType>(from?.lateFeeCapType ?? "PERCENT_OF_RENT");
  const [capValue, setCapValue] = useState(from?.lateFeeCapBps ? String(from.lateFeeCapBps / 100) : "5");
  const [capFixed, setCapFixed] = useState<number | null>(from?.lateFeeCapPaise || null);
  const [increase, setIncrease] = useState(from ? String(from.escalationBps / 100) : "5");
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const first = (from?.tenant.name ?? enquiry?.fromUser.name ?? (invite ? name : "")).split(" ")[0];
  const capBps = Math.round(Number(capValue.replace(",", ".")) * 100) || 0;

  async function submit() {
    const terms = {
      // A renewal keeps the terms this screen doesn't show.
      ...(from
        ? {
            noticePeriodDays: from.noticePeriodDays,
            lockInMonths: from.lockInMonths,
            lateFeeGraceDays: from.lateFeeGraceDays,
            ackHoursUrgent: from.ackHoursUrgent,
            ackHoursNormal: from.ackHoursNormal,
            depositRefundDays: from.depositRefundDays,
            terms: from.terms,
          }
        : {}),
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
    const body: LeaseBody = { listingId: listing.id, tenantEmail: email, enquiryId: enquiry?.id, ...terms };
    const invitee = { listingId: listing.id, name: name.trim() || undefined, email: email.trim() || undefined, phone: phone.replace(/[\s-]/g, "") || undefined, ...terms };
    const r = from ? leaseTermsSchema.safeParse(terms) : invite ? inviteInputSchema.safeParse(invitee) : leaseInputSchema.safeParse(body);
    if (!r.success) {
      const e = r.error.flatten().fieldErrors as Record<string, string[] | undefined>;
      setErrors({
        tenantEmail: e.tenantEmail ? "Enter the tenant's email" : e.email?.[0],
        phone: e.phone?.[0],
        endDate: e.endDate?.[0],
        rentPaise: e.rentPaise ? "Enter the monthly rent" : undefined,
        escalationBps: e.escalationBps ? "Between 0% and 50%" : undefined,
        cap: (e.lateFeeCapBps ?? e.lateFeeCapPaise)?.[0],
      });
      return;
    }
    setErrors({});
    try {
      if (invite) {
        const made = await createInvite.mutateAsync(invitee);
        await shareInvite(made);
      } else await send.mutateAsync(body);
      router.replace(`/property/${listing.property.id}`);
    } catch (e) {
      setErrors({ form: e instanceof ApiError ? e.message : offlineMessage() });
    }
  }

  return (
    <Screen edges={["top"]}>
      <View className="flex-row items-center gap-3 px-5 pb-3 pt-2">
        <IconButton icon={ChevronLeft} label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace("/homes"))} />
        <Text className="flex-1 font-jk-800 text-[22px] tracking-tight text-fg">{from ? "Renew lease" : "New lease"}</Text>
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
                {from ? `Tenant: ${from.tenant.name}` : enquiry ? `Tenant: ${enquiry.fromUser.email}` : listing.property.locality}
              </Text>
            </View>
            {enquiry ? <CircleCheck size={22} color={p.good} /> : null}
          </Card>

          {!enquiry && !from ? (
            <>
              <Segmented
                options={[
                  ["account", "Has an account"],
                  ["invite", "Invite them"],
                ] as const}
                value={invite ? "invite" : "account"}
                onChange={(v) => {
                  setInvite(v === "invite");
                  setErrors({});
                }}
              />
              {invite ? (
                <Field label="Their name (optional)">
                  <Input value={name} onChangeText={setName} maxLength={80} />
                </Field>
              ) : null}
              <Field label={invite ? "Their email" : "Tenant's email"} error={errors.tenantEmail}>
                <Input value={email} onChangeText={setEmail} placeholder={invite ? "Email, mobile number or both" : "The email on their tenant account"} autoCapitalize="none" keyboardType="email-address" error={!!errors.tenantEmail} />
              </Field>
              {invite ? (
                <Field label="Their mobile number" error={errors.phone}>
                  <Input value={phone} onChangeText={setPhone} placeholder="10-digit mobile" keyboardType="phone-pad" error={!!errors.phone} />
                </Field>
              ) : null}
            </>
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
              {from
                ? `${first} gets the renewal to accept. The deposit already held carries over; only an increase is billed.`
                : invite
                  ? "You get a link to share. The lease reaches them once they sign up from it. Notice period 30 days, no lock-in."
                  : `${first || "The tenant"} gets the lease in the HomeLedger app to accept. Notice period 30 days, no lock-in.`}
              {cap ? ` The repair credit limit comes from the property (${cap.effectiveBps / 100}%).` : ""}
            </Text>
          </View>
        </ScrollView>
        <View className="border-t border-border bg-bg px-5 pt-3" style={{ paddingBottom: Math.max(insets.bottom, 12) }}>
          <Button icon={Send} title={invite ? "Invite and share link" : from ? `Send renewal to ${first}` : first ? `Send lease to ${first}` : "Send lease"} loading={send.isPending || createInvite.isPending} onPress={submit} />
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}

