import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from "react-native";
import { formatINR, UTILITY_KINDS, UTILITY_LABELS, type UtilityKind } from "@/contracts";
import { BackHeader } from "@/components/back-header";
import { Chip, Field, Input, MoneyInput } from "@/components/form";
import { Loading } from "@/components/loading";
import { Banner, Button, Screen } from "@/components/ui";
import { shortDate } from "@/lib/format";
import { useLeases } from "@/lib/queries";
import { useLeaseInvoices } from "@/lib/rent";
import { takesBills, useAddBill } from "@/lib/utilities";

const NEXT = "next";
const monthYear = (ymd: string) => new Date(`${ymd}T00:00:00Z`).toLocaleDateString("en-IN", { month: "short", year: "numeric", timeZone: "UTC" });

/** Owner adds an electricity, water, society or other bill to a tenant's rent invoice, or to the next one. */
export default function AddBill() {
  const { leaseId } = useLocalSearchParams<{ leaseId: string }>();
  const leases = useLeases();
  const invoices = useLeaseInvoices(leaseId);
  const l = leases.data?.items.find((x) => x.id === leaseId);
  const [kind, setKind] = useState<UtilityKind>("ELECTRICITY");
  const [paise, setPaise] = useState<number | null>(null);
  const [note, setNote] = useState("");
  const [target, setTarget] = useState<string>(NEXT);
  const [error, setError] = useState<string | null>(null);
  const add = useAddBill(() => (router.canGoBack() ? router.back() : router.replace(`/tenant/${leaseId}`)));

  if (!l) return <Loading error={leases.error?.message ?? (leases.data ? "This lease isn't in your list any more." : undefined)} />;
  const open = (invoices.data?.items ?? []).filter(takesBills).sort((a, b) => a.dueDate.localeCompare(b.dueDate));

  function submit() {
    if (!paise) return setError("Enter the bill amount");
    if (kind === "OTHER" && !note.trim()) return setError("Say what the bill is for");
    setError(null);
    add.mutate({ leaseId, invoiceId: target === NEXT ? null : target, kind, amountPaise: paise, note: note.trim() || null });
  }

  return (
    <Screen edges={["top", "bottom"]}>
      <BackHeader title="Add a bill" fallback={`/tenant/${leaseId}`} />
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} className="flex-1">
        <ScrollView contentContainerClassName="gap-5 px-5 pb-8" keyboardShouldPersistTaps="handled">
          <Text className="font-jk-500 text-[15px] leading-[22px] text-muted">
            {l.tenant.name} · {l.property.title}. Bills you pay and pass on: {l.tenant.name.split(" ")[0]} pays them with the rent.
          </Text>

          <Field label="Bill">
            <View className="flex-row flex-wrap gap-2">
              {UTILITY_KINDS.map((k) => (
                <Chip key={k} text={UTILITY_LABELS[k]} on={kind === k} onPress={() => setKind(k)} />
              ))}
            </View>
          </Field>

          <Field label="Amount">
            <MoneyInput paise={paise} onChange={setPaise} placeholder="1,850" />
          </Field>

          <Field label={kind === "OTHER" ? "What it's for" : "Note (optional)"}>
            <Input value={note} onChangeText={setNote} maxLength={120} placeholder={kind === "OTHER" ? "e.g. Internet, December" : "e.g. 1 to 30 Nov, 212 units"} />
          </Field>

          <Field label="Add to">
            <View className="flex-row flex-wrap gap-2">
              <Chip text="Next rent invoice" on={target === NEXT} onPress={() => setTarget(NEXT)} />
              {open.map((i) => (
                <Chip key={i.id} text={`${monthYear(i.periodStart)} · due ${shortDate(i.dueDate)}`} on={target === i.id} onPress={() => setTarget(i.id)} />
              ))}
            </View>
            <Text className="font-jk-500 text-[13px] text-muted">
              {open.length ? "An unpaid invoice can take bills until its due date." : "No unpaid invoice is open right now, so it goes on the next one."}
            </Text>
          </Field>

          {error ? <Banner tone="bad">{error}</Banner> : null}
          {add.error ? <Banner tone="bad">{add.error.message}</Banner> : null}
          <Button title={paise ? `Add ${formatINR(paise)} bill` : "Add bill"} loading={add.isPending} onPress={submit} />
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}
