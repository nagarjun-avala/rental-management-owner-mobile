import { useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { Check, ReceiptIndianRupee } from "lucide-react-native";
import { useState } from "react";
import { Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { formatINR, type InvoiceDTO, type InvoiceFilter } from "@/contracts";
import { Avatar } from "@/components/avatar";
import { ComingSoon } from "@/components/coming-soon";
import { Chip } from "@/components/form";
import { Pill, type Tone } from "@/components/pill";
import { RejectSheet } from "@/components/reject-sheet";
import { Skeleton } from "@/components/skeleton";
import { Banner, Button, Card, Screen } from "@/components/ui";
import { shortDate } from "@/lib/format";
import { useOpenInvoices, usePortfolioCounts, useRentSummary } from "@/lib/queries";
import { methodLabel, pendingPayments, useInvoices, usePaymentDecision, type PendingPayment } from "@/lib/rent";
import { usePalette } from "@/theme/colors";

const FILTERS: readonly (readonly [InvoiceFilter, string])[] = [
  ["ALL", "All"],
  ["OPEN", "Unpaid"],
  ["OVERDUE", "Overdue"],
  ["PAID", "Paid"],
];

const monthLong = (ym?: string) => (ym ? new Date(`${ym}-01T00:00:00Z`) : new Date()).toLocaleDateString("en-IN", { month: "long", timeZone: "UTC" });
const monthShort = (ymd: string) => new Date(`${ymd}T00:00:00Z`).toLocaleDateString("en-IN", { month: "short", timeZone: "UTC" });

export default function Rent() {
  const qc = useQueryClient();
  const p = usePalette();
  const [filter, setFilter] = useState<InvoiceFilter>("ALL");
  const summary = useRentSummary();
  const portfolio = usePortfolioCounts();
  const open = useOpenInvoices();
  const list = useInvoices(filter);
  const [refreshing, setRefreshing] = useState(false);

  async function refresh() {
    setRefreshing(true);
    await qc.invalidateQueries({ queryKey: ["invoices"] });
    setRefreshing(false);
  }

  const waiting = pendingPayments(open.data?.items ?? []);
  const s = summary.data;
  const toCome = s ? Math.max(0, s.billedPaise - s.collectedPaise) : 0;
  const noInvoices = list.data && filter === "ALL" && list.data.items.length === 0;

  return (
    <Screen>
      <ScrollView contentContainerClassName="px-5 pb-8" refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={p.primary} />}>
        <View className="pb-4 pt-2">
          <Text className="font-jk-800 text-[30px] tracking-tight text-fg">Rent</Text>
          <Text className="font-jk-500 text-[15px] text-muted">
            {monthLong(s?.month)}
            {portfolio.homes ? ` · ${portfolio.let} of ${portfolio.homes} ${portfolio.homes === 1 ? "home" : "homes"} let` : ""}
          </Text>
        </View>

        {summary.isLoading ? (
          <Skeleton className="h-28 rounded-card" />
        ) : summary.error ? (
          <Banner tone="bad">{summary.error.message}</Banner>
        ) : (
          <View className="flex-row gap-3">
            <SumCard label="Collected" value={formatINR(s?.collectedPaise ?? 0)} sub={!s?.billedPaise ? "Nothing billed yet" : toCome ? `${formatINR(toCome)} to come` : "All of this month's rent is in"} />
            <SumCard
              label="Overdue"
              value={formatINR(s?.overduePaise ?? 0)}
              tone={s?.overdueCount ? "bad" : "good"}
              sub={s?.overdueCount ? `${s.overdueCount} ${s.overdueCount === 1 ? "invoice" : "invoices"} late` : "Nothing overdue"}
            />
          </View>
        )}

        {waiting.length ? (
          <>
            <View className="mb-3 ml-1 mt-7 flex-row items-center justify-between">
              <Text className="font-jk-800 text-[17px] text-fg">Waiting for you</Text>
              <View className="h-7 min-w-7 items-center justify-center rounded-full bg-warn-bg px-2">
                <Text className="font-jk-800 text-[13px] text-warn">{waiting.length}</Text>
              </View>
            </View>
            <View className="gap-3">
              {waiting.map((w) => (
                <WaitingCard key={w.payment.id} {...w} />
              ))}
            </View>
          </>
        ) : null}

        <ScrollView horizontal showsHorizontalScrollIndicator={false} className="-mx-5 mt-7" contentContainerClassName="gap-2 px-5">
          {FILTERS.map(([f, label]) => (
            <Chip key={f} text={list.data && f === filter ? `${label} · ${list.data.counts[f]}` : label} on={f === filter} onPress={() => setFilter(f)} />
          ))}
        </ScrollView>

        <View className="mt-4">
          {list.isLoading ? (
            <Skeleton className="h-64 rounded-card" />
          ) : list.error ? (
            <Banner tone="bad">{list.error.message}</Banner>
          ) : noInvoices ? (
            <ComingSoon icon={ReceiptIndianRupee} title="No invoices yet" body="Invoices go out by themselves once a tenant accepts a lease. Payments to confirm show here." />
          ) : list.data?.items.length ? (
            <Card flush className="px-4">
              {list.data.items.map((i, n, all) => (
                <InvoiceRow key={i.id} i={i} last={n === all.length - 1} />
              ))}
            </Card>
          ) : (
            <Card className="items-center px-6 py-8">
              <Check size={22} color={p.good} />
              <Text className="mt-2 font-jk-700 text-[15px] text-fg">{filter === "OVERDUE" ? "Nothing overdue" : filter === "OPEN" ? "Nothing unpaid" : "No paid invoices yet"}</Text>
            </Card>
          )}
        </View>
      </ScrollView>
    </Screen>
  );
}

function SumCard({ label, value, sub, tone }: { label: string; value: string; sub: string; tone?: "good" | "bad" }) {
  return (
    <Card className="flex-1">
      <Text className="font-jk-600 text-[13px] text-muted">{label}</Text>
      <Text className={`mt-1 font-jk-800 text-[24px] tracking-tight ${tone === "bad" ? "text-bad" : tone === "good" ? "text-good" : "text-fg"}`} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <Text className="mt-0.5 font-jk-500 text-[13px] text-muted" numberOfLines={2}>
        {sub}
      </Text>
    </Card>
  );
}

function WaitingCard({ invoice: i, payment: pay }: PendingPayment) {
  const decide = usePaymentDecision();
  const [rejecting, setRejecting] = useState(false);
  const first = i.tenant.name.split(" ")[0];
  return (
    <View className="rounded-card border-2 border-primary/70 bg-card p-4 shadow-md shadow-primary/20">
      <View className="flex-row items-center gap-3">
        <Avatar name={i.tenant.name} size={46} />
        <View className="flex-1">
          <Text className="font-jk-700 text-[15px] text-fg" numberOfLines={1}>
            {i.tenant.name} paid by {methodLabel(pay.method)}
          </Text>
          <Text className="font-jk-500 text-[13px] text-muted" numberOfLines={1}>
            {[i.property.title, i.number, pay.paidAt ? shortDate(pay.paidAt) : null].filter(Boolean).join(" · ")}
          </Text>
        </View>
        <Text className="font-jk-800 text-[17px] text-fg">{formatINR(pay.amountPaise)}</Text>
      </View>
      <View className="mt-4 flex-row gap-3">
        <Button size="sm" variant="secondary" title="Not received" onPress={() => setRejecting(true)} className="shrink grow" />
        <Button size="sm" title="Check and confirm" onPress={() => router.push(`/payment/${pay.id}?invoiceId=${i.id}`)} className="shrink grow" />
      </View>
      <RejectSheet
        open={rejecting}
        tenant={first}
        busy={decide.isPending}
        error={decide.error?.message}
        onClose={() => setRejecting(false)}
        onReject={(reason) => decide.mutate({ id: pay.id, action: "reject", reason }, { onSuccess: () => setRejecting(false) })}
      />
    </View>
  );
}

function invoiceStatus(i: InvoiceDTO): [Tone, string] {
  if (i.status === "VOID") return ["muted", "Void"];
  if (i.status === "PAID") return ["good", i.paidAt ? `Paid ${shortDate(i.paidAt)}` : "Paid"];
  if (i.pendingPaise > 0) return ["warn", "To confirm"];
  if (i.displayStatus === "OVERDUE") return ["bad", i.daysLate === 1 ? "1 day late" : `${i.daysLate} days late`];
  if (i.status === "PARTLY_PAID") return ["info", `${formatINR(i.outstandingPaise)} left`];
  return ["info", `Due ${shortDate(i.dueDate)}`];
}

function InvoiceRow({ i, last }: { i: InvoiceDTO; last: boolean }) {
  const [tone, text] = invoiceStatus(i);
  const pending = i.payments.find((x) => x.status === "PENDING_CONFIRMATION");
  const thisMonth = new Date().toISOString().slice(0, 7);
  const sub = [i.property.title, i.number, i.kind === "DEPOSIT" ? "Deposit" : i.periodStart.slice(0, 7) !== thisMonth ? monthShort(i.periodStart) : null];
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push(pending ? `/payment/${pending.id}?invoiceId=${i.id}` : `/property/${i.property.id}`)}
      className={`flex-row items-center gap-3 py-3.5 active:opacity-80 border-border ${last ? "" : "border-b"}`}
    >
      <Avatar name={i.tenant.name} size={44} />
      <View className="flex-1">
        <Text className="font-jk-700 text-[15px] text-fg" numberOfLines={1}>
          {i.tenant.name}
        </Text>
        <Text className="font-jk-500 text-[13px] text-muted" numberOfLines={1}>
          {sub.filter(Boolean).join(" · ")}
        </Text>
      </View>
      <View className="items-end gap-1">
        <Text className="font-jk-800 text-[15px] text-fg">{formatINR(i.totalPaise)}</Text>
        <Pill tone={tone}>{text}</Pill>
      </View>
    </Pressable>
  );
}
