// SPDX-License-Identifier: GPL-3.0-only
// The player leaves out a frame that comes while the window is still busy with the one before, or is minimized. With the
// video playing the next one covers it, but with the video paused there is no next one: after going to another moment,
// the window stayed with the old picture. So, when nothing came after the frame that was left out, mpv draws it again.

interface Mpv {
    getRawProperty(name: string): unknown;
    command(...args: string[]): unknown;
}

const WAIT = 150;
/** Drawing nothing over the video is what makes mpv draw it again. The number is of ours: nothing else uses one here. */
const OVERLAY = "63";

export class LastFrame {
    private missed = false;
    private timer: ReturnType<typeof setTimeout> | null = null;

    /** `ready`: the window can receive a frame now. */
    constructor(private readonly mpv: () => Mpv | null, private readonly ready: () => boolean) {}

    /** A frame was left out. */
    leftOut(): void {
        this.missed = true;
        this.look();
    }

    /** A frame went to the window, or the video ended. */
    clear(): void {
        this.missed = false;
        if (this.timer) clearTimeout(this.timer);
        this.timer = null;
    }

    /** Also when the window comes back. */
    look(): void {
        if (!this.missed || this.timer) return;
        this.timer = setTimeout(() => {
            this.timer = null;
            const mpv = this.mpv();
            // Not ready: whoever is in the way, a frame or the window, calls again
            if (!this.missed || !mpv || !this.ready()) return;
            try {
                if (![true, 1, "yes"].includes(mpv.getRawProperty("pause") as never)) return;
                mpv.command("osd-overlay", OVERLAY, "ass-events", "");
                mpv.command("osd-overlay", OVERLAY, "none", "");
            } catch { /* closing */ }
        }, WAIT);
    }
}
