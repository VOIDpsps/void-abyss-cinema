// SPDX-License-Identifier: GPL-3.0-only
// Stremio's class names end in a hash that changes with each version, hence the partial matches.
const ROW = `html[data-void-wide] [class*="continue-watching-row"]`;
// Stremio's own floating menu (for its supporters) has the page for itself
const TOP = `html[data-void-top]:not([data-nav-style="minimalistic"]) [class*="main-nav-bars-container"]`;
const NAV = `${TOP} > [class*="vertical-nav-bar"]`;
// Titles stay on one line, and without "contain" a long one would widen its whole column in the grids
// of Discover and Library.
// (The holiday lights of Stremio sit where the menu goes, so they are hidden with it)
const TAB = `${NAV} > [class*="nav-tab-button"]`;

// Stremio only paints behind the menu once the banner of the board has gone by. Until then its buttons
// pass under the menu, one on top of the other: here the paint comes as soon as the page moves.
const BANNER = `html:not([data-nav-style="minimalistic"]) [class*="with-spotlight"]`;

export const LOOK_STYLE = `
@supports (timeline-scope: none) {
${BANNER}{timeline-scope:--void-board}
${BANNER} [class*="board-content-"]:has(> [class*="board-spotlight"]){scroll-timeline:--void-board block}
${BANNER}::after{transition:none!important;animation:void-menu-paint linear both;animation-timeline:--void-board;animation-range:0 4rem}
@keyframes void-menu-paint{from{opacity:0}to{opacity:1}}
}
@media (min-width: 641px) {
${ROW} [class*="meta-items-container"]{--items-per-row:5.3!important}
${ROW} [class*="poster-container"]{padding-top:56.25%!important}
${ROW} [class*="poster-image-layer"][data-void-cover]{background:var(--void-cover) center/cover no-repeat}
${ROW} [class*="poster-image-layer"][data-void-cover] > *{opacity:0!important}
${ROW} [class*="poster-image-layer"][data-void-cover]::before{content:"";position:absolute;inset:0;background:linear-gradient(20deg,rgba(0,0,0,.72),rgba(0,0,0,.12) 48%,transparent 70%)}
${ROW} [class*="poster-image-layer"][data-void-cover]::after{content:"";position:absolute;left:6%;bottom:17%;width:48%;height:40%;background:var(--void-logo) left bottom/contain no-repeat;filter:drop-shadow(0 1px 3px rgba(0,0,0,.6))}
}
@media (min-width: 641px) and (max-width: 1700px) { ${ROW} [class*="meta-items-container"]{--items-per-row:4.3!important} }
@media (min-width: 641px) and (max-width: 1200px) { ${ROW} [class*="meta-items-container"]{--items-per-row:3.3!important} }

html[data-void-info] [class*="title-bar-container"][data-void-info]{flex-direction:column;align-items:stretch;justify-content:center;gap:.15rem;contain:inline-size}
html[data-void-info] [class*="title-bar-container"][data-void-info] > [class*="title-label"]{flex:none;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
html[data-void-info] [class*="title-bar-container"][data-void-info]::after{content:attr(data-void-info);padding:0 .5rem;font-size:.85rem;line-height:1.2rem;font-weight:500;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-variant-numeric:tabular-nums;color:var(--foreground-color-secondary)}

@media (min-width: 900px) {
${TOP}{--vertical-nav-bar-size:0rem}
${TOP} > [class*="horizontal-nav-bar"] > [class*="logo-container"]{width:5.5rem}
${TOP} > [class*="horizontal-nav-bar"]::before,${TOP} > [class*="horizontal-nav-bar"]::after{display:none!important}
${TOP} > [class*="horizontal-nav-bar"] > [class*="search-bar"]{width:min(24rem,26vw);margin:0 1rem 0 auto}
${NAV}{top:0;bottom:auto;left:5.5rem;width:auto;height:var(--horizontal-nav-bar-size);flex-direction:row;align-items:stretch;gap:0;padding:0;overflow:visible}
${TAB}{position:relative;display:flex!important;flex:none;width:auto;height:100%;min-height:0;padding:0 1rem;border-radius:0;background:none!important;overflow:visible}
${TAB} > [class*="icon"]{display:none}
${TAB} > [class*="label"]{opacity:.72!important;padding:0;font-size:1rem;font-weight:600;color:var(--foreground-color-primary)!important}
${TAB}:hover > [class*="label"],${TAB}.selected > [class*="label"]{opacity:1!important}
${TAB}::after{content:"";position:absolute;left:1rem;right:1rem;bottom:1.25rem;height:3px;border-radius:2px;background:var(--accent-background-color);transform:scaleX(0)}
${TAB}.selected::after{transform:none}
}
@media (min-width: 900px) and (max-width: 1250px) {
${TAB} > [class*="icon"]{display:block;width:1.8rem;height:1.8rem;margin:0}
${TAB} > [class*="label"]{display:none}
${TAB}{padding:0 .8rem}
${TAB}::after{left:.8rem;right:.8rem}
}
@media (min-width: 900px) and (prefers-reduced-motion: no-preference) { ${TAB}::after{transition:transform .18s ease-out} }
`;
