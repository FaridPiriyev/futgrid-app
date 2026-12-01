# FutGrid tətbiqi

İnternetsiz oynanan futbol bilik oyunları (Expo / React Native). Sayt [futgrid.az](https://futgrid.az) ayrı repodadır. Tətbiqin işləməsi üçün sayt lazım deyil: səviyyələr, şriftlər və irəliləyiş tətbiqin içindədir.

Hər oyunda 60 səviyyə var: asan (1-20), normal (21-40) və çətin (41-60). Səviyyəni udanda növbəti açılır, ulduzlar telefonda saxlanılır.

| Oyun | Səviyyədə nə var | Ulduz |
|---|---|---|
| Futbol Wordle | 1 soyad, 6 cəhd | 1-3 cəhd 3★, 4-5 cəhd 2★, 6 cəhd 1★ |
| Yüksək yoxsa Aşağı? | 5-15 futbolçuluq zəncir | qalan can sayı |
| Karyera yolu | 3 karyera | qalan can sayı |
| Futbol X0X | 3×3 cədvəl, bir xətt (3 xana) tamamlanmalıdır | qalan can sayı |
| Klubları sırala | 2 futbolçu | qalan can sayı |

Hər səviyyədə 3 can var, səhv cavab bir can aparır.

## Başlamaq

Node 22.13 və ya daha yenisi lazımdır.

```
npm install
npm run setup
npx expo start
```

`npm run setup` qalan paketləri (react-native, expo-router və s.) Expo versiyasına uyğun versiyalarla quraşdırır. İlk dəfə bir dəfə işlətmək kifayətdir. Sonra `package.json` və `package-lock.json` fayllarını commit et.

## Test etmək

**1. Telefonda, Expo Go ilə (ən sürətlisi)**

Telefona App Store və ya Google Play-dən **Expo Go** tətbiqini yüklə. Kompüterdə `npx expo start` işlət. Android-də Expo Go ilə, iPhone-da kamera ilə QR kodu oxut. Kodda dəyişiklik edib saxlayanda tətbiq özü yenilənir.

Telefon və kompüter eyni Wi-Fi-da olmalıdır. Olmursa, `npx expo start --tunnel` işlət.

Expo Go "SDK versiyası uyğun deyil" yazsa:
```
npx expo install expo@latest
npx expo install --fix
```

**2. Android emulyatorunda**

Android Studio quraşdır və onun içindən virtual telefon (AVD) yarat. `npx expo start` işlət və terminalda `a` bas. iOS simulyatoru yalnız Mac-də işləyir. Windows-da iPhone üçün Expo Go istifadə et.

**3. Brauzerdə (tez baxmaq üçün)**

`npx expo start` işlət və terminalda `w` bas. Görünüş təxminidir: titrəmə və klaviatura kimi telefon funksiyaları brauzerdə işləmir.

**4. Avtomatik testlər**

```
npm test            # oyun qaydaları: Wordle rəngləri, axtarış, ulduzlar, səviyyə açılması
npm run typecheck   # TypeScript yoxlaması (npm run setup-dan sonra)
```

GitHub-da hər push-da `npm test` və səviyyə fayllarının yoxlaması avtomatik işləyir (`.github/workflows/ci.yml`).

**5. Başqalarına sınaq üçün vermək**

Expo-nun EAS Build xidməti ilə Android üçün `.apk` faylı yaradıb dostlarına göndərə bilərsən. iPhone üçün TestFlight istifadə olunur. Bu addım mağazaya çıxmazdan əvvəl lazım olacaq.

## Səviyyələri yeniləmək

Səviyyələr FutGrid-in futbolçu məlumatından yaradılır. Oyun qaydaları saytdakı ilə eynidir, onların surəti `scripts/game-core/` qovluğundadır. Hazır səviyyələr `assets/levels/` qovluğunda saxlanılır, ona görə bu addım yalnız yeni məlumat gələndə lazımdır.

```
npm run levels -- --data ../futgrid/futgrid_app/public/data
```

`--data` sayt reposundakı `players.json`, `clubs.json` və s. olan qovluğu göstərir. Sayt reposu bu reponun yanındadırsa (`../futgrid`), `--data` yazmamaq olar. Seed sabitdir, ona görə eyni məlumatla eyni səviyyələr alınır.

Saytda oyun qaydaları dəyişsə, `packages/game-core/src` qovluğunu `scripts/game-core/` qovluğuna yenidən köçür.

## Quruluş

- `app/`: ekranlar (expo-router). Tablar (Əsas, Oyunlar, Profil), səviyyə xəritəsi və oyun ekranı.
- `src/games/`: 5 oyunun ekranları.
- `src/lib/rules.ts`: oyun qaydaları (React-siz, `npm test` bunları yoxlayır).
- `src/progress.tsx`: irəliləyiş (AsyncStorage) və hesaba göndəriləcək bitmiş səviyyələrin növbəsi.
- `src/theme.ts`: rənglər və şriftlər (Fira Sans Extra Condensed, Onest, Tektur). Şrift faylları `assets/fonts/` qovluğundadır, OFL lisenziyalıdır.
- `scripts/`: səviyyə generatoru və oyun qaydalarının surəti.

## Növbəti addım: hesabla sinxronizasiya

Bitmiş səviyyələr artıq `pending` siyahısına yığılır. Sinxronizasiya üçün iki iş qalır:

- **futgrid.az backend-i:** mobil giriş (Bearer token) və `POST /levels/progress` endpoint-i.
- **Bu tətbiq:** giriş ekranı. Token `expo-secure-store`-da saxlanılacaq, internet olanda `pending` göndəriləcək.

Tətbiq sayta yalnız internet üzərindən API ilə qoşulur. Kod ortaq deyil.
