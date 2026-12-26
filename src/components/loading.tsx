import { router } from "expo-router";
import { ChevronLeft } from "lucide-react-native";
import { View } from "react-native";
import { Skeleton } from "@/components/skeleton";
import { Banner, IconButton, Screen } from "@/components/ui";

/** Back button plus a skeleton (or the error) while a screen's data loads. */
export function Loading({ error }: { error?: string }) {
  return (
    <Screen edges={["top"]}>
      <View className="gap-4 px-5 pt-2">
        <IconButton icon={ChevronLeft} label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace("/homes"))} />
        {error ? <Banner tone="bad">{error}</Banner> : <Skeleton className="h-96 rounded-card" />}
      </View>
    </Screen>
  );
}
