import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { router, useLocalSearchParams } from "expo-router";
import type { LucideIcon } from "lucide-react-native";
import { Ban, Calendar, CalendarClock, CheckCheck, ChevronLeft, CircleCheck, Paperclip, RotateCcw, SendHorizontal, TriangleAlert, Wrench } from "lucide-react-native";
import { useRef, useState, type ReactNode } from "react";
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Text, TextInput, View, type ScrollViewInstance } from "react-native";
import { maintenanceLabel, type TicketDTO, type TicketEventDTO } from "@/contracts";
import { Avatar } from "@/components/avatar";
import { DateField, isoDay } from "@/components/date-field";
import { Chip, Field } from "@/components/form";
import { Pill } from "@/components/pill";
import { Skeleton } from "@/components/skeleton";
import { Banner, Button, IconButton, Screen } from "@/components/ui";
import { reachableUrl } from "@/lib/config";
import { shortDate } from "@/lib/format";
import { STATUS_UI, isOpenTicket, ticketStep, urgencyTone, useAddPhotos, useComment, useTicket, useTicketStep, useVendors } from "@/lib/repairs";
import { useSession } from "@/lib/session";
import { usePalette } from "@/theme/colors";

const STEPS = ["Raised", "Seen", "Visit", "Fixed", "Confirmed"];
const SLOTS = [9, 11, 14, 16, 18] as const;
const slotLabel = (h: number) => `${h > 12 ? h - 12 : h} ${h >= 12 ? "pm" : "am"}`;
const timeOf = (iso: string) => new Date(iso).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true });

export default function TicketScreen() {
  const p = usePalette();
  const { id } = useLocalSearchParams<{ id: string }>();
  const ticket = useTicket(id);
  const t = ticket.data;
  const me = useSession((s) => s.user?.id);
  const [draft, setDraft] = useState("");
  const [sheet, setSheet] = useState<"visit" | "fixed" | null>(null);
  const [photo, setPhoto] = useState<string | null>(null);
  const scroll = useRef<ScrollViewInstance>(null);
  const comment = useComment(id, () => setDraft(""));
  const step = useTicketStep(id);
  const addPhotos = useAddPhotos(t);

  const open = t ? isOpenTicket(t) : false;
  const closed = t ? t.status === "CONFIRMED" || t.status === "CANCELLED" : true;
  const err = comment.error ?? (sheet ? null : step.error) ?? addPhotos.error;
  const back = () => (router.canGoBack() ? router.back() : router.replace("/repairs"));

  return (
    <Screen edges={["top", "bottom"]}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} className="flex-1">
        <View className="flex-row items-center gap-3 px-5 pb-3 pt-2">
          <IconButton icon={ChevronLeft} label="Back" onPress={back} />
          <Text className="flex-1 font-jk-800 text-[20px] text-fg" numberOfLines={1}>
            {t?.title ?? "Repair"}
          </Text>
        </View>

        {ticket.isLoading ? (
          <View className="gap-3 px-5">
            <Skeleton className="h-14 rounded-card" />
            <Skeleton className="h-40 rounded-card" />
          </View>
        ) : !t ? (
          <View className="px-5">
            <Banner tone="bad">{ticket.error?.message ?? "Couldn't load this repair."}</Banner>
          </View>
        ) : (
          <>
            <ScrollView ref={scroll} contentContainerClassName="gap-3 px-5 pb-4" onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: false })} keyboardShouldPersistTaps="handled">
              <View className="flex-row items-center gap-2.5 rounded-card border border-border bg-card px-3.5 py-3">
                {open ? <Pill tone={urgencyTone(t.urgency)}>{maintenanceLabel(t.urgency)}</Pill> : null}
                <Text className="flex-1 font-jk-700 text-[14px] text-fg" numberOfLines={1}>
                  {t.property.title} · {t.tenant.name.split(" ")[0]} · {t.number}
                </Text>
                <Pill tone={STATUS_UI[t.status].tone}>{STATUS_UI[t.status].label}</Pill>
              </View>

              {t.status !== "CANCELLED" ? <Steps done={ticketStep(t)} /> : null}

              {t.photos.length ? (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2.5">
                  {t.photos.map((ph) => (
                    <Pressable key={ph.id} accessibilityLabel="Open photo" onPress={() => setPhoto(reachableUrl(ph.url))}>
                      <Image source={{ uri: reachableUrl(ph.url) }} style={{ width: 128, height: 96, borderRadius: 16 }} contentFit="cover" />
                    </Pressable>
                  ))}
                </ScrollView>
              ) : null}

              <Thread t={t} me={me} />

              {open && (t.ackBreached || t.resolveBreached) ? (
                <View className="flex-row gap-2.5 rounded-2xl bg-bad-bg px-4 py-3">
                  <TriangleAlert size={18} color={p.bad} />
                  <Text className="flex-1 font-jk-600 text-[13px] leading-[19px] text-bad">
                    {t.resolveBreached
                      ? `This wasn't fixed by ${shortDate(t.resolveDueAt)}. ${t.tenant.name.split(" ")[0]} can now repair it and claim the bill from rent.`
                      : "You missed the time to reply. Acknowledge it now so the tenant knows you're on it."}
                  </Text>
                </View>
              ) : null}

              {open ? (
                <View className="mt-1 flex-row gap-3">
                  {t.status === "OPEN" || t.status === "REOPENED" ? (
                    <Button
                      variant="secondary"
                      icon={CheckCheck}
                      title="Acknowledge"
                      loading={step.isPending && step.variables?.action === "acknowledge"}
                      onPress={() => step.mutate({ action: "acknowledge" })}
                      className="flex-1"
                    />
                  ) : (
                    <Button variant="secondary" icon={CalendarClock} title={t.status === "SCHEDULED" ? "Change visit" : "Book visit"} onPress={() => setSheet("visit")} className="flex-1" />
                  )}
                  {t.status === "OPEN" || t.status === "REOPENED" ? (
                    <Button icon={CalendarClock} title="Book visit" onPress={() => setSheet("visit")} className="flex-1" />
                  ) : (
                    <Button icon={CircleCheck} title="Mark fixed" onPress={() => setSheet("fixed")} className="flex-1" />
                  )}
                </View>
              ) : null}

              {err ? <Banner tone="bad">{err.message}</Banner> : null}
            </ScrollView>

            {closed ? (
              <View className="border-t border-border px-5 py-3">
                <Text className="text-center font-jk-500 text-[13px] text-muted">This repair is {t.status === "CANCELLED" ? "cancelled" : "closed"}. Messages are off.</Text>
              </View>
            ) : (
              <View className="flex-row items-end gap-2.5 border-t border-border bg-bg px-4 py-3">
                {t.photos.length < 6 ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Add photos"
                    disabled={addPhotos.isPending}
                    onPress={() => addPhotos.mutate()}
                    className={`h-12 w-12 items-center justify-center rounded-2xl border border-border bg-card active:opacity-80 ${addPhotos.isPending ? "opacity-50" : ""}`}
                  >
                    <Paperclip size={20} color={p.fg} />
                  </Pressable>
                ) : null}
                <TextInput
                  value={draft}
                  onChangeText={setDraft}
                  placeholder="Write a message…"
                  placeholderTextColor={p.muted}
                  multiline
                  maxLength={2000}
                  className="max-h-28 min-h-12 flex-1 rounded-3xl border border-input bg-card px-4 py-3 font-jk-500 text-[15px] text-fg"
                />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Send message"
                  disabled={!draft.trim() || comment.isPending}
                  onPress={() => comment.mutate(draft.trim())}
                  className={`h-12 w-12 items-center justify-center rounded-full bg-primary active:opacity-85 ${!draft.trim() || comment.isPending ? "opacity-50" : ""}`}
                >
                  <SendHorizontal size={20} color="#fff" />
                </Pressable>
              </View>
            )}
          </>
        )}
      </KeyboardAvoidingView>

      {t ? (
        <>
          <VisitSheet
            open={sheet === "visit"}
            t={t}
            busy={step.isPending}
            error={step.error?.message}
            onClose={() => setSheet(null)}
            onBook={(scheduledAt, vendorId) => step.mutate({ action: "schedule", scheduledAt, vendorId }, { onSuccess: () => setSheet(null) })}
          />
          <FixedSheet
            open={sheet === "fixed"}
            tenant={t.tenant.name.split(" ")[0]}
            busy={step.isPending}
            error={step.error?.message}
            onClose={() => setSheet(null)}
            onFixed={(note) => step.mutate({ action: "fixed", note }, { onSuccess: () => setSheet(null) })}
          />
        </>
      ) : null}

      <Modal visible={!!photo} transparent animationType="fade" onRequestClose={() => setPhoto(null)}>
        <Pressable className="flex-1 bg-black/90 p-4" onPress={() => setPhoto(null)} accessibilityLabel="Close photo">
          {photo ? <Image source={{ uri: photo }} style={{ flex: 1 }} contentFit="contain" /> : null}
        </Pressable>
      </Modal>
    </Screen>
  );
}

function Steps({ done }: { done: number }) {
  return (
    <View className="flex-row gap-1.5">
      {STEPS.map((s, i) => (
        <View key={s} className="flex-1 gap-1.5">
          <View className={`h-1.5 rounded-full ${i < done ? "bg-primary" : "bg-soft"}`} />
          <Text className={`font-jk-700 text-[11px] ${i < done ? "text-fg" : "text-muted"}`} numberOfLines={1}>
            {s}
          </Text>
        </View>
      ))}
    </View>
  );
}

/** The ticket's history as a chat: messages as bubbles, status changes as chips, a day label when the day changes. */
function Thread({ t, me }: { t: TicketDTO; me?: string }) {
  return (
    <View className="gap-3">
      {t.events.map((e, i) => {
        const day = dayLabel(e.createdAt);
        const showDay = i === 0 || day !== dayLabel(t.events[i - 1].createdAt);
        return (
          <View key={e.id} className="gap-3">
            {showDay ? <Text className="mt-1 text-center font-jk-700 text-[13px] text-muted">{day}</Text> : null}
            <EventRow e={e} t={t} mine={!!me && e.actor?.id === me} />
          </View>
        );
      })}
    </View>
  );
}

function EventRow({ e, t, mine }: { e: TicketEventDTO; t: TicketDTO; mine: boolean }) {
  const p = usePalette();
  const time = timeOf(e.createdAt);
  const who = mine ? "You" : (e.actor?.name.split(" ")[0] ?? "HomeLedger");
  const body = e.kind === "RAISED" && !e.body ? t.description : e.body;

  if (e.kind === "COMMENT" || (e.kind === "RAISED" && body)) {
    if (mine)
      return (
        <View className="ml-12 self-end overflow-hidden rounded-3xl rounded-br-md">
          <LinearGradient colors={[p.primary, p.primary2]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ paddingHorizontal: 16, paddingVertical: 12 }}>
            <Text className="font-jk-500 text-[15px] leading-[22px] text-white">{body}</Text>
            <Text className="mt-1 self-end font-jk-500 text-[12px] text-white/70">{time}</Text>
          </LinearGradient>
        </View>
      );
    return (
      <View className="mr-10 flex-row items-end gap-2">
        <Avatar name={e.actor?.name ?? "HomeLedger"} size={32} />
        <View className="flex-1 rounded-3xl rounded-bl-md border border-border bg-card px-4 py-3">
          <Text className="font-jk-500 text-[15px] leading-[22px] text-fg">{body}</Text>
          <Text className="mt-1 font-jk-500 text-[12px] text-muted">{time}</Text>
        </View>
      </View>
    );
  }

  const chip: Record<string, { icon: LucideIcon; text: string }> = {
    RAISED: { icon: Wrench, text: `${who} raised this request` },
    ACKNOWLEDGED: { icon: CheckCheck, text: `${who} acknowledged` },
    SCHEDULED: { icon: Calendar, text: e.body || "Visit booked" },
    FIXED: { icon: CircleCheck, text: `${who} marked it fixed${e.body ? `: ${e.body}` : ""}` },
    CONFIRMED: { icon: CircleCheck, text: t.autoConfirmed && !e.actor ? "Closed automatically after 7 days" : `${who} confirmed it's fixed` },
    REOPENED: { icon: RotateCcw, text: `${who} reopened it${e.body ? `: ${e.body}` : ""}` },
    CANCELLED: { icon: Ban, text: `${who} cancelled it${e.body ? `: ${e.body}` : ""}` },
    SLA_BREACHED: { icon: TriangleAlert, text: e.body || "Response time missed" },
  };
  const c = chip[e.kind] ?? { icon: Wrench, text: e.body || maintenanceLabel(e.kind) };
  const Icon = c.icon;
  return (
    <View className="flex-row items-center gap-2.5 self-center rounded-2xl border border-dashed border-input bg-card px-4 py-2.5">
      <Icon size={17} color={e.kind === "SLA_BREACHED" ? p.bad : p.primary} />
      <Text className="shrink font-jk-700 text-[13px] text-fg">{c.text}</Text>
      <Text className="font-jk-500 text-[12px] text-muted">{time}</Text>
    </View>
  );
}

function Sheet({ open, onClose, title, sub, children }: { open: boolean; onClose: () => void; title: string; sub: string; children: ReactNode }) {
  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} className="flex-1">
        <Pressable className="flex-1 bg-black/50" onPress={onClose} accessibilityLabel="Close" />
        <View className="gap-4 rounded-t-[28px] bg-bg px-5 pb-8 pt-5">
          <View className="h-1.5 w-12 self-center rounded-full bg-border" />
          <View>
            <Text className="font-jk-800 text-[20px] text-fg">{title}</Text>
            <Text className="mt-1 font-jk-500 text-[14px] leading-[20px] text-muted">{sub}</Text>
          </View>
          {children}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function initialVisit(t: TicketDTO) {
  const d = t.scheduledAt ? new Date(t.scheduledAt) : new Date(Date.now() + 86_400_000);
  const h = d.getHours();
  return { day: isoDay(d), hour: (SLOTS as readonly number[]).includes(h) ? h : 11 };
}

function VisitSheet({ open, t, busy, error, onClose, onBook }: { open: boolean; t: TicketDTO; busy: boolean; error?: string; onClose: () => void; onBook: (at: string, vendorId: string | null) => void }) {
  const vendors = useVendors();
  const [visit, setVisit] = useState(() => initialVisit(t));
  const [vendorId, setVendorId] = useState<string | null>(t.vendor?.id ?? null);
  const active = (vendors.data?.items ?? []).filter((v) => !v.archived);
  const at = new Date(`${visit.day}T00:00:00`);
  at.setHours(visit.hour);
  return (
    <Sheet open={open} onClose={onClose} title={t.status === "SCHEDULED" ? "Change the visit" : "Book a visit"} sub={`${t.tenant.name.split(" ")[0]} gets a notification with the time.`}>
      <Field label="Day">
        <DateField value={visit.day} min={isoDay(new Date())} onChange={(day) => setVisit((v) => ({ ...v, day }))} />
      </Field>
      <Field label="Time">
        <View className="flex-row flex-wrap gap-2">
          {SLOTS.map((h) => (
            <Chip key={h} text={slotLabel(h)} on={visit.hour === h} onPress={() => setVisit((v) => ({ ...v, hour: h }))} />
          ))}
        </View>
      </Field>
      {active.length ? (
        <Field label="Who's coming">
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2">
            <Chip text="Just me" on={!vendorId} onPress={() => setVendorId(null)} />
            {active.map((v) => (
              <Chip key={v.id} text={`${v.name} · ${v.trade}`} on={vendorId === v.id} onPress={() => setVendorId(v.id)} />
            ))}
          </ScrollView>
        </Field>
      ) : null}
      {error ? <Banner tone="bad">{error}</Banner> : null}
      <View className="flex-row gap-3">
        <Button variant="secondary" title="Cancel" onPress={onClose} className="shrink grow" />
        <Button title={`Book ${shortDate(visit.day)}, ${slotLabel(visit.hour)}`} loading={busy} disabled={isPast(at)} onPress={() => onBook(at.toISOString(), vendorId)} className="shrink grow" />
      </View>
    </Sheet>
  );
}

function FixedSheet({ open, tenant, busy, error, onClose, onFixed }: { open: boolean; tenant: string; busy: boolean; error?: string; onClose: () => void; onFixed: (note: string) => void }) {
  const p = usePalette();
  const [note, setNote] = useState("");
  return (
    <Sheet open={open} onClose={onClose} title="Mark it fixed?" sub={`${tenant} confirms it, or can reopen it within 7 days. A quick note on what was done helps.`}>
      <TextInput
        value={note}
        onChangeText={setNote}
        placeholder="e.g. Replaced the washer and the tap cartridge"
        placeholderTextColor={p.muted}
        multiline
        maxLength={1000}
        accessibilityLabel="What was done"
        className="min-h-24 rounded-field border border-input bg-card px-4 py-3 font-jk-500 text-[15px] text-fg"
        style={{ textAlignVertical: "top" }}
      />
      {error ? <Banner tone="bad">{error}</Banner> : null}
      <View className="flex-row gap-3">
        <Button variant="secondary" title="Cancel" onPress={onClose} className="shrink grow" />
        <Button icon={CircleCheck} title="Mark fixed" loading={busy} onPress={() => onFixed(note.trim())} className="shrink grow" />
      </View>
    </Sheet>
  );
}

const isPast = (d: Date) => d.getTime() < Date.now();

function dayLabel(iso: string) {
  const d = new Date(iso);
  const today = new Date();
  const y = new Date(today.getTime() - 86_400_000);
  if (d.toDateString() === today.toDateString()) return "Today";
  if (d.toDateString() === y.toDateString()) return "Yesterday";
  return shortDate(iso);
}
