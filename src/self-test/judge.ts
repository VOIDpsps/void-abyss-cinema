// SPDX-License-Identifier: GPL-3.0-only
// From numbers to a state. Pure, so that each rule can be tried by itself. The README says where the limits come from.
import { CHECKS, type Check, type Machine, type Measured, type Result, type Round, type Seen, type State, type Video } from "./types";

export const LIMITS = {
    color: { good: 8, bad: 16 },
    lossPercent: { good: 0.5, bad: 2 },
    syncMs: { good: 45, bad: 90 },
} as const;

const between = (value: number, { good, bad }: { good: number; bad: number }): State => (value <= good ? "approved" : value > bad ? "failed" : "inconclusive");
const say = (state: State, reason: string, measured: Record<string, unknown> | null = null): Round => ({ state, reason, measured });
const INTERRUPTED = say("interrupted", "Not measured");

function seen(found: Seen | undefined, asked: number | undefined): Round {
    if (!found || asked === undefined) return INTERRUPTED;
    const measured = { asked, ...found };
    if (found.frame === null || found.colorError === null) return say("failed", "The picture does not have the pattern of the video", measured);
    if (found.frame !== asked) return say("failed", `Frame ${found.frame} in place of ${asked}`, measured);
    return say(between(found.colorError, LIMITS.color), `Frame ${asked}; colors off by ${found.colorError}`, measured);
}

/** One check of a video, in one round. */
export function judge(check: Check, video: Video, m: Measured, machine: Machine): Round {
    switch (check) {
        case "plays": {
            if (!m.plays) return INTERRUPTED;
            const { started, codec, width, height, fps, bits } = m.plays;
            if (!started) return say("failed", "No frame arrived", m.plays);
            const wrong = [
                codec !== video.codec && `codec ${codec}`,
                (width !== video.size[0] || height !== video.size[1]) && `size ${width}x${height}`,
                !(fps !== null && Math.abs(fps - video.fps) < 0.1) && `rate ${fps}`,
                bits !== video.bits && `${bits} bits`,
            ].filter(Boolean);
            return wrong.length ? say("failed", `Not what the file has: ${wrong.join(", ")}`, m.plays) : say("approved", `${codec}, ${width}x${height}, ${fps} fps, ${bits} bits`, m.plays);
        }
        case "decoder": {
            if (!m.decoder) return INTERRUPTED;
            const { current } = m.decoder, can = machine.decodes[video.id] ?? null, measured = { current, cardCan: can };
            if (!machine.acceleration) return say("ignored", "Hardware acceleration is off in the settings of the app", measured);
            if (current === null) return say("inconclusive", "mpv did not say which decoder it uses", measured);
            if (current !== "no") return say("approved", `Graphics card (${current})`, measured);
            if (can === true) return say("failed", "The processor decodes, and the card could", measured);
            return can === false ? say("not_supported", "The card does not decode this; the processor does", measured) : say("inconclusive", "The processor decodes; it is not known whether the card could", measured);
        }
        case "picture": return seen(m.picture, m.asked);
        case "window": return seen(m.window, m.asked);
        case "smooth": {
            if (!m.smooth) return INTERRUPTED;
            const { expected, reached, dropped } = m.smooth;
            if (machine.gaveUp) return say("failed", "The player gave up on the graphics card and went on with the processor", m.smooth);
            if (!(expected > 0) || m.smooth.seconds < 4.5) return say("inconclusive", "Too short to count", m.smooth);
            const lost = Math.max(dropped, expected - reached, 0), percent = Math.round((lost / expected) * 1000) / 10;
            const state = between(percent, LIMITS.lossPercent), text = `${lost} of ${expected} frames lost (${percent}%)`, measured = { ...m.smooth, percent };
            if (!machine.graphics) return say("inconclusive", `${text}, but without a graphics card`, measured);
            return machine.front || state === "approved" ? say(state, text, measured) : say("inconclusive", `${text}, but the window was not in front all the time`, measured);
        }
        case "sync": {
            if (!m.sync) return INTERRUPTED;
            if (!m.sync.device) {
                if (machine.sound === true) return say("failed", "This PC has a sound device, and the player did not open it", { ...m.sync });
                return machine.sound === false ? say("not_supported", "No sound device", { ...m.sync }) : say("inconclusive", "The player opened no sound device; it is not known whether there is one", { ...m.sync });
            }
            if (m.sync.samples < 20) return say("inconclusive", "Too few samples", { ...m.sync });
            return say(between(m.sync.medianMs, LIMITS.syncMs), `${m.sync.medianMs} ms (worst ${m.sync.worstMs} ms)`, { ...m.sync });
        }
    }
}

/** What the rounds say together. An error of content counts once; the rest depends on the moment and needs a majority. */
export function together(check: Check, rounds: Round[]): { state: State; reason: string } {
    const of = (state: State) => rounds.filter((r) => r.state === state);
    const as = (state: State) => ({ state, reason: of(state).at(-1)!.reason });
    if (!rounds.length) return { state: "interrupted", reason: "Not measured" };
    const failed = of("failed");
    if (failed.length && (["plays", "picture", "window"].includes(check) || failed.length * 2 > rounds.length)) return as("failed");
    if (of("interrupted").length) return as("interrupted");
    const first = rounds[0].state;
    if (rounds.every((r) => r.state === first)) return as(first);
    if (of("approved").length * 2 > rounds.length && !failed.length) return as("approved");
    return { state: "inconclusive", reason: `The rounds disagree: ${rounds.map((r) => r.state).join(", ")}` };
}

const LIMIT_TEXT: Record<Check, string> = {
    plays: "Equal to media.json",
    decoder: "The graphics card, when it can",
    picture: `The frame asked for; colors within ${LIMITS.color.good} (fails above ${LIMITS.color.bad}) of 255`,
    window: `The frame asked for; colors within ${LIMITS.color.good} (fails above ${LIMITS.color.bad}) of 255`,
    smooth: `Up to ${LIMITS.lossPercent.good}% lost (fails above ${LIMITS.lossPercent.bad}%)`,
    sync: `Median up to ${LIMITS.syncMs.good} ms (fails above ${LIMITS.syncMs.bad} ms)`,
};

/** `measured`: by video, one entry for each round that began. Rounds that are missing count as interrupted. */
export function judgeAll(videos: Video[], measured: Map<string, Measured[]>, machine: Machine, roundsAsked: number): Result[] {
    return videos.flatMap((video) => CHECKS.map((check): Result => {
        const done = measured.get(video.id) ?? [];
        const rounds = Array.from({ length: roundsAsked }, (_, i) => (done[i] ? judge(check, video, done[i], machine) : INTERRUPTED));
        return { video: video.id, check, kind: check === "sync" ? "approximate" : "objective", ...together(check, rounds), limit: LIMIT_TEXT[check], rounds };
    }));
}

/** The whole. Only what was measured, whole and good is approved. */
export function verdict(results: Result[]): { state: State; reason: string } {
    const names = (state: State) => results.filter((r) => r.state === state).map((r) => `${r.video}/${r.check}`);
    for (const state of ["failed", "interrupted", "inconclusive"] as const) if (names(state).length) return { state, reason: names(state).join(", ") };
    const good = (video: string) => (["picture", "window", "smooth"] as const).every((check) => results.some((r) => r.video === video && r.check === check && r.state === "approved"));
    if (!results.some((r) => good(r.video))) return { state: "inconclusive", reason: "Nothing was really tested" };
    const out = [...names("not_supported"), ...names("ignored")];
    return { state: "approved", reason: out.length ? `Without ${out.join(", ")}` : "" };
}
