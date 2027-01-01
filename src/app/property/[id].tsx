import { router, useLocalSearchParams } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { ChevronLeft, FilePlus, FileText, Mail, MapPin, Megaphone, MessageCircle, Pencil, ReceiptIndianRupee, Wrench, type LucideIcon } from "lucide-react-native";
import { useState } from "react";
import { Linking, Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { creditCapPaise, formatINR, label, lateFeeCapText } from "@/contracts";
import { Avatar } from "@/components/avatar";
import { Pill } from "@/components/pill";
import { PropertyThumb } from "@/components/property-thumb";
import { Skeleton } from "@/components/skeleton";
import { Banner, Button, Card, IconButton, Screen } from "@/components/ui";
import { WEB_URL } from "@/lib/config";
import { useTenantScore } from "@/lib/listings";
import { usePortfolio, useProperty, useRepairCap, useSetRepairCap } from "@/lib/properties";
import { usePalette } from "@/theme/colors";
import { shareInvite, useCancelInvite, useInvites } from "@/lib/invites";
import { canRenew, isUpcoming } from "@/lib/leases";
import { useLeases } from "@/lib/queries";

const ordinal = (n: number) => `${n}${n % 10 === 1 && n !== 11 ? "st" : n % 10 === 2 && n !== 12 ? "nd" : n % 10 === 3 && n !== 13 ? "rd" : "th"}`;
const monthYear = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { month: "short", year: "numeric" });

export default function PropertyScreen() {
  const p = usePalette();
  const { id } = useLocalSearchParams<{ id: string }>();
  const property = useProperty(id);
  const portfolio = usePortfolio();
  const row = portfolio.rows.find((r) => r.property.id === id);
  const tenantScore = useTenantScore(row?.lease?.id, row?.lease?.status === "ACTIVE" || row?.lease?.status === "NOTICE").data;
  const [refreshing, setRefreshing] = useState(false);
  const leases = useLeases();
  const invites = useInvites();
  const cancelInvite = useCancelInvite();
  const pr = property.data ?? row?.property;
  const lease = row?.lease;
  const listing = row?.listing;

  async function refresh() {
    setRefreshing(true);
    await Promise.all([property.refetch(), portfolio.refetch(), invites.refetch()]);
    setRefreshing(false);
  }

  const back = () => (router.canGoBack() ? router.back() : router.replace("/homes"));

  if (!pr) {
    return (
      <Screen edges={["top", "bottom"]}>
        <View className="px-5 pt-2">
          <IconButton icon={ChevronLeft} label="Back" onPress={back} />
          {property.error ? <Banner tone="bad">{property.error.message}</Banner> : <Skeleton className="mt-4 h-60 rounded-hero" />}
        </View>
      </Screen>
    );
  }

  const invite = invites.data?.items.find((i) => i.propertyId === pr.id);
  // The lease to renew: the running one, or the last ended one while the home is empty.
  const renewable = (lease ? [lease] : (leases.data?.items ?? []).filter((l) => l.propertyId === pr.id && l.status === "ENDED").slice(0, 1)).find(canRenew);
  const nextLease = leases.data?.items.find((l) => l.propertyId === pr.id && isUpcoming(l));

  const leaseLine = lease
    ? lease.status === "PENDING_TENANT"
      ? "Lease sent · waiting for the tenant"
      : lease.status === "NOTICE"
        ? `Notice · moving out ${lease.moveOutDate ? new Date(lease.moveOutDate).toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : "soon"}`
        : `Let · lease till ${monthYear(lease.endDate)}`
    : listing?.status === "ACTIVE"
      ? "Vacant · listed"
      : "Vacant";
  const facts = [pr.bedrooms ? `${pr.bedrooms}BHK` : label(pr.type), pr.areaSqft ? `${pr.areaSqft.toLocaleString("en-IN")} sq ft` : null, pr.locality].filter(Boolean).join(" · ");

  const actions: { icon: LucideIcon; title: string; onPress: () => void }[] = [
    ...(lease ? [{ icon: FileText, title: "Lease", onPress: () => WebBrowser.openBrowserAsync(`${WEB_URL}/leases/${lease.id}`) }] : []),
    ...(lease ? [{ icon: ReceiptIndianRupee, title: "Invoices", onPress: () => router.navigate("/rent") }] : []),
    ...(lease ? [{ icon: Wrench, title: "Repairs", onPress: () => router.navigate("/repairs") }] : []),
    ...(listing
      ? [{ icon: Megaphone, title: "Listing", onPress: () => router.push(`/listing/${listing.id}`) }]
      : !lease
        ? [{ icon: Megaphone, title: "List it", onPress: () => router.push(`/listing/new?propertyId=${pr.id}`) }]
        : []),
    ...(!lease && listing ? [{ icon: MessageCircle, title: "Enquiries", onPress: () => router.push(`/enquiries/${listing.id}`) }] : []),
    ...(!lease && listing?.kind === "RENT" ? [{ icon: FilePlus, title: "New lease", onPress: () => router.push(`/lease/new?listingId=${listing.id}`) }] : []),
  ];

  return (
    <Screen edges={["top", "bottom"]}>
      <ScrollView contentContainerClassName="px-5 pb-10 pt-2" refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={p.primary} />}>
        <View>
          <PropertyThumb id={pr.id} photos={pr.photos} width="100%" height={210} radius={22} iconSize={90} />
          <View className="absolute left-3 right-3 top-3 flex-row justify-between">
            <IconButton icon={ChevronLeft} label="Back" onPress={back} />
            <IconButton icon={Pencil} label="Edit property" onPress={() => router.push(`/property/edit/${pr.id}`)} />
          </View>
          <View className="absolute bottom-3 left-3">
            <Pill tone={lease?.status === "ACTIVE" ? "good" : lease?.status === "NOTICE" ? "bad" : "info"}>{leaseLine}</Pill>
          </View>
        </View>

        <Text className="mt-5 font-jk-800 text-[26px] tracking-tight text-fg">{pr.title}</Text>
        <View className="mt-1 flex-row items-center gap-1.5">
          <MapPin size={15} color={p.muted} />
          <Text className="flex-1 font-jk-500 text-[14px] text-muted" numberOfLines={1}>
            {facts}
          </Text>
        </View>

        {lease ? (
          <Card className="mt-4 p-4">
            <View className="flex-row items-center gap-3.5 border-b border-border pb-4">
              <Avatar name={lease.tenant.name} size={50} />
              <View className="flex-1">
                <Text className="font-jk-700 text-[16px] text-fg" numberOfLines={1}>
                  {lease.tenant.name}
                </Text>
                <Text className="font-jk-500 text-[13px] text-muted">
                  {lease.status === "PENDING_TENANT" ? `Invited · starts ${monthYear(lease.startDate)}` : `Tenant since ${monthYear(lease.startDate)}`}
                  {tenantScore ? ` · HomeTrust ${tenantScore.score.score}` : ""}
                </Text>
              </View>
              <IconButton icon={Mail} label={`Email ${lease.tenant.name}`} onPress={() => Linking.openURL(`mailto:${lease.tenant.email}`)} />
            </View>
            <Fact k="Rent + maintenance" v={lease.maintenancePaise ? `${formatINR(lease.rentPaise)} + ${formatINR(lease.maintenancePaise)}` : formatINR(lease.rentPaise)} />
            <Fact k="Due day" v={`${ordinal(lease.rentDueDay)} of month`} />
            <Fact k="Deposit" v={formatINR(lease.depositPaise)} />
            <Fact k="Late fee cap" v={lateFeeCapText(lease) ?? (lease.lateFeePerDayPaise ? "No cap" : "No late fee")} />
          </Card>
        ) : null}

        {invite ? (
          <Card className="mt-4 gap-3 p-4">
            <Text className="font-jk-800 text-[16px] text-fg">{invite.status === "EXPIRED" ? "Invite expired" : "Waiting to join"}</Text>
            <Text className="font-jk-500 text-[14px] leading-[20px] text-muted">
              {invite.name || invite.email || `+91 ${invite.phone}`} · {formatINR(invite.rentPaise)} a month. The lease reaches them once they sign up from your link.
            </Text>
            <View className="flex-row gap-3">
              <Button className="shrink grow" variant="secondary" title="Cancel" loading={cancelInvite.isPending} onPress={() => cancelInvite.mutate(invite.id)} />
              {invite.url ? <Button className="shrink grow" title="Share link" onPress={() => shareInvite(invite)} /> : null}
            </View>
            {cancelInvite.error ? <Banner tone="bad">{cancelInvite.error.message}</Banner> : null}
          </Card>
        ) : null}

        {nextLease ? (
          <View className="mt-4">
            <Banner tone="info">{nextLease.status === "ACTIVE" ? "Renewed. The new lease takes over after this one ends." : nextLease.status === "DRAFT" ? "A draft renewal is saved. Send it from the web app." : "Renewal sent. Waiting for the tenant to accept."}</Banner>
          </View>
        ) : null}
        {renewable ? (
          <View className="mt-4">
            <Button title={`Renew ${renewable.tenant.name.split(" ")[0]}'s lease`} onPress={() => router.push(`/lease/new?renewFrom=${renewable.id}`)} />
          </View>
        ) : null}

        <View className="mt-4 flex-row gap-3">
          {actions.map((a) => (
            <ActionTile key={a.title} {...a} />
          ))}
        </View>

        {lease ? <RepairCapCard propertyId={pr.id} rentPaise={lease.rentPaise} /> : null}
      </ScrollView>
    </Screen>
  );
}

function Fact({ k, v }: { k: string; v: string }) {
  return (
    <View className="flex-row items-center justify-between gap-3 pt-3.5">
      <Text className="font-jk-500 text-[15px] text-muted">{k}</Text>
      <Text className="flex-shrink text-right font-jk-700 text-[15px] text-fg">{v}</Text>
    </View>
  );
}

function ActionTile({ icon: Icon, title, onPress }: { icon: LucideIcon; title: string; onPress: () => void }) {
  const p = usePalette();
  return (
    <Pressable accessibilityRole="button" onPress={onPress} className="flex-1 active:opacity-85">
      <Card className="items-center gap-2 px-1 py-3.5">
        <View className="h-10 w-10 items-center justify-center rounded-xl bg-accent">
          <Icon size={20} color={p.accentFg} />
        </View>
        <Text className="font-jk-700 text-[13px] text-fg" numberOfLines={1}>
          {title}
        </Text>
      </Card>
    </Pressable>
  );
}

const CAP_CHOICES = [0, 1000, 2000, 3000, 5000, 10000];
const pct = (bps: number) => `${(bps / 100).toLocaleString("en-IN", { maximumFractionDigits: 1 })}%`;

/** The most of one month's rent a tenant's approved repair bills can take off one invoice; owners can override HomeLedger's default. */
function RepairCapCard({ propertyId, rentPaise }: { propertyId: string; rentPaise: number }) {
  const cap = useRepairCap(propertyId);
  const save = useSetRepairCap(propertyId);
  const [editing, setEditing] = useState(false);
  const c = cap.data;
  if (!c) return cap.isLoading ? <Skeleton className="mt-4 h-36 rounded-card" /> : null;
  const custom = c.overrideBps != null;
  return (
    <Card className="mt-4 p-4">
      <View className="flex-row items-center justify-between gap-2">
        <Text className="flex-1 font-jk-800 text-[16px] text-fg">Repair credit limit</Text>
        <Pill tone="accent">{`${pct(c.effectiveBps)} · ${custom ? "yours" : "default"}`}</Pill>
      </View>
      <Text className="mt-1.5 font-jk-500 text-[14px] leading-[20px] text-muted">
        Most a tenant can take off one month&apos;s rent for repairs they paid for: {formatINR(creditCapPaise(rentPaise, c.effectiveBps))}.
      </Text>
      <View className="mt-3 h-2 overflow-hidden rounded-full bg-soft">
        <View className="h-2 rounded-full bg-primary" style={{ width: `${Math.min(100, c.effectiveBps / 100)}%` }} />
      </View>
      {editing ? (
        <View className="mt-4 gap-3">
          <View className="flex-row flex-wrap gap-2">
            {CAP_CHOICES.map((bps) => (
              <Pressable
                key={bps}
                accessibilityRole="radio"
                accessibilityState={{ checked: c.effectiveBps === bps && custom }}
                onPress={() => save.mutate(bps, { onSuccess: () => setEditing(false) })}
                disabled={save.isPending}
                className={`rounded-full border px-4 py-2 ${c.effectiveBps === bps && custom ? "border-fg bg-fg" : "border-border bg-card"}`}
              >
                <Text className={`font-jk-700 text-[14px] ${c.effectiveBps === bps && custom ? "text-bg" : "text-fg"}`}>{pct(bps)}</Text>
              </Pressable>
            ))}
          </View>
          {custom ? <Button variant="secondary" title={`Use HomeLedger default (${pct(c.platformBps)})`} loading={save.isPending} onPress={() => save.mutate(null, { onSuccess: () => setEditing(false) })} /> : null}
          {save.error ? <Banner tone="bad">{save.error.message}</Banner> : null}
          <View className="flex-row items-center justify-between">
            <Text className="flex-1 font-jk-500 text-[12px] text-muted">Applies to rent invoices issued from now on.</Text>
            <Pressable hitSlop={8} onPress={() => setEditing(false)}>
              <Text className="font-jk-700 text-[14px] text-primary">Cancel</Text>
            </Pressable>
          </View>
        </View>
      ) : (
        <View className="mt-2 flex-row items-center justify-between">
          <Text className="font-jk-600 text-[13px] text-muted">0%</Text>
          <Pressable hitSlop={8} onPress={() => setEditing(true)}>
            <Text className="font-jk-700 text-[14px] text-primary">Change limit</Text>
          </Pressable>
          <Text className="font-jk-600 text-[13px] text-muted">100%</Text>
        </View>
      )}
    </Card>
  );
}
