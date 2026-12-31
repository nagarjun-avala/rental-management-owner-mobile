import { useQueryClient } from "@tanstack/react-query";
import { LinearGradient } from "expo-linear-gradient";
import { router, type Href } from "expo-router";
import { Bell, CalendarDays, ChevronRight, DoorOpen, Hammer, MessageCircle, Plus, ReceiptIndianRupee, ShieldCheck, UserCheck, Wrench, type LucideIcon } from "lucide-react-native";
import { useState, type ReactNode } from "react";
import { Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { formatINR, type EnquiryDTO, type ExpenseDTO, type InvoiceDTO, type LeaseDTO } from "@/contracts";
import { Avatar } from "@/components/avatar";
import { Skeleton } from "@/components/skeleton";
import { useUnreadMessages } from "@/lib/messages";
import { Card, IconButton, Screen } from "@/components/ui";
import { shortDate } from "@/lib/format";
import {
  useLeases,
  useMaintenanceSummary,
  useMyScore,
  useNotifications,
  useOpenInvoices,
  usePendingExpenses,
  usePortfolioCounts,
  useReceivedEnquiries,
  useRentSummary,
} from "@/lib/queries";
import { useSession } from "@/lib/session";
import { NewYear2027 } from "@/components/new-year-2027";
import { usePalette } from "@/theme/colors";

const DAY = 86_400_000;

function greeting(d = new Date()) {
  const h = d.getHours();
  return h < 12 ? "Good morning," : h < 17 ? "Good afternoon," : "Good evening,";
}

export default function Home() {
  const qc = useQueryClient();
  const p = usePalette();
  const user = useSession((s) => s.user);
  const unread = useNotifications().data?.unread ?? 0;
  const unreadMessages = useUnreadMessages().data?.count ?? 0;
  const portfolio = usePortfolioCounts();
  const summary = useRentSummary();
  const open = useOpenInvoices();
  const maint = useMaintenanceSummary();
  const enquiries = useReceivedEnquiries();
  const expenses = usePendingExpenses();
  const leases = useLeases();
  const score = useMyScore();
  const [refreshing, setRefreshing] = useState(false);

  async function refresh() {
    setRefreshing(true);
    await qc.invalidateQueries();
    setRefreshing(false);
  }

  const fresh = (enquiries.data?.items ?? []).filter((e) => e.status === "NEW");
  const toConfirmPaise = (open.data?.items ?? []).reduce((s, i) => s + i.pendingPaise, 0);
  const attention = attentionItems(open.data?.items ?? [], expenses.data?.items ?? [], fresh, leases.data?.items ?? []);
  const attentionLoading = open.isLoading || expenses.isLoading || enquiries.isLoading || leases.isLoading;

  return (
    <Screen>
      <ScrollView contentContainerClassName="px-5 pb-8" refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={p.primary} />}>
        <View className="flex-row items-center justify-between pb-5 pt-3">
          <View className="flex-1">
            <Text className="font-jk-500 text-[15px] text-muted">{greeting()}</Text>
            <Text className="font-jk-800 text-[28px] tracking-tight text-fg" numberOfLines={1}>
              {user?.name.split(" ")[0]}
            </Text>
          </View>
          <View className="flex-row items-center gap-3">
            <IconButton icon={MessageCircle} label={unreadMessages ? `Messages, ${unreadMessages} unread` : "Messages"} dot={unreadMessages > 0} onPress={() => router.push("/messages")} />
            <IconButton icon={Bell} label="Notifications" dot={unread > 0} onPress={() => router.push("/notifications")} />
            <Pressable accessibilityRole="button" accessibilityLabel="Me" onPress={() => router.navigate("/me")}>
              <Avatar name={user?.name ?? ""} />
            </Pressable>
          </View>
        </View>

        <NewYear2027 message="Here’s to a smooth year for you, your homes and your tenants." />

        {summary.isLoading || portfolio.isLoading ? (
          <Skeleton className="h-60 rounded-hero" />
        ) : portfolio.homes === 0 ? (
          <NoHomesHero />
        ) : (
          <RentHero
            month={summary.data?.month}
            homes={portfolio.homes}
            let_={portfolio.let}
            collected={summary.data?.collectedPaise ?? 0}
            billed={summary.data?.billedPaise ?? 0}
            toConfirmCount={summary.data?.pendingConfirmationCount ?? 0}
            toConfirmPaise={toConfirmPaise}
            overdueCount={summary.data?.overdueCount ?? 0}
            overduePaise={summary.data?.overduePaise ?? 0}
          />
        )}

        <View className="mt-4 flex-row gap-3">
          <StatTile icon={Wrench} tone="warn" value={maint.data?.openTickets} loading={maint.isLoading} label="Open repairs" href="/repairs" />
          <StatTile icon={MessageCircle} tone="info" value={enquiries.data ? fresh.length : undefined} loading={enquiries.isLoading} label="New enquiries" href="/homes" />
          <StatTile icon={ShieldCheck} tone="accent" value={score.data?.score} loading={score.isLoading} label="My HomeTrust" href="/hometrust" />
        </View>

        <Text className="mb-3 ml-1 mt-7 font-jk-800 text-[17px] text-fg">Needs your attention</Text>
        {attentionLoading ? (
          <Skeleton className="h-48 rounded-card" />
        ) : attention.length ? (
          <Card className="px-4 py-1">
            {attention.slice(0, 6).map((a, i, all) => (
              <AttentionRow {...a} key={a.key} last={i === all.length - 1} />
            ))}
          </Card>
        ) : (
          <Card className="items-center px-6 py-8">
            <Text className="font-jk-800 text-[16px] text-fg">You&apos;re all caught up</Text>
            <Text className="mt-1 text-center font-jk-500 text-[14px] text-muted">Rent proofs to confirm, bills to review and new applicants show here.</Text>
          </Card>
        )}
      </ScrollView>
    </Screen>
  );
}

function HeroShell({ children }: { children: ReactNode }) {
  const p = usePalette();
  return (
    <View className="overflow-hidden rounded-hero shadow-lg shadow-[#2b238c]/40">
      <LinearGradient colors={p.hero} start={{ x: 1, y: 0 }} end={{ x: 0, y: 1 }} style={{ padding: 18 }}>
        {/* Teal glow in the bottom right corner, like the designs. */}
        <View className="absolute -bottom-28 -right-16 h-56 w-56 rounded-full bg-[#5eead4]/10" />
        {children}
      </LinearGradient>
    </View>
  );
}

type HeroProps = {
  month?: string;
  homes: number;
  let_: number;
  collected: number;
  billed: number;
  toConfirmCount: number;
  toConfirmPaise: number;
  overdueCount: number;
  overduePaise: number;
};

function RentHero(h: HeroProps) {
  const monthName = (h.month ? new Date(`${h.month}-01T00:00:00Z`) : new Date()).toLocaleDateString("en-IN", { month: "long", timeZone: "UTC" });
  const pct = h.billed ? Math.min(100, Math.round((h.collected / h.billed) * 100)) : 0;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Rent" onPress={() => router.navigate("/rent")}>
      <HeroShell>
        <View className="flex-row items-center justify-between gap-3">
          <View className="flex-row items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5">
            <CalendarDays size={15} color="#fff" />
            <Text className="font-jk-700 text-[13px] text-white">{monthName}</Text>
          </View>
          <Text className="font-jk-500 text-[13px] text-white/70">
            {h.homes} {h.homes === 1 ? "home" : "homes"} · {h.let_} let
          </Text>
        </View>
        <Text className="mt-4 font-jk-500 text-[15px] text-white/80">Rent collected</Text>
        <View className="mt-1 flex-row flex-wrap items-baseline gap-x-2">
          <Text className="font-jk-800 text-[40px] tracking-tight text-white">{formatINR(h.collected)}</Text>
          {h.billed ? <Text className="font-jk-500 text-[14px] text-white/70">of {formatINR(h.billed)}</Text> : null}
        </View>
        {h.billed ? (
          <View className="mt-3 h-2 overflow-hidden rounded-full bg-white/15">
            <LinearGradient colors={["#8b83ff", "#5eead4"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ width: `${pct}%`, height: 8, borderRadius: 4 }} />
          </View>
        ) : (
          <Text className="font-jk-500 text-[13px] text-white/70">No rent billed yet this month.</Text>
        )}
        <View className="mt-4 flex-row gap-3">
          <HeroStat label="To confirm" value={h.toConfirmCount ? `${h.toConfirmCount} · ${formatINR(h.toConfirmPaise)}` : "0"} />
          <HeroStat label="Overdue" value={h.overdueCount ? `${h.overdueCount} · ${formatINR(h.overduePaise)}` : "0"} bad={h.overdueCount > 0} />
        </View>
      </HeroShell>
    </Pressable>
  );
}

function HeroStat({ label, value, bad }: { label: string; value: string; bad?: boolean }) {
  return (
    <View className={`flex-1 rounded-2xl px-3.5 py-3 ${bad ? "bg-[#fb7185]/25" : "bg-white/10"}`}>
      <Text className="font-jk-500 text-[13px] text-white/75">{label}</Text>
      <Text className="mt-0.5 font-jk-800 text-[18px] text-white" numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

function NoHomesHero() {
  return (
    <HeroShell>
      <Text className="font-jk-500 text-[15px] text-white/80">No homes yet</Text>
      <Text className="mt-1 font-jk-800 text-[26px] leading-[32px] tracking-tight text-white">Add your first home to list it and collect rent.</Text>
      <Pressable
        accessibilityRole="button"
        onPress={() => router.push("/property/new")}
        className="mt-5 h-12 flex-row items-center justify-center gap-2 self-start rounded-2xl bg-white px-5 active:opacity-85"
      >
        <Plus size={18} color="#2e2a9e" />
        <Text className="font-jk-700 text-[15px] text-[#2e2a9e]">Add a home</Text>
      </Pressable>
    </HeroShell>
  );
}

type TileTone = "warn" | "info" | "accent";
const TILE_BG: Record<TileTone, string> = { warn: "bg-warn-bg", info: "bg-info-bg", accent: "bg-accent" };

function StatTile({ icon: Icon, tone, value, loading, label, href }: { icon: LucideIcon; tone: TileTone; value?: number; loading: boolean; label: string; href: Href }) {
  const p = usePalette();
  const color = { warn: p.warn, info: p.info, accent: p.accentFg }[tone];
  return (
    <Pressable className="flex-1" accessibilityRole="button" accessibilityLabel={label} onPress={() => router.navigate(href)}>
      {/* grow, not flex-1: on Android (Yoga) flex-1 means a zero flex-basis, so inside this content-sized column the card shrank to
          its padding after a refresh and the icon and text spilled out below it. grow keeps the content height and still fills the row. */}
      <Card className="grow p-3">
        <View className={`h-10 w-10 items-center justify-center rounded-xl ${TILE_BG[tone]}`}>
          <Icon size={20} color={color} />
        </View>
        {loading ? <Skeleton className="mt-3 h-7 w-10" /> : <Text className="mt-3 font-jk-800 text-[24px] text-fg">{value ?? "–"}</Text>}
        <Text className="font-jk-600 text-[12px] leading-[16px] text-muted" numberOfLines={2}>
          {label}
        </Text>
      </Card>
    </Pressable>
  );
}

type Attention = { key: string; icon: LucideIcon; tone: "good" | "warn" | "info" | "bad"; title: string; sub: string; href: Href };

function attentionItems(invoices: InvoiceDTO[], expenses: ExpenseDTO[], fresh: EnquiryDTO[], leases: LeaseDTO[]): Attention[] {
  const out: Attention[] = [];
  for (const i of invoices) {
    for (const pay of i.payments.filter((x) => x.status === "PENDING_CONFIRMATION")) {
      const ref = pay.reference ? ` · UTR ${shortRef(pay.reference)}` : "";
      out.push({
        key: `pay-${pay.id}`,
        icon: ReceiptIndianRupee,
        tone: "good",
        title: `Confirm ${firstName(i.tenant.name)}'s rent`,
        sub: `${pay.hasProof ? "UPI proof" : "Reported"} · ${formatINR(pay.amountPaise)}${ref}`,
        href: `/payment/${pay.id}?invoiceId=${i.id}`,
      });
    }
  }
  for (const e of expenses) {
    const days = Math.ceil((new Date(e.reviewDueAt).getTime() - Date.now()) / DAY);
    const when = days <= 0 ? "reply today" : days === 1 ? "reply by tomorrow" : `reply in ${days} days`;
    out.push({ key: `exp-${e.id}`, icon: Hammer, tone: "warn", title: "Repair bill to review", sub: `${e.description} · ${formatINR(e.amountPaise)} · ${when}`, href: `/bill/${e.id}` });
  }
  const byListing = new Map<string, EnquiryDTO[]>();
  for (const e of fresh) byListing.set(e.listingId, [...(byListing.get(e.listingId) ?? []), e]);
  for (const [listingId, list] of byListing) {
    const best = Math.max(...list.map((e) => (e.scoreShared && e.scoreAtApply ? e.scoreAtApply : 0)));
    const title = list.length === 1 ? `${list[0].fromUser.name} applied for ${list[0].listing.title}` : `${list.length} applicants for ${list[0].listing.title}`;
    const sub = best ? `Highest shared HomeTrust ${best}` : list.length === 1 ? "New enquiry" : "New enquiries";
    out.push({ key: `enq-${listingId}`, icon: UserCheck, tone: "info", title, sub, href: list.length === 1 ? `/applicant/${list[0].id}` : `/enquiries/${listingId}` });
  }
  for (const l of leases.filter((x) => x.status === "NOTICE")) {
    out.push({
      key: `notice-${l.id}`,
      icon: DoorOpen,
      tone: "bad",
      title: `${firstName(l.tenant.name)} gave notice`,
      sub: `${l.property.title}${l.moveOutDate ? ` · moving out ${shortDate(l.moveOutDate)}` : ""}`,
      href: "/homes",
    });
  }
  return out;
}

const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? name;
const shortRef = (r: string) => (r.length > 10 ? `${r.slice(0, 4)}…${r.slice(-4)}` : r);

function AttentionRow({ icon: Icon, tone, title, sub, href, last }: Attention & { last: boolean }) {
  const p = usePalette();
  const bg = { good: "bg-good-bg", warn: "bg-warn-bg", info: "bg-info-bg", bad: "bg-bad-bg" }[tone];
  return (
    <Pressable accessibilityRole="button" onPress={() => router.navigate(href)} className={`flex-row items-center gap-3.5 py-3.5 active:opacity-80 border-border ${last ? "" : "border-b"}`}>
      <View className={`h-11 w-11 items-center justify-center rounded-2xl ${bg}`}>
        <Icon size={20} color={p[tone]} />
      </View>
      <View className="flex-1">
        <Text className="font-jk-700 text-[15px] text-fg" numberOfLines={1}>
          {title}
        </Text>
        <Text className="font-jk-500 text-[13px] text-muted" numberOfLines={1}>
          {sub}
        </Text>
      </View>
      <ChevronRight size={20} color={p.muted} />
    </Pressable>
  );
}
