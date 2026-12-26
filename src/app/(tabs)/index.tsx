import { House } from "lucide-react-native";
import { ScrollView } from "react-native";
import { ComingSoon } from "@/components/coming-soon";
import { TabHeader } from "@/components/tab-header";
import { Screen } from "@/components/ui";

export default function Home() {
  return (
    <Screen>
      <ScrollView contentContainerClassName="px-5 pb-8">
        <TabHeader title="Home" />
        <ComingSoon icon={House} title="Your dashboard is next" body="Rent collected this month, homes that need you, enquiries and open repairs will show here." />
      </ScrollView>
    </Screen>
  );
}
