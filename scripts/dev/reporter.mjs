// SPDX-License-Identifier: GPL-3.0-only
// One line of JSON for each test, so that check.js knows which were skipped and which files ran.
export default async function* (source) {
	for await (const { type, data } of source) {
		if ((type !== "test:pass" && type !== "test:fail") || data.nesting > 0) continue;
		yield `${JSON.stringify({ ok: type === "test:pass", name: data.name, file: data.file, skip: data.skip ?? null, why: data.details?.error?.cause?.message ?? data.details?.error?.message ?? null })}\n`;
	}
}
