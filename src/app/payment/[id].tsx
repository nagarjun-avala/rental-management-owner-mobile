import { Image } from "expo-image";
import { router, useLocalSearchParams } from "expo-router";
import { Check, ChevronLeft, CircleAlert, FileText, X } from "lucide-react-native";
import { useState, type ReactNode } from "react";
import { Linking, Modal, Platform, Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { formatINR, type InvoiceDTO, type PaymentDTO } from "@/contracts";
import { Avatar } from "@/components/avatar";
import { Loading } from "@/components/loading";
import { Pill } from "@/components/pill";
import { RejectSheet } from "@/components/reject-sheet";
import { Skeleton } from "@/components/skeleton";
import { Banner, Button, Card, IconButton, Screen } from "@/components/ui";
import { reachableUrl } from "@/lib/config";
import { groupRef, methodLabel, useInvoice, usePaymentDecision, usePaymentProof, useRentUpi } from "@/lib/rent";
import { usePalette } from "@/theme/colors";

const when = (iso: string) => {
  const d = new Date(iso);
  return `${d.toLocaleDateString("en-IN", { day: "numeric", month: "short" })}, ${d.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true })}`;
};
const monthOf = (ymd: string) => new Date(`${ymd}T00:00:00Z`).toLocaleDateString("en-IN", { month: "long", timeZone: "UTC" });
const MONO = Platform.select({ ios: "Menlo", default: "monospace" });
const back = () => (router.canGoBack() ? router.back() : router.replace("/rent"));

export default function ConfirmPayment() {
  const { id, invoiceId } = useLocalSearchParams<{ id: string; invoiceId: string }>();
  const invoice = useInvoice(invoiceId);
  const pay = invoice.data?.payments.find((x) => x.id === id);

  if (!invoice.data) return <Loading error={invoice.error?.message ?? (!invoiceId ? "This payment link is missing its invoice." : undefined)} />;
  if (!pay) return <Loading error="This payment isn't on the invoice any more." />;
  return <Body i={invoice.data} pay={pay} />;
}

function Body({ i, pay }: { i: InvoiceDTO; pay: PaymentDTO }) {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const upi = useRentUpi();
  const decide = usePaymentDecision();
  const [rejecting, setRejecting] = useState(false);
  const waiting = pay.status === "PENDING_CONFIRMATION";
  const first = i.tenant.name.split(" ")[0];
  const ref = pay.reference ? groupRef(pay.reference) : null;
  const tail = pay.reference ? `…${pay.reference.slice(-4)}` : null;
  const method = pay.method === "UPI" && upi.data?.upiId ? `UPI to ${upi.data.upiId}` : methodLabel(pay.method).replace(/^./, (c) => c.toUpperCase());
  const what = i.kind === "DEPOSIT" ? "Deposit" : `${monthOf(i.periodStart)} rent`;

  return (
    <Screen edges={["top"]}>
      <View className="flex-row items-center gap-3 px-5 pb-3 pt-2">
        <IconButton icon={ChevronLeft} label="Back" onPress={back} />
        <Text className="flex-1 font-jk-800 text-[22px] tracking-tight text-fg">{waiting ? "Confirm payment" : "Payment"}</Text>
      </View>
      <ScrollView contentContainerClassName="gap-4 px-5 pb-8">
        {!waiting ? <Banner tone={pay.status === "REJECTED" ? "bad" : "info"}>{doneText(pay)}</Banner> : null}
        <Card>
          <View className="flex-row items-center gap-3 border-b border-border pb-4">
            <Avatar name={i.tenant.name} size={50} />
            <View className="flex-1">
              <Text className="font-jk-700 text-[16px] text-fg" numberOfLines={1}>
                {i.tenant.name}
              </Text>
              <Text className="font-jk-500 text-[13px] text-muted" numberOfLines={2}>
                {i.property.title} · {what}
              </Text>
            </View>
            <Text className="font-jk-800 text-[22px] tracking-tight text-fg">{formatINR(pay.amountPaise)}</Text>
          </View>
          <View className="gap-3 pt-4">
            {pay.paidAt ? <Row label="Paid on">{when(pay.paidAt)}</Row> : null}
            <Row label="Method">{method}</Row>
            {ref ? (
              <Row label={pay.method === "UPI" ? "UTR" : "Reference"}>
                <Text selectable style={{ fontFamily: MONO, fontWeight: "700" }} className="text-[15px] tracking-wider text-fg">
                  {ref}
                </Text>
              </Row>
            ) : null}
            <Row label="Invoice">
              {i.number} · {formatINR(i.totalPaise)}
            </Row>
            {i.paidPaise > 0 && i.status !== "PAID" ? <Row label="Paid before">{formatINR(i.paidPaise)}</Row> : null}
          </View>
        </Card>

        {pay.hasProof ? <Proof id={pay.id} /> : <Banner>{first} didn&apos;t attach a screenshot. Check your bank app for the amount and date.</Banner>}

        {waiting ? (
          <Card className="flex-row gap-3">
            <CircleAlert size={20} color={p.warn} />
            <Text className="flex-1 font-jk-500 text-[14px] leading-[20px] text-muted">
              Check your bank app for {tail ? <Text className="font-jk-800 text-fg">{pay.method === "UPI" ? `UTR ${tail}` : tail}</Text> : "this payment"} before confirming.
              Confirming marks the invoice paid and counts toward {first}&apos;s payment reliability.
            </Text>
          </Card>
        ) : null}
        {decide.error && !rejecting ? <Banner tone="bad">{decide.error.message}</Banner> : null}
      </ScrollView>

      {waiting ? (
        <View className="flex-row gap-3 border-t border-border bg-bg px-5 pt-3" style={{ paddingBottom: Math.max(insets.bottom, 12) }}>
          <Pressable
            accessibilityRole="button"
            onPress={() => setRejecting(true)}
            disabled={decide.isPending}
            className="h-14 shrink grow items-center justify-center rounded-2xl border border-border bg-card px-5 active:opacity-85"
          >
            <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} className="font-jk-700 text-[16px] text-bad">
              Not received
            </Text>
          </Pressable>
          <Button
            icon={Check}
            title="It's in my bank"
            loading={decide.isPending && decide.variables?.action === "confirm"}
            onPress={() => decide.mutate({ id: pay.id, action: "confirm" }, { onSuccess: back })}
            className="shrink grow"
          />
        </View>
      ) : null}
      <RejectSheet
        open={rejecting}
        tenant={first}
        busy={decide.isPending}
        error={decide.error?.message}
        onClose={() => setRejecting(false)}
        onReject={(reason) =>
          decide.mutate(
            { id: pay.id, action: "reject", reason },
            {
              onSuccess: () => {
                setRejecting(false);
                back();
              },
            },
          )
        }
      />
    </Screen>
  );
}

function doneText(pay: PaymentDTO) {
  if (pay.status === "REJECTED") return `You marked this as not received${pay.rejectReason ? `: ${pay.rejectReason}` : "."}`;
  if (pay.status === "CONFIRMED" || pay.status === "CAPTURED") return `Confirmed${pay.confirmedAt ? ` on ${when(pay.confirmedAt)}` : ""}. The invoice counts it as paid.`;
  return "This payment isn't waiting for you.";
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View className="flex-row items-center justify-between gap-4">
      <Text className="font-jk-500 text-[15px] text-muted">{label}</Text>
      {typeof children === "string" || Array.isArray(children) ? (
        <Text className="flex-1 text-right font-jk-700 text-[15px] text-fg" numberOfLines={1}>
          {children}
        </Text>
      ) : (
        children
      )}
    </View>
  );
}

/** The tenant's screenshot (or PDF). The link lasts 5 minutes, so it's fetched when the screen opens. */
function Proof({ id }: { id: string }) {
  const p = usePalette();
  const proof = usePaymentProof(id, true);
  const [zoom, setZoom] = useState(false);
  const pdf = proof.data?.contentType === "application/pdf";
  const url = proof.data ? reachableUrl(proof.data.url) : null;
  return (
    <View className="gap-3">
      <View className="mx-1 flex-row items-center justify-between">
        <Text className="font-jk-800 text-[17px] text-fg">Proof from tenant</Text>
        {url && !pdf ? <Text className="font-jk-600 text-[13px] text-muted">Tap to zoom</Text> : null}
      </View>
      {proof.isLoading ? (
        <Skeleton className="h-72 rounded-card" />
      ) : proof.error || !url ? (
        <Banner tone="bad">{proof.error?.message ?? "Couldn't load the proof."}</Banner>
      ) : pdf ? (
        <Pressable accessibilityRole="link" onPress={() => Linking.openURL(url)}>
          <Card className="flex-row items-center gap-3">
            <View className="h-11 w-11 items-center justify-center rounded-2xl bg-soft">
              <FileText size={20} color={p.fg} />
            </View>
            <Text className="flex-1 font-jk-700 text-[15px] text-fg">Open the PDF</Text>
            <Pill tone="muted">PDF</Pill>
          </Card>
        </Pressable>
      ) : (
        <>
          <Pressable accessibilityRole="imagebutton" accessibilityLabel="Zoom proof" onPress={() => setZoom(true)}>
            <Card flush className="overflow-hidden bg-soft">
              <Image source={{ uri: url }} style={{ width: "100%", height: 320 }} contentFit="contain" />
            </Card>
          </Pressable>
          <Modal visible={zoom} transparent animationType="fade" onRequestClose={() => setZoom(false)}>
            <View className="flex-1 bg-black">
              <Image source={{ uri: url }} style={{ flex: 1 }} contentFit="contain" />
              <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={() => setZoom(false)} className="absolute right-5 top-14 h-11 w-11 items-center justify-center rounded-full bg-white/20">
                <X size={22} color="#fff" />
              </Pressable>
            </View>
          </Modal>
        </>
      )}
    </View>
  );
}
