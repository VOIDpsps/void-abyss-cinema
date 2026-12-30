// SPDX-License-Identifier: GPL-3.0-only
// Main process: saves the image of the year where the person says, or copies it.
import { app, clipboard, ClipboardItem, dialog, ipcMain, nativeImage, type BrowserWindow } from "electron";
import { writeFile } from "fs/promises";
import { join } from "path";

const MAX = 12 << 20;
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/** Only a real picture: the page cannot use this to write another kind of file. */
export function pngOf(raw: unknown): Buffer | null {
    if (!(raw instanceof Uint8Array) || raw.byteLength > MAX) return null;
    const data = Buffer.from(raw.buffer, raw.byteOffset, raw.byteLength);
    return data.subarray(0, 8).equals(PNG) ? data : null;
}

export function setupRecap(getWindow: () => BrowserWindow | null): void {
    ipcMain.handle("recap:image", async (event, how: unknown, year: unknown, raw: unknown): Promise<"copied" | "saved" | "cancelled" | "failed"> => {
        const win = getWindow();
        const data = pngOf(raw);
        const image = data && nativeImage.createFromBuffer(data);
        if (!win || event.senderFrame !== win.webContents.mainFrame || !image || image.isEmpty() || !Number.isInteger(year)) return "failed";
        // Written again from its pixels, so nothing else comes along
        if (how === "copy") {
            try {
                await clipboard.write([new ClipboardItem({ "image/png": new Blob([new Uint8Array(image.toPNG())], { type: "image/png" }) })]);
                return "copied";
            } catch {
                return "failed";
            }
        }
        const { canceled, filePath } = await dialog.showSaveDialog(win, {
            defaultPath: join(app.getPath("pictures"), `voids-abyss-cinema-${year}.png`),
            filters: [{ name: "PNG", extensions: ["png"] }],
        });
        if (canceled || !filePath) return "cancelled";
        try {
            await writeFile(/\.png$/i.test(filePath) ? filePath : `${filePath}.png`, image.toPNG());
            return "saved";
        } catch {
            return "failed";
        }
    });
}
