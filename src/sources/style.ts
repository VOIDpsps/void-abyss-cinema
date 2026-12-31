// SPDX-License-Identifier: GPL-3.0-only
// The rows stay where Stremio put them; their line of the grid is what puts them under the button of their quality. The groups by
// addon lose their box, so the rows of all the addons are in the same column. The colors are the ones of the theme.
const LIST = "[data-void-sources]";
const person = `url('data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M12 12a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9Zm0 2c-4.4 0-8 2.4-8 5.4V21h16v-1.6c0-3-3.6-5.4-8-5.4Z"/></svg>')`;
const arrow = `url('data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="m5 8 7 7 7-7" fill="none" stroke="black" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>')`;

export const SOURCES_STYLE = `
${LIST}{display:grid!important;grid-template-columns:minmax(0,1fr);gap:.375rem!important;reading-flow:grid-order;overflow:visible}
${LIST} > *,${LIST} > section > *{grid-column:1}
${LIST} > :not(section,.void-quality){justify-self:center}
${LIST} [data-void-first]{margin-top:3.625rem}
${LIST} > section{display:contents!important}
${LIST} > section > p{display:none!important}
${LIST} [data-void-closed]{display:none!important}
${LIST} > .void-quality{appearance:none;border:0;font:inherit;text-align:start;cursor:pointer;align-self:start;display:flex;align-items:center;gap:.625rem;height:3.25rem;padding:.5rem 1.125rem;border-radius:var(--border-radius);background:var(--surface-background-color);color:var(--foreground-color-primary)}
${LIST} [class*="stream-"]{scroll-margin:10rem 0 1rem}
${LIST} > .void-quality:hover{background:color-mix(in srgb,var(--foreground-color-primary) 14%,transparent)}
${LIST} > .void-quality:focus-visible{outline:2px solid var(--foreground-color-primary);outline-offset:2px}
/* The button of a long list stays at the top while its sources pass under it, until the last one leaves with it */
@media (min-width:801px){
${LIST} > .void-quality[aria-expanded="true"]{position:sticky;top:0;z-index:1;overflow:visible;container-type:scroll-state}
${LIST} > .void-quality[aria-expanded="true"]::before{content:"";position:absolute;inset:-.75rem 0 0;z-index:-1;border-radius:0 0 var(--border-radius) var(--border-radius);pointer-events:none}
@container scroll-state(stuck:top){.void-quality::before{background:linear-gradient(var(--surface-background-color),var(--surface-background-color)),var(--modal-background-color,#0f0d20);box-shadow:0 .5rem 1rem -.5rem rgba(0,0,0,.45)}}
}
.void-quality b{font-size:1rem;font-weight:700}
.void-quality .void-many{margin-inline-start:auto;font-size:.8125rem;text-align:end;opacity:.75}
.void-quality::after{content:"";flex:none;width:1rem;height:1rem;background:currentColor;mask:${arrow} center/contain no-repeat;transition:transform .15s}
.void-quality[aria-expanded="true"]::after{transform:rotate(180deg)}
.void-facts{order:-1;display:flex;flex-wrap:wrap;align-items:center;gap:.25rem .75rem;margin:.125rem 0;font-size:.8125rem;line-height:1.25rem;font-weight:600;color:var(--foreground-color-primary)}
:has(> .void-facts) > [class*="heading-"]{order:-2}
.void-facts .void-people::before{content:"";display:inline-block;width:.8rem;height:.8rem;margin-inline-end:.3rem;vertical-align:-.08rem;background:currentColor;mask:${person} center/contain no-repeat}
.void-facts .void-nobody{opacity:.55}
.void-facts .void-audio{flex-basis:100%;font-weight:500}
.void-facts .void-audio i{font-style:normal;opacity:.65}
.void-facts .void-mine{padding:0 .4rem;border-radius:4px;font-weight:700;background:var(--accent-background-color);color:var(--accent-foreground-color,#fff)}
.void-hdr,.void-sdr{flex:none;padding:0 .4rem;border-radius:4px;font-size:.6875rem;line-height:1.125rem;font-weight:800;letter-spacing:.02em}
.void-hdr{background:var(--action-background-color);color:var(--action-foreground-color)}
.void-sdr{box-shadow:inset 0 0 0 1px currentColor;opacity:.6}
.void-rest{font-size:.8125rem;line-height:1.25rem;opacity:.7;white-space:pre-line;overflow-wrap:anywhere;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;overflow:hidden}
:has(> .void-rest) > [class*="description-"]{display:none!important}
.void-hidden{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
@media (prefers-reduced-motion:reduce){.void-quality::after{transition:none}}
`;
