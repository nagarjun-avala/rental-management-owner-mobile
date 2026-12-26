import { useLocalSearchParams } from "expo-router";
import { Loading } from "@/components/loading";
import { PropertyForm } from "@/components/property-form";
import { useProperty } from "@/lib/properties";

export default function EditProperty() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const q = useProperty(id);
  if (q.data) return <PropertyForm property={q.data} />;
  return <Loading error={q.error?.message} />;
}
