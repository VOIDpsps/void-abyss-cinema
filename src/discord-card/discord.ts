// SPDX-License-Identifier: GPL-3.0-only
// Minimal Discord Rich Presence client (port of discord.go from StremioRPC). It replaces
// @xhayper/discord-rpc, which stops answering when Discord sends two messages at once and
// waits forever for a reply that never comes.
import { randomUUID } from "crypto";
import { createConnection, type Socket } from "net";
import { join } from "path";

/** Discord's activity object (only the fields used here). Timestamps are Unix milliseconds. */
export interface Activity {
    type: number;
    status_display_type?: number;
    details?: string;
    details_url?: string;
    state?: string;
    state_url?: string;
    timestamps?: { start?: number; end?: number };
    assets?: { large_image?: string; large_text?: string; large_url?: string; small_image?: string; small_text?: string };
    party?: { id: string; size: [number, number] };
    buttons?: { label: string; url: string }[];
    instance: boolean;
}

const OP = { HANDSHAKE: 0, FRAME: 1, CLOSE: 2, PING: 3, PONG: 4 } as const;
const MAX_FRAME = 1 << 20;

/** Discord documents SET_ACTIVITY as limited to 5 updates per 20 s. */
export const RATE_WINDOW_MS = 20_000;
export const RATE_MAX = 5;

export interface DiscordOptions {
    clientId: string;
    log?: (level: "info" | "warn", message: string) => void;
    paths?: () => string[];
    replyTimeoutMs?: number;
    /** Wait between attempts while Discord is not running. */
    retryMs?: number;
    /** Wait before the first attempt after a connection is lost. */
    reconnectMs?: number;
}

export function discordPaths(platform = process.platform, env = process.env): string[] {
    const slots = Array.from({ length: 10 }, (_, i) => `discord-ipc-${i}`);
    if (platform === "win32") return slots.map((s) => `\\\\?\\pipe\\${s}`);
    const base = env.XDG_RUNTIME_DIR || env.TMPDIR || env.TMP || env.TEMP || "/tmp";
    const dirs = platform === "linux"
        ? [base, join(base, "snap.discord"), join(base, "app", "com.discordapp.Discord")]
        : [base];
    return dirs.flatMap((d) => slots.map((s) => join(d, s)));
}

function encode(op: number, body: unknown): Buffer {
    const data = Buffer.from(JSON.stringify(body));
    const head = Buffer.alloc(8);
    head.writeUInt32LE(op, 0);
    head.writeUInt32LE(data.length, 4);
    return Buffer.concat([head, data]);
}

/** Splits the byte stream into frames, however Discord cuts or joins them. */
export class FrameReader {
    private buf = Buffer.alloc(0);

    push(chunk: Buffer): { op: number; body: any }[] {
        this.buf = Buffer.concat([this.buf, chunk]);
        const frames: { op: number; body: any }[] = [];
        while (this.buf.length >= 8) {
            const size = this.buf.readUInt32LE(4);
            if (size > MAX_FRAME) throw new Error(`invalid frame (${size} bytes)`);
            if (this.buf.length < 8 + size) break;
            const op = this.buf.readUInt32LE(0);
            const text = this.buf.subarray(8, 8 + size).toString("utf8");
            this.buf = this.buf.subarray(8 + size);
            try {
                frames.push({ op, body: JSON.parse(text) });
            } catch {
                // An unreadable message: the next ones are still fine
            }
        }
        return frames;
    }
}

function withoutNewFields(a: Activity): Activity {
    const { party: _p, state_url: _s, details_url: _d, ...rest } = a;
    if (!rest.assets) return rest;
    const { large_url: _l, ...assets } = rest.assets;
    return { ...rest, assets };
}

const hasNewFields = (a: Activity): boolean =>
    Boolean(a.party || a.state_url || a.details_url || a.assets?.large_url);

/**
 * Keeps Discord showing the last activity given to set(). Reconnects by itself, holds updates
 * back at the rate limit (the latest one wins, none is lost) and re-sends after a reconnection.
 */
export class DiscordClient {
    private readonly opts: Required<DiscordOptions>;
    private wanted: Activity | null = null;
    private sentKey: string | null = null; // JSON of what Discord shows; null = unknown
    private socket: Socket | null = null;
    private busy = false; // connecting or waiting for a reply
    private compat = false; // this Discord refused the newer fields
    private notBefore = 0;
    private sends: number[] = [];
    private timer: NodeJS.Timeout | null = null;
    private epoch = 0; // invalidates pending work after close()
    private lastProblem = "";
    private onReply: ((frame: { op: number; body: any }) => void) | null = null;

    constructor(options: DiscordOptions) {
        this.opts = {
            log: () => {},
            paths: discordPaths,
            replyTimeoutMs: 5000,
            retryMs: 10_000,
            reconnectMs: 1000,
            ...options,
        };
    }

    get connected(): boolean {
        return this.socket !== null;
    }

    set(activity: Activity | null): void {
        this.wanted = activity;
        this.pump();
    }

    /** Disconnects; Discord removes the card. The rate limit window is kept. */
    close(): void {
        this.epoch++;
        this.wanted = null;
        this.busy = false;
        this.notBefore = 0;
        if (this.timer) clearTimeout(this.timer);
        this.timer = null;
        this.onReply = null;
        const s = this.socket;
        this.socket = null;
        this.sentKey = null;
        s?.end(encode(OP.CLOSE, {}));
    }

    private later(ms: number): void {
        if (this.timer) clearTimeout(this.timer);
        this.timer = setTimeout(() => {
            this.timer = null;
            this.pump();
        }, ms);
    }

    private rateWait(): number {
        const now = Date.now();
        this.sends = this.sends.filter((t) => now - t < RATE_WINDOW_MS);
        return this.sends.length < RATE_MAX ? 0 : RATE_WINDOW_MS - (now - this.sends[0]) + 50;
    }

    private pump(): void {
        if (this.busy) return;
        if (!this.socket) {
            if (!this.wanted) return; // nothing to show, nothing to clear
            const wait = this.notBefore - Date.now();
            if (wait > 0) return this.later(wait);
            void this.connect();
            return;
        }
        const activity = this.wanted && this.compat ? withoutNewFields(this.wanted) : this.wanted;
        const key = activity ? JSON.stringify(activity) : "";
        if (key === (this.sentKey ?? "")) return;
        const wait = this.rateWait();
        if (wait > 0) return this.later(wait);
        void this.send(activity, key);
    }

    private async connect(): Promise<void> {
        const epoch = this.epoch;
        this.busy = true;
        let problem = "Discord is not running";
        for (const path of this.opts.paths()) {
            const socket = await open(path);
            if (epoch !== this.epoch) return void socket?.destroy();
            if (!socket) continue;
            this.attach(socket);
            const ready = this.reply((f) => f.op === OP.CLOSE || (f.op === OP.FRAME && f.body?.evt === "READY"));
            socket.write(encode(OP.HANDSHAKE, { v: 1, client_id: this.opts.clientId }));
            const frame = await ready;
            if (epoch !== this.epoch) return;
            if (frame?.op === OP.FRAME && this.socket === socket) {
                this.busy = false;
                this.sentKey = null;
                this.lastProblem = "";
                this.opts.log("info", "Connected to Discord.");
                this.pump();
                return;
            }
            problem = frame ? "Discord refused the connection" : "Discord did not answer the handshake";
            if (this.socket === socket) this.socket = null;
            socket.destroy();
        }
        this.busy = false;
        this.report(problem);
        this.notBefore = Date.now() + this.opts.retryMs;
        this.pump();
    }

    private attach(socket: Socket): void {
        const reader = new FrameReader();
        this.socket = socket;
        socket.on("data", (chunk: Buffer) => {
            if (this.socket !== socket) return;
            try {
                for (const frame of reader.push(chunk)) {
                    if (frame.op === OP.PING) socket.write(encode(OP.PONG, frame.body));
                    else {
                        this.onReply?.(frame);
                        if (frame.op === OP.CLOSE) this.drop(socket, "closed by Discord");
                    }
                }
            } catch (err) {
                this.drop(socket, (err as Error).message);
            }
        });
        socket.on("error", () => {}); // "close" follows
        socket.on("close", () => this.drop(socket, "Discord was closed or restarted"));
    }

    /** Resolves with the first frame that matches, or null on timeout or disconnection. */
    private reply(matches: (f: { op: number; body: any }) => boolean): Promise<{ op: number; body: any } | null> {
        return new Promise((resolve) => {
            const done = (f: { op: number; body: any } | null) => {
                clearTimeout(timer);
                if (this.onReply === handler) this.onReply = null;
                resolve(f);
            };
            const timer = setTimeout(() => done(null), this.opts.replyTimeoutMs);
            const handler = (f: { op: number; body: any }) => {
                if (f.op === OP.CLOSE || matches(f)) done(f);
            };
            this.onReply = handler;
        });
    }

    private async send(activity: Activity | null, key: string): Promise<void> {
        const socket = this.socket;
        if (!socket) return;
        const epoch = this.epoch;
        this.busy = true;
        this.sends.push(Date.now());
        const nonce = randomUUID();
        const answer = this.reply((f) => f.op === OP.FRAME && f.body?.nonce === nonce);
        socket.write(encode(OP.FRAME, {
            cmd: "SET_ACTIVITY",
            args: { pid: process.pid, ...(activity ? { activity } : {}) },
            nonce,
        }));
        const frame = await answer;
        if (epoch !== this.epoch) return;
        this.busy = false;
        if (this.socket !== socket) return this.pump(); // dropped meanwhile
        if (!frame) return this.drop(socket, "Discord did not answer");
        if (frame.body?.evt === "ERROR") {
            if (activity && !this.compat && hasNewFields(activity)) {
                this.compat = true;
                this.opts.log("warn", "Discord refused the newer card fields; using compatible ones.");
                return this.pump();
            }
            this.report(`Discord refused the card: ${String(frame.body?.data?.message ?? "unknown error").slice(0, 200)}`);
        } else {
            this.lastProblem = "";
        }
        this.sentKey = key; // also when refused, so the same card is not sent over and over
        this.pump();
    }

    private drop(socket: Socket, reason: string): void {
        if (this.socket !== socket) return;
        this.socket = null;
        this.sentKey = null;
        socket.destroy();
        const wasBusy = this.busy;
        this.onReply?.({ op: OP.CLOSE, body: null });
        this.report(reason);
        this.notBefore = Date.now() + this.opts.reconnectMs;
        if (!wasBusy) this.pump(); // otherwise whoever is waiting carries on
    }

    private report(problem: string): void {
        if (problem === this.lastProblem) return;
        this.lastProblem = problem;
        this.opts.log("warn", `${problem}. Trying again while there is something to show.`);
    }
}

function open(path: string): Promise<Socket | null> {
    return new Promise((resolve) => {
        const socket = createConnection(path);
        const fail = () => resolve(null);
        socket.once("error", fail);
        socket.once("connect", () => {
            socket.removeListener("error", fail);
            resolve(socket);
        });
    });
}
