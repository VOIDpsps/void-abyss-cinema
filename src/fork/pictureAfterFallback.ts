// SPDX-License-Identifier: GPL-3.0-only
// When the frames cannot go through the graphics card, the player changes to the processor. mpv sees its drawing
// taken away in the middle of a video and turns the picture off (vid=no): the sound went on over a black screen
// until another video was opened. This turns it on again, once the new drawing is ready.
// Without a sound device nothing would be left and mpv would end the video, so the player also asks it to go on
// as if there was one (audio-fallback-to-null). Seen on GitHub's Windows, which has neither card nor sound.

interface Mpv {
    getRawProperty(name: string): unknown;
    property(name: string, value: string): unknown;
    getBackendInfo(): { sharedTexture: boolean };
}

const EVERY_MS = 50, UP_TO_MS = 5000;

/** `current`: the player, or null when what was playing is no longer the same. */
export function bringPictureBack(current: () => Mpv | null, video: unknown): void {
    const chosen = typeof video === "string" && /^\d+$/.test(video) ? video : typeof video === "number" ? String(video) : null;
    if (!chosen) return; // there was no picture before either
    let waited = 0;
    const timer = setInterval(() => {
        const mpv = current();
        waited += EVERY_MS;
        if (!mpv || waited > UP_TO_MS) return clearInterval(timer);
        // Before the new drawing is there, turning it on would fail and turn it off again
        if (mpv.getBackendInfo().sharedTexture) return;
        if (String(mpv.getRawProperty("vid")) !== "no") return;
        mpv.property("vid", chosen);
        clearInterval(timer);
    }, EVERY_MS);
    timer.unref?.();
}
