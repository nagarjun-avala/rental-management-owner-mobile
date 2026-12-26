import { useQueryClient } from "@tanstack/react-query";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { ChevronRight, Clock, ReceiptText, Users, Wrench } from "lucide-react-native";
import { useState } from "react";
import { Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { formatINR, maintenanceLabel, type ExpenseDTO, type TicketDTO } from "@/contracts";
import { ComingSoon } from "@/components/coming-soon";
import { Segmented } from "@/components/form";
import { Pill, TONE_BG, toneColor } from "@/components/pill";
import { Skeleton } from "@/components/skeleton";
import { Banner, Card, IconButton, Screen } from "@/components/ui";
import { shortDate } from "@/lib/format";
import { CATEGORY_UI, EXPENSE_UI, STATUS_UI, isOpenTicket, ticketClock, urgencyTone, useExpenses, useTickets } from "@/lib/repairs";
import { usePalette } from "@/theme/colors";

type Tab = "open" | "bills" | "closed";
const DAY = 86_400_000;
const first = (name: string) => name.trim().split(/\s+/)[0] ?? name;

/** Most urgent first, then the one whose clock runs out soonest. */
const URGENCY_RANK = { URGENT: 0, HIGH: 1, NORMAL: 2, LOW: 3 };
const byUrgency = (a: TicketDTO, b: TicketDTO) => URGENCY_RANK[a.urgency] - URGENCY_RANK[b.urgency] || a.resolveDueAt.localeCompare(b.resolveDueAt);

export default function Repairs() {
  const qc = useQueryClient();
  const p = usePalette();
  const [tab, setTab] = useState<Tab>("open");
  const tickets = useTickets();
  const expenses = useExpenses();
  const [refreshing, setRefreshing] = useState(false);

  async function refresh() {
    setRefreshing(true);
    await Promise.all([qc.invalidateQueries({ queryKey: ["tickets"] }), qc.invalidateQueries({ queryKey: ["expenses"] })]);
    setRefreshing(false);
  }

  const all = tickets.data?.items ?? [];
  const open = all.filter(isOpenTicket).sort(byUrgency);
  const closed = all.filter((t) => !isOpenTicket(t));
  const bills = expenses.data?.items ?? [];
  const pending = bills.filter((e) => e.status === "PENDING");
  const loading = tickets.isLoading || expenses.isLoading;
  const error = tickets.error ?? expenses.error;

  return (
    <Screen>
      <ScrollView contentContainerClassName="px-5 pb-8" refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={p.primary} />}>
        <View className="flex-row items-start justify-between gap-3 pb-4 pt-2">
          <View className="flex-1">
            <Text className="font-jk-800 text-[30px] tracking-tight text-fg">Repairs</Text>
            <Text className="font-jk-500 text-[15px] text-muted">Requests and bills from your tenants</Text>
          </View>
          <IconButton icon={Users} label="Repair vendors" onPress={() => router.push("/vendors")} />
        </View>
        <Segmented
          options={[
            ["open", open.length ? `Open · ${open.length}` : "Open"],
            ["bills", pending.length ? `Bills · ${pending.length}` : "Bills"],
            ["closed", "Closed"],
          ]}
          value={tab}
          onChange={setTab}
        />

        <View className="mt-4 gap-3">
          {loading ? (
            <>
              <Skeleton className="h-36 rounded-card" />
              <Skeleton className="h-36 rounded-card" />
            </>
          ) : error ? (
            <Banner tone="bad">{error.message}</Banner>
          ) : tab === "open" ? (
            <>
              {open.length ? (
                open.map((t) => <TicketCard key={t.id} t={t} />)
              ) : (
                <ComingSoon icon={Wrench} title="No open repairs" body="When a tenant raises a repair, it shows here with the time you have to reply and fix it." />
              )}
              {pending.length ? (
                <>
                  <View className="mx-1 mt-4 flex-row items-center justify-between">
                    <Text className="font-jk-800 text-[17px] text-fg">Bills to review</Text>
                    {pending.length > 3 ? (
                      <Pressable accessibilityRole="button" onPress={() => setTab("bills")}>
                        <Text className="font-jk-700 text-[14px] text-primary">See all</Text>
                      </Pressable>
                    ) : null}
                  </View>
                  {pending.slice(0, 3).map((e) => (
                    <BillCard key={e.id} e={e} />
                  ))}
                </>
              ) : null}
            </>
          ) : tab === "bills" ? (
            bills.length ? (
              bills.map((e) => <BillCard key={e.id} e={e} />)
            ) : (
              <ComingSoon icon={ReceiptText} title="No repair bills" body="If you don't fix something in time, your tenant can repair it, send the bill, and you review it here." />
            )
          ) : closed.length ? (
            closed.map((t) => <TicketCard key={t.id} t={t} />)
          ) : (
            <ComingSoon icon={Wrench} title="Nothing closed yet" body="Repairs you fix and your tenant confirms move here." />
          )}
        </View>
      </ScrollView>
    </Screen>
  );
}

function TicketCard({ t }: { t: TicketDTO }) {
  const p = usePalette();
  const cat = CATEGORY_UI[t.category];
  const Icon = cat.icon;
  const open = isOpenTicket(t);
  const clock = open ? ticketClock(t) : null;
  const status = t.status === "SCHEDULED" && t.scheduledAt ? `Visit ${shortDate(t.scheduledAt)}` : STATUS_UI[t.status].label;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={t.title} onPress={() => router.push(`/repair/${t.id}`)} className="active:opacity-85">
      <Card>
        <View className="flex-row items-center gap-3.5">
          <View className={`h-12 w-12 items-center justify-center rounded-2xl ${TONE_BG[cat.tone]}`}>
            <Icon size={22} color={toneColor(p, cat.tone)} />
          </View>
          <View className="flex-1">
            <Text className="font-jk-700 text-[16px] text-fg" numberOfLines={1}>
              {t.title}
            </Text>
            <Text className="font-jk-500 text-[13px] text-muted" numberOfLines={1}>
              {t.property.title} · {first(t.tenant.name)} · {cat.label}
            </Text>
          </View>
          <ChevronRight size={20} color={p.muted} />
        </View>
        <View className="mt-3 flex-row flex-wrap gap-2">
          {open ? <Pill tone={urgencyTone(t.urgency)}>{maintenanceLabel(t.urgency)}</Pill> : null}
          <Pill tone={STATUS_UI[t.status].tone}>{status}</Pill>
        </View>
        {clock ? (
          <>
            <View className="mt-3 h-1.5 overflow-hidden rounded-full bg-soft">
              {clock.late ? (
                <View className="h-1.5 w-full rounded-full bg-bad" />
              ) : (
                <LinearGradient colors={[p.primary, p.primary2]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ width: `${clock.pct * 100}%`, height: 6, borderRadius: 3 }} />
              )}
            </View>
            <View className="mt-2 flex-row items-center gap-1.5">
              <Clock size={14} color={clock.late ? p.bad : p.muted} />
              <Text className={`font-jk-700 text-[13px] ${clock.late ? "text-bad" : "text-muted"}`}>{clock.text}</Text>
            </View>
          </>
        ) : (
          <Text className="mt-2 font-jk-500 text-[13px] text-muted">
            {t.status === "FIXED"
              ? `Fixed ${t.fixedAt ? shortDate(t.fixedAt) : ""}. ${first(t.tenant.name)} confirms or reopens${t.reopenUntil ? ` by ${shortDate(t.reopenUntil)}` : ""}.`
              : t.status === "CANCELLED"
                ? `Cancelled${t.cancelReason ? `: ${t.cancelReason}` : ""}`
                : `Closed ${t.confirmedAt ? shortDate(t.confirmedAt) : ""}${t.autoConfirmed ? " automatically" : ""}`}
          </Text>
        )}
      </Card>
    </Pressable>
  );
}

function reviewIn(e: ExpenseDTO) {
  const days = Math.ceil((new Date(e.reviewDueAt).getTime() - Date.now()) / DAY);
  return days <= 0 ? "reply today" : days === 1 ? "reply by tomorrow" : `reply in ${days} days`;
}

function BillCard({ e }: { e: ExpenseDTO }) {
  const p = usePalette();
  const ui = EXPENSE_UI[e.status];
  const sub = e.status === "PENDING" ? `${e.property.title} · ${first(e.tenant.name)} paid · ${reviewIn(e)}` : `${e.property.title} · ${first(e.tenant.name)} · ${shortDate(e.paidOn)}`;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={e.description} onPress={() => router.push(`/bill/${e.id}`)} className="active:opacity-85">
      <Card className="flex-row items-center gap-3.5">
        <View className="h-12 w-12 items-center justify-center rounded-2xl bg-warn-bg">
          <ReceiptText size={22} color={p.warn} />
        </View>
        <View className="flex-1">
          <Text className="font-jk-700 text-[16px] text-fg" numberOfLines={2}>
            {e.description}
          </Text>
          <Text className="font-jk-500 text-[13px] text-muted" numberOfLines={2}>
            {sub}
          </Text>
          {e.status !== "PENDING" ? (
            <View className="mt-1.5">
              <Pill tone={ui.tone}>{ui.label}</Pill>
            </View>
          ) : null}
        </View>
        <Text className="font-jk-800 text-[16px] text-fg">{formatINR(e.amountPaise)}</Text>
      </Card>
    </Pressable>
  );
}
