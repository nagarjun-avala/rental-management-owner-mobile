import { router, type Href } from "expo-router";
import { ChevronRight } from "lucide-react-native";
import { Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { Avatar } from "@/components/avatar";
import { BackHeader } from "@/components/back-header";
import { Section } from "@/components/menu";
import { Pill } from "@/components/pill";
import { Skeleton } from "@/components/skeleton";
import { Banner, Card, Screen } from "@/components/ui";
import { shortDate } from "@/lib/format";
import { isUpcoming } from "@/lib/leases";
import { useLeases, useReceivedEnquiries } from "@/lib/queries";
import { CURRENT, LEASE_TONE, leaseStatusText } from "@/lib/tenants";
import { usePalette } from "@/theme/colors";

/** Current tenants, open applicants for rent listings, and past leases. */
export default function Tenants() {
  const leases = useLeases();
  const enquiries = useReceivedEnquiries();
  const all = leases.data?.items ?? [];
  const current = all.filter((l) => CURRENT.has(l.status) && !isUpcoming(l));
  const past = all.filter((l) => !CURRENT.has(l.status));
  const applicants = (enquiries.data?.items ?? []).filter((e) => e.listing.kind === "RENT" && ["NEW", "RESPONDED", "SHORTLISTED"].includes(e.status));
  const living = current.filter((l) => l.status !== "PENDING_TENANT").length;
  const loading = leases.isLoading || enquiries.isLoading;

  return (
    <Screen>
      <BackHeader title="Tenants" />
      <ScrollView
        contentContainerClassName="px-5 pb-8"
        refreshControl={<RefreshControl refreshing={leases.isRefetching || enquiries.isRefetching} onRefresh={() => void Promise.all([leases.refetch(), enquiries.refetch()])} />}
      >
        <Text className="mx-1 font-jk-600 text-[14px] text-muted">
          {living} current {living === 1 ? "tenant" : "tenants"} · {applicants.length} open {applicants.length === 1 ? "applicant" : "applicants"}
        </Text>
        {leases.error || enquiries.error ? (
          <View className="mt-4">
            <Banner tone="bad">{(leases.error ?? enquiries.error)!.message}</Banner>
          </View>
        ) : null}
        {loading ? <Skeleton className="mt-4 h-72 rounded-card" /> : null}

        {!loading ? (
          <>
            <Section title="Current tenants" />
            {current.length ? (
              <Card className="px-4 py-1">
                {current.map((l, i) => (
                  <Person
                    key={l.id}
                    name={l.tenant.name}
                    sub={`${l.property.title} · ${l.status === "PENDING_TENANT" ? "lease sent" : `to ${shortDate(l.endDate)}`}`}
                    pill={<Pill tone={LEASE_TONE[l.status]}>{leaseStatusText(l)}</Pill>}
                    href={`/tenant/${l.id}`}
                    last={i === current.length - 1}
                  />
                ))}
              </Card>
            ) : (
              <Banner>No tenants yet. Once a tenant accepts a lease, they show here.</Banner>
            )}

            <Section title="Applicants" />
            {applicants.length ? (
              <Card className="px-4 py-1">
                {applicants.map((e, i) => (
                  <Person
                    key={e.id}
                    name={e.fromUser.name}
                    sub={`${e.listing.title} · applied ${shortDate(e.createdAt)}`}
                    pill={<Pill tone={e.status === "NEW" ? "warn" : e.status === "SHORTLISTED" ? "accent" : "muted"}>{e.status === "NEW" ? "New" : e.status === "SHORTLISTED" ? "Shortlisted" : "Replied"}</Pill>}
                    href={`/applicant/${e.id}`}
                    last={i === applicants.length - 1}
                  />
                ))}
              </Card>
            ) : (
              <Banner>No open applicants. Enquiries on your rent listings show here.</Banner>
            )}

            {past.length ? (
              <>
                <Section title="Past and draft leases" />
                <Card className="px-4 py-1">
                  {past.map((l, i) => (
                    <Person
                      key={l.id}
                      name={l.tenant.name}
                      sub={`${l.property.title} · ${shortDate(l.startDate)} to ${shortDate(l.endDate)}`}
                      pill={<Pill tone={LEASE_TONE[l.status]}>{leaseStatusText(l)}</Pill>}
                      href={`/tenant/${l.id}`}
                      last={i === past.length - 1}
                    />
                  ))}
                </Card>
              </>
            ) : null}
          </>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

function Person({ name, sub, pill, href, last }: { name: string; sub: string; pill: React.ReactNode; href: Href; last: boolean }) {
  const p = usePalette();
  return (
    <Pressable accessibilityRole="button" onPress={() => router.push(href)} className={`flex-row items-center gap-3 border-border py-3 active:opacity-80 ${last ? "border-b-0" : "border-b"}`}>
      <Avatar name={name} size={42} />
      <View className="flex-1 gap-0.5">
        <Text className="font-jk-700 text-[15px] text-fg" numberOfLines={1}>
          {name}
        </Text>
        <Text className="font-jk-500 text-[13px] text-muted" numberOfLines={1}>
          {sub}
        </Text>
      </View>
      {pill}
      <ChevronRight size={18} color={p.muted} />
    </Pressable>
  );
}
