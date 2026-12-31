import { router, type Href } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { BadgeCheck, Bell, ChartColumn, ChevronRight, CircleCheck, Landmark, Lock, LogOut, MessagesSquare, ReceiptText, Settings, ShieldCheck, Smartphone, Star, UserRound, Users, Wrench, type LucideIcon } from "lucide-react-native";
import { useState } from "react";
import { Alert, Pressable, ScrollView, Text, View } from "react-native";
import { BADGE_LABELS } from "@/contracts";
import { Avatar } from "@/components/avatar";
import { TabHeader } from "@/components/tab-header";
import { Card, IconButton, Screen } from "@/components/ui";
import { useKyc, useMyReviews, usePayoutAccount } from "@/lib/account";
import { logout } from "@/lib/api";
import { isUpcoming } from "@/lib/leases";
import { useUnreadMessages } from "@/lib/messages";
import { WEB_URL } from "@/lib/config";
import { useLeases, useMyScore, useNotifications } from "@/lib/queries";
import { useRentUpi } from "@/lib/rent";
import { useVendors } from "@/lib/repairs";
import { useSession } from "@/lib/session";
import { usePalette } from "@/theme/colors";

type RowItem = { icon: LucideIcon; label: string; hint?: string; go: Href | { web: string } };

/** "FY 26-27": Indian financial years run April to March. */
function financialYear(d = new Date()) {
  const y = d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1;
  return `FY ${String(y).slice(2)}-${String(y + 1).slice(2)}`;
}

export default function Me() {
  const p = usePalette();
  const user = useSession((s) => s.user);
  const score = useMyScore().data;
  const kyc = useKyc().data;
  const upi = useRentUpi().data;
  const bank = usePayoutAccount().data?.account;
  const vendors = (useVendors().data?.items ?? []).filter((v) => !v.archived).length;
  const toWrite = useMyReviews().data?.pending.length ?? 0;
  const unread = useNotifications().data?.unread ?? 0;
  const unreadMessages = useUnreadMessages().data?.count ?? 0;
  const tenants = (useLeases().data?.items ?? []).filter((l) => (l.status === "ACTIVE" || l.status === "NOTICE") && !isUpcoming(l)).length;
  const [signingOut, setSigningOut] = useState(false);

  const steps = kyc?.steps ?? [];
  const done = steps.filter((s) => s.status === "DONE").length;
  const badge = kyc?.badges.includes("PAN_VERIFIED") ? "PAN_VERIFIED" : kyc?.badges[0];

  const owner: RowItem[] = [
    { icon: Smartphone, label: "UPI ID for rent", hint: upi ? (upi.upiId ?? "Add") : undefined, go: "/upi" },
    { icon: Landmark, label: "Bank account", hint: bank ? `${bank.ifsc.slice(0, 4)} ••${bank.bankAccountLast4}` : undefined, go: { web: "/rent" } },
    { icon: MessagesSquare, label: "Messages", hint: unreadMessages ? `${unreadMessages} new` : undefined, go: "/messages" },
    { icon: Users, label: "Tenants", hint: tenants ? String(tenants) : undefined, go: "/tenants" },
    { icon: Wrench, label: "Repair vendors", hint: vendors ? String(vendors) : undefined, go: "/vendors" },
    { icon: Star, label: "Reviews", hint: toWrite ? `${toWrite} to write` : undefined, go: "/reviews" },
    { icon: ReceiptText, label: "Home expenses", go: "/expenses" },
    { icon: ChartColumn, label: "Reports and tax", hint: financialYear(), go: "/reports" },
    { icon: BadgeCheck, label: "Verification", hint: steps.length ? (done === steps.length ? "Done" : `${done} of ${steps.length}`) : undefined, go: "/verification" },
  ];
  const account: RowItem[] = [
    { icon: ShieldCheck, label: "HomeTrust score", hint: score ? String(score.score) : undefined, go: "/hometrust" },
    { icon: Bell, label: "Notifications", hint: unread ? `${unread} new` : undefined, go: "/notifications" },
    { icon: UserRound, label: "Profile and password", go: "/settings" },
    { icon: Lock, label: "Privacy and your data", go: "/settings/privacy" },
  ];

  const open = (go: RowItem["go"]) => (typeof go === "object" && "web" in go ? WebBrowser.openBrowserAsync(`${WEB_URL}${go.web}`) : router.push(go));

  function confirmSignOut() {
    Alert.alert("Sign out?", "You'll need your email and password to sign in again.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Sign out",
        style: "destructive",
        onPress: async () => {
          setSigningOut(true);
          await logout();
        },
      },
    ]);
  }

  return (
    <Screen>
      <ScrollView contentContainerClassName="px-5 pb-8">
        <TabHeader title="Me" right={<IconButton icon={Settings} label="Settings" onPress={() => router.push("/settings")} />} />
        <Pressable accessibilityRole="button" accessibilityLabel="My HomeTrust" onPress={() => router.push("/hometrust")} className="active:opacity-90">
          <Card className="flex-row items-center gap-4 p-5">
            <Avatar name={user?.name ?? ""} size={60} />
            <View className="flex-1 gap-1">
              <Text className="font-jk-800 text-[18px] text-fg" numberOfLines={1}>
                {user?.name}
              </Text>
              <Text className="font-jk-500 text-[14px] text-muted" numberOfLines={1}>
                {user?.email}
              </Text>
              <View className="mt-1 flex-row flex-wrap gap-2">
                {badge ? (
                  <View className="flex-row items-center gap-1 rounded-full bg-good-bg px-2.5 py-1">
                    <CircleCheck size={13} color={p.good} />
                    <Text className="font-jk-700 text-[12px] text-good">{BADGE_LABELS[badge]}</Text>
                  </View>
                ) : (
                  <View className="rounded-full bg-soft px-2.5 py-1">
                    <Text className="font-jk-700 text-[12px] text-muted">Owner account</Text>
                  </View>
                )}
                {score ? (
                  <View className="rounded-full bg-accent px-2.5 py-1">
                    <Text className="font-jk-700 text-[12px] text-accent-fg">
                      {score.score} · {score.band}
                    </Text>
                  </View>
                ) : null}
              </View>
            </View>
          </Card>
        </Pressable>

        <Section title="Owner" />
        <Card className="px-4 py-1">
          {owner.map((r, i) => (
            <Row key={r.label} {...r} last={i === owner.length - 1} onPress={() => open(r.go)} />
          ))}
        </Card>

        <Section title="Account" />
        <Card className="px-4 py-1">
          {account.map((r) => (
            <Row key={r.label} {...r} onPress={() => open(r.go)} />
          ))}
          <Pressable accessibilityRole="button" disabled={signingOut} onPress={confirmSignOut} className="flex-row items-center gap-4 py-3.5 active:opacity-80">
            <View className="h-10 w-10 items-center justify-center rounded-xl bg-bad-bg">
              <LogOut size={20} color={p.bad} />
            </View>
            <Text className="flex-1 font-jk-600 text-[16px] text-bad">{signingOut ? "Signing out…" : "Sign out"}</Text>
          </Pressable>
        </Card>
        <Text className="mx-1 mt-4 font-jk-500 text-[12px] text-muted">Bank account opens the HomeLedger Owner website.</Text>
      </ScrollView>
    </Screen>
  );
}

function Section({ title }: { title: string }) {
  return <Text className="mb-2.5 ml-1 mt-6 font-jk-700 text-[12px] uppercase tracking-widest text-muted">{title}</Text>;
}

function Row({ icon: Icon, label, hint, last, onPress }: { icon: LucideIcon; label: string; hint?: string; last?: boolean; onPress: () => void }) {
  const p = usePalette();
  return (
    <Pressable accessibilityRole="button" onPress={onPress} className={`flex-row items-center gap-4 py-3.5 active:opacity-80 border-border ${last ? "" : "border-b"}`}>
      <View className="h-10 w-10 items-center justify-center rounded-xl bg-accent">
        <Icon size={20} color={p.accentFg} />
      </View>
      <Text className="flex-1 font-jk-600 text-[15px] text-fg" numberOfLines={1}>
        {label}
      </Text>
      {hint ? (
        <Text className="max-w-[45%] font-jk-600 text-[13px] text-muted" numberOfLines={1}>
          {hint}
        </Text>
      ) : null}
      <ChevronRight size={20} color={p.muted} />
    </Pressable>
  );
}
