import { useState } from "react";
import { KeyboardAvoidingView, Modal, Platform, Pressable, Text, View } from "react-native";
import { Chip, Input } from "@/components/form";
import { Banner, Button } from "@/components/ui";

const REASONS = ["Not in my bank yet", "UTR doesn't match", "Wrong amount", "Paid to another account"];

/** "Not received": the server needs a reason (3 to 300 characters), and the tenant sees it. */
export function RejectSheet({
  open,
  tenant,
  busy,
  error,
  onClose,
  onReject,
}: {
  open: boolean;
  tenant: string;
  busy: boolean;
  error?: string;
  onClose: () => void;
  onReject: (reason: string) => void;
}) {
  const [reason, setReason] = useState("");
  const ok = reason.trim().length >= 3;
  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} className="flex-1">
        <Pressable className="flex-1 bg-black/50" onPress={onClose} accessibilityLabel="Close" />
        <View className="gap-4 rounded-t-[28px] bg-bg px-5 pb-8 pt-5">
          <View className="h-1.5 w-12 self-center rounded-full bg-border" />
          <View>
            <Text className="font-jk-800 text-[20px] text-fg">Not received?</Text>
            <Text className="mt-1 font-jk-500 text-[14px] leading-[20px] text-muted">
              {tenant} sees this reason and can record the payment again. The invoice stays unpaid.
            </Text>
          </View>
          <View className="flex-row flex-wrap gap-2">
            {REASONS.map((r) => (
              <Chip key={r} text={r} on={reason === r} onPress={() => setReason(r)} />
            ))}
          </View>
          <Input value={reason} onChangeText={setReason} placeholder="Or write a reason" maxLength={300} accessibilityLabel="Reason" />
          {error ? <Banner tone="bad">{error}</Banner> : null}
          <View className="flex-row gap-3">
            <Button variant="secondary" title="Cancel" onPress={onClose} className="shrink grow" />
            <Button title="Mark not received" disabled={!ok} loading={busy} onPress={() => onReject(reason.trim())} className="shrink grow" />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
