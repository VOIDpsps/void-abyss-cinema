// SPDX-License-Identifier: GPL-3.0-only
export const SWITCH = "--self-test";

/**
 * Whether the program was started for the self-test. Only the exact argument counts, and never together with
 * a link: a page can make the system open the app with a stremio:// address.
 */
export const selfTestAsked = (argv: readonly string[]): boolean =>
    argv.slice(1).includes(SWITCH) && !argv.some((arg) => /^["'\s]*stremio:/i.test(arg));
