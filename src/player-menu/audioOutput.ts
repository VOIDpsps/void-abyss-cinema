// SPDX-License-Identifier: GPL-3.0-only
// Stremio's player can delay the audio and keeps a delay for each output (a TV, headphones...), but only shows the
// option when the app says which output is in use. Its own app does; this one now does too.

/** The name Windows gives to the output in use, or "Default" when it is not told. */
export async function outputName(devices: () => Promise<MediaDeviceInfo[]> = () => navigator.mediaDevices.enumerateDevices()): Promise<string> {
    const outputs = (await devices().catch(() => [])).filter((d) => d.kind === "audiooutput");
    const current = outputs.find((d) => d.deviceId === "default");
    // The one in use comes twice: as "Default - Headphones", in the language of the system, and by its name
    const same = current && outputs.find((d) => d !== current && d.deviceId !== "communications" && d.groupId === current.groupId && current.label.endsWith(d.label));
    return same?.label || current?.label || "Default";
}

let telling = false;
/** `tell` is called now, and again when the output changes. */
export function followAudioOutput(tell: (name: string) => void): void {
    const now = () => void outputName().then(tell);
    now();
    if (telling) return;
    telling = true;
    navigator.mediaDevices?.addEventListener("devicechange", now);
}
