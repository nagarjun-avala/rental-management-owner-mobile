import { router, useLocalSearchParams } from "expo-router";
import { ChevronLeft } from "lucide-react-native";
import { View } from "react-native";
import { PropertyForm } from "@/components/property-form";
import { Skeleton } from "@/components/skeleton";
import { Banner, IconButton, Screen } from "@/components/ui";
import { useProperty } from "@/lib/properties";

export default function EditProperty() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const q = useProperty(id);
  if (q.data) return <PropertyForm property={q.data} />;
  return (
    <Screen edges={["top"]}>
      <View className="gap-4 px-5 pt-2">
        <IconButton icon={ChevronLeft} label="Back" onPress={() => router.back()} />
        {q.error ? <Banner tone="bad">{q.error.message}</Banner> : <Skeleton className="h-96 rounded-card" />}
      </View>
    </Screen>
  );
}
