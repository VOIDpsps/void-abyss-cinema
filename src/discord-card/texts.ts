// SPDX-License-Identifier: GPL-3.0-only
// Texts of the Discord card (from i18n.go of StremioRPC) and of its settings, in 7 languages.

export const LANGS = ["pt-BR", "en", "es", "fr", "de", "it", "ja"] as const;
export type Lang = (typeof LANGS)[number];

export const LANG_NAMES: Record<Lang, string> = {
    "pt-BR": "Português (Brasil)",
    "en": "English",
    "es": "Español",
    "fr": "Français",
    "de": "Deutsch",
    "it": "Italiano",
    "ja": "日本語"
};

export const isLang = (v: unknown): v is Lang => (LANGS as readonly unknown[]).includes(v);

/** Turns a system tag ("pt-BR", "en_US", "ja") into a supported language; English when unknown. */
export function resolveLang(tag: string | undefined): Lang {
    const v = (tag ?? "").trim().toLowerCase().replaceAll("_", "-");
    const base = v.split("-")[0];
    if (base === "pt") return "pt-BR";
    return LANGS.find((l) => l === base) ?? "en";
}

// Placeholders: {season} {episode} {episode_name} {position} {duration} {site}
export interface CardTexts {
    stateSeries: string;
    stateAnime: string;
    playing: string;
    paused: string;
    pausedAt: string;
    pausedShort: string;
    menuDetails: string;
    menuState: string;
    detailPage: string;
    privacy: string;
    buttonInfo: string;
    buttonAnime: string;
    buttonStremio: string;
    otherDevice: string;
}

export const CARD_TEXTS: Record<Lang, CardTexts> = {
    "pt-BR": {
        stateSeries: "T{season}:E{episode} · {episode_name}",
        stateAnime: "Ep. {episode} · {episode_name}",
        playing: "Assistindo",
        paused: "Pausado em {position} de {duration}",
        pausedAt: "Pausado em {position}",
        pausedShort: "Pausado",
        menuDetails: "Navegando no catálogo",
        menuState: "No menu",
        detailPage: "Vendo detalhes",
        privacy: "Assistindo algo no Stremio",
        buttonInfo: "Mais detalhes",
        buttonAnime: "Ver no {site}",
        buttonStremio: "Assistir no Stremio",
        otherDevice: "Assistindo em outro aparelho",
    },
    en: {
        stateSeries: "S{season}:E{episode} · {episode_name}",
        stateAnime: "Ep. {episode} · {episode_name}",
        playing: "Watching",
        paused: "Paused at {position} of {duration}",
        pausedAt: "Paused at {position}",
        pausedShort: "Paused",
        menuDetails: "Browsing the catalog",
        menuState: "In the menu",
        detailPage: "Viewing details",
        privacy: "Watching something on Stremio",
        buttonInfo: "More details",
        buttonAnime: "View on {site}",
        buttonStremio: "Watch on Stremio",
        otherDevice: "Watching on another device",
    },
    es: {
        stateSeries: "T{season}:E{episode} · {episode_name}",
        stateAnime: "Ep. {episode} · {episode_name}",
        playing: "Viendo",
        paused: "En pausa en {position} de {duration}",
        pausedAt: "En pausa en {position}",
        pausedShort: "En pausa",
        menuDetails: "Explorando el catálogo",
        menuState: "En el menú",
        detailPage: "Viendo detalles",
        privacy: "Viendo algo en Stremio",
        buttonInfo: "Más detalles",
        buttonAnime: "Ver en {site}",
        buttonStremio: "Ver en Stremio",
        otherDevice: "Viendo en otro dispositivo",
    },
    fr: {
        stateSeries: "S{season}:É{episode} · {episode_name}",
        stateAnime: "Ép. {episode} · {episode_name}",
        playing: "Regarde",
        paused: "En pause à {position} sur {duration}",
        pausedAt: "En pause à {position}",
        pausedShort: "En pause",
        menuDetails: "Parcourt le catalogue",
        menuState: "Dans le menu",
        detailPage: "Consulte les détails",
        privacy: "Regarde quelque chose sur Stremio",
        buttonInfo: "Plus de détails",
        buttonAnime: "Voir sur {site}",
        buttonStremio: "Regarder sur Stremio",
        otherDevice: "Regarde sur un autre appareil",
    },
    de: {
        stateSeries: "S{season}:F{episode} · {episode_name}",
        stateAnime: "Folge {episode} · {episode_name}",
        playing: "Schaut",
        paused: "Pausiert bei {position} von {duration}",
        pausedAt: "Pausiert bei {position}",
        pausedShort: "Pausiert",
        menuDetails: "Durchstöbert den Katalog",
        menuState: "Im Menü",
        detailPage: "Sieht sich Details an",
        privacy: "Schaut etwas auf Stremio",
        buttonInfo: "Mehr Details",
        buttonAnime: "Auf {site} ansehen",
        buttonStremio: "Auf Stremio ansehen",
        otherDevice: "Schaut auf einem anderen Gerät",
    },
    it: {
        stateSeries: "S{season}:E{episode} · {episode_name}",
        stateAnime: "Ep. {episode} · {episode_name}",
        playing: "Sta guardando",
        paused: "In pausa a {position} di {duration}",
        pausedAt: "In pausa a {position}",
        pausedShort: "In pausa",
        menuDetails: "Sfoglia il catalogo",
        menuState: "Nel menu",
        detailPage: "Guarda i dettagli",
        privacy: "Sta guardando qualcosa su Stremio",
        buttonInfo: "Altri dettagli",
        buttonAnime: "Vedi su {site}",
        buttonStremio: "Guarda su Stremio",
        otherDevice: "In visione su un altro dispositivo",
    },
    ja: {
        stateSeries: "シーズン{season} 第{episode}話 · {episode_name}",
        stateAnime: "第{episode}話 · {episode_name}",
        playing: "視聴中",
        paused: "一時停止中 {position} / {duration}",
        pausedAt: "一時停止中 {position}",
        pausedShort: "一時停止中",
        menuDetails: "カタログを閲覧中",
        menuState: "メニュー",
        detailPage: "詳細を表示中",
        privacy: "Stremioで視聴中",
        buttonInfo: "詳細を見る",
        buttonAnime: "{site}で見る",
        buttonStremio: "Stremioで見る",
        otherDevice: "他のデバイスで視聴中",
    },
};

export interface UiTexts {
    title: string;
    language: string;
    languageAuto: string;
    privacy: string;
    privacyDesc: string;
    blocklist: string;
    blocklistDesc: string;
    blockMode: string;
    blockModePrivacy: string;
    blockModeHide: string;
    hideMovies: string;
    hideSeries: string;
    hideTv: string;
    showInMenu: string;
    showInMenuDesc: string;
    otherDevices: string;
    otherDevicesDesc: string;
}

export const UI_TEXTS: Record<Lang, UiTexts> = {
    "pt-BR": {
        title: "Card do Discord",
        language: "Idioma do app e do card",
        languageAuto: "Automático (idioma do sistema)",
        privacy: "Modo privacidade",
        privacyDesc: "O card mostra só “Assistindo algo no Stremio”, sem título, imagem ou links.",
        blocklist: "Lista de bloqueio",
        blocklistDesc: "Títulos que não devem aparecer, separados por vírgula: parte do nome ou ID (tt0903747, kitsu:7442).",
        blockMode: "Títulos bloqueados mostram",
        blockModePrivacy: "Um card genérico",
        blockModeHide: "Nada",
        hideMovies: "Esconder filmes",
        hideSeries: "Esconder séries",
        hideTv: "Esconder TV e canais",
        showInMenu: "Mostrar no menu",
        showInMenuDesc: "Mostra o card também enquanto você navega pelo catálogo.",
        otherDevices: "Mostrar outros aparelhos (celular, TV)",
        otherDevicesDesc: "Mostra o que você assiste em outros aparelhos com a mesma conta, enquanto este app estiver aberto (na bandeja também vale). A sessão fica só na memória. O card some na pausa e pode levar até 3 minutos para voltar.",
    },
    en: {
        title: "Discord card",
        language: "Language of the app and the card",
        languageAuto: "Automatic (system language)",
        privacy: "Privacy mode",
        privacyDesc: "The card only says “Watching something on Stremio”, with no title, image or links.",
        blocklist: "Blocklist",
        blocklistDesc: "Titles that must not show, separated by commas: part of the name or an ID (tt0903747, kitsu:7442).",
        blockMode: "Blocked titles show",
        blockModePrivacy: "A generic card",
        blockModeHide: "Nothing",
        hideMovies: "Hide movies",
        hideSeries: "Hide series",
        hideTv: "Hide TV and channels",
        showInMenu: "Show in the menu",
        showInMenuDesc: "Also shows the card while you browse the catalog.",
        otherDevices: "Show other devices (phone, TV)",
        otherDevicesDesc: "Shows what you watch on other devices with the same account while this app is open (in the tray too). The session is only kept in memory. The card goes away when you pause and can take up to 3 minutes to come back.",
    },
    es: {
        title: "Tarjeta de Discord",
        language: "Idioma de la app y la tarjeta",
        languageAuto: "Automático (idioma del sistema)",
        privacy: "Modo privacidad",
        privacyDesc: "La tarjeta solo dice «Viendo algo en Stremio», sin título, imagen ni enlaces.",
        blocklist: "Lista de bloqueo",
        blocklistDesc: "Títulos que no deben aparecer, separados por comas: parte del nombre o un ID (tt0903747, kitsu:7442).",
        blockMode: "Los títulos bloqueados muestran",
        blockModePrivacy: "Una tarjeta genérica",
        blockModeHide: "Nada",
        hideMovies: "Ocultar películas",
        hideSeries: "Ocultar series",
        hideTv: "Ocultar TV y canales",
        showInMenu: "Mostrar en el menú",
        showInMenuDesc: "Muestra la tarjeta también mientras exploras el catálogo.",
        otherDevices: "Mostrar otros dispositivos (móvil, TV)",
        otherDevicesDesc: "Muestra lo que ves en otros dispositivos con la misma cuenta mientras esta app esté abierta (también en la bandeja). La sesión solo se guarda en memoria. La tarjeta desaparece al pausar y puede tardar hasta 3 minutos en volver.",
    },
    fr: {
        title: "Carte Discord",
        language: "Langue de l'app et de la carte",
        languageAuto: "Automatique (langue du système)",
        privacy: "Mode privé",
        privacyDesc: "La carte indique seulement « Regarde quelque chose sur Stremio », sans titre, image ni lien.",
        blocklist: "Liste de blocage",
        blocklistDesc: "Titres à ne pas afficher, séparés par des virgules : partie du nom ou ID (tt0903747, kitsu:7442).",
        blockMode: "Les titres bloqués affichent",
        blockModePrivacy: "Une carte générique",
        blockModeHide: "Rien",
        hideMovies: "Masquer les films",
        hideSeries: "Masquer les séries",
        hideTv: "Masquer la TV et les chaînes",
        showInMenu: "Afficher dans le menu",
        showInMenuDesc: "Affiche aussi la carte pendant que vous parcourez le catalogue.",
        otherDevices: "Afficher les autres appareils (téléphone, TV)",
        otherDevicesDesc: "Affiche ce que vous regardez sur d'autres appareils avec le même compte tant que cette application est ouverte (même dans la zone de notification). La session reste uniquement en mémoire. La carte disparaît en pause et peut mettre jusqu'à 3 minutes à revenir.",
    },
    de: {
        title: "Discord-Karte",
        language: "Sprache der App und der Karte",
        languageAuto: "Automatisch (Systemsprache)",
        privacy: "Privatmodus",
        privacyDesc: "Die Karte zeigt nur „Schaut etwas auf Stremio“, ohne Titel, Bild oder Links.",
        blocklist: "Sperrliste",
        blocklistDesc: "Titel, die nicht erscheinen sollen, durch Kommas getrennt: Teil des Namens oder ID (tt0903747, kitsu:7442).",
        blockMode: "Gesperrte Titel zeigen",
        blockModePrivacy: "Eine allgemeine Karte",
        blockModeHide: "Nichts",
        hideMovies: "Filme ausblenden",
        hideSeries: "Serien ausblenden",
        hideTv: "TV und Kanäle ausblenden",
        showInMenu: "Im Menü anzeigen",
        showInMenuDesc: "Zeigt die Karte auch, während du den Katalog durchstöberst.",
        otherDevices: "Andere Geräte anzeigen (Handy, TV)",
        otherDevicesDesc: "Zeigt, was du auf anderen Geräten mit demselben Konto schaust, solange diese App geöffnet ist (auch im Infobereich). Die Sitzung bleibt nur im Arbeitsspeicher. Die Karte verschwindet bei Pause und kann bis zu 3 Minuten brauchen, um zurückzukommen.",
    },
    it: {
        title: "Scheda di Discord",
        language: "Lingua dell'app e della scheda",
        languageAuto: "Automatica (lingua del sistema)",
        privacy: "Modalità privacy",
        privacyDesc: "La scheda dice solo “Sta guardando qualcosa su Stremio”, senza titolo, immagine o link.",
        blocklist: "Lista di blocco",
        blocklistDesc: "Titoli da non mostrare, separati da virgole: parte del nome o ID (tt0903747, kitsu:7442).",
        blockMode: "I titoli bloccati mostrano",
        blockModePrivacy: "Una scheda generica",
        blockModeHide: "Niente",
        hideMovies: "Nascondi i film",
        hideSeries: "Nascondi le serie",
        hideTv: "Nascondi TV e canali",
        showInMenu: "Mostra nel menu",
        showInMenuDesc: "Mostra la scheda anche mentre sfogli il catalogo.",
        otherDevices: "Mostra altri dispositivi (telefono, TV)",
        otherDevicesDesc: "Mostra cosa guardi su altri dispositivi con lo stesso account mentre questa app è aperta (anche nell'area di notifica). La sessione resta solo in memoria. La scheda scompare in pausa e può impiegare fino a 3 minuti per tornare.",
    },
    ja: {
        title: "Discordカード",
        language: "アプリとカードの言語",
        languageAuto: "自動（システムの言語）",
        privacy: "プライバシーモード",
        privacyDesc: "カードには「Stremioで視聴中」とだけ表示され、タイトル、画像、リンクは表示されません。",
        blocklist: "ブロックリスト",
        blocklistDesc: "表示しないタイトルをカンマ区切りで入力：名前の一部またはID（tt0903747、kitsu:7442）。",
        blockMode: "ブロックしたタイトルの表示",
        blockModePrivacy: "一般的なカード",
        blockModeHide: "表示しない",
        hideMovies: "映画を隠す",
        hideSeries: "シリーズを隠す",
        hideTv: "TVとチャンネルを隠す",
        showInMenu: "メニューでも表示",
        showInMenuDesc: "カタログの閲覧中もカードを表示します。",
        otherDevices: "他のデバイスを表示（スマホ、TV）",
        otherDevicesDesc: "このアプリの起動中（トレイ常駐中も含む）、同じアカウントの他のデバイスで視聴中の内容を表示します。セッションはメモリにのみ保持されます。一時停止するとカードは消え、再表示まで最大3分かかることがあります。",
    },
};
