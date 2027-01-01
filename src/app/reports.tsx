import { CalendarDays, FileSpreadsheet, FileText, IndianRupee, Receipt, Wallet, type LucideIcon } from "lucide-react-native";
import { useState } from "react";
import { RefreshControl, ScrollView, Text, View } from "react-native";
import { fyLabel, formatINR, type OwnerIncomeRow } from "@/contracts";
import { BackHeader } from "@/components/back-header";
import { Chip, Segmented } from "@/components/form";
import { ProfitBody } from "@/components/profit-report";
import { Skeleton } from "@/components/skeleton";
import { Banner, Button, Card, Screen } from "@/components/ui";
import { saveDocument } from "@/lib/files";
import { useProperties } from "@/lib/queries";
import { currentFy, incomeQuery, useIncomeReport } from "@/lib/rent";
import { usePalette } from "@/theme/colors";

const longDate = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/** The owner's income statement per property and financial year, with CSV and PDF to share with a CA. */
export default function Reports() {
  const now = currentFy();
  const [fy, setFy] = useState(now);
  const [propertyId, setPropertyId] = useState("");
  const [view, setView] = useState<"profit" | "income">("profit");
  const properties = useProperties().data?.items ?? [];
  const q = useIncomeReport(fy, propertyId, view === "income");
  const r = q.data;
  const [busy, setBusy] = useState<"csv" | "pdf" | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);

  async function download(kind: "csv" | "pdf") {
    setBusy(kind);
    setFileError(null);
    try {
      await saveDocument(`/reports/income?${incomeQuery(fy, propertyId)}&format=${kind}`, kind === "pdf" ? `income-statement-FY${fy}.pdf` : `income-FY${fy}.csv`, kind);
    } catch (e) {
      setFileError((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <Screen>
      <BackHeader title="Reports and tax" />
      <ScrollView contentContainerClassName="gap-4 px-5 pb-8" refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => void q.refetch()} />}>
        <Segmented
          options={[
            ["profit", "Profit"],
            ["income", "Income statement"],
          ]}
          value={view}
          onChange={setView}
        />
        <Text className="font-jk-500 text-[14px] leading-[21px] text-muted">
          {view === "profit"
            ? "Rent you received against what you spent on your homes (property tax, society fees, repairs...) for a financial year (April to March)."
            : `Rent billed and received per home for a financial year (April to March), with repair credits, late fees, deposit deductions and vacant days. Handy for your ITR and your CA.`}
        </Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2">
          {[now, now - 1, now - 2].map((y) => (
            <Chip key={y} text={fyLabel(y)} on={fy === y} onPress={() => setFy(y)} />
          ))}
        </ScrollView>
        {properties.length > 1 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2">
            <Chip text="All homes" on={!propertyId} onPress={() => setPropertyId("")} />
            {properties.map((x) => (
              <Chip key={x.id} text={x.title} on={propertyId === x.id} onPress={() => setPropertyId(x.id)} />
            ))}
          </ScrollView>
        ) : null}

        {view === "profit" ? <ProfitBody fy={fy} propertyId={propertyId} /> : null}
        {view === "income" && q.error ? <Banner tone="bad">{q.error.message}</Banner> : null}
        {view === "profit" ? null : !r ? (
          q.isLoading ? (
            <Skeleton className="h-96 rounded-card" />
          ) : null
        ) : (
          <>
            <View className="flex-row flex-wrap gap-3">
              <Stat icon={IndianRupee} label="Received" value={formatINR(r.totals.receivedPaise)} sub={r.fyLabel} tone="good" />
              <Stat icon={Receipt} label="Billed" value={formatINR(r.totals.rentBilledPaise + r.totals.maintenanceBilledPaise + r.totals.utilitiesBilledPaise + r.totals.lateFeesPaise)} sub={`Rent ${formatINR(r.totals.rentBilledPaise)}`} />
              <Stat icon={Wallet} label="Outstanding" value={formatINR(r.totals.outstandingPaise)} sub="Unpaid this year" tone={r.totals.outstandingPaise ? "bad" : undefined} />
              <Stat icon={CalendarDays} label="Vacant days" value={String(r.totals.vacantDays)} sub={`${r.totals.occupiedDays} let days so far`} />
            </View>

            <View className="mt-1 flex-row items-baseline justify-between">
              <Text className="ml-1 font-jk-800 text-[17px] text-fg">By home</Text>
              <Text className="font-jk-600 text-[12px] text-muted">
                {longDate(r.from)} to {longDate(r.to)}
              </Text>
            </View>
            {r.rows.length ? r.rows.map((x) => <PropertyCard key={x.propertyId} row={x} />) : <Banner>No homes yet.</Banner>}
            {r.rows.length > 1 ? <PropertyCard row={{ ...r.totals, propertyId: "total", title: "All homes" }} total /> : null}

            {fileError ? <Banner tone="bad">{fileError}</Banner> : null}
            <View className="flex-row gap-3">
              <Button variant="secondary" size="sm" icon={FileSpreadsheet} title="CSV" loading={busy === "csv"} disabled={!!busy} onPress={() => download("csv")} className="shrink grow" />
              <Button size="sm" icon={FileText} title="PDF statement" loading={busy === "pdf"} disabled={!!busy} onPress={() => download("pdf")} className="shrink grow" />
            </View>
            <Text className="mx-1 font-jk-500 text-[12px] leading-[18px] text-muted">
              Deposits are not income and are left out. Your tenants download monthly rent receipts and an annual rent statement for HRA from their app. Your verified PAN
              prints on them when the yearly rent is over ₹1 lakh. Not tax advice.
            </Text>
          </>
        )}
      </ScrollView>
    </Screen>
  );
}

function Stat({ icon: Icon, label, value, sub, tone }: { icon: LucideIcon; label: string; value: string; sub: string; tone?: "good" | "bad" }) {
  const p = usePalette();
  return (
    <Card className="min-w-[46%] grow basis-[46%] gap-1.5 p-4">
      <View className={`h-9 w-9 items-center justify-center rounded-xl ${tone === "good" ? "bg-good-bg" : tone === "bad" ? "bg-bad-bg" : "bg-accent"}`}>
        <Icon size={18} color={tone === "good" ? p.good : tone === "bad" ? p.bad : p.accentFg} />
      </View>
      <Text className="font-jk-600 text-[13px] text-muted">{label}</Text>
      <Text className="font-jk-800 text-[19px] text-fg" numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <Text className="font-jk-500 text-[12px] text-muted" numberOfLines={1}>
        {sub}
      </Text>
    </Card>
  );
}

function PropertyCard({ row: x, total }: { row: OwnerIncomeRow; total?: boolean }) {
  const lines: [string, number][] = [
    ["Rent billed", x.rentBilledPaise],
    ["Maintenance", x.maintenanceBilledPaise],
    ["Utility bills", x.utilitiesBilledPaise],
    ["Late fees", x.lateFeesPaise],
    ["Repair credits", x.creditsPaise],
    ["Deposit kept", x.depositDeductionsPaise],
    ["Outstanding", x.outstandingPaise],
  ];
  return (
    <Card className={`gap-3 ${total ? "border-primary/40" : "border-border"}`}>
      <View className="flex-row items-center justify-between gap-3">
        <Text className="flex-1 font-jk-800 text-[16px] text-fg" numberOfLines={1}>
          {x.title}
        </Text>
        <Text className="font-jk-800 text-[16px] text-good">{formatINR(x.receivedPaise)}</Text>
      </View>
      <Text className="-mt-2 font-jk-500 text-[12px] text-muted">
        Received · {x.occupiedDays} let / {x.vacantDays} vacant days
      </Text>
      <View className="flex-row flex-wrap gap-y-2.5">
        {lines.map(([k, v]) => (
          <View key={k} className="w-1/2 gap-0.5 pr-2">
            <Text className="font-jk-600 text-[12px] text-muted">{k}</Text>
            <Text className="font-jk-700 text-[14px] text-fg">{formatINR(v)}</Text>
          </View>
        ))}
      </View>
    </Card>
  );
}
