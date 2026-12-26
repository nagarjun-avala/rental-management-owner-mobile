import { BadgeCheck, EyeOff } from "lucide-react-native";
import { Text, View } from "react-native";
import { scoreBandOf, type EnquiryDTO } from "@/contracts";
import { Pill, type Tone } from "@/components/pill";
import { usePalette } from "@/theme/colors";

export const BAND_TONE: Record<string, Tone> = { Excellent: "good", Good: "accent", Fair: "warn", Rebuilding: "bad" };

/** The score an applicant shared (live share, or the number from when they applied), else null. */
export const sharedScore = (e: EnquiryDTO) => (e.scoreShared && e.scoreAtApply ? e.scoreAtApply : null);

export function ScoreBadge({ e }: { e: EnquiryDTO }) {
  const p = usePalette();
  const s = sharedScore(e);
  if (!s)
    return (
      <View className="flex-row items-center gap-1.5 rounded-full bg-soft px-2.5 py-1">
        <EyeOff size={13} color={p.muted} />
        <Text className="font-jk-600 text-[12px] text-muted">Score not shared</Text>
      </View>
    );
  const band = scoreBandOf(s);
  return (
    <View className="items-end gap-1">
      <Text className="font-jk-800 text-[22px] text-fg">{s}</Text>
      <Pill tone={BAND_TONE[band] ?? "muted"}>{band}</Pill>
    </View>
  );
}

export function VerifiedTick({ e }: { e: EnquiryDTO }) {
  const p = usePalette();
  return e.applicantTrust?.badges.includes("ID_VERIFIED") ? <BadgeCheck size={17} color={p.good} /> : null;
}

export function ago(iso: string) {
  const mins = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 60_000));
  if (mins < 60) return `${mins}m ago`;
  const h = Math.round(mins / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.round(h / 24);
  return d === 1 ? "Yesterday" : d < 7 ? `${d} days ago` : new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

/** Facts the owner sees on an enquiry card: move-in date and any offer made instead of the minimum score. */
export function enquiryFacts(e: EnquiryDTO) {
  const parts: string[] = [];
  if (e.moveInDate) parts.push(`Move-in ${new Date(e.moveInDate).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}`);
  if (e.offerKind === "HIGHER_DEPOSIT") parts.push("offers a higher deposit");
  if (e.offerKind === "GUARANTOR") parts.push("offers a guarantor");
  if (e.applicantTrust?.rating?.average) parts.push(`rated ${e.applicantTrust.rating.average.toFixed(1)}`);
  return parts.join(" · ") || e.fromUser.email;
}
