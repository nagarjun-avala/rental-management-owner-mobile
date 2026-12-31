import { router } from "expo-router";
import { ChartColumn, ChevronLeft, Plus } from "lucide-react-native";
import { useState } from "react";
import { Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { formatINR, fyLabel, OWNER_EXPENSE_CATEGORIES, OWNER_EXPENSE_LABELS } from "@/contracts";
import { dayLabel } from "@/components/date-field";
import { Chip } from "@/components/form";
import { Skeleton } from "@/components/skeleton";
import { Banner, Button, Card, IconButton, Screen } from "@/components/ui";
import { useOwnerExpenses } from "@/lib/expenses";
import { useProperties } from "@/lib/queries";
import { currentFy } from "@/lib/rent";

const back = () => (router.canGoBack() ? router.back() : router.replace("/me"));

/** The owner's own costs per home: property tax, society fees, repairs, insurance, loan interest... */
export default function Expenses() {
  const now = currentFy();
  const [fy, setFy] = useState(now);
  const [propertyId, setPropertyId] = useState("");
  const properties = useProperties().data?.items ?? [];
  const q = useOwnerExpenses(fy, propertyId);
  const r = q.data;
  const cats = r ? OWNER_EXPENSE_CATEGORIES.filter((c) => r.byCategory[c]).sort((a, b) => (r.byCategory[b] ?? 0) - (r.byCategory[a] ?? 0)) : [];
  const add = () => router.push(propertyId ? `/expense/new?propertyId=${propertyId}` : "/expense/new");

  return (
    <Screen edges={["top", "bottom"]}>
      <View className="flex-row items-center gap-3 px-5 pb-3 pt-2">
        <IconButton icon={ChevronLeft} label="Back" onPress={back} />
        <Text className="flex-1 font-jk-800 text-[22px] tracking-tight text-fg">Home expenses</Text>
        {properties.length ? <IconButton icon={Plus} label="Add expense" onPress={add} /> : null}
      </View>
      <ScrollView contentContainerClassName="gap-4 px-5 pb-8" refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => void q.refetch()} />}>
        <Text className="font-jk-500 text-[15px] leading-[22px] text-muted">
          Property tax, society fees, repairs, insurance, loan interest and more. Only you see these; they go into your profit report.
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

        {q.error ? <Banner tone="bad">{q.error.message}</Banner> : null}
        {!r ? (
          q.isLoading ? <Skeleton className="h-72 rounded-card" /> : null
        ) : (
          <>
            <Card className="gap-3">
              <View className="flex-row items-baseline justify-between">
                <Text className="font-jk-600 text-[13px] text-muted">Spent in {r.fyLabel}</Text>
                <Text className="font-jk-600 text-[12px] text-muted">{r.items.length} {r.items.length === 1 ? "entry" : "entries"}</Text>
              </View>
              <Text className="font-jk-800 text-[28px] text-fg">{formatINR(r.totalPaise)}</Text>
              {cats.map((c) => {
                const v = r.byCategory[c] ?? 0;
                return (
                  <View key={c} className="gap-1">
                    <View className="flex-row justify-between">
                      <Text className="font-jk-600 text-[13px] text-muted">{OWNER_EXPENSE_LABELS[c]}</Text>
                      <Text className="font-jk-700 text-[13px] text-fg">{formatINR(v)}</Text>
                    </View>
                    <View className="h-1.5 overflow-hidden rounded-full bg-soft">
                      <View className="h-full rounded-full bg-primary" style={{ width: `${Math.max(2, (v / r.totalPaise) * 100)}%` }} />
                    </View>
                  </View>
                );
              })}
            </Card>

            {!properties.length ? (
              <Banner>Add a home first, then record its expenses here.</Banner>
            ) : r.items.length ? (
              <Card flush>
                {r.items.map((e, i) => (
                  <Pressable
                    key={e.id}
                    accessibilityRole="button"
                    accessibilityLabel={`${e.label}, ${formatINR(e.amountPaise)}`}
                    onPress={() => router.push(`/expense/${e.id}?fy=${fy}`)}
                    className={`flex-row items-center gap-3 border-border px-4 py-3.5 active:opacity-80 ${i ? "border-t" : ""}`}
                  >
                    <View className="flex-1">
                      <Text className="font-jk-700 text-[15px] text-fg" numberOfLines={1}>
                        {e.label}
                      </Text>
                      <Text className="font-jk-500 text-[13px] text-muted" numberOfLines={1}>
                        {dayLabel(e.spentOn)} · {e.propertyTitle}
                      </Text>
                    </View>
                    <Text className="font-jk-800 text-[15px] text-fg">{formatINR(e.amountPaise)}</Text>
                  </Pressable>
                ))}
              </Card>
            ) : (
              <Banner>No expenses for {r.fyLabel} yet.</Banner>
            )}
            {properties.length ? <Button title="Add expense" icon={Plus} onPress={add} /> : null}
            <Button variant="secondary" title="See profit report" icon={ChartColumn} onPress={() => router.push("/reports")} />
            <Text className="mx-1 font-jk-500 text-[12px] leading-[18px] text-muted">
              For home loan interest, record only the interest part of your EMIs (your bank&apos;s interest certificate shows it). Not tax advice.
            </Text>
          </>
        )}
      </ScrollView>
    </Screen>
  );
}
