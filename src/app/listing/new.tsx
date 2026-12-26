import { useLocalSearchParams } from "expo-router";
import { ListingForm } from "@/components/listing-form";
import { Loading } from "@/components/loading";
import { useProperty } from "@/lib/properties";

export default function NewListing() {
  const { propertyId } = useLocalSearchParams<{ propertyId: string }>();
  const property = useProperty(propertyId);
  if (property.data) return <ListingForm property={property.data} />;
  return <Loading error={property.error?.message} />;
}
