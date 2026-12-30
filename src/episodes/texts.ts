// SPDX-License-Identifier: GPL-3.0-only
import type { Lang } from "../discord-card/texts";

export interface EpisodeTexts { label: string; desc: string; one: string; many: string; more: string }

export const EPISODE_TEXTS: Record<Lang, EpisodeTexts> = {
    "pt-BR": { label: "Avisar de episódios novos", desc: "Uma notificação do Windows quando sair um episódio das séries da sua biblioteca. Funciona com o app aberto ou na bandeja, e nunca durante um vídeo.", one: "O episódio {ep} já saiu.", many: "{n} episódios novos", more: "e mais {n}" },
    en: { label: "Tell me about new episodes", desc: "A Windows notification when an episode of a series in your library comes out. It works with the app open or in the tray, and never during a video.", one: "Episode {ep} is out.", many: "{n} new episodes", more: "and {n} more" },
    es: { label: "Avisar de episodios nuevos", desc: "Una notificación de Windows cuando salga un episodio de las series de tu biblioteca. Funciona con la app abierta o en la bandeja, y nunca durante un vídeo.", one: "Ya salió el episodio {ep}.", many: "{n} episodios nuevos", more: "y {n} más" },
    fr: { label: "Prévenir des nouveaux épisodes", desc: "Une notification Windows à la sortie d'un épisode des séries de votre bibliothèque. Fonctionne avec l'app ouverte ou dans la zone de notification, jamais pendant une vidéo.", one: "L'épisode {ep} est sorti.", many: "{n} nouveaux épisodes", more: "et {n} de plus" },
    de: { label: "Über neue Folgen informieren", desc: "Eine Windows-Benachrichtigung, wenn eine Folge einer Serie aus deiner Bibliothek erscheint. Funktioniert mit offener App oder im Infobereich, nie während eines Videos.", one: "Folge {ep} ist da.", many: "{n} neue Folgen", more: "und {n} weitere" },
    it: { label: "Avvisa dei nuovi episodi", desc: "Una notifica di Windows quando esce un episodio delle serie nella tua libreria. Funziona con l'app aperta o nell'area di notifica, mai durante un video.", one: "È uscito l'episodio {ep}.", many: "{n} nuovi episodi", more: "e altri {n}" },
    ja: { label: "新しいエピソードを通知", desc: "ライブラリのシリーズに新しいエピソードが出ると、Windowsの通知でお知らせします。アプリを開いているときやトレイにあるときに動き、動画の再生中は通知しません。", one: "エピソード{ep}が公開されました。", many: "新しいエピソード {n}件", more: "ほか{n}件" },
};
