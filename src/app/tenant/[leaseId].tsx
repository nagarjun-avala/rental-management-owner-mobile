import { LinearGradient } from "expo-linear-gradient";
import { router, useLocalSearchParams } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { FileText, Mail, MessageCircle, Plus, RefreshCw, Star } from "lucide-react-native";
import { useOpenConversation } from "@/lib/messages";
import { Linking, Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { formatINR, type InvoiceDTO, type LeaseDTO } from "@/contracts";
import { Avatar } from "@/components/avatar";
import { BackHeader } from "@/components/back-header";
import { Loading } from "@/components/loading";
import { Pill, type Tone } from "@/components/pill";
import { ScoreRing } from "@/components/score-ring";
import { Skeleton } from "@/components/skeleton";
import { Banner, Button, Card, Screen } from "@/components/ui";
import { WEB_URL } from "@/lib/config";
import { shortDate } from "@/lib/format";
import { canRenew } from "@/lib/leases";
import { useTenantScore } from "@/lib/listings";
import { useLeases } from "@/lib/queries";
import { useLeaseInvoices } from "@/lib/rent";
import { LEASE_TONE, leaseStatusText } from "@/lib/tenants";
import { useRemoveBill, useUtilityBills } from "@/lib/utilities";
import { usePalette } from "@/theme/colors";

const MONTH_BG: Record<Tone, string> = { good: "bg-good-bg", warn: "bg-warn-bg", bad: "bg-bad-bg", info: "bg-info-bg", accent: "bg-accent", muted: "bg-soft" };
const MONTH_FG: Record<Tone, string> = { good: "text-good", warn: "text-warn", bad: "text-bad", info: "text-info", accent: "text-accent-fg", muted: "text-muted" };

function month(i: InvoiceDTO): { label: string; note: string; tone: Tone } {
  const label = new Date(`${i.periodStart}T00:00:00Z`).toLocaleDateString("en-IN", { month: "short", timeZone: "UTC" });
  if (i.status === "PAID") return { label, note: i.paidOnTime ? "On time" : "Late", tone: i.paidOnTime ? "good" : "warn" };
  if (i.displayStatus === "OVERDUE") return { label, note: "Overdue", tone: "bad" };
  return { label, note: i.status === "PARTLY_PAID" ? "Part paid" : "Due", tone: "muted" };
}

/** One tenant on one lease: rent months, HomeTrust while the lease runs, and what the owner can do next. */
export default function TenantDetail() {
  const { leaseId } = useLocalSearchParams<{ leaseId: string }>();
  const leases = useLeases();
  const l = leases.data?.items.find((x) => x.id === leaseId);
  if (!l) return <Loading error={leases.error?.message ?? (leases.data ? "This lease isn't in your list any more." : undefined)} />;
  return <Detail l={l} refresh={() => void leases.refetch()} refreshing={leases.isRefetching} />;
}

function Detail({ l, refresh, refreshing }: { l: LeaseDTO; refresh: () => void; refreshing: boolean }) {
  const p = usePalette();
  const active = l.status === "ACTIVE" || l.status === "NOTICE";
  const score = useTenantScore(l.id, active);
  const chat = useOpenConversation();
  const invoices = useLeaseInvoices(l.id);
  const items = invoices.data?.items ?? [];
  const months = items
    .filter((i) => i.kind === "RENT" && i.status !== "VOID")
    .sort((a, b) => a.periodStart.localeCompare(b.periodStart))
    .map((i) => ({ id: i.id, ...month(i) }));
  const owed = items.reduce((s, i) => s + i.outstandingPaise, 0);
  const s = score.data?.score;

  return (
    <Screen>
      <BackHeader title="Tenant" fallback="/tenants" />
      <ScrollView
        contentContainerClassName="gap-4 px-5 pb-8"
        refreshControl={
          <RefreshControl
            refreshing={refreshing || invoices.isRefetching}
            onRefresh={() => {
              refresh();
              void invoices.refetch();
              if (active) void score.refetch();
            }}
          />
        }
      >
        <View className="overflow-hidden rounded-hero">
          <LinearGradient colors={p.hero} start={{ x: 1, y: 0 }} end={{ x: 0, y: 1 }} style={{ padding: 18 }}>
            <View className="flex-row items-center gap-3.5">
              <Avatar name={l.tenant.name} size={54} />
              <View className="flex-1">
                <Text className="font-jk-800 text-[22px] text-white" numberOfLines={1}>
                  {l.tenant.name}
                </Text>
                <Text className="font-jk-500 text-[13px] text-white/75" numberOfLines={1}>
                  {l.property.title}
                </Text>
              </View>
            </View>
            <Text className="mt-3 font-jk-500 text-[13px] text-white/80">
              Lease {shortDate(l.startDate)} {l.startDate.slice(0, 4)} to {shortDate(l.endDate)} {l.endDate.slice(0, 4)} · Deposit {formatINR(l.depositPaise)}
            </Text>
          </LinearGradient>
        </View>

        <View className="flex-row flex-wrap gap-2">
          <Pill tone={LEASE_TONE[l.status]}>{leaseStatusText(l)}</Pill>
          <Pill tone="muted">{`${formatINR(l.rentPaise)}/month · due day ${l.rentDueDay}`}</Pill>
          {l.status === "NOTICE" && l.moveOutDate ? <Pill tone="warn">{`Moves out ${shortDate(l.moveOutDate)}`}</Pill> : null}
        </View>

        <Card className="gap-3">
          <View className="flex-row items-center justify-between">
            <Text className="font-jk-800 text-[16px] text-fg">Rent this lease</Text>
            {owed > 0 ? <Pill tone="warn">{`${formatINR(owed)} unpaid`}</Pill> : months.length ? <Pill tone="good">All paid</Pill> : null}
          </View>
          {invoices.error ? <Banner tone="bad">{invoices.error.message}</Banner> : null}
          {months.length ? (
            <View className="flex-row flex-wrap gap-2">
              {months.map((m) => (
                <View key={m.id} className={`w-[22%] grow items-center rounded-xl px-1 py-2 ${MONTH_BG[m.tone]}`}>
                  <Text className={`font-jk-700 text-[13px] ${MONTH_FG[m.tone]}`}>{m.label}</Text>
                  <Text className={`font-jk-500 text-[11px] ${MONTH_FG[m.tone]}`}>{m.note}</Text>
                </View>
              ))}
            </View>
          ) : invoices.isLoading ? (
            <Skeleton className="h-16 rounded-xl" />
          ) : (
            <Text className="font-jk-500 text-[14px] text-muted">
              {l.status === "PENDING_TENANT" ? "Invoices start once the tenant accepts the lease." : "No rent invoices yet. The first goes out a week before it's due."}
            </Text>
          )}
        </Card>

        {active ? <UtilityBills leaseId={l.id} /> : null}

        <Card className="gap-3">
          <Text className="font-jk-800 text-[16px] text-fg">HomeTrust score</Text>
          {!active ? (
            <Text className="font-jk-500 text-[14px] text-muted">
              {l.status === "PENDING_TENANT" ? "You'll see your tenant's score once they accept the lease." : "Shown only while the lease is running."}
            </Text>
          ) : s ? (
            <>
              <View className="flex-row items-center gap-4">
                <ScoreRing score={s.score} size={96} stroke={9} />
                <View className="flex-1 gap-1">
                  <Text className="font-jk-800 text-[18px] text-fg">{s.band}</Text>
                  {score.data?.history.onTimePct != null ? (
                    <Text className="font-jk-500 text-[13px] text-muted">{`${score.data.history.onTimePct}% of rent paid on time`}</Text>
                  ) : null}
                  <Text className="font-jk-500 text-[13px] text-muted">{`${score.data?.history.monthsRented ?? 0} months rented on HomeLedger`}</Text>
                </View>
              </View>
              {s.categories.map((c) => (
                <View key={c.category} className="gap-1.5">
                  <View className="flex-row justify-between">
                    <Text className="font-jk-700 text-[14px] text-fg">{c.label}</Text>
                    <Text className="font-jk-700 text-[13px] text-muted">{c.ready ? `${Math.round(c.value)}%` : "Not yet"}</Text>
                  </View>
                  <View className="h-2 overflow-hidden rounded-full bg-soft">
                    <LinearGradient colors={[p.primary, p.primary2]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ width: `${c.ready ? c.value : 0}%`, height: 8, borderRadius: 4 }} />
                  </View>
                </View>
              ))}
            </>
          ) : score.isLoading ? (
            <Skeleton className="h-28 rounded-xl" />
          ) : (
            <Text className="font-jk-500 text-[14px] text-muted">Not available right now.</Text>
          )}
        </Card>

        <View className="flex-row gap-3">
          <Button variant="secondary" size="sm" icon={MessageCircle} title="Message" loading={chat.isPending} onPress={() => chat.mutate(l.tenant.id)} className="flex-1" />
          <Button variant="secondary" size="sm" icon={Mail} title="Email" onPress={() => Linking.openURL(`mailto:${l.tenant.email}`)} className="flex-1" />
          <Button variant="secondary" size="sm" icon={Star} title="Ratings" onPress={() => router.push("/reviews")} className="flex-1" />
        </View>
        {canRenew(l) ? <Button icon={RefreshCw} title="Offer lease renewal" onPress={() => router.push(`/lease/new?renewFrom=${l.id}`)} /> : null}
        {l.renewal ? <Banner>{l.renewal.status === "ACTIVE" ? "Renewed. The new lease takes over after this one ends." : "Renewal sent. Waiting for the tenant to accept."}</Banner> : null}
        <Button variant="secondary" icon={FileText} title="Open full lease" onPress={() => WebBrowser.openBrowserAsync(`${WEB_URL}/leases/${l.id}`)} />
      </ScrollView>
    </Screen>
  );
}

/** Electricity, water, society and other bills: waiting for the next invoice, or on an unpaid one (removable). */
function UtilityBills({ leaseId }: { leaseId: string }) {
  const bills = useUtilityBills(leaseId);
  const remove = useRemoveBill();
  const items = (bills.data?.items ?? []).filter((b) => b.removable);
  return (
    <Card className="gap-3">
      <View className="flex-row items-center justify-between">
        <Text className="font-jk-800 text-[16px] text-fg">Utility bills</Text>
        <Button size="sm" variant="secondary" icon={Plus} title="Add a bill" onPress={() => router.push(`/utility/${leaseId}`)} />
      </View>
      {bills.error ? <Banner tone="bad">{bills.error.message}</Banner> : null}
      {remove.error ? <Banner tone="bad">{remove.error.message}</Banner> : null}
      {items.length ? (
        items.map((b) => (
          <View key={b.id} className="flex-row items-center gap-3 border-t border-border pt-3">
            <View className="flex-1">
              <Text className="font-jk-700 text-[14px] text-fg" numberOfLines={2}>
                {b.label}
              </Text>
              <Text className="font-jk-500 text-[13px] text-muted">{b.invoiceNumber ?? "Next rent invoice"}</Text>
            </View>
            <View className="items-end gap-1">
              <Text className="font-jk-800 text-[15px] text-fg">{formatINR(b.amountPaise)}</Text>
              <Pressable accessibilityRole="button" disabled={remove.isPending} onPress={() => remove.mutate(b.id)} className="active:opacity-70">
                <Text className="font-jk-600 text-[13px] text-muted">{remove.isPending && remove.variables === b.id ? "Removing..." : "Remove"}</Text>
              </Pressable>
            </View>
          </View>
        ))
      ) : bills.isLoading ? (
        <Skeleton className="h-12 rounded-xl" />
      ) : (
        <Text className="font-jk-500 text-[14px] text-muted">Pass on electricity, water or society bills. They go on an unpaid invoice before its due date, or on the next rent invoice.</Text>
      )}
    </Card>
  );
}
