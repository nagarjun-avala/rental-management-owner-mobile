import { router, useLocalSearchParams } from "expo-router";
import { ChevronLeft, MessageCircle } from "lucide-react-native";
import { useState } from "react";
import { Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { formatINR, label, type EnquiryDTO, type EnquiryStatus } from "@/contracts";
import { Avatar } from "@/components/avatar";
import { ComingSoon } from "@/components/coming-soon";
import { ago, enquiryFacts, ScoreBadge, VerifiedTick } from "@/components/enquiry-bits";
import { PropertyThumb } from "@/components/property-thumb";
import { Skeleton } from "@/components/skeleton";
import { Banner, Button, Card, IconButton, Screen } from "@/components/ui";
import { useListing, useListingEnquiries, useSetEnquiryStatus } from "@/lib/listings";
import { usePalette } from "@/theme/colors";

const FILTERS: { key: EnquiryStatus; text: string }[] = [
  { key: "NEW", text: "New" },
  { key: "SHORTLISTED", text: "Shortlisted" },
  { key: "RESPONDED", text: "Responded" },
  { key: "REJECTED", text: "Declined" },
  { key: "CLOSED", text: "Closed" },
];

export default function Enquiries() {
  const p = usePalette();
  const { listingId } = useLocalSearchParams<{ listingId: string }>();
  const listing = useListing(listingId);
  const list = useListingEnquiries(listingId);
  const decline = useSetEnquiryStatus();
  const [filter, setFilter] = useState<EnquiryStatus>("NEW");
  const [refreshing, setRefreshing] = useState(false);
  const all = list.data?.items ?? [];
  const items = all.filter((e) => e.status === filter);
  const count = (s: EnquiryStatus) => all.filter((e) => e.status === s).length;
  const l = listing.data;

  async function refresh() {
    setRefreshing(true);
    await Promise.all([list.refetch(), listing.refetch()]);
    setRefreshing(false);
  }

  return (
    <Screen edges={["top", "bottom"]}>
      <View className="flex-row items-center gap-3 px-5 pb-3 pt-2">
        <IconButton icon={ChevronLeft} label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace("/homes"))} />
        <Text className="flex-1 font-jk-800 text-[22px] tracking-tight text-fg">Enquiries</Text>
      </View>
      <ScrollView contentContainerClassName="gap-3 px-5 pb-8" refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={p.primary} />}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2 pb-1">
          {FILTERS.map((f) => {
            const n = count(f.key);
            const on = filter === f.key;
            return (
              <Pressable
                key={f.key}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                onPress={() => setFilter(f.key)}
                className={`rounded-full border px-4 py-2.5 ${on ? "border-fg bg-fg" : "border-border bg-card"}`}
              >
                <Text className={`font-jk-700 text-[14px] ${on ? "text-bg" : "text-fg"}`}>{n ? `${f.text} · ${n}` : f.text}</Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {l ? (
          <Pressable onPress={() => router.push(`/listing/${l.id}`)}>
            <Card className="flex-row items-center gap-3 p-3">
              <PropertyThumb id={l.property.id} photos={l.property.photos} width={52} height={52} radius={12} iconSize={20} />
              <View className="flex-1">
                <Text className="font-jk-700 text-[16px] text-fg" numberOfLines={1}>
                  {l.property.title}
                </Text>
                <Text className="font-jk-500 text-[13px] text-muted" numberOfLines={1}>
                  {l.rentPaise ? `${formatINR(l.rentPaise)}/mo` : l.salePricePaise ? formatINR(l.salePricePaise) : label(l.kind)}
                  {l.minScore ? ` · min score ${l.minScore}` : ""}
                </Text>
              </View>
              <View className="rounded-full bg-info-bg px-3 py-1">
                <Text className="font-jk-700 text-[13px] text-info">{all.length} total</Text>
              </View>
            </Card>
          </Pressable>
        ) : null}

        {decline.error ? <Banner tone="bad">{decline.error.message}</Banner> : null}
        {list.isLoading ? (
          <Skeleton className="h-44 rounded-card" />
        ) : list.error ? (
          <Banner tone="bad">{list.error.message}</Banner>
        ) : items.length ? (
          items.map((e) => <EnquiryCard key={e.id} e={e} declining={decline.isPending && decline.variables?.id === e.id} onDecline={() => decline.mutate({ id: e.id, status: "REJECTED" })} />)
        ) : (
          <ComingSoon icon={MessageCircle} title={`No ${FILTERS.find((f) => f.key === filter)?.text.toLowerCase()} enquiries`} body="When a tenant enquires about this listing, they show up here with their HomeTrust score if they share it." />
        )}
      </ScrollView>
    </Screen>
  );
}

function EnquiryCard({ e, onDecline, declining }: { e: EnquiryDTO; onDecline: () => void; declining: boolean }) {
  const open = e.status !== "REJECTED" && e.status !== "CLOSED";
  return (
    <Card className="gap-3 p-4">
      <View className="flex-row items-start gap-3">
        <Avatar name={e.fromUser.name} size={46} />
        <View className="flex-1">
          <View className="flex-row items-center gap-1.5">
            <Text className="flex-shrink font-jk-700 text-[16px] text-fg" numberOfLines={1}>
              {e.fromUser.name}
            </Text>
            <VerifiedTick e={e} />
          </View>
          <Text className="font-jk-500 text-[13px] text-muted" numberOfLines={1}>
            {enquiryFacts(e)}
          </Text>
        </View>
        <ScoreBadge e={e} />
      </View>
      <Text className="font-jk-500 text-[15px] leading-[21px] text-fg" numberOfLines={3}>
        &ldquo;{e.message}&rdquo;
      </Text>
      <View className="flex-row items-center gap-2.5">
        <Text className="flex-1 font-jk-600 text-[13px] text-muted">{ago(e.createdAt)}</Text>
        {open ? <Button variant="secondary" title="Decline" loading={declining} onPress={onDecline} className="w-[110px]" /> : null}
        <Button title="Review" onPress={() => router.push(`/applicant/${e.id}`)} className="w-[110px]" />
      </View>
    </Card>
  );
}
