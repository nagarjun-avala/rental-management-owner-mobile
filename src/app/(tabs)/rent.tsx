import { IndianRupee } from "lucide-react-native";
import { ScrollView } from "react-native";
import { ComingSoon } from "@/components/coming-soon";
import { TabHeader } from "@/components/tab-header";
import { Screen } from "@/components/ui";

export default function Rent() {
  return (
    <Screen>
      <ScrollView contentContainerClassName="px-5 pb-8">
        <TabHeader title="Rent" />
        <ComingSoon icon={IndianRupee} title="Rent is next" body="Rent due across your homes, payments to confirm and your ledger will show here." />
      </ScrollView>
    </Screen>
  );
}
