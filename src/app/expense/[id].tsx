import { router, useLocalSearchParams } from "expo-router";
import { Trash2 } from "lucide-react-native";
import { useState } from "react";
import { Alert, KeyboardAvoidingView, Platform, ScrollView, Text, View } from "react-native";
import { formatINR, OWNER_EXPENSE_CATEGORIES, OWNER_EXPENSE_HINTS, OWNER_EXPENSE_LABELS, type OwnerExpenseCategory, type OwnerExpenseDTO } from "@/contracts";
import { BackHeader } from "@/components/back-header";
import { DateField } from "@/components/date-field";
import { Chip, Field, Input, MoneyInput } from "@/components/form";
import { Loading } from "@/components/loading";
import { Banner, Button, Screen } from "@/components/ui";
import { useDeleteExpense, useOwnerExpenses, useSaveExpense } from "@/lib/expenses";
import { useProperties } from "@/lib/queries";
import { currentFy } from "@/lib/rent";

const todayIST = () => new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);
const done = () => (router.canGoBack() ? router.back() : router.replace("/expenses"));

/** Add an expense (id "new", optional ?propertyId) or edit one (?fy says which year's list holds it). */
export default function ExpenseScreen() {
  const { id, fy, propertyId } = useLocalSearchParams<{ id: string; fy?: string; propertyId?: string }>();
  const isNew = id === "new";
  const list = useOwnerExpenses(Number(fy) || currentFy(), "");
  const properties = useProperties();
  if (isNew) return properties.data ? <ExpenseForm properties={properties.data.items} defaultPropertyId={propertyId} /> : <Loading error={properties.error?.message} />;
  const e = list.data?.items.find((x) => x.id === id);
  if (!e) return <Loading error={list.error?.message ?? (list.data ? "This expense isn't in your list any more." : undefined)} />;
  return <ExpenseForm properties={properties.data?.items ?? []} expense={e} />;
}

function ExpenseForm({ properties, expense, defaultPropertyId }: { properties: { id: string; title: string }[]; expense?: OwnerExpenseDTO; defaultPropertyId?: string }) {
  const [propertyId, setPropertyId] = useState(expense?.propertyId ?? defaultPropertyId ?? properties[0]?.id ?? "");
  const [category, setCategory] = useState<OwnerExpenseCategory>(expense?.category ?? "PROPERTY_TAX");
  const [paise, setPaise] = useState<number | null>(expense?.amountPaise ?? null);
  const [spentOn, setSpentOn] = useState(expense?.spentOn ?? todayIST());
  const [note, setNote] = useState(expense?.note ?? "");
  const [error, setError] = useState<string | null>(null);
  const save = useSaveExpense(done);
  const remove = useDeleteExpense(done);

  function submit() {
    if (!propertyId) return setError("Pick a home");
    if (!paise) return setError("Enter the amount");
    if (category === "OTHER" && !note.trim()) return setError("Say what the expense was for");
    setError(null);
    const body = { category, amountPaise: paise, spentOn, note: note.trim() || null };
    save.mutate(expense ? { id: expense.id, body } : { body: { ...body, propertyId } });
  }
  function confirmDelete() {
    if (!expense) return;
    Alert.alert("Delete this expense?", `${expense.label} · ${formatINR(expense.amountPaise)}`, [
      { text: "Keep it", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => remove.mutate(expense.id) },
    ]);
  }

  return (
    <Screen edges={["top", "bottom"]}>
      <BackHeader title={expense ? "Edit expense" : "Add an expense"} fallback="/expenses" />
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} className="flex-1">
        <ScrollView contentContainerClassName="gap-5 px-5 pb-8" keyboardShouldPersistTaps="handled">
          <Text className="font-jk-500 text-[15px] leading-[22px] text-muted">
            {expense ? expense.propertyTitle : "Money you spent on a home. Only you see it; it goes into your profit report."}
          </Text>
          {!expense && properties.length > 1 ? (
            <Field label="Home">
              <View className="flex-row flex-wrap gap-2">
                {properties.map((x) => (
                  <Chip key={x.id} text={x.title} on={propertyId === x.id} onPress={() => setPropertyId(x.id)} />
                ))}
              </View>
            </Field>
          ) : null}
          <Field label="Type" hint={OWNER_EXPENSE_HINTS[category]}>
            <View className="flex-row flex-wrap gap-2">
              {OWNER_EXPENSE_CATEGORIES.map((c) => (
                <Chip key={c} text={OWNER_EXPENSE_LABELS[c]} on={category === c} onPress={() => setCategory(c)} />
              ))}
            </View>
          </Field>
          <Field label="Amount">
            <MoneyInput paise={paise} onChange={setPaise} placeholder="12,400" />
          </Field>
          <Field label="Paid on">
            <DateField value={spentOn} onChange={setSpentOn} max={todayIST()} />
          </Field>
          <Field label={category === "OTHER" ? "What it was for" : "Note (optional)"}>
            <Input value={note} onChangeText={setNote} maxLength={200} placeholder={category === "OTHER" ? "e.g. Pest control" : "e.g. Half-year 2, receipt no. 4417"} />
          </Field>
          {error ? <Banner tone="bad">{error}</Banner> : null}
          {save.error ? <Banner tone="bad">{save.error.message}</Banner> : null}
          {remove.error ? <Banner tone="bad">{remove.error.message}</Banner> : null}
          <Button title={expense ? "Save" : paise ? `Add ${formatINR(paise)} expense` : "Add expense"} loading={save.isPending} onPress={submit} />
          {expense ? <Button variant="secondary" icon={Trash2} title="Delete expense" loading={remove.isPending} onPress={confirmDelete} /> : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}
