import { CONTACT_EMAIL } from "./links";

/**
 * The app's own legal pages, shown inside the app (nothing opens the website).
 * DRAFT: have the owner / a lawyer read it once before the store release and
 * change anything that does not match what the app really does.
 */
export type LegalDoc = {
  key: "privacy" | "terms" | "about";
  title: string;
  updated: string;
  sections: { heading: string; text: string }[];
};

export const LEGAL: Record<LegalDoc["key"], LegalDoc> = {
  privacy: {
    key: "privacy",
    title: "Məxfilik siyasəti",
    updated: "Dekabr 2026",
    sections: [
      {
        heading: "Kimik",
        text: `FutGrid tətbiqini FutGrid komandası idarə edir. Məxfilik ilə bağlı sualların üçün: ${CONTACT_EMAIL}`,
      },
      {
        heading: "Hansı məlumatı toplayırıq",
        text:
          "Hesab yaradanda: e-poçt ünvanı, istifadəçi adı, görünən ad və şifrən (şifrə yalnız şifrələnmiş formada saxlanır). Google ilə daxil olsan: Google-un verdiyi ad, e-poçt və profil şəkli.\n\nOyunlardan: oyun nəticələri, reytinq, qələbə və məğlubiyyət sayı, oyun tarixçəsi.\n\nTexniki məlumat: tətbiqin işləməsi və sui-istifadənin qarşısını almaq üçün qeyri-şəxsi texniki qeydlər (məsələn səhv hesabatları). Bildiriş icazəsi versən, bildiriş göndərmək üçün cihaz identifikatoru.",
      },
      {
        heading: "Nə üçün istifadə edirik",
        text:
          "Hesabına daxil olmağın, reytinqini və nəticələrini saxlamaq, reytinq cədvəlini göstərmək, rəqiblə oyun keçirmək, tətbiqi təhlükəsiz saxlamaq və təkmilləşdirmək üçün. Məlumatını satmırıq.",
      },
      {
        heading: "Başqaları nə görür",
        text:
          "İstifadəçi adın, görünən adın, profil şəklin və reytinqin digər oyunçulara və reytinq cədvəlində görünür. E-poçtun heç kimə göstərilmir.",
      },
      {
        heading: "Harada saxlanılır",
        text:
          "Məlumatlar FutGrid serverlərində saxlanılır və şifrələnmiş (HTTPS) bağlantı ilə ötürülür. Giriş açarın cihazında təhlükəsiz yaddaşda (iOS Keychain / Android Keystore) saxlanılır.",
      },
      {
        heading: "Qonaq rejimi",
        text: "Hesabsız da tətbiqə baxa bilərsən. Bu halda sənə aid hesab məlumatı toplanmır.",
      },
      {
        heading: "Hüquqların",
        text:
          `İstədiyin vaxt məlumatlarının surətini, düzəlişini və ya hesabının silinməsini ${CONTACT_EMAIL} ünvanına yazaraq tələb edə bilərsən. Hesab silinəndə şəxsi məlumatların və reytinqin silinir.`,
      },
      {
        heading: "Uşaqlar",
        text: "Tətbiq 13 yaşdan kiçik uşaqlar üçün nəzərdə tutulmayıb. 13 yaşdan kiçik olduğunu bildiyimiz hesabları sileriz.",
      },
      {
        heading: "Dəyişikliklər",
        text: "Bu siyasət dəyişəndə tətbiqdə yeni tarixlə dərc edəcəyik.",
      },
    ],
  },
  terms: {
    key: "terms",
    title: "İstifadə şərtləri",
    updated: "Dekabr 2026",
    sections: [
      {
        heading: "Qəbul",
        text: "FutGrid tətbiqindən istifadə etməklə bu şərtlərlə razılaşırsan.",
      },
      {
        heading: "Hesab",
        text:
          "Hesabın üçün sən məsuliyyət daşıyırsan: şifrəni başqası ilə bölüşmə. Başqasının adından hesab yaratma, təhqiramiz və ya aldadıcı istifadəçi adı seçmə.",
      },
      {
        heading: "Ədalətli oyun",
        text:
          "Reytinqi süni artırmaq, avtomatik proqramlardan istifadə etmək, tətbiqin və ya serverin işinə müdaxilə etmək qadağandır. Qaydaları pozan hesabların reytinqi sıfırlana və ya hesab bağlana bilər.",
      },
      {
        heading: "Məzmun",
        text:
          "Oyunlardakı futbolçu adları və məlumatları məlumat məqsədi daşıyır. Klub və futbolçu adları, loqolar öz sahiblərinə məxsusdur, FutGrid onlarla rəsmi əlaqəli deyil.",
      },
      {
        heading: "Məsuliyyətin həddi",
        text: "Tətbiq “olduğu kimi” təqdim olunur. Fasilələr və ya reytinq xətaları ola bilər, bunları düzəltməyə çalışırıq.",
      },
      {
        heading: "Əlaqə",
        text: `Suallar üçün: ${CONTACT_EMAIL}`,
      },
    ],
  },
  about: {
    key: "about",
    title: "Haqqımızda",
    updated: "",
    sections: [
      {
        heading: "FutGrid",
        text:
          "Futbol biliyini yoxlayan oyunlar toplusu: Futbol Wordle, qrid, duellər və daha çoxu. Tək oyna, ya da reytinq üçün rəqiblə yarış.",
      },
      {
        heading: "Əlaqə",
        text: `Təklif, səhv və ya əməkdaşlıq üçün yaz: ${CONTACT_EMAIL}`,
      },
    ],
  },
};
