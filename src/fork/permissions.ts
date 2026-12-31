// SPDX-License-Identifier: GPL-3.0-only
// Without an answer of ours, Electron says yes to everything that a page asks for. Nothing here uses the camera, the
// microphone, the place where the PC is or the devices connected to it, so neither the page nor a plugin gets them.
import type { Session } from "electron";
import { getLogger } from "../utils/logger";

const logger = getLogger("Permissions");
const DENIED = new Set(["media", "display-capture", "geolocation", "geolocation-approximate", "midi", "midiSysex", "hid", "serial", "usb", "nfc", "smart-card", "idle-detection"]);
export const isDenied = (permission: string): boolean => DENIED.has(permission);

export function denyWhatIsNotUsed(session: Session): void {
    // Only the requests: the check that comes before is also what lets the player know the name of the audio output
    session.setPermissionRequestHandler((_contents, permission, answer) => {
        const denied = isDenied(permission);
        if (denied) logger.info(`Refused to a page: ${permission}`);
        answer(!denied);
    });
    session.setDevicePermissionHandler(() => false);
}
