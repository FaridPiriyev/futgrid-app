import { Bot, Crown, HelpCircle, Link2, RotateCcw, Settings2, Shield, Trophy, User } from "lucide-react-native";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Animated, Easing, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle } from "react-native-svg";
import type { GameData, RawPlayer } from "../../core";
import { caps } from "../../lib/text";
import { color, font } from "../../theme";
import { buzz, tap } from "../../ui/kit";
import { POSITION_NAME, clubOf } from "../playerInfo";
import { useReduceMotion } from "../wordle/Board";
import { countryEmoji, countryLabel } from "../shared/labels";
import { BarButton, ClubLogo, Flag, GameHeader, Photo, k } from "../shared/kit";
import {
  AUTO_REVEAL_MS,
  BUDGET,
  CHEM,
  DEFAULT_FORMATION,
  FREE_FORMATION,
  MIN_BID,
  POS_ORDER,
  TEAM_SIZE,
  bidAmount,
  botLimit,
  buildPool,
  canBid,
  canPass,
  formationSlots,
  formationTotal,
  isFree,
  maxBid,
  money,
  newGame,
  nextPrice,
  openCount,
  passLot,
  pitchSpots,
  placeBid,
  placeBidExact,
  slotPos,
  teamStrength,
  tick,
  type ChemGroup,
  type Formation,
  type Lot,
  type Outcome,
  type Pos,
  type Side,
  type State,
  type Team,
} from "./logic";
import { ShareButton } from "../../share/ShareButton";
import { play } from "../../lib/sound";

/**
 * Açıq Artırma, as on the site (components/games/auksion): "Bota qarşı" and "Eyni ekran". On a
 * phone the site shows the two small team strips, the lot, the price with the timer and the bid
 * buttons; the result shows both teams on a pitch with their score.
 */

export const SIDE = {
  A: { solid: color.accent, text: color.accentHi, on: color.ink, soft: "rgba(61,107,255,0.12)" },
  B: { solid: color.gold, text: color.goldHi, on: color.onGold, soft: "rgba(255,194,61,0.1)" },
} as const;

export type AuctionSettings = { pool: "stars" | "wide"; timer: number; bot: "easy" | "normal" | "hard"; formation: Formation; mystery: boolean };

export const FORMATION_PRESETS: { key: string; f: Formation; label: string }[] = [
  { key: "classic", f: { GK: 1, DF: 1, MF: 1, FW: 2 }, label: "Klassik" },
  { key: "attack", f: { GK: 0, DF: 0, MF: 0, FW: 5 }, label: "Tam hücum" },
  { key: "wall", f: { GK: 1, DF: 3, MF: 0, FW: 1 }, label: "Beton müdafiə" },
  { key: "mid", f: { GK: 1, DF: 1, MF: 2, FW: 1 }, label: "Orta xətt" },
  { key: "free", f: { GK: 0, DF: 2, MF: 1, FW: 2 }, label: "Qapıçısız" },
];
export const POOLS = [
  { key: "stars" as const, label: "Ulduzlar", sub: "ən güclü oyunçular" },
  { key: "wide" as const, label: "Geniş", sub: "daha çox sürpriz" },
];
export const TIMERS = [
  { key: 10, label: "10 san" },
  { key: 15, label: "15 san" },
  { key: 20, label: "20 san" },
];
export const BOTS = [
  { key: "easy" as const, label: "Asan", sub: "tez-tez güzəştə gedir" },
  { key: "normal" as const, label: "Orta", sub: "ağıllı alıcı" },
  { key: "hard" as const, label: "Çətin", sub: "pulunu dəqiq xərcləyir" },
];

export const POS_SHORT: Record<string, string> = { GK: "QAP", DF: "MÜD", MF: "YAR", FW: "HÜC" };
const POS_TINT: Record<string, { bg: string; fg: string }> = {
  GK: { bg: "rgba(255,194,61,0.16)", fg: color.goldHi },
  DF: { bg: "rgba(52,211,153,0.16)", fg: "#6ee7b7" },
  MF: { bg: "rgba(61,107,255,0.18)", fg: color.accentHi },
  FW: { bg: "rgba(248,113,113,0.16)", fg: "#fca5a5" },
};
const TIER_TINT = { star: color.goldHi, good: "#7dd3fc", base: color.soft } as const;

const BOT_DELAY: Record<string, [number, number]> = { easy: [1200, 3600], normal: [700, 2600], hard: [500, 1800] };

export const shortName = (name: string) => {
  const parts = String(name).trim().split(/\s+/);
  if (parts.length < 2) return name;
  return `${parts[0]![0]}. ${parts.slice(1).join(" ")}`;
};
function ageOf(p: RawPlayer) {
  if (!p.birth_date) return null;
  const b = new Date(p.birth_date);
  const now = new Date();
  let age = now.getFullYear() - b.getFullYear();
  const m = now.getMonth() - b.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < b.getDate())) age--;
  return age;
}
function euro(n: number) {
  if (!n) return "€0";
  if (n >= 1e6) {
    const m = n / 1e6;
    return `€${m >= 10 ? Math.round(m) : Number(m.toFixed(1))}m`;
  }
  if (n >= 1e3) return `€${Math.round(n / 1e3)}k`;
  return `€${n}`;
}

export function PosBadge({ pos, wide }: { pos: string; wide?: boolean }) {
  const tint = POS_TINT[pos];
  return (
    <View style={[a.pos, wide && { width: 48 }, { backgroundColor: tint?.bg ?? "rgba(255,255,255,0.08)" }]}>
      <Text style={[a.posText, { color: tint?.fg ?? color.soft }]}>{POS_SHORT[pos] ?? "★"}</Text>
    </View>
  );
}

function SideMark({ side, isBot, size = 26 }: { side: Side; isBot?: boolean; size?: number }) {
  return (
    <View style={{ width: size, height: size, backgroundColor: SIDE[side].solid, alignItems: "center", justifyContent: "center" }}>
      {isBot ? <Bot size={size * 0.55} color={SIDE[side].on} /> : <User size={size * 0.55} color={SIDE[side].on} />}
    </View>
  );
}

// ---- the lot --------------------------------------------------------------------------------------------
function SoldStamp({ phase, outcome, names }: { phase: State["phase"]; outcome: Outcome | null; names: Record<Side, string> }) {
  const reduceMotion = useReduceMotion();
  const drop = useRef(new Animated.Value(0)).current;
  const show = phase === "sold" && Boolean(outcome);
  useEffect(() => {
    if (!show) return;
    drop.setValue(reduceMotion ? 1 : 0);
    if (reduceMotion) return;
    // An automatic sale opens and closes at once: the card shows alone first, then the stamp.
    Animated.timing(drop, { toValue: 1, duration: 450, delay: outcome?.auto ? AUTO_REVEAL_MS : 0, easing: Easing.out(Easing.back(1.6)), useNativeDriver: true }).start();
  }, [show, outcome, drop, reduceMotion]);
  if (!show || !outcome) return null;
  const label = outcome.gift ? "Hədiyyə" : outcome.auto ? "Avtomatik" : outcome.winner ? "Satıldı" : "Satılmadı";
  const tint = outcome.winner ? SIDE[outcome.winner].text : color.muted;
  return (
    <View pointerEvents="none" style={a.stampWrap}>
      <Animated.View
        style={[
          a.stamp,
          { borderColor: outcome.winner ? SIDE[outcome.winner].solid : color.faint },
          { opacity: drop, transform: [{ rotate: "-8deg" }, { scale: drop.interpolate({ inputRange: [0, 1], outputRange: [1.8, 1] }) }] },
        ]}
      >
        <Text style={[a.stampText, { color: tint }]}>{caps(label)}</Text>
        {outcome.winner ? (
          <View style={a.stampWho}>
            <Text style={a.stampName} numberOfLines={1}>
              {caps(names[outcome.winner])}
            </Text>
            <Text style={a.stampPrice}>{outcome.gift ? "pulsuz" : money(outcome.price ?? 0)}</Text>
          </View>
        ) : null}
      </Animated.View>
    </View>
  );
}

function LotCard({ data, lot, phase, outcome, names }: { data: GameData; lot: Lot; phase: State["phase"]; outcome: Outcome | null; names: Record<Side, string> }) {
  const reduceMotion = useReduceMotion();
  const enter = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    enter.setValue(reduceMotion ? 1 : 0);
    if (!reduceMotion) Animated.timing(enter, { toValue: 1, duration: 500, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [lot.id, enter, reduceMotion]);
  const anim = { opacity: enter, transform: [{ translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [18, 0] }) }] };
  const p = lot.player;
  const club = clubOf(data, p);
  const code = p.nationality_code ?? "";

  if (lot.clue) {
    const revealed = phase === "sold";
    return (
      <Animated.View style={[a.lot, { borderColor: "rgba(255,194,61,0.3)", backgroundColor: "#15132a" }, anim]}>
        <View style={a.lotTop}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <HelpCircle size={14} color={color.gold} />
            <Text style={a.mysteryEyebrow}>GİZLİ OYUNÇU</Text>
          </View>
          <PosBadge pos={lot.pos} wide />
        </View>
        <View style={{ alignItems: "center", marginTop: 14 }}>
          {revealed ? (
            <Photo player={p} size={96} ring={color.gold} />
          ) : (
            <View style={a.mysteryQ}>
              <Text style={a.mysteryQText}>?</Text>
            </View>
          )}
        </View>
        <Text style={a.lotName}>{revealed ? p.name.toUpperCase() : `“${lot.clue.label()}”`}</Text>
        <Text style={a.lotMeta}>
          {revealed
            ? [club?.name, code ? countryLabel(data, code) : null].filter(Boolean).join(" · ")
            : `${POSITION_NAME[lot.pos]} · ${lot.clue.count} mümkün oyunçu — kim olduğu satışdan sonra açılır`}
        </Text>
        <SoldStamp phase={phase} outcome={outcome} names={names} />
      </Animated.View>
    );
  }

  const stats = [
    { label: "Yaş", value: String(ageOf(p) ?? "—") },
    { label: "Dəyər", value: euro(p.market_value?.amount_eur ?? 0) },
    { label: "Yığma", value: String(p.international?.caps ?? 0) },
  ];
  return (
    <Animated.View style={[a.lot, anim]}>
      <View style={a.lotTop}>
        <View>
          <Text style={a.lotQ}>?</Text>
          <Text style={a.lotQText}>REYTİNQ{"\n"}SONDA</Text>
        </View>
        <View style={{ alignItems: "flex-end", gap: 6 }}>
          <View style={[a.tier, { borderColor: TIER_TINT[lot.tier.key] }]}>
            <Text style={[a.tierText, { color: TIER_TINT[lot.tier.key] }]}>{caps(lot.tier.label)}</Text>
          </View>
          <PosBadge pos={lot.pos} wide />
        </View>
      </View>
      <View style={{ alignItems: "center", marginTop: -28 }}>
        <Photo player={p} size={96} ring={lot.tier.key === "star" ? color.gold : "rgba(125,211,252,0.5)"} />
      </View>
      <Text style={a.lotName}>{p.name.toUpperCase()}</Text>
      <View style={a.lotLine}>
        {code ? (
          <View style={a.lotBit}>
            <Flag code={code} emoji={countryEmoji(data, code)} width={18} />
            <Text style={a.lotMeta}>{countryLabel(data, code)}</Text>
          </View>
        ) : null}
        {club ? (
          <View style={a.lotBit}>
            {p.current_club_id && data.clubsById.get(p.current_club_id) ? <ClubLogo club={data.clubsById.get(p.current_club_id)!} size={16} /> : null}
            <Text style={a.lotMeta}>{club.name}</Text>
          </View>
        ) : null}
        <Text style={a.lotMeta}>{POSITION_NAME[lot.pos]}</Text>
      </View>
      <View style={a.stats}>
        {stats.map((s) => (
          <View key={s.label} style={{ flex: 1, alignItems: "center" }}>
            <Text style={a.statValue}>{s.value}</Text>
            <Text style={a.statLabel}>{caps(s.label)}</Text>
          </View>
        ))}
      </View>
      <SoldStamp phase={phase} outcome={outcome} names={names} />
    </Animated.View>
  );
}

function TimerRing({ remaining, total }: { remaining: number; total: number }) {
  const r = 34;
  const circ = 2 * Math.PI * r;
  const frac = Math.max(0, Math.min(1, remaining / total));
  const urgent = remaining <= 3000;
  const secs = Math.ceil(remaining / 1000);
  const last = useRef(secs);
  useEffect(() => {
    if (secs !== last.current && secs > 0 && secs <= 3) {
      tap();
      play(secs <= 3 ? "tickUrgent" : "tick");
    }
    last.current = secs;
  }, [secs]);
  return (
    <View style={{ width: 76, height: 76 }}>
      <Svg width={76} height={76} viewBox="0 0 80 80" style={{ transform: [{ rotate: "-90deg" }] }}>
        <Circle cx={40} cy={40} r={r} fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth={7} />
        <Circle cx={40} cy={40} r={r} fill="none" stroke={urgent ? color.bad : color.gold} strokeWidth={7} strokeLinecap="round" strokeDasharray={`${circ}`} strokeDashoffset={circ * (1 - frac)} />
      </Svg>
      <View style={StyleSheet.absoluteFill}>
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
          <Text style={[a.timerText, urgent && { color: color.bad }]}>{secs}</Text>
        </View>
      </View>
    </View>
  );
}

function PriceRow({ state, names, now, timerMs }: { state: State; names: Record<Side, string>; now: number; timerMs: number }) {
  const lot = state.lot!;
  const leader = lot.leader;
  const remaining = state.phase === "bid" ? Math.max(0, state.deadline - now) : 0;
  return (
    <View style={a.priceRow}>
      <View style={{ alignItems: "center" }}>
        <Text style={a.priceLabel}>{leader ? "CARİ TƏKLİF" : "MİNİMUM AÇILIŞ"}</Text>
        <Text style={a.price}>{money(leader ? lot.price : MIN_BID)}</Text>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
          {leader ? <Crown size={13} color={SIDE[leader].text} /> : null}
          <Text style={[a.priceWho, { color: leader ? SIDE[leader].text : SIDE[lot.opener].text }]}>{leader ? `${names[leader]} öndədir` : `${names[lot.opener]} açır`}</Text>
        </View>
      </View>
      <TimerRing remaining={remaining} total={timerMs} />
    </View>
  );
}

function statusText(state: State, side: Side): string | null {
  const { lot, teams, phase } = state;
  if (phase !== "bid" || !lot) return null;
  if (lot.leader === side) return "Öndəsən";
  if (!lot.leader && side === lot.opener) return "Sən açırsan — ən azı 1 ₼";
  if (!lot.leader) return "Rəqib açır…";
  if (lot.passed[side]) return "Bu lotdan keçdin";
  if (!openCount(teams[side], lot.pos)) return `${POSITION_NAME[lot.pos]} yerin doludur`;
  if (teams[side].money <= 0) return "Pulun bitdi";
  if (maxBid(teams[side]) < nextPrice(lot)) return "Büdcə çatmır";
  return null;
}

function BidControls({
  side,
  state,
  names,
  showName,
  onBid,
  onBidExact,
  onPass,
}: {
  side: Side;
  state: State;
  names: Record<Side, string>;
  showName: boolean;
  onBid: (side: Side, inc: number) => void;
  onBidExact: (side: Side, amount: number) => void;
  onPass: (side: Side) => void;
}) {
  const lot = state.lot;
  const can = canBid(state, side);
  const passOk = canPass(state, side);
  const cap = maxBid(state.teams[side]);
  const status = statusText(state, side);
  const [custom, setCustom] = useState("");
  const min = lot ? nextPrice(lot) : MIN_BID;
  const typed = Math.round(Number(String(custom).replace(",", ".")) * 2);
  const typedOk = can && Number.isFinite(typed) && typed >= min && typed <= cap;
  const submit = () => {
    if (!typedOk) return;
    tap();
    onBidExact(side, typed);
    setCustom("");
  };
  return (
    <View style={{ gap: 6 }}>
      {showName || status ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          {showName ? <Text style={[a.ctrlName, { color: SIDE[side].text }]}>{caps(names[side])}</Text> : null}
          {status ? (
            <Text style={a.ctrlStatus} numberOfLines={1}>
              {caps(status)}
            </Text>
          ) : null}
        </View>
      ) : null}
      <View style={{ flexDirection: "row", gap: 6 }}>
        {[1, 2, 4].map((inc, i) => {
          const amount = lot ? bidAmount(lot, inc) : 0;
          const disabled = !can || amount > cap;
          return (
            <Pressable
              key={inc}
              accessibilityRole="button"
              accessibilityLabel={`${names[side]}: ${money(amount)} təklif et`}
              disabled={disabled}
              onPress={() => {
                tap();
                onBid(side, inc);
              }}
              style={({ pressed }) => [a.bid, i === 0 ? { backgroundColor: SIDE[side].solid, borderColor: "transparent" } : null, disabled && { opacity: 0.35 }, pressed && { transform: [{ scale: 0.96 }] }]}
            >
              <Text style={[a.bidText, i === 0 && { color: SIDE[side].on }]}>{money(amount)}</Text>
            </Pressable>
          );
        })}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${names[side]}: keç`}
          disabled={!passOk}
          onPress={() => {
            tap();
            onPass(side);
          }}
          style={({ pressed }) => [a.bid, a.pass, !passOk && { opacity: 0.35 }, pressed && { transform: [{ scale: 0.96 }] }]}
        >
          <Text style={[a.bidText, { color: "#fff" }]}>KEÇ</Text>
        </Pressable>
      </View>
      <View style={{ flexDirection: "row", gap: 6 }}>
        <View style={[a.amount, !can && { opacity: 0.4 }]}>
          <TextInput
            value={custom}
            onChangeText={(v) => setCustom(v.replace(/[^\d.,]/g, "").slice(0, 5))}
            editable={can}
            keyboardType="decimal-pad"
            placeholder={can ? `Məbləğ yaz (${money(min)}–${money(cap)})` : "Məbləğ yaz"}
            placeholderTextColor={color.dim}
            onSubmitEditing={submit}
            style={a.amountInput}
            accessibilityLabel="Təklif məbləği"
          />
          <Text style={a.amountUnit}>₼</Text>
        </View>
        <Pressable accessibilityRole="button" disabled={!typedOk} onPress={submit} style={[a.offer, { backgroundColor: SIDE[side].solid }, !typedOk && { opacity: 0.35 }]}>
          <Text style={[a.offerText, { color: SIDE[side].on }]}>TƏKLİF ET</Text>
        </Pressable>
      </View>
    </View>
  );
}

function MiniTeam({ side, name, state, isBot }: { side: Side; name: string; state: State; isBot?: boolean }) {
  const team = state.teams[side];
  const lot = state.phase === "bid" ? state.lot : null;
  const leading = lot?.leader === side;
  const thinking = isBot && lot && state.phase === "bid" ? (lot.passed[side] ? "Keçdi" : canBid(state, side) ? "Düşünür…" : "") : "";
  return (
    <View style={[a.mini, leading && { borderColor: SIDE[side].solid, backgroundColor: SIDE[side].soft }]}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
        <SideMark side={side} isBot={isBot} size={22} />
        <Text style={a.miniName} numberOfLines={1}>
          {caps(name)}
        </Text>
        <Text style={a.miniMoney}>{money(team.money)}</Text>
      </View>
      <View style={a.miniSlots}>
        {team.slots.map((s, i) => {
          const pos = slotPos(s);
          const tint = POS_TINT[pos];
          return (
            <View key={i} style={[a.miniSlot, s.pick ? { backgroundColor: tint?.bg ?? "rgba(255,255,255,0.08)", borderColor: "transparent" } : null]}>
              <Text style={[a.miniSlotText, { color: s.pick ? tint?.fg ?? color.soft : color.dim }]}>{POS_SHORT[pos] ?? "★"}</Text>
            </View>
          );
        })}
      </View>
      <Text style={a.miniNote} numberOfLines={1}>
        {thinking || (openCount(team) ? `${openCount(team)} yer boş` : "Heyət tamdır")}
      </Text>
    </View>
  );
}

// ---- result ---------------------------------------------------------------------------------------------
function useCount(target: number, duration = 1200) {
  const reduceMotion = useReduceMotion();
  const [v, setV] = useState(reduceMotion ? target : 0);
  useEffect(() => {
    if (reduceMotion) {
      setV(target);
      return;
    }
    let frame = 0;
    const start = Date.now();
    const step = () => {
      const p = Math.min(1, (Date.now() - start) / duration);
      setV(Math.round(target * (1 - Math.pow(1 - p, 3))));
      if (p < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [target, duration, reduceMotion]);
  return v;
}

function ResultPitch({ team, perPlayer }: { team: Team; perPlayer: Map<number, number> }) {
  const positions = team.slots.map(slotPos);
  const spots = pitchSpots(positions);
  return (
    <View style={a.pitch}>
      <View style={a.pitchCircle} />
      <View style={a.pitchBox} />
      {team.slots.map((s, i) => {
        if (!s.pick) return null;
        const [x, y] = spots[i] ?? [50, 50];
        const chem = perPlayer.get(s.pick.player.id);
        return (
          <View key={i} style={[a.spot, { left: `${x}%`, top: `${y}%` }]}>
            <View>
              <Photo player={s.pick.player} size={40} ring="rgba(255,255,255,0.7)" />
              <View style={a.spotRating}>
                <Text style={a.spotRatingText}>{s.pick.rating}</Text>
              </View>
              {chem ? (
                <View style={a.spotChem}>
                  <Text style={a.spotChemText}>+{chem}</Text>
                </View>
              ) : null}
            </View>
            <Text style={a.spotName} numberOfLines={1}>
              {shortName(s.pick.player.name)}
            </Text>
            <Text style={a.spotPrice}>{s.pick.auto ? "avtomatik" : s.pick.gift ? "hədiyyə" : money(s.pick.price)}</Text>
          </View>
        );
      })}
    </View>
  );
}

function Bar({ label, value, width, tint }: { label: string; value: string | number; width: number; tint: string }) {
  return (
    <View>
      <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 8 }}>
        <Text style={a.barLabel}>{label}</Text>
        <Text style={a.barValue}>{value}</Text>
      </View>
      <View style={a.barTrack}>
        <View style={[a.barFill, { width: `${Math.max(0, Math.min(100, width))}%`, backgroundColor: tint }]} />
      </View>
    </View>
  );
}

const CHEM_LABEL = { club: "Eyni klub", country: "Eyni ölkə", league: "Eyni liqa" } as const;

function ChemRow({ data, group }: { data: GameData; group: ChemGroup }) {
  const club = group.type === "club" ? data.clubsById.get(Number(group.key)) : undefined;
  const code = group.type === "country" ? String(group.key) : "";
  const name = club?.name ?? (code ? countryLabel(data, code) : group.label ?? String(group.key));
  return (
    <View style={a.chemRow}>
      <View style={a.chemIcon}>{club ? <ClubLogo club={club} size={20} /> : code ? <Flag code={code} emoji={countryEmoji(data, code)} width={20} /> : <Shield size={16} color="#7dd3fc" />}</View>
      <View style={{ flex: 1 }}>
        <Text style={a.chemName} numberOfLines={1}>
          {name}
        </Text>
        <Text style={a.chemSub} numberOfLines={1}>
          {CHEM_LABEL[group.type]} · {group.players.map((p) => shortName(p.name)).join(", ")}
        </Text>
      </View>
      <View style={a.chemPts}>
        <Text style={a.chemPtsText}>+{group.pts}</Text>
      </View>
    </View>
  );
}

function TeamCard({ data, side, name, team, res, winner }: { data: GameData; side: Side; name: string; team: Team; res: ReturnType<typeof teamStrength>; winner: boolean }) {
  const total = useCount(res.total);
  const best = team.slots
    .map((s) => s.pick)
    .filter((p): p is NonNullable<typeof p> => Boolean(p && !p.auto))
    .sort((x, y) => y.rating / Math.max(1, y.price) - x.rating / Math.max(1, x.price))[0];
  return (
    <View style={[a.teamCard, winner && { borderColor: SIDE[side].solid }]}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
        <Text style={[a.teamName, { color: SIDE[side].text }]} numberOfLines={1}>
          {caps(name)}
        </Text>
        {winner ? (
          <View style={a.winBadge}>
            <Trophy size={13} color={color.onGold} />
            <Text style={a.winText}>QALİB</Text>
          </View>
        ) : null}
      </View>
      <Text style={a.teamTotal}>
        {total} <Text style={a.teamTotalSub}>güc xalı</Text>
      </Text>
      <Text style={a.teamSplit}>
        {res.ratings} <Text style={{ color: color.faint }}>reytinq</Text> + <Text style={{ color: color.good, fontFamily: font.bodyBold }}>{res.chem}</Text>{" "}
        <Text style={{ color: color.faint }}>kimya</Text>
      </Text>
      <View style={{ marginTop: 12 }}>
        <ResultPitch team={team} perPlayer={res.perPlayer} />
      </View>
      <View style={{ marginTop: 12, gap: 10 }}>
        <Bar label="Reytinq cəmi" value={res.ratings} width={(res.ratings / 495) * 100} tint={SIDE[side].solid} />
        <Bar label="Kimya" value={res.chemRaw > res.chem ? `+${res.chem} (${res.chemRaw}, maks. ${CHEM.cap})` : `+${res.chem} / ${CHEM.cap}`} width={(res.chem / CHEM.cap) * 100} tint={color.good} />
        <Bar label="Xərclənən" value={money(res.spent)} width={(res.spent / BUDGET) * 100} tint="#a78bfa" />
      </View>
      <View style={a.chemBox}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <Link2 size={14} color={color.good} />
          <Text style={a.chemTitle}>KİMYA ƏLAQƏLƏRİ</Text>
        </View>
        {res.groups.length ? (
          res.groups.slice(0, 5).map((g) => <ChemRow key={`${g.type}:${g.key}`} data={data} group={g} />)
        ) : (
          <Text style={a.chemNone}>Kimya bonusu yoxdur — oyunçular fərqli klub, ölkə və liqalardandır.</Text>
        )}
        {best ? (
          <Text style={a.bestBuy}>
            Ən sərfəli alış:{" "}
            <Text style={{ color: color.goldHi, fontFamily: font.bodyBold }}>
              {shortName(best.player.name)} · {money(best.price)}
            </Text>{" "}
            ({best.rating})
          </Text>
        ) : null}
      </View>
    </View>
  );
}

function AuctionResult({ data, state, names, solo, onAgain, onSettings }: { data: GameData; state: State; names: Record<Side, string>; solo: boolean; onAgain: () => void; onSettings: () => void }) {
  const insets = useSafeAreaInsets();
  const res = { A: teamStrength(state.teams.A, data), B: teamStrength(state.teams.B, data) };
  const winner: Side | null = res.A.total === res.B.total ? null : res.A.total > res.B.total ? "A" : "B";
  const title = !winner ? "Bərabərlik!" : solo ? (winner === "A" ? "Sənin komandan daha güclüdür" : "Bot daha güclü komanda qurdu") : `${names[winner]} qalib gəldi`;
  const scoreA = useCount(res.A.total);
  const scoreB = useCount(res.B.total);
  return (
    <View style={k.screen}>
      <GameHeader title="Açıq Artırma" />
      <ScrollView contentContainerStyle={[a.body, { paddingBottom: 24 }]} showsVerticalScrollIndicator={false}>
        <Text style={a.resultEyebrow}>HƏRRAC BİTDİ</Text>
        <Text style={a.resultTitle}>{caps(title)}</Text>
        <Text style={a.resultNote}>
          Reytinqlərin cəmi + kimya: hər cüt oyunçu üçün eyni klub +{CHEM.club}, eyni ölkə +{CHEM.country}, eyni liqa +{CHEM.league} (maksimum +{CHEM.cap})
        </Text>
        <View style={a.vs}>
          <Text style={[a.vsScore, { color: SIDE.A.text }]}>{scoreA}</Text>
          <Text style={a.vsText}>VS</Text>
          <Text style={[a.vsScore, { color: SIDE.B.text }]}>{scoreB}</Text>
        </View>
        <View style={{ gap: 14, marginTop: 14 }}>
          <TeamCard data={data} side="A" name={names.A} team={state.teams.A} res={res.A} winner={winner === "A"} />
          <TeamCard data={data} side="B" name={names.B} team={state.teams.B} res={res.B} winner={winner === "B"} />
        </View>
      </ScrollView>
      <View style={[a.bar, { paddingBottom: insets.bottom + 12, gap: 10 }]}>
        <ShareButton
          compact
          data={{
            kind: "duel",
            game: "auksion",
            chip: solo ? "AÇIQ ARTIRMA · BOTA QARŞI" : "AÇIQ ARTIRMA · EYNİ EKRAN",
            players: [
              { name: names.A, score: res.A.total },
              { name: names.B, score: res.B.total },
            ],
            winner: winner === null ? null : winner === "A" ? 0 : 1,
            me: solo ? 0 : undefined,
            line: "Komandamın gücü. Sən daha yaxşısını yığarsan?",
          }}
        />
        <View style={{ flexDirection: "row", gap: 10 }}>
          <BarButton title="Yenidən oyna" onPress={onAgain} icon={<RotateCcw size={18} color={color.ink} />} style={{ flex: 1 }} />
          <BarButton title="Parametrlər" onPress={onSettings} icon={<Settings2 size={18} color={color.ink} />} style={a.ghost} />
        </View>
      </View>
    </View>
  );
}

// ---- the game -------------------------------------------------------------------------------------------
export function AuctionGame({ data, mode, settings, names, onSettings }: { data: GameData; mode: "solo" | "same"; settings: AuctionSettings; names: Record<Side, string>; onSettings: () => void }) {
  const insets = useSafeAreaInsets();
  const timerMs = settings.timer * 1000;
  const solo = mode === "solo";
  const pool = useMemo(() => buildPool(data, settings.pool, { mystery: Boolean(settings.mystery) }), [data, settings.pool, settings.mystery]);
  const [round, setRound] = useState(0);
  const [state, setState] = useState<State>(() => newGame(pool, Math.random, Date.now(), timerMs, settings.formation));
  const [now, setNow] = useState(() => Date.now());
  const stateRef = useRef(state);
  const botRef = useRef<{ lotId: string | null; limit: number }>({ lotId: null, limit: 0 });
  stateRef.current = state;

  const done = state.phase === "done";
  const bids = state.lot?.history?.length ?? 0;
  const sales = state.log.length;
  useEffect(() => {
    if (!bids) return;
    tap();
    play("coin");
  }, [bids]);
  useEffect(() => {
    if (!sales) return;
    buzz("success");
    play("gavel");
  }, [sales]);
  useEffect(() => {
    if (done) play("finish");
  }, [done]);

  useEffect(() => {
    if (done) return;
    const id = setInterval(() => {
      const t = Date.now();
      setNow(t);
      setState((s) => tick(s, pool, Math.random, t, timerMs));
    }, 100);
    return () => clearInterval(id);
  }, [done, pool, timerMs]);

  const lot = state.lot;
  const botKey = solo && state.phase === "bid" && lot ? `${lot.id}|${lot.price}|${lot.leader}|${lot.opener}|${lot.passed.B}|${lot.passed.A}` : null;

  // The site's bot: a price limit per lot, a short "thinking" pause, sometimes a jump.
  useEffect(() => {
    if (!botKey) return;
    const s = stateRef.current;
    if (!canBid(s, "B") || !s.lot) return;
    if (botRef.current.lotId !== s.lot.id) botRef.current = { lotId: s.lot.id, limit: botLimit(s.lot, s.teams.B, settings.bot, Math.random) };
    const [lo, hi] = BOT_DELAY[settings.bot] ?? BOT_DELAY.normal!;
    const left = s.deadline - Date.now();
    const delay = Math.max(250, Math.min(lo + Math.random() * (hi - lo), left - 450));
    const t = setTimeout(() => {
      setState((cur) => {
        if (!canBid(cur, "B") || !cur.lot) return cur;
        const limit = botRef.current.lotId === cur.lot.id ? botRef.current.limit : 0;
        if (!cur.lot.leader) {
          const open = limit >= 10 && Math.random() < 0.35 ? Math.min(limit, 2 * Math.ceil(limit / 4)) : nextPrice(cur.lot);
          return placeBidExact(cur, "B", Math.max(nextPrice(cur.lot), open), Date.now(), timerMs);
        }
        if (nextPrice(cur.lot) > limit) return passLot(cur, "B");
        const jump = limit - nextPrice(cur.lot) >= 6 && Math.random() < 0.3 ? 2 : 1;
        const inc = bidAmount(cur.lot, jump) <= limit ? jump : 1;
        return placeBid(cur, "B", inc, Date.now(), timerMs);
      });
    }, delay);
    return () => clearTimeout(t);
  }, [botKey, settings.bot, timerMs]);

  const bid = useCallback((side: Side, inc: number) => setState((s) => placeBid(s, side, inc, Date.now(), timerMs)), [timerMs]);
  const bidExact = useCallback((side: Side, amount: number) => setState((s) => placeBidExact(s, side, amount, Date.now(), timerMs)), [timerMs]);
  const pass = useCallback((side: Side) => setState((s) => passLot(s, side)), []);

  const restart = () => {
    botRef.current = { lotId: null, limit: 0 };
    setState(newGame(pool, Math.random, Date.now(), timerMs, settings.formation));
    setRound((r) => r + 1);
  };

  if (done) return <AuctionResult key={round} data={data} state={state} names={names} solo={solo} onAgain={restart} onSettings={onSettings} />;

  return (
    <View style={k.screen}>
      <GameHeader
        title="Açıq Artırma"
        right={
          <Pressable accessibilityRole="button" accessibilityLabel="Parametrlər" hitSlop={10} onPress={onSettings}>
            <Settings2 size={22} color={color.muted} />
          </Pressable>
        }
      />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={a.body} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <Text style={a.lotCount}>
            LOT <Text style={a.lotCountNum}>{state.lotNo}</Text> · SATILAN <Text style={a.lotCountNum}>{state.log.filter((l) => l.winner).length}</Text>/
            {state.teams.A.slots.length + state.teams.B.slots.length}
          </Text>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <MiniTeam side="A" name={names.A} state={state} />
            <MiniTeam side="B" name={names.B} state={state} isBot={solo} />
          </View>
          {lot ? (
            <View style={{ marginTop: 12, gap: 12 }}>
              <LotCard data={data} lot={lot} phase={state.phase} outcome={state.outcome} names={names} />
              <PriceRow state={state} names={names} now={now} timerMs={timerMs} />
            </View>
          ) : null}
        </ScrollView>
        {lot ? (
          <View style={[a.bar, { paddingBottom: insets.bottom + 12, gap: 12 }]}>
            <BidControls side="A" state={state} names={names} showName={!solo} onBid={bid} onBidExact={bidExact} onPass={pass} />
            {!solo ? <BidControls side="B" state={state} names={names} showName onBid={bid} onBidExact={bidExact} onPass={pass} /> : null}
          </View>
        ) : null}
      </KeyboardAvoidingView>
    </View>
  );
}

// ---- settings parts -------------------------------------------------------------------------------------
const code = (f: Formation) => POS_ORDER.map((pos) => f[pos] ?? 0).join("-");
const sameFormation = (x: Formation, y: Formation) => POS_ORDER.every((pos) => (x[pos] ?? 0) === (y[pos] ?? 0));
const lineupText = (f: Formation) =>
  POS_ORDER.filter((pos) => (f[pos] ?? 0) > 0)
    .map((pos) => `${f[pos]} ${POSITION_NAME[pos]!.toLowerCase()}`)
    .join(", ");

export function rules(f: Formation, mystery: boolean) {
  return [
    "Hər komandanın 20 ₼ büdcəsi var, hər komanda 5 oyunçu alır — 10 oyunçunun hamısı satılır.",
    isFree(f) ? "Sərbəst rejim: mövqe yoxdur, 10 təsadüfi oyunçu hərraca çıxır." : `Heyət: ${lineupText(formationTotal(f) === TEAM_SIZE ? f : DEFAULT_FORMATION)}.`,
    "Hər lotu növbə ilə bir oyunçu açır və ən azı 1 ₼ təklif etməlidir.",
    "Rəqib ya artırır, ya da keçir. Keçsə, oyunçu son təklif verənə gedir.",
    "Təklifi düymələrlə və ya məbləği yazaraq ver — məsələn, birbaşa 20 ₼.",
    mystery ? "Gizli oyunçu: ad yox, ipucu görünür. Kim olduğu satışdan sonra açılır." : "Pulu bitən komandanın qalan oyunçuları 0 ₼-a gəlir.",
    "Sonda sistem hər oyunçuya reytinq verir və güclü komanda qalib olur.",
    `Kimya: hər cüt oyunçu üçün eyni klub +${CHEM.club}, eyni ölkə +${CHEM.country}, eyni liqa +${CHEM.league} (maksimum +${CHEM.cap}).`,
  ];
}

export function Rules({ formation, mystery }: { formation: Formation; mystery: boolean }) {
  return (
    <View style={a.rules}>
      {rules(formation, mystery).map((r, i) => (
        <View key={i} style={{ flexDirection: "row", gap: 10 }}>
          <View style={a.ruleNum}>
            <Text style={a.ruleNumText}>{i + 1}</Text>
          </View>
          <Text style={a.ruleText}>{r}</Text>
        </View>
      ))}
    </View>
  );
}

export function SwitchRow({ title, text, value, onChange, tint = color.accent, icon }: { title: string; text: string; value: boolean; onChange: (v: boolean) => void; tint?: string; icon?: ReactNode }) {
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      onPress={() => {
        tap();
        onChange(!value);
      }}
      style={[k.option, { marginTop: 10, gap: 12 }, value && { borderColor: tint }]}
    >
      {icon ? <View style={[a.switchIcon, { backgroundColor: value ? tint : color.page2 }]}>{icon}</View> : null}
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={k.optionTitle}>{title}</Text>
        <Text style={[k.optionSub, { textAlign: "left" }]}>{text}</Text>
      </View>
      <Switch
        value={value}
        onValueChange={(v) => {
          tap();
          onChange(v);
        }}
        trackColor={{ false: "#2a3246", true: tint }}
        thumbColor={Platform.OS === "android" ? color.ink : undefined}
        ios_backgroundColor="#2a3246"
      />
    </Pressable>
  );
}

function MiniPitch({ formation }: { formation: Formation }) {
  const positions = formationSlots(formation);
  const spots = pitchSpots(positions);
  return (
    <View style={a.miniPitch}>
      <View style={[a.pitchHalf]} />
      {positions.map((pos, i) => (
        <View key={`${code(formation)}-${i}`} style={[a.miniDot, { left: `${spots[i]![0]}%`, top: `${spots[i]![1]}%`, borderColor: "rgba(255,255,255,0.8)", backgroundColor: "#0b1430" }]}>
          <Text style={[a.miniDotText, { color: POS_TINT[pos]?.fg ?? color.soft }]}>{POS_SHORT[pos]}</Text>
        </View>
      ))}
    </View>
  );
}

export function FormationPicker({ value, onChange }: { value: Formation; onChange: (f: Formation) => void }) {
  const free = isFree(value);
  const f = { ...DEFAULT_FORMATION, ...value };
  const total = formationTotal(f);
  const ok = total === TEAM_SIZE;
  const set = (pos: Pos, d: number) => {
    const next = Math.max(0, Math.min(TEAM_SIZE, (f[pos] ?? 0) + d));
    if (d > 0 && total >= TEAM_SIZE) return;
    tap();
    onChange({ ...f, [pos]: next });
  };
  return (
    <View>
      <Text style={k.label}>{caps("Heyət filteri")}</Text>
      <SwitchRow
        title="Sərbəst rejim — mövqesiz"
        text="10 təsadüfi oyunçu, istənilən mövqedən"
        value={free}
        onChange={(v) => onChange(v ? FREE_FORMATION : DEFAULT_FORMATION)}
      />
      {free ? (
        <Text style={a.freeNote}>
          Oyunçular mövqeyə görə bölünmür: hər lotda istənilən mövqedən təsadüfi futbolçu çıxır. Hər komanda 5 oyunçu yığır, sonda sistem reytinqləri hesablayıb qalibi elan edir.
        </Text>
      ) : (
        <View style={{ marginTop: 10, gap: 10 }}>
          <View style={a.presets}>
            {FORMATION_PRESETS.map((p) => {
              const on = sameFormation(p.f, f);
              return (
                <Pressable
                  key={p.key}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on }}
                  onPress={() => {
                    tap();
                    onChange(p.f);
                  }}
                  style={[a.preset, on && { backgroundColor: color.accent, borderColor: color.accent }]}
                >
                  <Text style={[a.presetText, on && { color: color.ink }]}>
                    {p.label} <Text style={{ color: on ? "rgba(255,255,255,0.75)" : color.muted }}>{code(p.f)}</Text>
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <View style={{ flexDirection: "row", gap: 10 }}>
            <View style={a.steppers}>
              {POS_ORDER.map((pos) => {
                const n = f[pos] ?? 0;
                return (
                  <View key={pos} style={[a.stepper, n === 0 && { borderStyle: "dashed" }]}>
                    <PosBadge pos={pos} />
                    <View style={a.stepperRow}>
                      <Pressable accessibilityRole="button" accessibilityLabel={`${POSITION_NAME[pos]}: azalt`} disabled={n === 0} onPress={() => set(pos, -1)} style={[a.stepBtn, n === 0 && { opacity: 0.35 }]}>
                        <Text style={a.stepBtnText}>−</Text>
                      </Pressable>
                      <Text style={[a.stepNum, n === 0 && { fontSize: 11, color: color.faint }]}>{n === 0 ? "BAĞLI" : n}</Text>
                      <Pressable accessibilityRole="button" accessibilityLabel={`${POSITION_NAME[pos]}: artır`} disabled={total >= TEAM_SIZE} onPress={() => set(pos, 1)} style={[a.stepBtn, total >= TEAM_SIZE && { opacity: 0.35 }]}>
                        <Text style={a.stepBtnText}>+</Text>
                      </Pressable>
                    </View>
                  </View>
                );
              })}
            </View>
            <MiniPitch formation={ok ? f : DEFAULT_FORMATION} />
          </View>
          <Text style={[a.formTotal, { color: ok ? color.good : color.bad }]}>
            Heyət: {total}/{TEAM_SIZE} oyunçu{ok ? "" : " · Cəm 5 oyunçu olmalıdır."}
          </Text>
        </View>
      )}
    </View>
  );
}

const a = StyleSheet.create({
  body: { paddingHorizontal: 16, paddingBottom: 16 },
  bar: { paddingHorizontal: 16, paddingTop: 10, borderTopWidth: 1, borderTopColor: "rgba(255,255,255,0.06)", backgroundColor: color.page },
  ghost: { flex: 1, backgroundColor: "transparent", borderWidth: 1, borderColor: color.lineStrong },
  lotCount: { marginTop: 4, marginBottom: 10, fontFamily: font.bodySemi, fontSize: 12, letterSpacing: 1.6, color: color.muted },
  lotCountNum: { fontFamily: font.num, color: color.ink },

  pos: { width: 40, height: 22, alignItems: "center", justifyContent: "center" },
  posText: { fontFamily: font.displayHeavy, fontSize: 11, letterSpacing: 1 },

  mini: { flex: 1, padding: 8, borderWidth: 1, borderColor: "rgba(255,255,255,0.1)", backgroundColor: "rgba(11,14,20,0.85)" },
  miniName: { flex: 1, fontFamily: font.displayHeavy, fontSize: 14, color: color.ink },
  miniMoney: { fontFamily: font.num, fontSize: 15, color: color.ink },
  miniSlots: { marginTop: 7, flexDirection: "row", gap: 3 },
  miniSlot: { flex: 1, height: 22, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: "rgba(255,255,255,0.12)" },
  miniSlotText: { fontFamily: font.displayHeavy, fontSize: 9 },
  miniNote: { marginTop: 5, fontFamily: font.bodySemi, fontSize: 10, letterSpacing: 0.8, color: color.faint },

  lot: { padding: 14, borderWidth: 1, borderColor: "rgba(125,211,252,0.2)", backgroundColor: "#121a30", overflow: "hidden" },
  lotTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
  lotQ: { fontFamily: font.displayBlack, fontSize: 38, lineHeight: 40, color: "rgba(255,211,110,0.8)" },
  lotQText: { marginTop: 2, fontFamily: font.displayHeavy, fontSize: 10, lineHeight: 12, letterSpacing: 1.6, color: color.gold },
  tier: { borderWidth: 1, paddingHorizontal: 8, paddingVertical: 3 },
  tierText: { fontFamily: font.displayHeavy, fontSize: 11, letterSpacing: 1.4 },
  lotName: { marginTop: 8, textAlign: "center", fontFamily: font.displayHeavy, fontSize: 24, lineHeight: 27, color: color.ink },
  lotLine: { marginTop: 6, flexDirection: "row", flexWrap: "wrap", justifyContent: "center", alignItems: "center", columnGap: 12, rowGap: 4 },
  lotBit: { flexDirection: "row", alignItems: "center", gap: 5 },
  lotMeta: { textAlign: "center", fontFamily: font.body, fontSize: 13, color: color.muted },
  stats: { marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: "rgba(255,255,255,0.1)", flexDirection: "row" },
  statValue: { fontFamily: font.displayHeavy, fontSize: 18, color: color.ink },
  statLabel: { fontFamily: font.bodySemi, fontSize: 10, letterSpacing: 1.4, color: color.faint },
  mysteryEyebrow: { fontFamily: font.displayHeavy, fontSize: 11, letterSpacing: 2, color: color.gold },
  mysteryQ: { width: 96, height: 96, borderRadius: 48, borderWidth: 2, borderStyle: "dashed", borderColor: "rgba(255,194,61,0.5)", backgroundColor: "rgba(255,194,61,0.05)", alignItems: "center", justifyContent: "center" },
  mysteryQText: { fontFamily: font.displayBlack, fontSize: 46, color: color.goldHi },

  stampWrap: { position: "absolute", left: 0, right: 0, bottom: 12, alignItems: "center" },
  stamp: { flexDirection: "row", alignItems: "center", gap: 10, borderWidth: 3, paddingHorizontal: 14, paddingVertical: 5, backgroundColor: "rgba(0,0,0,0.85)" },
  stampText: { fontFamily: font.displayBlack, fontSize: 22, letterSpacing: 2 },
  stampWho: { borderLeftWidth: 1, borderLeftColor: "rgba(255,255,255,0.2)", paddingLeft: 10, maxWidth: 140 },
  stampName: { fontFamily: font.displayHeavy, fontSize: 13, color: color.ink },
  stampPrice: { fontFamily: font.body, fontSize: 11, color: color.muted },

  priceRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 26 },
  priceLabel: { fontFamily: font.bodySemi, fontSize: 10, letterSpacing: 2.2, color: color.faint },
  price: { fontFamily: font.displayBlack, fontSize: 44, lineHeight: 50, color: color.ink },
  priceWho: { fontFamily: font.bodyBold, fontSize: 13 },
  timerText: { fontFamily: font.num, fontSize: 24, color: color.ink },

  ctrlName: { fontFamily: font.displayHeavy, fontSize: 14, letterSpacing: 0.6 },
  ctrlStatus: { marginLeft: "auto", fontFamily: font.bodySemi, fontSize: 10, letterSpacing: 1.2, color: color.muted },
  bid: { flex: 1, height: 48, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: "rgba(255,255,255,0.12)", backgroundColor: "rgba(255,255,255,0.05)" },
  bidText: { fontFamily: font.displayHeavy, fontSize: 16, color: color.ink },
  pass: { backgroundColor: "#b91c1c", borderColor: "transparent" },
  amount: { flex: 1, height: 42, flexDirection: "row", alignItems: "center", borderWidth: 1, borderColor: "rgba(255,255,255,0.15)", backgroundColor: "rgba(255,255,255,0.05)", paddingLeft: 10, paddingRight: 10 },
  amountInput: { flex: 1, height: "100%", fontFamily: font.bodyMedium, fontSize: 14, color: color.ink, ...(Platform.OS === "web" ? ({ outlineStyle: "none" } as object) : null) },
  amountUnit: { fontFamily: font.bodySemi, fontSize: 14, color: color.muted },
  offer: { height: 42, paddingHorizontal: 14, alignItems: "center", justifyContent: "center" },
  offerText: { fontFamily: font.displayHeavy, fontSize: 14, letterSpacing: 0.6 },

  resultEyebrow: { marginTop: 8, textAlign: "center", fontFamily: font.bodyBold, fontSize: 12, letterSpacing: 3, color: color.gold },
  resultTitle: { marginTop: 6, textAlign: "center", fontFamily: font.displayBlack, fontSize: 30, lineHeight: 33, color: color.ink },
  resultNote: { marginTop: 6, textAlign: "center", fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.muted },
  vs: { marginTop: 12, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 22 },
  vsScore: { fontFamily: font.num, fontSize: 46 },
  vsText: { fontFamily: font.bodySemi, fontSize: 12, letterSpacing: 3, color: color.dim },
  teamCard: { padding: 14, borderWidth: 1, borderColor: "rgba(255,255,255,0.1)", backgroundColor: "rgba(11,14,20,0.85)" },
  teamName: { flex: 1, fontFamily: font.displayHeavy, fontSize: 20 },
  winBadge: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8, paddingVertical: 3, backgroundColor: color.gold },
  winText: { fontFamily: font.displayHeavy, fontSize: 12, letterSpacing: 1, color: color.onGold },
  teamTotal: { marginTop: 4, fontFamily: font.num, fontSize: 40, color: color.ink },
  teamTotalSub: { fontFamily: font.body, fontSize: 13, color: color.faint },
  teamSplit: { fontFamily: font.body, fontSize: 13, color: color.muted },
  pitch: { height: 380, overflow: "hidden", borderWidth: 1, borderColor: "rgba(255,255,255,0.08)", backgroundColor: "#0c261a" },
  pitchCircle: { position: "absolute", left: "50%", top: -60, width: 120, height: 120, marginLeft: -60, borderRadius: 60, borderWidth: 1, borderColor: "rgba(255,255,255,0.12)" },
  pitchBox: { position: "absolute", left: "50%", bottom: 0, width: 120, height: 44, marginLeft: -60, borderWidth: 1, borderBottomWidth: 0, borderColor: "rgba(255,255,255,0.12)" },
  pitchHalf: { position: "absolute", left: 0, right: 0, top: "50%", height: 1, backgroundColor: "rgba(255,255,255,0.12)" },
  spot: { position: "absolute", width: 90, marginLeft: -45, marginTop: -20, alignItems: "center" },
  spotRating: { position: "absolute", right: -10, bottom: -4, paddingHorizontal: 3, backgroundColor: color.gold },
  spotRatingText: { fontFamily: font.displayHeavy, fontSize: 11, color: "#000" },
  spotChem: { position: "absolute", left: -10, top: -4, paddingHorizontal: 3, borderRadius: 4, backgroundColor: color.good },
  spotChemText: { fontFamily: font.displayHeavy, fontSize: 10, color: "#05231a" },
  spotName: { marginTop: 3, maxWidth: 90, fontFamily: font.displayHeavy, fontSize: 12, color: color.ink, textShadowColor: "#000", textShadowRadius: 4 },
  spotPrice: { fontFamily: font.body, fontSize: 10, color: color.muted },
  barLabel: { fontFamily: font.body, fontSize: 13, color: color.soft },
  barValue: { fontFamily: font.bodyBold, fontSize: 13, color: color.ink },
  barTrack: { marginTop: 5, height: 6, backgroundColor: "rgba(255,255,255,0.08)", overflow: "hidden" },
  barFill: { height: "100%" },
  chemBox: { marginTop: 14, paddingTop: 10, borderTopWidth: 1, borderTopColor: "rgba(255,255,255,0.08)" },
  chemTitle: { fontFamily: font.bodyBold, fontSize: 11, letterSpacing: 1.6, color: color.muted },
  chemRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 7, borderBottomWidth: 1, borderBottomColor: "rgba(255,255,255,0.05)" },
  chemIcon: { width: 28, height: 28, borderRadius: 6, backgroundColor: "rgba(255,255,255,0.06)", alignItems: "center", justifyContent: "center" },
  chemName: { fontFamily: font.bodyBold, fontSize: 13, color: color.ink },
  chemSub: { fontFamily: font.body, fontSize: 11, color: color.faint },
  chemPts: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6, backgroundColor: "rgba(52,211,153,0.15)" },
  chemPtsText: { fontFamily: font.bodyBold, fontSize: 13, color: color.good },
  chemNone: { marginTop: 6, fontFamily: font.body, fontSize: 13, lineHeight: 18, color: color.muted },
  bestBuy: { marginTop: 8, fontFamily: font.body, fontSize: 13, color: color.muted },

  rules: { marginTop: 14, gap: 8, padding: 14, borderRadius: 14, backgroundColor: color.page2 },
  ruleNum: { width: 20, height: 20, borderRadius: 10, backgroundColor: "rgba(61,107,255,0.2)", alignItems: "center", justifyContent: "center" },
  ruleNumText: { fontFamily: font.bodyBold, fontSize: 11, color: color.accentHi },
  ruleText: { flex: 1, fontFamily: font.body, fontSize: 13, lineHeight: 18, color: color.inkSoft },
  switchIcon: { width: 38, height: 38, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  freeNote: { marginTop: 10, padding: 12, borderRadius: 12, borderWidth: 1, borderStyle: "dashed", borderColor: color.lineStrong, fontFamily: font.body, fontSize: 13, lineHeight: 19, color: color.inkSoft },
  presets: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  preset: { paddingHorizontal: 10, paddingVertical: 8, borderRadius: 10, borderWidth: 1.5, borderColor: color.lineStrong, backgroundColor: color.surface },
  presetText: { fontFamily: font.displayHeavy, fontSize: 13, color: color.ink },
  steppers: { flex: 1, flexDirection: "row", flexWrap: "wrap", gap: 6 },
  stepper: { width: "48.5%", alignItems: "center", gap: 6, paddingVertical: 8, borderRadius: 12, borderWidth: 1, borderColor: color.lineStrong, backgroundColor: color.surface },
  stepperRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  stepBtn: { width: 28, height: 28, borderRadius: 8, backgroundColor: color.page2, alignItems: "center", justifyContent: "center" },
  stepBtnText: { fontFamily: font.displayHeavy, fontSize: 18, color: color.ink },
  stepNum: { minWidth: 34, textAlign: "center", fontFamily: font.displayBlack, fontSize: 20, color: color.ink },
  miniPitch: { width: 108, aspectRatio: 3 / 4, borderRadius: 10, overflow: "hidden", borderWidth: 1, borderColor: "rgba(255,255,255,0.1)", backgroundColor: "#0c261a" },
  miniDot: { position: "absolute", width: 30, height: 30, marginLeft: -15, marginTop: -15, borderRadius: 15, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  miniDotText: { fontFamily: font.displayHeavy, fontSize: 9 },
  formTotal: { fontFamily: font.bodyBold, fontSize: 13 },
});
