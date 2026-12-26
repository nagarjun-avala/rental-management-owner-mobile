import { LogOut } from "lucide-react-native";
import { useState } from "react";
import { Alert, Pressable, ScrollView, Text, View } from "react-native";
import { Avatar } from "@/components/avatar";
import { TabHeader } from "@/components/tab-header";
import { Card, Screen } from "@/components/ui";
import { logout } from "@/lib/api";
import { useSession } from "@/lib/session";
import { usePalette } from "@/theme/colors";

/** Profile card and sign out. The owner rows (UPI ID, bank, vendors, reviews, reports, verification) come with their screens. */
export default function Me() {
  const p = usePalette();
  const user = useSession((s) => s.user);
  const [signingOut, setSigningOut] = useState(false);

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
        <TabHeader title="Me" />
        <Card className="flex-row items-center gap-4 p-5">
          <Avatar name={user?.name ?? ""} size={60} />
          <View className="flex-1 gap-1">
            <Text className="font-jk-800 text-[18px] text-fg" numberOfLines={1}>
              {user?.name}
            </Text>
            <Text className="font-jk-500 text-[14px] text-muted" numberOfLines={1}>
              {user?.email}
            </Text>
            <View className="mt-1 flex-row">
              <View className="rounded-full bg-accent px-2.5 py-1">
                <Text className="font-jk-700 text-[12px] text-accent-fg">Owner account</Text>
              </View>
            </View>
          </View>
        </Card>

        <Text className="mb-2.5 ml-1 mt-6 font-jk-700 text-[12px] uppercase tracking-widest text-muted">Account</Text>
        <Card className="px-4 py-1">
          <Pressable accessibilityRole="button" disabled={signingOut} onPress={confirmSignOut} className="flex-row items-center gap-4 py-3.5 active:opacity-80">
            <View className="h-10 w-10 items-center justify-center rounded-xl bg-bad-bg">
              <LogOut size={20} color={p.bad} />
            </View>
            <Text className="flex-1 font-jk-600 text-[16px] text-bad">{signingOut ? "Signing out…" : "Sign out"}</Text>
          </Pressable>
        </Card>
        <Text className="mx-1 mt-4 font-jk-500 text-[12px] text-muted">Profile, password, payout details, privacy and consents are on the HomeLedger Owner website for now.</Text>
      </ScrollView>
    </Screen>
  );
}
