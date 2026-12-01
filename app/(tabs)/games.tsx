import { View } from "react-native";
import { GAMES } from "../../src/levels";
import { GameRow } from "../../src/ui/GameRow";
import { Body, Screen, Title } from "../../src/ui/kit";

export default function Games() {
  return (
    <Screen scroll>
      <Title style={{ marginTop: 12 }}>Oyunlar</Title>
      <Body style={{ marginTop: 6, marginBottom: 18 }}>
        Hər oyunda 60 səviyyə: asan, normal və çətin. Səviyyəni udanda növbəti açılır.
      </Body>
      <View style={{ gap: 10 }}>
        {GAMES.map((game) => (
          <GameRow key={game.key} game={game} />
        ))}
      </View>
    </Screen>
  );
}
