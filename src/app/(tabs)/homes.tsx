import { router } from "expo-router";
import { Building2, DoorOpen, Megaphone, Plus } from "lucide-react-native";
import { useState } from "react";
import { Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { formatINR, label } from "@/contracts";
import { Avatar } from "@/components/avatar";
import { ComingSoon } from "@/components/coming-soon";
import { Pill, type Tone } from "@/components/pill";
import { PropertyThumb } from "@/components/property-thumb";
import { Skeleton } from "@/components/skeleton";
import { TabHeader } from "@/components/tab-header";
import { Banner, Card, Screen } from "@/components/ui";
import { usePortfolio, type PortfolioRow } from "@/lib/properties";
import type { OwnerListing } from "@/lib/queries";
import { usePalette } from "@/theme/colors";

type Tab = "properties" | "listings";

export default function Homes() {
  const p = usePalette();
  const { rows, listings, isLoading, error, refetch } = usePortfolio();
  const [tab, setTab] = useState<Tab>("properties");
  const [refreshing, setRefreshing] = useState(false);
  const allListings = (listings.data?.items ?? []).filter((l) => l.status !== "ARCHIVED");

  async function refresh() {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  }

  return (
    <Screen>
      <ScrollView contentContainerClassName="px-5 pb-8" refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={p.primary} />}>
        <TabHeader
          title="My homes"
          right={
            <Pressable accessibilityRole="button" accessibilityLabel="Add a property" onPress={() => router.push("/property/new")} className="h-11 w-11 items-center justify-center rounded-xl bg-primary active:opacity-85">
              <Plus size={22} color="#fff" />
            </Pressable>
          }
        />
        <View className="mb-4 flex-row rounded-2xl bg-soft p-1">
          {(
            [
              ["properties", `Properties · ${rows.length}`],
              ["listings", `Listings · ${allListings.length}`],
            ] as const
          ).map(([key, text]) => (
            <Pressable
              key={key}
              accessibilityRole="tab"
              accessibilityState={{ selected: tab === key }}
              onPress={() => setTab(key)}
              className={`h-10 flex-1 items-center justify-center rounded-xl ${tab === key ? "bg-card shadow-sm shadow-navy/10" : "bg-soft shadow-none"}`}
            >
              <Text className={`font-jk-700 text-[15px] ${tab === key ? "text-fg" : "text-muted"}`}>{text}</Text>
            </Pressable>
          ))}
        </View>

        {error ? <Banner tone="bad">{error.message}</Banner> : null}
        {isLoading ? (
          <View className="gap-3">
            <Skeleton className="h-28 rounded-card" />
            <Skeleton className="h-28 rounded-card" />
            <Skeleton className="h-28 rounded-card" />
          </View>
        ) : tab === "properties" ? (
          rows.length ? (
            <View className="gap-3">
              {rows.map((r) => (
                <PropertyCard key={r.property.id} row={r} />
              ))}
            </View>
          ) : (
            <ComingSoon icon={Building2} title="No homes yet" body="Add a property with the + button. You can list it for rent and send a lease from here." />
          )
        ) : allListings.length ? (
          <View className="gap-3">
            {allListings.map((l) => (
              <ListingCard key={l.id} listing={l} />
            ))}
          </View>
        ) : (
          <ComingSoon icon={Megaphone} title="No listings yet" body="List a vacant home for rent so tenants can find it and enquire." />
        )}
      </ScrollView>
    </Screen>
  );
}

const spec = (bedrooms: number, locality: string) => `${bedrooms ? `${bedrooms}BHK · ` : ""}${locality}`;

function PropertyCard({ row }: { row: PortfolioRow }) {
  const p = usePalette();
  const { property: pr, lease, listing, status } = row;
  const rent = lease ? lease.rentPaise : listing?.rentPaise;
  const onNotice = lease?.status === "NOTICE";
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={pr.title} onPress={() => router.push(`/property/${pr.id}`)} className="active:opacity-90">
      <Card className="flex-row gap-3.5 p-2.5">
        <PropertyThumb id={pr.id} photos={pr.photos} width={86} height={86} />
        <View className="flex-1 justify-between py-1 pr-1.5">
          <View className="flex-row items-start gap-2">
            <View className="flex-1">
              <Text className="font-jk-700 text-[16px] text-fg" numberOfLines={1}>
                {pr.title}
              </Text>
              <Text className="font-jk-500 text-[13px] text-muted" numberOfLines={1}>
                {spec(pr.bedrooms, pr.locality)}
              </Text>
            </View>
            <Pill tone={status.tone as Tone}>{status.label}</Pill>
          </View>
          <View className="mt-2 flex-row items-center gap-2">
            {lease ? (
              <>
                <Avatar name={lease.tenant.name} size={24} />
                <Text className="flex-1 font-jk-600 text-[13px] text-fg" numberOfLines={1}>
                  {lease.tenant.name}
                  {onNotice ? " · notice" : lease.status === "PENDING_TENANT" ? " · invited" : ""}
                </Text>
              </>
            ) : (
              <>
                <DoorOpen size={18} color={p.muted} />
                <Text className="flex-1 font-jk-600 text-[13px] text-fg" numberOfLines={1}>
                  {listing?.status === "ACTIVE" ? "Vacant, listed" : "Vacant"}
                </Text>
              </>
            )}
            {rent ? <Text className="font-jk-800 text-[15px] text-fg">{formatINR(rent)}</Text> : null}
          </View>
        </View>
      </Card>
    </Pressable>
  );
}

const LISTING_TONE: Record<string, Tone> = { ACTIVE: "good", DRAFT: "muted", PAUSED: "warn", LET: "accent", SOLD: "accent" };

function ListingCard({ listing: l }: { listing: OwnerListing }) {
  const price = l.kind === "RENT" ? (l.rentPaise ? `${formatINR(l.rentPaise)}/mo` : "") : l.salePricePaise ? formatINR(l.salePricePaise) : "";
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={l.title} onPress={() => router.push(l.enquiryCount ? `/enquiries/${l.id}` : `/listing/${l.id}`)} className="active:opacity-90">
      <Card className="flex-row gap-3.5 p-2.5">
        <PropertyThumb id={l.property.id} photos={l.property.photos} width={86} height={86} />
        <View className="flex-1 justify-between py-1 pr-1.5">
          <View className="flex-row items-start gap-2">
            <View className="flex-1">
              <Text className="font-jk-700 text-[16px] text-fg" numberOfLines={1}>
                {l.title}
              </Text>
              <Text className="font-jk-500 text-[13px] text-muted" numberOfLines={1}>
                {label(l.kind)} · {l.property.locality}
              </Text>
            </View>
            <Pill tone={l.takedown ? "bad" : (LISTING_TONE[l.status] ?? "muted")}>{l.takedown ? "Taken down" : label(l.status)}</Pill>
          </View>
          <View className="mt-2 flex-row items-center justify-between">
            <Text className="font-jk-600 text-[13px] text-muted">
              {l.enquiryCount} {l.enquiryCount === 1 ? "enquiry" : "enquiries"}
            </Text>
            {price ? <Text className="font-jk-800 text-[15px] text-fg">{price}</Text> : null}
          </View>
        </View>
      </Card>
    </Pressable>
  );
}
