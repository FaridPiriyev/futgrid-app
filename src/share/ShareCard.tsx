import { Crown, Flame } from "lucide-react-native";
import { forwardRef, type ComponentRef } from "react";
import { Image, StyleSheet, Text, View, type ViewStyle } from "react-native";
import Svg, { Circle, Defs, LinearGradient, RadialGradient, Rect, Stop } from "react-native-svg";
import { findGame } from "../catalog";
import { caps, groupDigits } from "../lib/text";
import { color, font } from "../theme";
import type { ShareData, ShareStat } from "./types";

/**
 * The picture that gets shared: 1080×1350 (Instagram post size), drawn at any width and
 * scaled. All numbers below are in 1080-wide units and go through u().
 */

export const CARD_W = 1080;
export const CARD_H = 1350;

export type CardPlayer = {
  name: string;
  handle?: string | null;
  avatar?: string | null;
  rating?: number | null;
  rank?: number | null;
};

const BG = "#070b18";
const LOGO = require("../../assets/icon.png");
const SIDE = [color.accentHi, color.gold] as const;

export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const letters = words.length > 1 ? words[0][0] + words[1][0] : (words[0] ?? "?").slice(0, 1);
  return caps(letters);
}

type Props = { data: ShareData; player: CardPlayer; streak: number; width: number };

export type CardRef = ComponentRef<typeof View>;

export const ShareCard = forwardRef<CardRef, Props>(function ShareCard({ data, player, streak, width }, ref) {
  const k = width / CARD_W;
  const u = (n: number) => n * k;
  const game = findGame(data.game);
  const gold = data.kind === "duel" ? data.winner !== null : data.kind === "solo" && /REKORD|MÜKƏMMƏL|ƏLA/.test(data.verdict);
  const chip = data.chip ?? caps(game?.title ?? "FutGrid");

  return (
    <View ref={ref} collapsable={false} style={{ width, height: u(CARD_H), backgroundColor: BG, overflow: "hidden" }}>
      {/* cover, fading into the background */}
      {game ? (
        <Image source={game.image} style={{ position: "absolute", left: 0, top: 0, width, height: u(640) }} resizeMode="cover" />
      ) : null}
      <Svg style={{ position: "absolute", left: 0, top: 0 }} width={width} height={u(CARD_H)}>
        <Defs>
          <LinearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={BG} stopOpacity="0.55" />
            <Stop offset="0.28" stopColor={BG} stopOpacity="0" />
            <Stop offset="0.6" stopColor={BG} stopOpacity="0.35" />
            <Stop offset="1" stopColor={BG} stopOpacity="1" />
          </LinearGradient>
          <RadialGradient id="glow" cx="0.5" cy="0.5" r="0.5">
            <Stop offset="0" stopColor={gold ? color.gold : color.accent} stopOpacity="0.28" />
            <Stop offset="0.65" stopColor={gold ? color.gold : color.accent} stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width={width} height={u(662)} fill="url(#fade)" />
        <Rect x={u(140)} y={u(520)} width={u(800)} height={u(800)} fill="url(#glow)" />
      </Svg>

      {/* top bar */}
      <View style={{ position: "absolute", left: u(56), right: u(56), top: u(48), flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: u(16) }}>
          <Image source={LOGO} style={{ width: u(76), height: u(76), borderRadius: u(38), borderWidth: u(3), borderColor: "rgba(255,255,255,0.9)" }} />
          <Text style={{ fontFamily: font.displayBlack, fontSize: u(46), letterSpacing: u(3), color: color.gold }}>FUTGRID</Text>
        </View>
        <View style={{ paddingHorizontal: u(24), paddingVertical: u(10), borderRadius: 999, backgroundColor: "rgba(5,6,10,0.72)", borderWidth: u(2), borderColor: "rgba(255,255,255,0.25)", maxWidth: u(560) }}>
          <Text numberOfLines={1} style={{ fontFamily: font.displayHeavy, fontSize: u(30), letterSpacing: u(2), color: color.ink }}>
            {chip}
          </Text>
        </View>
      </View>

      {data.kind === "duel" ? <Duel data={data} player={player} u={u} /> : data.kind === "wordle" ? <Wordle data={data} player={player} u={u} /> : <Solo data={data} player={player} streak={streak} u={u} />}

      {/* footer */}
      <View style={{ position: "absolute", left: u(56), right: u(56), bottom: u(52), flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Text style={{ fontFamily: font.displayBlack, fontSize: u(44), letterSpacing: u(1), color: color.ink }}>futgrid.az</Text>
        <View style={{ backgroundColor: color.gold, borderRadius: 999, paddingHorizontal: u(26), paddingVertical: u(13) }}>
          <Text style={{ fontFamily: font.bodySemi, fontSize: u(26), color: color.onGold }}>Sən də oyna →</Text>
        </View>
      </View>
    </View>
  );
});

type U = (n: number) => number;

function Ring({ size, u, children, tint }: { size: number; u: U; children: React.ReactNode; tint?: string }) {
  return (
    <View style={{ width: u(size), height: u(size) }}>
      <Svg style={StyleSheet.absoluteFill} width={u(size)} height={u(size)}>
        <Defs>
          <LinearGradient id={`ring${tint ?? ""}`} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={tint ?? color.gold} />
            <Stop offset="0.5" stopColor={tint ? tint : "#ffe29a"} />
            <Stop offset="1" stopColor={tint ?? color.accent} />
          </LinearGradient>
        </Defs>
        <Circle cx={u(size / 2)} cy={u(size / 2)} r={u(size / 2 - 4)} stroke={`url(#ring${tint ?? ""})`} strokeWidth={u(7)} fill={BG} />
      </Svg>
      <View style={{ position: "absolute", left: u(13), top: u(13), right: u(13), bottom: u(13), borderRadius: 999, overflow: "hidden" }}>{children}</View>
    </View>
  );
}

function Face({ name, avatar, size, u, base = color.accentLo }: { name: string; avatar?: string | null; size: number; u: U; base?: string }) {
  return (
    <Ring size={size} u={u}>
      {avatar ? (
        <Image source={{ uri: avatar }} style={{ width: "100%", height: "100%" }} resizeMode="cover" />
      ) : (
        <View style={{ flex: 1, backgroundColor: base, alignItems: "center", justifyContent: "center" }}>
          <Text style={{ fontFamily: font.displayBlack, fontSize: u(size * 0.42), color: color.ink }}>{initials(name)}</Text>
        </View>
      )}
    </Ring>
  );
}

function Me({ player, top, size, nameSize, u }: { player: CardPlayer; top: number; size: number; nameSize: number; u: U }) {
  const rating = player.rating ? `★ ${groupDigits(player.rating)}${player.rank ? ` · #${player.rank}` : ""}` : null;
  return (
    <View style={{ position: "absolute", left: 0, right: 0, top: u(top), alignItems: "center" }}>
      <Face name={player.name} avatar={player.avatar} size={size} u={u} />
      <Text numberOfLines={1} style={{ fontFamily: font.displayBlack, fontSize: u(nameSize), color: color.ink, marginTop: u(14), maxWidth: u(960) }}>
        {caps(player.name)}
      </Text>
      {player.handle || rating ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: u(14), marginTop: u(12) }}>
          {player.handle ? <Text style={{ fontFamily: font.bodySemi, fontSize: u(28), color: color.muted }}>@{player.handle}</Text> : null}
          {rating ? (
            <View style={{ paddingHorizontal: u(18), paddingVertical: u(6), borderRadius: 999, backgroundColor: "rgba(255,194,61,0.14)", borderWidth: u(2), borderColor: "rgba(255,194,61,0.4)" }}>
              <Text style={{ fontFamily: font.num, fontSize: u(26), color: color.gold }}>{rating}</Text>
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

function BigScore({ score, tail, after, size, u, style }: { score: string; tail?: string; after?: string; size: number; u: U; style?: ViewStyle }) {
  return (
    <Text
      style={[
        { fontFamily: font.num, fontSize: u(size), lineHeight: u(size * 1.08), color: color.ink, textAlign: "center", textShadowColor: "rgba(61,107,255,0.55)", textShadowRadius: u(40) },
        style as object,
      ]}
    >
      {score}
      {/* A word after the number ("12 xal") is set smaller than the number; "/10" stays big. */}
      {tail ? <Text style={[{ color: color.faint }, tail.startsWith(" ") && { fontSize: u(size * 0.36) }]}>{tail}</Text> : null}
      {after ?? null}
    </Text>
  );
}

const TONE = { good: color.good, gold: color.gold, bad: color.bad } as const;

function Solo({ data, player, streak, u }: { data: Extract<ShareData, { kind: "solo" }>; player: CardPlayer; streak: number; u: U }) {
  const stats: ShareStat[] = [...(data.stats ?? []).slice(0, 2)];
  return (
    <>
      <Me player={player} top={400} size={180} nameSize={70} u={u} />
      <View style={{ position: "absolute", left: u(40), right: u(40), top: u(data.line ? 770 : 790), alignItems: "center" }}>
        <Text style={{ fontFamily: font.displayBlack, fontSize: u(44), letterSpacing: u(4), color: color.gold }}>{data.verdict}</Text>
        <BigScore score={data.score} tail={data.tail} size={Math.min(170, Math.floor(1500 / Math.max(1, data.score.length + (data.tail?.startsWith(" ") ? data.tail.length * 0.36 : data.tail?.length ?? 0))))} u={u} />
        {data.line ? (
          <Text numberOfLines={2} style={{ fontFamily: font.bodySemi, fontSize: u(28), color: color.muted, textAlign: "center", marginTop: u(4) }}>
            {data.line}
          </Text>
        ) : null}
      </View>
      <View style={{ position: "absolute", left: u(56), right: u(56), bottom: u(150), flexDirection: "row", gap: u(18) }}>
        {stats.map((st) => (
          <Tile key={st.label} u={u} label={st.label} value={<Text style={{ fontFamily: font.num, fontSize: u(46), color: st.tone ? TONE[st.tone] : color.ink }}>{st.value}</Text>} />
        ))}
        <Tile
          u={u}
          value={
            <View style={{ flexDirection: "row", alignItems: "center", gap: u(6) }}>
              <Flame size={u(40)} color={streak > 0 ? color.gold : color.dim} />
              <Text style={{ fontFamily: font.num, fontSize: u(46), color: streak > 0 ? color.gold : color.dim }}>{streak}</Text>
            </View>
          }
          label="gün seriya"
        />
      </View>
    </>
  );
}

function Tile({ value, label, u }: { value: React.ReactNode; label: string; u: U }) {
  return (
    <View style={{ flex: 1, alignItems: "center", paddingVertical: u(20), borderRadius: u(26), backgroundColor: "rgba(255,255,255,0.05)", borderWidth: u(2), borderColor: "rgba(255,255,255,0.09)" }}>
      <View style={{ height: u(58), justifyContent: "center" }}>
        {value}
      </View>
      <Text numberOfLines={1} style={{ fontFamily: font.body, fontSize: u(24), color: color.muted }}>
        {label}
      </Text>
    </View>
  );
}

const SQUARE = { g: color.good, y: color.gold, x: "#2b3452" } as const;

function Wordle({ data, player, u }: { data: Extract<ShareData, { kind: "wordle" }>; player: CardPlayer; u: U }) {
  const cols = Math.max(1, ...data.rows.map((r) => r.length));
  const sq = Math.min(58, Math.floor(520 / cols) - 10, Math.floor(360 / Math.max(1, data.rows.length)) - 10);
  return (
    <>
      <Me player={player} top={420} size={160} nameSize={60} u={u} />
      <View style={{ position: "absolute", left: 0, right: 0, top: u(740), flexDirection: "row", justifyContent: "center", alignItems: "center", gap: u(56) }}>
        <View style={{ gap: u(10) }}>
          {data.rows.map((row, i) => (
            <View key={i} style={{ flexDirection: "row", gap: u(10) }}>
              {row.map((c, j) => (
                <View key={j} style={{ width: u(sq), height: u(sq), borderRadius: u(12), backgroundColor: SQUARE[c] }} />
              ))}
            </View>
          ))}
        </View>
        <BigScore score={data.score} tail={data.tail} size={130} u={u} />
      </View>
      {data.line ? (
        <Text numberOfLines={2} style={{ position: "absolute", left: u(60), right: u(60), bottom: u(150), fontFamily: font.bodySemi, fontSize: u(28), color: color.muted, textAlign: "center" }}>
          {data.line}
        </Text>
      ) : null}
    </>
  );
}

function Duel({ data, player, u }: { data: Extract<ShareData, { kind: "duel" }>; player: CardPlayer; u: U }) {
  const [a, b] = data.players;
  const nameOf = (i: 0 | 1) => (data.me === i ? player.name : data.players[i].name);
  const verdict = data.winner === null ? "HEÇ-HEÇƏ" : `${caps(nameOf(data.winner))} QAZANDI`;
  const side = (i: 0 | 1) => {
    const p = { name: nameOf(i), avatar: data.me === i ? player.avatar : null };
    const lost = data.winner !== null && data.winner !== i;
    return (
      <View style={{ width: u(330), alignItems: "center", opacity: lost ? 0.8 : 1 }}>
        <View style={{ height: u(64), justifyContent: "flex-end" }}>{data.winner === i ? <Crown size={u(54)} color={color.gold} fill={color.gold} /> : null}</View>
        <Face name={p.name} avatar={p.avatar} size={210} u={u} base={i === 0 ? color.accentLo : "#9a6a08"} />
        <Text numberOfLines={1} style={{ fontFamily: font.displayBlack, fontSize: u(62), color: SIDE[i], marginTop: u(12), maxWidth: u(330) }}>
          {caps(p.name)}
        </Text>
      </View>
    );
  };
  return (
    <>
      <View style={{ position: "absolute", left: 0, right: 0, top: u(450), flexDirection: "row", justifyContent: "center", alignItems: "center", gap: u(40) }}>
        {side(0)}
        <Text style={{ fontFamily: font.displayBlack, fontSize: u(64), color: "rgba(255,255,255,0.55)", marginTop: u(40) }}>VS</Text>
        {side(1)}
      </View>
      <View style={{ position: "absolute", left: u(40), right: u(40), top: u(880), alignItems: "center" }}>
        <Text numberOfLines={1} style={{ fontFamily: font.displayBlack, fontSize: u(44), letterSpacing: u(4), color: color.gold }}>
          {verdict}
        </Text>
        <BigScore score={`${a.score}`} tail="–" size={190} u={u} after={`${b.score}`} />
      </View>
      <Text numberOfLines={2} style={{ position: "absolute", left: u(60), right: u(60), bottom: u(150), fontFamily: font.bodySemi, fontSize: u(28), color: color.muted, textAlign: "center" }}>
        {data.line ?? "Revanş istəyən? Futbol biliyini sına."}
      </Text>
    </>
  );
}
