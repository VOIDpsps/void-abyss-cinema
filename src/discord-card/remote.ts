// SPDX-License-Identifier: GPL-3.0-only
// What other devices (phone, TV) are playing, from the library of the Stremio account
// (port of remote.go from StremioRPC). How the official core pushes a library item:
//
//   - while playing, every 3 minutes, right after setting lastWatched to "now": the item's
//     _mtime and lastWatched are practically equal;
//   - when the video stops (paused, left or waiting for data), with lastWatched still holding
//     the last clock update, 1-3 s older. Resuming pushes nothing;
//   - when a title is opened, with lastWatched from the previous time.
//
// So _mtime ≈ lastWatched proves that the video is playing, and any other push of that item
// says that it stopped, not why nor for how long. Right after the start it is most likely
// loading: the card stays until the next push is due and goes away if that one does not come.
// Later on it is a pause or an exit, and the card is hidden until the next proof.
import { cleanId, cleanText, sanitizeState, type CardState } from "./card";
import { fetchJson, type Fetch } from "./web";

const FRESH_LAG = 100;
const SYNC_GAP = 180_000; // PUSH_TO_LIBRARY_EVERY in stremio-core
const EXPIRY = SYNC_GAP + 40_000;
const STARTUP = 90_000; // stops this early are treated as loading
const TICK_SLACK = 25_000;
const POLL_ACTIVE = 10_000; // something is playing
const POLL_RECENT = 15_000; // the library changed recently
const POLL_IDLE = 30_000;
const POLL_ERROR = 60_000;
const RECENT = 600_000;
const MAX_ITEMS = 5; // changed items looked at per poll
const MAX_BYTES = 16 << 20;

const API = "https://api.strem.io/api/";

interface Item {
    id: string;
    type: string;
    name: string;
    poster: string;
    videoId: string;
    mtime: number;
    lastWatched: number;
    offset: number;
    duration: number;
}

export class SessionExpired extends Error {}

export function validSessionKey(k: unknown): k is string {
    return typeof k === "string" && /^[!-~]{8,512}$/.test(k);
}

function parseItem(raw: any): Item | null {
    const id = cleanId(raw?._id);
    const mtime = Date.parse(raw?._mtime);
    if (!id || !Number.isFinite(mtime)) return null;
    const st = raw.state ?? {};
    return {
        id, mtime,
        type: String(raw.type ?? ""),
        name: cleanText(raw.name),
        poster: String(raw.poster ?? ""),
        videoId: cleanId(st.video_id),
        lastWatched: Date.parse(st.lastWatched) || 0,
        offset: Number(st.timeOffset) || 0,
        duration: Number(st.duration) || 0,
    };
}

/** Was this pushed by a running video? */
function playingNow(it: Item): boolean {
    return it.lastWatched > 0 && it.videoId !== "" && it.offset > 0 && Math.abs(it.mtime - it.lastWatched) <= FRESH_LAG;
}

export interface RemoteOptions {
    fetchImpl: Fetch;
    onChange: () => void;
    log?: (message: string) => void;
    api?: string;
}

/** Follows the account's library. The session key lives only in this object: never on disk, never in the log. */
export class Remote {
    #key = "";
    #refused = ""; // refused by the API: not used again
    private seen: Map<string, string> | null = null; // item id → last known mtime; null = no baseline yet
    private lastPoll = 0;
    private changedAt = -Infinity;
    private playing: Item | null = null;
    private since = 0; // when this item was first seen playing
    private posAt = 0; // the position was `offset` at this moment
    private tickAt = 0; // last proof that it was playing
    private expires = 0;
    private loading = false; // stopped right after the start; kept until `expires`
    private localBusy = false;
    private localId = "";
    private timer: NodeJS.Timeout | null = null;
    private running = false;
    private lastError = "";
    private generation = 0; // changes with every new baseline, so late answers are ignored

    constructor(private readonly opts: RemoteOptions) {}

    get hasSession(): boolean {
        return this.#key !== "";
    }

    start(): void {
        if (this.running) return;
        this.running = true;
        this.wake();
    }

    /** Stops and forgets the session. */
    stop(): void {
        this.running = false;
        if (this.timer) clearTimeout(this.timer);
        this.timer = null;
        this.#key = "";
        this.forget();
    }

    /** Uses the session signed in to Stremio on this app ("" = signed out). */
    setKey(key: string): void {
        if (key === this.#key || (key && (key === this.#refused || !validSessionKey(key)))) return;
        this.#key = key;
        this.forget();
        this.wake();
        this.opts.onChange();
    }

    /**
     * Tells whether this PC is playing (and what). Polling stops meanwhile and starts over from a
     * new baseline, so what this PC played is never reported as another device.
     */
    setLocal(busy: boolean, id = ""): void {
        if (busy) this.localId = id;
        if (busy === this.localBusy) return;
        this.localBusy = busy;
        this.forget();
        if (!busy) this.wake();
    }

    private forget(): void {
        this.generation++;
        this.seen = null;
        this.playing = null;
    }

    private wake(ms = 0): void {
        if (this.timer) clearTimeout(this.timer);
        this.timer = null;
        if (!this.running || !this.#key || this.localBusy) return;
        this.timer = setTimeout(async () => {
            const mine = this.timer;
            const failed = await this.poll(Date.now()).then(() => "", (e: Error) => e.message || "failed");
            if (failed && failed !== this.lastError) this.opts.log?.(`Other devices: ${cleanText(failed).slice(0, 200)}`);
            this.lastError = failed;
            if (this.timer === mine) this.wake(this.interval(Date.now(), failed !== ""));
        }, ms);
    }

    private interval(now: number, failed: boolean): number {
        if (failed) return POLL_ERROR;
        if (this.playing && now < this.expires) return POLL_ACTIVE;
        return now - this.changedAt < RECENT ? POLL_RECENT : POLL_IDLE;
    }

    /** What another device is playing now, or null. */
    current(now: number): { state: CardState; since: number } | null {
        const it = this.playing;
        if (!it || this.localBusy || now > this.expires) return null;
        const timeMs = it.offset + (now - this.posAt);
        if (it.duration > 0 && timeMs >= it.duration) return null; // finished
        return {
            since: this.since,
            state: sanitizeState({
                route: "player", type: it.type, id: it.id, videoId: it.videoId, name: it.name, poster: it.poster,
                timeMs, durationMs: it.duration,
            }),
        };
    }

    async poll(now: number): Promise<void> {
        const key = this.#key;
        const generation = this.generation;
        const meta = await this.call(key, "datastoreMeta");
        const mtimes = new Map<string, string>();
        for (const m of Array.isArray(meta) ? meta : []) {
            if (Array.isArray(m) && typeof m[0] === "string" && m[0]) mtimes.set(m[0], String(m[1]));
        }
        // Newest first (numbers of the same length or ISO dates: both sort)
        const order = [...mtimes].sort(([, a], [, b]) => b.length - a.length || (a < b ? 1 : a > b ? -1 : 0));
        const seen = this.seen;
        const ids = seen
            ? order.filter(([id, m]) => seen.get(id) !== m).slice(0, MAX_ITEMS).map(([id]) => id)
            : order.slice(0, 1).map(([id]) => id); // baseline: only the newest may be playing right now

        const raw = ids.length ? await this.call(key, "datastoreGet", { ids, all: false }) : [];
        const items = (Array.isArray(raw) ? raw : []).map(parseItem).filter((i): i is Item => i !== null);
        if (generation !== this.generation || this.localBusy) return; // signed out or playback began here meanwhile
        if (this.apply(mtimes, items, seen === null, now)) this.opts.onChange();
    }

    /** Updates the state with the items that changed; true if current() may have changed. */
    private apply(mtimes: Map<string, string>, items: Item[], first: boolean, now: number): boolean {
        const gap = now - this.lastPoll;
        this.seen = mtimes;
        this.lastPoll = now;
        if (!items.length) return false;
        if (!first) this.changedAt = now;
        let changed = false;
        for (const it of items.sort((a, b) => a.mtime - b.mtime)) {
            const cur = this.playing;
            if (!playingNow(it)) {
                if (!cur) continue;
                if (cur.id !== it.id) {
                    if (this.loading) { // moved on to something else: it was not loading
                        this.playing = null;
                        changed = true;
                    }
                } else if (cur.videoId === it.videoId && it.offset > 1 && now - this.since < STARTUP) {
                    this.playing = it;
                    this.posAt = now;
                    this.loading = true;
                    this.expires = this.tickAt + SYNC_GAP + TICK_SLACK;
                    changed = true;
                } else {
                    this.playing = null;
                    changed = true;
                }
                continue;
            }
            // How long ago the push was made. The other device's clock may be off, so it is only
            // believed when it fits what was observed here.
            let age = now - it.mtime;
            if (first) {
                if (age < -5000 || age > SYNC_GAP + 10_000 || it.id === this.localId) continue; // old, or left over from this PC
                age = Math.max(age, 0);
            } else if (age < 0 || age > gap + 2000) {
                age = Math.min(gap, POLL_IDLE) / 2;
            }
            if (cur?.id !== it.id || cur.videoId !== it.videoId) this.since = now;
            this.playing = it;
            this.loading = false;
            this.tickAt = this.posAt = now - age;
            this.expires = this.tickAt + EXPIRY;
            changed = true;
        }
        return changed;
    }

    private async call(key: string, method: string, extra: object = {}): Promise<unknown> {
        const body = await fetchJson(this.opts.fetchImpl, (this.opts.api ?? API) + method, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ authKey: key, collection: "libraryItem", ...extra }),
        }, MAX_BYTES).catch((e: Error) => {
            // Never the original error: it could quote the request
            throw new Error(/^HTTP \d+$|^response too large$/.test(e.message) ? e.message : "the Stremio account could not be reached");
        });
        if (body?.error) {
            if (body.error.code === 1) { // "Session does not exist"
                if (this.#key === key) {
                    this.#refused = key;
                    this.#key = "";
                    this.forget();
                }
                throw new SessionExpired("the session expired; sign in to Stremio again");
            }
            throw new Error("the Stremio account refused the request");
        }
        return body?.result;
    }
}
