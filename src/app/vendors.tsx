import { router } from "expo-router";
import { ChevronLeft, Phone, Plus, Users } from "lucide-react-native";
import { useState } from "react";
import { KeyboardAvoidingView, Linking, Modal, Platform, Pressable, ScrollView, Text, View } from "react-native";
import type { VendorDTO } from "@/contracts";
import { Avatar } from "@/components/avatar";
import { ComingSoon } from "@/components/coming-soon";
import { Chip } from "@/components/form";
import { Pill } from "@/components/pill";
import { Skeleton } from "@/components/skeleton";
import { Banner, Button, Card, IconButton, Screen, TextField } from "@/components/ui";
import { useSaveVendor } from "@/lib/account";
import { useVendors } from "@/lib/repairs";
import { usePalette } from "@/theme/colors";

const TRADES = ["Plumber", "Electrician", "Carpenter", "Painter", "AC service", "Pest control", "Cleaner"];
const back = () => (router.canGoBack() ? router.back() : router.replace("/me"));

export default function Vendors() {
  const p = usePalette();
  const vendors = useVendors();
  const [editing, setEditing] = useState<VendorDTO | "new" | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const all = vendors.data?.items ?? [];
  const active = all.filter((v) => !v.archived);
  const archived = all.filter((v) => v.archived);
  const list = showArchived ? archived : active;

  return (
    <Screen edges={["top", "bottom"]}>
      <View className="flex-row items-center gap-3 px-5 pb-3 pt-2">
        <IconButton icon={ChevronLeft} label="Back" onPress={back} />
        <Text className="flex-1 font-jk-800 text-[22px] tracking-tight text-fg">Repair vendors</Text>
        <IconButton icon={Plus} label="Add vendor" onPress={() => setEditing("new")} />
      </View>
      <ScrollView contentContainerClassName="gap-4 px-5 pb-8">
        <Text className="font-jk-500 text-[15px] leading-[22px] text-muted">The people you call for repairs. Pick one when you book a visit, and the tenant sees who&apos;s coming.</Text>
        {archived.length ? (
          <View className="flex-row gap-2">
            <Chip text={`Active · ${active.length}`} on={!showArchived} onPress={() => setShowArchived(false)} />
            <Chip text={`Archived · ${archived.length}`} on={showArchived} onPress={() => setShowArchived(true)} />
          </View>
        ) : null}
        {vendors.isLoading ? (
          <Skeleton className="h-48 rounded-card" />
        ) : vendors.error ? (
          <Banner tone="bad">{vendors.error.message}</Banner>
        ) : list.length ? (
          <Card flush>
            {list.map((v, i) => (
              <Pressable
                key={v.id}
                accessibilityRole="button"
                accessibilityLabel={v.name}
                onPress={() => setEditing(v)}
                className={`flex-row items-center gap-3.5 px-4 py-3.5 active:opacity-80 border-border ${i ? "border-t" : ""}`}
              >
                <Avatar name={v.name} size={44} />
                <View className="flex-1">
                  <Text className="font-jk-700 text-[16px] text-fg" numberOfLines={1}>
                    {v.name}
                  </Text>
                  <Text className="font-jk-500 text-[13px] text-muted" numberOfLines={1}>
                    {[v.trade, v.phone].filter(Boolean).join(" · ")}
                  </Text>
                </View>
                {v.openJobs ? <Pill tone="info">{v.openJobs === 1 ? "1 job" : `${v.openJobs} jobs`}</Pill> : null}
                {v.phone ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Call ${v.name}`}
                    hitSlop={6}
                    onPress={() => Linking.openURL(`tel:${v.phone}`)}
                    className="h-10 w-10 items-center justify-center rounded-xl bg-good-bg"
                  >
                    <Phone size={18} color={p.good} />
                  </Pressable>
                ) : null}
              </Pressable>
            ))}
          </Card>
        ) : (
          <ComingSoon icon={Users} title={showArchived ? "Nothing archived" : "No vendors yet"} body="Add the plumber, electrician or handyman you trust, with their number." />
        )}
      </ScrollView>
      <VendorSheet vendor={editing} onClose={() => setEditing(null)} />
    </Screen>
  );
}

function VendorSheet({ vendor, onClose }: { vendor: VendorDTO | "new" | null; onClose: () => void }) {
  const v = vendor && vendor !== "new" ? vendor : null;
  const [name, setName] = useState("");
  const [trade, setTrade] = useState("");
  const [phone, setPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const save = useSaveVendor(onClose);

  function reset() {
    setName(v?.name ?? "");
    setTrade(v?.trade ?? "");
    setPhone(v?.phone ?? "");
    setNotes(v?.notes ?? "");
    setError(null);
    save.reset();
  }

  function submit() {
    if (name.trim().length < 2) return setError("Enter their name");
    if (trade.trim().length < 2) return setError("Pick or type what they do");
    if (phone.trim() && !/^[+0-9 -]{8,20}$/.test(phone.trim())) return setError("Enter a valid phone number");
    setError(null);
    save.mutate({ id: v?.id, name: name.trim(), trade: trade.trim(), phone: phone.trim() || undefined, notes: notes.trim() });
  }

  return (
    <Modal visible={!!vendor} transparent animationType="slide" onRequestClose={onClose} onShow={reset}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} className="flex-1 justify-end bg-black/50">
        <Pressable className="flex-1" onPress={onClose} accessibilityLabel="Close" />
        <ScrollView className="max-h-[88%] rounded-t-[28px] bg-bg" contentContainerClassName="gap-4 px-5 pb-10 pt-5" keyboardShouldPersistTaps="handled">
          <View className="h-1.5 w-12 self-center rounded-full bg-border" />
          <Text className="font-jk-800 text-[20px] text-fg">{v ? "Edit vendor" : "Add a vendor"}</Text>
          <TextField label="Name" value={name} onChangeText={setName} placeholder="e.g. Raju or Sri Sai Electricals" maxLength={120} />
          <View className="gap-2">
            <TextField label="What they do" value={trade} onChangeText={setTrade} placeholder="e.g. Plumber" maxLength={60} />
            <View className="flex-row flex-wrap gap-2">
              {TRADES.map((t) => (
                <Chip key={t} text={t} on={trade === t} onPress={() => setTrade(t)} />
              ))}
            </View>
          </View>
          <TextField label="Phone (optional)" value={phone} onChangeText={setPhone} placeholder="98xxxxxxxx" keyboardType="phone-pad" maxLength={20} />
          <TextField label="Notes (optional)" value={notes} onChangeText={setNotes} placeholder="e.g. Comes on Sundays too" maxLength={1000} />
          {error || save.error ? <Banner tone="bad">{error ?? save.error?.message}</Banner> : null}
          <Button title={v ? "Save changes" : "Add vendor"} loading={save.isPending && save.variables?.archived === undefined} onPress={submit} />
          {v ? (
            <Button
              variant="secondary"
              title={v.archived ? "Bring back" : "Archive"}
              loading={save.isPending && save.variables?.archived !== undefined}
              onPress={() => save.mutate({ id: v.id, archived: !v.archived })}
            />
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}
