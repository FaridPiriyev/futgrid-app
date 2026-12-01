import { Tabs } from "expo-router";
import { House, LayoutGrid, UserRound } from "lucide-react-native";
import { color, font } from "../../src/theme";

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: color.ink,
        tabBarInactiveTintColor: color.faint,
        tabBarStyle: { backgroundColor: color.page2, borderTopColor: color.line },
        tabBarLabelStyle: { fontFamily: font.displaySemi, fontSize: 12, letterSpacing: 0.6 },
        sceneStyle: { backgroundColor: color.page },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{ title: "Əsas", tabBarIcon: ({ color: c, size }) => <House color={c} size={size} /> }}
      />
      <Tabs.Screen
        name="games"
        options={{ title: "Oyunlar", tabBarIcon: ({ color: c, size }) => <LayoutGrid color={c} size={size} /> }}
      />
      <Tabs.Screen
        name="profile"
        options={{ title: "Profil", tabBarIcon: ({ color: c, size }) => <UserRound color={c} size={size} /> }}
      />
    </Tabs>
  );
}
