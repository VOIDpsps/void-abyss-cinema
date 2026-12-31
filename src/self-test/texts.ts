// SPDX-License-Identifier: GPL-3.0-only
// The window and the summary, in the two languages of the project's page. A tool of development, not of the app.
import type { Check, State } from "./types";

const en = {
    title: "Self-test", intro: "Plays short videos of the app with its real player and writes a report on this PC. Nothing is sent. Leave this window in front while it runs, with nothing heavy open.",
    quick: "Quick (30 s)", complete: "Complete (3 min)", one: "Only one video:", run: "Run", stop: "Stop (Esc)", again: "Close this window to end. Without --self-test the app starts as always.",
    folder: "Open the folder of the reports", preparing: "Preparing…", unavailable: "The app's player did not start here, so there is nothing to test.", saved: "Report:",
    round: "round", app: "App", changed: "with changes that are not in a commit", sources: "from the sources, not installed", diagnosis: "Version of the diagnosis", mode: "Mode", unfinished: "not finished",
    on: "on", off: "off", output: "drawn at", video: "Video", check: "What", result: "Result", detail: "Detail", approximate: "approximate", notCovered: "Not tested",
    states: { approved: "Approved", failed: "Failed", inconclusive: "Inconclusive", interrupted: "Interrupted", ignored: "Ignored", not_supported: "Not supported" } as Record<State, string>,
    checks: { plays: "Opens as it is", decoder: "Decoder", picture: "Decoded picture", window: "Picture in the window", smooth: "Lost frames", sync: "Sound and picture" } as Record<Check, string>,
};
export type Words = typeof en;

const pt: Words = {
    title: "Autoteste", intro: "Toca vídeos curtos do próprio app com o player de verdade e grava um relatório neste PC. Nada é enviado. Deixe esta janela na frente enquanto roda, sem nada pesado aberto.",
    quick: "Rápido (30 s)", complete: "Completo (3 min)", one: "Só um vídeo:", run: "Rodar", stop: "Parar (Esc)", again: "Feche esta janela para terminar. Sem --self-test, o app abre como sempre.",
    folder: "Abrir a pasta dos relatórios", preparing: "Preparando…", unavailable: "O player do app não iniciou aqui, então não há o que testar.", saved: "Relatório:",
    round: "rodada", app: "App", changed: "com mudanças fora de um commit", sources: "do código, não instalado", diagnosis: "Versão do diagnóstico", mode: "Modo", unfinished: "não terminou",
    on: "ligado", off: "desligado", output: "desenhado em", video: "Vídeo", check: "O quê", result: "Resultado", detail: "Detalhe", approximate: "aproximado", notCovered: "Não testado",
    states: { approved: "Aprovado", failed: "Reprovado", inconclusive: "Inconclusivo", interrupted: "Interrompido", ignored: "Ignorado", not_supported: "Não suportado" },
    checks: { plays: "Abre como é", decoder: "Decodificador", picture: "Imagem decodificada", window: "Imagem na janela", smooth: "Quadros perdidos", sync: "Som e imagem" },
};

export const words = (lang: string): Words => (/^pt\b/i.test(lang) ? pt : en);
