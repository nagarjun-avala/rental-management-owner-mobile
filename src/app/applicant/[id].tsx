import { LinearGradient } from "expo-linear-gradient";
import { router, useLocalSearchParams } from "expo-router";
import { BadgeCheck, Bookmark, BookmarkCheck, ChevronLeft, FilePlus, Mail, MessageCircle, Phone, Star, TrendingUp } from "lucide-react-native";
import { useOpenConversation } from "@/lib/messages";
import type { ReactNode } from "react";
import { Linking, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BADGE_LABELS, scoreBandOf, type ApplicantScoreDTO, type EnquiryDTO, type VerificationBadge } from "@/contracts";
import { Avatar } from "@/components/avatar";
import { sharedScore } from "@/components/enquiry-bits";
import { Loading } from "@/components/loading";
import { Pill } from "@/components/pill";
import { ScoreRing } from "@/components/score-ring";
import { Skeleton } from "@/components/skeleton";
import { Banner, Button, Card, IconButton, Screen } from "@/components/ui";
import { useApplicantScore, useEnquiry, useSetEnquiryStatus } from "@/lib/listings";
import { usePalette } from "@/theme/colors";

export default function Applicant() {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { enquiry: e, error, isLoading } = useEnquiry(id);
  const score = useApplicantScore(id, !!e?.scoreShared);
  const setStatus = useSetEnquiryStatus();
  const chat = useOpenConversation();

  if (!e) return <Loading error={error?.message ?? (!isLoading ? "This enquiry isn't in your list any more." : undefined)} />;
  const open = e.status !== "REJECTED" && e.status !== "CLOSED";
  const rent = e.listing.kind === "RENT";
  const shortlisted = e.status === "SHORTLISTED";

  return (
    <Screen edges={["top"]}>
      <View className="flex-row items-center gap-3 px-5 pb-3 pt-2">
        <IconButton icon={ChevronLeft} label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace("/homes"))} />
        <Text className="flex-1 font-jk-800 text-[22px] tracking-tight text-fg">Applicant</Text>
        {open ? (
          <IconButton
            icon={shortlisted ? BookmarkCheck : Bookmark}
            label={shortlisted ? "Remove from shortlist" : "Shortlist"}
            onPress={() => setStatus.mutate({ id: e.id, status: shortlisted ? "RESPONDED" : "SHORTLISTED" })}
          />
        ) : null}
      </View>
      <ScrollView contentContainerClassName="gap-4 px-5 pb-8">
        {setStatus.error ? <Banner tone="bad">{setStatus.error.message}</Banner> : null}
        <Hero e={e} data={score.data} />

        {score.data ? (
          <>
            <View className="mt-1 flex-row items-center justify-between">
              <Text className="ml-1 font-jk-800 text-[17px] text-fg">Score breakdown</Text>
              <Text className="font-jk-600 text-[13px] text-muted">{score.data.score.categories.length} categories</Text>
            </View>
            <Card className="gap-3.5 p-4">
              {score.data.score.categories.map((c) => (
                <View key={c.category} className="gap-1.5">
                  <View className="flex-row justify-between">
                    <Text className="font-jk-700 text-[15px] text-fg">{c.label}</Text>
                    <Text className="font-jk-700 text-[14px] text-muted">{c.ready ? `${Math.round(c.value)}%` : "Not yet"}</Text>
                  </View>
                  <View className="h-2 overflow-hidden rounded-full bg-soft">
                    <LinearGradient colors={[p.primary, p.primary2]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ width: `${c.ready ? c.value : 0}%`, height: 8, borderRadius: 4 }} />
                  </View>
                </View>
              ))}
            </Card>
          </>
        ) : e.scoreShared && score.isLoading ? (
          <Skeleton className="h-52 rounded-card" />
        ) : null}

        <Card className="px-4 py-1">
          <TrustRow
            icon={BadgeCheck}
            bg="bg-good-bg"
            color={p.good}
            title="Verification"
            sub={e.applicantTrust?.badges.length ? e.applicantTrust.badges.map((b) => BADGE_LABELS[b as VerificationBadge] ?? b).join(", ") : "No checks finished yet"}
            right={e.applicantTrust?.badges.includes("ID_VERIFIED") ? <Pill tone="good">Verified</Pill> : null}
          />
          <TrustRow
            icon={Star}
            bg="bg-warn-bg"
            color={p.warn}
            title="Ratings from past owners"
            sub={e.applicantTrust?.rating ? (e.applicantTrust.rating.count ? `${e.applicantTrust.rating.count} ${e.applicantTrust.rating.count === 1 ? "rating" : "ratings"}` : "No ratings yet") : "Hidden once an enquiry is declined"}
            right={e.applicantTrust?.rating?.average ? <Text className="font-jk-800 text-[16px] text-fg">{e.applicantTrust.rating.average.toFixed(1)}</Text> : null}
            last
          />
        </Card>

        <Card className="gap-3 p-4">
          <Text className="font-jk-800 text-[16px] text-fg">Their message</Text>
          <Text className="font-jk-500 text-[15px] leading-[22px] text-fg">&ldquo;{e.message}&rdquo;</Text>
          {e.offerKind ? (
            <Banner>{`${e.offerKind === "HIGHER_DEPOSIT" ? "Offers a higher deposit" : "Offers a guarantor"}${e.offerNote ? `: ${e.offerNote}` : ""}`}</Banner>
          ) : null}
          <View className="flex-row gap-2.5">
            <Button variant="secondary" icon={MessageCircle} title="Message" loading={chat.isPending} onPress={() => chat.mutate(e.fromUser.id)} className="flex-1" />
            <Button variant="secondary" icon={Mail} title="Email" onPress={() => Linking.openURL(`mailto:${e.fromUser.email}`)} className="flex-1" />
            {e.phone ? <Button variant="secondary" icon={Phone} title="Call" onPress={() => Linking.openURL(`tel:${e.phone}`)} className="flex-1" /> : null}
          </View>
        </Card>
      </ScrollView>
      {open ? (
        <View className="flex-row gap-3 border-t border-border bg-bg px-5 pt-3" style={{ paddingBottom: Math.max(insets.bottom, 12) }}>
          <Button variant="secondary" title="Decline" loading={setStatus.isPending && setStatus.variables?.status === "REJECTED"} onPress={() => setStatus.mutate({ id: e.id, status: "REJECTED" })} className="shrink grow" />
          {rent ? <Button icon={FilePlus} title="Approve and draft lease" onPress={() => router.push(`/lease/new?enquiryId=${e.id}`)} className="shrink grow" /> : null}
        </View>
      ) : null}
    </Screen>
  );
}

function Hero({ e, data }: { e: EnquiryDTO; data?: ApplicantScoreDTO }) {
  const p = usePalette();
  const s = data?.score.score ?? sharedScore(e);
  const h = data?.history;
  return (
    <View className="overflow-hidden rounded-hero">
      <LinearGradient colors={p.hero} start={{ x: 1, y: 0 }} end={{ x: 0, y: 1 }} style={{ padding: 18 }}>
        <View className="absolute -bottom-28 -right-16 h-56 w-56 rounded-full bg-[#5eead4]/10" />
        <View className="flex-row items-center gap-3.5">
          <Avatar name={e.fromUser.name} size={54} />
          <View className="flex-1">
            <Text className="font-jk-800 text-[22px] text-white" numberOfLines={1}>
              {e.fromUser.name}
            </Text>
            <Text className="font-jk-500 text-[13px] text-white/75" numberOfLines={1}>
              For {e.listing.title}
              {e.scoreShared ? " · shared their score" : ""}
            </Text>
          </View>
        </View>
        {s ? (
          <View className="mt-4 flex-row items-center gap-4">
            <ScoreRing score={s} size={124} stroke={12} light />
            <View className="flex-1 gap-2">
              <View className="flex-row items-center gap-1.5 self-start rounded-full bg-white/15 px-3 py-1.5">
                <TrendingUp size={15} color="#fff" />
                <Text className="font-jk-700 text-[13px] text-white">{scoreBandOf(s)} band</Text>
              </View>
              {h ? (
                <Text className="font-jk-500 text-[13px] leading-[19px] text-white/75">
                  {h.monthsRented ? `${h.monthsRented} months of rent history` : "No rent history yet"}
                  {h.onTimePct != null ? `\n${h.onTimePct}% of rent paid on time` : ""}
                  {h.leases ? `\n${h.leases} past ${h.leases === 1 ? "lease" : "leases"}` : ""}
                </Text>
              ) : (
                <Text className="font-jk-500 text-[13px] leading-[19px] text-white/75">
                  {e.scoreShared ? "Score when they applied." : "They stopped sharing; this is the score from when they applied."}
                </Text>
              )}
            </View>
          </View>
        ) : (
          <Text className="mt-4 font-jk-500 text-[14px] leading-[20px] text-white/75">
            They haven&apos;t shared their HomeTrust score for this enquiry. You can still review their verification and message.
          </Text>
        )}
      </LinearGradient>
    </View>
  );
}

function TrustRow({ icon: Icon, bg, color, title, sub, right, last }: { icon: typeof Star; bg: string; color: string; title: string; sub: string; right: ReactNode; last?: boolean }) {
  return (
    <View className={`flex-row items-center gap-3.5 py-3.5 border-border ${last ? "" : "border-b"}`}>
      <View className={`h-11 w-11 items-center justify-center rounded-2xl ${bg}`}>
        <Icon size={20} color={color} />
      </View>
      <View className="flex-1">
        <Text className="font-jk-700 text-[15px] text-fg">{title}</Text>
        <Text className="font-jk-500 text-[13px] text-muted" numberOfLines={2}>
          {sub}
        </Text>
      </View>
      {right}
    </View>
  );
}

