// SPDX-License-Identifier: GPL-3.0-only
// Main process side of the Discord card: decides what to show and keeps the connections.
// Living here, it survives page reloads together with Discord's rate limit window.
import { menuCard, playerCard, EMPTY_STATE, sanitizeState, Tracker, type CardContext, type CardState } from "./card";
import type { Activity } from "./discord";
import type { Remote } from "./remote";
import { normalizeSettings, type CardSettings } from "./settings";
import { resolveLang, type Lang } from "./texts";

/** After playing here, wait before looking at the account: this PC's own last sync comes first. */
const LOCAL_COOLDOWN = 10_000;
const REFRESH = 5000;
/** Several changes at once (opening a video, resuming where it was) become one update. */
const SETTLE = 500;

export interface ServiceDeps {
    discord: { set(a: Activity | null): void; close(): void };
    remote: Pick<Remote, "start" | "stop" | "setKey" | "setLocal" | "current">;
    enrich: (s: CardState) => CardState;
    systemLanguage: () => string;
    /** False while the window is in the tray. Minimized is not that. */
    windowVisible: () => boolean;
    onCard?: (a: Activity | null) => void;
    now?: () => number;
}

export class CardService {
    private cfg: CardSettings = normalizeSettings({});
    private enabled = false;
    private state: CardState = EMPTY_STATE;
    private stateAt = 0;
    private readonly tracker: Tracker;
    private remoteTracker: Tracker;
    private localUntil = -Infinity;
    private localId = "";
    private wasHidden = false;
    private timer: NodeJS.Timeout | null = null;
    private settling: NodeJS.Timeout | null = null;
    private lastCard = "";
    private readonly now: () => number;

    constructor(private readonly deps: ServiceDeps) {
        this.now = deps.now ?? Date.now;
        this.tracker = new Tracker(this.now());
        this.remoteTracker = new Tracker(this.now());
    }

    get language(): Lang {
        return this.cfg.language === "auto" ? resolveLang(this.deps.systemLanguage()) : this.cfg.language;
    }

    get wantsSession(): boolean {
        return this.enabled && this.cfg.otherDevices;
    }

    enable(settings: unknown): void {
        this.cfg = normalizeSettings(settings);
        this.enabled = true;
        if (this.cfg.otherDevices) this.deps.remote.start();
        else this.deps.remote.stop();
        this.timer ??= setInterval(() => this.refresh(), REFRESH);
        this.refresh();
    }

    disable(): void {
        this.enabled = false;
        if (this.timer) clearInterval(this.timer);
        this.timer = null;
        this.deps.remote.stop();
        this.deps.discord.close();
        this.lastCard = "";
    }

    setState(raw: unknown): void {
        this.state = sanitizeState(raw);
        this.stateAt = this.now();
        this.settling ??= setTimeout(() => this.refresh(), SETTLE);
    }

    /** The key is dropped here unless the user turned other devices on. */
    setSession(key: unknown): void {
        if (this.wantsSession) this.deps.remote.setKey(typeof key === "string" ? key : "");
    }

    /** The page is gone (crash, window closed): nothing plays here any more. */
    pageGone(): void {
        this.setState(EMPTY_STATE);
    }

    windowHidden(): void {
        this.wasHidden = true;
        this.refresh();
    }

    /** Back from the tray: the menu clock starts over. */
    windowShown(): void {
        if (!this.wasHidden) return;
        this.wasHidden = false;
        this.tracker.openedAt = this.now();
        this.tracker.watched = false;
        this.refresh();
    }

    refresh(): void {
        if (this.settling) clearTimeout(this.settling);
        this.settling = null;
        if (!this.enabled) return;
        const card = this.build(this.now());
        this.deps.discord.set(card);
        const key = JSON.stringify(card);
        if (key !== this.lastCard) {
            this.lastCard = key;
            this.deps.onCard?.(card);
        }
    }

    private build(now: number): Activity | null {
        const ctx: CardContext = { cfg: this.cfg, lang: this.language, tracker: this.tracker, now };
        const s = this.state;
        // In the tray and paused: the card stays as paused, unless something plays on another device
        const away = s.paused && !s.external && !this.deps.windowVisible();
        const here = s.route === "player" && Boolean(s.id || s.name), local = here && !away;
        if (local) {
            this.localUntil = now + LOCAL_COOLDOWN;
            this.localId = s.id;
        }
        this.deps.remote.setLocal(local || now < this.localUntil, this.localId);
        const other = local ? null : this.deps.remote.current(now);
        if (here && !other) {
            const running = !s.paused && !s.loading;
            const timeMs = s.timeMs + (running ? now - this.stateAt : 0);
            return playerCard(this.deps.enrich({ ...s, timeMs }), ctx);
        }

        if (other) {
            this.tracker.leftPlayer();
            this.remoteTracker.openedAt = other.since;
            return playerCard(this.deps.enrich(other.state), { ...ctx, tracker: this.remoteTracker }, true);
        }
        const menu = menuCard(s.route === "detail" ? this.deps.enrich(s) : s, ctx);
        return this.deps.windowVisible() ? menu : null;
    }
}
