import { Tabs } from "expo-router";
import { color } from "../../src/theme";
import { TabBar } from "../../src/ui/TabBar";

export default function TabsLayout() {
  return (
    <Tabs
      tabBar={(props) => <TabBar state={props.state} emitter={props.emitter} navigateToTab={props.navigateToTab} />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: color.page } }}
    >
      <Tabs.Screen name="index" options={{ title: "Əsas" }} />
      <Tabs.Screen name="games" options={{ title: "Oyunlar" }} />
      <Tabs.Screen name="duel" options={{ title: "Duel" }} />
      <Tabs.Screen name="profile" options={{ title: "Hesab" }} />
      <Tabs.Screen name="search" options={{ title: "Ara" }} />
    </Tabs>
  );
}
