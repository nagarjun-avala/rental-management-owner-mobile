import { router } from "expo-router";
import type { LucideIcon } from "lucide-react-native";
import { Check, ChevronLeft, House, IdCard, ImagePlus, Lock, X } from "lucide-react-native";
import { useState } from "react";
import { Alert, Image, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Text, View } from "react-native";
import { KYC_DOC_INFO, PAN_RE, type KycDocType, type KycDocumentDTO, type KycStepDTO } from "@/contracts";
import { Chip } from "@/components/form";
import { Pill, type Tone } from "@/components/pill";
import { Skeleton } from "@/components/skeleton";
import { Banner, Button, Card, IconButton, Screen, TextField } from "@/components/ui";
import { useKyc, useUploadKyc, useWithdrawKyc } from "@/lib/account";
import { useProperties } from "@/lib/queries";
import { shortDate } from "@/lib/format";
import { pickImages, type PickedFile } from "@/lib/upload";
import { usePalette } from "@/theme/colors";

const STEP_UI: Record<KycStepDTO["key"], { icon: LucideIcon; hint: string; types: KycDocType[] }> = {
  PAN: { icon: IdCard, hint: "Goes on rent receipts, so tenants can claim HRA", types: ["ID_PAN"] },
  OWNERSHIP: { icon: House, hint: "Sale deed, tax receipt or power of attorney", types: ["OWNERSHIP_PROOF", "POWER_OF_ATTORNEY"] },
  ID: { icon: IdCard, hint: "", types: [] },
  INCOME: { icon: IdCard, hint: "", types: [] },
  REFERENCES: { icon: IdCard, hint: "", types: [] },
};

const STATUS: Record<KycStepDTO["status"], { label: string; tone: Tone }> = {
  DONE: { label: "Done", tone: "good" },
  PENDING: { label: "In review", tone: "warn" },
  REJECTED: { label: "Try again", tone: "bad" },
  TODO: { label: "Add", tone: "accent" },
};

export default function Verification() {
  const p = usePalette();
  const kyc = useKyc();
  const k = kyc.data;
  const [upload, setUpload] = useState<KycStepDTO["key"] | null>(null);
  const withdraw = useWithdrawKyc();

  const steps = k?.steps ?? [];
  const done = steps.filter((s) => s.status === "DONE").length;
  const docsFor = (key: KycStepDTO["key"]) => (k?.documents ?? []).filter((d) => STEP_UI[key].types.includes(d.type));

  function openStep(s: KycStepDTO) {
    if (s.status === "TODO" || s.status === "REJECTED") setUpload(s.key);
  }

  function confirmWithdraw(d: KycDocumentDTO) {
    Alert.alert(`Withdraw your ${d.label}?`, "You can send another one after.", [
      { text: "Keep it", style: "cancel" },
      { text: "Withdraw", style: "destructive", onPress: () => withdraw.mutate(d.id) },
    ]);
  }

  return (
    <Screen edges={["top", "bottom"]}>
      <View className="flex-row items-center gap-3 px-5 pb-3 pt-2">
        <IconButton icon={ChevronLeft} label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace("/me"))} />
        <Text className="flex-1 font-jk-800 text-[20px] text-fg">Verification</Text>
      </View>
      <ScrollView contentContainerClassName="gap-5 px-5 pb-8">
        {kyc.isLoading ? (
          <>
            <Skeleton className="h-28 rounded-card" />
            <Skeleton className="h-64 rounded-card" />
          </>
        ) : !k ? (
          <Banner tone="bad">{"Couldn't load your verification."}</Banner>
        ) : (
          <>
            <View className="gap-3 rounded-card bg-accent p-5">
              <Text className="font-jk-800 text-[18px] text-fg">
                {done} of {steps.length} done
              </Text>
              <View className="h-2.5 overflow-hidden rounded-full bg-card">
                <View className="h-full rounded-full bg-primary" style={{ width: `${steps.length ? (done / steps.length) * 100 : 0}%` }} />
              </View>
              <Text className="font-jk-600 text-[13px] text-muted">Verified owners get a badge on their listings, and each step adds to your HomeTrust score.</Text>
            </View>

            <Card flush>
              {steps.map((s, i) => {
                const ui = STEP_UI[s.key];
                const Icon = ui.icon;
                const st = STATUS[s.status];
                const docs = docsFor(s.key);
                const approved = docs.find((d) => d.status === "APPROVED");
                const pending = docs.find((d) => d.status === "PENDING");
                const sub =
                  s.status === "DONE" && approved
                    ? `${approved.label}${approved.last4 ? ` ···· ${approved.last4}` : ""}${approved.reviewedAt ? ` · approved ${shortDate(approved.reviewedAt)}` : ""}`
                    : s.status === "PENDING" && pending
                      ? `Sent ${shortDate(pending.createdAt)} · we review within a day`
                      : s.status === "REJECTED"
                        ? (s.note ?? "Not accepted. Upload a clearer one.")
                        : (s.note ?? ui.hint);
                return (
                  <Pressable key={s.key} onPress={() => openStep(s)} className={`flex-row items-center gap-3.5 px-4 py-4 active:opacity-80 ${i ? "border-t border-border" : ""}`}>
                    <View className={`h-12 w-12 items-center justify-center rounded-2xl ${s.status === "DONE" ? "bg-good-bg" : s.status === "PENDING" ? "bg-warn-bg" : "bg-accent"}`}>
                      <Icon size={22} color={s.status === "DONE" ? p.good : s.status === "PENDING" ? p.warn : p.accentFg} />
                    </View>
                    <View className="flex-1 gap-0.5">
                      <Text className="font-jk-700 text-[16px] text-fg">{s.label}</Text>
                      <Text className={`font-jk-500 text-[13px] ${s.status === "REJECTED" ? "text-bad" : "text-muted"}`}>{sub}</Text>
                      {pending ? (
                        <Pressable hitSlop={6} onPress={() => confirmWithdraw(pending)}>
                          <Text className="mt-0.5 font-jk-700 text-[13px] text-primary">Withdraw</Text>
                        </Pressable>
                      ) : null}
                    </View>
                    <View className="flex-row items-center gap-1 rounded-full">
                      {s.status === "DONE" ? <Check size={14} color={p.good} /> : null}
                      <Pill tone={st.tone}>{st.label}</Pill>
                    </View>
                  </Pressable>
                );
              })}
            </Card>

            <View className="flex-row gap-2 px-1">
              <Lock size={14} color={p.muted} />
              <Text className="flex-1 font-jk-500 text-[12px] text-muted">Your PAN is kept in full because it goes on rent receipts. Documents are seen by HomeLedger reviewers only.</Text>
            </View>
          </>
        )}
      </ScrollView>

      <UploadSheet step={upload} onClose={() => setUpload(null)} />
    </Screen>
  );
}

function UploadSheet({ step, onClose }: { step: KycStepDTO["key"] | null; onClose: () => void }) {
  const p = usePalette();
  const types = step ? STEP_UI[step].types : [];
  const properties = useProperties().data?.items ?? [];
  const [type, setType] = useState<KycDocType | null>(null);
  const [file, setFile] = useState<PickedFile | null>(null);
  const [pan, setPan] = useState("");
  const [propertyId, setPropertyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const t = type ?? types[0];
  const send = useUploadKyc(() => {
    onClose();
    Alert.alert("Sent for review", "We usually check documents within a day. You'll get a notification.");
  });

  function reset() {
    setType(null);
    setFile(null);
    setPan("");
    setPropertyId(null);
    setError(null);
    send.reset();
  }

  async function pick() {
    const [f] = await pickImages(1);
    if (f) setFile(f);
  }

  function submit() {
    if (!t) return;
    const v = pan.trim().toUpperCase();
    if (!file) return setError("Add a photo of the document");
    if (t === "ID_PAN" && !PAN_RE.test(v)) return setError("Enter your PAN, e.g. ABCDE1234F");
    setError(null);
    send.mutate({ type: t, file, ...(t === "ID_PAN" ? { pan: v } : {}), ...(t !== "ID_PAN" && propertyId ? { propertyId } : {}) });
  }

  return (
    <Modal visible={!!step} transparent animationType="slide" onRequestClose={onClose} onShow={reset}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} className="flex-1 justify-end bg-black/50">
        <Pressable className="flex-1" onPress={onClose} accessibilityLabel="Close" />
        <ScrollView className="max-h-[85%] rounded-t-hero bg-card" contentContainerClassName="gap-4 px-5 pb-10 pt-5" keyboardShouldPersistTaps="handled">
          <Text className="font-jk-800 text-[20px] text-fg">{step === "OWNERSHIP" ? "Add ownership proof" : "Add your PAN card"}</Text>
          {types.length > 1 ? (
            <View className="flex-row flex-wrap gap-2">
              {types.map((x) => (
                <Chip key={x} text={KYC_DOC_INFO[x].label} on={t === x} onPress={() => setType(x)} />
              ))}
            </View>
          ) : null}
          {t ? <Text className="font-jk-500 text-[13px] text-muted">{KYC_DOC_INFO[t].hint}</Text> : null}

          {file ? (
            <View className="flex-row items-center gap-3">
              <Image source={{ uri: file.uri }} className="h-20 w-28 rounded-xl bg-soft" />
              <Text className="flex-1 font-jk-600 text-[14px] text-fg" numberOfLines={1}>
                {file.name}
              </Text>
              <Pressable hitSlop={10} accessibilityLabel="Remove photo" onPress={() => setFile(null)}>
                <X size={20} color={p.muted} />
              </Pressable>
            </View>
          ) : (
            <Pressable onPress={pick} className="items-center gap-2 rounded-2xl border border-dashed border-input py-6 active:opacity-80">
              <ImagePlus size={26} color={p.primary} />
              <Text className="font-jk-700 text-[15px] text-fg">Choose a photo of the document</Text>
              <Text className="font-jk-500 text-[12px] text-muted">JPG or PNG, up to 10 MB. PDFs on the website.</Text>
            </Pressable>
          )}

          {t === "ID_PAN" ? (
            <TextField label="PAN" value={pan} onChangeText={setPan} placeholder="ABCDE1234F" maxLength={10} autoCapitalize="characters" />
          ) : properties.length ? (
            <View className="gap-2">
              <Text className="font-jk-700 text-[14px] text-fg">Which home is it for?</Text>
              <View className="flex-row flex-wrap gap-2">
                <Chip text="Not one home" on={!propertyId} onPress={() => setPropertyId(null)} />
                {properties.map((h) => (
                  <Chip key={h.id} text={h.title} on={propertyId === h.id} onPress={() => setPropertyId(h.id)} />
                ))}
              </View>
            </View>
          ) : null}

          {error || send.error ? <Banner tone="bad">{error ?? send.error?.message}</Banner> : null}
          <Button title="Send for review" loading={send.isPending} onPress={submit} />
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}
