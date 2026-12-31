// SPDX-License-Identifier: GPL-3.0-only
import type { Lang } from "../discord-card/texts";
import { fromStremio } from "../i18n/live";
import Helpers from "../utils/Helpers";

export interface LookTexts {
    left: string; season: string; episode: string;
    layout: string;
    wide: string; wideDesc: string;
    info: string; infoDesc: string;
    top: string; topDesc: string;
    sources: string; sourcesDesc: string;
    on: string; off: string;
    welcome: string; stepColor: string; stepColorDesc: string; standard: string;
    next: string; back: string; finish: string; skip: string; later: string;
    again: string; againDesc: string; open: string;
    subs: string; subsDesc: string; sample: string;
    subNames: { plain: string; yellow: string; box: string; soft: string };
}

const TEXTS: Record<Lang, LookTexts> = {
    "pt-BR": {
        left: "faltam {n} min", season: "T", episode: "E",
        layout: "Aparência",
        wide: "Capas largas", wideDesc: "Mostra uma cena do título em Continuar assistindo, no lugar do pôster.",
        info: "Informações sob a capa", infoDesc: "O episódio e quanto falta em Continuar assistindo; o ano e a nota nas outras fileiras.",
        top: "Menu no topo", topDesc: "Leva o menu lateral para o topo e deixa a tela toda para os títulos.",
        sources: "Fontes por qualidade", sourcesDesc: "Na página de um título, um botão para cada qualidade (4K, 1080p...), com as fontes de mais seeds primeiro, e o áudio, o tamanho e o HDR à vista.",
        on: "Ligado", off: "Desligado",
        welcome: "Deixe do seu jeito", stepColor: "Escolha uma cor", stepColorDesc: "O app muda na hora, atrás desta janela.", standard: "Cores do Stremio",
        next: "Continuar", back: "Voltar", finish: "Concluir", skip: "Pular", later: "Você muda isso quando quiser em Ajustes, Temas.",
        again: "Apresentação", againDesc: "Mostra de novo as escolhas da primeira abertura.", open: "Abrir",
        subs: "Estilo das legendas", subsDesc: "Troca a cor, o contorno e o fundo. O tamanho e a fonte não mudam. Legendas com estilo próprio (ASS) ficam como estão. São as mesmas cores do ajuste Player do Stremio.", sample: "Ainda dá tempo de voltar.",
        subNames: { plain: "Padrão", yellow: "Amarelo de cinema", box: "Caixa escura", soft: "Suave" },
    },
    en: {
        left: "{n} min left", season: "S", episode: "E",
        layout: "Layout",
        wide: "Wide covers", wideDesc: "Continue Watching shows a scene of the title instead of its poster.",
        info: "Details under the cover", infoDesc: "The episode and what is left in Continue Watching; the year and rating in the other rows.",
        top: "Menu at the top", topDesc: "Moves the side menu to the top and leaves the whole width to the titles.",
        sources: "Sources by quality", sourcesDesc: "On the page of a title, one button for each quality (4K, 1080p...), with the most seeded sources first, and the audio, size and HDR in sight.",
        on: "On", off: "Off",
        welcome: "Make it yours", stepColor: "Choose a color", stepColorDesc: "The app changes right away, behind this window.", standard: "Stremio's colors",
        next: "Continue", back: "Back", finish: "Finish", skip: "Skip", later: "You can change this any time in Settings, Themes.",
        again: "Welcome", againDesc: "Shows the choices of the first start again.", open: "Open",
        subs: "Subtitle style", subsDesc: "Changes the color, outline and background. Size and font stay the same. Subtitles with their own styling (ASS) are left alone. These are the same colors as in Stremio's own Player settings.", sample: "There is still time to go back.",
        subNames: { plain: "Default", yellow: "Cinema yellow", box: "Dark box", soft: "Soft" },
    },
    es: {
        left: "quedan {n} min", season: "T", episode: "E",
        layout: "Apariencia",
        wide: "Portadas anchas", wideDesc: "Continuar viendo muestra una escena del título en lugar del póster.",
        info: "Detalles bajo la portada", infoDesc: "El episodio y lo que queda en Continuar viendo; el año y la nota en las demás filas.",
        top: "Menú arriba", topDesc: "Lleva el menú lateral arriba y deja todo el ancho para los títulos.",
        sources: "Fuentes por calidad", sourcesDesc: "En la página de un título, un botón para cada calidad (4K, 1080p...), con las fuentes con más seeds primero, y el audio, el tamaño y el HDR a la vista.",
        on: "Activado", off: "Desactivado",
        welcome: "A tu manera", stepColor: "Elige un color", stepColorDesc: "La app cambia al momento, detrás de esta ventana.", standard: "Colores de Stremio",
        next: "Continuar", back: "Atrás", finish: "Terminar", skip: "Omitir", later: "Puedes cambiarlo cuando quieras en Ajustes, Temas.",
        again: "Bienvenida", againDesc: "Muestra de nuevo las opciones del primer inicio.", open: "Abrir",
        subs: "Estilo de los subtítulos", subsDesc: "Cambia el color, el contorno y el fondo. El tamaño y la fuente no cambian. Los subtítulos con estilo propio (ASS) quedan igual. Son los mismos colores del ajuste Player de Stremio.", sample: "Todavía hay tiempo de volver.",
        subNames: { plain: "Predeterminado", yellow: "Amarillo de cine", box: "Caja oscura", soft: "Suave" },
    },
    fr: {
        left: "encore {n} min", season: "S", episode: "E",
        layout: "Apparence",
        wide: "Images larges", wideDesc: "Reprendre la lecture montre une scène du titre au lieu de l'affiche.",
        info: "Détails sous l'image", infoDesc: "L'épisode et le temps restant dans Reprendre la lecture ; l'année et la note dans les autres rangées.",
        top: "Menu en haut", topDesc: "Place le menu latéral en haut et laisse toute la largeur aux titres.",
        sources: "Sources par qualité", sourcesDesc: "Sur la page d'un titre, un bouton par qualité (4K, 1080p...), les sources avec le plus de seeds en premier, et l'audio, la taille et le HDR bien visibles.",
        on: "Activé", off: "Désactivé",
        welcome: "À votre façon", stepColor: "Choisissez une couleur", stepColorDesc: "L'app change aussitôt, derrière cette fenêtre.", standard: "Couleurs de Stremio",
        next: "Continuer", back: "Retour", finish: "Terminer", skip: "Passer", later: "Modifiable à tout moment dans Réglages, Thèmes.",
        again: "Présentation", againDesc: "Affiche à nouveau les choix du premier démarrage.", open: "Ouvrir",
        subs: "Style des sous-titres", subsDesc: "Change la couleur, le contour et le fond. La taille et la police restent. Les sous-titres avec leur propre style (ASS) ne changent pas. Ce sont les mêmes couleurs que dans les réglages Player de Stremio.", sample: "Il est encore temps de revenir.",
        subNames: { plain: "Par défaut", yellow: "Jaune cinéma", box: "Cadre sombre", soft: "Doux" },
    },
    de: {
        left: "noch {n} Min.", season: "S", episode: "E",
        layout: "Aussehen",
        wide: "Breite Bilder", wideDesc: "Weiterschauen zeigt eine Szene des Titels statt des Posters.",
        info: "Angaben unter dem Bild", infoDesc: "Folge und Restzeit bei Weiterschauen; Jahr und Bewertung in den anderen Reihen.",
        top: "Menü oben", topDesc: "Verschiebt das Seitenmenü nach oben und lässt den Titeln die ganze Breite.",
        sources: "Quellen nach Qualität", sourcesDesc: "Auf der Seite eines Titels ein Knopf je Qualität (4K, 1080p...), Quellen mit den meisten Seeds zuerst, dazu Ton, Größe und HDR auf einen Blick.",
        on: "An", off: "Aus",
        welcome: "Ganz nach deinem Geschmack", stepColor: "Wähle eine Farbe", stepColorDesc: "Die App ändert sich sofort hinter diesem Fenster.", standard: "Farben von Stremio",
        next: "Weiter", back: "Zurück", finish: "Fertig", skip: "Überspringen", later: "Jederzeit änderbar unter Einstellungen, Themes.",
        again: "Einführung", againDesc: "Zeigt die Auswahl vom ersten Start noch einmal.", open: "Öffnen",
        subs: "Untertitelstil", subsDesc: "Ändert Farbe, Kontur und Hintergrund. Größe und Schrift bleiben. Untertitel mit eigenem Stil (ASS) bleiben unverändert. Es sind dieselben Farben wie in Stremios eigenen Player-Einstellungen.", sample: "Noch ist Zeit umzukehren.",
        subNames: { plain: "Standard", yellow: "Kinogelb", box: "Dunkler Kasten", soft: "Sanft" },
    },
    it: {
        left: "mancano {n} min", season: "S", episode: "E",
        layout: "Aspetto",
        wide: "Copertine larghe", wideDesc: "Continua a guardare mostra una scena del titolo al posto della locandina.",
        info: "Dettagli sotto la copertina", infoDesc: "L'episodio e quanto manca in Continua a guardare; l'anno e il voto nelle altre file.",
        top: "Menu in alto", topDesc: "Sposta il menu laterale in alto e lascia tutta la larghezza ai titoli.",
        sources: "Fonti per qualità", sourcesDesc: "Nella pagina di un titolo, un pulsante per ogni qualità (4K, 1080p...), con le fonti con più seed per prime, e audio, dimensione e HDR in vista.",
        on: "Attivo", off: "Disattivo",
        welcome: "Come piace a te", stepColor: "Scegli un colore", stepColorDesc: "L'app cambia subito, dietro questa finestra.", standard: "Colori di Stremio",
        next: "Continua", back: "Indietro", finish: "Fine", skip: "Salta", later: "Puoi cambiarlo quando vuoi in Impostazioni, Temi.",
        again: "Benvenuto", againDesc: "Mostra di nuovo le scelte del primo avvio.", open: "Apri",
        subs: "Stile dei sottotitoli", subsDesc: "Cambia colore, contorno e sfondo. Dimensione e carattere restano. I sottotitoli con stile proprio (ASS) non cambiano. Sono gli stessi colori delle impostazioni Player di Stremio.", sample: "C'è ancora tempo per tornare.",
        subNames: { plain: "Predefinito", yellow: "Giallo cinema", box: "Riquadro scuro", soft: "Morbido" },
    },
    ja: {
        left: "残り{n}分", season: "S", episode: "E",
        layout: "外観",
        wide: "横長の画像", wideDesc: "「続きを見る」に、ポスターの代わりに作品の場面を表示します。",
        info: "画像の下の情報", infoDesc: "「続きを見る」では話数と残り時間、ほかの列では公開年と評価を表示します。",
        top: "上部のメニュー", topDesc: "横のメニューを上に移し、画面の幅をすべて作品に使います。",
        sources: "画質ごとのソース", sourcesDesc: "作品のページで画質（4K、1080pなど）ごとにボタンを表示し、シードの多い順に並べます。音声、サイズ、HDRもすぐに分かります。",
        on: "オン", off: "オフ",
        welcome: "お好みに合わせて", stepColor: "色を選ぶ", stepColorDesc: "このウィンドウの後ろで、すぐに変わります。", standard: "Stremioの色",
        next: "次へ", back: "戻る", finish: "完了", skip: "スキップ", later: "設定の「Themes」でいつでも変更できます。",
        again: "はじめの案内", againDesc: "最初の起動時の選択をもう一度表示します。", open: "開く",
        subs: "字幕のスタイル", subsDesc: "色、縁取り、背景を変えます。サイズとフォントは変わりません。独自のスタイルがある字幕（ASS）はそのままです。Stremio本体のPlayer設定と同じ色です。", sample: "まだ戻る時間はある。",
        subNames: { plain: "標準", yellow: "シネマイエロー", box: "暗い背景", soft: "ソフト" },
    },
};

let known = ""; // until Stremio saves a profile
const saved = (): unknown => {
    try {
        return JSON.parse(localStorage.getItem("profile") ?? "null")?.settings?.interfaceLanguage;
    } catch {
        return undefined;
    }
};
/** Call once at the start. */
export async function loadLanguage(): Promise<void> {
    const code = saved() ?? await Helpers._eval(`Promise.resolve(core.getState("ctx")).then((c) => c.profile.settings.interfaceLanguage)`).catch(() => "");
    if (typeof code === "string") known = code;
}
/** The language of Stremio's interface, or English when this app has no texts in it. */
export const forkLang = (): Lang => fromStremio(saved() ?? known);
export const lookTexts = (): LookTexts => TEXTS[forkLang()];
export const ALL_LOOK_TEXTS = TEXTS;
