// SPDX-License-Identifier: GPL-3.0-only
import type { Lang } from "../discord-card/texts";
import type { Scenes } from "./tmdb";

export interface DetailsTexts {
    cast: string; similar: string;
    title: string; on: string; onDesc: string;
    key: string; keyDesc: string; keySaved: string; placeholder: string; save: string; remove: string; create: string;
    /** On the page of a movie, and in the player when the credits begin. */
    scenes: Record<Exclude<Scenes, "">, string>; credits: Record<Exclude<Scenes, "">, string>;
    checking: string; ok: string; removed: string; refused: string; offline: string;
}

/** The notice TMDB asks for, in its own words. */
export const TMDB_NOTICE = "This product uses the TMDB API but is not endorsed or certified by TMDB.";

export const DETAILS_TEXTS: Record<Lang, DetailsTexts> = {
    "pt-BR": {
        cast: "Elenco", similar: "Você também pode gostar",
        title: "Informações dos títulos", on: "Elenco, sinopse e parecidos", onDesc: "Na página de cada filme ou série: o elenco com fotos, a sinopse no seu idioma, títulos parecidos e se um filme tem cena pós-créditos. Precisa de uma chave gratuita do TMDB.",
        key: "Chave do TMDB", keyDesc: "É gratuita: crie uma conta no TMDB, peça a chave e cole aqui. Ela fica criptografada neste PC.", keySaved: "Chave salva, criptografada neste PC.", placeholder: "Cole a chave aqui", save: "Salvar", remove: "Remover", create: "Criar uma chave",
        scenes: { after: "Cena pós-créditos", during: "Cena durante os créditos", both: "Cenas durante e depois dos créditos", none: "Sem cena pós-créditos conhecida" },
        credits: { after: "Fique: tem uma cena depois dos créditos", during: "Fique: tem uma cena durante os créditos", both: "Fique: tem cenas durante e depois dos créditos", none: "Nenhuma cena pós-créditos conhecida" },
        checking: "Verificando...", ok: "Tudo certo. Abra um filme ou uma série para ver.", removed: "Chave removida.", refused: "O TMDB não aceitou esta chave. Confira se ela foi copiada inteira.", offline: "O TMDB não respondeu. Tente de novo daqui a pouco.",
    },
    en: {
        cast: "Cast", similar: "You may also like",
        title: "Title details", on: "Cast, synopsis and similar titles", onDesc: "On the page of each movie or series: the cast with photos, the synopsis in your language, similar titles and whether a movie has a post-credits scene. Needs a free TMDB key.",
        key: "TMDB key", keyDesc: "It is free: create a TMDB account, ask for the key and paste it here. It is kept encrypted on this PC.", keySaved: "Key saved, encrypted on this PC.", placeholder: "Paste the key here", save: "Save", remove: "Remove", create: "Create a key",
        scenes: { after: "Post-credits scene", during: "Scene during the credits", both: "Scenes during and after the credits", none: "No known post-credits scene" },
        credits: { after: "Stay: there is a scene after the credits", during: "Stay: there is a scene during the credits", both: "Stay: there are scenes during and after the credits", none: "No known post-credits scene" },
        checking: "Checking...", ok: "All set. Open a movie or a series to see it.", removed: "Key removed.", refused: "TMDB did not accept this key. Check that it was copied in full.", offline: "TMDB did not answer. Try again in a moment.",
    },
    es: {
        cast: "Reparto", similar: "También te puede gustar",
        title: "Información de los títulos", on: "Reparto, sinopsis y parecidos", onDesc: "En la página de cada película o serie: el reparto con fotos, la sinopsis en tu idioma, títulos parecidos y si una película tiene escena poscréditos. Necesita una clave gratuita de TMDB.",
        key: "Clave de TMDB", keyDesc: "Es gratuita: crea una cuenta en TMDB, pide la clave y pégala aquí. Se guarda cifrada en este equipo.", keySaved: "Clave guardada, cifrada en este equipo.", placeholder: "Pega la clave aquí", save: "Guardar", remove: "Quitar", create: "Crear una clave",
        scenes: { after: "Escena poscréditos", during: "Escena durante los créditos", both: "Escenas durante y después de los créditos", none: "Sin escena poscréditos conocida" },
        credits: { after: "Quédate: hay una escena después de los créditos", during: "Quédate: hay una escena durante los créditos", both: "Quédate: hay escenas durante y después de los créditos", none: "Sin escena poscréditos conocida" },
        checking: "Comprobando...", ok: "Todo listo. Abre una película o una serie para verlo.", removed: "Clave eliminada.", refused: "TMDB no aceptó esta clave. Comprueba que la copiaste entera.", offline: "TMDB no respondió. Inténtalo de nuevo en un momento.",
    },
    fr: {
        cast: "Distribution", similar: "Vous aimerez peut-être",
        title: "Informations sur les titres", on: "Distribution, synopsis et titres similaires", onDesc: "Sur la page de chaque film ou série : la distribution avec photos, le synopsis dans votre langue, des titres similaires et si un film a une scène post-générique. Nécessite une clé TMDB gratuite.",
        key: "Clé TMDB", keyDesc: "Elle est gratuite : créez un compte TMDB, demandez la clé et collez-la ici. Elle est gardée chiffrée sur ce PC.", keySaved: "Clé enregistrée, chiffrée sur ce PC.", placeholder: "Collez la clé ici", save: "Enregistrer", remove: "Supprimer", create: "Créer une clé",
        scenes: { after: "Scène post-générique", during: "Scène pendant le générique", both: "Scènes pendant et après le générique", none: "Aucune scène post-générique connue" },
        credits: { after: "Restez : il y a une scène après le générique", during: "Restez : il y a une scène pendant le générique", both: "Restez : il y a des scènes pendant et après le générique", none: "Aucune scène post-générique connue" },
        checking: "Vérification...", ok: "C'est prêt. Ouvrez un film ou une série pour voir.", removed: "Clé supprimée.", refused: "TMDB n'a pas accepté cette clé. Vérifiez qu'elle est complète.", offline: "TMDB n'a pas répondu. Réessayez dans un instant.",
    },
    de: {
        cast: "Besetzung", similar: "Das könnte dir auch gefallen",
        title: "Infos zu Titeln", on: "Besetzung, Handlung und Ähnliches", onDesc: "Auf der Seite jedes Films und jeder Serie: die Besetzung mit Fotos, die Handlung in deiner Sprache, ähnliche Titel und ob ein Film eine Szene nach dem Abspann hat. Braucht einen kostenlosen TMDB-Schlüssel.",
        key: "TMDB-Schlüssel", keyDesc: "Kostenlos: Lege ein TMDB-Konto an, fordere den Schlüssel an und füge ihn hier ein. Er bleibt verschlüsselt auf diesem PC.", keySaved: "Schlüssel gespeichert, verschlüsselt auf diesem PC.", placeholder: "Schlüssel hier einfügen", save: "Speichern", remove: "Entfernen", create: "Schlüssel erstellen",
        scenes: { after: "Szene nach dem Abspann", during: "Szene im Abspann", both: "Szenen im und nach dem Abspann", none: "Keine Szene nach dem Abspann bekannt" },
        credits: { after: "Bleib dran: Nach dem Abspann kommt noch eine Szene", during: "Bleib dran: Im Abspann kommt noch eine Szene", both: "Bleib dran: Im und nach dem Abspann kommen noch Szenen", none: "Keine Szene nach dem Abspann bekannt" },
        checking: "Wird geprüft...", ok: "Fertig. Öffne einen Film oder eine Serie, um es zu sehen.", removed: "Schlüssel entfernt.", refused: "TMDB hat diesen Schlüssel nicht angenommen. Prüfe, ob er vollständig ist.", offline: "TMDB hat nicht geantwortet. Versuche es gleich noch einmal.",
    },
    it: {
        cast: "Cast", similar: "Potrebbe piacerti anche",
        title: "Informazioni sui titoli", on: "Cast, trama e titoli simili", onDesc: "Nella pagina di ogni film o serie: il cast con le foto, la trama nella tua lingua, titoli simili e se un film ha una scena dopo i titoli di coda. Serve una chiave TMDB gratuita.",
        key: "Chiave TMDB", keyDesc: "È gratuita: crea un account TMDB, richiedi la chiave e incollala qui. Resta cifrata su questo PC.", keySaved: "Chiave salvata, cifrata su questo PC.", placeholder: "Incolla qui la chiave", save: "Salva", remove: "Rimuovi", create: "Crea una chiave",
        scenes: { after: "Scena dopo i titoli di coda", during: "Scena durante i titoli di coda", both: "Scene durante e dopo i titoli di coda", none: "Nessuna scena dopo i titoli di coda nota" },
        credits: { after: "Resta: c'è una scena dopo i titoli di coda", during: "Resta: c'è una scena durante i titoli di coda", both: "Resta: ci sono scene durante e dopo i titoli di coda", none: "Nessuna scena dopo i titoli di coda nota" },
        checking: "Verifica in corso...", ok: "Tutto pronto. Apri un film o una serie per vederlo.", removed: "Chiave rimossa.", refused: "TMDB non ha accettato la chiave. Controlla di averla copiata per intero.", offline: "TMDB non ha risposto. Riprova tra poco.",
    },
    ja: {
        cast: "キャスト", similar: "こちらもおすすめ",
        title: "作品の情報", on: "キャスト、あらすじ、似た作品", onDesc: "映画やシリーズのページに、写真付きのキャスト、選んだ言語のあらすじ、似た作品、映画のエンドロール後の映像の有無を表示します。TMDBの無料キーが必要です。",
        key: "TMDBキー", keyDesc: "無料です。TMDBのアカウントを作成してキーを申請し、ここに貼り付けてください。このPCに暗号化して保存されます。", keySaved: "キーはこのPCに暗号化して保存されています。", placeholder: "キーを貼り付け", save: "保存", remove: "削除", create: "キーを作成",
        scenes: { after: "エンドロール後の映像あり", during: "エンドロール中の映像あり", both: "エンドロール中と後に映像あり", none: "エンドロール後の映像の情報なし" },
        credits: { after: "エンドロールの後に映像があります", during: "エンドロールの途中に映像があります", both: "エンドロールの途中と後に映像があります", none: "エンドロール後の映像の情報はありません" },
        checking: "確認中...", ok: "準備ができました。映画やシリーズを開いてみてください。", removed: "キーを削除しました。", refused: "TMDBがこのキーを受け付けませんでした。全体がコピーされているか確認してください。", offline: "TMDBが応答しませんでした。しばらくしてからもう一度お試しください。",
    },
};
