import { useLocalSearchParams } from "expo-router";
import { ListingForm } from "@/components/listing-form";
import { Loading } from "@/components/loading";
import { useListing } from "@/lib/listings";
import { useProperty } from "@/lib/properties";

export default function EditListing() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const listing = useListing(id);
  const property = useProperty(listing.data?.property.id);
  if (listing.data && property.data) return <ListingForm key={listing.data.id} property={property.data} listing={listing.data} />;
  return <Loading error={listing.error?.message ?? property.error?.message} />;
}
