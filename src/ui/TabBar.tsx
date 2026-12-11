import { Gamepad2, House, Search, Swords, UserRound, type LucideIcon } from "lucide-react-native";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { color, font } from "../theme";
import { tap } from "./kit";

/** Tab name (file in app/(tabs)) → label and icon. Order on screen follows the router. */
export const TABS: Record<string, { label: string; Icon: LucideIcon }> = {
  index: { label: "Əsas", Icon: House },
  games: { label: "Oyunlar", Icon: Gamepad2 },
  duel: { label: "Duel", Icon: Swords },
  profile: { label: "Hesab", Icon: UserRound },
  search: { label: "Ara", Icon: Search },
};

type Route = { key: string; name: string };
type Props = {
  state: { index: number; routes: Route[] };
  emitter: {
    emit: (event: { type: "tabPress"; target: string; canPreventDefault: true }) => { defaultPrevented: boolean };
  };
  navigateToTab: (routeKey: string) => void;
};

/**
 * Floating pill tab bar: icon with the label under it, the current tab sits in a darker pill.
 */
export function TabBar({ state, emitter, navigateToTab }: Props) {
  const insets = useSafeAreaInsets();
  return (
    <View pointerEvents="box-none" style={[styles.wrap, { bottom: Math.max(insets.bottom, 10) + 4 }]}>
      <View style={styles.bar} accessibilityRole="tablist">
        {state.routes.map((route, i) => {
          const tab = TABS[route.name];
          if (!tab) return null;
          const focused = state.index === i;
          const { Icon } = tab;
          const tint = focused ? color.ink : color.muted;
          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={tab.label}
              onPress={() => {
                const event = emitter.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
                if (!focused && !event.defaultPrevented) {
                  tap();
                  navigateToTab(route.key);
                }
              }}
              style={({ pressed }) => [styles.item, focused && styles.itemActive, pressed && !focused && { opacity: 0.7 }]}
            >
              <Icon size={23} color={tint} strokeWidth={focused ? 2.4 : 2} />
              <Text style={[styles.label, { color: tint }]} numberOfLines={1}>
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: "absolute", left: 12, right: 12, alignItems: "center" },
  bar: {
    width: "100%",
    maxWidth: 480,
    flexDirection: "row",
    padding: 6,
    borderRadius: 40,
    backgroundColor: "rgba(22,26,38,0.96)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    shadowColor: "#000",
    shadowOpacity: 0.45,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 12,
  },
  item: { flex: 1, height: 62, borderRadius: 32, alignItems: "center", justifyContent: "center", gap: 4 },
  itemActive: { backgroundColor: color.page },
  label: { fontFamily: font.bodySemi, fontSize: 12, letterSpacing: 0.1 },
});
