import { router } from "expo-router";
import { AtSign, ChevronLeft, Info } from "lucide-react-native";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from "react-native";
import { UPI_ID_RE } from "@/contracts";
import { Loading } from "@/components/loading";
import { Banner, Button, Card, IconButton, Screen, TextField } from "@/components/ui";
import { useSetRentUpi } from "@/lib/account";
import { useRentUpi } from "@/lib/rent";
import { usePalette } from "@/theme/colors";

const back = () => (router.canGoBack() ? router.back() : router.replace("/me"));

export default function RentUpi() {
  const upi = useRentUpi();
  if (!upi.data) return <Loading error={upi.error?.message} />;
  return <Form current={upi.data.upiId} />;
}

function Form({ current }: { current: string | null }) {
  const p = usePalette();
  const [value, setValue] = useState(current ?? "");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const save = useSetRentUpi(() => setSaved(true));
  const v = value.trim().toLowerCase();

  function submit() {
    if (!UPI_ID_RE.test(v)) return setError("UPI IDs look like name@okhdfcbank");
    setError(null);
    setSaved(false);
    save.mutate(v);
  }

  return (
    <Screen edges={["top", "bottom"]}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} className="flex-1">
        <View className="flex-row items-center gap-3 px-5 pb-3 pt-2">
          <IconButton icon={ChevronLeft} label="Back" onPress={back} />
          <Text className="flex-1 font-jk-800 text-[22px] tracking-tight text-fg">UPI ID for rent</Text>
        </View>
        <ScrollView contentContainerClassName="gap-4 px-5 pb-8" keyboardShouldPersistTaps="handled">
          <Text className="font-jk-500 text-[15px] leading-[22px] text-muted">
            Tenants pay rent straight to this UPI ID from their UPI app, then send you the UTR and a screenshot. You confirm it in Rent once it&apos;s in your bank.
          </Text>
          <TextField
            label="UPI ID"
            icon={AtSign}
            value={value}
            onChangeText={(t) => {
              setValue(t);
              setError(null);
              setSaved(false);
            }}
            placeholder="name@okhdfcbank"
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            maxLength={60}
            error={error ?? undefined}
          />
          <Card className="flex-row gap-3">
            <Info size={18} color={p.info} />
            <Text className="flex-1 font-jk-500 text-[13px] leading-[19px] text-muted">
              Check it carefully: money sent to a wrong UPI ID is hard to get back. Your UPI app shows your ID under your profile.
            </Text>
          </Card>
          {save.error ? <Banner tone="bad">{save.error.message}</Banner> : null}
          {saved ? <Banner>{save.variables ? "Saved. New invoices show this UPI ID to tenants." : "Removed. Tenants won't see a UPI ID until you add one."}</Banner> : null}
          <Button title={current ? "Save UPI ID" : "Add UPI ID"} disabled={!v || v === current} loading={save.isPending && save.variables !== null} onPress={submit} />
          {current ? (
            <Button
              variant="secondary"
              title="Remove UPI ID"
              loading={save.isPending && save.variables === null}
              onPress={() => {
                setSaved(false);
                setValue("");
                save.mutate(null);
              }}
            />
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}
