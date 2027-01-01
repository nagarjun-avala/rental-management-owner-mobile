import { FileSpreadsheet, FileText, Plus } from "lucide-react-native";
import { router } from "expo-router";
import { useState } from "react";
import { Text, View } from "react-native";
import { formatINR, OWNER_EXPENSE_CATEGORIES, OWNER_EXPENSE_LABELS } from "@/contracts";
import { Skeleton } from "@/components/skeleton";
import { Banner, Button, Card } from "@/components/ui";
import { useProfitReport } from "@/lib/expenses";
import { saveDocument } from "@/lib/files";
import { incomeQuery } from "@/lib/rent";

const signed = (p: number) => (p < 0 ? `−${formatINR(-p)}` : formatINR(p));
const monthLabel = (m: string) => new Date(`${m}-01T00:00:00Z`).toLocaleDateString("en-IN", { month: "short", timeZone: "UTC" });

/** Profit report body: income against the owner's expenses per home and month, with a rough house-property tax view. */
export function ProfitBody({ fy, propertyId }: { fy: number; propertyId: string }) {
  const q = useProfitReport(fy, propertyId);
  const r = q.data;
  const [busy, setBusy] = useState<"csv" | "pdf" | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);

  async function download(kind: "csv" | "pdf") {
    setBusy(kind);
    setFileError(null);
    try {
      await saveDocument(`/reports/profit?${incomeQuery(fy, propertyId)}&format=${kind}`, kind === "pdf" ? `profit-report-FY${fy}.pdf` : `profit-FY${fy}.csv`, kind);
    } catch (e) {
      setFileError((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  if (q.error) return <Banner tone="bad">{q.error.message}</Banner>;
  if (!r) return q.isLoading ? <Skeleton className="h-96 rounded-card" /> : null;
  const loss = r.totals.profitPaise < 0;
  const peak = Math.max(1, ...r.months.map((m) => Math.max(m.incomePaise, m.expensesPaise)));
  const cats = OWNER_EXPENSE_CATEGORIES.filter((c) => r.totals.byCategory[c]);
  const tax: [string, string, boolean][] = [
    ["Rent received", formatINR(r.taxView.rentReceivedPaise), false],
    ["Less property tax paid", `−${formatINR(r.taxView.propertyTaxPaise)}`, false],
    ["Net annual value", formatINR(r.taxView.netAnnualValuePaise), true],
    ["Less 30% standard deduction", `−${formatINR(r.taxView.standardDeductionPaise)}`, false],
    ["Less home loan interest", `−${formatINR(r.taxView.loanInterestPaise)}`, false],
    ["Income from house property", signed(r.taxView.incomeFromHousePropertyPaise), true],
  ];

  return (
    <>
      <Card className={`gap-1 ${loss ? "border-bad/40" : "border-good/40"}`}>
        <Text className="font-jk-600 text-[13px] text-muted">{loss ? "Loss" : "Profit"} in {r.fyLabel}</Text>
        <Text className={`font-jk-800 text-[30px] ${loss ? "text-bad" : "text-good"}`}>{signed(r.totals.profitPaise)}</Text>
        <View className="mt-2 flex-row gap-3">
          <View className="flex-1 gap-0.5">
            <Text className="font-jk-600 text-[12px] text-muted">Income</Text>
            <Text className="font-jk-800 text-[16px] text-fg">{formatINR(r.totals.incomePaise)}</Text>
          </View>
          <View className="flex-1 gap-0.5">
            <Text className="font-jk-600 text-[12px] text-muted">Expenses</Text>
            <Text className="font-jk-800 text-[16px] text-fg">{formatINR(r.totals.expensesPaise)}</Text>
          </View>
        </View>
      </Card>
      <Button variant="secondary" size="sm" icon={Plus} title="Add or edit expenses" onPress={() => router.push("/expenses")} />

      <Text className="ml-1 mt-1 font-jk-800 text-[17px] text-fg">By month</Text>
      <Card className="gap-2.5">
        <View className="flex-row gap-4">
          <View className="flex-row items-center gap-1.5"><View className="h-2.5 w-2.5 rounded-sm bg-primary" /><Text className="font-jk-600 text-[12px] text-muted">Income</Text></View>
          <View className="flex-row items-center gap-1.5"><View className="h-2.5 w-2.5 rounded-sm bg-warn" /><Text className="font-jk-600 text-[12px] text-muted">Expenses</Text></View>
        </View>
        {r.months.map((m) => (
          <View key={m.month} className="flex-row items-center gap-3">
            <Text className="w-9 font-jk-600 text-[12px] text-muted">{monthLabel(m.month)}</Text>
            <View className="flex-1 gap-1">
              <View className="h-1.5 rounded-full bg-primary" style={{ width: `${(m.incomePaise / peak) * 100}%` }} />
              <View className="h-1.5 rounded-full bg-warn" style={{ width: `${(m.expensesPaise / peak) * 100}%` }} />
            </View>
            <Text className={`w-[84px] text-right font-jk-700 text-[12px] ${m.profitPaise < 0 ? "text-bad" : "text-fg"}`}>{signed(m.profitPaise)}</Text>
          </View>
        ))}
      </Card>

      <Text className="ml-1 mt-1 font-jk-800 text-[17px] text-fg">By home</Text>
      {r.rows.length ? (
        <Card flush>
          {r.rows.map((x, i) => (
            <View key={x.propertyId} className={`gap-1 border-border px-4 py-3.5 ${i ? "border-t" : ""}`}>
              <View className="flex-row items-center justify-between gap-3">
                <Text className="flex-1 font-jk-700 text-[15px] text-fg" numberOfLines={1}>{x.title}</Text>
                <Text className={`font-jk-800 text-[15px] ${x.profitPaise < 0 ? "text-bad" : "text-good"}`}>{signed(x.profitPaise)}</Text>
              </View>
              <Text className="font-jk-500 text-[12px] text-muted">Income {formatINR(x.incomePaise)} · Expenses {formatINR(x.expensesPaise)}</Text>
            </View>
          ))}
        </Card>
      ) : (
        <Banner>No homes yet.</Banner>
      )}

      {cats.length ? (
        <Card className="gap-2">
          <Text className="font-jk-800 text-[15px] text-fg">Expenses by type</Text>
          {cats.map((c) => (
            <View key={c} className="flex-row justify-between">
              <Text className="font-jk-500 text-[13px] text-muted">{OWNER_EXPENSE_LABELS[c]}</Text>
              <Text className="font-jk-700 text-[13px] text-fg">{formatINR(r.totals.byCategory[c] ?? 0)}</Text>
            </View>
          ))}
        </Card>
      ) : null}

      <Card className="gap-2">
        <Text className="font-jk-800 text-[15px] text-fg">Income from house property</Text>
        <Text className="font-jk-500 text-[12px] text-muted">A rough guide for a let-out home in your ITR. Check with your CA.</Text>
        {tax.map(([k, v, strong]) => (
          <View key={k} className="flex-row justify-between">
            <Text className={`text-[13px] ${strong ? "font-jk-700 text-fg" : "font-jk-500 text-muted"}`}>{k}</Text>
            <Text className={`text-[13px] ${strong ? "font-jk-800 text-fg" : "font-jk-700 text-fg"}`}>{v}</Text>
          </View>
        ))}
      </Card>

      {fileError ? <Banner tone="bad">{fileError}</Banner> : null}
      <View className="flex-row gap-3">
        <Button variant="secondary" size="sm" icon={FileSpreadsheet} title="CSV" loading={busy === "csv"} disabled={!!busy} onPress={() => download("csv")} className="shrink grow" />
        <Button size="sm" icon={FileText} title="PDF report" loading={busy === "pdf"} disabled={!!busy} onPress={() => download("pdf")} className="shrink grow" />
      </View>
      <Text className="mx-1 font-jk-500 text-[12px] leading-[18px] text-muted">
        Income is rent-invoice payments received plus deposit deductions kept; deposits are not income. The 30% deduction covers repairs and upkeep. Not tax advice.
      </Text>
    </>
  );
}
