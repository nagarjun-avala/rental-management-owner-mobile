import { Building2 } from "lucide-react-native";
import { ScrollView } from "react-native";
import { ComingSoon } from "@/components/coming-soon";
import { TabHeader } from "@/components/tab-header";
import { Screen } from "@/components/ui";

export default function Homes() {
  return (
    <Screen>
      <ScrollView contentContainerClassName="px-5 pb-8">
        <TabHeader title="Homes" />
        <ComingSoon icon={Building2} title="Your homes are next" body="Your properties, listings, enquiries and leases will show here." />
      </ScrollView>
    </Screen>
  );
}
