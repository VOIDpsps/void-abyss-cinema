// SPDX-License-Identifier: GPL-3.0-only
// The library as Stremio saves it on this PC, already synced with the other devices of the account.

export interface LibraryTitle { id: string; name: string; type: string; poster: string; lastWatched: number; total: number }

export function parseLibrary(raws: (string | null)[]): LibraryTitle[] {
    const out = new Map<string, LibraryTitle>();
    for (const raw of raws) {
        let items: any;
        try {
            items = JSON.parse(raw ?? "null")?.items;
        } catch { /* unreadable: as if it was empty */ }
        for (const i of Object.values<any>(items && typeof items === "object" ? items : {})) {
            if (typeof i?._id !== "string" || typeof i.name !== "string") continue;
            out.set(i._id, {
                id: i._id, name: i.name, type: String(i.type), poster: typeof i.poster === "string" ? i.poster : "",
                lastWatched: Date.parse(i.state?.lastWatched) || 0,
                total: Math.max(0, Number(i.state?.overallTimeWatched) || 0),
            });
        }
    }
    return [...out.values()];
}

export const libraryItems = (): LibraryTitle[] => parseLibrary([localStorage.getItem("library"), localStorage.getItem("library_recent")]);
