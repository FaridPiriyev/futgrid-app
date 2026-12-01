import { CloudUpload, RotateCcw } from "lucide-react-native";
import { Alert, StyleSheet, Text, View } from "react-native";
import { GAMES, levelCount } from "../../src/levels";
import { useProgress } from "../../src/progress";
import { color, font, radius } from "../../src/theme";
import { Body, Button, Label, Num, Screen, Title } from "../../src/ui/kit";

export default function Profile() {
  const { stars, totalStars, pendingCount, reset } = useProgress();
  const won = GAMES.reduce((sum, g) => sum + Object.values(stars[g.key] ?? {}).filter((n) => n > 0).length, 0);
  const all = GAMES.reduce((sum, g) => sum + levelCount(g.key), 0);

  return (
    <Screen scroll>
      <Title style={{ marginTop: 12 }}>Profil</Title>

      <View style={s.stats}>
        <View style={s.stat}>
          <Num style={s.big}>{totalStars()}</Num>
          <Label>Ulduz</Label>
        </View>
        <View style={s.stat}>
          <Num style={s.big}>
            {won}
            <Text style={s.of}> / {all}</Text>
          </Num>
          <Label>Səviyyə</Label>
        </View>
      </View>

      <View style={{ gap: 8, marginTop: 18 }}>
        {GAMES.map((g) => {
          const done = Object.values(stars[g.key] ?? {}).filter((n) => n > 0).length;
          return (
            <View key={g.key} style={s.row}>
              <Text style={s.game}>{g.title}</Text>
              <Text style={s.value}>
                {done}/{levelCount(g.key)} · {totalStars(g.key)} ★
              </Text>
            </View>
          );
        })}
      </View>

      <View style={s.sync}>
        <CloudUpload size={22} color={color.accentHi} />
        <View style={{ flex: 1 }}>
          <Text style={s.syncTitle}>Hesabla sinxronizasiya tezliklə</Text>
          <Body style={{ fontSize: 14, lineHeight: 20, marginTop: 4 }}>
            İrəliləyişin telefonda saxlanılır. Hesaba giriş əlavə olunanda {pendingCount} bitmiş səviyyə futgrid.az
            hesabına köçürüləcək.
          </Body>
        </View>
      </View>

      <Button
        kind="ghost"
        title="İrəliləyişi sıfırla"
        icon={<RotateCcw size={16} color={color.soft} />}
        style={{ marginTop: 24 }}
        onPress={() =>
          Alert.alert("İrəliləyiş silinsin?", "Bütün ulduzlar və açılmış səviyyələr silinəcək. Bunu geri qaytarmaq olmur.", [
            { text: "Ləğv et", style: "cancel" },
            { text: "Sil", style: "destructive", onPress: reset },
          ])
        }
      />
    </Screen>
  );
}

const s = StyleSheet.create({
  stats: { flexDirection: "row", gap: 10, marginTop: 18 },
  stat: {
    flex: 1,
    padding: 16,
    borderRadius: radius.lg,
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: color.line,
    gap: 4,
  },
  big: { fontSize: 34, color: color.gold },
  of: { fontSize: 18, color: color.faint },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: color.line,
  },
  game: { fontFamily: font.bodySemi, fontSize: 15, color: color.soft },
  value: { fontFamily: font.numSemi, fontSize: 14, color: color.muted },
  sync: {
    marginTop: 24,
    flexDirection: "row",
    gap: 12,
    padding: 16,
    borderRadius: radius.lg,
    backgroundColor: color.accentSoft,
  },
  syncTitle: { fontFamily: font.display, fontSize: 18, color: color.ink },
});
