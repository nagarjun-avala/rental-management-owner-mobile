import { LinearGradient } from "expo-linear-gradient";
import { Link, router } from "expo-router";
import { CircleCheck, House, ShieldCheck } from "lucide-react-native";
import { Pressable, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

/** Welcome: brand, a sample rent-collected card, and the two ways in. Always dark, like the design. */
export default function Welcome() {
  return (
    <LinearGradient colors={["#5046e5", "#1d1b5e", "#0a0e27", "#070a1e"]} locations={[0, 0.35, 0.7, 1]} start={{ x: 1, y: 0 }} end={{ x: 0.2, y: 1 }} style={{ flex: 1 }}>
      <SafeAreaView style={{ flex: 1 }}>
        {/* SafeAreaView sets its own padding, so the side padding lives on an inner view. */}
        <View className="flex-1 px-6">
          <View className="mt-4 flex-row items-center gap-3">
            <View className="h-11 w-11 items-center justify-center rounded-xl bg-white/15">
              <House size={22} color="#fff" />
            </View>
            <Text className="font-jk-800 text-[20px] text-white">
              HomeLedger <Text className="text-[#afa9ff]">Owner</Text>
            </Text>
          </View>

          <View className="mt-14 px-6">
            <View className="rounded-[24px] border border-white/20 bg-white/10 p-5">
              <Text className="font-jk-600 text-[13px] text-white/75">December rent collected</Text>
              <Text className="mt-1 font-jk-800 text-[34px] tracking-tight text-white">₹84,500</Text>
              <View className="mt-3 h-2 rounded-full bg-white/15">
                <LinearGradient colors={["#8b83ff", "#5eead4"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ width: "82%", height: 8, borderRadius: 4 }} />
              </View>
              <View className="mt-3 flex-row justify-between">
                <Text className="font-jk-500 text-[13px] text-white/75">3 of 4 homes paid</Text>
                <Text className="font-jk-500 text-[13px] text-white/75">82%</Text>
              </View>
            </View>
            <View className="-ml-6 mt-3 flex-row self-start items-center gap-1.5 rounded-full bg-white/15 px-3 py-2">
              <CircleCheck size={15} color="#fff" />
              <Text className="font-jk-700 text-[12px] text-white">Priya paid ₹28,000</Text>
            </View>
            <View className="-mr-6 mt-3 flex-row self-end items-center gap-1.5 rounded-full bg-white/15 px-3 py-2">
              <ShieldCheck size={15} color="#fff" />
              <Text className="font-jk-700 text-[12px] text-white">Applicant score 781</Text>
            </View>
          </View>

          <View className="flex-1 justify-end pb-4">
            <Text className="font-jk-800 text-[32px] leading-[38px] tracking-tight text-white">Your homes,{"\n"}rent and repairs.{"\n"}In one place.</Text>
            <Text className="mt-3 font-jk-500 text-[15px] leading-[22px] text-white/70">
              List homes, choose tenants by HomeTrust, collect rent by UPI and keep repairs on track.
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push("/sign-up")}
              className="mt-8 h-14 items-center justify-center rounded-2xl bg-white active:opacity-90"
            >
              <Text className="font-jk-700 text-[16px] text-[#2e2a9e]">Create an owner account</Text>
            </Pressable>
            <Link href="/sign-in" asChild>
              <Pressable accessibilityRole="link" className="mt-4 items-center py-2">
                <Text className="font-jk-500 text-[15px] text-white/80">
                  I already have an account · <Text className="font-jk-800 text-white">Sign in</Text>
                </Text>
              </Pressable>
            </Link>
          </View>
        </View>
      </SafeAreaView>
    </LinearGradient>
  );
}
