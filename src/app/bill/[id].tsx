import { Image } from "expo-image";
import { router, useLocalSearchParams } from "expo-router";
import { Check, ChevronLeft, FileText, Hammer, TriangleAlert, X } from "lucide-react-native";
import { useState, type ReactNode } from "react";
import { KeyboardAvoidingView, Linking, Modal, Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { formatINR, type ExpenseDTO, type LeaseCreditDTO } from "@/contracts";
import { MoneyInput } from "@/components/form";
import { Loading } from "@/components/loading";
import { Pill } from "@/components/pill";
import { Banner, Button, Card, IconButton, Screen } from "@/components/ui";
import { reachableUrl } from "@/lib/config";
import { shortDate } from "@/lib/format";
import { EXPENSE_UI, useExpense, useLeaseCredit, useReviewExpense, useTicket } from "@/lib/repairs";
import { usePalette } from "@/theme/colors";

type Decision = "partly" | "reject" | "dispute";
const ASKS: Record<Decision, { title: string; sub: (tenant: string) => string; hint: string; button: string; min: number }> = {
  partly: {
    title: "Approve part of it",
    sub: (n) => `${n} gets this much as rent credit and can ask HomeLedger to review the rest.`,
    hint: "Why not the full bill? e.g. Labour should be ₹400",
    button: "Approve this amount",
    min: 3,
  },
  reject: { title: "Reject the bill", sub: (n) => `${n} gets no credit and can ask HomeLedger to review.`, hint: "Why? e.g. This was fixed on 18 Dec", button: "Reject bill", min: 3 },
  dispute: {
    title: "Ask HomeLedger to decide",
    sub: (n) => `HomeLedger looks at the bill, the repair chat and what you and ${n} say, then decides.`,
    hint: "What's wrong with the bill (at least 10 characters)",
    button: "Send to HomeLedger",
    min: 10,
  },
};
const back = () => (router.canGoBack() ? router.back() : router.replace("/repairs"));

export default function BillReview() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const bill = useExpense(id);
  if (!bill.data) return <Loading error={bill.error?.message} />;
  return <Body e={bill.data} />;
}

function Body({ e }: { e: ExpenseDTO }) {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const credit = useLeaseCredit(e.leaseId);
  const ticket = useTicket(e.ticketId ?? undefined);
  const review = useReviewExpense(e.id);
  const [ask, setAsk] = useState<Decision | null>(null);
  const [zoom, setZoom] = useState(false);
  const first = e.tenant.name.split(" ")[0];
  const pending = e.status === "PENDING";
  const pdf = e.billContentType === "application/pdf";
  const bill = reachableUrl(e.billUrl);

  return (
    <Screen edges={["top"]}>
      <View className="flex-row items-center gap-3 px-5 pb-3 pt-2">
        <IconButton icon={ChevronLeft} label="Back" onPress={back} />
        <Text className="flex-1 font-jk-800 text-[22px] tracking-tight text-fg">Repair bill</Text>
      </View>
      <ScrollView contentContainerClassName="gap-4 px-5 pb-8">
        {!pending ? <Banner tone={e.status === "DISPUTED" ? "bad" : "info"}>{doneText(e)}</Banner> : null}
        {e.noTicketWarning ? (
          <View className="flex-row gap-2.5 rounded-2xl bg-warn-bg px-4 py-3">
            <TriangleAlert size={18} color={p.warn} />
            <Text className="flex-1 font-jk-600 text-[13px] leading-[19px] text-warn">{first} marked this urgent but didn&apos;t raise a repair request first, so you weren&apos;t asked to fix it.</Text>
          </View>
        ) : null}

        <Card>
          <View className="flex-row items-center gap-3.5 border-b border-border pb-4">
            <View className="h-12 w-12 items-center justify-center rounded-2xl bg-warn-bg">
              <Hammer size={22} color={p.warn} />
            </View>
            <View className="flex-1">
              <Text className="font-jk-700 text-[16px] text-fg">{e.description}</Text>
              <Text className="font-jk-500 text-[13px] text-muted">
                {[e.property.title, e.tenant.name, e.ticketNumber ? `#${e.ticketNumber}` : null].filter(Boolean).join(" · ")}
              </Text>
            </View>
          </View>
          <View className="gap-3 pt-4">
            {ticket.data ? <Row label="You didn't fix it by">{shortDate(ticket.data.resolveDueAt)}</Row> : null}
            <Row label={`${first} paid on`}>{shortDate(e.paidOn)}</Row>
            {e.vendorName ? <Row label="Paid to">{e.vendorName}</Row> : null}
            <Row label="Bill amount">{formatINR(e.amountPaise)}</Row>
            {credit.data ? <Row label={`Credit limit (${credit.data.capBps / 100}% of rent)`}>{formatINR(credit.data.capPaise)}</Row> : null}
            {pending ? <Row label="Reply by">{shortDate(e.reviewDueAt)}</Row> : null}
          </View>
        </Card>

        {pdf ? (
          <Pressable accessibilityRole="link" onPress={() => Linking.openURL(bill)}>
            <Card className="flex-row items-center gap-3">
              <View className="h-11 w-11 items-center justify-center rounded-2xl bg-soft">
                <FileText size={20} color={p.fg} />
              </View>
              <Text className="flex-1 font-jk-700 text-[15px] text-fg">Open the bill</Text>
              <Pill tone="muted">PDF</Pill>
            </Card>
          </Pressable>
        ) : (
          <View className="gap-2">
            <Pressable accessibilityRole="imagebutton" accessibilityLabel="Zoom bill" onPress={() => setZoom(true)}>
              <Card flush className="overflow-hidden bg-soft">
                <Image source={{ uri: bill }} style={{ width: "100%", height: 200 }} contentFit="contain" />
              </Card>
            </Pressable>
            <View className="mx-1 flex-row items-center gap-1.5">
              <FileText size={15} color={p.fg} />
              <Text className="font-jk-700 text-[14px] text-fg">Bill</Text>
              <Text className="font-jk-500 text-[13px] text-muted">· tap to zoom</Text>
            </View>
          </View>
        )}

        {pending ? <IfApprove e={e} credit={credit.data} /> : null}

        {pending ? (
          <View className="flex-row gap-2.5">
            {(["partly", "reject", "dispute"] as const).map((d) => (
              <Button key={d} size="sm" variant="secondary" title={{ partly: "Other amount", reject: "Reject", dispute: "Dispute" }[d]} onPress={() => setAsk(d)} className={d === "partly" ? "flex-[1.45]" : "flex-1"} />
            ))}
          </View>
        ) : null}
        {review.error && !ask ? <Banner tone="bad">{review.error.message}</Banner> : null}
      </ScrollView>

      {pending ? (
        <View className="border-t border-border bg-bg px-5 pt-3" style={{ paddingBottom: Math.max(insets.bottom, 12) }}>
          <Button
            icon={Check}
            title={`Approve ${formatINR(e.amountPaise)}`}
            loading={review.isPending && review.variables?.decision === "approve"}
            onPress={() => review.mutate({ decision: "approve" })}
          />
        </View>
      ) : null}

      <AskSheet
        ask={ask}
        e={e}
        busy={review.isPending}
        error={review.error?.message}
        onClose={() => setAsk(null)}
        onSend={(input) => review.mutate(input, { onSuccess: () => setAsk(null) })}
      />
      {!pdf ? (
        <Modal visible={zoom} transparent animationType="fade" onRequestClose={() => setZoom(false)}>
          <View className="flex-1 bg-black">
            <Image source={{ uri: bill }} style={{ flex: 1 }} contentFit="contain" />
            <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={() => setZoom(false)} className="absolute right-5 top-14 h-11 w-11 items-center justify-center rounded-full bg-white/20">
              <X size={22} color="#fff" />
            </Pressable>
          </View>
        </Modal>
      ) : null}
    </Screen>
  );
}

function IfApprove({ e, credit }: { e: ExpenseDTO; credit?: LeaseCreditDTO }) {
  const first = e.tenant.name.split(" ")[0];
  const capped = credit && credit.capPaise > 0 && e.amountPaise + credit.remainingPaise > credit.capPaise;
  return (
    <View className="rounded-card bg-accent px-4 py-3.5">
      <View className="flex-row items-center justify-between gap-3">
        <Text className="font-jk-800 text-[16px] text-fg">If you approve</Text>
        <Text className="font-jk-800 text-[18px] text-accent-fg">-{formatINR(e.amountPaise)}</Text>
      </View>
      <Text className="mt-1 font-jk-500 text-[14px] leading-[20px] text-accent-fg">
        {capped
          ? `Taken off ${first}'s rent as credit, up to ${formatINR(credit.capPaise)} an invoice. The rest carries to the next months.`
          : `Taken off ${first}'s next rent invoice as rent credit.`}
      </Text>
    </View>
  );
}

function doneText(e: ExpenseDTO) {
  const when = e.reviewedAt ? ` on ${shortDate(e.reviewedAt)}` : "";
  const note = e.reviewNote ? ` "${e.reviewNote}"` : "";
  switch (e.status) {
    case "APPROVED":
      return e.autoApproved ? `Approved automatically${when}: there was no answer in 7 days.` : `You approved ${formatINR(e.approvedPaise)}${when}. It comes off the rent.`;
    case "PARTLY_APPROVED":
      return `You approved ${formatINR(e.approvedPaise)} of ${formatINR(e.amountPaise)}${when}.${note}`;
    case "REJECTED":
      return `You rejected this bill${when}.${note}`;
    case "DISPUTED":
      return `You asked HomeLedger to decide${when}. You'll get a notification with the outcome.`;
    case "WITHDRAWN":
      return "The tenant withdrew this bill.";
    default:
      return EXPENSE_UI[e.status].label;
  }
}

type ReviewInput = { decision: "partly"; amountPaise: number; note: string } | { decision: "reject" | "dispute"; note: string };

function AskSheet({ ask, e, busy, error, onClose, onSend }: { ask: Decision | null; e: ExpenseDTO; busy: boolean; error?: string; onClose: () => void; onSend: (input: ReviewInput) => void }) {
  const p = usePalette();
  const [note, setNote] = useState("");
  const [amount, setAmount] = useState<number | null>(null);
  const a = ask ? ASKS[ask] : null;
  const amountOk = ask !== "partly" || (!!amount && amount < e.amountPaise);
  const ok = !!a && note.trim().length >= a.min && amountOk;
  function send() {
    if (!ask) return;
    if (ask === "partly") onSend({ decision: "partly", amountPaise: amount ?? 0, note: note.trim() });
    else onSend({ decision: ask, note: note.trim() });
  }
  return (
    <Modal
      visible={!!ask}
      transparent
      animationType="slide"
      onRequestClose={onClose}
      onShow={() => {
        setNote("");
        setAmount(null);
      }}
    >
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} className="flex-1">
        <Pressable className="flex-1 bg-black/50" onPress={onClose} accessibilityLabel="Close" />
        <View className="gap-4 rounded-t-[28px] bg-bg px-5 pb-8 pt-5">
          <View className="h-1.5 w-12 self-center rounded-full bg-border" />
          <View>
            <Text className="font-jk-800 text-[20px] text-fg">{a?.title}</Text>
            <Text className="mt-1 font-jk-500 text-[14px] leading-[20px] text-muted">{a?.sub(e.tenant.name.split(" ")[0])}</Text>
          </View>
          {ask === "partly" ? (
            <View className="gap-1.5">
              <MoneyInput paise={amount} onChange={setAmount} placeholder={`Less than ${formatINR(e.amountPaise)}`} error={!!amount && !amountOk} />
              {!!amount && !amountOk ? <Text className="font-jk-600 text-[13px] text-bad">Use Approve for the full amount.</Text> : null}
            </View>
          ) : null}
          <TextInput
            value={note}
            onChangeText={setNote}
            placeholder={a?.hint}
            placeholderTextColor={p.muted}
            multiline
            maxLength={ask === "dispute" ? 2000 : 500}
            accessibilityLabel="Reason"
            className="min-h-24 rounded-field border border-input bg-card px-4 py-3 font-jk-500 text-[15px] text-fg"
            style={{ textAlignVertical: "top" }}
          />
          {error ? <Banner tone="bad">{error}</Banner> : null}
          <View className="flex-row gap-3">
            <Button variant="secondary" title="Cancel" onPress={onClose} className="flex-1" />
            <Button title={a?.button ?? "Send"} disabled={!ok} loading={busy} onPress={send} className="flex-[1.6]" />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View className="flex-row items-center justify-between gap-4">
      <Text className="font-jk-500 text-[15px] text-muted">{label}</Text>
      <Text className="flex-1 text-right font-jk-700 text-[15px] text-fg" numberOfLines={1}>
        {children}
      </Text>
    </View>
  );
}
