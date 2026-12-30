// SPDX-License-Identifier: GPL-3.0-only
import type { Lang } from "../discord-card/texts";

export interface RecapTexts {
    label: string; desc: string; open: string; title: string; hours: string; minutes: string; days: string; movies: string; series: string; top: string; genres: string;
    empty: string; about: string; since: string; save: string; copy: string; copied: string; saved: string; failed: string; close: string; privacy: string;
}

export const RECAP_TEXTS: Record<Lang, RecapTexts> = {
    "pt-BR": {
        label: "Seu ano", desc: "Horas assistidas, títulos e gêneros do ano, com uma imagem para compartilhar. É calculado neste PC.", open: "Abrir", title: "Seu {year}",
        hours: "horas assistidas", minutes: "minutos assistidos", days: "O mesmo que {n} dias inteiros", movies: "filmes", series: "séries", top: "O que você mais viu", genres: "Gêneros favoritos",
        empty: "Ainda não há nada para mostrar em {year}. Assista a alguma coisa e volte aqui.",
        about: "Número aproximado: soma os títulos vistos por último em {year}, e uma série começada antes conta inteira. Em {next} a conta será exata.",
        since: "Contado desde {date}.", save: "Salvar imagem", copy: "Copiar imagem", copied: "Imagem copiada.", saved: "Imagem salva.", failed: "Não foi possível criar a imagem.", close: "Fechar",
        privacy: "A conta é feita neste PC. Só os gêneros e as imagens vêm do catálogo do Stremio.",
    },
    en: {
        label: "Your year", desc: "Hours watched, titles and genres of the year, with an image to share. Worked out on this PC.", open: "Open", title: "Your {year}",
        hours: "hours watched", minutes: "minutes watched", days: "The same as {n} whole days", movies: "movies", series: "series", top: "What you watched the most", genres: "Favorite genres",
        empty: "There is nothing to show for {year} yet. Watch something and come back.",
        about: "An approximate number: it adds up the titles last seen in {year}, and a series started before counts in full. In {next} it will be exact.",
        since: "Counted since {date}.", save: "Save image", copy: "Copy image", copied: "Image copied.", saved: "Image saved.", failed: "The image could not be made.", close: "Close",
        privacy: "It is worked out on this PC. Only the genres and pictures come from Stremio's catalog.",
    },
    es: {
        label: "Tu año", desc: "Horas vistas, títulos y géneros del año, con una imagen para compartir. Se calcula en este equipo.", open: "Abrir", title: "Tu {year}",
        hours: "horas vistas", minutes: "minutos vistos", days: "Lo mismo que {n} días enteros", movies: "películas", series: "series", top: "Lo que más viste", genres: "Géneros favoritos",
        empty: "Todavía no hay nada que mostrar de {year}. Mira algo y vuelve.",
        about: "Número aproximado: suma los títulos vistos por última vez en {year}, y una serie empezada antes cuenta entera. En {next} será exacto.",
        since: "Contado desde el {date}.", save: "Guardar imagen", copy: "Copiar imagen", copied: "Imagen copiada.", saved: "Imagen guardada.", failed: "No se pudo crear la imagen.", close: "Cerrar",
        privacy: "Se calcula en este equipo. Solo los géneros y las imágenes vienen del catálogo de Stremio.",
    },
    fr: {
        label: "Votre année", desc: "Heures vues, titres et genres de l'année, avec une image à partager. Calculé sur ce PC.", open: "Ouvrir", title: "Votre {year}",
        hours: "heures de visionnage", minutes: "minutes de visionnage", days: "Soit {n} jours entiers", movies: "films", series: "séries", top: "Ce que vous avez le plus regardé", genres: "Genres préférés",
        empty: "Rien à montrer pour {year} pour l'instant. Regardez quelque chose et revenez.",
        about: "Nombre approximatif : il additionne les titres vus en dernier en {year}, et une série commencée avant compte en entier. En {next}, il sera exact.",
        since: "Compté depuis le {date}.", save: "Enregistrer l'image", copy: "Copier l'image", copied: "Image copiée.", saved: "Image enregistrée.", failed: "Impossible de créer l'image.", close: "Fermer",
        privacy: "Le calcul se fait sur ce PC. Seuls les genres et les images viennent du catalogue de Stremio.",
    },
    de: {
        label: "Dein Jahr", desc: "Gesehene Stunden, Titel und Genres des Jahres, mit einem Bild zum Teilen. Wird auf diesem PC berechnet.", open: "Öffnen", title: "Dein {year}",
        hours: "Stunden gesehen", minutes: "Minuten gesehen", days: "So viel wie {n} ganze Tage", movies: "Filme", series: "Serien", top: "Am meisten gesehen", genres: "Lieblingsgenres",
        empty: "Für {year} gibt es noch nichts zu zeigen. Sieh dir etwas an und komm wieder.",
        about: "Ungefähre Zahl: Sie zählt die Titel, die zuletzt {year} gesehen wurden; eine früher begonnene Serie zählt ganz. {next} wird sie genau sein.",
        since: "Gezählt seit {date}.", save: "Bild speichern", copy: "Bild kopieren", copied: "Bild kopiert.", saved: "Bild gespeichert.", failed: "Das Bild konnte nicht erstellt werden.", close: "Schließen",
        privacy: "Berechnet wird auf diesem PC. Nur Genres und Bilder kommen aus dem Katalog von Stremio.",
    },
    it: {
        label: "Il tuo anno", desc: "Ore viste, titoli e generi dell'anno, con un'immagine da condividere. Calcolato su questo PC.", open: "Apri", title: "Il tuo {year}",
        hours: "ore di visione", minutes: "minuti di visione", days: "Come {n} giorni interi", movies: "film", series: "serie", top: "Ciò che hai visto di più", genres: "Generi preferiti",
        empty: "Non c'è ancora nulla da mostrare per il {year}. Guarda qualcosa e torna qui.",
        about: "Numero approssimativo: somma i titoli visti per ultimi nel {year}, e una serie iniziata prima conta per intero. Nel {next} sarà esatto.",
        since: "Contato dal {date}.", save: "Salva immagine", copy: "Copia immagine", copied: "Immagine copiata.", saved: "Immagine salvata.", failed: "Impossibile creare l'immagine.", close: "Chiudi",
        privacy: "Il calcolo avviene su questo PC. Solo i generi e le immagini vengono dal catalogo di Stremio.",
    },
    ja: {
        label: "今年のまとめ", desc: "1年間の視聴時間、作品、ジャンルをまとめ、共有用の画像を作ります。計算はこのPCで行います。", open: "開く", title: "{year}年のまとめ",
        hours: "時間視聴", minutes: "分視聴", days: "まる{n}日分", movies: "映画", series: "シリーズ", top: "よく見た作品", genres: "好きなジャンル",
        empty: "{year}年はまだ表示できるものがありません。何か見てから、また開いてください。",
        about: "おおよその数字です。{year}年に最後に見た作品の合計で、以前から見ているシリーズは全体が含まれます。{next}年からは正確になります。",
        since: "{date}からの集計です。", save: "画像を保存", copy: "画像をコピー", copied: "画像をコピーしました。", saved: "画像を保存しました。", failed: "画像を作成できませんでした。", close: "閉じる",
        privacy: "計算はこのPCで行います。ジャンルと画像だけをStremioのカタログから取得します。",
    },
};

/** Cinemeta writes the genres in English. Order: pt-BR, es, fr, de, it, ja. */
const GENRES: Record<string, string[]> = {
    "Action": ["Ação", "Acción", "Action", "Action", "Azione", "アクション"],
    "Adventure": ["Aventura", "Aventura", "Aventure", "Abenteuer", "Avventura", "冒険"],
    "Animation": ["Animação", "Animación", "Animation", "Animation", "Animazione", "アニメーション"],
    "Anime": ["Anime", "Anime", "Anime", "Anime", "Anime", "アニメ"],
    "Biography": ["Biografia", "Biografía", "Biographie", "Biografie", "Biografia", "伝記"],
    "Comedy": ["Comédia", "Comedia", "Comédie", "Komödie", "Commedia", "コメディ"],
    "Crime": ["Crime", "Crimen", "Policier", "Krimi", "Crime", "犯罪"],
    "Documentary": ["Documentário", "Documental", "Documentaire", "Dokumentation", "Documentario", "ドキュメンタリー"],
    "Drama": ["Drama", "Drama", "Drame", "Drama", "Drammatico", "ドラマ"],
    "Family": ["Família", "Familiar", "Famille", "Familie", "Famiglia", "ファミリー"],
    "Fantasy": ["Fantasia", "Fantasía", "Fantastique", "Fantasy", "Fantasy", "ファンタジー"],
    "Game-Show": ["Game show", "Concurso", "Jeu", "Spielshow", "Quiz", "クイズ番組"],
    "History": ["História", "Historia", "Histoire", "Historie", "Storico", "歴史"],
    "Horror": ["Terror", "Terror", "Horreur", "Horror", "Horror", "ホラー"],
    "Music": ["Música", "Música", "Musique", "Musik", "Musica", "音楽"],
    "Musical": ["Musical", "Musical", "Comédie musicale", "Musical", "Musical", "ミュージカル"],
    "Mystery": ["Mistério", "Misterio", "Mystère", "Mystery", "Mistero", "ミステリー"],
    "News": ["Notícias", "Noticias", "Actualités", "Nachrichten", "Notizie", "ニュース"],
    "Reality-TV": ["Reality show", "Telerrealidad", "Téléréalité", "Reality-TV", "Reality", "リアリティ番組"],
    "Romance": ["Romance", "Romance", "Romance", "Romantik", "Romantico", "ロマンス"],
    "Sci-Fi": ["Ficção científica", "Ciencia ficción", "Science-fiction", "Science-Fiction", "Fantascienza", "SF"],
    "Short": ["Curta", "Cortometraje", "Court métrage", "Kurzfilm", "Cortometraggio", "短編"],
    "Sport": ["Esporte", "Deportes", "Sport", "Sport", "Sport", "スポーツ"],
    "Talk-Show": ["Talk show", "Programa de entrevistas", "Talk-show", "Talkshow", "Talk show", "トーク番組"],
    "Thriller": ["Suspense", "Suspense", "Thriller", "Thriller", "Thriller", "スリラー"],
    "War": ["Guerra", "Bélica", "Guerre", "Krieg", "Guerra", "戦争"],
    "Western": ["Faroeste", "Western", "Western", "Western", "Western", "西部劇"],
};
const ORDER: Lang[] = ["pt-BR", "es", "fr", "de", "it", "ja"];
export const genreName = (genre: string, lang: Lang): string => GENRES[genre]?.[ORDER.indexOf(lang)] ?? genre;
