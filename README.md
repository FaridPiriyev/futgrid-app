# FutGrid tətbiqi

futgrid.az-ın futbol oyunları telefonda (Expo / React Native). Sayt [futgrid.az](https://futgrid.az) ayrı repodadır. Tətbiq sayta yalnız internet üzərindən, `api.futgrid.az` API-si ilə qoşulur. Kod ortaq deyil.

Hazırda:

- **Əsas:** tam enli, avtomatik dəyişən slayder (Günün oyunçusu, Onlayn duel, Oyunlar, Reytinq), tez başla, populyar oyunlar, dostunu çağır, reytinq cədvəli (canlı, API-dən), Bizə yaz və sosial şəbəkələr.
- **Oyunlar:** saytdakı 15 oyun, eyni şəkillərlə. Oyun səhifəsi oyunu hələlik saytda açır.
- **Hesab:** e-poçt + şifrə və ya Google ilə giriş, qeydiyyat, şifrəni unutdum. Hesablar saytla eynidir: saytda açılan hesabla tətbiqə girmək olur, tətbiqdə açılan hesab admin paneldə görünür. Sağ yuxarıdakı ikon girişi açır.
- **Duel:** onlayn rejim hələ hazırlanır, düymələr saytı açır.
- **Ara:** oyun axtarışı.

Aşağı menyu: Əsas, Oyunlar, Duel, Hesab, Ara.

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

`npx expo start` işlət və terminalda `w` bas. Görünüş təxminidir: titrəmə və klaviatura kimi telefon funksiyaları brauzerdə işləmir. Reytinq və onlayn sayı brauzerdə görünmür, çünki server localhost-a icazə vermir (CORS). Telefonda görünür.

**4. Avtomatik testlər**

```
npm test            # mətn köməkçiləri: İ hərfi, rəqəm formatı, axtarış
npm run typecheck   # TypeScript yoxlaması (npm run setup-dan sonra)
```

GitHub-da hər push-da `npm test` avtomatik işləyir (`.github/workflows/ci.yml`).

**5. Başqalarına sınaq üçün vermək**

Expo-nun EAS Build xidməti ilə Android üçün `.apk` faylı yaradıb dostlarına göndərə bilərsən. iPhone üçün TestFlight istifadə olunur. Bu addım mağazaya çıxmazdan əvvəl lazım olacaq.

## Quruluş

- `app/(tabs)/`: tablar. `index` (Əsas), `games`, `duel`, `profile` (Hesab), `search` (Ara).
- `app/game/[key].tsx`: oyun səhifəsi (şəkil, təsvir, "Saytda oyna").
- `src/catalog.ts`: 15 oyun, saytın `futgrid_app/src/lib/games/catalog.js` faylından köçürülüb.
- `src/api.ts`: `api.futgrid.az` çağırışları (`/stats/live`, `/ratings/leaderboard`).
- `src/ui/HeroSlider.tsx`: slayder. `src/ui/TabBar.tsx`: aşağı menyu.
- `src/lib/text.ts`: React-siz köməkçilər (`npm test` bunları yoxlayır).
- `src/theme.ts`: rənglər və şriftlər (Fira Sans Extra Condensed, Onest, Tektur). Şrift faylları `assets/fonts/`, şəkillər `assets/images/` qovluğundadır (saytın `public/images` şəkillərinin kiçildilmiş surəti).

Saytda oyun şəkli dəyişəndə `assets/images/gameN.webp` faylını da yenilə.

## Giriş necə işləyir

- E-poçt + şifrə: `/auth/login`, `/auth/register`. Qeydiyyatdan sonra server təsdiq linki göndərir, təsdiqlənməmiş hesabla daxil olmaq olmur.
- Google: tətbiq brauzer pəncərəsində `/auth/google?redirect=…&challenge=…` açır. Google-dan sonra server tətbiqə bir dəfəlik kod qaytarır, tətbiq onu `/auth/mobile/exchange` ilə tokenlərə dəyişir (PKCE). Bunun üçün saytın backend-inə `futgrid-mobil-google-giris.patch` lazımdır.
- Expo Go-da Google girişi yalnız telefon və kompüter eyni Wi-Fi-da olanda işləyir (`--tunnel` ilə yox): server yalnız `futgrid://` və lokal şəbəkədəki `exp://` ünvanlarına kod göndərir.
- Refresh token telefonun açar anbarında (`expo-secure-store`), access token yaddaşdadır. Vaxtı bitəndə özü yenilənir.

## Növbəti addımlar

- **Onlayn rejim:** rəqib axtarışı, otaq kodu, dəvətlər (saytın Socket.io serveri ilə).
- **Oyunlar:** saytdakı oyunları bir-bir tətbiqə köçürmək.
