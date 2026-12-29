import { router } from "expo-router";
import type { LucideIcon } from "lucide-react-native";
import { BadgeCheck, Bell, ChevronLeft, DoorOpen, FileCheck, MessageCircle, ReceiptIndianRupee, Star, TrendingUp, Wrench } from "lucide-react-native";
import { useState } from "react";
import { Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import type { NotificationDTO } from "@/contracts";
import { ComingSoon } from "@/components/coming-soon";
import { Skeleton } from "@/components/skeleton";
import { Banner, Card, IconButton, Screen } from "@/components/ui";
import { shortDate } from "@/lib/format";
import { noticeHref, useMarkRead, useNotifications } from "@/lib/queries";
import { usePalette } from "@/theme/colors";

export default function Notifications() {
  const p = usePalette();
  const list = useNotifications();
  const mark = useMarkRead();
  const [refreshing, setRefreshing] = useState(false);
  const items = list.data?.items ?? [];
  const { today, yesterday } = dayNames();
  const day = (n: NotificationDTO) => new Date(n.createdAt).toDateString();
  const groups = [
    { title: "Today", items: items.filter((n) => day(n) === today) },
    { title: "Yesterday", items: items.filter((n) => day(n) === yesterday) },
    { title: "Earlier", items: items.filter((n) => day(n) !== today && day(n) !== yesterday) },
  ].filter((g) => g.items.length);

  function open(n: NotificationDTO) {
    if (!n.readAt) mark.mutate({ ids: [n.id] });
    const href = noticeHref(n.link);
    if (href) router.navigate(href);
  }

  async function refresh() {
    setRefreshing(true);
    await list.refetch();
    setRefreshing(false);
  }

  return (
    <Screen edges={["top", "bottom"]}>
      <View className="flex-row items-center gap-3 px-5 pb-3 pt-2">
        <IconButton icon={ChevronLeft} label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))} />
        <Text className="flex-1 font-jk-800 text-[20px] text-fg">Notifications</Text>
        {list.data?.unread ? (
          <Pressable hitSlop={8} onPress={() => mark.mutate({ all: true })} disabled={mark.isPending}>
            <Text className="font-jk-700 text-[15px] text-primary">Mark all read</Text>
          </Pressable>
        ) : null}
      </View>
      <ScrollView contentContainerClassName="gap-4 px-5 pb-8" refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={p.primary} />}>
        {list.isLoading ? (
          <Skeleton className="h-60 rounded-card" />
        ) : list.error ? (
          <Banner tone="bad">{list.error.message}</Banner>
        ) : !groups.length ? (
          <ComingSoon icon={Bell} title="All caught up" body="Rent proofs to confirm, new enquiries, repairs and lease updates show here." />
        ) : (
          groups.map((g) => (
            <View key={g.title} className="gap-2.5">
              <Text className="ml-1 font-jk-700 text-[12px] uppercase tracking-widest text-muted">{g.title}</Text>
              <Card flush>
                {g.items.map((n, i) => (
                  <NoticeRow key={n.id} n={n} first={i === 0} onPress={() => open(n)} />
                ))}
              </Card>
            </View>
          ))
        )}
      </ScrollView>
    </Screen>
  );
}

type Ui = { icon: LucideIcon; bg: string; color: "good" | "info" | "accent" | "warn" | "bad" };

function iconFor(type: string): Ui {
  if (type.startsWith("payment.") || type.startsWith("rent.") || type.startsWith("invoice.") || type.startsWith("deposit.")) return { icon: ReceiptIndianRupee, bg: "bg-good-bg", color: "good" };
  if (type.startsWith("enquiry.") || type === "ticket.comment" || type.startsWith("dispute.")) return { icon: MessageCircle, bg: "bg-info-bg", color: "info" };
  if (type.startsWith("ticket.") || type.startsWith("expense.") || type.startsWith("inspection.")) return { icon: Wrench, bg: "bg-warn-bg", color: "warn" };
  if (type === "lease.notice" || type === "listing.taken_down") return { icon: DoorOpen, bg: "bg-bad-bg", color: "bad" };
  if (type.startsWith("lease.")) return { icon: FileCheck, bg: "bg-accent", color: "accent" };
  if (type.startsWith("kyc.")) return { icon: BadgeCheck, bg: "bg-good-bg", color: "good" };
  if (type.startsWith("review.")) return { icon: Star, bg: "bg-warn-bg", color: "warn" };
  if (type.startsWith("score.")) return { icon: TrendingUp, bg: "bg-accent", color: "accent" };
  return { icon: Bell, bg: "bg-soft", color: "accent" };
}

function NoticeRow({ n, first, onPress }: { n: NotificationDTO; first: boolean; onPress: () => void }) {
  const p = usePalette();
  const ui = iconFor(n.type);
  const Icon = ui.icon;
  const color = { good: p.good, info: p.info, accent: p.accentFg, warn: p.warn, bad: p.bad }[ui.color];
  return (
    <Pressable onPress={onPress} className={`flex-row gap-3.5 px-4 py-3.5 active:opacity-80 border-border ${first ? "" : "border-t"}`}>
      <View className={`h-11 w-11 items-center justify-center rounded-2xl ${ui.bg}`}>
        <Icon size={20} color={color} />
      </View>
      <View className="flex-1 gap-0.5">
        <Text className={`text-[15px] text-fg ${n.readAt ? "font-jk-600" : "font-jk-800"}`} numberOfLines={1}>
          {n.title}
        </Text>
        <Text className="font-jk-500 text-[14px] text-muted" numberOfLines={2}>
          {n.body}
        </Text>
      </View>
      <View className="items-end gap-2">
        <Text className="font-jk-600 text-[12px] text-muted">{whenLabel(n.createdAt)}</Text>
        {!n.readAt ? <View className="h-2 w-2 rounded-full bg-primary" /> : null}
      </View>
    </Pressable>
  );
}

function dayNames() {
  return { today: new Date().toDateString(), yesterday: new Date(Date.now() - 86_400_000).toDateString() };
}

function whenLabel(iso: string) {
  const d = new Date(iso).toDateString();
  const { today, yesterday } = dayNames();
  if (d === today || d === yesterday) return new Date(iso).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
  return shortDate(iso);
}
