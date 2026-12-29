// SPDX-License-Identifier: GPL-3.0-only
import type { Lang } from "../discord-card/texts";

export interface DetailsTexts {
    cast: string; similar: string;
    title: string; on: string; onDesc: string;
    key: string; keyDesc: string; keySaved: string; placeholder: string; save: string; remove: string; create: string;
    checking: string; ok: string; removed: string; refused: string; offline: string;
}

/** The notice TMDB asks for, in its own words. */
export const TMDB_NOTICE = "This product uses the TMDB API but is not endorsed or certified by TMDB.";

export const DETAILS_TEXTS: Record<Lang, DetailsTexts> = {
    "pt-BR": {
        cast: "Elenco", similar: "Você também pode gostar",
        title: "Informações dos títulos", on: "Elenco, sinopse e parecidos", onDesc: "Na página de cada filme ou série: o elenco com fotos, a sinopse no seu idioma e títulos parecidos. Precisa de uma chave gratuita do TMDB.",
        key: "Chave do TMDB", keyDesc: "É gratuita: crie uma conta no TMDB, peça a chave e cole aqui. Ela fica criptografada neste PC.", keySaved: "Chave salva, criptografada neste PC.", placeholder: "Cole a chave aqui", save: "Salvar", remove: "Remover", create: "Criar uma chave",
        checking: "Verificando...", ok: "Tudo certo. Abra um filme ou uma série para ver.", removed: "Chave removida.", refused: "O TMDB não aceitou esta chave. Confira se ela foi copiada inteira.", offline: "O TMDB não respondeu. Tente de novo daqui a pouco.",
    },
    en: {
        cast: "Cast", similar: "You may also like",
        title: "Title details", on: "Cast, synopsis and similar titles", onDesc: "On the page of each movie or series: the cast with photos, the synopsis in your language and similar titles. Needs a free TMDB key.",
        key: "TMDB key", keyDesc: "It is free: create a TMDB account, ask for the key and paste it here. It is kept encrypted on this PC.", keySaved: "Key saved, encrypted on this PC.", placeholder: "Paste the key here", save: "Save", remove: "Remove", create: "Create a key",
        checking: "Checking...", ok: "All set. Open a movie or a series to see it.", removed: "Key removed.", refused: "TMDB did not accept this key. Check that it was copied in full.", offline: "TMDB did not answer. Try again in a moment.",
    },
    es: {
        cast: "Reparto", similar: "También te puede gustar",
        title: "Información de los títulos", on: "Reparto, sinopsis y parecidos", onDesc: "En la página de cada película o serie: el reparto con fotos, la sinopsis en tu idioma y títulos parecidos. Necesita una clave gratuita de TMDB.",
        key: "Clave de TMDB", keyDesc: "Es gratuita: crea una cuenta en TMDB, pide la clave y pégala aquí. Se guarda cifrada en este equipo.", keySaved: "Clave guardada, cifrada en este equipo.", placeholder: "Pega la clave aquí", save: "Guardar", remove: "Quitar", create: "Crear una clave",
        checking: "Comprobando...", ok: "Todo listo. Abre una película o una serie para verlo.", removed: "Clave eliminada.", refused: "TMDB no aceptó esta clave. Comprueba que la copiaste entera.", offline: "TMDB no respondió. Inténtalo de nuevo en un momento.",
    },
    fr: {
        cast: "Distribution", similar: "Vous aimerez peut-être",
        title: "Informations sur les titres", on: "Distribution, synopsis et titres similaires", onDesc: "Sur la page de chaque film ou série : la distribution avec photos, le synopsis dans votre langue et des titres similaires. Nécessite une clé TMDB gratuite.",
        key: "Clé TMDB", keyDesc: "Elle est gratuite : créez un compte TMDB, demandez la clé et collez-la ici. Elle est gardée chiffrée sur ce PC.", keySaved: "Clé enregistrée, chiffrée sur ce PC.", placeholder: "Collez la clé ici", save: "Enregistrer", remove: "Supprimer", create: "Créer une clé",
        checking: "Vérification...", ok: "C'est prêt. Ouvrez un film ou une série pour voir.", removed: "Clé supprimée.", refused: "TMDB n'a pas accepté cette clé. Vérifiez qu'elle est complète.", offline: "TMDB n'a pas répondu. Réessayez dans un instant.",
    },
    de: {
        cast: "Besetzung", similar: "Das könnte dir auch gefallen",
        title: "Infos zu Titeln", on: "Besetzung, Handlung und Ähnliches", onDesc: "Auf der Seite jedes Films und jeder Serie: die Besetzung mit Fotos, die Handlung in deiner Sprache und ähnliche Titel. Braucht einen kostenlosen TMDB-Schlüssel.",
        key: "TMDB-Schlüssel", keyDesc: "Kostenlos: Lege ein TMDB-Konto an, fordere den Schlüssel an und füge ihn hier ein. Er bleibt verschlüsselt auf diesem PC.", keySaved: "Schlüssel gespeichert, verschlüsselt auf diesem PC.", placeholder: "Schlüssel hier einfügen", save: "Speichern", remove: "Entfernen", create: "Schlüssel erstellen",
        checking: "Wird geprüft...", ok: "Fertig. Öffne einen Film oder eine Serie, um es zu sehen.", removed: "Schlüssel entfernt.", refused: "TMDB hat diesen Schlüssel nicht angenommen. Prüfe, ob er vollständig ist.", offline: "TMDB hat nicht geantwortet. Versuche es gleich noch einmal.",
    },
    it: {
        cast: "Cast", similar: "Potrebbe piacerti anche",
        title: "Informazioni sui titoli", on: "Cast, trama e titoli simili", onDesc: "Nella pagina di ogni film o serie: il cast con le foto, la trama nella tua lingua e titoli simili. Serve una chiave TMDB gratuita.",
        key: "Chiave TMDB", keyDesc: "È gratuita: crea un account TMDB, richiedi la chiave e incollala qui. Resta cifrata su questo PC.", keySaved: "Chiave salvata, cifrata su questo PC.", placeholder: "Incolla qui la chiave", save: "Salva", remove: "Rimuovi", create: "Crea una chiave",
        checking: "Verifica in corso...", ok: "Tutto pronto. Apri un film o una serie per vederlo.", removed: "Chiave rimossa.", refused: "TMDB non ha accettato la chiave. Controlla di averla copiata per intero.", offline: "TMDB non ha risposto. Riprova tra poco.",
    },
    ja: {
        cast: "キャスト", similar: "こちらもおすすめ",
        title: "作品の情報", on: "キャスト、あらすじ、似た作品", onDesc: "映画やシリーズのページに、写真付きのキャスト、選んだ言語のあらすじ、似た作品を表示します。TMDBの無料キーが必要です。",
        key: "TMDBキー", keyDesc: "無料です。TMDBのアカウントを作成してキーを申請し、ここに貼り付けてください。このPCに暗号化して保存されます。", keySaved: "キーはこのPCに暗号化して保存されています。", placeholder: "キーを貼り付け", save: "保存", remove: "削除", create: "キーを作成",
        checking: "確認中...", ok: "準備ができました。映画やシリーズを開いてみてください。", removed: "キーを削除しました。", refused: "TMDBがこのキーを受け付けませんでした。全体がコピーされているか確認してください。", offline: "TMDBが応答しませんでした。しばらくしてからもう一度お試しください。",
    },
};
