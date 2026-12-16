#pragma once

// Generated from dashboard/index.html and dashboard/dashboard.css. Not compiled into the firmware.
constexpr char dashboardHtml[] PROGMEM = R"HTML(<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="Clover">
<meta name="apple-mobile-web-app-status-bar-style" content="default">
<link rel="apple-touch-icon" href="/icon.png">
<link rel="manifest" href="/app.webmanifest">
<meta id="theme-color" name="theme-color" content="#f3f8f4">
<title>Clover Nursery Companion</title>
<script>
const appearanceKey = 'nursery-appearance';
const darkPreference = matchMedia('(prefers-color-scheme: dark)');
function applyAppearance(value) {
  const preference = value === 'light' || value === 'dark' ? value : 'system';
  const dark = preference === 'dark' ||
    (preference === 'system' && darkPreference.matches);
  document.documentElement.dataset.appearance = preference;
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.getElementById('theme-color').content = dark ? '#121913' : '#f3f8f4';
}
let savedAppearance;
try {
  savedAppearance = localStorage.getItem(appearanceKey);
} catch { /* Use the system preference. */ }
applyAppearance(savedAppearance);
darkPreference.addEventListener('change', () => applyAppearance(document.documentElement.dataset.appearance));
</script>
<style>/*! tailwindcss v4.1.18 | MIT License | https://tailwindcss.com */
@layer properties{@supports (((-webkit-hyphens:none)) and (not (margin-trim:inline))) or ((-moz-orient:inline) and (not (color:rgb(from red r g b)))){*,:before,:after,::backdrop{--tw-rotate-x:initial;--tw-rotate-y:initial;--tw-rotate-z:initial;--tw-skew-x:initial;--tw-skew-y:initial;--tw-blur:initial;--tw-brightness:initial;--tw-contrast:initial;--tw-grayscale:initial;--tw-hue-rotate:initial;--tw-invert:initial;--tw-opacity:initial;--tw-saturate:initial;--tw-sepia:initial;--tw-drop-shadow:initial;--tw-drop-shadow-color:initial;--tw-drop-shadow-alpha:100%;--tw-drop-shadow-size:initial}}}@layer theme{:root,:host{--spacing:.25rem}}@layer utilities{.visible{visibility:visible}.sr-only{clip-path:inset(50%);white-space:nowrap;border-width:0;width:1px;height:1px;margin:-1px;padding:0;position:absolute;overflow:hidden}.block{display:block}.flex{display:flex}.grid{display:grid}.hidden{display:none}.transform{transform:var(--tw-rotate-x,)var(--tw-rotate-y,)var(--tw-rotate-z,)var(--tw-skew-x,)var(--tw-skew-y,)}.grid-cols-2{grid-template-columns:repeat(2,minmax(0,1fr))}.grid-cols-4{grid-template-columns:repeat(4,minmax(0,1fr))}.items-center{align-items:center}.justify-between{justify-content:space-between}.filter{filter:var(--tw-blur,)var(--tw-brightness,)var(--tw-contrast,)var(--tw-grayscale,)var(--tw-hue-rotate,)var(--tw-invert,)var(--tw-saturate,)var(--tw-sepia,)var(--tw-drop-shadow,)}}:root{color:var(--ink);background:var(--bg);color-scheme:light;--bg:#f3f8f4;--ink:#0f2b18;--muted:#466351;--line:#d1e3d9;--paper:#fffdff;--primary:#005a26;--button:#07612c;--button-hover:#004a1e;--on-button:#fff;--accent:#ddeee3;--rose:#f5e6ef;--panel:#d8efdc;--panel-end:#f8e9f2;--flower:#2b7d4c;--reading:#fffafc9c;--focus:#0d874a;--good:#38644e;--error:#842f50;--serif:"Iowan Old Style","Palatino Linotype",Georgia,serif;font:16px/1.45 system-ui,sans-serif}:root[data-theme=dark]{color-scheme:dark;--bg:#121913;--ink:#efe4ec;--muted:#aac4b4;--line:#2b4836;--paper:#172419;--primary:#aad9b9;--button:#8dcea5;--button-hover:#abe2c0;--on-button:#082912;--accent:#1b3b26;--rose:#442b3d;--panel:#183320;--panel-end:#1c3029;--flower:#6fb88f;--reading:#1220187d;--focus:#69c58d;--good:#b6dec6;--error:#ffb2c8}:root{scrollbar-gutter:stable}:root:has(dialog[open]){overflow:hidden}:root{--motion-ease:cubic-bezier(.32,0,.2,1);--motion-settle:cubic-bezier(.22,.8,.28,1);--motion-quick:.18s;--motion-panel:.3s;--motion-gentle:.52s}*{box-sizing:border-box}body,h1,h2,h3,p,dl,dd{margin:0}[hidden]{display:none!important}button,input{font:inherit}button,summary{-webkit-tap-highlight-color:transparent}:is(button,input,summary,select,textarea,a):focus-visible{outline:2px solid var(--focus);outline-offset:3px}.shell{width:min(100% - 2rem,49rem);margin:auto;padding:1.1rem 0 3rem}.mast{justify-content:space-between;align-items:center;gap:.55rem;margin-bottom:1.25rem;display:flex}.mast-actions,.family-actions{flex-wrap:wrap;align-items:center;gap:.35rem;display:flex}.mast-actions{flex-wrap:nowrap}.brand{font:normal clamp(1.08rem,4.25vw,1.4rem)/1.05 var(--serif);letter-spacing:-.028em;text-wrap:balance;align-items:center;gap:.53rem;display:flex}.mark,.icon-pad{border-radius:.8rem;flex:none;place-items:center;display:grid}.mark{background:var(--button);width:2.2rem;height:2.2rem;color:var(--on-button)}.icon{vertical-align:middle;flex:none;width:1.25rem;height:1.25rem}.sr-only{clip-path:inset(50%);white-space:nowrap;width:1px;height:1px;position:absolute;overflow:hidden}.icon-button{border:1px solid var(--line);background:var(--paper);width:44px;height:44px;color:var(--primary);cursor:pointer;border-radius:.75rem;flex:none;place-items:center;padding:0;display:grid;position:relative}.icon-button:hover{background:var(--accent)}#settings-open[data-state=offline]:after{content:"";background:var(--error);border-radius:50%;width:.4rem;height:.4rem;position:absolute;top:.38rem;right:.38rem}.hero{border:1px solid var(--line);background:linear-gradient(125deg,var(--panel),var(--panel-end));border-radius:1.5rem;padding:.85rem;box-shadow:0 10px 36px #003f230d}.environment{grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:clamp(.45rem,3vw,1.5rem);display:grid}.readings{grid-template-columns:repeat(2,minmax(0,1fr));gap:.48rem;max-width:36rem;display:grid}.reading{border:1px solid var(--line);background:var(--reading);border-radius:.82rem;min-width:0;padding:.45rem clamp(.32rem,1.8vw,.8rem)}.reading dt{color:var(--muted);align-items:center;gap:.24rem;font-size:clamp(.68rem,2vw,.8rem);font-weight:550;display:flex}.reading dt .icon{width:.86rem;height:.86rem}.reading dd{font:normal clamp(1.18rem,5vw,1.85rem)/1.12 var(--serif);font-variant-numeric:tabular-nums;letter-spacing:-.04em;white-space:nowrap;margin-bottom:.12rem}.sensor-note{color:var(--muted);margin-top:.45rem;font-size:.77rem}.sensor-note:empty{display:none}h2{font:400 clamp(1.85rem,5vw,2.55rem)/1.05 var(--serif);letter-spacing:-.04em;margin-bottom:.7rem}.entries{gap:.58rem;margin-bottom:.75rem;display:grid}.entry{border:1px solid var(--line);background:var(--paper);border-radius:1.05rem;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;gap:.6rem;padding:.72rem;display:grid;box-shadow:0 4px 14px #003f2308}.icon-pad{background:var(--accent);width:2.3rem;height:2.3rem;color:var(--primary)}.diaper .icon-pad{background:var(--rose)}.entry h2{color:var(--muted);letter-spacing:normal;margin:0;font:650 .73rem/1.45 system-ui,sans-serif}.age{font:normal clamp(1.28rem,4.9vw,1.85rem)/1.05 var(--serif);letter-spacing:-.04em;padding:.14rem 0}.event-meta{color:var(--muted);font-size:.71rem;line-height:1.32}.event-meta:empty{display:none}.entry-summary{min-width:0;position:relative}.entry-jump{color:inherit;background:0 0;border:0;align-items:center;gap:.22rem;padding:0;display:inline-flex}.entry-jump:enabled{color:var(--primary);cursor:pointer}.entry-jump:enabled:after{content:"";border-radius:.45rem;position:absolute;inset:-.25rem 0}.entry-jump:enabled:hover{text-decoration:underline}.entry-jump .icon{width:.72rem;height:.72rem;rotate:-90deg}.entry-jump:disabled .icon{display:none}#feed-timer-summary{font-variant-numeric:tabular-nums}.action{background:var(--button);min-height:44px;color:var(--on-button);white-space:nowrap;cursor:pointer;border:1px solid #0000;border-radius:.68rem;justify-content:center;align-items:center;gap:.23rem;padding:.45rem .65rem;font-size:.78rem;font-weight:650;transition:background .16s;display:inline-flex}.action .icon{width:.94rem;height:.94rem}.action:not(:disabled):not([aria-disabled=true]):hover{background:var(--button-hover)}.action:disabled,.action[aria-disabled=true]{opacity:.66;cursor:default}.action[data-state=saved]{background:#3e644f}.action .success,.action[data-state=saved] .plus,.action[data-state=saving] .plus{display:none}.action[data-state=saved] .success{animation:appear .25s var(--motion-ease)both;display:block}.entry[data-saved=true]{animation:confirm .84s var(--motion-ease)}@keyframes appear{0%{opacity:0;transform:scale(.65)}to{opacity:1;transform:scale(1)}}@keyframes confirm{0%,to{box-shadow:0 4px 15px #16331709}32%{box-shadow:0 0 0 3px #6da57257}}.feedback{color:var(--muted);font-size:.78rem}.feedback[data-tone=success]{color:var(--good)}.feedback[data-tone=error]{color:var(--error)}.receipt{justify-content:space-between;align-items:center;gap:.75rem;display:flex}.receipt:has(.feedback:not(:empty)){margin-top:.48rem}.pending-sync{flex-wrap:wrap;justify-content:space-between;align-items:center;gap:.4rem .75rem;margin-top:.48rem;display:flex}.pending-review{flex:0 0 100%;min-width:0}.pending-review summary{min-height:44px;color:var(--primary);cursor:pointer;align-content:center;font-size:.8rem;font-weight:650}.pending-review .timeline{margin:.1rem 0 .45rem}.pending-review .event-open{grid-template-columns:minmax(0,1fr) auto;min-height:44px}.pending-review .event-chevron{rotate:-90deg}.today-card{border:1px solid var(--line);background:var(--paper);border-radius:1.05rem;padding:.15rem .8rem;box-shadow:0 4px 14px #003f2308}.journal-heading{justify-content:space-between;align-items:center;gap:.55rem;margin:.1rem 0 .62rem;display:flex}.journal-heading h2{margin:0}.export-link{border:1px solid var(--line);min-height:44px;color:var(--primary);border-radius:.65rem;align-items:center;padding:.3rem .65rem;font-size:.79rem;font-weight:650;text-decoration:none;display:inline-flex}.day-nav{border:1px solid var(--line);background:var(--paper);border-radius:.9rem;grid-template-columns:auto minmax(0,1fr) auto;align-items:stretch;gap:.35rem;margin-bottom:.55rem;padding:.25rem;display:grid}.day-nav button{border:0}.day-nav .day-arrow{background:0 0;place-items:center;width:44px;padding:0;display:grid}.day-arrow:disabled{opacity:.35;cursor:default}.day-arrow:hover:not(:disabled),.day-nav .date-trigger:hover,.day-nav .date-trigger[aria-expanded=true]{background:var(--accent)}.day-nav .date-trigger{text-align:left;background:0 0;justify-content:center;align-items:center;gap:.48rem;display:flex}.day-nav[data-rolling=true] .day-arrow{visibility:hidden}.date-trigger .icon{width:1.05rem;height:1.05rem}.date-name{color:var(--ink);font-size:.92rem;display:block}.date-caption{color:var(--muted);font-size:.69rem;font-weight:500;display:block}.timeline{gap:.45rem;margin:.7rem 0 0;padding:0;list-style:none;display:grid}.timeline li{border:1px solid var(--line);background:var(--paper);border-radius:.85rem;min-width:0;font-size:.86rem}.event-open{width:100%;min-height:57px;color:var(--ink);text-align:left;font:inherit;cursor:pointer;background:0 0;border:0;border-radius:.82rem;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;gap:.58rem;padding:.45rem .6rem;display:grid}.event-open:hover{background:var(--reading)}.event-open .icon-pad{border-radius:.65rem;width:2rem;height:2rem}.event-open .icon-pad .icon{width:1.05rem;height:1.05rem}.event-copy{min-width:0}.event-copy strong{font-weight:650;display:block}.event-line{color:var(--muted);overflow-wrap:anywhere;font-size:.74rem;display:block}.event-line time{white-space:nowrap}.event-chevron{width:.95rem;height:.95rem;color:var(--muted)}.event-open[aria-expanded=true] .event-chevron{rotate:180deg}.event-details{border-top:1px solid var(--line);color:var(--muted);overflow-wrap:anywhere;margin:0 .65rem .45rem 3.18rem;padding-top:.4rem;font-size:.8rem}.event-details .notes{white-space:pre-wrap;margin:.14rem 0}.event-details .text-button{padding-inline:.08rem}.journal-actions{flex-wrap:wrap;gap:.3rem 1rem;display:flex}.journal-actions .journal-delete{color:var(--error)}.journal-add{border:0;margin:0;padding-top:.2rem}.journal-add summary{min-height:44px;color:var(--primary);cursor:pointer;align-content:center;font-size:.8rem;font-weight:650}.journal-feedback{color:var(--good);padding:.2rem .25rem;font-size:.8rem}.journal-feedback:empty{padding:0}.today-note{color:var(--muted);padding:.7rem 0;font-size:.83rem}.today-note:empty{display:none}.earlier{color:var(--primary);cursor:pointer;background:0 0;border:0;border-radius:.6rem;min-height:44px;padding:0 .15rem;font-size:.8rem;font-weight:650}.earlier:hover{text-decoration:underline}.journal-empty{border:1px solid var(--line);background:var(--paper);border-radius:.95rem;padding:.25rem .9rem}.journal-empty:has(.today-note:empty){display:none}.history-tools{border:1px solid var(--line);background:var(--paper);border-radius:.85rem;grid-template-columns:minmax(0,1fr) auto;align-items:end;gap:.6rem;padding:.6rem;display:grid}.history-tools input{min-width:0;max-width:100%;display:block}#last-24-hours{text-align:left;grid-column:1/-1}.journal-totals{white-space:pre-line;color:var(--muted);padding:.22rem .25rem 0;font-size:.78rem}.journal-totals:empty{display:none}.journal-toolbar{flex-wrap:wrap;justify-content:space-between;align-items:flex-start;gap:.12rem .65rem;margin:.55rem 0 .3rem;display:flex}.journal-filters{background:var(--accent);border-radius:.8rem;flex-wrap:wrap;gap:.25rem;padding:.2rem;display:flex}.journal-filters .pill{background:0 0;border-color:#0000;padding-inline:.8rem}.journal-filters .pill:hover:not(:disabled):not([aria-pressed=true]){background:var(--paper)}.journal-filters .pill[aria-pressed=true]{background:var(--button);color:var(--on-button);border-color:var(--button)}.journal-filters .pill:disabled{opacity:.6;cursor:default}.pill,.text-button{border:1px solid var(--line);min-height:44px;color:var(--primary);background:var(--paper);cursor:pointer;border-radius:.65rem;padding:.3rem .6rem;font-size:.78rem;font-weight:650}.text-button{background:0 0;border-color:#0000}.pill:hover,.text-button:hover,.export-link:hover{background:var(--accent)}.trend-card{margin-top:.85rem}.trend-card summary{padding-inline:.12rem}.trend-content{gap:.6rem;padding:.7rem;display:grid}.chart{border:1px solid var(--line);background:var(--paper);border-radius:.8rem;min-width:0;padding:.65rem}.chart h3{font:400 1.2rem var(--serif)}.chart svg{width:100%;height:auto;color:var(--primary);margin:.28rem 0;display:block}.chart svg path{fill:none;stroke:currentColor;stroke-width:1.5px;vector-effect:non-scaling-stroke}.chart svg line{stroke:var(--line);vector-effect:non-scaling-stroke}.chart small,.chart-range{color:var(--muted);font-size:.74rem}.chart-range{justify-content:space-between;display:flex}.trend-readout{color:var(--muted);flex-wrap:wrap;grid-column:1/-1;justify-content:space-between;align-items:baseline;gap:.3rem .65rem;font-size:.79rem;display:flex}.trend-nav{flex-wrap:wrap;gap:.35rem;display:flex}.trend-nav .pill[aria-disabled=true]{opacity:.55;cursor:default;background:var(--paper)}.trend-coverage{color:var(--muted);grid-column:1/-1;font-size:.76rem}.chart svg .chart-gaps{fill:var(--primary);fill-opacity:.13;stroke:none}.trend-windows{flex-wrap:wrap;gap:.35rem;padding:0 .7rem .25rem;display:flex}.trend-windows .pill[aria-pressed=true]{background:var(--button);color:var(--on-button);border-color:#0000}.trend-export{margin:0 .7rem .5rem}#trend-reading{color:var(--ink);font-weight:650}.trend-plot{cursor:crosshair;border-radius:.4rem}.trend-plot:focus-visible{outline:2px solid var(--focus);outline-offset:2px}.trend-plot svg .chart-cursor{stroke:var(--primary);stroke-dasharray:3 2}.trend-plot svg circle{fill:var(--primary);stroke:var(--paper);stroke-width:1.5px}details{border-top:1px solid var(--line);margin-top:.85rem;padding-top:.38rem}summary{cursor:pointer;min-height:44px;color:var(--primary);padding:.65rem .02rem;font-size:.86rem;font-weight:650}form{gap:.65rem;max-width:28rem;display:grid}form button{justify-self:start}form p{color:var(--muted);font-size:.84rem}label{color:var(--muted);gap:.2rem;font-size:.85rem;display:grid}input{width:100%;min-height:44px;color:var(--ink);background:var(--paper);border:1px solid #adccb6;border-radius:.5rem;padding:.45rem .65rem;font-size:1rem}dialog{border:1px solid var(--line);background:var(--paper);width:min(100% - 1.5rem,28rem);max-height:calc(100dvh - 1.5rem);color:var(--ink);overscroll-behavior:contain;border-radius:1.3rem;padding:1.15rem;scroll-padding-block:3.6rem 4.2rem;box-shadow:0 18px 70px #0e2f1548}dialog[open]{opacity:1;transition:opacity var(--sheet-time,.34s)var(--motion-ease),translate var(--sheet-time,.38s)var(--motion-settle),scale var(--sheet-time,.38s)var(--motion-settle);translate:0;scale:1}dialog[open]::backdrop{opacity:1;-webkit-backdrop-filter:blur(3px);backdrop-filter:blur(3px);transition:opacity var(--sheet-time,.38s)var(--motion-ease);background:#08180e93}dialog[open][data-dismissing]{opacity:0;transition-duration:.24s;transition-timing-function:var(--motion-ease);translate:0 .6rem;scale:.985}dialog[open][data-dismissing]::backdrop{opacity:0;transition-duration:.26s}@starting-style{dialog[open]{opacity:0;translate:0 1.1rem;scale:.97}dialog[open]::backdrop{opacity:0}}dialog h2{margin-bottom:.1rem}dialog form{gap:.8rem}fieldset{border:0;gap:.8rem;min-width:0;margin:0;padding:0;display:grid}textarea,select{font:inherit;border:1px solid var(--line);width:100%;min-height:44px;color:var(--ink);background:var(--paper);border-radius:.5rem;padding:.45rem .65rem;font-size:1rem}textarea{resize:vertical;min-height:4.4rem}#entry-title{z-index:1;border-bottom:1px solid var(--line);background:var(--paper);margin:-1.15rem -1.15rem 0;padding:.8rem 1.15rem .55rem;position:sticky;top:-1.15rem}.device-rows{font-size:.8rem}#reset-confirm{white-space:normal;max-width:100%}#reset-dialog form p{line-height:1.45}.reset-step{font-size:.75rem;font-weight:650}.pending-transfer{margin-top:.65rem}.pending-transfer .journal-actions{gap:.35rem}.firsts-list{gap:.55rem;margin-top:.45rem;padding:0;list-style:none;display:grid}.firsts-list li{background:var(--paper);border:1px solid var(--line);border-radius:.7rem;padding:.6rem .7rem}.dedication .dedication-action{isolation:isolate;border-radius:.9rem;justify-self:center;place-items:center;max-width:100%;min-height:52px;padding:.65rem clamp(.75rem,6vw,1.5rem);font-size:.86rem;display:grid;position:relative;overflow:hidden}.dedication-floral{width:100%;height:100%;color:inherit;opacity:.24;pointer-events:none;position:absolute;inset:0}.dedication-label,.dedication-check{grid-area:1/1;position:relative}.dedication-label{transition:opacity .2s var(--motion-ease)}.dedication-check{opacity:0;width:1.5rem;height:1.5rem}.dedication-action[data-confirmed=true] .dedication-label{opacity:0}.dedication-action:after{content:"";pointer-events:none;background:linear-gradient(108deg,#0000 35%,#fff6 50%,#0000 65%);position:absolute;inset:0;transform:translate(-110%)}.dedication-action[data-confirmed=true]:after{animation:dedication-shimmer .88s .15s var(--motion-ease)both}.dedication-action[data-confirmed=true] .dedication-check{opacity:1;animation:appear .34s var(--motion-ease)both}.dedication-action[data-confirmed=true] .dedication-check path{stroke-dasharray:24;animation:dedication-draw .44s var(--motion-ease)both}@keyframes dedication-shimmer{0%{transform:translate(-110%)}to{transform:translate(110%)}}@keyframes dedication-draw{0%{stroke-dashoffset:24px}to{stroke-dashoffset:0}}.device-rows div{grid-template-columns:minmax(0,2fr) minmax(0,3fr);gap:.55rem;padding:.38rem 0;display:grid}.device-rows div+div{border-top:1px solid var(--line)}.device-rows dt,.device-help{color:var(--muted)}.device-rows dd{text-align:right;overflow-wrap:anywhere}.storage-free{margin:.22rem 0;font-size:.9rem;font-weight:650}.device-help{margin-top:.36rem;font-size:.78rem}.device-help:empty{display:none}#device-meter{appearance:none;background:var(--accent);border:0;border-radius:2rem;width:100%;height:.42rem;display:block;overflow:hidden}#device-meter::-webkit-progress-bar{background:var(--accent)}#device-meter::-moz-progress-bar{background:var(--focus)}#configure-wifi{margin-top:.3rem}#device-local-link{color:var(--primary);text-underline-offset:.16em;text-decoration-thickness:1px}#device-qr{margin-top:.35rem}#export-csv{margin-top:.5rem}.form-actions{z-index:1;padding:.68rem 1.15rem max(.8rem,env(safe-area-inset-bottom));border-top:1px solid var(--line);background:var(--paper);flex-wrap:wrap;justify-content:flex-end;gap:.55rem;margin:0 -1.15rem -1.15rem;display:flex;position:sticky;bottom:-1.15rem}.form-actions .action{padding-inline:.85rem}.secondary{border-color:var(--line);color:var(--primary);background:0 0}.secondary:not(:disabled):not([aria-disabled=true]):hover{background:var(--accent)}.form-error{color:var(--error);font-size:.8rem}.form-error:empty{display:none}.note-count{text-align:right;color:var(--muted);font-size:.73rem}.danger{color:#fff;background:#8b3252}.danger:not(:disabled):not([aria-disabled=true]):hover{background:#70253f}#delete-summary{color:var(--ink);font-size:.9rem;font-weight:650}.choices{gap:.35rem;display:flex}.choices label{text-align:center;background:var(--accent);border:1px solid var(--line);min-width:0;min-height:48px;color:var(--primary);cursor:pointer;border-radius:.65rem;flex:1;justify-content:center;align-items:center;padding:.32rem .2rem;font-size:clamp(.69rem,2.7vw,.84rem);font-weight:650;line-height:1.18;display:flex;position:relative}.choices input{opacity:0;width:1px;height:1px;min-height:0;padding:0;position:absolute}.choices label:has(input:checked){background:var(--button);border-color:var(--button);color:var(--on-button)}.choices label:has(input:focus-visible){outline:2px solid var(--focus);outline-offset:2px}#more-details{margin:0;padding-top:.14rem}#more-details label{margin-top:.35rem}#when-toggle{justify-self:start}.feed-timer{border:1px solid var(--line);background:var(--accent);border-radius:.8rem;gap:.28rem;padding:.65rem;display:grid}.timer-heading,.timer-actions{flex-wrap:wrap;justify-content:space-between;align-items:center;gap:.35rem;display:flex}.timer-heading strong{font-size:.83rem}.timer-clock{color:var(--primary);font:400 1.35rem/1.1 var(--serif);font-variant-numeric:tabular-nums}.timer-actions{justify-content:flex-start}.timer-actions .text-button{font-size:.73rem}#feed-timer-note:empty{display:none}:is(input,textarea,select){border-color:var(--line)}#stool-details{margin:0;padding:0}#stool-details .stool-fields{gap:.55rem;padding-bottom:.4rem}.repeat-bottle{text-align:left;background:var(--accent);flex-wrap:wrap;justify-content:space-between;align-items:center;gap:.15rem .6rem;width:100%;padding:.42rem .65rem;display:flex}.repeat-bottle small{color:var(--muted);overflow-wrap:anywhere;font-size:.74rem;font-weight:500}#entry-form,#entry-fields{grid-template-columns:minmax(0,1fr)}#entry-form:focus{outline:none}:is(#entry-time,#entry-journal-time){appearance:none;min-width:0;max-width:100%;display:block}:is(#entry-time,#entry-journal-time)::-webkit-date-and-time-value{text-align:left}@media (min-width:470px){.stool-fields{grid-template-columns:repeat(2,minmax(0,1fr))}.stool-fields .stool-color{grid-column:1/-1}}@keyframes sheet-in{0%{opacity:0;translate:0 .3rem}to{opacity:1;translate:none}}@media (max-width:540px){dialog{margin:auto auto max(.6rem,env(safe-area-inset-bottom));max-height:calc(100dvh - max(.6rem,env(safe-area-inset-bottom)) - max(.8rem,env(safe-area-inset-top)))}}@media (max-width:350px){.shell{width:calc(100% - 1.25rem)}.entry{gap:.4rem;padding:.56rem}.entry .icon-pad{width:1.95rem;height:1.95rem}.action{padding-inline:.45rem}.entry .action .icon,.entry .action[data-state=saved] .success{display:none}}@media (min-width:640px){.shell{padding-top:1.75rem}.mast{margin-bottom:1.55rem}.hero{padding:1.2rem}.readings{gap:.65rem}.entries{grid-template-columns:1fr 1fr;gap:.9rem}.entry{gap:.75rem;padding:.9rem}.icon-pad{width:2.6rem;height:2.6rem}.action{padding-inline:.7rem}.trend-content{grid-template-columns:1fr 1fr}.day-nav .day-arrow{width:52px}}:is(.action,.icon-button,.pill,.text-button,.export-link,summary,.event-open,.revisit,.choices label,#medals button,.profile-choices button){transition:background-color var(--motion-quick)var(--motion-ease),border-color var(--motion-quick)var(--motion-ease),box-shadow var(--motion-quick)var(--motion-ease),color var(--motion-quick)var(--motion-ease),scale var(--motion-quick)var(--motion-settle)}@media (hover:hover){.entry-jump:enabled:hover:after{box-shadow:0 0 0 5px var(--reading)}}:is(.action,.pill,.icon-button,.revisit,.choices label,#medals button,.profile-choices button):active:not(:disabled):not([aria-disabled=true]){scale:.97}.today-card>summary,:is(#more-details,#stool-details,.pending-transfer,.pending-review,.journal-add)>summary{justify-content:space-between;align-items:center;gap:.65rem;list-style:none;display:flex}:is(.today-card,#more-details,#stool-details,.pending-transfer,.pending-review,.journal-add)>summary::-webkit-details-marker{display:none}:is(.today-card,#more-details,#stool-details,.pending-transfer,.pending-review,.journal-add)>summary:after{content:"";width:.42rem;height:.42rem;transition:rotate var(--motion-quick)var(--motion-ease);border:1.5px solid;border-width:0 1.5px 1.5px 0;flex:none;margin-right:.2rem;rotate:45deg}:is(.today-card,#more-details,#stool-details,.pending-transfer,.pending-review,.journal-add)[open]>summary:after{rotate:225deg}.today-card{padding:.12rem .9rem}.today-card>summary{min-height:50px;color:var(--ink);font-size:.91rem}.today-card>summary:after{color:var(--primary)}.today-card[open]{padding-bottom:.62rem}#timeline:not(:empty){border:1px solid var(--line);background:var(--paper);border-radius:.95rem;gap:0}#timeline>li{background:0 0;border:0;border-radius:0}#timeline>li+li{border-top:1px solid var(--line)}#timeline .event-open{grid-template-columns:auto minmax(0,1fr) auto auto;min-height:61px;padding:.52rem .66rem}.event-open[aria-expanded=true]{background:var(--reading)}.event-chevron{transition:rotate var(--motion-quick)var(--motion-ease)}.event-time{color:var(--muted);font-variant-numeric:tabular-nums;white-space:nowrap;font-size:.72rem}#timeline .event-details{margin:0 .7rem .55rem 3.25rem}.event-time-dated{white-space:normal;text-align:right;max-width:18ch}.event-line:empty{display:none}#entry-when,#entry-journal-when,#fullness-field,.stool-fields>div{gap:.2rem;display:grid}dialog :is(input,textarea,select):focus{border-color:var(--focus)}#entry-time-hint{font-size:.77rem}@media (max-width:355px){#timeline .event-open{grid-template-columns:auto minmax(0,1fr) auto;gap:.12rem .5rem}#timeline .icon-pad{grid-row:span 2}#timeline .event-time{text-align:left;grid-area:1/2;max-width:none}#timeline .event-copy{grid-area:2/2}#timeline .event-chevron{grid-area:1/3/span 2}}@media (min-width:640px){#timeline .event-open{padding-inline:.85rem}#timeline .event-details{margin-left:3.45rem}}@media (prefers-reduced-motion:reduce){*,:before,:after,dialog::backdrop{transition:none!important;animation:none!important}details::details-content{transition:none!important}}.shell{width:min(100% - 2rem,63rem);padding-block:1rem calc(6rem + env(safe-area-inset-bottom))}.mast{margin:0 0 1.15rem}.brand{gap:.6rem;font-size:clamp(1.03rem,4.1vw,1.4rem)}.mark{border-radius:50%}.mast .icon-button{background:0 0;border-radius:50%}.mast .icon-button:hover{background:var(--accent)}.app-view{min-width:0}.app-view[data-entering]>*{animation:view-enter var(--motion-gentle)var(--motion-settle)backwards}.app-view[data-entering]>:nth-child(2){animation-delay:50ms}.app-view[data-entering]>:nth-child(3){animation-delay:.1s}.app-view[data-entering]>:nth-child(4){animation-delay:.15s}.app-view[data-entering]>:nth-child(5){animation-delay:.2s}.app-view[data-entering]>:nth-child(n+6){animation-delay:.25s}@keyframes view-enter{0%{opacity:0;translate:0 .6rem}}.app-view>:is(.screen-title,#journal-area){margin-top:.45rem}.screen-title{font:400 clamp(2.4rem,8.8vw,4.5rem)/.98 var(--serif);letter-spacing:-.06em;text-wrap:balance}.screen-title:focus{outline:none}.app-nav{z-index:4;padding:.4rem max(1rem,env(safe-area-inset-right))calc(.35rem + env(safe-area-inset-bottom))max(1rem,env(safe-area-inset-left));border-top:1px solid var(--line);background:var(--paper);position:fixed;inset:auto 0 0}@supports (color:color-mix(in lab, red, red)){.app-nav{background:color-mix(in srgb,var(--paper)84%,transparent)}}.app-nav{-webkit-backdrop-filter:blur(18px)saturate(1.4);backdrop-filter:blur(18px)saturate(1.4);box-shadow:0 -8px 28px #00000008}.nav-links{gap:.25rem;max-width:34rem;margin-inline:auto;position:relative}.nav-links:before{content:"";background:var(--accent);width:calc(25% - .1875rem);translate:calc(var(--tab,0)*(100% + .25rem))0;transition:translate var(--motion-gentle)var(--motion-settle);inset-block:0;border-radius:.75rem;position:absolute;left:0}.nav-links a{transition:color var(--motion-panel)var(--motion-ease);min-width:calc(var(--spacing)*0);min-height:50px;color:var(--muted);border-radius:.75rem;flex-direction:column;justify-content:center;align-items:center;gap:.22rem;font-size:.72rem;font-weight:650;text-decoration-line:none;display:flex;position:relative}.nav-links a:not([aria-current]):hover{background:var(--accent)}@supports (color:color-mix(in lab, red, red)){.nav-links a:not([aria-current]):hover{background:color-mix(in srgb,var(--accent)45%,transparent)}}.nav-links [aria-current=page]{color:var(--primary)}.nav-links .icon{fill:none;stroke:currentColor;stroke-width:1.65px;stroke-linecap:round;stroke-linejoin:round}.nav-links [aria-current=page] .icon{stroke-width:2px}.welcome{--welcome-start:#042506;--welcome-end:#155027;isolation:isolate;background:radial-gradient(ellipse at 95% 18%,#4aa07c4a,transparent 54%),linear-gradient(125deg,var(--welcome-start),var(--welcome-end));color:#fff4fb;border-radius:1.7rem;padding:clamp(1.25rem,4.5vw,2.5rem);position:relative;overflow:hidden}:root[data-theme=dark] .welcome{--welcome-start:#092111;--welcome-end:#173820}.welcome .screen-title{max-width:11ch;position:relative}.day-label{color:#c2e5d1;margin-bottom:.52rem;font-size:.78rem;font-weight:620}.welcome .environment{margin-top:1.25rem;display:block}.welcome .readings{grid-template-columns:repeat(2,minmax(0,1fr));gap:.45rem;width:fit-content}.welcome .reading{background:#01210855;border-color:#fff3;border-radius:.65rem;padding:.42rem .64rem}.welcome .reading dt{color:#d2e8da}.welcome .reading dd{margin-top:.12rem;font-size:clamp(1.22rem,4vw,1.65rem)}.welcome .sensor-note{color:#d2e8da;max-width:35ch}.hero{box-shadow:none;background:0 0;border:0;margin-top:.8rem;padding:0}.entries{grid-template-columns:repeat(2,minmax(0,1fr));gap:.65rem;margin-bottom:0}.entry{border-radius:1.14rem;grid-template-columns:minmax(0,1fr);align-content:start;gap:.56rem;height:100%;padding:clamp(.65rem,2.8vw,1.2rem);box-shadow:0 4px 15px #16331709}.entry .icon-pad{border-radius:50%;width:2.35rem;height:2.35rem}.entry .entry-summary,.entry #feed-timer-summary{min-width:0}.entry h2{color:var(--ink);font-size:.76rem}.entry .age{font-size:clamp(1.18rem,4.9vw,2.15rem)}.entry .event-meta{overflow-wrap:anywhere;min-height:1.05em}.entry .action{white-space:normal;text-align:center;align-self:end;width:100%;padding:.36rem .18rem;font-size:.81rem}.entry .action .icon{display:block}.entry .action .success,.entry .action[data-state=saved] .plus,.entry .action[data-state=saving] .plus{display:none}.entry .action[data-state=saved] .success{display:block}.entry.diaper .action:not([data-state=saved]){background:var(--rose);color:var(--ink)}.entry.diaper .action:not([data-state=saved]):hover{background:var(--accent)}.hero :is(.receipt,.pending-sync){border-radius:.9rem}.hero .receipt:has(.feedback:not(:empty)),.hero .pending-sync{background:var(--paper);border:1px solid var(--line);padding:.45rem .7rem}.hero .receipt:has(.feedback:not(:empty)){min-height:44px}.hero .receipt .feedback{flex:1}.recent-care{margin-top:1.25rem}.recent-care h2{margin-bottom:.48rem;font-size:clamp(1.45rem,5vw,2rem)}.recent-care .today-note{padding:.66rem .8rem}.recent-care .timeline:not(:empty){border:1px solid var(--line);background:var(--paper);border-radius:.95rem;gap:0;margin:0}.recent-care li{background:0 0;border:0;border-radius:0}.recent-care li+li{border-top:1px solid var(--line)}.recent-care .event-open{grid-template-columns:auto minmax(0,1fr) auto auto;min-height:58px}.recent-care .event-chevron{rotate:-90deg}.recent-care .event-open:disabled{cursor:default}.recent-care .event-time-dated{max-width:13ch}@media (max-width:355px){.recent-care .event-open{grid-template-columns:auto minmax(0,1fr) auto;gap:.05rem .5rem}.recent-care .icon-pad{grid-row:span 2}.recent-care .event-time{text-align:left;grid-area:2/2;max-width:none}.recent-care .event-chevron{grid-area:1/3/span 2}}#view-journal{max-width:53rem;margin-inline:auto}.today{margin-top:0}.journal-heading{flex-wrap:wrap;align-items:baseline;margin-bottom:.95rem}.day-nav{background:var(--paper);border-radius:1rem}.date-name{font-size:1rem}.journal-toolbar{align-items:center;margin-block:.7rem .45rem}#timeline:not(:empty){background:var(--paper);margin-top:.55rem}#timeline .event-open{padding-block:.65rem}#timeline .event-copy strong{font-size:.92rem}#timeline .event-line{font-size:.78rem}.event-time{color:var(--ink)}.today-card{box-shadow:none}.today-card>summary{min-height:53px}#room-trends>summary,#firsts>summary{display:none}#room-trends,.room-now,#firsts{margin-top:1rem}.room-now{gap:.55rem}.room-now>div{border:1px solid var(--line);background:var(--panel);border-radius:1.1rem;padding:.8rem}.room-now dt{color:var(--muted);font-size:.79rem}.room-now dd{font:400 clamp(1.6rem,5vw,2.4rem)/1.2 var(--serif)}#room-trends{padding:.6rem .2rem}#view-firsts{max-width:43rem;margin-inline:auto}#firsts{padding:1rem}#firsts form{max-width:none}#firsts textarea{min-height:6rem}#firsts .firsts-list li{background:var(--bg);padding:.88rem}dialog{border-radius:1.45rem}dialog h2{font-size:clamp(1.8rem,6vw,2.5rem)}#entry-title{padding-block:.88rem .62rem}.form-actions .action:not(.secondary){min-width:7.2rem}.choices label{font-size:clamp(.73rem,2.8vw,.88rem)}@media (min-width:48rem){.shell{padding-block:1.35rem 3rem}.mast{margin-bottom:1.1rem}.app-nav{border:1px solid var(--line);background:var(--paper);border-radius:1rem;margin-bottom:1.5rem;padding:.25rem;position:static}.nav-links{max-width:30rem;margin:0}.nav-links a{flex-direction:row;gap:.45rem;min-height:44px;font-size:.83rem}.entries{gap:.85rem}.entry{grid-template-columns:auto minmax(0,1fr) auto;align-items:center;gap:.75rem}.entry .action{align-self:center;width:auto;padding-inline:.9rem}.entry .icon-pad{width:2.8rem;height:2.8rem}.welcome .screen-title{max-width:none}}@media (max-width:22rem){.shell{width:calc(100% - 1.35rem)}}.shared-feed-timer{color:var(--primary);font-variant-numeric:tabular-nums;grid-column:1/-1;font-size:.76rem}#pending-shortcut{background:var(--accent);justify-content:center;align-items:center;gap:.42rem;width:100%;margin-bottom:.3rem;display:flex}#pending-shortcut .icon{width:1rem;height:1rem}#pending-shortcut:hover{border-color:var(--focus)}.shell:has(#pending-shortcut:not([hidden])){padding-bottom:calc(9rem + env(safe-area-inset-bottom))}#entry-error[data-queued]:not(:empty){border:1px solid var(--line);background:var(--accent);color:var(--ink);animation:sheet-in var(--motion-panel)var(--motion-ease)both;border-radius:.75rem;padding:.65rem .75rem}#care-celebration{--moment-color:var(--primary);--moment-fill:var(--accent);z-index:5;pointer-events:none;opacity:0;transition:opacity var(--motion-panel)var(--motion-ease);position:fixed;inset:0}#care-celebration[data-visible]{opacity:1}#care-celebration[data-visible] .celebration-receipt{translate:0}#care-celebration[data-kind=heart]{--moment-color:var(--heart);--moment-fill:var(--rose)}#care-celebration[data-kind=diaper]{--moment-fill:var(--rose)}#care-celebration[data-kind=first]{--moment-fill:var(--panel)}.celebration-receipt{inset-inline:1rem;bottom:calc(4.7rem + env(safe-area-inset-bottom));border:1px solid var(--line);background:var(--paper);width:min(100% - 2rem,24rem);transition:translate var(--motion-gentle)var(--motion-settle),scale var(--motion-gentle)var(--motion-settle),bottom var(--motion-panel)var(--motion-ease);border-radius:1.05rem;align-items:center;gap:.8rem;margin-inline:auto;padding:.75rem .9rem;display:flex;position:absolute;translate:0 .9rem;scale:.97;box-shadow:0 8px 35px #01260532}#care-celebration[data-visible] .celebration-receipt{scale:1}#care-celebration:not([data-visible]) .celebration-receipt{transition-duration:.3s;transition-timing-function:var(--motion-ease)}.shell:has(#pending-shortcut:not([hidden]))+#care-celebration .celebration-receipt{bottom:calc(7.7rem + env(safe-area-inset-bottom))}.celebration-receipt strong{font:400 1.24rem/1.15 var(--serif);color:var(--ink)}.celebration-receipt p{color:var(--muted);margin-top:.17rem;font-size:.8rem}.celebration-seal{background:var(--moment-fill);width:2.65rem;height:2.65rem;color:var(--moment-color);border-radius:50%;flex:none;place-items:center;display:grid;position:relative}.celebration-seal .icon{width:1.4rem;height:1.4rem}#firsts .memory-new{animation:memory-glow 1.5s var(--motion-ease)both}@keyframes memory-glow{0%{background:var(--bg);box-shadow:0 0 #0000}27%{box-shadow:0 0 0 3px var(--focus);background:var(--panel)}to{box-shadow:none;background:var(--bg)}}@media (min-width:48rem){.app-nav{flex-direction:row-reverse;align-items:center;gap:.65rem;display:flex;position:sticky;top:.5rem}.app-nav .nav-links{flex:1;margin-right:auto}#pending-shortcut{white-space:nowrap;width:auto;margin:0}.shell:has(#pending-shortcut:not([hidden])){padding-bottom:3rem}.celebration-receipt,.shell:has(#pending-shortcut:not([hidden]))+#care-celebration .celebration-receipt{inset-inline:auto 1.5rem;bottom:1.5rem}}@supports (interpolate-size:allow-keywords){:is(.today-card:not(#room-trends,#firsts),#more-details,#stool-details,.pending-transfer,.pending-review,.journal-add,#wifi-setup){interpolate-size:allow-keywords}:is(.today-card:not(#room-trends,#firsts),#more-details,#stool-details,.pending-transfer,.pending-review,.journal-add,#wifi-setup)::details-content{opacity:0;block-size:0;transition:block-size var(--motion-panel)var(--motion-ease),opacity var(--motion-panel)var(--motion-ease),content-visibility var(--motion-panel)allow-discrete;overflow:clip}:is(.today-card:not(#room-trends,#firsts),#more-details,#stool-details,.pending-transfer,.pending-review,.journal-add,#wifi-setup)[open]::details-content{opacity:1;block-size:auto}.event-detail-drawer{interpolate-size:allow-keywords;opacity:1;block-size:auto;transition:block-size var(--motion-panel)var(--motion-ease),opacity var(--motion-panel)var(--motion-ease),display var(--motion-panel)allow-discrete;display:flow-root;overflow:clip}.event-detail-drawer[hidden]{opacity:0;block-size:0}@starting-style{.event-detail-drawer:not([hidden]){opacity:0;block-size:0}}}#pending-sync,#timeline .event-open{scroll-margin-block-end:5rem}@media (min-width:48rem){#pending-sync,#timeline .event-open,#journal-title,#wifi-setup>summary{scroll-margin-block-start:4.5rem}}.welcome{background:linear-gradient(95deg,#042b07 0%,#02330aab 45%,transparent 85%),radial-gradient(ellipse at 85% 76%,var(--horizon,#bc769c),transparent 67%),#185b24}.welcome[data-sky=night]{--horizon:#3e712a;background-color:#202600}.welcome[data-sky=morning]{--horizon:#eb9b92}.welcome[data-sky=day]{--horizon:#67aa61}.welcome .screen-title{letter-spacing:-.035em;max-width:none;font-size:clamp(1.55rem,6.5vw,3.1rem);line-height:1.1}.welcome em{color:#ffdfb8;font-size:1.65em;line-height:1.06;display:block}.welcome .day-label{color:#fbe4f3;font-size:clamp(.72rem,2vw,.85rem);font-weight:500}.meadow{z-index:-1;pointer-events:none;width:auto;height:100%;position:absolute;inset:auto 0 0 auto}.welcome .reading{background:#002508a6}.orb{transform-origin:94px 51px;animation:dawn 1.4s var(--motion-ease)both}.moon{opacity:0}[data-sky=night] .moon,[data-sky=evening] .moon{opacity:1}:is([data-sky=night],[data-sky=evening]) .sun{opacity:0}.moon,.sun{transition:opacity 1.2s}.starlight{color:#fff3cd;animation:2.4s ease-in-out both twinkle}@keyframes dawn{0%{opacity:0;transform:translateY(12px)scale(.7)}}@keyframes twinkle{0%{opacity:0}38%,80%{opacity:1}60%,to{opacity:.63}}.folio{color:var(--primary);text-transform:uppercase;letter-spacing:.15em;align-items:center;gap:.6rem;margin-bottom:.42rem;font-size:.67rem;font-weight:650;display:flex}.folio:after{content:"";background:linear-gradient(to right,var(--flower),transparent);flex:1;height:1px}.book-cover{box-shadow:inset 9px 0 #08180140,inset 10px 0 #ecc78380,0 5px 0 -2px var(--paper),0 7px 0 -2px var(--line);border-radius:.6rem 1.4rem 1.4rem .6rem;padding-left:clamp(1.8rem,6vw,3.4rem)}.book-cover:after{content:"";pointer-events:none;border:1px solid #ffdaa657;border-radius:.2rem 1.05rem 1.05rem .2rem;position:absolute;inset:.45rem .45rem .45rem .95rem}#firsts{box-shadow:none;background:0 0;border:0;padding:0}#compose-first{margin:0;padding:.35rem 1rem}#compose-first form{padding-bottom:.65rem}#compose-first summary{min-height:44px}#firsts .firsts-list{gap:.85rem;margin-top:.9rem}#firsts .firsts-list li{background:linear-gradient(135deg,var(--paper)60%,var(--panel-end));border-left:3px solid var(--flower);border-radius:.4rem 1rem 1rem .4rem;padding:1.1rem 1.2rem 1.3rem;position:relative;box-shadow:0 5px 13px #00291709}.memory-actions{flex-wrap:wrap;align-items:center;gap:.1rem .5rem;margin:.45rem -.4rem -.7rem;display:flex}.memory-actions .revisit{margin-left:auto}.revisit{cursor:pointer;color:var(--primary);background:0 0;border:0;align-items:center;gap:.2rem;min-height:44px;padding:.25rem;font-size:.77rem;font-weight:600;display:flex}.revisit:hover{text-decoration:underline}.revisit .icon{width:1.55rem;height:1.55rem}.family-note{white-space:pre-wrap;overflow-wrap:anywhere;font:400 1.3rem/1.38 var(--serif);margin-top:.55rem}@media (max-width:480px){.welcome .meadow{max-width:54%;right:-.85rem}.welcome:not(.book-cover) .meadow{height:100%}.welcome .environment{margin-top:1rem}.welcome .reading{padding-inline:clamp(.25rem,1.5vw,.5rem)}}.meadow{-webkit-mask-image:linear-gradient(90deg,#0000,#000 36%);mask-image:linear-gradient(90deg,#0000,#000 36%)}.welcome .day-label,.welcome .screen-title{width:fit-content}.book-bloom{opacity:0;pointer-events:none;width:6rem;position:absolute;top:12%;right:12%}body:has(#care-celebration[data-kind=first][data-visible]) .book-bloom{animation:keepsake 3.3s var(--motion-ease)both}@keyframes keepsake{0%{opacity:0;transform:scale(.25)rotate(-45deg)}35%,68%{opacity:1;transform:scale(1)rotate(0)}to{opacity:0;transform:scale(.82)translateY(-14px)rotate(15deg)}}:is(#storybook,#dedication){--sheet-time:.36s;--sky:#30184b;--glow:#a965bc;--gold:#ffe1a2;width:100%;max-width:none;height:100%;max-height:none;padding:max(1rem,env(safe-area-inset-top))max(1rem,env(safe-area-inset-right))max(1rem,env(safe-area-inset-bottom))max(1rem,env(safe-area-inset-left));color:#fff8ee;text-align:center;isolation:isolate;background:0 0;border:0;border-radius:0;margin:0;position:fixed;inset:0}:is(#storybook,#dedication)[open]{display:flex}:is(#storybook,#dedication)[open],:is(#storybook,#dedication)[open][data-dismissing]{translate:none;scale:none}@starting-style{:is(#storybook,#dedication)[open]{translate:none;scale:none}}#storybook[data-kind=feed]{--sky:#132740;--glow:#398f98}#storybook[data-kind=diaper]{--sky:#003a25;--glow:#c66283}:is(#storybook,#dedication)::backdrop{background:#170f2dee}:is(#storybook,#dedication):before,.burst,.burst:before{content:"";pointer-events:none;z-index:-1;position:fixed;inset:0}:is(#storybook,#dedication):before{background:radial-gradient(ellipse at 50% 40%,var(--glow),transparent 67%),linear-gradient(0deg,transparent,var(--sky))}.burst{overflow:hidden}.burst:before{background:repeating-conic-gradient(from 4deg at 50% 42%,#ffeab029 0deg,#0000 8deg 16deg);animation:2s both ray-light;-webkit-mask-image:radial-gradient(at 50% 42%,#000,#0000 70%);mask-image:radial-gradient(at 50% 42%,#000,#0000 70%)}.burst i{background:var(--gold);clip-path:polygon(50% 0,62% 37%,100% 50%,62% 63%,50% 100%,38% 63%,0 50%,38% 37%);width:.9rem;height:.9rem;animation:stardust 2.5s var(--delay)cubic-bezier(.16,.52,.34,1)both;position:absolute;top:42%;left:50%}.burst i:nth-child(3n){background:#fff;width:.48rem;height:.48rem}:is([data-kind=first],.dedication) .burst i:nth-child(2n){clip-path:none;background:#f7afd9;border-radius:90% 10%;height:1.5rem}[data-kind=feed] .burst i{clip-path:none;background:radial-gradient(circle at 25% 30%,#fff,#0000 28%,#9cf5ff40);border:1px solid #b6ecee88;border-radius:50%;animation-duration:3s}.prize{background:radial-gradient(circle at 50% 27%,var(--glow),transparent 44%),linear-gradient(var(--sky),#072006f7);width:min(100%,24rem);animation:reveal-card .8s var(--motion-settle)both;border:1px solid #ffdda78c;border-radius:11rem 11rem 2rem 2rem;margin:auto;padding:0 1.35rem 1.2rem;position:relative;box-shadow:inset 0 0 0 5px #00280d80,inset 0 0 0 6px #ffe4af40,0 24px 65px #01130066}.portrait{width:100%;height:clamp(8rem,32dvh,15rem);margin:.85rem auto .3rem;display:block;overflow:visible}.bunny{animation:hop 1.05s .15s var(--motion-settle)both}.laurel{stroke-dasharray:1;animation:grow 1.2s .18s var(--motion-ease)both}.laurel circle{stroke-dasharray:none}.token{transform-origin:0 55px;animation:reward 1.3s .4s var(--motion-settle)both}#storybook :is(.crown,.heart,.asleep,.violet,.medal),#storybook[data-kind=feed] .awake{display:none}#storybook[data-kind=first] :is(.crown,.violet),#storybook[data-kind=feed] :is(.heart,.asleep),#storybook[data-kind=diaper] .medal{display:inline}.crown{animation:coronation 1.2s .65s var(--motion-ease)both}[data-kind=feed] .token{animation:2.25s ease-in-out .28s both snuggle}[data-kind=first] .token{animation-duration:1.45s}.inscription{animation:lettering .8s .3s var(--motion-settle)both}#award-label{color:var(--gold);letter-spacing:.17em;text-transform:uppercase;font-size:.68rem;font-weight:650}:is(#award-title,#dedication-title){font:400 clamp(2rem,8vw,2.8rem)/1 var(--serif);letter-spacing:-.04em;text-wrap:balance;color:#fff6e8;margin:.6rem auto}#award-detail{font:italic 1.17rem/1.35 var(--serif);text-wrap:balance;color:#fbe4f4;overflow-wrap:anywhere;white-space:pre-wrap}#award-record{color:#d9f0e6;border-top:1px solid #ffdaa84a;margin-top:1rem;padding:.85rem 0;font-size:.82rem}.prize button{color:#003417;cursor:pointer;background:linear-gradient(#fff1cb,#efbc7e);border:1px solid #ffefc9;border-radius:2rem;min-height:44px;padding:.5rem 2rem;font-weight:650}.prize button:focus-visible{outline-color:var(--gold)}.prize button:active{transform:scale(.98)}@keyframes reveal-card{0%{opacity:0;transform:translateY(22px)scale(.95)}}@keyframes hop{0%{opacity:0;transform:translateY(16px)scale(.9)}62%{opacity:1;transform:translateY(-3px)scale(1.02)}to{transform:none}}@keyframes grow{0%{opacity:0;stroke-dashoffset:1px}to{opacity:1;stroke-dashoffset:0}}@keyframes reward{0%{opacity:0;transform:scale(.55)rotate(-16deg)}68%{opacity:1;transform:scale(1.05)rotate(2deg)}to{transform:none}}@keyframes coronation{0%{opacity:0;transform:translateY(-20px)}70%{opacity:1;transform:translateY(1px)}to{transform:none}}@keyframes snuggle{0%{opacity:0;transform:scale(.6)}34%,76%{opacity:1;transform:scale(1.11)}54%,to{transform:none}}@keyframes lettering{0%{opacity:0;transform:translateY(7px)}}@keyframes ray-light{0%{opacity:0}50%{opacity:1}to{opacity:.5}}@keyframes stardust{0%{opacity:0;transform:rotate(var(--angle))translateY(-12vmin)scale(.2)}38%{opacity:1}to{opacity:0;transform:rotate(var(--angle))translateY(calc(-1*var(--radius)))rotate(180deg)}}@media (max-height:540px){.prize{border-radius:2rem;padding:1rem}.portrait{height:6rem;margin:0 auto .25rem}:is(#award-title,#dedication-title){margin:.3rem auto;font-size:1.7rem}#award-detail{font-size:1rem}#award-record{margin-top:.4rem;padding:.4rem}}@media (prefers-reduced-motion:reduce){.burst,.book-bloom{display:none}}.dedication form{width:100%;margin:0 auto}#dedication{--sky:#2b1749;--glow:#aa629c}#dedication::backdrop{background:#170f2d}#dedication-message span{color:var(--gold);margin-top:.18rem;display:block}#dedication-message{color:#fbe4f4;font:italic 1.24rem/1.4 var(--serif);text-wrap:balance;max-width:22ch;margin:.9rem auto 1.35rem}#dedication-open{white-space:normal;border-radius:2rem;padding-inline:.85rem}.garland{animation:blossoming 1s .48s var(--motion-ease)both}@keyframes blossoming{0%{opacity:0;transform:scale(.82)}}.dedication[data-celebrating] .burst:after{content:"";animation:dedication-wash 1.45s var(--motion-ease)both;background:radial-gradient(#ffe2bda6,#30ce9c55 48%,#0000 72%);position:absolute;inset:0}@keyframes dedication-wash{0%{opacity:0;transform:scale(.15)}to{opacity:1;transform:scale(1.5)}}@media (max-height:540px){#dedication-message{margin:.45rem auto .8rem;font-size:1.08rem}}.nav-links [aria-current=page] .icon{animation:nav-lift .7s var(--motion-settle)both}@keyframes nav-lift{0%,to{transform:none}45%{transform:translateY(-2px)scale(1.08)}}@media (max-height:450px) and (min-width:560px){.prize{grid-template-columns:36% 1fr;align-items:center;gap:0 .5rem;width:min(100%,38rem);display:grid}.portrait{grid-row:1/3;height:auto}.prize button{justify-self:center}}#settings-dialog{background:var(--bg);border:none;width:min(100% - 1.25rem,31rem);padding:0;scroll-padding:0;overflow:hidden}.settings-body{--inset:clamp(.72rem,3vw,1.1rem);height:min(44rem,100dvh - 1.65rem - env(safe-area-inset-bottom) - env(safe-area-inset-top));grid-template-rows:auto auto auto minmax(0,1fr);display:grid}.settings-body:focus{outline:0}.settings-header{isolation:isolate;color:#effcf8;background:radial-gradient(at 74% 105%,#228a6b,#0000 58%),linear-gradient(115deg,#042a08,#055021);justify-content:space-between;align-items:center;padding:1rem 1.25rem;display:flex;position:relative}#settings-title{font:400 2.1rem/1.1 var(--serif);letter-spacing:-.045em}.settings-sky{z-index:-1;max-width:42%;height:100%;position:absolute;right:13%}#settings-signal{color:#cef1d9;align-items:center;gap:.45rem;margin-top:.26rem;font-size:.74rem;display:flex}#settings-signal:before{content:"";background:#ffcf90;border-radius:50%;width:.42rem;height:.42rem;box-shadow:0 0 0 3px #ffffff15}#settings-signal[data-state=connected]:before{background:#95ebc7}#settings-close{color:#fff;background:#ffffff12;border-color:#ffffff45;border-radius:50%}#settings-close:hover{background:#ffffff26}.settings-body [role=tablist]{border-bottom:1px solid var(--line);background:var(--paper);grid-template-columns:repeat(4,1fr);display:grid;position:relative}.settings-body [role=tablist]:after{content:"";background:var(--primary);width:25%;height:3px;transform:translateX(calc(100%*var(--page,0)));transition:transform var(--motion-panel)var(--motion-ease);border-radius:5px;position:absolute;bottom:0}.settings-body [role=tab]{min-height:48px;color:var(--muted);cursor:pointer;background:0 0;border:0;justify-content:center;align-items:center;gap:.32rem;padding:.25rem;font-size:.83rem;font-weight:600;display:flex}.settings-body [role=tab][aria-selected=true]{color:var(--primary);background:linear-gradient(transparent,var(--panel))}.settings-body [role=tab]:focus-visible,.settings-body [role=tabpanel]:focus-visible{outline:2px solid var(--focus);outline-offset:-3px}.settings-body [role=tabpanel]{overscroll-behavior:contain;min-width:0;padding:var(--inset);animation:view-enter var(--motion-panel)var(--motion-ease);overflow:auto}.settings-section{border:1px solid var(--line);background:var(--paper);padding:var(--inset);border-radius:1.1rem;box-shadow:0 3px 10px #00311906}.settings-section+.settings-section,#read-dedication{margin-top:.72rem}.settings-section h3{font:400 1.42rem/1.1 var(--serif);letter-spacing:-.03em;align-items:center;gap:.5rem;margin:0 0 .65rem;display:flex}.settings-section h3 .icon{color:var(--primary)}.settings-section h4{margin:.8rem 0 .45rem;font-size:.8rem;font-weight:600}.settings-section .device-help{margin-top:.55rem;line-height:1.45}#appearance-options label{background:var(--bg);flex:1 1 0;grid-template-columns:100%;gap:.35rem;padding:.32rem .32rem .44rem;display:grid}#appearance-options .swatch{background:radial-gradient(circle at 72% 33%,#ffdb9d 0 5px,transparent 5.5px),radial-gradient(ellipse 78% 82% at 10% 134%,var(--near)98%,transparent 100%),radial-gradient(ellipse 90% 86% at 95% 121%,var(--far)98%,transparent 100%),linear-gradient(var(--dusk),var(--dawn));--near:#4e9366;--far:#71bb96;--dusk:#a3d4ac;--dawn:#ffe0cd;border-radius:.45rem;width:100%;height:2.5rem;display:block}#appearance-options [value=dark]+.swatch{--near:#002e14;--far:#2e713d;--dusk:#151f00;--dawn:#2a805c}#appearance-options [value=system]+.swatch{--dusk:#48814d;--dawn:#f9b9b2;--near:#1a4f21;--far:#4da170}#appearance-options label:has(:checked){background:var(--accent);color:var(--primary);border-color:var(--primary);box-shadow:inset 0 0 0 1px var(--primary)}#appearance-options label:has(:checked) .swatch:after{content:"✓";color:#0b4e2d;background:#fff;border-radius:50%;width:1rem;font-size:.72rem;line-height:1rem;position:absolute;top:.5rem;left:.5rem}#moment-choice{background:var(--bg);border-radius:.9rem;padding:.23rem}#moment-choice label{border:0;min-height:44px;transition:background-color .2s,color .2s}#moment-choice label:has(input:not(:checked)){background:0 0}#previews{grid-template-columns:repeat(3,minmax(0,1fr));display:grid}#previews button{justify-content:center;align-items:center;gap:.28rem;padding:.25rem;display:flex}#previews .icon{width:1.05rem;height:1.05rem}#previews button:first-child{background:var(--accent)}#previews button:nth-child(2){background:var(--rose)}#previews button:nth-child(3){background:var(--panel)}#read-dedication{width:100%;color:var(--ink);text-align:left;border:1px solid var(--line);cursor:pointer;font:400 1.13rem var(--serif);background:linear-gradient(115deg,var(--panel),var(--panel-end));border-radius:1rem;align-items:center;gap:.8rem;padding:.7rem 1rem;display:flex}#read-dedication svg:first-child{width:2.6rem;transition:rotate .28s var(--motion-ease);rotate:-9deg}#read-dedication:hover svg:first-child{rotate:none}#read-dedication .icon{width:1rem;margin-left:auto;rotate:-90deg}#device-notice{color:var(--muted);background:var(--panel);margin:0;padding:.45rem 1rem}.settings-section .device-rows div{padding:.49rem 0}.device-rows dd{font-weight:550}#device-meter{height:.6rem;margin:.6rem 0}#device-meter::-webkit-progress-value{background:linear-gradient(to right,var(--flower),var(--primary))}#settings-dialog .export-link{background:var(--accent);justify-content:center}#device-qr,#export-csv{width:100%;margin-top:.6rem}.settings-section .pending-transfer summary{font-size:.84rem}#prefs-data .settings-section:last-child h3{color:var(--error)}.reset-options{grid-template-columns:1fr 1fr;gap:.45rem;margin-top:.7rem;display:grid}.reset-options button{cursor:pointer;border:1px solid var(--line);color:var(--error);background:var(--bg);border-radius:.75rem;padding:.6rem .2rem;font-size:.82rem;font-weight:650}.reset-options span{color:var(--muted);margin-top:.15rem;font-size:.72rem;font-weight:400;display:block}@media (max-height:520px){.settings-header{padding:.35rem .8rem}.settings-header>div{align-items:center;gap:1rem;display:flex}#settings-title{font-size:1.5rem}.settings-sky{display:none}}@media (max-width:639px),(max-width:960px) and (max-height:500px){#settings-dialog{width:100%;max-width:none;height:100dvh;max-height:none;padding-inline:env(safe-area-inset-left)env(safe-area-inset-right);border-radius:0;margin:0;inset:0}.settings-body{height:100%}.settings-header{padding-top:calc(.85rem + env(safe-area-inset-top))}.settings-body [role=tabpanel]{padding-bottom:calc(var(--inset) + env(safe-area-inset-bottom))}}.memory-fields{grid-template-columns:minmax(0,1fr) minmax(0,1.4fr);gap:.55rem;display:grid}.memory-fields :is(input,select){min-width:0;max-width:100%}.memory-fields input{appearance:none;padding-inline:.38rem}.memory-fields input::-webkit-date-and-time-value{text-align:left}#memory-limit{margin:0}#firsts-form label:has(textarea:invalid:not(:placeholder-shown))+p{color:var(--error)}#book-downloads{border:1px solid var(--line);background:linear-gradient(120deg,var(--panel),var(--panel-end));border-radius:1.1rem;margin-top:.75rem;padding:1rem 1.1rem}#book-downloads h3{font:400 1.45rem var(--serif);margin:0}#book-downloads .family-actions{gap:.5rem;margin-top:.75rem}@media (max-width:370px){.memory-fields{grid-template-columns:minmax(0,1fr)}}#discard-explanation{color:var(--muted);margin:.8rem 0 1.15rem;font-size:.95rem}#firsts-form input:focus-visible,#firsts-form textarea:focus-visible,#firsts-form select:focus-visible{outline-offset:-2px}#storybook[data-replay] #award-detail{text-wrap:wrap;white-space:pre-wrap;display:block;overflow:visible}#storybook[data-replay] .prize,#storybook[data-replay] .inscription{min-width:0}#child-age{font:italic .93rem/1.25 var(--serif);color:#fff2dc;max-width:63%;margin-top:.45rem}#clover{cursor:pointer;background:0 0;border:0;border-radius:50%;width:20%;max-width:6rem;height:42%;position:absolute;bottom:15%;right:min(14%,5rem)}.welcome .environment{pointer-events:none;position:relative}.welcome .environment :is(button,a){pointer-events:auto}#clover-kiss,.sleeping,[data-sky=night] .blink{opacity:0}[data-sky=night] .sleeping{opacity:1}.blink,.ears,.wings,#clover-body,#clover-kiss{transform-box:fill-box;transform-origin:50%}.blink{animation:5s infinite blink}.wings{animation:4.5s ease-in-out infinite float-wing}:is(.hop,.leap) .ears{transform-origin:bottom;animation:.6s ease-in-out ears}:is(.hop,.leap) #clover-body{animation:.72s ease-in-out bounce-bun}.leap #clover-body{animation-duration:.46s;animation-iteration-count:2}:is(.hop,.leap) #clover-kiss{animation:1.35s ease-out kiss}@keyframes blink{0%,90%,96%,to{transform:scaleY(1)}93%{transform:scaleY(.09)}}@keyframes float-wing{50%{transform:translate(4px,-6px)rotate(14deg)}}@keyframes ears{35%{transform:rotate(22deg)}70%{transform:rotate(-7deg)}}@keyframes bounce-bun{20%{transform:translateY(2px)scaleY(.9)}50%{transform:translateY(-14px)rotate(-9deg)}}@keyframes kiss{25%,65%{opacity:1}to{opacity:0;transform:translate(-12px,-27px)scale(1.35)}}#garden-actions,.family-actions,#letters{flex-wrap:wrap;gap:.5rem;display:flex}#garden-actions:has(button:not([hidden])){margin-top:.75rem}#garden-actions button{border:1px solid var(--line);min-height:46px;color:var(--primary);background:var(--accent);font:500 1.06rem var(--serif);cursor:pointer;border-radius:1rem;flex:auto;justify-content:center;align-items:center;gap:.42rem;display:flex}#garden-actions #mail-alert{color:#fff2d9;background:linear-gradient(120deg,#004632,#894568)}#collections details{margin:.7rem 0}#medals{grid-template-columns:repeat(auto-fit,minmax(min(7rem,100%),1fr));gap:.55rem;display:grid}#medal-count{color:var(--muted);margin-left:.4rem;font:500 .76rem system-ui}#medals button small{color:var(--muted);font:500 .73rem/1.35 system-ui}#medals button{background:var(--paper);box-shadow:inset 0 0 0 1px var(--line);font:500 1rem/1.15 var(--serif);text-wrap:balance;cursor:pointer;color:var(--ink);border:none;border-radius:1rem;align-content:start;place-items:center;gap:.7rem;padding:.75rem .35rem;display:grid;position:relative}#medals button:before{content:"";clip-path:polygon(20% 0,80% 0,100% 100%,50% 72%,0 100%);background:#008c4a;width:2.25rem;height:1.46rem;position:absolute;top:2.65rem}#medals button:nth-child(3n+2):before{background:#ce6b88}#medals button:nth-child(3n):before{background:#408780}#medals .icon{color:#795021;width:3rem;height:3rem;transition:transform .4s var(--motion-ease);background:linear-gradient(135deg,#fff5c2,#ebb460);border-radius:50%;padding:.6rem;position:relative;box-shadow:0 0 0 2px #d39847,inset 0 0 0 3px #ffefba}#medals button:active .icon{transform:rotate(-12deg)}#medal-earned{color:var(--gold);font:italic 1.2rem var(--serif);margin-bottom:.9rem;animation:.55s both lettering}.then-age:not(:empty){color:var(--primary);margin-top:.25rem;display:block}#storybook :is(.rain,.parcel,.bottle,.dream),#storybook[data-kind=feed][data-bottle] .heart,#storybook[data-kind=reflection] .portrait{display:none}#storybook[data-kind=feed][data-bottle] .bottle,#storybook[data-kind=diaper] .rain,#storybook[data-kind=letter] .parcel,#storybook[data-kind=medal] :is(.medal,.crown){display:inline}#storybook :is(.rain,.bottle,.parcel){animation:hop .84s .1s var(--motion-ease)both}#storybook[data-kind=reflection]{--sky:#212400;--glow:#466628}#storybook[data-kind=reflection] .dream{border-radius:50% 50% 40% 40%;height:clamp(7rem,32dvh,15rem);margin:.8rem auto;display:block;overflow:hidden}#storybook[data-kind=letter]{--sky:#003a2f;--glow:#995c73}#storybook:is([data-kind=letter],[data-kind=reflection]) #award-detail{white-space:pre-wrap;text-wrap:pretty;display:block;overflow:visible}#storybook[data-kind=letter] #award-detail{text-align:left;font:1.15rem/1.47 var(--serif)}#storybook[data-kind=letter] .portrait{height:clamp(6rem,22dvh,11rem)}#family-settings form{grid-template-columns:minmax(0,1fr);gap:.75rem;padding:.7rem 0;display:grid}#family-settings :is(label,input,textarea,select){width:100%;min-width:0;display:block}#family-settings :is(input,textarea,select){margin-top:.3rem}#family-settings p{color:var(--muted);font-size:.82rem;line-height:1.5}#family-settings .action{min-height:44px;padding:.7rem}.sounds{align-items:center;gap:.55rem;margin-top:.85rem;display:flex}.sounds #sounds{width:1.2rem;height:1.2rem;min-height:0;accent-color:var(--primary)}#entry-kind label{flex-direction:column;gap:.32rem;padding:.55rem .15rem}#entry-kind svg{width:1.55rem;height:1.55rem;transition:transform .42s var(--motion-ease)}#entry-kind label:has(:checked) svg{transform:scale(1.1)rotate(-7deg)}#feed-timer[data-running] .timer-clock:before{content:"";background:currentColor;border-radius:50%;width:.42rem;height:.42rem;margin:0 .55rem .24rem;animation:3s ease-in-out infinite breathe;display:inline-block}@keyframes breathe{50%{box-shadow:0 0 0 .35rem var(--accent);transform:scale(1.18)}}#bottle-line{border:1px solid var(--primary);border-radius:.4rem;width:5rem;height:1rem;margin:.65rem auto 0;position:relative}#milk-level{height:100%;transition:width .48s var(--motion-ease);background:#dfa4c5;border-radius:.35rem}#bottle-line:before{content:"";background:repeating-linear-gradient(90deg,transparent 0 calc(12.5% - 1px),var(--primary)0 12.5%);position:absolute;inset:0 0 58%}#bottle-line:after{content:"";background:var(--primary);border-radius:0 .5rem .5rem 0;width:.68rem;height:70%;position:absolute;top:15%;left:100%}#history-toggle .icon{color:var(--primary);background:var(--accent);border-radius:.55rem;width:2rem;height:2rem;padding:.32rem;rotate:-6deg}#view-firsts[data-entering] .book-cover{transform-origin:0;animation:page-turn .48s var(--motion-ease)}@keyframes page-turn{0%{opacity:.5;transform:perspective(900px)rotateY(-10deg)}}@media (prefers-reduced-motion:reduce){:is(.hop,.leap) #clover-kiss{opacity:1}}@media (max-width:420px){.settings-body [role=tab]{flex-direction:column;gap:.15rem;min-height:54px;font-size:.77rem}}#lights-form fieldset{border:0;min-width:0;margin:0;padding:0}.firefly-card{color:#fff1d9;text-align:center;font:1.15rem var(--serif);background:radial-gradient(at 50% 110%,#478d6f,#084516 70%,#022d0e);border-radius:1.3rem;margin-bottom:.72rem;padding-bottom:.8rem;overflow:hidden}#lights-form #light-state{font:inherit;color:#fff2cb;margin:.12rem 0 0}#lights-form .firefly-card+.settings-section{margin-top:0}#lights-form .light-toggle{font-size:.95rem}#lights-form #night-value{float:right;font-weight:600}.firefly-card svg{width:100%;height:6.3rem;display:block}#glints{opacity:var(--shine,0);filter:drop-shadow(0 0 5px #fff4a2)drop-shadow(0 0 11px #ffd27e);transition:opacity .3s}#glints circle{animation:9s ease-in-out infinite luciole}#glints circle+circle{animation-duration:12s;animation-delay:-6s}.firefly-card[data-mode="1"] #glints circle{animation:14s ease-in-out infinite luciole}.firefly-card[data-mode="2"] #glints circle{animation-duration:13s}.firefly-card[data-mode="3"] #glints circle{animation:none}.firefly-card[data-mode="4"] #glints{opacity:0}@keyframes luciole{0%,to{opacity:.15}50%{opacity:1}}#lights-form h3{justify-content:space-between}#lights-form h3 label{font:inherit;color:inherit}#lights-form output{color:var(--primary);font-variant-numeric:tabular-nums}#lights-form input[type=range]{appearance:auto;width:100%;min-height:42px;accent-color:var(--primary);box-shadow:none;background:0 0;border:none;margin:0;padding:0;display:block}.light-buttons,.light-times{flex-wrap:wrap;gap:.5rem;margin:.4rem 0 .9rem;display:flex}.light-buttons button{flex:auto;padding-inline:.55rem;font-size:.8rem}.light-times label{flex:1;min-width:6.5rem}#lights-form :is(select,input[type=time]){width:100%;min-width:0;margin:.38rem 0;display:block}#light-preview{width:100%;margin-top:.9rem}#lights-form .light-toggle{cursor:pointer;align-items:center;gap:.65rem;min-height:44px;font-weight:600;display:flex}#lights-form input[type=checkbox]{appearance:auto;accent-color:var(--primary);width:1.25rem;height:1.25rem;min-height:0;margin:0;padding:0}#lights-form .light-toggle+p{margin:0 0 .55rem 1.9rem}#light-note:not(:empty){background:var(--paper);color:var(--primary);border:1px solid var(--line);border-radius:1rem;margin-top:.55rem;padding:.7rem;position:sticky;bottom:0}#visitor-spark{pointer-events:none;background:#fff5c7;border-radius:50%;width:.5rem;height:.5rem;animation:3s ease-in-out both depart;position:absolute;bottom:50%;right:22%;box-shadow:0 0 6px 3px #ffe784,0 0 22px 8px #ffb663}@keyframes depart{0%{opacity:0}25%{opacity:1;transform:translate(-25px,-20px)}55%{transform:translate(-6px,-45px)}80%{opacity:1}to{opacity:0;transform:translate(8rem,-4rem)}}.keepsake,.decoration,#storybook:is([data-kind=first],[data-kind=medal]) .portrait{display:none}:is(#dedication,#storybook[data-kind=first],#storybook[data-kind=medal]) .prize{width:min(100%,32rem);min-width:0;box-shadow:none;background:0 0;border:0;padding:.7rem;animation:none;display:block}#storybook[data-kind=first]{--sky:#002a21;--glow:#924067}#storybook[data-kind=first] .keepsake{width:100%;height:clamp(8rem,34dvh,19rem);animation:1.2s both blossoming;display:block}#storybook:is([data-kind=first],[data-kind=medal])::backdrop{background:#0e1d03}.bloom use:first-child{filter:brightness(.72)saturate(2)}.bloom{animation:unfurl 1.9s .15s var(--motion-ease)both}@keyframes unfurl{0%{opacity:0;transform:scale(.09)rotate(-110deg)}}#storybook[data-kind=first] .burst i{animation-duration:4s}#storybook[data-kind=first] #award-detail{color:#fff3e2;font-size:clamp(1.25rem,5vw,1.65rem)}#storybook:is([data-kind=first],[data-kind=medal]) .inscription{animation:1s .42s both lettering}#storybook:is([data-kind=first],[data-kind=medal]) #award-record{width:fit-content;margin-inline:auto;padding-inline:1rem}#storybook[data-kind=medal]{--sky:#1e1b00;--glow:#256d78}#storybook[data-kind=medal] .decoration{height:14em;animation:pin 1.45s var(--motion-ease)both;place-items:end center;margin:0 auto 1.6em;font-size:clamp(10px,2.2dvh,21px);display:grid;position:relative}.decoration:before,.decoration:after{content:"";background:linear-gradient(90deg,#ca5257 9%,#ffc477 9% 16%,#b63453 16% 84%,#ffc477 84% 91%,#ca5257 91%);width:4em;height:8em;position:absolute;top:0;transform:skew(26deg)translate(-1.7em)}.decoration:after{z-index:-1;transform:skew(-26deg)translate(1.7em)}.coin{color:#86421c;width:9em;height:9em;animation:mint 1.55s .12s var(--motion-ease)both;background:linear-gradient(145deg,#fff8cf,#ffcf64 48%,#e89635 80%,#fff6c7);border:.24em solid #ffe3a0;border-radius:50%;place-items:center;display:grid;position:relative;overflow:hidden;box-shadow:0 .34em #a35d20,0 .9em 2em #13110088,inset 0 0 0 .2em #b97330}.coin:before{content:"";border:.14em dotted #9d5926;border-radius:50%;position:absolute;inset:8%}.coin:after{content:"";background:linear-gradient(120deg,#0000 34%,#fff9,#0000 62%);animation:1.1s 1.3s both dedication-shimmer;position:absolute;inset:0}.emblem{width:58%;height:58%}@keyframes pin{0%{opacity:0;transform:translateY(-70%)}58%{opacity:1;transform:translateY(5%)}to{transform:none}}@keyframes mint{0%{transform:perspective(35em)rotateY(-270deg)}to{transform:perspective(35em)rotateY(0)}}#dedication{--sheet-time:.45s;background:radial-gradient(at 50% 44%,#ae6689,#0000 64%),linear-gradient(#151432,#493270 52%,#ffb890)}#dedication::backdrop,#dedication:before{background:0 0}#dedication .burst:before{background:radial-gradient(1.5px 1.5px at 16% 18%,#ffffd8,#0000) 0 0/83px 97px,radial-gradient(2px 2px at 62% 57%,#ffe5b8,#0000) 0 0/129px 153px;-webkit-mask-image:none;mask-image:none}#dedication .burst i{animation-duration:5s}#dedication .prize{isolation:isolate;width:min(100%,27rem);padding:0}#dedication:has(#parchment[inert]){overflow:hidden}#dedication:not([data-unsealed]) .prize{height:0}#dedication{overflow-x:clip}#dedication .prize:has(#parchment:not([inert])) :is(.mail-back,.envelope){display:none}.mail-back,.envelope{aspect-ratio:1.53;border-radius:6px;width:min(100%,105dvh);margin:auto;animation:1s both lettering;position:absolute;top:50%;left:0;right:0;translate:0 -50%}.mail-back{background:#99708c;box-shadow:0 25px 55px #001f0c88}.envelope{z-index:1}.envelope:before,.envelope:after,.fold{content:"";border-radius:inherit;pointer-events:none;position:absolute;inset:0}.envelope:before{clip-path:polygon(0 0,50% 60%,100% 0,100% 100%,0 100%);background:linear-gradient(135deg,#f6d8cd,#d3a7a3 50%,#f8d7c8)}.envelope:after{clip-path:polygon(0 99%,50% 44%,100% 99%,100% 100%,0 100%);background:linear-gradient(#d5aa9f,#ffeed2)}.fold{z-index:2;transform-origin:top;clip-path:polygon(0 0,100% 0,52% 60%,48% 60%);background:linear-gradient(#fff3dc,#f3c8b4)}.fold:after{content:"";clip-path:polygon(0 0,50% 55%,100% 0,100% 1%,50% 56%,0 1%);background:#bd8555;position:absolute;inset:0}.address{z-index:1;color:#65394a;width:100%;font:italic clamp(1.3rem,6vw,1.8rem)var(--serif);position:absolute;bottom:9%}.envelope p{color:#fff5d8;letter-spacing:.07em;text-shadow:0 1px 6px #002e1e;width:100%;font-size:.86rem;position:absolute;top:112%}#dedication #wax{z-index:3;aspect-ratio:1;color:#ffdb99;background:radial-gradient(circle at 40% 32%,#df5767,#982341 57%,#660e2f 60%,#cc4956 67%,#72142d);border:0;border-radius:47% 55% 48% 57%/52% 47% 56% 49%;width:23%;padding:1.6%;transition:scale .35s;position:absolute;top:53%;left:50%;translate:-50% -50%;box-shadow:inset 1px 2px 3px #ffa887,0 3px #65152b,0 7px 11px #58243770}#wax svg{filter:drop-shadow(0 1px 1px #6c0f23);width:100%;display:block}#wax:focus-visible{outline-offset:5px;outline:2px solid #742143}@media (hover:hover){#wax:hover{scale:1.07}}#dedication:not([data-unsealed]) #parchment{visibility:hidden}#parchment{color:#4a273a;outline-offset:-9px;background:linear-gradient(95deg,#f4ddba,#fff6df 19%,#fff2d7 75%,#f2d8b0);border-radius:5px;outline:1px solid #bf8c4f;width:96%;margin:auto;padding:clamp(1rem,4vw,1.6rem);position:relative;box-shadow:inset 0 0 24px #a06f3440,0 18px 50px #240e3966}.letter-sky{background:radial-gradient(at 50% 92%,#ffce8d,#0000 65%),linear-gradient(#132900,#1e7c4b 60%,#e88897);border-radius:3px;position:relative;overflow:hidden}.horizon{background:linear-gradient(#0000 93%,#0c2405 93%);position:absolute;inset:58% 0 0}.horizon svg{width:100%;height:100%}.moonrise{filter:drop-shadow(0 0 18px #ffe79852);max-width:100%;height:clamp(8rem,30dvh,16rem);margin:auto;display:block;position:relative}#dedication .inscription{animation:none}#dedication-title{color:#522742;font:italic clamp(1.75rem,7vw,2.35rem)/1.1 var(--serif);margin:1.2rem auto .65rem}#dedication-message{color:#58384b;font:1.18rem/1.45 var(--serif);margin:.8rem auto 1.2rem}#dedication-message span{color:#923550;margin-top:.6rem;font-style:italic}#dedication #dedication-open{color:#fff0c8;font:italic 1.13rem var(--serif);background:linear-gradient(125deg,#653956,#492447);border:3px double #ffde9c;padding-inline:1.35rem;box-shadow:0 4px 8px #5c303a26}#dedication-open:focus-visible{outline-offset:2px;outline:2px solid #80365a}#dedication[data-unsealed] :is(.mail-back,.envelope){pointer-events:none;animation:2.55s both slip-away}[data-unsealed] #wax,[data-unsealed] .envelope p{animation:.52s both break-seal}[data-unsealed] .fold{animation:.95s .26s both lift-flap}[data-unsealed] .envelope .fold{animation:.95s .26s both lift-flap,10ms .73s both hide-fold}@keyframes hide-fold{to{visibility:hidden}}[data-unsealed] #parchment{animation:2.55s both unfold-letter}[data-unsealed] .moonrise{animation:1.6s 1.35s both rise}@keyframes rise{0%{opacity:0;transform:translateY(15%)scale(.78)}}@keyframes break-seal{to{opacity:0;transform:scale(1.22)rotate(-16deg)}}@keyframes lift-flap{to{transform:perspective(800px)rotateX(180deg)}}@keyframes slip-away{0%,43%{opacity:1;transform:none}69%{opacity:1}to{opacity:0;visibility:hidden;transform:translateY(92%)scale(.94)}}@keyframes unfold-letter{0%,34%{opacity:0;clip-path:inset(0 0 63%);transform:translateY(26%)scale(.78)}43%{opacity:1}73%{clip-path:inset(0 0 17%);transform:translateY(-5%)scale(.92)}96%,to{clip-path:inset(-20%);transform:none}}@media (prefers-reduced-motion:reduce){#dedication[data-unsealed] :is(.mail-back,.envelope){display:none}}@media (max-width:360px){#dedication #dedication-open{padding-inline:.8rem;font-size:1rem}}#dedication[data-celebrating] .prize{animation:1.8s .8s both farewell}@keyframes farewell{to{opacity:0;transform:scale(1.15)}}@supports (mask-composite:exclude){#dedication[data-celebrating]{-webkit-mask-composite:xor;animation:2.35s cubic-bezier(.55,0,.32,1) 1.35s both enter-garden;-webkit-mask-image:linear-gradient(#000,#000),radial-gradient(closest-side,#000 76%,#0000);mask-image:linear-gradient(#000,#000),radial-gradient(closest-side,#000 76%,#0000);-webkit-mask-position:50% 36%;mask-position:50% 36%;-webkit-mask-size:100% 100%,205vmax 205vmax;mask-size:100% 100%,205vmax 205vmax;-webkit-mask-repeat:no-repeat;mask-repeat:no-repeat;-webkit-mask-composite:xor;mask-composite:exclude}}@keyframes enter-garden{0%{-webkit-mask-size:100% 100%,1px 1px;mask-size:100% 100%,1px 1px}}@media (max-height:540px){#storybook[data-kind=first] .keepsake{height:7rem}#storybook[data-kind=medal] .decoration{font-size:8px}}@media (prefers-reduced-motion:reduce){#dedication[data-celebrating]{-webkit-mask:none;mask:none}}#book-downloads .binding{align-items:center;gap:.6rem;margin:.8rem 0;font-size:.84rem;display:flex}.binding input{width:1.15rem;min-height:1.15rem;accent-color:var(--primary)}.brand small{letter-spacing:.035em;color:var(--muted);margin-top:.22rem;font:500 .68rem/1.1 system-ui;display:block}.brand>span:last-child{font-size:1.4rem}.screen-title,#award-title,#dedication-title,.address,#medals button{overflow-wrap:anywhere}#dedication-message{white-space:pre-line;overflow-wrap:anywhere}.profile-chip{border:1px solid var(--line);background:var(--paper);max-width:9.5rem;min-height:44px;color:var(--ink);cursor:pointer;border-radius:999px;align-items:center;gap:.42rem;padding:.25rem .8rem .25rem .3rem;font:600 .82rem/1.1 system-ui,sans-serif;display:flex}.profile-chip:hover{background:var(--accent)}.profile-chip #profile-name{text-overflow:ellipsis;white-space:nowrap;overflow:hidden}.profile-initial{background:var(--button);width:2rem;height:2rem;color:var(--on-button);font:normal 1rem/1 var(--serif);border-radius:50%;flex:none;place-items:center;display:grid}.profile-initial:empty{display:none}.profile-chip:has(.profile-initial:empty){padding-left:.8rem}#profile-dialog form{outline:0;gap:.9rem;display:grid}#profile-dialog p{color:var(--muted);margin:0;line-height:1.45}.profile-choices{grid-template-columns:1fr 1fr;gap:.7rem;display:grid}.profile-choices button{border:1px solid var(--line);background:var(--accent);width:100%;min-height:8.5rem;color:var(--ink);font:normal clamp(1.15rem,5vw,1.45rem)/1.15 var(--serif);overflow-wrap:anywhere;cursor:pointer;border-radius:1.1rem;align-content:center;justify-items:center;gap:.55rem;padding:1rem .6rem;display:grid}.profile-choices button:hover{border-color:var(--primary)}.profile-choices button[aria-pressed=true]{border-color:var(--primary);box-shadow:0 0 0 2px var(--primary)inset}.profile-choices .profile-initial{width:3.3rem;height:3.3rem;font-size:1.6rem}#profile-dialog .text-button{justify-self:center}:root{--heart:#c2416c}:root[data-theme=dark]{--heart:#ff9cbc}#keepsake-cards{gap:.65rem;margin-top:.75rem;display:grid}#keepsake-cards:not(:has(>:not([hidden]))){display:none}.keepsake-card{border:1px solid var(--line);background:var(--paper);border-radius:1.05rem;gap:.5rem;max-width:none;padding:.85rem .95rem;display:grid}.keepsake-card h2{margin:0;font-size:1.3rem}.keepsake-card>button{justify-self:start}.keepsake-card>p{color:var(--muted);font-size:.86rem}.keepsake-list{color:var(--muted);gap:.3rem;margin:0;padding:0;font-size:.84rem;list-style:none;display:grid}.keepsake-quotes{gap:.55rem;display:grid}.keepsake-quotes p{gap:.1rem;display:grid}.keepsake-quotes small{color:var(--muted);font-size:.74rem;font-weight:600}.keepsake-quotes .family-note{margin:0;font-size:1.12rem}#line-mine{gap:.45rem;display:grid}#line-mine textarea{border:1px solid var(--line);width:100%;min-height:3.2rem;color:var(--ink);background:var(--bg);font:1rem/1.4 var(--serif);resize:vertical;border-radius:.6rem;padding:.5rem .65rem}#away-heart .icon,.heart-button .icon{width:1rem;height:1rem}.heart-button[aria-pressed=true]{color:var(--heart)}.heart-button[aria-pressed=true] .icon{fill:currentColor}.heart-mark{vertical-align:-.12em;color:var(--heart);margin-left:.3rem;display:inline-flex}.heart-mark .icon{fill:currentColor;stroke:none;width:.9rem;height:.9rem}.birth-facts{grid-template-columns:repeat(auto-fit,minmax(8.5rem,1fr));gap:.5rem .9rem;margin:.35rem 0 .2rem;display:grid}.birth-facts dt{color:var(--muted);letter-spacing:.06em;text-transform:uppercase;font-size:.72rem;font-weight:650}.birth-facts dd{font:1.1rem/1.3 var(--serif);margin:0}#birth-story .family-note{margin-bottom:.4rem}.days-list,.growth-list{gap:.55rem;margin:.3rem 0 0;padding:0;list-style:none;display:grid}.days-list li{border:1px solid var(--line);background:var(--bg);border-radius:.8rem;gap:.35rem;padding:.7rem .8rem;display:grid}.days-list h3{color:var(--muted);font:650 .74rem/1.3 system-ui,sans-serif}.days-list p{gap:.05rem;display:grid}.days-list small{color:var(--muted);font-size:.72rem;font-weight:600}.days-list .family-note{margin:0;font-size:1.1rem}.growth-list li{border-bottom:1px solid var(--line);flex-wrap:wrap;justify-content:space-between;align-items:center;gap:.2rem .6rem;padding:.35rem .1rem;font-size:.85rem;display:flex}.growth-fields{grid-template-columns:repeat(2,minmax(0,1fr));gap:.55rem .65rem;display:grid}#growing .chart{margin-top:.35rem}#signature-pad{gap:.4rem;margin-top:.75rem;display:grid}#signature-pad h4{margin:0;font-size:.85rem}#signature-canvas{aspect-ratio:3;border:1px dashed var(--line);background:var(--bg);width:100%;max-width:22rem;color:var(--ink);touch-action:none;cursor:crosshair;border-radius:.7rem}#award-signature{fill:none;stroke:#ffe7c4;stroke-width:2.2px;stroke-linecap:round;stroke-linejoin:round;width:min(12rem,60%);margin:.3rem auto 0;display:block}#award-signature[hidden]{display:none}#storybook[data-kind=chapter]{--sky:#1d2340;--glow:#995c73}#storybook[data-kind=chapter] :is(.crown,.violet){display:inline}#storybook[data-kind=chapter] #award-detail{white-space:pre-line;text-wrap:pretty;font:1.05rem/1.5 var(--serif);display:block;overflow:visible}.celebration-receipt{background:linear-gradient(115deg,var(--paper)52%,var(--moment-fill))}@supports (color:color-mix(in lab, red, red)){.celebration-receipt{background:linear-gradient(115deg,var(--paper)52%,color-mix(in srgb,var(--moment-fill)75%,var(--paper)))}}.celebration-seal:after{content:"";border:2px solid var(--moment-color);opacity:0;border-radius:50%;position:absolute;inset:0}#care-celebration[data-visible] .celebration-seal:after{animation:seal-ripple 1.8s .3s var(--motion-ease)backwards}#care-celebration[data-visible] .celebration-seal .icon{animation:seal-bloom .8s .12s var(--motion-settle)backwards}@keyframes seal-ripple{0%{opacity:.5;scale:1}to{opacity:0;scale:1.8}}@keyframes seal-bloom{0%{opacity:0;rotate:-12deg;scale:.6}}.celebration-receipt #celebration-path{color:var(--primary);font-variant-numeric:tabular-nums;margin-top:.32rem;font-size:.74rem;font-weight:650}#celebration-path:empty{display:none}.path-bar{background:var(--accent);border-radius:1rem;height:.42rem;display:block;position:relative;overflow:hidden}.path-bar:after{content:"";width:calc(var(--progress,0)*100%);border-radius:inherit;background:linear-gradient(90deg,var(--flower),var(--primary));animation:path-fill 1.2s .25s var(--motion-settle)backwards;inset-block:0;position:absolute;left:0}@keyframes path-fill{0%{width:calc(var(--from,0)*100%)}}#milestones:not([open]) .path-bar:after{animation:none}#medals-help{color:var(--muted);margin:0 0 .7rem;font-size:.84rem}#path-ahead{border-top:1px dashed var(--line);margin-top:1rem;padding-top:.9rem}#path-ahead h3{font:400 1.3rem/1.2 var(--serif);letter-spacing:-.02em;margin:0 0 .6rem}#path-list{gap:.5rem;margin:0;padding:0;list-style:none;display:grid}#path-list li{border:1px solid var(--line);background:var(--paper);border-radius:.95rem;grid-template-columns:auto minmax(0,1fr);align-items:center;gap:.32rem .8rem;padding:.7rem .8rem;display:grid}#path-list .icon{width:2.5rem;height:2.5rem;color:var(--muted);background:var(--accent);box-shadow:0 0 0 1.5px var(--line),inset 0 0 0 3px var(--paper);border-radius:50%;grid-row:span 3;padding:.55rem}#path-list strong{font:400 1.08rem/1.2 var(--serif)}#path-list small{color:var(--muted);font-variant-numeric:tabular-nums;font-size:.74rem}#milestones[open] :is(#medals button,#path-list li){animation:card-arrive .55s var(--motion-settle)backwards}#milestones[open] :is(#medals button,#path-list li):nth-child(2){animation-delay:60ms}#milestones[open] :is(#medals button,#path-list li):nth-child(3){animation-delay:.12s}#milestones[open] :is(#medals button,#path-list li):nth-child(n+4){animation-delay:.18s}#award-path{max-width:17rem;animation:lettering .8s .9s var(--motion-settle)backwards;gap:.4rem;margin:0 auto 1rem;display:grid}#award-path p{color:#f6dfc4;font-size:.76rem}#award-path strong{color:var(--gold);font-weight:650}#award-path small{color:#d9f0e6;font-variant-numeric:tabular-nums;font-size:.74rem}#award-path .path-bar{background:#ffffff21}#award-path .path-bar:after{background:linear-gradient(90deg,#f4bd8f,var(--gold));animation-duration:1.5s;animation-delay:1.25s;box-shadow:0 0 12px #ffe1a2aa}.keepsake-card:not([hidden]){animation:card-arrive .6s var(--motion-settle)backwards}.keepsake-card[data-leaving]{opacity:0;transition:opacity .32s var(--motion-ease),scale .32s var(--motion-ease),translate .32s var(--motion-ease);translate:0 -.3rem;scale:.98}@keyframes card-arrive{0%{opacity:0;translate:0 .55rem}}.keepsake-card:has(>.keepsake-seal){grid-template-columns:auto minmax(0,1fr);column-gap:.85rem}.keepsake-card:has(>.keepsake-seal)>:not(.keepsake-seal){grid-column:2}.keepsake-card:has(>.keepsake-seal)>button{justify-self:start;margin-top:.15rem}#hearts-card{background:linear-gradient(125deg,var(--paper)52%,var(--rose))}@supports (color:color-mix(in lab, red, red)){#hearts-card{background:linear-gradient(125deg,var(--paper)52%,color-mix(in srgb,var(--rose)80%,var(--paper)))}}#home-tip{background:linear-gradient(125deg,var(--paper)52%,var(--accent))}@supports (color:color-mix(in lab, red, red)){#home-tip{background:linear-gradient(125deg,var(--paper)52%,color-mix(in srgb,var(--accent)80%,var(--paper)))}}.keepsake-seal{background:var(--accent);width:2.75rem;height:2.75rem;color:var(--primary);border-radius:50%;grid-row:span 3;align-self:start;place-items:center;display:grid}.keepsake-seal .icon{fill:none;stroke:currentColor;stroke-width:1.7px;stroke-linecap:round;stroke-linejoin:round;width:1.3rem;height:1.3rem}#hearts-card .keepsake-seal{background:var(--rose);color:var(--heart)}#hearts-card .keepsake-seal .icon{fill:currentColor;stroke:none;animation:2.2s ease-in-out .7s 2 backwards heartbeat}.home-steps{color:var(--ink);gap:.4rem;margin:0;padding-left:1.25rem;font-size:.86rem;line-height:1.45;display:grid}.home-steps:empty{display:none}.home-steps li::marker{color:var(--primary);font-weight:650}.home-steps .icon{vertical-align:-.2em;width:1.05rem;height:1.05rem;color:var(--primary)}.home-steps b{font-weight:650}#home-settings .home-steps{margin-top:.5rem}@keyframes heartbeat{0%,45%,to{scale:1}14%{scale:1.14}28%{scale:1.04}}.heart-button{align-items:center;gap:.35rem;display:inline-flex}.heart-button[aria-pressed=true] .icon{animation:heart-fill .6s var(--motion-settle)}@keyframes heart-fill{40%{scale:1.2}}body{padding-inline:env(safe-area-inset-left)env(safe-area-inset-right)}.shell{padding-top:calc(1rem + env(safe-area-inset-top))}.feed-next{color:var(--primary);margin-top:.2rem;font-size:.71rem;font-weight:650;line-height:1.32}.feed-next:empty{display:none}.side-choices label{min-height:44px}.when-title{color:var(--muted);margin-bottom:-.4rem;font-size:.85rem}.when-chips{flex-wrap:wrap;gap:.35rem;display:flex}.when-chips label{border:1px solid var(--line);background:var(--paper);min-height:40px;color:var(--primary);cursor:pointer;transition:background-color var(--motion-quick)var(--motion-ease),color var(--motion-quick)var(--motion-ease),scale var(--motion-quick)var(--motion-settle);border-radius:2rem;align-items:center;padding:.3rem .75rem;font-size:.78rem;font-weight:650;display:inline-flex;position:relative}.when-chips input{opacity:0;width:1px;height:1px;min-height:0;padding:0;position:absolute}.when-chips label:has(input:checked){background:var(--button);border-color:var(--button);color:var(--on-button)}.when-chips label:has(input:focus-visible){outline:2px solid var(--focus);outline-offset:2px}.when-chips label:active{scale:.97}#entry-when{margin:0}#entry-side:not([hidden]){animation:card-arrive .4s var(--motion-settle)backwards}.turn-back{animation:turn-back .45s var(--motion-settle)}.turn-forward{animation:turn-forward .45s var(--motion-settle)}@keyframes turn-back{0%{opacity:.25;translate:-1.4rem}}@keyframes turn-forward{0%{opacity:.25;translate:1.4rem}}@media (min-width:48rem){.shell{padding-top:calc(1.35rem + env(safe-area-inset-top))}}@property --tw-rotate-x{syntax:"*";inherits:false}@property --tw-rotate-y{syntax:"*";inherits:false}@property --tw-rotate-z{syntax:"*";inherits:false}@property --tw-skew-x{syntax:"*";inherits:false}@property --tw-skew-y{syntax:"*";inherits:false}@property --tw-blur{syntax:"*";inherits:false}@property --tw-brightness{syntax:"*";inherits:false}@property --tw-contrast{syntax:"*";inherits:false}@property --tw-grayscale{syntax:"*";inherits:false}@property --tw-hue-rotate{syntax:"*";inherits:false}@property --tw-invert{syntax:"*";inherits:false}@property --tw-opacity{syntax:"*";inherits:false}@property --tw-saturate{syntax:"*";inherits:false}@property --tw-sepia{syntax:"*";inherits:false}@property --tw-drop-shadow{syntax:"*";inherits:false}@property --tw-drop-shadow-color{syntax:"*";inherits:false}@property --tw-drop-shadow-alpha{syntax:"<percentage>";inherits:false;initial-value:100%}@property --tw-drop-shadow-size{syntax:"*";inherits:false}</style>
</head>
<body>
<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0" style="position:absolute" aria-hidden="true">
  <defs>
    <path id="spark" d="M0-8Q1-1 6 0Q1 1 0 8Q-1 1-6 0Q-1-1 0-8"/>
    <g id="sky-stars" fill="#ffe5b7">
      <use href="#spark" x="48" y="42"/><use href="#spark" x="134" y="27"/><use href="#spark" x="78" y="97"/>
      <path stroke="currentColor" stroke-width="2.6" stroke-linecap="round" d="M61 24h0m61 55h0M27 87h0m129-29h0M64 63h0m45-49h0"/>
    </g>
    <symbol id="i-letter" viewBox="0 0 24 24"><rect x="2" y="5" width="20" height="14" rx="3"/><path d="m3 7 9 7 9-7"/></symbol>
    <symbol id="i-moon" viewBox="0 0 24 24"><path d="M13 3a9 9 0 1 0 8 12 8 8 0 0 1-8-12Z"/><path d="M18 3v6m-3-3h6"/></symbol>
    <symbol id="i-nurse" viewBox="0 0 24 24"><circle cx="10" cy="6" r="3"/><circle cx="17" cy="12" r="2.4"/><path d="M4 21v-7q0-5 5-4l5 5M7 14q5 10 14 1M7 21v-4"/></symbol>
    <symbol id="i-milk" viewBox="0 0 24 24"><path d="M8 8V5q0-1 2-1 2-5 4 0 2 0 2 1v3M7 8h10v12q0 2-2 2H9q-2 0-2-2ZM7 13q3-2 5 0t5 0M7 17h3"/></symbol>
    <symbol id="i-dirty" viewBox="0 0 24 24"><path d="M6 14a3 3 0 0 0 0 6h12a3 3 0 0 0 0-6Zm2 0a3 3 0 0 1 0-6h8a3 3 0 0 1 0 6M9 8q4-2 2-6 6 1 5 6"/></symbol>
    <symbol id="i-both" viewBox="0 0 24 24"><use href="#i-diaper" width="19" height="19" y="4"/><use href="#i-drop" x="12" width="12" height="14"/></symbol>
    <g id="meadow">
      <path fill="#6ab27c" opacity=".45" d="M-50 196Q145 89 232 118V230H-50Z"/>
      <path fill="#256e34" d="M-50 173Q73 128 226 202V235H-50Z"/>
      <path fill="#043a12" d="M-50 224Q86 165 234 156V235H-50Z"/>
      <path fill="#062a0b" d="M0 220Q97 148 209 184V230H0Z"/>
      <svg x="115" y="50" width="92" height="150" color="#abe7d4" viewBox="45 20 200 205" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M83 222c27-29 49-72 54-147m-29 122c5-40-6-73-40-91m52 65c22-24 48-47 78-59m-54 27c16-25 25-54 23-82m-36 127c32-19 57-32 98-36"/>
      <path fill="#6bac7f3b" d="M112 180c-10-22-20-32-43-33 7 18 19 33 43 33Zm16-31c-12-12-19-26-18-44 17 7 23 25 18 44Zm30 10c6-16 18-28 37-28-7 16-18 29-37 28Zm8-74c-7-10-8-22-4-33 7 7 9 18 4 33Zm16 79c12-4 26-2 41 8-17 6-33 3-41-8Z"/>
      <path fill="#e2f5ea" d="M138 74c-7 4-13-1-11-7-8 2-12-5-8-10-8-3-8-12-1-14-4-6 0-12 7-10 0-8 8-11 13-5 6-7 15-3 14 4 8-2 13 4 9 11 8 2 9 10 1 15 4 5 1 12-7 11 0 7-11 9-17 5Z"/>
      <path stroke-opacity=".78" d="M139 52c-11-8-15-12-15-18m15 18c1-10 6-16 13-20m-13 20c13-4 20-5 23-8m-23 8c8 7 14 13 16 17m-16-17c-9 4-13 10-12 15m12-15c-1 9-2 16-1 22"/><circle cx="139" cy="52" r="4.2" fill="#6bb78c"/>
      <path fill="#faedf5" d="M70 109c-5 1-9-3-8-8-6 1-10-4-7-9-5-3-4-9 2-11-1-6 5-10 10-6 5-4 11-1 11 4 6-1 10 5 6 10 5 3 4 10-3 12 0 6-7 10-11 8Z"/><path d="M69 92l-8-11m8 11 8-12m-8 12 13 8m-13-8 1 16"/><circle cx="69" cy="92" r="3" fill="#74bca4"/>
      <path fill="#faedf5" d="M199 115c-7 1-11-4-8-9-6-2-5-9 0-11-2-6 5-10 9-6 4-5 10-3 12 3 7 0 9 6 5 10 4 5-1 10-7 10-1 6-8 7-11 3Z"/><path d="m203 102-3-13m3 13 10-8m-10 8 7 10m-7-10-12 4"/><circle cx="203" cy="102" r="3" fill="#74bca4"/>
      <path d="M222 150c-1-6 3-11 10-11 6 0 10 5 8 10-2 7-12 7-18 1Zm-55-94c-2-4-1-9 2-12 5-3 12 0 12 5 0 6-8 10-14 7Z"/>
      </svg>
    </g>
    <radialGradient id="fur" cx=".4" cy=".3" r=".75"><stop stop-color="#fffcf3"/><stop offset=".72" stop-color="#ffebd9"/><stop offset="1" stop-color="#e9b7b8"/></radialGradient>
    <linearGradient id="honey" x2=".4" y2="1"><stop stop-color="#fffee2"/><stop offset=".55" stop-color="#ffda77"/><stop offset="1" stop-color="#f69136"/></linearGradient>
    <g id="blossom">
      <use href="#petal-pair"/><use href="#petal-pair" transform="rotate(60)"/><use href="#petal-pair" transform="rotate(120)"/>
      <circle r="13" fill="url(#honey)" stroke="#fff4cc" stroke-width="3"/>
    </g>
    <g id="sprig" stroke="currentColor" fill="none" stroke-linecap="round">
      <path pathLength="1" d="M0 0Q-36-2-49-38M-16-3Q-20-16-31-17Q-29-7-16-3ZM-33-14Q-34-24-30-30Q-26-22-33-14ZM-29-11Q-40-17-49-12Q-39-6-29-11ZM-43-26Q-53-34-60-30Q-55-22-43-26Z"/>
      <circle cx="-50" cy="-42" r="3" fill="currentColor"/>
    </g>
    <g id="buttercup">
      <g fill="#ffe08a" stroke="#fff6d4" stroke-width="3"><ellipse id="cup-petal" cy="-26" rx="18" ry="24"/><use href="#cup-petal" transform="rotate(72)"/><use href="#cup-petal" transform="rotate(144)"/><use href="#cup-petal" transform="rotate(216)"/><use href="#cup-petal" transform="rotate(288)"/></g>
      <circle r="12" fill="#f2a23c" stroke="#fff1c2" stroke-width="3"/>
    </g>
    <symbol id="i-star" viewBox="0 0 24 24"><path d="m12 2 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z"/></symbol>
  <symbol id="i-flower" viewBox="0 0 24 24"><path d="M12 10.4c-4.4-6.3 4.4-7.5 2.2-1 6.2-3.5 8.5 4 1.6 4-1.3 6.4-8.6 3.4-5.6-.6-6.6 1.4-6.1-6.6 1.8-2.4Z"/><circle cx="13" cy="12" r="1.5"/></symbol>
    <symbol id="i-temp" viewBox="0 0 24 24"><path d="M10 13.3V6a2 2 0 1 1 4 0v7.3a4 4 0 1 1-4 0Z"/><path d="M12 11v6"/></symbol>
    <symbol id="i-drop" viewBox="0 0 24 24"><path d="M12 3c3 4.5 6 7.6 6 11a6 6 0 0 1-12 0c0-3.4 3-6.5 6-11Z"/><path d="M9 15a3 3 0 0 0 2 2"/></symbol>
    <symbol id="i-feed" viewBox="0 0 24 24"><path d="m5 14 8-8 5 5-8 8a2 2 0 0 1-3 0l-2-2a2 2 0 0 1 0-3Zm8-8 1.5-1.5 5 5L18 11M16 6l1-2a1.4 1.4 0 0 1 2 0l1 1a1.4 1.4 0 0 1 0 2l-2 1M8 11l2 2m0-4 2 2"/></symbol>
    <symbol id="i-diaper" viewBox="0 0 24 24"><path d="M4 7h16v4c0 5-2 7-8 7s-8-2-8-7V7Zm0 4c3 0 5 2 6 6m10-6c-3 0-5 2-6 6M6 9h3m6 0h3"/></symbol>
    <symbol id="i-plus" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></symbol>
    <symbol id="i-check" viewBox="0 0 24 24"><path d="m5 12 4 4L19 6"/></symbol>
    <symbol id="i-chevron" viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></symbol>
    <symbol id="i-calendar" viewBox="0 0 24 24"><rect x="4" y="6" width="16" height="14" rx="2"/><path d="M8 4v4m8-4v4M4 11h16"/></symbol>
    <symbol id="i-archive" viewBox="0 0 24 24"><path d="M3 4h18v5H3Zm2 5v11h14V9m-9 4h4"/></symbol>
    <symbol id="i-wifi" viewBox="0 0 24 24"><path d="M2 8Q12-1 22 8M5 12Q12 5 19 12M8 16Q12 12 16 16"/><circle cx="12" cy="19" r="1"/></symbol>
    <symbol id="i-settings" viewBox="0 0 24 24"><path d="m10 3-.5 2.3-1.7.9-2.2-.7-2 3.5 1.7 1.6v2.8l-1.7 1.6 2 3.5 2.2-.7 1.7.9.5 2.3h4l.5-2.3 1.7-.9 2.2.7 2-3.5-1.7-1.6v-2.8l1.7-1.6-2-3.5-2.2.7-1.7-.9L14 3z"/><circle cx="12" cy="12" r="2.8"/></symbol>
    <symbol id="i-close" viewBox="0 0 24 24"><path d="m6 6 12 12M18 6 6 18"/></symbol>
  </defs>
  <symbol id="i-home" viewBox="0 0 24 24"><path d="m3 10 9-7 9 7v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 21v-7h6v7"/></symbol>
  <symbol id="i-heart" viewBox="0 0 24 24"><path d="M20.8 5.6a4.7 4.7 0 0 0-6.7 0L12 7.7 9.9 5.6a4.7 4.7 0 0 0-6.7 6.7l8.8 8.8 8.8-8.8a4.7 4.7 0 0 0 0-6.7Z"/></symbol>
</svg>
<main class="shell">
  <header class="mast flex items-center justify-between">
    <div class="brand"><span class="mark"><svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.45" aria-hidden="true"><use href="#i-flower"/></svg></span><span>Clover<small>Nursery Companion</small></span></div>
    <p class="sr-only" id="network" role="status">Connecting</p>
    <div class="mast-actions">
      <button id="profile-open" class="profile-chip" type="button" aria-haspopup="dialog" hidden><span class="profile-initial" aria-hidden="true"></span><span id="profile-name"></span></button>
      <button id="settings-open" class="icon-button" type="button" aria-label="Settings" aria-haspopup="dialog" data-state="connecting"><svg class="icon" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linejoin="round" aria-hidden="true"><use href="#i-settings"/></svg></button>
    </div>
  </header>
  <nav class="app-nav" aria-label="Nursery navigation">
    <button id="pending-shortcut" class="pill" type="button" aria-controls="pending-sync" hidden>
      <svg class="icon" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 7v5l3 2"/><circle cx="12" cy="12" r="8"/></svg>
      <span></span>
    </button>
    <div class="nav-links grid grid-cols-4">
      <a href="#" data-view="today" aria-current="page"><svg class="icon" aria-hidden="true"><use href="#i-home"/></svg><span>Today</span></a>
      <a href="#journal" data-view="journal"><svg class="icon" aria-hidden="true"><use href="#i-calendar"/></svg><span>Journal</span></a>
      <a href="#room" data-view="room"><svg class="icon" aria-hidden="true"><use href="#i-temp"/></svg><span>Room</span></a>
      <a href="#book" data-view="firsts"><svg class="icon" aria-hidden="true"><use href="#i-heart"/></svg><span>Book</span></a>
    </div>
  </nav>
  <section id="view-today" class="app-view" aria-labelledby="today-heading">
    <div class="welcome">
      <p id="today-date" class="day-label"></p>
      <h1 id="today-heading" class="screen-title" tabindex="-1"><span id="chapter">Today with</span> <em>Baby</em></h1>
      <svg class="meadow" viewBox="0 0 180 220" preserveAspectRatio="xMaxYMax meet" aria-hidden="true">
        <use href="#sky-stars" class="starlight"/>
        <g class="orb" fill="#ffdfaa">
          <circle cx="94" cy="51" r="33" opacity=".12"/>
          <circle cx="94" cy="51" r="26" opacity=".16"/>
          <circle class="sun" cx="94" cy="51" r="19"/>
          <path class="moon" d="M101 31a21 21 0 1 0 13 31 19 19 0 0 1-13-31Z"/>
        </g>
        <use href="#meadow"/>
        <g id="season-art"></g>
        <g transform="translate(100 150)">
          <g id="clover-body" fill="url(#fur)">
            <circle cx="25" cy="13" r="7"/>
            <ellipse cx="8" cy="11" rx="17" ry="18"/>
            <ellipse cx="-2" cy="26" rx="13" ry="5"/>
            <path d="M-6 8q-8 13-3 15t8-12" stroke="#dda59e" stroke-width=".8"/>
            <g id="clover-head">
              <g class="ears"><ellipse rx="6.5" ry="20" transform="translate(-11 -32) rotate(-19)"/><ellipse rx="7" ry="21" transform="translate(2 -33) rotate(14)"/>
              <g fill="#f4a9b5"><ellipse rx="3" ry="13" transform="translate(-11 -32) rotate(-19)"/><ellipse rx="3.3" ry="14" transform="translate(2 -33) rotate(14)"/></g></g>
              <path d="M-23-10C-21-30 10-32 14-11C20 13-19 15-24 1Q-26-4-23-10"/>
              <ellipse cx="-17" cy="0" rx="8" ry="6" fill="#fffaf0"/>
              <ellipse cx="-6" cy="-1" rx="4.4" ry="2.4" fill="#faa8ae"/>
              <g class="blink"><ellipse cx="-13" cy="-12" rx="2.65" ry="3.4" fill="#502743"/><circle cx="-13.8" cy="-13.3" r=".95" fill="white"/></g>
              <g fill="none" stroke="#502743" stroke-linecap="round">
                <path class="sleeping" d="M-17-12q3 3 7 0l1.5-1m-3 2.2 1 1" stroke-width="1.6"/>
                <path d="M-21-2v3q2 4 5 0" stroke-width="1.25"/>
              </g>
              <path d="M-24-4Q-21-6-18-4Q-21 1-24-4" fill="#743751"/>
              <use href="#blossom" transform="translate(6 -21) scale(.105)"/>
            </g>
          </g>
          <path id="clover-kiss" fill="#ffadcb" d="M-30-16q-17-10-8-13 5-2 8 4 4-7 8-3 5 4-8 12"/>
        </g>
        <g id="garden-plants"></g>
        <g id="garden-lights"></g>
      </svg>
      <button id="clover" type="button" aria-label="Say hello to Clover"></button>
      <p id="child-age" hidden></p>
      <div class="environment">
      <div>
        <dl class="readings">
          <div class="reading"><dt><svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" aria-hidden="true"><use href="#i-temp"/></svg>Temperature</dt><dd id="temperature">&mdash;</dd></div>
          <div class="reading"><dt><svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" aria-hidden="true"><use href="#i-drop"/></svg>Humidity</dt><dd id="humidity">&mdash;</dd></div>
        </dl>
      </div>
    </div>
    <p id="sensor-note" class="sensor-note" role="status"></p>
    </div>
    <section class="hero" aria-label="Log care">
    <div class="entries grid grid-cols-2">
      <div class="entry" data-entry="feed">
        <span class="icon-pad"><svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><use href="#i-feed"/></svg></span>
        <div id="last-feed-summary" class="entry-summary"><h2><button class="entry-jump" data-jump-kind="feed" type="button" aria-controls="timeline" disabled>Last feed<svg class="icon" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><use href="#i-chevron"/></svg></button></h2><p id="feed" class="age">&mdash;</p><p id="feed-meta" class="event-meta"></p><p id="feed-next" class="feed-next"></p></div>
        <div id="feed-timer-summary" hidden><h2 id="feed-timer-state">Feed in progress</h2><p class="age" id="feed-timer-elapsed"></p><p class="event-meta">Breastfeeding</p></div>
        <button class="action" type="button" data-event="feed" aria-label="Log feed"><svg class="icon plus" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><use href="#i-plus"/></svg><svg class="icon success" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><use href="#i-check"/></svg><span>Log feed</span></button>
        <p id="shared-feed-timer" class="shared-feed-timer" hidden></p>
      </div>
      <div class="entry diaper" data-entry="diaper">
        <span class="icon-pad"><svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><use href="#i-diaper"/></svg></span>
        <div class="entry-summary"><h2><button class="entry-jump" data-jump-kind="diaper" type="button" aria-controls="timeline" disabled>Last diaper<svg class="icon" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><use href="#i-chevron"/></svg></button></h2><p id="diaper" class="age">&mdash;</p><p id="diaper-meta" class="event-meta"></p></div>
        <button class="action" type="button" data-event="diaper" aria-label="Log diaper"><svg class="icon plus" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><use href="#i-plus"/></svg><svg class="icon success" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><use href="#i-check"/></svg><span>Log diaper</span></button>
      </div>
    </div>
    <div id="pending-sync" class="pending-sync" hidden>
      <p id="pending-count" class="feedback"></p>
      <button id="sync-entries" class="action" type="button" aria-describedby="pending-count">Sync entries</button>
      <details id="pending-review" class="pending-review">
        <summary>Review pending entries</summary>
        <ul id="pending-list" class="timeline"></ul>
      </details>
    </div>
    <div class="receipt">
      <p id="feedback" class="feedback" role="status"></p>
      <button id="retry-connection" class="text-button" type="button" hidden>Retry connection</button>
      <button id="undo" class="text-button" type="button" hidden>Undo</button>
    </div>
  </section>
    <div id="garden-actions">
      <button id="reflect" type="button" hidden><svg class="icon" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.6" aria-hidden="true"><use href="#i-moon"/></svg><span>Today’s garden</span><svg class="icon" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.6" aria-hidden="true"><use href="#i-chevron"/></svg></button>
      <button id="mail-alert" type="button" hidden><svg class="icon" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.6" aria-hidden="true"><use href="#i-letter"/></svg><span>A letter from Family</span></button>
      <button id="chapter-open" type="button" hidden><svg class="icon" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.6" aria-hidden="true"><use href="#i-star"/></svg><span>A new chapter</span></button>
    </div>
    <div id="keepsake-cards">
      <section id="away-card" class="keepsake-card" aria-labelledby="away-title" hidden>
        <h2 id="away-title">While you were away</h2>
        <p id="away-summary"></p>
        <ul id="away-list" class="keepsake-list"></ul>
        <div class="family-actions">
          <button id="away-heart" class="action" type="button"><svg class="icon" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><use href="#i-heart"/></svg><span>Send a heart</span></button>
          <button id="away-done" class="text-button" type="button">Got it</button>
        </div>
      </section>
      <section id="hearts-card" class="keepsake-card" aria-labelledby="hearts-title" hidden>
        <span class="keepsake-seal" aria-hidden="true"><svg class="icon"><use href="#i-heart"/></svg></span>
        <h2 id="hearts-title"></h2>
        <ul id="hearts-list" class="keepsake-list"></ul>
        <button id="hearts-done" class="pill" type="button">Thank you</button>
      </section>
      <form id="line-form" class="keepsake-card" aria-labelledby="line-title" hidden>
        <h2 id="line-title">Today in one line</h2>
        <div id="line-other" class="keepsake-quotes" hidden></div>
        <div id="line-mine">
          <label>One thing about today you want to keep<textarea name="text" rows="2" maxlength="140" placeholder="A small thing worth remembering…"></textarea></label>
          <div class="family-actions"><button class="pill" type="submit">Save line</button><span id="line-status" class="feedback" role="status"></span></div>
        </div>
      </form>
      <section id="home-tip" class="keepsake-card" aria-labelledby="home-tip-title" hidden>
        <span class="keepsake-seal" aria-hidden="true"><svg class="icon"><use href="#i-home"/></svg></span>
        <h2 id="home-tip-title">Keep Clover one tap away</h2>
        <ol class="home-steps"></ol>
        <button id="home-tip-done" class="pill" type="button">Got it</button>
      </section>
      <section id="on-this-day" class="keepsake-card" aria-labelledby="on-this-day-title" hidden>
        <h2 id="on-this-day-title">On this day</h2>
        <ul id="on-this-day-list" class="keepsake-list keepsake-quotes"></ul>
      </section>
    </div>
    <section id="recent-care" class="recent-care" aria-labelledby="recent-care-title" hidden>
      <h2 id="recent-care-title">Recent activity</h2>
      <ol id="recent-care-list" class="timeline"></ol>
      <p id="recent-care-empty" class="today-note" hidden>Baby’s first feed or change will appear here.</p>
    </section>
  <details id="wifi-setup" hidden>
    <summary>Connect to home Wi-Fi</summary>
    <form id="wifi-form" method="post" action="/api/wifi">
      <p id="wifi-note" role="status">Enter your 2.4 GHz network details.</p>
      <label>Wi-Fi name <input name="ssid" required maxlength="32" autocapitalize="none" spellcheck="false"></label>
      <label>Wi-Fi password <input name="password" type="password" required minlength="8" maxlength="64" autocomplete="off"></label>
      <button id="wifi-submit" class="action" type="submit">Join Wi-Fi</button>
    </form>
  </details>
  </section>
  <section id="view-journal" class="app-view" aria-labelledby="journal-title" hidden>
  <div id="journal-area">
  <section class="today" aria-labelledby="journal-title">
    <p class="folio">Baby · Day by day</p>
    <div class="journal-heading"><h1 id="journal-title" class="screen-title" tabindex="-1">Care journal</h1><button id="today-button" class="text-button" type="button" hidden>Back to today</button></div>
    <nav class="day-nav" id="day-nav" aria-label="Journal date">
      <button id="previous-day" class="pill day-arrow" type="button" aria-label="Previous day"><svg class="icon" style="rotate:90deg" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><use href="#i-chevron"/></svg></button>
      <button id="history-toggle" class="pill date-trigger" type="button" aria-expanded="false" aria-controls="history-tools" aria-label="Choose journal date">
        <svg class="icon" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true" viewBox="0 0 24 24"><use href="#i-calendar"/><path fill="currentColor" stroke="none" d="M12 18c-8-5-1-7 0-4 1-3 8-1 0 4"/></svg>
        <span><span class="date-name" id="today">Today</span><span class="date-caption" id="day-caption"></span></span>
      </button>
      <button id="next-day" class="pill day-arrow" type="button" aria-label="Next day" disabled><svg class="icon" style="rotate:-90deg" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><use href="#i-chevron"/></svg></button>
    </nav>
    <div id="history-tools" class="history-tools" hidden>
      <button id="last-24-hours" type="button" class="pill">Last 24 hours</button>
      <label for="history-date">Go to date<input id="history-date" type="date" min="2024-01-01"></label>
      <a id="export-view" class="export-link" download hidden title="Download the selected date range and entry type">Export view</a>
    </div>
    <div class="journal-toolbar">
      <div class="journal-filters" role="group" aria-label="Filter care journal">
        <button class="pill" type="button" data-journal-kind="" aria-pressed="true" disabled>All</button>
        <button class="pill" type="button" data-journal-kind="feed" aria-pressed="false" disabled>Feeds</button>
        <button class="pill" type="button" data-journal-kind="diaper" aria-pressed="false" disabled>Diapers</button>
      </div>
      <details id="journal-add" class="journal-add" hidden>
        <summary>Add missed entry</summary>
        <div class="journal-actions">
          <button class="pill" type="button" data-backdate="feed">Log past feed</button>
          <button class="pill" type="button" data-backdate="diaper">Log past diaper</button>
        </div>
      </details>
    </div>
    <p id="journal-totals" class="journal-totals" aria-live="polite"></p>
    <p id="journal-feedback" class="journal-feedback" role="status"></p>
    <div class="receipt"><p id="journal-save-feedback" class="feedback" role="status"></p><button id="journal-undo" class="text-button" type="button" hidden>Undo</button></div>
    <ul class="timeline" id="timeline" aria-label="Care events"></ul>
    <div class="journal-empty"><p class="today-note" id="today-note" role="status">Loading care entries…</p></div>
    <button class="earlier" id="earlier" type="button" hidden>Show earlier entries</button>
  </section>
  </div>
  </section>
  <section id="view-room" class="app-view" aria-labelledby="room-heading" hidden>
    <p class="folio">Baby’s nursery</p>
    <h1 id="room-heading" class="screen-title" tabindex="-1">Room trends</h1>
    <dl class="room-now grid grid-cols-2">
      <div><dt>Temperature now</dt><dd id="room-temperature">—</dd></div>
      <div><dt>Humidity now</dt><dd id="room-humidity">—</dd></div>
    </dl>
    <p id="room-status" class="sensor-note" role="status"></p>
  <details id="room-trends" class="today-card trend-card">
    <summary>Room trends</summary>
    <div id="trend-windows" class="trend-windows" role="group" aria-label="Room trend time range" hidden>
      <button class="pill" type="button" data-hours="1" aria-pressed="false">1 hour</button>
      <button class="pill" type="button" data-hours="6" aria-pressed="false">6 hours</button>
      <button class="pill" type="button" data-hours="24" aria-pressed="true">24 hours</button>
    </div>
    <p id="trend-note" class="today-note" role="status"></p>
    <div id="trend-content" class="trend-content" hidden>
      <div class="trend-readout">
        <p id="trend-reading" role="status"></p>
        <div class="trend-nav" role="group" aria-label="Browse room readings">
          <button id="trend-previous" class="pill" type="button" aria-label="Previous reading" aria-disabled="true">Previous</button>
          <button id="trend-next" class="pill" type="button" aria-label="Next reading" aria-disabled="true">Next</button>
          <button id="trend-latest" class="pill" type="button" aria-label="Latest reading" aria-disabled="true">Latest</button>
        </div>
      </div>
      <p id="trend-coverage" class="trend-coverage"></p>
      <section id="temperature-chart" class="chart" aria-label="Temperature trend"><h3>Temperature</h3><small></small><div class="trend-plot" tabindex="0" role="slider" aria-label="Temperature reading" aria-valuemin="1"><svg viewBox="0 0 300 74" aria-hidden="true"><path class="chart-gaps"/><line x1="8" y1="37" x2="292" y2="37"/><path class="chart-series"/><line class="chart-cursor" y1="5" y2="69"/><circle r="4.5"/></svg></div><div class="chart-range"><span class="chart-start"></span><span>Now</span></div></section>
      <section id="humidity-chart" class="chart" aria-label="Humidity trend"><h3>Humidity</h3><small></small><div class="trend-plot" tabindex="0" role="slider" aria-label="Humidity reading" aria-valuemin="1"><svg viewBox="0 0 300 74" aria-hidden="true"><path class="chart-gaps"/><line x1="8" y1="37" x2="292" y2="37"/><path class="chart-series"/><line class="chart-cursor" y1="5" y2="69"/><circle r="4.5"/></svg></div><div class="chart-range"><span class="chart-start"></span><span>Now</span></div></section>
    </div>
    <button id="trend-export" class="pill trend-export" type="button" hidden>Export room readings</button>
  </details>
  </section>
  <section id="view-firsts" class="app-view" aria-labelledby="firsts-heading" hidden>
    <div class="welcome book-cover" data-sky="night">
      <svg class="book-bloom" viewBox="-70 -70 140 140" aria-hidden="true">
        <g id="petal-pair">
          <path id="silk" fill="#a7edcc" stroke="#ffefcd" d="M0 0C-43-34-13-57 0-47C13-57 43-34 0 0Z"/>
          <use href="#silk" transform="rotate(180)"/>
        </g>
        <use href="#petal-pair" transform="rotate(60)"/><use href="#petal-pair" transform="rotate(120)"/>
        <circle r="11" fill="#ffcf7e" stroke="#fff2ba" stroke-width="3"/>
        <use href="#spark" fill="#fff"/>
      </svg>
      <p class="day-label" id="book-count">Our keepsake book</p>
      <h1 id="firsts-heading" class="screen-title" tabindex="-1">Baby’s <em>firsts</em></h1>
      <svg class="meadow" viewBox="0 0 180 220" preserveAspectRatio="xMaxYMax meet" aria-hidden="true">
        <use href="#sky-stars" class="starlight"/>
        <g class="orb" fill="#ffdfaa">
          <circle cx="94" cy="51" r="33" opacity=".12"/>
          <circle cx="94" cy="51" r="26" opacity=".16"/>
          <circle class="sun" cx="94" cy="51" r="19"/>
          <path class="moon" d="M101 31a21 21 0 1 0 13 31 19 19 0 0 1-13-31Z"/>
        </g>
        <use href="#meadow"/><use href="#clover-body" transform="translate(98 148) scale(.85)"/>
      </svg>
    </div>
  <details id="birth-story" class="today-card" hidden>
    <summary id="birth-title"></summary>
    <dl id="birth-facts" class="birth-facts"></dl>
    <p id="birth-text" class="family-note"></p>
  </details>
  <div id="collections">
    <details id="milestones" class="today-card" hidden><summary>Baby’s medals <small id="medal-count"></small></summary>
      <p id="medals-help">Newest first. Tap a medal to relive the moment.</p>
      <div id="medals"></div>
      <section id="path-ahead" aria-labelledby="path-title" hidden>
        <h3 id="path-title">Next on the path</h3>
        <ol id="path-list"></ol>
      </section>
    </details>
    <details id="mailbox" class="today-card" hidden><summary>Letters for you</summary><div id="letters"></div></details>
  </div>
  <details id="firsts" class="today-card">
    <summary>Baby’s firsts</summary>
    <details id="compose-first" class="today-card">
      <summary>Write a new First</summary>
      <form id="firsts-form">
      <div class="memory-fields">
      <label id="memory-author">Written by<select name="author" required><option value="">Choose</option><option value="1">Mom</option><option value="2">Dad</option></select></label>
      <label>Happened on<input name="day" type="date" min="2024-01-01" required></label>
      </div>
      <label>A memory<textarea name="text" aria-describedby="memory-limit" placeholder="The first time you…" maxlength="240" rows="2" required></textarea></label>
      <p class="device-help" id="memory-limit"></p>
      <div class="family-actions">
        <button class="action" type="submit">Save memory</button>
        <button id="clear-memory" class="text-button" type="button" hidden>Clear draft</button>
      </div>
    </form>
    </details>
    <p id="firsts-status" class="today-note" role="status"></p>
    <ul id="firsts-list" class="firsts-list" aria-label="Baby’s memories"></ul>
    <div class="family-actions">
      <button id="firsts-more" class="text-button" type="button" hidden>Show earlier memories</button>
    </div>
    <div id="book-downloads" hidden>
      <h3>Keep a copy</h3>
      <p class="device-help">Your memories, medals, daily lines and growth in date order. Open the downloaded book offline and print on US Letter at 100% with browser headers and footers off.</p>
      <label class="binding"><input type="checkbox" id="duplex"> Double-sided binding · flip on the long edge</label>
      <div class="family-actions">
        <button id="photos-add" class="pill" type="button">Add photos</button>
        <button id="photos-clear" class="text-button" type="button" hidden>Remove photos</button>
        <input id="photos-file" type="file" accept="image/*" multiple hidden>
      </div>
      <p id="photos-note" class="device-help" role="status"></p>
      <div class="family-actions">
        <button id="firsts-export" class="action" type="button">Download book</button>
        <button id="firsts-text" class="pill" type="button">Plain text</button>
      </div>
    </div>
  </details>
  <details id="our-days" class="today-card">
    <summary>Our days, one line at a time</summary>
    <p id="days-status" class="today-note" role="status"></p>
    <ol id="days-list" class="days-list"></ol>
    <button id="days-more" class="text-button" type="button" hidden>Show earlier days</button>
  </details>
  <details id="growing" class="today-card">
    <summary>Growing</summary>
    <section id="growth-chart" class="chart" aria-label="Weight over time" hidden><h3>Weight</h3><small></small><svg viewBox="0 0 300 74" aria-hidden="true"><line x1="8" y1="66" x2="292" y2="66"/><path class="chart-series"/></svg></section>
    <ol id="growth-list" class="growth-list"></ol>
    <form id="growth-form">
      <input type="hidden" name="id" value="0">
      <label>Measured on<input name="day" type="date" min="2024-01-01" required></label>
      <div class="growth-fields">
        <label>Weight (lb)<input name="lb" type="number" min="0" max="66" step="1" inputmode="numeric"></label>
        <label>and oz<input name="oz" type="number" min="0" max="15.9" step="0.1" inputmode="decimal"></label>
        <label>Length (in)<input name="lengthInches" type="number" min="0" max="59" step="0.1" inputmode="decimal"></label>
        <label>Head (in)<input name="head" type="number" min="0" max="27.5" step="0.1" inputmode="decimal"></label>
      </div>
      <div class="family-actions"><button id="growth-save" class="action" type="submit">Save measurement</button><button id="growth-cancel" class="text-button" type="button" hidden>Cancel edit</button></div>
      <p id="growth-status" class="device-help" role="status"></p>
    </form>
  </details>
  </section>
</main>
<div id="care-celebration" aria-hidden="true" hidden>
  <div class="celebration-receipt">
    <div class="celebration-seal"></div>
    <div><strong id="celebration-title"></strong><p id="celebration-detail"></p><p id="celebration-path"></p></div>
  </div>
</div>
<dialog id="storybook" aria-labelledby="award-title" aria-describedby="award-detail award-record">
  <div class="burst" aria-hidden="true"></div>
  <div class="prize">
    <svg class="keepsake" viewBox="-150 -120 300 240" aria-hidden="true">
      <circle r="96" fill="#003824" stroke="#edb379"/>
      <circle r="89" fill="none" stroke="#ffdfa4" stroke-dasharray="1 5" stroke-width="2"/>
      <g class="laurel" color="#ffdf96">
        <use href="#sprig" transform="translate(0 102) scale(2.2)"/>
        <use href="#sprig" transform="translate(0 102) scale(-2.2 2.2)"/>
      </g>
      <g fill="url(#honey)">
        <use href="#spark" transform="translate(0 -100) scale(2)"/>
        <use href="#spark" x="-105" y="-43"/><use href="#spark" x="105" y="-43"/>
        <use href="#spark" x="-120" y="-14"/><use href="#spark" x="120" y="-14"/>
      </g>
      <g class="bloom">
        <use href="#blossom" transform="rotate(30) scale(1.5)"/>
        <use href="#blossom" transform="scale(1.04)"/>
        <use href="#spark" fill="white"/>
      </g>
    </svg>
    <div class="decoration" aria-hidden="true">
      <div class="coin"></div>
    </div>
    <svg class="portrait" viewBox="-150 -115 300 223" aria-hidden="true">
      <circle r="91" fill="#fff7e911" stroke="#ffdeb877"/>
      <circle r="86" fill="none" stroke="#ffe6bc" stroke-dasharray="1 6"/>
      <g class="laurel" stroke-width="1.2" color="#ffdc98">
        <use href="#sprig" transform="translate(0 90) scale(1.95)"/>
        <use href="#sprig" transform="translate(0 90) scale(-1.95 1.95)"/>
      </g>
      <g class="starlight" fill="#fff2ba">
        <use href="#spark" transform="translate(-119 -39) scale(1.7)"/>
        <use href="#spark" x="96" y="-58"/><use href="#spark" x="-73" y="-72"/>
        <use href="#spark" transform="translate(123 -15) scale(2)"/>
        <use href="#spark" x="-135" y="13"/>
      </g>
      <g class="bunny" id="little-rabbit" fill="url(#fur)" stroke="#d39d98" stroke-width="1.3">
        <g id="ear"><ellipse rx="15" ry="41" transform="translate(-26 -61) rotate(-13)"/>
          <ellipse fill="#f6b3b4" rx="7" ry="28" transform="translate(-26 -60) rotate(-13)" stroke="none"/></g>
        <use href="#ear" transform="scale(-1 1)"/>
        <ellipse cy="48" rx="40" ry="38"/>
        <path d="M0-48C-60-48-70 33 0 33S60-48 0-48"/>
        <g fill="#502743" stroke="none">
          <ellipse cy="7" rx="17" ry="12" fill="#fffaf0"/>
          <g fill="#faa8ae">
            <ellipse cx="-30" cy="3" rx="8" ry="4.5"/>
            <ellipse cx="30" cy="3" rx="8" ry="4.5"/>
          </g>
          <g class="awake">
            <g id="eye"><ellipse cx="-21" cy="-12" rx="5" ry="6.5"/><circle cx="-22.5" cy="-14" r="1.9" fill="white"/><circle cx="-19" cy="-9.5" r=".9" fill="#ffdfca"/></g>
            <use href="#eye" transform="scale(-1 1)"/>
          </g>
          <g fill="none" stroke="#502743" stroke-width="2.5" stroke-linecap="round">
            <path class="asleep" display="none" d="M-29-13Q-23-6-15-12M-27-11l-2 2m5-.7-1 2M29-13Q23-6 15-12M27-11l2 2m-5-.7 1 2"/>
            <path stroke-width="2.1" d="M0 4v4m-9 0q4 7 9 0q5 7 9 0"/>
          </g>
          <path fill="#743751" d="M-5 1C-6-2 6-2 5 1Q0 10-5 1"/>
          <path stroke="#ffcbca" stroke-width="1.3" stroke-linecap="round" d="M-2 1h2"/>
        </g>
        <g class="crown" display="none" stroke="none">
          <path d="M-37-60L-21-52L-17-68L-8-55L0-76L10-55L20-68L21-52L37-60L30-34Q0-45-30-34Z" fill="url(#honey)"/>
          <use href="#blossom" transform="translate(-25 -39) scale(.21)"/>
          <use href="#blossom" transform="translate(25 -39) scale(.21)"/>
          <use href="#blossom" transform="translate(0 -45) scale(.32)"/>
        </g>
        <g class="token" stroke-linejoin="round">
          <path class="heart" d="M0 84C-6 77-31 64-31 45C-31 25-10 24 0 38C10 24 31 25 31 45C31 64 6 77 0 84Z" fill="#ef779b" stroke="#ffcada" stroke-width="3"/>
          <path class="medal" display="none" fill="url(#honey)" stroke="#fff2bd" stroke-width="3" d="M0 28L10 47L31 50L16 65L20 86L0 76L-20 86L-16 65L-31 50L-10 47Z"/>
          <use class="violet" display="none" href="#blossom" transform="translate(0 55) scale(.72)"/>
          <use href="#spark" fill="#fff" stroke="none" x="-11" y="43"/>
        </g>
        <ellipse cx="-32" cy="57" rx="12" ry="10"/><ellipse cx="32" cy="57" rx="12" ry="10"/>
      </g>
      <g class="parcel" stroke="#a26b74" stroke-width="2" stroke-linejoin="round">
        <rect x="-26" y="34" width="52" height="37" rx="4" fill="#ffefd6"/>
        <path d="M-25 36L0 55 25 36" fill="#ffddb9"/>
        <circle cy="54" r="6" fill="#c84d71"/>
      </g>
      <g class="bottle"><g transform="translate(0 52) rotate(24)" stroke="#266347" stroke-width="2">
        <path d="M-8-20q-3-5 4-8v-4a4 4 0 0 1 8 0v4q7 3 4 8" fill="#ffceb0"/>
        <rect x="-13" y="-18" width="26" height="46" rx="8" fill="#fdf1d1"/>
        <rect x="-13" y="-22" width="26" height="8" rx="3" fill="#88d6d3"/>
        <path d="M-12-6h8m-8 8h5m-5 8h8m-8 8h5"/>
      </g></g>
      <g class="rain" stroke="#945624" stroke-width="1.8">
        <path d="M-40-37Q-36-73 0-70Q36-73 40-37L52-30Q0-40-52-30Z" fill="url(#honey)"/>
        <path d="M-39-42Q0-50 39-42" fill="none" stroke-width="5" stroke="#ee9860"/>
        <path d="M-24 26Q-16 31-5 32L-14 43L-34 45ZM24 26Q16 31 5 32L14 43L34 45Z" fill="#ffd579"/>
      </g>
    </svg>
    <div class="inscription">
      <p id="award-label"></p>
      <h2 id="award-title"></h2>
      <p id="award-detail"></p>
      <p id="award-record"></p>
      <div id="award-path" hidden><p>Next on the path · <strong></strong></p><span class="path-bar"></span><small></small></div>
      <svg id="award-signature" class="signature" viewBox="0 0 300 100" aria-hidden="true" hidden><path/></svg>
    </div>
    <p id="medal-earned" hidden></p>
    <button type="button" autofocus>Continue</button>
  </div>
</dialog>
<dialog id="dedication" class="dedication" aria-label="A letter for you">
  <div class="burst" aria-hidden="true"></div>
  <div class="prize">
    <div class="mail-back" aria-hidden="true"><div class="fold"></div></div>
    <div class="envelope">
      <div class="fold" aria-hidden="true"></div>
      <button id="wax" type="button" autofocus aria-label="Break the seal and read the letter" aria-controls="parchment">
        <svg viewBox="-36 -36 72 72" aria-hidden="true" fill="none" stroke="currentColor">
          <circle r="31"/><circle r="28" stroke-dasharray="1 3"/>
          <path d="M-12 19Q0 14 1-6M-6 15Q-20 11-18 1Q-7 4-6 15ZM-2 10Q5-2 15 2Q12 13-2 10Z"/>
          <use href="#i-flower" x="-10" y="-25" width="24" height="24" stroke-width="1.6"/>
        </svg>
      </button>
      <div class="address">For you</div>
      <p>Tap the seal to open</p>
    </div>
    <div id="parchment" inert>
    <div class="letter-sky" aria-hidden="true">
    <div class="horizon">
    <svg viewBox="0 0 400 160" preserveAspectRatio="none">
      <path fill="#408762" d="M0 9Q95 7 220 96T400 68V160H0Z"/>
      <path fill="#2f6332" d="M400 0Q349 51 270 54T0 138V160H400Z"/>
      <path fill="#173c11" d="M0 38C96 39 111 102 241 96S337 48 400 55V160H0Z"/>
      <path fill="#0c2405" d="M0 97Q109 160 224 112T400 83V160H0Z"/>
    </svg>
  </div>
    <svg class="moonrise" viewBox="-160 -130 320 260" aria-hidden="true">
      <circle r="98" fill="none" stroke="#ffdaa288"/>
      <circle r="107" fill="none" stroke="#fff7cb" stroke-dasharray="1 8"/>
      <circle r="84" fill="url(#honey)"/>
      <g fill="#ffecba">
        <use href="#spark" x="-126" y="-41"/><use href="#spark" x="131" y="15"/>
        <use href="#spark" transform="translate(74 -82) scale(1.6)"/>
        <use href="#spark" transform="translate(-75 76) scale(1.4)"/>
      </g>
      <path fill="#133a18" d="M-78 31Q-45 38-6 31T78 31A84 84 0 0 1-78 31Z"/>
      <g id="dedication-art"><g fill="#133a18"><ellipse cy="16" rx="20" ry="26"/><circle cy="-12" r="17"/><ellipse rx="5" ry="20" transform="translate(-10 -38) rotate(-11)"/><ellipse rx="5" ry="21" transform="translate(12 -38) rotate(19)"/><circle cy="29" cx="5" r="8" fill="#ffedcb"/></g><use href="#blossom" transform="translate(-46 36) scale(.24)"/><use href="#blossom" transform="translate(45 29) scale(.18)"/></g>
    </svg>
    </div>
    <div class="inscription">
      <h2 id="dedication-title">For you and Baby</h2>
      <p id="dedication-message">For the quiet nights, the little victories, and all the days we’ll remember together. <span>With love, always.</span></p>
    </div>
    <form id="dedication-form" method="dialog">
      <button id="dedication-open" class="dedication-action" type="submit" aria-describedby="dedication-title dedication-message">
        <svg class="dedication-floral" viewBox="0 0 236 52" preserveAspectRatio="xMidYMid slice" fill="none" stroke="currentColor" stroke-width="1" aria-hidden="true">
          <use href="#i-flower" x="-17" y="1" width="58" height="58"/>
          <use href="#i-flower" x="14" y="-11" width="37" height="37"/>
          <use href="#i-flower" x="194" y="-13" width="63" height="63"/>
          <use href="#i-flower" x="179" y="28" width="36" height="36"/>
        </svg>
        <span class="dedication-label">Step into Baby’s garden</span>
        <svg class="dedication-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 4 4 10-9"/></svg>
      </button>
      <span id="dedication-status" class="sr-only" role="status"></span>
    </form>
    </div>
  </div>
</dialog>
<dialog id="profile-dialog" aria-labelledby="profile-title" aria-describedby="profile-help">
  <form id="profile-form" tabindex="-1">
    <h2 id="profile-title">Who’s here with Baby?</h2>
    <p id="profile-help">This phone will remember you, so the feeds, changes and memories you add carry your name. Tap your name at the top to switch.</p>
    <div class="profile-choices">
      <button type="submit" value="1"><span class="profile-initial" aria-hidden="true"></span>Mom</button>
      <button type="submit" value="2"><span class="profile-initial" aria-hidden="true"></span>Dad</button>
    </div>
    <button type="submit" value="guest" class="text-button">Someone else, like a visitor or helper</button>
  </form>
</dialog>
<dialog id="settings-dialog" aria-labelledby="settings-title">
  <div id="settings-body" class="settings-body" tabindex="-1" autofocus>
    <div class="settings-header">
      <div><h2 id="settings-title">Settings</h2><p id="settings-signal">Connecting</p></div>
      <svg class="settings-sky" viewBox="0 0 170 100" aria-hidden="true">
        <use href="#sky-stars" class="starlight"/>
        <circle cx="92" cy="47" r="33" fill="#ffedbc10"/>
        <circle cx="92" cy="47" r="25" fill="#ffedbc19"/>
        <path fill="#ffe3ae" d="M99 27a21 21 0 1 0 13 31 19 19 0 0 1-13-31Z"/>
      </svg>
      <button id="settings-close" class="icon-button" type="button" aria-label="Close settings"><svg class="icon" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" aria-hidden="true"><use href="#i-close"/></svg></button>
    </div>
    <div role="tablist" aria-label="Settings sections">
      <button type="button" role="tab" id="tab-style" aria-controls="prefs-style" aria-selected="true"><svg class="icon" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><use href="#i-flower"/></svg>Style</button>
      <button type="button" role="tab" id="tab-lights" aria-controls="prefs-lights" aria-selected="false" tabindex="-1"><svg class="icon" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><use href="#i-moon"/></svg>Lights</button>
      <button type="button" role="tab" id="tab-device" aria-controls="prefs-device" aria-selected="false" tabindex="-1"><svg class="icon" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><use href="#i-settings"/></svg>Device</button>
      <button type="button" role="tab" id="tab-data" aria-controls="prefs-data" aria-selected="false" tabindex="-1"><svg class="icon" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><use href="#i-archive"/></svg>Data</button>
    </div>
    <div class="settings-notice">
      <p id="device-notice" class="device-help" role="status"></p>
    </div>
    <div role="tabpanel" id="prefs-style" aria-labelledby="tab-style" tabindex="0">
      <section class="settings-section" id="you-settings">
        <h3>You</h3>
        <p id="you-summary" class="device-help"></p>
        <button id="you-switch" class="pill" type="button">Switch person</button>
        <div id="signature-pad" hidden>
          <h4>Your signature</h4>
          <canvas id="signature-canvas" width="600" height="200" role="img" aria-label="Signature pad. Draw your signature with a finger."></canvas>
          <div class="family-actions">
            <button id="signature-save" class="pill" type="button">Save signature</button>
            <button id="signature-clear" class="text-button" type="button">Clear</button>
          </div>
          <p id="signature-note" class="device-help" role="status"></p>
        </div>
      </section>
      <section class="settings-section">
      <h3 id="appearance-title">Appearance</h3>
      <div id="appearance-options" class="choices" role="group" aria-labelledby="appearance-title">
        <label><input type="radio" name="appearance" value="system"><span class="swatch" aria-hidden="true"></span>System</label>
        <label><input type="radio" name="appearance" value="light"><span class="swatch" aria-hidden="true"></span>Light</label>
        <label><input type="radio" name="appearance" value="dark"><span class="swatch" aria-hidden="true"></span>Dark</label>
      </div>
      <p class="device-help">Your choices apply to this browser.</p>
    </section>
      <section class="settings-section" id="home-settings">
        <h3>On your home screen</h3>
        <p id="home-summary" class="device-help"></p>
        <ol class="home-steps"></ol>
      </section>
      <section class="settings-section">
      <h3 id="moment-heading">Celebrations</h3>
      <div class="choices" id="moment-choice" role="group" aria-labelledby="moment-heading">
        <label><input type="radio" name="moments" value="story">Storybook</label>
        <label><input type="radio" name="moments" value="compact">Compact</label>
      </div>
      <p class="device-help" id="moment-help"></p>
      <label class="sounds"><input type="checkbox" id="sounds">Play a gentle chime</label>
      <h4>Preview a celebration</h4>
      <div id="previews" class="family-actions" role="group" aria-label="Preview celebrations">
        <button type="button" class="pill" data-preview="feed"><svg class="icon" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><use href="#i-feed"/></svg>Feed</button>
        <button type="button" class="pill" data-preview="diaper"><svg class="icon" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><use href="#i-diaper"/></svg>Diaper</button>
        <button type="button" class="pill" data-preview="first"><svg class="icon" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><use href="#i-heart"/></svg>First</button>
      </div>
      <p class="device-help">Tap again for another example. Nothing is saved.</p>
    </section>
      <section class="settings-section" id="family-settings">
        <h3>Baby’s story</h3>
        <details class="pending-transfer" id="birthday-settings"><summary>Birthday &amp; age</summary>
          <form id="birth-form">
            <label>Baby’s birthday<input type="date" name="birth" min="2024-01-01"></label>
            <p>Show their age, celebrate monthly birthdays and date their memories. Clear the date and save to turn this off.</p>
            <button type="submit" class="action" disabled>Save birthday</button>
          </form>
        </details>
        <details class="pending-transfer" id="letter-settings"><summary>Letters</summary>
          <p class="device-help">Write up to eight letters to each other. A letter arrives only on the phones of the person it’s for, and letters waiting for you stay sealed here. This keeps surprises, but it isn’t a lock: anyone who chooses your name can read them.</p>
          <form id="letter-form">
            <label>Letter<select name="slot"></select></label>
            <label>For<select name="to"><option value="0">Everyone</option><option value="1">Mom</option><option value="2">Dad</option></select></label>
            <label>Deliver<select name="trigger"><option value="0">On a date and time</option><option value="1">After the next feed</option><option value="2">After the next change</option></select></label>
            <label id="send-time">Local time<input type="datetime-local" name="when" required></label>
            <label>Your words<textarea name="words" rows="4" maxlength="400" required placeholder="A little note to keep…" aria-describedby="letter-count"></textarea></label>
            <p id="letter-count"></p>
            <div class="family-actions">
              <button type="submit" class="action" disabled>Save letter</button>
              <button type="button" class="pill" id="preview-letter">Preview</button>
              <button type="button" class="text-button" id="remove-letter" hidden>Delete</button>
            </div>
          </form>
        </details>
        <p id="family-status" class="device-help" role="status"></p>
      </section>
      <button id="read-dedication" type="button">
        <svg viewBox="0 0 60 48" aria-hidden="true">
          <rect x="4" y="6" width="52" height="36" rx="4" fill="#fff3df" stroke="#c99282"/>
          <path d="M5 40L30 21L55 40M5 8L30 28L55 8" stroke="#ca927e" fill="#ffdfbd"/>
          <circle cx="30" cy="26" r="8" fill="#8a4b78"/>
          <use href="#i-heart" x="24" y="20" width="12" height="12" fill="#ffdfad"/>
        </svg>
        Read the dedication<svg class="icon" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><use href="#i-chevron"/></svg>
      </button>
    </div>
    <div role="tabpanel" id="prefs-device" aria-labelledby="tab-device" tabindex="0" hidden>
      <section class="settings-section">
      <h3><svg class="icon" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><use href="#i-wifi"/></svg>Wi-Fi</h3>
      <dl class="device-rows">
        <div><dt>Connection</dt><dd id="device-connection">—</dd></div>
        <div><dt>Network</dt><dd id="device-ssid">—</dd></div>
        <div><dt>IP address</dt><dd id="device-ip">—</dd></div>
        <div id="device-local-row" hidden><dt>Dashboard address</dt><dd><a id="device-local-link"></a></dd></div>
        <div id="device-signal-row" hidden><dt>Signal</dt><dd id="device-signal">—</dd></div>
      </dl>
      <a id="device-qr" class="export-link" href="/dashboard-qr.svg" target="_blank" rel="noopener" hidden>Open QR label</a>
      <button id="configure-wifi" class="text-button" type="button" hidden>Configure home Wi-Fi</button>
    </section>
      <section class="settings-section">
      <h3><svg class="icon" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><use href="#i-settings"/></svg>Hardware</h3>
      <dl class="device-rows">
        <div><dt>Board</dt><dd>NodeMCU · ESP8266</dd></div>
        <div><dt>Climate sensor</dt><dd id="device-sensor">—</dd></div>
        <div><dt>Uptime</dt><dd id="device-uptime">—</dd></div>
        <div><dt>Flash chip</dt><dd id="device-flash">—</dd></div>
        <div><dt>Free RAM</dt><dd id="device-heap">—</dd></div>
      </dl>
    </section>
    </div>
    <div role="tabpanel" id="prefs-lights" aria-labelledby="tab-lights" tabindex="0" hidden>
      <form id="lights-form">
        <fieldset disabled>
          <div class="firefly-card" data-mode="0">
            <svg viewBox="0 0 320 94" aria-hidden="true">
              <use href="#sky-stars" transform="translate(26 0) scale(1.5 .7)"/>
              <g stroke="#a4cca3" stroke-width="2" fill="#559264">
                <path d="M100 40Q104 79 126 98M111 81q-22-1-26-16 19 2 26 16M220 40Q216 79 194 98M209 81q22-1 26-16-19 2-26 16"/>
              </g>
              <g id="light-flower"><use href="#blossom" transform="translate(100 38) scale(.55)"/><circle cx="100" cy="38" r="7" fill="#24604b"/></g>
              <use href="#light-flower" x="120"/>
              <path d="M0 92Q73 63 181 88T320 68V98H0Z" fill="#469468" opacity=".42"/>
              <path d="M0 82Q92 107 211 81T320 92V98H0Z" fill="#2a6d3e" opacity=".62"/>
              <g id="glints" fill="#fff2ae"><circle cx="100" cy="38" r="7"/><circle cx="220" cy="38" r="7"/></g>
            </svg>
            <p id="light-state">Connecting…</p>
          </div>
          <section class="settings-section">
            <h3><label for="light-level">Brightness</label><output for="light-level" id="light-value">0%</output></h3>
            <input id="light-level" type="range" min="0" max="100" value="0">
            <div class="light-buttons">
              <button type="button" id="light-off" class="pill">Off</button>
              <button type="button" id="light-soft" class="pill">Gentle · 8%</button>
              <button type="button" id="light-test" class="pill">Test L → R</button>
            </div>
            <label for="light-mode">Everyday glow</label>
            <select id="light-mode">
              <option>Fireflies</option><option>Breathing</option><option>Duet</option><option>Moonlight</option><option>Occasions only</option>
            </select>
            <p id="light-help" class="device-help"></p>
            <button type="button" class="action" id="light-preview">Preview on the flowers</button>
            <p class="device-help">Shared across phones. Release the slider to save. At 0% both flowers stay dark, even during tests.</p>
          </section>
          <section class="settings-section">
            <h3>Little moments</h3>
            <label class="light-toggle"><input type="checkbox" id="light-events">Celebrations</label>
            <p class="device-help">New feeds bloom together. Changes alternate and Firsts sparkle. Letters, medals, the first dedication and the garden have their own glow. Monthly birthdays get a special one.</p>
            <label class="light-toggle"><input type="checkbox" id="light-timer">Nursing timer</label>
            <p class="device-help">Both flowers breathe while the shared timer runs.</p>
            <label class="light-toggle"><input type="checkbox" id="light-visitor">Clover’s firefly</label>
            <p class="device-help">Sometimes a firefly leaves the garden to visit the left flower.</p>
          </section>
          <section class="settings-section">
            <label class="light-toggle"><input type="checkbox" id="light-quiet">Quiet hours</label>
            <div id="light-schedule">
              <div class="light-times"><label>From<input type="time" required id="light-from"></label><label>Until<input type="time" required id="light-until"></label></div>
              <label for="light-night">Overnight limit <output for="light-night" id="night-value"></output></label>
              <input id="light-night" type="range" min="0" max="100" value="0">
              <p class="device-help">No celebrations or visits during quiet hours. At 0% even the timer stays dark. After a restart the flowers wait for a phone to set the local time.</p>
            </div>
          </section>
        </fieldset>
        <p class="device-help" role="status" id="light-note"></p>
      </form>
    </div>
    <div role="tabpanel" id="prefs-data" aria-labelledby="tab-data" tabindex="0" hidden>
      <section class="settings-section">
      <h3><svg class="icon" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><use href="#i-archive"/></svg>Local storage</h3>
      <p id="device-storage" class="storage-free">—</p>
      <progress id="device-meter" aria-label="Local storage used" value="0" max="1" hidden></progress>
      <p id="device-log" class="device-help"></p>
      <p id="device-retention" class="device-help"></p>
    </section>
    <section class="settings-section">
      <h3>Care journal</h3>
      <a id="export-csv" class="export-link" href="/api/export.csv" download="nursery-companion-care-log.csv" hidden>Export full log (CSV)</a>
      <details class="pending-transfer">
        <summary>Back up or restore care log</summary>
        <div class="journal-actions">
          <a id="backup-download" class="export-link" href="/api/backup" download="nursery-care-backup.nursery" hidden>Download backup</a>
          <button id="choose-backup" class="pill" type="button">Choose backup</button>
          <input id="backup-file" type="file" accept=".nursery,application/octet-stream" hidden>
        </div>
        <p class="device-help">Backups include journal notes. You can only restore to an empty care log.</p>
        <p id="backup-preview" class="feedback" role="status"></p>
        <button id="restore-backup" class="action" type="button" hidden disabled>Restore this backup</button>
      </details>
      <details class="pending-transfer">
        <summary>Transfer pending entries</summary>
        <p class="device-help" id="pending-total"></p>
        <div class="journal-actions">
          <button id="export-pending" class="pill" type="button" disabled>Export pending entries</button>
          <button id="import-pending" class="pill" type="button">Import pending entries</button>
          <input id="pending-file" type="file" accept="application/json,.json" hidden>
        </div>
        <p class="device-help">Use this file to move entries between the hotspot and home addresses. It includes any notes.</p>
        <p id="transfer-notice" class="feedback" role="status"></p>
      </details>
    </section>
      <section class="settings-section">
      <h3>Reset</h3>
      <p class="device-help">Both options erase care entries, pending entries, room trends, Firsts, daily lines, growth, hearts, signatures, birthday and letters. Each requires two confirmations.</p>
      <div class="reset-options">
        <button type="button" data-reset-kind="data" aria-label="Reset data">Reset data<span>Keeps Wi-Fi</span></button>
        <button type="button" data-reset-kind="factory" aria-label="Factory reset">Factory reset<span>Erases Wi-Fi</span></button>
      </div>
    </section>
    </div>
  </div>
</dialog>
<dialog id="reset-dialog" aria-labelledby="reset-title" aria-describedby="reset-description">
  <form id="reset-form">
    <p id="reset-step" class="reset-step"></p>
    <h2 id="reset-title">Reset data?</h2>
    <p id="reset-description"></p>
    <p id="reset-error" class="form-error" role="status"></p>
    <div class="form-actions">
      <button id="reset-cancel" class="action secondary" type="button" autofocus>Cancel</button>
      <button id="reset-confirm" class="action danger" type="submit">Continue to final confirmation</button>
    </div>
  </form>
</dialog>
<dialog id="entry-dialog" aria-labelledby="entry-title">
  <form id="entry-form" tabindex="-1" autofocus>
    <h2 id="entry-title">Log feed</h2>
    <fieldset id="entry-fields" aria-label="Care details">
      <div id="entry-kind" class="choices" role="group" aria-label="Feeding type"></div>
      <div id="entry-side" class="choices side-choices" role="group" aria-label="Breast side" hidden>
        <label><input type="radio" name="side" value="1">Left</label>
        <label><input type="radio" name="side" value="2">Right</label>
        <label><input type="radio" name="side" value="3">Both</label>
      </div>
      <button id="repeat-bottle" class="pill repeat-bottle" type="button" hidden>
        <span>Use last bottle</span><small id="repeat-bottle-details"></small>
      </button>
      <div id="entry-journal-when" hidden>
        <label for="entry-journal-time"><span>Time on <span id="entry-journal-day"></span></span></label>
        <input id="entry-journal-time" type="time" disabled>
      </div>
      <div id="feed-timer" class="feed-timer" role="group" aria-labelledby="feed-timer-title" hidden>
        <div class="timer-heading"><strong id="feed-timer-title">Breastfeeding timer</strong><span id="feed-timer-clock" class="timer-clock">00:00</span></div>
        <p id="feed-timer-note"></p>
        <div class="timer-actions"><button id="feed-timer-toggle" class="pill" type="button">Start timer</button><button id="feed-timer-discard" class="text-button" type="button" hidden>Discard timer</button></div>
      </div>
      <div id="bottle-line" hidden aria-hidden="true"><div id="milk-level"></div></div>
      <label id="quantity-field" hidden><span id="quantity-label">Amount (fl oz)</span><input id="entry-quantity" type="number" inputmode="decimal" min="0.1" step="0.1" max="99.9"></label>
      <div id="fullness-field" hidden><label for="entry-fullness">Amount (optional)</label><select id="entry-fullness"><option value="0">Choose if known</option><option value="1">Light</option><option value="2">Medium</option><option value="3">Heavy</option></select></div>
      <details id="stool-details" hidden>
        <summary>Poo details (optional)</summary>
        <fieldset class="stool-fields" id="stool-fields" aria-label="Poo details" disabled>
          <div class="stool-color"><label for="stool-color">Color</label><select id="stool-color"></select></div>
          <div><label for="stool-texture">Texture</label><select id="stool-texture"></select></div>
          <div><label for="seediness">Seediness</label><select id="seediness"></select></div>
        </fieldset>
      </details>
      <p id="when-title" class="when-title">When</p>
      <div id="entry-ago" class="when-chips" role="radiogroup" aria-labelledby="when-title">
        <label><input type="radio" name="ago" value="0" checked>Now</label>
        <label><input type="radio" name="ago" value="10">10 min ago</label>
        <label><input type="radio" name="ago" value="30">30 min ago</label>
        <label><input type="radio" name="ago" value="60">1 hr ago</label>
        <label><input type="radio" name="ago" value="other">Other time</label>
      </div>
      <div id="entry-when" hidden><label for="entry-time">Date and time</label><input id="entry-time" type="datetime-local" aria-describedby="entry-time-hint"><p id="entry-time-hint">Clear the field to use the current time.</p></div>
      <details id="more-details">
        <summary>Add details</summary>
        <label for="entry-notes">Notes</label><textarea id="entry-notes" aria-describedby="note-count" maxlength="160" rows="2" placeholder="Optional"></textarea><p id="note-count" class="note-count"></p>
      </details>
    </fieldset>
    <button id="log-another" class="text-button" type="button" hidden>Log another feed</button>
    <button id="discard-pending" class="text-button journal-delete" type="button" hidden>Discard pending save</button>
    <p id="entry-error" class="form-error" role="alert"></p>
    <div class="form-actions"><button id="entry-cancel" class="action secondary" type="button">Cancel</button><button id="entry-save" class="action" type="submit">Save feed</button></div>
  </form>
</dialog>
<dialog id="discard-dialog" aria-labelledby="discard-title" aria-describedby="discard-explanation">
  <h2 id="discard-title"></h2>
  <p id="discard-explanation"></p>
  <div class="form-actions">
    <button id="discard-keep" type="button" class="action secondary" autofocus>Keep editing</button>
    <button id="discard-confirm" type="button" class="action danger">Discard</button>
  </div>
</dialog>
<dialog id="delete-dialog" aria-labelledby="delete-title" aria-describedby="delete-summary delete-explanation">
  <form id="delete-form">
    <h2 id="delete-title">Delete entry?</h2>
    <p id="delete-summary"></p>
    <p id="delete-explanation">This removes the entry from the journal and CSV export.</p>
    <p id="delete-error" class="form-error" role="alert"></p>
    <div class="form-actions"><button id="delete-cancel" class="action secondary" type="button" autofocus>Cancel</button><button id="delete-confirm" class="action danger" type="submit">Delete entry</button></div>
  </form>
</dialog>
<script>
const elements = Object.fromEntries(['network', 'temperature', 'humidity', 'sensor-note', 'feed', 'feed-meta', 'diaper', 'diaper-meta', 'feedback']
  .map(id => [id, document.getElementById(id)]));
const buttons = document.querySelectorAll('[data-event]');
const journalJumps = document.querySelectorAll('[data-jump-kind]');
const labels = {feed:'Log feed', diaper:'Log diaper'};
const feedTypes = ['', 'Breastfeeding', 'Bottled breast milk', 'Formula'];
const diaperTypes = ['', 'Wet (pee)', 'Dirty (poo)', 'Wet and dirty'];
const fullnessLabels = ['', 'Light', 'Medium', 'Heavy'];
const stoolColors = ['', 'Yellow', 'Brown', 'Green', 'Orange', 'Tan', 'Black', 'Red', 'White or gray'];
const stoolTextures = ['', 'Watery', 'Loose or mushy', 'Soft', 'Formed', 'Firm or hard', 'Sticky or pasty'];
const seedinessLabels = ['', 'No seeds seen', 'Some seeds', 'Many seeds'];
const familyNames = ['', 'Mom', 'Dad'];
// A family's birth story, words, dates and lullaby from extras.json. Empty in the generic build.
const extras = {};
// Who uses this browser: '1' or '2' for the profile's authors, 'guest' for anyone else. Entries
// saved here carry it, so nobody has to say who they are on each form.
const profileKey = 'nursery-profile';
function caregiver() {
  const value = Number(familyPreference(profileKey));
  return value === 1 || value === 2 ? value : 0;
}
const dateFormat = new Intl.DateTimeFormat(undefined, {month:'short', day:'numeric', hour:'numeric', minute:'numeric'});
const dayFormat = new Intl.DateTimeFormat(undefined, {month:'short', day:'numeric', year:'numeric'});
const weekdayFormat = new Intl.DateTimeFormat(undefined, {weekday:'long'});
const timeFormat = new Intl.DateTimeFormat(undefined, {hour:'numeric', minute:'2-digit'});
const roomNumber = new Intl.NumberFormat(undefined, {maximumFractionDigits:1});
const wifiSetup = document.getElementById('wifi-setup');
const wifiForm = document.getElementById('wifi-form');
const wifiSubmit = document.getElementById('wifi-submit');
const wifiNote = document.getElementById('wifi-note');
const settingsOpen = document.getElementById('settings-open');
const settingsDialog = document.getElementById('settings-dialog');
const settingsSignal = document.getElementById('settings-signal');
const pendingTotal = document.getElementById('pending-total');
const settingsBody = document.getElementById('settings-body');
const resetButtons = document.querySelectorAll('[data-reset-kind]');
const resetDialog = document.getElementById('reset-dialog');
const resetForm = document.getElementById('reset-form');
const resetCancel = document.getElementById('reset-cancel');
const resetConfirm = document.getElementById('reset-confirm');
const resetTitle = document.getElementById('reset-title');
const resetStep = document.getElementById('reset-step');
const resetDescription = document.getElementById('reset-description');
const resetError = document.getElementById('reset-error');
let resetMode;
let resetConfirmation;
let resetBusy = false;
let resetComplete = false;
let resetUnlockAt = 0;
let resetCountdownTimer;
const appearanceOptions = document.getElementById('appearance-options');
const exportPending = document.getElementById('export-pending');
const importPending = document.getElementById('import-pending');
const pendingFile = document.getElementById('pending-file');
const transferNotice = document.getElementById('transfer-notice');
const backupDownload = document.getElementById('backup-download');
const chooseBackup = document.getElementById('choose-backup');
const backupFile = document.getElementById('backup-file');
const backupPreview = document.getElementById('backup-preview');
const restoreBackup = document.getElementById('restore-backup');
let reviewedBackup;
let restoreAllowed = false;
const pendingTransferFormat = 'nursery-companion-pending';
const configureWifi = document.getElementById('configure-wifi');
const device = Object.fromEntries(['notice', 'connection', 'ssid', 'ip', 'local-row', 'local-link', 'qr', 'signal-row', 'signal', 'storage',
  'meter', 'log', 'retention', 'sensor', 'uptime', 'flash', 'heap'].map(key => [key, document.getElementById(`device-${key}`)]));
const timelineList = document.getElementById('timeline');
const recentCare = document.getElementById('recent-care');
const recentCareList = document.getElementById('recent-care-list');
const recentCareEmpty = document.getElementById('recent-care-empty');
let recentCareSignature;
let recentCareTarget;
const journalTitle = document.getElementById('journal-title');
const journalAdd = document.getElementById('journal-add');
const todayNote = document.getElementById('today-note');
const earlierButton = document.getElementById('earlier');
const exportCsv = document.getElementById('export-csv');
const exportView = document.getElementById('export-view');
const historyToggle = document.getElementById('history-toggle');
const historyTools = document.getElementById('history-tools');
const dayNav = document.getElementById('day-nav');
const journalTotals = document.getElementById('journal-totals');
const journalFilters = document.querySelectorAll('[data-journal-kind]');
const journalKinds = ['feed', 'diaper'];
const journalFeedback = document.getElementById('journal-feedback');
const journalSaveFeedback = document.getElementById('journal-save-feedback');
const historyDate = document.getElementById('history-date');
const todayTitle = document.getElementById('today');
const dayCaption = document.getElementById('day-caption');
const previousDay = document.getElementById('previous-day');
const nextDay = document.getElementById('next-day');
const backToToday = document.getElementById('today-button');
const undoButton = document.getElementById('undo');
const retryConnection = document.getElementById('retry-connection');
const journalUndo = document.getElementById('journal-undo');
const pendingSync = document.getElementById('pending-sync');
const pendingShortcut = document.getElementById('pending-shortcut');
const pendingShortcutLabel = pendingShortcut.querySelector('span');
const pendingCount = document.getElementById('pending-count');
const syncEntries = document.getElementById('sync-entries');
const pendingReview = document.getElementById('pending-review');
const pendingList = document.getElementById('pending-list');
const roomTrends = document.getElementById('room-trends');
const trendNote = document.getElementById('trend-note');
const trendContent = document.getElementById('trend-content');
const trendWindows = document.getElementById('trend-windows');
const trendExport = document.getElementById('trend-export');
const trendReading = document.getElementById('trend-reading');
const trendCoverage = document.getElementById('trend-coverage');
const trendPrevious = document.getElementById('trend-previous');
const trendNext = document.getElementById('trend-next');
const trendLatest = document.getElementById('trend-latest');
const charts = [
  {element:document.getElementById('temperature-chart'), value:row => row[1] * .18 + 32, unit:' °F', minSpread:2},
  {element:document.getElementById('humidity-chart'), value:row => row[2] / 10, unit:'%', minSpread:4}
];
const dialog = document.getElementById('entry-dialog');
const entryForm = document.getElementById('entry-form');
const entryTitle = document.getElementById('entry-title');
const entryKind = document.getElementById('entry-kind');
const repeatBottle = document.getElementById('repeat-bottle');
const repeatBottleDetails = document.getElementById('repeat-bottle-details');
const stoolDetails = document.getElementById('stool-details');
const entryQuantity = document.getElementById('entry-quantity');
const quantityField = document.getElementById('quantity-field');
const quantityLabel = document.getElementById('quantity-label');
const entryFullness = document.getElementById('entry-fullness');
const fullnessField = document.getElementById('fullness-field');
const stoolFields = document.getElementById('stool-fields');
const stoolColorInput = document.getElementById('stool-color');
const stoolTextureInput = document.getElementById('stool-texture');
const seedinessInput = document.getElementById('seediness');
const entryTime = document.getElementById('entry-time');
const journalWhen = document.getElementById('entry-journal-when');
const journalDayLabel = document.getElementById('entry-journal-day');
const journalTime = document.getElementById('entry-journal-time');
const moreDetails = document.getElementById('more-details');
const entryAgo = document.getElementById('entry-ago');
const whenTitle = document.getElementById('when-title');
const entrySide = document.getElementById('entry-side');
const feedNext = document.getElementById('feed-next');
const entryWhen = document.getElementById('entry-when');
const entryNotes = document.getElementById('entry-notes');
const noteCount = document.getElementById('note-count');
const entryFields = document.getElementById('entry-fields');
const entryError = document.getElementById('entry-error');
const celebration = document.getElementById('care-celebration');
const celebrationSeal = celebration.querySelector('.celebration-seal');
const celebrationTitle = document.getElementById('celebration-title');
const celebrationDetail = document.getElementById('celebration-detail');
const celebrationPath = document.getElementById('celebration-path');
let celebrationTimer;
let celebrationClosing = false;
let nextCelebration;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const closingSheets = new WeakMap();
const entryCancel = document.getElementById('entry-cancel');
const entrySave = document.getElementById('entry-save');
const logAnother = document.getElementById('log-another');
const discardPending = document.getElementById('discard-pending');
const deleteDialog = document.getElementById('delete-dialog');
const deleteCancel = document.getElementById('delete-cancel');
const deleteConfirm = document.getElementById('delete-confirm');
const deleteError = document.getElementById('delete-error');
const timerPanel = document.getElementById('feed-timer');
const timerClock = document.getElementById('feed-timer-clock');
const timerNote = document.getElementById('feed-timer-note');
const timerToggle = document.getElementById('feed-timer-toggle');
const timerDiscard = document.getElementById('feed-timer-discard');
const lastFeedSummary = document.getElementById('last-feed-summary');
const feedTimerSummary = document.getElementById('feed-timer-summary');
const feedTimerState = document.getElementById('feed-timer-state');
const feedTimerElapsed = document.getElementById('feed-timer-elapsed');
const timerKey = 'nursery-breastfeeding-timer';
const careSavePrefix = 'nursery-care-save:';
const careGenerationKey = 'nursery-data-generation';
let careGeneration = Number(familyPreference(careGenerationKey)) || 0;
const encoder = new TextEncoder();
let feedTimer = readTimer();
let pendingCare = readPendingCare();
let reviewedCare, reviewedTimer;
let timerPersisted = true;
let draft;
let deletion;
let opener;
let today;
let selectedDate = '';
let selectedKind = '';
let last24Hours = false;
let displayedDay;
let displayedEvents;
let state;
let connected = false;
let saving = '';
let refreshing = false;
let statusFailures = 0;
let statusRefreshTimer;
const statusDelays = [5000, 5000, 10000, 20000, 30000];
let writeVersion = 0;
let message = '';
let tone = '';
let confirmed;
let receipt;
let trendLoading = false;
let trendLoadedAt = 0;
let trendView;
let trendData;
let trendHours = 24;
let trendSelection = null;
let trendClockRequest;
let trendClockAttempt = -Infinity;
let savingWifi = false;
let wifiMessage = '';
let deviceCheckedAt = null;
let deviceLoading = false;
let hasDeviceInfo = false;
let openingWifiSetup = false;

function setText(element, text) {
  if (element.textContent !== text) element.textContent = text;
}

function showSaveFeedback(text, inJournal, nextTone = 'success') {
  if (inJournal) {
    journalSaveFeedback.dataset.tone = nextTone;
    setText(journalSaveFeedback, text);
  } else {
    message = text;
    tone = nextTone;
  }
}

const careMoments = {
  feed: ['heart', 'Feed saved', 'Take a breath. The time is in the journal.'],
  diaper: ['star', 'Diaper change saved', 'One tiny bottom, one big victory.'],
  first: ['flower', 'A new First for Baby', 'A little piece of today, tucked away.'],
  heart: ['heart', 'Heart sent', 'They will see it next time.'],
  sync: ['check', 'Care journal caught up', 'Your pending entries are saved.']
};

function dismissSheet(sheet) {
  if (!sheet.open) return Promise.resolve();
  if (closingSheets.has(sheet)) return closingSheets.get(sheet);
  if (reducedMotion.matches) {
    sheet.close();
    return Promise.resolve();
  }
  const closing = new Promise(resolve => {
    function finish(event) {
      if (event?.type === 'transitionend' &&
          (event.target !== sheet || event.pseudoElement || event.propertyName !== 'opacity')) return;
      clearTimeout(fallback);
      sheet.removeEventListener('transitionend', finish);
      sheet.removeEventListener('close', finish);
      if (sheet.open) sheet.close();
      delete sheet.dataset.dismissing;
      closingSheets.delete(sheet);
      resolve();
    }
    const fallback = setTimeout(finish, 480);
    sheet.addEventListener('transitionend', finish);
    sheet.addEventListener('close', finish);
    sheet.dataset.dismissing = '';
  });
  closingSheets.set(sheet, closing);
  return closing;
}

function scrollToControl(control, block = 'nearest') {
  control.scrollIntoView({block, behavior:reducedMotion.matches ? 'instant' : 'smooth'});
}

const story = document.getElementById('storybook');
const momentChoice = document.getElementById('moment-choice');
const momentKey = 'nursery-celebrations';
// Each row has its own turn in the rotation, even when the same option is used all day.
const storyLines = {
  nursing: [
    ['Heart to heart', 'For a little while, the whole world fits in your arms.'],
    ['Just you two', 'A nursing break for Baby. A little pause in the day for you.'],
    ['A pocket of time', '# together, cheek to cheek.'],
    ['A favorite spot', 'Right here, close enough to hear your heartbeat.'],
    ['The little things', 'A tiny hand, a little sigh. The things a timer can’t measure.'],
    ['Close as can be', 'One nursing session at a time, you’re learning each other by heart.']
  ],
  milk: [
    ['Liquid gold', '# of breast milk, with a cuddle on the side.'],
    ['A gift in a bottle', 'There’s a whole story behind that bottle of milk.'],
    ['Milk delivery!', 'Special delivery for Baby, straight to a favorite spot in your arms.'],
    ['Little sips', 'A bottle of breast milk and a front-row seat to that little face.'],
    ['The milk bar', 'Today’s special for Baby is breast milk, served with love.'],
    ['From drop to drop', 'So much care goes into one little bottle.']
  ],
  formula: [
    ['Table for one', 'Formula for Baby. The best seat in the house is in your arms.'],
    ['Bottle service', '# of formula for the tiniest guest in the house.'],
    ['The little café', 'One bottle of formula, made especially for Baby.'],
    ['Order up!', 'The chef gets a gold star. Baby gets a bottle.'],
    ['A quiet duet', 'Little sips of formula and the sound of your voice.'],
    ['The usual, please', 'Formula on the menu. A little time together on the house.']
  ],
  wet: [
    ['Rain check', 'A wet diaper traded for a dry one. Nicely done.'],
    ['Clear skies', 'A # shower in the nursery. You brought the sunshine.'],
    ['Dry again', 'Two little tabs and the rainy season is over.'],
    ['Splash patrol', 'Wet diaper spotted. Fresh diaper on duty.'],
    ['A change in the air', 'The nursery forecast just turned dry.'],
    ['Puddle jumper', 'One wet diaper down. A gold star for the cleanup crew.']
  ],
  dirty: [
    ['Special delivery', 'Baby left you a parcel. You handled the unpacking.'],
    ['Cleanup champion', 'A # cleanup for a very small someone.'],
    ['Tiny bottom. Big win.', 'A dirty diaper for the bin. A gold star for you.'],
    ['The pit stop', 'Fresh diaper fitted. Little legs cleared for kicking.'],
    ['Wipe wizard', 'One wave of the wipes and the mess disappears.'],
    ['A clean getaway', 'That dirty diaper is history. Back to the cuddles.']
  ],
  both: [
    ['Double feature', 'Wet and dirty in one diaper. That deserves a curtain call.'],
    ['Two for one', '# Take a bow, cleanup crew.'],
    ['The full program', 'A splash, a surprise, and a fresh start.'],
    ['Double duty', 'Both kinds of mess. One very capable pair of hands.'],
    ['A perfect pair', 'Baby brought the rain and the mud. You brought the wipes.'],
    ['Encore!', 'Two surprises under one set of tabs. What a performance.']
  ],
  first: [
    ['A new First for Baby'], ['Through @’s eyes'], ['One for the family book'],
    ['A page from @'], ['A moment to keep'], ['For Baby, from @']
  ]
};
const storyGroups = {feed:['nursing','milk','formula'], diaper:['wet','dirty','both']};
// Headlines and captions are independent so familiar words meet in new combinations.
const extraTitles = {
  nursing:'Within earshot|A familiar rhythm|The softest seat|Near enough|Held awhile|Two heartbeats|A little hush|Milk and murmurs|In your arms|A quiet corner|The world can wait|Tucked in close|Room for two|The listening place|A tender minute|A familiar tune|Little anchor|Time together',
  milk:'A bottle of care|Milk for one|Every little drop|The house white|From you with love|A little pour|Special reserve|A seat by your heart|The good stuff|A tiny toast|A sip and a sigh|A bottle for Baby|A labor of love|The milk cart|A small treasure|By the ounce|A little table|Something precious',
  formula:'Made for Baby|The bottle club|A little recipe|A seat for one|The house special|A tiny regular|Bottle break|The mixing bowl|From scoop to sip|A little bottle date|Baby’s café|A very small order|The sweetest guest|Fresh from the kitchen|The bottle brigade|Chef’s choice|An armful of love|One little bottle',
  wet:'After the rain|Puddle patrol|The dry side|A little sunshine|A fresh landing|Raincoat ready|All clear|Cloud watch|The umbrella club|A dry spell|Two tabs later|The weather desk|A drier outlook|A passing cloud|Back to dry|Forecast revised|The splash report|Clouds parting',
  dirty:'Parcel collected|The great escape|Wipes at the ready|A small operation|Fresh start|Mission accomplished|An expert change|The cleanup crew|A tidy finish|In the bag|The nose knows|One for the books|The changing guard|A fresh pair of tabs|A very tiny client|All wrapped up|Wipe of honor|The pit crew',
  both:'A double bill|Two acts, one show|A busy diaper|Twice the adventure|A double take|One of everything|The grand finale|The whole package|A little duet|A mixed bag|The works|An eventful change|Rain and mud|The double shift|Two tricks at once|The combo platter|A double helping|Full house',
  first:'A page for later|Remember this|In @’s own words|A tiny landmark|A story for someday|Baby through @’s eyes|Between these pages|A piece of this story|One for the ages|A keepsake from @|Written with love|A new little chapter|A day to remember|For a future birthday|In the family album|A line from @|A moment in ink|Pressed like a flower'
};
const extraLines = {
  nursing:[
    'Baby knows that heartbeat. A familiar sound from the very beginning.',
    '# together in your own little corner of the world.',
    'Some things are measured in minutes. Others in the curve of a tiny cheek.',
    'Nursing takes time. You gave Baby yours.',
    'Clover kept watch in the garden while you held Baby close.',
    'A nursing pause, with room for a song if you felt like singing.',
    'The journal can remember the minutes. You get to remember that little face.',
    'A little milk, a familiar voice, a place to curl up.',
    'There’s a whole world to discover. For now, there’s you.',
    '# at the breast. Another flower for Baby’s garden.',
    'Even on the harder days, being here with them counts.',
    'You’ve held them through another feed. Let your shoulders drop a little.',
    'A little space in the day shaped exactly like Baby.',
    'If this moment had a soundtrack, it would start with your heartbeat.'
  ],
  milk:[
    'Before the first sip, someone already put time and care into this milk.',
    'A bottle of breast milk for Baby. Clover will mind the flowers.',
    '# of breast milk, and a little more of this story in the journal.',
    'There’s a lot of work behind the little marks on this bottle.',
    'The bottle fits in one hand. The love behind it would fill the room.',
    'Breast milk for the smallest member of the family.',
    'Milk by the ounce, affection by the armful.',
    'Clover’s café has one customer and a very devoted staff.',
    'Another milk flower opens in Baby’s garden.',
    'From the time spent making milk to the arms holding the bottle.',
    'The tiniest guest has the very best view of you.',
    'A breast milk bottle, served at Baby’s own pace.',
    'That bottle had a whole journey before it got to them.',
    'You took care of the milk. The journal has the details.'
  ],
  formula:[
    'One carefully made bottle for a very important little person.',
    'A formula feed for Baby. Clover sends compliments to the kitchen.',
    'The café is small enough to fit in the crook of your arm.',
    'You made the formula. Baby made it a date.',
    '# of formula, with all the attention in the room.',
    'Some recipes come with a tiny audience.',
    'A little bottle, a familiar face, a moment just for them.',
    'Every scoop is one of those quiet things you do for Baby.',
    'Clover has added a flower to the menu in honor of this bottle.',
    'A formula bottle for one, a little time together for two.',
    'There’s care in the measuring and care in the holding.',
    'The smallest table in the house has excellent service.',
    'The journal has this feed. No need to keep the numbers in your head.',
    'Another bottle prepared, another little part of the day cared for.'
  ],
  wet:[
    'Clover checked under the umbrella. All dry in there.',
    'A fresh diaper and a clear runway for those little feet.',
    'A # shower came through. The changing table is back in business.',
    'The old diaper took the rain with it.',
    'Clover can put the little yellow raincoat away for now.',
    'Wet diaper out, fresh diaper in. A small kindness, many times over.',
    'A tiny weather system passed through the nursery.',
    'Dry and ready for the next important appointment with a cuddle.',
    'Two tabs fastened, one little cloud sent on its way.',
    'The umbrella department would like to thank you for your service.',
    'A fresh start for Baby, right down to the last little fold.',
    'The rain has moved on. Clover is looking for a rainbow.',
    'That wet diaper had a good run. Its shift is over.',
    'A little less soggy, thanks to you.'
  ],
  dirty:[
    'The smallest person in the house has a very efficient mail service.',
    'One # cleanup later, Baby is back in a fresh diaper.',
    'Clover held the fort. You handled the interesting part.',
    'One dirty diaper has officially left the building.',
    'An unglamorous little act of love. Especially the love part.',
    'Little feet, lots of moving parts. You got the job done.',
    'A round of applause from the stuffed animals, please.',
    'The evidence has been filed under “Things we do for love.”',
    'Fresh tabs, clean slate. The wipes can take a breather.',
    'Baby made it. You made it disappear.',
    'A tiny production with a very dedicated backstage crew.',
    'That parcel came with no return address.',
    'The bin gets the diaper. You get the glory.',
    'Clover has nominated you for outstanding work in a tricky situation.'
  ],
  both:[
    'Baby checked both boxes. You handled the rest.',
    'Raincoat on, wipes out. A very busy day at Clover’s weather desk.',
    'A wet diaper with a plot twist.',
    'A splash and a parcel, delivered to the very same address.',
    '# One fresh diaper later, the show is over.',
    'Two jobs for the price of one. That price was a few wipes.',
    'A little rain, a little mud, and a very good rescue.',
    'Baby went for variety. You went for a fresh diaper.',
    'Both departments reporting in. The changing crew has it covered.',
    'One set of tabs was keeping quite a secret.',
    'The weather report and the mail arrived together.',
    'Wet and dirty, handled in a single pit stop.',
    'Clover’s tiny umbrella could only do so much. Good thing you were here.',
    'Two reasons for a change, one very loved little one.'
  ]
};
const byHour = {
  feed:[
    'By moonlight|A feed under the stars|In the hush|A moonlit feed|After dark|A quiet watch|A night together|Moonlight with Baby|A feed by moonlight|A little night music|The late table|The night shift',
    'Morning with Baby|A morning together|Breakfast with Baby|A bloom before noon|A morning feed|The early edition|The morning table|A little morning light|Good morning, Baby|A new day together|Morning in the garden|A morning interlude',
    'An afternoon feed|A little afternoon pause|The afternoon café|The afternoon hour|An afternoon bloom|The daylight shift|Sunlit hours|A pause after noon|The afternoon table|Afternoon with Baby|An afternoon together|A little daylight',
    'An evening feed|The supper club|Evening together|At the end of the day|An evening pause|An evening bloom|The evening table|Dusk in the garden|A feed at day’s end|The supper hour|Evening with Baby|The evening edition'
  ],
  diaper:[
    'The moonlit crew|Clover’s night shift|A moonlit victory|After dark|The overnight crew|A change under the stars|A night in the nursery|A tiny night owl|The moon is on duty|A night shift win|Moonlight and wipes|Night watch',
    'The morning crew|A morning victory|Fresh before noon|The morning shift|The early report|A morning change|A fresh morning|The breakfast shift|Morning on duty|A change before noon|A new day with Baby|A morning adventure',
    'The afternoon shift|A daytime victory|An afternoon change|The afternoon crew|Fresh after noon|A daytime adventure|The afternoon report|A little daylight|Afternoon with Baby|A sunny little victory|The second shift|An afternoon pit stop',
    'The evening crew|An evening change|The evening report|An evening victory|The late edition|The evening shift|A little evening win|The supper shift|Evening in the nursery|A change at day’s end|Evening with Baby|The evening patrol'
  ]
};
const rotationKey = 'nursery-story-decks-v1';
const rotationCache=new Map();
const replayKey='nursery-replay-decks-v1';
// Persist only numeric positions. Each item waits at least half a deck
// before returning, even across shuffle boundaries and reloads.
function draw(key, items, preview) {
  if (preview!==undefined) return items[preview%items.length];
  const storageKey=['revisit','medalSignoff'].includes(key) ? replayKey : rotationKey;
  let decks;
  try { decks=JSON.parse(rotationCache.get(storageKey) || familyPreference(storageKey)); } catch {}
  if (!decks || typeof decks!=='object' || Array.isArray(decks)) decks={};
  const n=items.length;
  let [order,pos]=Array.isArray(decks[key])?decks[key]:[];
  if (!Array.isArray(order) || order.length!==n || new Set(order).size!==n ||
      !order.every(i=>Number.isInteger(i)&&i>=0&&i<n) || !Number.isInteger(pos) || pos<0 || pos>n) {
    order=[]; pos=n;
  }
  if (pos===n) {
    // Reintroduce the previous deck's recent items one at a time.
    const pool=order.length ? order.slice() : items.map((_,i)=>i);
    const hold=order.length ? Math.floor(n/2) : 0;
    order=[];
    for (let i=0;i<n;i++) {
      const available=pool.length-Math.max(0,hold-i);
      order.push(pool.splice(Math.floor(Math.random()*available),1)[0]);
    }
    pos=0;
  }
  decks[key]=[order,pos+1];
  const value=JSON.stringify(decks);
  rememberFamily(storageKey,value);
  rotationCache.set(storageKey,familyPreference(storageKey)===value?'':value);
  return items[order[pos]];
}
function storyLabel(kind,entry,preview) {
  if (preview) return 'Preview';
  if (kind==='first') return draw('firstLabel',[
    'Saved in Baby’s book','A First to keep','In Baby’s own story','A new page for Baby',
    'From the family archive','A keepsake for Baby','In the book of Firsts','A memory saved',
    'A page for someday','From the early years','In the keepsake book','Saved for later'
  ]);
  if (!entry.epoch) return careMoments[kind][1];
  const h=new Date(entry.epoch*1000).getHours();
  const period=h<5?0:h<12?1:h<17?2:h<21?3:0;
  return draw(kind+period,byHour[kind][period].split('|'));
}

const gardenWords={
  memories:[
    'A little piece of today is tucked safely into Baby’s book.',
    'One day you might read this page together. For now, the moon keeps it company.',
    'A First found its way into the garden today. Clover saved it a spot among the flowers.',
    'The ink is still fresh on today’s page. What a lovely thing to leave for them.',
    'Today gave you something to remember. Now Baby gets to keep it too.',
    'Clover slipped a violet between the pages to mark this day.',
    'Years from now, a few words from today can bring you right back here.',
    'The moon is just bright enough to read the newest page in Baby’s book.'
  ],
  mixed:[
    'A flower for every feed. A firefly for every change. Look at the garden you grew together.',
    'Clover follows the little lights from flower to flower. Each one began with you.',
    'Milk became petals, changes became lights, and all of it became a day with Baby.',
    'Every little light has a story. So does every bloom.',
    'The flowers have company tonight. See the fireflies keeping watch?',
    'Clover is counting petals and lights. You can let the numbers go.',
    'Feeds and fresh diapers, all scattered across the garden like little stars.',
    'A little light here, a flower there. What a beautiful way to spend a day caring for them.',
    'A flower and a firefly met in the grass. They both had a story about Baby.',
    'If the day felt like a blur, here are a few bright pieces of it.',
    'Even the smallest acts of care leave something glowing behind.',
    'Clover has a front-row seat for the firefly ballet among the flowers.',
    'The moon paints the petals silver. The fireflies add a little gold.',
    'Some of today was measured in milk, some in wipes. This is how Clover remembers it.',
    'You did the little things again and again. Look what grew.',
    'Between the petals and the lights, Clover found a place to rest.'
  ],
  feeds:[
    'Each little flower remembers a time you held Baby close.',
    'The moon found a new bloom in the milk garden.',
    'Clover is saving a petal from today’s feed for tomorrow.',
    'A feed takes a little time. In this garden it leaves a flower behind.',
    'What grows in a garden tended with milk and cuddles? Take a look.',
    'There’s a bloom here that started in your arms.',
    'A flower opens where you paused to feed Baby.',
    'Clover picked a place in the moonlight for a milk blossom.'
  ],
  diapers:[
    'Each light is a moment you made them comfortable again.',
    'The changes you made today left a little light in the garden.',
    'A firefly came to visit after a diaper change. Clover is delighted.',
    'There’s a tiny lantern here for the work of keeping Baby dry.',
    'A fresh diaper for Baby, a glow in the garden for Clover.',
    'Clover has a little light to read by, thanks to you.',
    'One little change was enough to light up the garden.',
    'That glow between the leaves is a thank-you for the fresh start.'
  ],
  quiet:[
    'Clover has found a quiet place under the moon. Stay a little while.',
    'There’s a place beside Clover if you need a moment to yourself.',
    'The moon is out in Baby’s garden. Nothing needs your attention here.',
    'Clover is listening to the grass with those long ears.',
    'A little patch of sky, a sleepy rabbit, a moment to breathe.',
    'The garden is quiet. There’s room here for a day that went unwritten.',
    'Some days belong entirely to the people who lived them.',
    'A crescent moon makes a lovely cradle for a daydream.'
  ]
};
function gardenCopy({feeds,diapers,memories}) {
  const group=memories?'memories':feeds&&diapers?'mixed':feeds?'feeds':diapers?'diapers':'quiet';
  const title=draw('moonTitle',[
    'Under Baby’s moon','The garden at rest','Clover’s lullaby','A pocket of night',
    'Beneath the stars','The moon garden','A hush in the leaves','A little night music',
    'Where the moon waits','Baby’s little sky','A soft place to land','The quiet hour',
    'Clover at dusk','A silver crescent','By the light of the moon','Stars over Baby',
    'The listening garden','A moon for two','The sky above them','Between the stars'
  ]);
  return [title,draw('moon'+group,gardenWords[group])];
}

const storySamples = {
  feed:[{subtype:1, quantity:12}, {subtype:2, quantity:25}, {subtype:3, quantity:30}],
  diaper:[{subtype:1, fullness:1}, {subtype:2, fullness:2}, {subtype:3, fullness:3}],
  first:[{author:1, text:'You smiled at me halfway through our song.'},
    {author:2, text:'You wrapped your fingers around my thumb and held on.'}]
};
// A fresh starting point per visit, independent from the saved rotation.
const previewTurns = Object.fromEntries(Object.keys(storySamples).map(kind=>[kind,Math.floor(Math.random()*120)]));
function storyCopy(kind, entry, previewIndex) {
  const first = kind === 'first';
  const group = first ? 'first' : storyGroups[kind][Number(entry.subtype) - 1];
  const lines = storyLines[group];
  const turn = previewIndex===undefined ? undefined : Math.floor(previewIndex / (first ? 1 : storySamples[kind].length));
  const titles = lines.map(pair=>pair[0]).concat(extraTitles[group].split('|'));
  const title = draw(group+'Title',titles,turn);
  if (first) return [title.replace('@', familyNames[entry.author]), '“' + entry.text + '”'];
  const line = draw(group+'Line',lines.map(pair=>pair[1]).concat(extraLines[group]),turn);
  const quantity = Number(entry.quantity);
  let value;
  if (kind === 'diaper') {
    value = {
      wet:['passing','light','steady','heavy'],
      dirty:['successful','little','proper','big'],
      both:['A double act from Baby.', 'A little of each this time.', 'A bit of both for good measure.', 'Baby went all out this time.']
    }[group][Number(entry.fullness) || 0];
  } else if (group === 'nursing') {
    value = quantity ? quantity + (quantity === 1 ? ' minute' : ' minutes') : 'A little time';
  } else {
    value = quantity ? roomNumber.format(quantity / 10) + ' fl oz' : 'A bottle';
  }
  return [title, line.replace('#', value)];
}
momentChoice.querySelector(familyPreference(momentKey) === 'compact' ? '[value=compact]' : '[value=story]').checked = true;
function updateMomentHelp() {
  const compact = momentChoice.querySelector('[value=compact]').checked;
  setText(document.getElementById('moment-help'), compact ? 'A short confirmation keeps the journal in view.' :
    reducedMotion.matches ? 'Reduce Motion is on, so saves use compact confirmations.' :
    'A full-screen scene stays open until you tap Continue.');
}
updateMomentHelp();
reducedMotion.addEventListener('change', updateMomentHelp);
momentChoice.addEventListener('change', event => {
  rememberFamily(momentKey, event.target.value);
  updateMomentHelp();
});
const medalsToShow = [];
story.addEventListener('close', () => { medalsToShow.length = 0; savedMoment = null; });
story.querySelector('button').addEventListener('click', async event => {
  if (!medalsToShow.length) return dismissSheet(story);
  const button = event.currentTarget;
  if (button.hasAttribute('aria-disabled')) return;
  button.setAttribute('aria-disabled','true');
  if (!reducedMotion.matches) await story.animate([{opacity:1},{opacity:0}],260).finished.catch(()=>{});
  button.removeAttribute('aria-disabled');
  if (!story.open || !medalsToShow.length || closingSheets.has(story)) return;
  // Restart the artwork for each award, including consecutive medals.
  const award = medalsToShow.shift();
  story.style.display='none';
  story.getBoundingClientRect();
  story.style.display='';
  presentMedal(award, false);
  button.focus({preventScroll:true});
});
document.getElementById('previews').addEventListener('click', event => {
  const kind = event.target.closest('[data-preview]')?.dataset.preview;
  if (!kind) return;
  const index = previewTurns[kind]++;
  reveal(kind, storySamples[kind][index % storySamples[kind].length], index);
});

function reveal(kind, entry, previewIndex) {
  const preview = previewIndex !== undefined;
  const [title, sentiment] = storyCopy(kind, entry, previewIndex);
  if (!preview && (reducedMotion.matches || momentChoice.querySelector('[value=compact]').checked || document.querySelector('dialog[open]'))) {
    celebrateCare(kind, title);
    return;
  }
  const first = kind === 'first';
  const label = storyLabel(kind,entry,preview);
  const details = first ? [familyNames[entry.author]] : eventDetails(kind, Number(entry.subtype),
    Number(kind === 'feed' ? entry.quantity : entry.fullness), Number(entry.side) || 0);
  if (preview) details.push('Nothing saved');
  else if (first) details.push(memoryDate.format(new Date(entry.epoch * 1000)));
  else details.unshift(dateFormat.format(new Date(entry.epoch * 1000)));
  const record = details.join(' · ').replace(/ (fl oz|min)$/, (_, unit) => ' ' + unit.replace(' ', ' '));
  story.toggleAttribute('data-bottle',kind==='feed' && Number(entry.subtype)>=2);
  showStory(kind, label, title, sentiment, record);
  if (!preview) {
    savedMoment = kind;
    showPath(kind);
  }
}

function showStory(kind, label, title, sentiment, record, replay = false) {
  savedMoment = null;
  if (kind==='medal') sendLightCue(5);
  if (kind==='reflection') sendLightCue(6);
  story.dataset.kind = kind;
  story.toggleAttribute('data-replay', replay);
  setText(story.querySelector('button'), replay ? (kind==='medal' ? 'Back to medals' : 'Back to the book') : 'Continue');
  setText(document.getElementById('award-label'), label);
  setText(document.getElementById('award-title'), title);
  setText(document.getElementById('award-detail'), sentiment);
  setText(document.getElementById('award-record'), record);
  document.getElementById('award-signature').setAttribute('hidden', '');
  document.getElementById('medal-earned').hidden = true;
  document.getElementById('award-path').hidden = true;
  showCeremony(story);
}

function showCeremony(scene) {
  const burst = scene.querySelector('.burst');
  if (!burst.childElementCount) {
    for (let i = 0; i < 30; i++) {
      const particle = document.createElement('i');
      particle.style.setProperty('--angle', (i * 137.5) + 'deg');
      particle.style.setProperty('--delay', (150 + i % 7 * 90) + 'ms');
      particle.style.setProperty('--radius', (39 + i % 5 * 8) + 'vmax');
      burst.append(particle);
    }
  }
  if (!scene.open) scene.showModal();
  // The family lullaby, when there is one, plays for letters and chapters, and as the dedication's seal breaks.
  chime(scene === story && ['letter', 'chapter'].includes(scene.dataset.kind) ? extras.lullaby : undefined);
  scene.scrollTop = 0;
}

function closeCelebration() {
  if (celebrationClosing) return;
  celebrationClosing = true;
  clearTimeout(celebrationTimer);
  delete celebration.dataset.visible;
  celebrationTimer = setTimeout(() => {
    celebration.hidden = true;
    celebrationClosing = false;
    const next = nextCelebration;
    nextCelebration = undefined;
    if (next) celebrateCare(next.kind, next.caption);
  }, reducedMotion.matches ? 0 : 340);
}

function celebrateCare(kind, caption) {
  if (!celebration.hidden) {
    nextCelebration = {kind, caption};
    closeCelebration();
    return;
  }
  const [icon, title, detail] = careMoments[kind];
  celebration.dataset.kind = kind;
  celebrationSeal.replaceChildren(journalIcon(icon, 'icon'));
  setText(celebrationTitle, title);
  setText(celebrationDetail, caption || detail);
  const step = nextStep(kind);
  setText(celebrationPath, step ? `${step.caption} · ${step.name}` : '');
  celebration.hidden = false;
  // Commit the transparent state before transitioning in.
  celebration.getBoundingClientRect();
  celebration.dataset.visible = '';
  celebrationTimer = setTimeout(closeCelebration, kind === 'first' ? 3650 : 2850);
}

const sideLabels = ['', 'Left side', 'Right side', 'Both sides'];
function eventDetails(kind, subtype, amount, side = 0) {
  const type = (kind === 'feed' ? feedTypes : diaperTypes)[subtype];
  const quantity = kind === 'diaper' ? fullnessLabels[amount] : amount &&
    (subtype === 1 ? `${amount} min` : `${roomNumber.format(amount / 10)} fl oz`);
  return [type, kind === 'feed' && subtype === 1 && sideLabels[side], quantity].filter(Boolean);
}

function showEvent(event, epoch, details = []) {
  const meta = elements[`${event}-meta`];
  if (!epoch) {
    setText(elements[event], 'No entry yet');
    setText(meta, '');
    return;
  }
  const saved = new Date(epoch * 1000);
  const today = saved.toDateString() === new Date().toDateString();
  setText(meta, [(today ? timeFormat : dateFormat).format(saved), ...eventDetails(event, details[0], details[1], event === 'feed' ? details[3] : 0),
    familyNames[details[2]]].filter(Boolean).join(' · '));
  const minutes = Math.floor((Date.now() / 1000 - epoch) / 60);
  let age = 'Recorded';
  if (minutes >= 0) {
    if (minutes === 0) age = 'Just now';
    else if (minutes < 60) age = `${minutes}m ago`;
    else if (minutes < 1440) age = `${Math.floor(minutes / 60)}h ${minutes % 60}m ago`;
    else {
      const days = Math.floor(minutes / 1440);
      age = `${days} ${days === 1 ? 'day' : 'days'} ago`;
    }
  }
  setText(elements[event], age);
}

// Feeding rhythm: the usual gap between feeds over the past day, to help plan rather than to alarm.
let rhythm = {gap:0, version:null, slot:null, loading:false};
function feedGap(epochs) {
  // A feed within 45 minutes of the one before, like a top-up, belongs to the same sitting.
  const starts = [];
  let previous = -Infinity;
  for (const epoch of [...epochs].sort((a, b) => a - b)) {
    if (epoch - previous > 2700) starts.push(epoch);
    previous = epoch;
  }
  // Gaps over eight hours are usually a missed entry, not the rhythm.
  const gaps = starts.slice(1).map((epoch, index) => epoch - starts[index]).filter(gap => gap <= 28800).sort((a, b) => a - b);
  if (gaps.length < 3) return 0;
  const middle = Math.floor(gaps.length / 2);
  const median = gaps.length % 2 ? gaps[middle] : (gaps[middle - 1] + gaps[middle]) / 2;
  return Math.round(median / 300) * 300;
}
function gapLabel(seconds) {
  const minutes = Math.round(seconds / 60), hours = Math.floor(minutes / 60);
  return hours ? `${hours}h${minutes % 60 ? ` ${minutes % 60}m` : ''}` : `${minutes}m`;
}
async function loadRhythm() {
  // Look again after a save, or every quarter hour as the day moves on.
  const slot = Math.floor(Date.now() / 900000);
  if (rhythm.loading || document.hidden || !connected || !state?.storageReady ||
      (rhythm.version === state.historyVersion && rhythm.slot === slot)) return;
  const version = state.historyVersion, generation = careGeneration;
  rhythm.loading = true;
  try {
    const end = Math.floor(Date.now() / 1000) + 1;
    const rows = await request(`/api/today?start=${end - 86400}&end=${end}`);
    if (generation !== careGeneration) return;
    rhythm.gap = feedGap(rows.filter(row => row[1] === 0).map(row => row[0]));
    rhythm.version = version;
    rhythm.slot = slot;
    renderFeedNext();
  } catch { /* The hint waits for the next refresh. */ }
  finally { rhythm.loading = false; }
}
function renderFeedNext() {
  const side = suggestedSide();
  setText(feedNext, [rhythm.gap && `Every ~${gapLabel(rhythm.gap)}`, side && `${side === 1 ? 'Left' : 'Right'} side next`]
    .filter(Boolean).join(' · '));
}

function render() {
  for (const button of resetButtons) button.disabled = !connected || Boolean(saving);
  renderSharedTimer();
  const now = new Date();
  if (firsts.open && memoryFields.day.max !== localInput(now).slice(0,10)) {
    if (!memoryFields.text.value && memoryFields.day.value === memoryFields.day.max) memoryFields.day.value = '';
    updateMemoryDate();
  }
  const hour = now.getHours();
  const sky = hour < 5 || hour >= 21 ? 'night' : hour < 12 ? 'morning' : hour < 17 ? 'day' : 'evening';
  const name = familyNames[caregiver()];
  setText(todayDate, name ? `${{night:'Hello', morning:'Good morning', day:'Good afternoon', evening:'Good evening'}[sky]}, ${name} · ${greetingDate.format(now)}` :
    dashboardDate.format(now));
  if (todayDate.parentElement.dataset.sky !== sky) {
    todayDate.parentElement.dataset.sky = sky;
    setText(document.getElementById('chapter'), {
      night:'Moonlight with', morning:'Morning with', day:'Today with', evening:'Evening with'
    }[sky]);
  }
  const networkState = connected ? 'connected' : message ? 'offline' : 'connecting';
  exportCsv.hidden = !connected || !state?.storageReady;
  backupDownload.hidden = exportCsv.hidden;
  updateRestoreButton();
  settingsOpen.dataset.state = networkState;
  lastFeedSummary.hidden = Boolean(feedTimer);
  feedTimerSummary.hidden = !feedTimer;
  if (feedTimer) {
    setText(feedTimerState, feedTimer.stoppedAt ? 'Feed to save' : 'Feed in progress');
    setText(feedTimerElapsed, timerElapsed());
  }
  setText(elements.network, connected ? (state.setupMode ? 'Hotspot' : 'Home Wi-Fi') :
    networkState === 'offline' ? 'Offline' : 'Connecting');
  setText(settingsSignal, elements.network.textContent);
  settingsSignal.dataset.state = networkState;
  configureWifi.hidden = !(connected && state?.setupMode && state?.storageReady);
  if (settingsDialog.open) refreshDeviceInfo();
  if (dialog.open) updateEntryActions();
  const count = pendingCare.length + Number(Boolean(pendingTimer()));
  setText(pendingTotal, count ? `${count} pending ${count === 1 ? 'entry' : 'entries'} in this browser.` : 'No pending entries in this browser.');
  exportPending.disabled = !count;
  pendingSync.hidden = count === 0 && saving !== 'sync';
  pendingShortcut.hidden = pendingSync.hidden;
  setText(pendingShortcutLabel, saving === 'sync' ? 'Syncing entries…' :
    `${count} ${count === 1 ? 'entry' : 'entries'} waiting to sync`);
  syncEntries.setAttribute('aria-disabled', String(Boolean(saving) || !connected || !state?.storageReady));
  setText(pendingCount, count === 1 ? '1 entry on this device' : `${count} entries on this device`);
  pendingReview.inert = Boolean(saving);
  if (!count && !saving) pendingReview.open = false;
  if (pendingReview.open) renderPendingReview();
  for (const jump of journalJumps) {
    const epoch = jump.dataset.jumpKind === 'feed' ? state?.lastFeed : state?.lastDiaper;
    jump.disabled = !connected || !state?.storageReady || !epoch || epoch * 1000 > now.getTime();
  }
  for (const button of buttons) {
    const event = button.dataset.event;
    const active = event === saving;
    const saved = event === confirmed?.event && connected;
    const timerShortcut = event === 'feed' && feedTimer;
    const pending = pendingFor(event);
    const label = pending ? (event === 'feed' ? 'Resume feed' : 'Resume diaper') :
      timerShortcut ? (feedTimer.stoppedAt ? 'Finish feed' : 'Resume timer') : labels[event];
    button.setAttribute('aria-label', label);
    button.setAttribute('aria-disabled', String(Boolean(saving || saved)));
    button.dataset.state = active ? 'saving' : saved ? 'saved' : '';
    button.closest('.entry').dataset.saved = String(saved);
    setText(button.querySelector('span'), active ? 'Saving…' : saved ? 'Saved' : label);
  }
  elements.feedback.dataset.tone = tone;
  retryConnection.hidden = networkState !== 'offline';
  undoButton.hidden = !receipt || receipt.inJournal;
  journalUndo.hidden = !receipt?.inJournal;
  undoButton.disabled = journalUndo.disabled = !connected || !state?.storageReady || Boolean(saving);
  setText(elements.feedback, message || (connected && state && !state.storageReady ? 'Device storage is unavailable. New entries can be saved in this browser.' : ''));
  if (!state) {
    renderLights();
    if (networkState === 'offline') setText(todayNote, 'Reconnect to see today’s entries.');
    return;
  }
  wifiSetup.hidden = !state.setupMode || !state.storageReady;
  wifiSubmit.disabled = savingWifi || !connected;
  setText(wifiNote, wifiMessage || (state.homeJoinFailed ?
    'The NodeMCU will keep trying the saved network. Update the name or password if they changed.' :
    'Enter your 2.4 GHz network details.'));
  renderRecentCare(now);
  const {temperatureC, humidity, sensorError, lastFeed, lastDiaper} = state;
  setText(elements.temperature, temperatureC === null ? '—' : `${roomNumber.format(temperatureC * 1.8 + 32)} °F`);
  setText(elements.humidity, humidity === null ? '—' : `${roomNumber.format(humidity)}%`);
  setText(elements['sensor-note'], !connected ? 'Disconnected. Showing the last readings received.' : sensorError ?
    (temperatureC === null ? 'Sensor unavailable. Check the wiring and sensor type.' : 'Sensor unavailable. Showing the last good reading.') :
    temperatureC === null ? 'Waiting for the first reading…' : '');
  setText(roomTemperature, elements.temperature.textContent);
  setText(roomHumidity, elements.humidity.textContent);
  setText(roomStatus, elements['sensor-note'].textContent);
  showEvent('feed', lastFeed, state.feedDetails);
  showEvent('diaper', lastDiaper, state.diaperDetails);
  renderFeedNext();
  loadRhythm();
  if (!viewPanels.journal.hidden) updateToday(now);
  renderLights();
  renderGarden(now);
  renderKeepsakes(now);
  if (roomTrends.open) refreshTrend();
}

function journalIcon(symbol, className) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  const use = document.createElementNS(ns, 'use');
  svg.setAttribute('class', className);
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.6');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  use.setAttribute('href', `#i-${symbol}`);
  svg.append(use);
  return svg;
}

function formatBytes(bytes) {
  if (bytes >= 1048576) return `${(bytes / 1048576).toLocaleString(undefined, {maximumFractionDigits:2})} MiB`;
  if (bytes >= 1024) return `${roomNumber.format(bytes / 1024)} KiB`;
  return `${roomNumber.format(bytes)} B`;
}

function formatUptime(seconds) {
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  return hours < 24 ? `${hours}h ${minutes % 60}m` : `${Math.floor(hours / 24)}d ${hours % 24}h`;
}

async function refreshDeviceInfo() {
  if (deviceLoading || document.hidden || (deviceCheckedAt !== null && performance.now() - deviceCheckedAt < 15000)) return;
  deviceLoading = true;
  if (!hasDeviceInfo) setText(device.notice, 'Connecting to the NodeMCU…');
  try {
    const info = await request('/api/device');
    hasDeviceInfo = true;
    const connection = {home:'Home Wi-Fi', hotspot:'Nursery hotspot', disconnected:'Disconnected'};
    const sensorState = {ready:'Reading', waiting:'Waiting for first reading', unavailable:'Unavailable'};
    setText(device.connection, connection[info.mode] || '—');
    setText(device.ssid, info.ssid || '—');
    setText(device.ip, info.address === '0.0.0.0' ? '—' : info.address);
    const localUrl = info.mode === 'home' && /^http:\/\/[a-z0-9-]+\.local\/$/.test(info.dashboardUrl) ? info.dashboardUrl : '';
    device['local-row'].hidden = device.qr.hidden = !localUrl;
    if (localUrl) {
      device['local-link'].href = localUrl;
      setText(device['local-link'], new URL(localUrl).hostname);
    }
    device['signal-row'].hidden = !Number.isFinite(info.rssi);
    if (!device['signal-row'].hidden) setText(device.signal, `${info.rssi} dBm`);
    const available = info.storageTotalBytes > 0;
    setText(device.storage, available ? `${formatBytes(info.storageFreeBytes)} free of ${formatBytes(info.storageTotalBytes)}` :
      'Local storage unavailable');
    device.meter.hidden = !available;
    if (available) {
      device.meter.max = info.storageTotalBytes;
      device.meter.value = info.storageTotalBytes - info.storageFreeBytes;
    }
    const {careSlotsUsed, careSlotLimit, careEvictBatch} = info;
    restoreAllowed = info.logging && careSlotsUsed === 0;
    updateRestoreButton();
    const hasCounts = info.logging && Number.isSafeInteger(careSlotsUsed) && Number.isSafeInteger(careSlotLimit) &&
      Number.isSafeInteger(careEvictBatch) && careSlotsUsed >= 0 && careSlotsUsed <= careSlotLimit &&
      careEvictBatch > 0 && careEvictBatch <= careSlotLimit;
    setText(device.log, hasCounts ? `${roomNumber.format(careSlotsUsed)} of ${roomNumber.format(careSlotLimit)} care log slots used` :
      info.logging ? 'Care log available' : 'Care log unavailable');
    const rollover = careSlotsUsed === careSlotLimit ? 'The next new entry' : 'Once full, the next new entry';
    setText(device.retention, hasCounts ?
      `${rollover} clears the oldest ${roomNumber.format(careEvictBatch)} slots. Deleted entries keep their slots until they roll off.` : '');
    setText(device.sensor, `${info.sensor} · ${sensorState[info.sensorStatus] || 'Unknown'}`);
    setText(device.uptime, formatUptime(info.uptimeSeconds));
    setText(device.flash, formatBytes(info.flashBytes));
    setText(device.heap, formatBytes(info.heapBytes));
    setText(device.notice, '');
  } catch {
    setText(device.notice, hasDeviceInfo ? 'Connection lost. Showing the last device details received.' :
      'Could not reach the NodeMCU. Check the Wi-Fi connection and try again.');
  } finally {
    deviceCheckedAt = performance.now();
    deviceLoading = false;
  }
}

function updateAppearanceOptions() {
  for (const radio of appearanceOptions.querySelectorAll('input')) {
    radio.checked = radio.value === document.documentElement.dataset.appearance;
  }
}
updateAppearanceOptions();
appearanceOptions.addEventListener('change', event => {
  const preference = event.target.value;
  applyAppearance(preference);
  try { localStorage.setItem(appearanceKey, preference); } catch { /* Keep the choice for the open page. */ }
});

const settingsTabs = [...settingsBody.querySelectorAll('[role=tab]')];
function selectSettingsTab(index, focus = true) {
  settingsTabs.forEach((tab, i) => {
    const active = i === index;
    tab.setAttribute('aria-selected', String(active));
    tab.tabIndex = active ? 0 : -1;
    const panel = document.getElementById(tab.getAttribute('aria-controls'));
    panel.hidden = !active;
  });
  settingsBody.style.setProperty('--page', index);
  device.notice.hidden = index === 0 || settingsTabs[index].id==='tab-lights';
  if (settingsTabs[index].id==='tab-lights') renderLights();
  if (focus) settingsTabs[index].focus({preventScroll:true});
}
settingsTabs.forEach((tab, index) => {
  tab.addEventListener('click', () => selectSettingsTab(index));
  tab.addEventListener('keydown', event => {
    const length = settingsTabs.length;
    const next = {ArrowLeft:(index + length - 1) % length, ArrowRight:(index + 1) % length, Home:0, End:length - 1}[event.key];
    if (Number.isInteger(next)) {
      event.preventDefault();
      selectSettingsTab(next);
    }
  });
});
settingsOpen.addEventListener('click', () => {
  selectSettingsTab(0, false);
  deviceCheckedAt = null;
  settingsDialog.showModal();
  document.getElementById('prefs-style').scrollTop = 0;
  settingsBody.focus({preventScroll:true});
  refreshDeviceInfo();
});
document.getElementById('settings-close').addEventListener('click', () => dismissSheet(settingsDialog));
configureWifi.addEventListener('click', () => {
  openingWifiSetup = true;
  dismissSheet(settingsDialog);
});
settingsDialog.addEventListener('close', () => {
  if (openingWifiSetup && !wifiSetup.hidden) {
    navigateDashboard('today');
    wifiSetup.open = true;
    const summary = wifiSetup.querySelector('summary');
    summary.focus({preventScroll:true});
    scrollToControl(summary);
  } else {
    settingsOpen.focus({preventScroll:true});
  }
  openingWifiSetup = false;
});

function careRow(event, subtype, amount, date, dated, who, side = 0) {
  const item = document.createElement('li');
  const action = document.createElement('button');
  const body = document.createElement('span');
  const name = document.createElement('strong');
  const icon = document.createElement('span');
  const line = document.createElement('span');
  const time = document.createElement('time');
  item.className = event;
  action.className = 'event-open';
  action.type = 'button';
  body.className = 'event-copy';
  name.textContent = event === 'feed' ? 'Feed' : 'Diaper change';
  icon.className = 'icon-pad';
  icon.append(journalIcon(event, 'icon'));
  line.className = 'event-line';
  line.textContent = [...eventDetails(event, subtype, amount, side), familyNames[who]].filter(Boolean).join(' · ');
  time.className = dated ? 'event-time event-time-dated' : 'event-time';
  time.dateTime = date.toISOString();
  time.textContent = (dated ? dateFormat : timeFormat).format(date);
  body.append(name, line);
  action.append(icon, body, time, journalIcon('chevron', 'event-chevron'));
  item.append(action);
  return {item, action};
}

function renderRecentCare(now) {
  const entries = state.dataGeneration === careGeneration ? state.recentCare : [];
  recentCare.hidden = !entries || (!entries.length && (!connected || !state.storageReady));
  if (recentCare.hidden) return;
  const signature = JSON.stringify([now.toDateString(), entries]);
  if (signature !== recentCareSignature) {
    const focused = document.activeElement?.closest('#recent-care-list [data-id]')?.dataset.id;
    const rows = entries.map(([id, epoch, kind, subtype, amount, who]) => {
      const event = kind === 0 ? 'feed' : 'diaper';
      const date = new Date(epoch * 1000);
      const day = localInput(date).slice(0,10);
      const {item, action} = careRow(event, subtype, amount, date, date.toDateString() !== now.toDateString(), who);
      item.dataset.id = String(id);
      action.addEventListener('click', () => {
        jumpToJournal(day, '');
        recentCareTarget = {id, day:today};
        revealRecentCare();
      });
      return item;
    });
    recentCareList.replaceChildren(...rows);
    rows.find(row => row.dataset.id === focused)?.firstElementChild.focus({preventScroll:true});
    recentCareSignature = signature;
  }
  recentCareEmpty.hidden = Boolean(entries.length);
  paintHearts();
  for (const button of recentCareList.querySelectorAll('button')) button.disabled = !connected || !state.storageReady;
}

function revealRecentCare() {
  if (!recentCareTarget) return;
  const {id, day} = recentCareTarget;
  if (day !== today || viewPanels.journal.hidden) {
    recentCareTarget = undefined;
    return;
  }
  if (day.loading || !day.events) return;
  recentCareTarget = undefined;
  const detail = document.getElementById(`journal-entry-${id}`);
  if (!detail) {
    setText(journalFeedback, 'This entry is no longer available.');
    return;
  }
  const button = detail.previousElementSibling;
  detail.hidden = detail.inert = false;
  button.setAttribute('aria-expanded', 'true');
  button.focus({preventScroll:true});
  scrollToControl(button);
}

function renderToday() {
  const events = today.events;
  if (today !== displayedDay || events !== displayedEvents) {
    const previous = Array.from(timelineList.children);
    const existing = new Map(previous.map(row => [row.dataset.id, row]));
    const anchor = today === displayedDay && timelineList.getBoundingClientRect().top < 0 ?
      previous.find(row => row.getBoundingClientRect().bottom > 0) : undefined;
    const anchorTop = anchor?.getBoundingClientRect().top;
    let focusRow;
    const rows = (events || []).map(record => {
      const [id, epoch, kind, subtype, quantity, fullness, notes, stoolColor, stoolTexture, seediness, revision, who] = record;
      const key = String(id);
      const reusable = today === displayedDay && existing.get(key);
      if (reusable && reusable.dataset.revision === String(revision) && reusable.dataset.who === String(who)) {
        existing.delete(key);
        return reusable;
      }
      const event = kind === 0 ? 'feed' : 'diaper';
      const {item, action} = careRow(event, subtype, kind === 0 ? quantity : fullness,
        new Date(epoch * 1000), today.rolling, who, kind === 0 ? fullness : 0);
      item.dataset.id = key;
      item.dataset.revision = String(revision);
      item.dataset.who = String(who);
      const detail = document.createElement('div');
      detail.className = 'event-detail-drawer';
      detail.id = `journal-entry-${key}`;
      detail.hidden = detail.inert = reusable?.firstElementChild.getAttribute('aria-expanded') !== 'true';
      const content = document.createElement('div');
      content.className = 'event-details';
      detail.append(content);
      action.setAttribute('aria-controls', detail.id);
      action.setAttribute('aria-expanded', String(!detail.hidden));
      action.addEventListener('click', () => {
        detail.hidden = detail.inert = !detail.hidden;
        action.setAttribute('aria-expanded', String(!detail.hidden));
      });
      if (kind === 1 && subtype >= 2) {
        const description = [stoolColors[stoolColor], stoolTextures[stoolTexture], seedinessLabels[seediness]].filter(Boolean);
        if (description.length) {
          const descriptionText = document.createElement('p');
          descriptionText.textContent = description.join(' · ');
          content.append(descriptionText);
        }
      }
      if (notes) {
        const note = document.createElement('p');
        note.className = 'notes';
        note.textContent = notes;
        content.append(note);
      }
      const edit = document.createElement('button');
      edit.type = 'button';
      edit.className = 'text-button journal-edit';
      edit.textContent = kind === 0 ? 'Edit feed' : 'Edit diaper change';
      edit.addEventListener('click', () => openEntry(event, edit, record));
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'text-button journal-delete';
      remove.textContent = 'Delete';
      remove.setAttribute('aria-label', kind === 0 ? 'Delete feed' : 'Delete diaper change');
      remove.addEventListener('click', () => openDelete(remove, record));
      const actions = document.createElement('div');
      actions.className = 'journal-actions';
      actions.append(edit, remove);
      const heart = heartButton(kind, id, who, epoch);
      if (heart) actions.prepend(heart);
      content.append(actions);
      item.append(detail);
      if (reusable?.contains(document.activeElement)) focusRow = action;
      return item;
    });
    for (const row of existing.values()) row.remove();
    for (const [index, row] of rows.entries()) {
      const current = timelineList.children[index];
      if (row !== current) timelineList.insertBefore(row, current || null);
    }
    const currentAnchor = anchor?.isConnected ? anchor : rows.find(row => row.dataset.id === anchor?.dataset.id);
    if (currentAnchor) window.scrollBy(0, currentAnchor.getBoundingClientRect().top - anchorTop);
    focusRow?.focus({preventScroll:true});
    displayedDay = today;
    displayedEvents = events;
  }
  for (const button of timelineList.querySelectorAll('.journal-actions button')) button.disabled = !connected || !state.storageReady;
  for (const filter of journalFilters) {
    filter.disabled = !connected || !state.storageReady;
    filter.setAttribute('aria-pressed', String(filter.dataset.journalKind === today.kind));
  }
  earlierButton.hidden = !today.before;
  earlierButton.disabled = today.loading || !connected;
  exportView.hidden = !connected || !state.storageReady || !events || Boolean(today.error);
  if (!exportView.hidden) {
    const query = new URLSearchParams({start:today.start, end:today.end, kind:today.kind});
    exportView.href = `/api/export.csv?${query}`;
  }
  const totals = events?.length ? today.totals : null;
  const totalLabels = totals?.flatMap((count, index) => {
    const kind = journalKinds[index];
    return !today.kind || today.kind === kind ? [`${count} ${kind}${count === 1 ? '' : 's'}`] : [];
  });
  const shares = totals && today.people?.slice(1).flatMap((count, index) => count ? [`${familyNames[index + 1]} ${count}`] : []);
  setText(journalTotals, [totalLabels?.join(' · '), shares?.length ? 'Shared: ' + shares.join(' · ') : ''].filter(Boolean).join('\n'));
  let note = '';
  if (!state.storageReady) note = 'Care history is unavailable on the NodeMCU.';
  else if (!connected) note = events ? 'Offline. Showing the last entries received.' : 'Reconnect to see care entries.';
  else if (today.error) note = today.error;
  else if (!events) note = 'Loading care entries…';
  else if (!events.length) {
    const items = today.kind ? `${today.kind}s` : 'entries';
    const period = today.rolling ? 'in the last 24 hours' : selectedDate ? 'on this day' : 'today';
    note = `No ${items} ${period}.`;
  }
  setText(todayNote, note);
  paintHearts();
  revealRecentCare();
}

function localInput(date) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0,16);
}

function restoreJournalLocation() {
  const params = new URLSearchParams(location.hash.slice(1));
  const day = params.get('journal') || '';
  const kind = params.get('kind');
  const parsed = new Date(`${day}T12:00:00`);
  const todayKey = localInput(new Date()).slice(0,10);
  last24Hours = day === 'last-24-hours';
  selectedDate = /^\d{4}-\d{2}-\d{2}$/.test(day) && day >= historyDate.min && day < todayKey &&
    Number.isFinite(parsed.getTime()) && localInput(parsed).slice(0,10) === day ? day : '';
  selectedKind = kind === 'feed' || kind === 'diaper' ? kind : '';
}

function journalHash(day, kind, rolling) {
  const params = new URLSearchParams();
  if (rolling || day) params.set('journal', rolling ? 'last-24-hours' : day);
  if (kind) params.set('kind', kind);
  return '#' + (params.toString() || 'journal');
}

function saveJournalLocation() {
  const url = new URL(location.href);
  url.hash = journalHash(selectedDate, selectedKind, last24Hours);
  journalLink.hash = url.hash;
  if (url.hash !== location.hash) history.replaceState(null, '', url);
}

function selectJournalDate(day) {
  const todayKey = localInput(new Date()).slice(0,10);
  last24Hours = false;
  journalAdd.open = false;
  selectedDate = day < todayKey ? day : '';
  saveJournalLocation();
  setText(journalFeedback, '');
  render();
}

function updateToday(now) {
  const day = selectedDate ? new Date(`${selectedDate}T00:00:00`) : now;
  const start = Math.max(1704067200, new Date(day.getFullYear(), day.getMonth(), day.getDate()).getTime() / 1000);
  const end = new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1).getTime() / 1000;
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  const todayKey = localInput(now).slice(0,10);
  historyDate.max = todayKey;
  if (document.activeElement !== historyDate) historyDate.value = last24Hours ? '' : selectedDate || todayKey;
  const isToday = !last24Hours && !selectedDate;
  const label = last24Hours ? 'Last 24 hours' : isToday ? 'Today' :
    selectedDate === localInput(yesterday).slice(0,10) ? 'Yesterday' : weekdayFormat.format(day);
  const caption = last24Hours ? `Since ${dateFormat.format(new Date(now.getTime() - 86400000))}` : dayFormat.format(day);
  setText(todayTitle, label);
  setText(dayCaption, caption);
  historyToggle.setAttribute('aria-label', `Choose journal date · ${label}, ${caption}`);
  dayNav.dataset.rolling = String(last24Hours);
  previousDay.disabled = last24Hours || (selectedDate || todayKey) <= historyDate.min;
  nextDay.disabled = last24Hours || isToday;
  backToToday.hidden = isToday;
  journalAdd.hidden = !selectedDate;
  if (!today || today.kind !== selectedKind || today.rolling !== last24Hours ||
      (!last24Hours && (today.start !== start || today.end !== end))) {
    today = {start, end, rolling:last24Hours, kind:selectedKind};
  }
  renderToday();
  if (!document.hidden && connected && state.storageReady && !today.loading && (!today.events || today.version !== state.historyVersion ||
      (today.rolling && today.rangeMinute !== Math.floor(now.getTime() / 60000)))) {
    loadToday(today, state.historyVersion);
  }
}

async function loadToday(day, version, before = 0, beforeEpoch = 0) {
  day.loading = true;
  renderToday();
  try {
    const now = Date.now();
    const newWindow = day.rolling && !before;
    const end = newWindow ? Math.floor(now / 1000) + 1 : day.end;
    const start = newWindow ? end - 86400 : day.start;
    const oldest = !before && day.expanded ? day.events.findLast(row => row[1] >= start) : null;
    const events = new Map(before ? day.events.map(row => [row[0], row]) : []);
    let cursor = before;
    let cursorEpoch = beforeEpoch;
    let totals, people;
    do {
      const result = await request(`/api/today?start=${start}&end=${end}&details=1&order=time&before=${cursor}&beforeEpoch=${cursorEpoch}&kind=${day.kind}`, undefined, 10000);
      for (const row of result.events) events.set(row[0], row);
      totals = result.totals;
      people = result.people;
      cursor = result.before;
      cursorEpoch = result.beforeEpoch;
    } while (cursor && oldest && (cursorEpoch > oldest[1] || (cursorEpoch === oldest[1] && cursor > oldest[0])) &&
      day === today && connected);
    if (day === today && version !== state.historyVersion) {
      day.error = false;
      return;
    }
    day.events = [...events.values()].sort((a, b) => b[1] - a[1] || b[0] - a[0]);
    day.before = cursor;
    day.beforeEpoch = cursorEpoch;
    day.totals = totals;
    day.people = people;
    if (newWindow) {
      day.start = start;
      day.end = end;
      day.rangeMinute = Math.floor(now / 60000);
    }
    if (before) day.expanded = true;
    day.version = version;
    day.error = false;
  } catch {
    day.error = before ? 'Could not load earlier entries. Try again.' : 'Could not load care entries. Retrying…';
  } finally {
    day.loading = false;
    if (day === today && !viewPanels.journal.hidden) {
      renderToday();
      if (!document.hidden && !day.error && connected && state.storageReady && day.version !== state.historyVersion) {
        loadToday(day, state.historyVersion);
      }
    }
  }
}

earlierButton.addEventListener('click', () => {
  if (today.before && !today.loading && connected) loadToday(today, state.historyVersion, today.before, today.beforeEpoch);
});

function showCalendar(open) {
  historyTools.hidden = !open;
  historyToggle.setAttribute('aria-expanded', String(open));
}

function jumpToJournal(day, kind) {
  journalPlace = null;
  const date = day < localInput(new Date()).slice(0,10) ? day : '';
  navigateDashboard('journal', journalHash(date, kind, false));
  historyToggle.focus({preventScroll:true});
  journalTitle.scrollIntoView({block:'start'});
}

for (const jump of journalJumps) {
  jump.addEventListener('click', () => {
    const kind = jump.dataset.jumpKind;
    const epoch = kind === 'feed' ? state.lastFeed : state.lastDiaper;
    jumpToJournal(localInput(new Date(epoch * 1000)).slice(0,10), kind);
  });
}

function shiftJournalDate(days) {
  const day = selectedDate ? new Date(`${selectedDate}T00:00:00`) : new Date();
  day.setDate(day.getDate() + days);
  selectJournalDate(localInput(day).slice(0,10));
}

historyToggle.addEventListener('click', () => showCalendar(historyTools.hidden));
for (const filter of journalFilters) {
  filter.addEventListener('click', () => {
    if (selectedKind === filter.dataset.journalKind) return;
    selectedKind = filter.dataset.journalKind;
    saveJournalLocation();
    setText(journalFeedback, '');
    render();
  });
}
document.getElementById('last-24-hours').addEventListener('click', () => {
  last24Hours = true;
  selectedDate = '';
  saveJournalLocation();
  journalAdd.open = false;
  setText(journalFeedback, '');
  showCalendar(false);
  render();
  historyToggle.focus();
});
previousDay.addEventListener('click', () => shiftJournalDate(-1));
nextDay.addEventListener('click', () => {
  shiftJournalDate(1);
  if (nextDay.disabled) historyToggle.focus();
});
backToToday.addEventListener('click', () => {
  selectJournalDate('');
  historyToggle.focus();
});
historyDate.addEventListener('change', () => {
  if (historyDate.value && historyDate.validity.valid) {
    selectJournalDate(historyDate.value);
    showCalendar(false);
    historyToggle.focus();
  }
});
for (const button of journalAdd.querySelectorAll('[data-backdate]')) {
  button.addEventListener('click', () => {
    if (selectedDate) openEntry(button.dataset.backdate, button, null, {journalDay:selectedDate});
  });
}


function trendValue(chart, row) {
  return `${roomNumber.format(chart.value(row))}${chart.unit}`;
}

function trendGaps(samples, start, end, step) {
  let path = '';
  let last = start;
  let haveReading = false;
  let missedReading = false;
  function addGap(from, to) {
    const left = trendView.x(from).toFixed(1);
    const right = trendView.x(to).toFixed(1);
    if (left !== right) path += `M${left},5H${right}V69H${left}Z`;
  }
  for (const [stamp, temperature, humidity] of samples) {
    if (temperature === null || humidity === null) {
      missedReading = true;
      continue;
    }
    const length = stamp - last;
    if (missedReading || length >= step * 1.6) {
      const padding = Math.min(step / 2, length / 3);
      addGap(haveReading ? last + padding : start, stamp - padding);
    }
    last = stamp;
    haveReading = true;
    missedReading = false;
  }
  if (missedReading || end - last >= step * 1.6) {
    addGap(last + Math.min(step / 2, (end - last) / 3), end);
  }
  return path;
}

function drawChart(chart, samples, stepSeconds) {
  const values = trendView.readings.map(chart.value);
  const low = Math.min(...values);
  const high = Math.max(...values);
  const spread = Math.max(high - low, chart.minSpread);
  const middle = (low + high) / 2;
  chart.y = row => (37 - (chart.value(row) - middle) * 60 / spread).toFixed(1);
  setText(chart.element.querySelector('small'), `Low ${roomNumber.format(low)}${chart.unit} · High ${roomNumber.format(high)}${chart.unit}`);
  setText(chart.element.querySelector('.chart-start'), dateFormat.format(trendView.origin + trendView.start * 1000));
  let path = '';
  let previous = null;
  for (const row of samples) {
    if (row[1] === null || row[2] === null) { previous = null; continue; }
    const point = `${trendView.x(row[0]).toFixed(1)},${chart.y(row)}`;
    path += previous !== null && row[0] - previous < stepSeconds * 1.6 ? `L${point}` : `M${point}h.2`;
    previous = row[0];
  }
  chart.element.querySelector('.chart-series').setAttribute('d', path);
}

function showTrendReading(index, manual) {
  const row = trendView.readings[index];
  trendView.index = index;
  if (manual) trendSelection = row[0];
  trendPrevious.setAttribute('aria-disabled', String(index === 0));
  trendNext.setAttribute('aria-disabled', String(index === trendView.readings.length - 1));
  trendLatest.setAttribute('aria-disabled', String(trendSelection === null));
  const time = dateFormat.format(trendView.origin + row[0] * 1000);
  setText(trendReading, [time, ...charts.map(chart => trendValue(chart, row))].join(' · '));
  const x = trendView.x(row[0]).toFixed(1);
  for (const chart of charts) {
    const marker = chart.element.querySelector('circle');
    const line = chart.element.querySelector('.chart-cursor');
    marker.setAttribute('cx', x);
    marker.setAttribute('cy', chart.y(row));
    line.setAttribute('x1', x);
    line.setAttribute('x2', x);
    const plot = chart.element.querySelector('.trend-plot');
    plot.setAttribute('aria-valuemax', String(trendView.readings.length));
    plot.setAttribute('aria-valuenow', String(index + 1));
    plot.setAttribute('aria-valuetext', `${time}, ${trendValue(chart, row)}`);
  }
}

trendPrevious.addEventListener('click', () => {
  if (trendView?.index > 0) showTrendReading(trendView.index - 1, true);
});
trendNext.addEventListener('click', () => {
  if (trendView && trendView.index < trendView.readings.length - 1) showTrendReading(trendView.index + 1, true);
});
trendLatest.addEventListener('click', () => {
  if (trendSelection === null || !trendView?.readings.length) return;
  trendSelection = null;
  showTrendReading(trendView.readings.length - 1, false);
});

for (const chart of charts) {
  const plot = chart.element.querySelector('.trend-plot');
  plot.addEventListener('click', event => {
    if (!trendView?.readings.length) return;
    const box = plot.querySelector('svg').getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width * 300;
    const index = trendView.readings.reduce((nearest, row, candidate) =>
      Math.abs(trendView.x(row[0]) - x) < Math.abs(trendView.x(trendView.readings[nearest][0]) - x) ?
        candidate : nearest, 0);
    showTrendReading(index, true);
  });
  plot.addEventListener('keydown', event => {
    if (!trendView?.readings.length) return;
    const end = trendView.readings.length - 1;
    const shortcuts = {ArrowLeft:trendView.index - 1, ArrowDown:trendView.index - 1,
      ArrowRight:trendView.index + 1, ArrowUp:trendView.index + 1, Home:0, End:end};
    if (!Object.hasOwn(shortcuts, event.key)) return;
    event.preventDefault();
    showTrendReading(Math.min(end, Math.max(0, shortcuts[event.key])), true);
  });
}

async function ensureTrendClock(force = false) {
  if (state?.trendClockReady) return true;
  if (state?.trendClockReady !== false || !connected) return false;
  if (trendClockRequest) return trendClockRequest;
  if (!force && performance.now() - trendClockAttempt < 20000) return false;
  trendClockAttempt = performance.now();
  trendClockRequest = request('/api/trend/clock', {
    method:'POST', headers:{'X-Nursery-Client':'1'},
    body:new URLSearchParams({epoch:Math.floor(Date.now() / 1000)})
  }).then(result => {
    if (result.clockReady) state.trendClockReady = true;
    return result.clockReady;
  }).catch(() => false).finally(() => { trendClockRequest = undefined; });
  return trendClockRequest;
}

function renderTrend() {
  const {samples, stepSeconds, now, origin, archiveUnavailable, clockUnavailable} = trendData;
  const span = trendHours * 3600;
  const start = now - span;
  const visibleSamples = samples.filter(row => row[0] >= start && row[0] <= now);
  const readings = visibleSamples.filter(row => row[1] !== null && row[2] !== null);
  trendView = {origin, start, samples:visibleSamples, readings, x:stamp => 8 + 284 * (stamp - start) / span};
  trendWindows.hidden = false;
  trendExport.hidden = !visibleSamples.length;
  for (const button of trendWindows.querySelectorAll('button')) {
    button.setAttribute('aria-pressed', String(Number(button.dataset.hours) === trendHours));
  }
  trendContent.hidden = !readings.length;
  setText(trendNote, !connected ? 'Offline. Showing the last trends received.' :
    !readings.length ? 'No room readings in this time range.' :
    archiveUnavailable ? 'Room trend storage is unavailable. Current readings are still shown.' :
    clockUnavailable ? 'Check the phone date and time. Showing readings from this restart.' :
    readings.length === 1 ? 'Only one reading in this time range. A new point is added every 10 minutes.' : '');
  if (!readings.length) return;

  const gaps = trendGaps(visibleSamples, start, now, stepSeconds);
  const count = readings.length === 1 ? '1 reading' : `${readings.length} readings`;
  setText(trendCoverage, gaps ? `${count} · Shaded areas have no readings` : count);
  for (const chart of charts) {
    chart.element.querySelector('.chart-gaps').setAttribute('d', gaps);
    drawChart(chart, visibleSamples, stepSeconds);
  }
  const selected = readings.findIndex(row => row[0] === trendSelection);
  if (selected < 0) trendSelection = null;
  showTrendReading(selected < 0 ? readings.length - 1 : selected, false);
}

for (const button of trendWindows.querySelectorAll('button')) {
  button.addEventListener('click', () => {
    const hours = Number(button.dataset.hours);
    if (hours === trendHours) return;
    trendHours = hours;
    renderTrend();
  });
}

function downloadFile(contents, type, filename) {
  const url = URL.createObjectURL(new Blob([contents], {type}));
  const download = document.createElement('a');
  download.href = url;
  download.download = filename;
  document.body.append(download);
  download.click();
  download.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

trendExport.addEventListener('click', () => {
  if (!trendView?.samples.length) return;
  const rows = trendView.samples.map(row => [
    new Date(trendView.origin + row[0] * 1000).toISOString(),
    row[1] === null ? '' : charts[0].value(row).toFixed(1),
    row[2] === null ? '' : charts[1].value(row).toFixed(1)
  ].join(','));
  const csv = ['timestamp_utc,temperature_f,relative_humidity_pct', ...rows].join('\r\n') + '\r\n';
  const date = localInput(new Date(trendData.origin + trendData.now * 1000)).slice(0,10);
  downloadFile(csv, 'text/csv;charset=utf-8', `nursery-room-${trendHours}h-${date}.csv`);
});

async function refreshTrend() {
  if (!connected) {
    setText(trendNote, trendData ? 'Offline. Showing the last trends received.' : 'Reconnect to load room trends.');
    return;
  }
  if (document.hidden || trendLoading || (trendLoadedAt && performance.now() - trendLoadedAt < 60000)) return;
  trendLoading = true;
  if (trendContent.hidden) setText(trendNote, 'Loading room trends…');
  try {
    const clockReady = await ensureTrendClock(true);
    let data = clockReady ? await request('/api/trend?details=2') : null;
    const archived = Boolean(data?.nowEpoch);
    const sent = Date.now();
    if (!archived) data = await request('/api/trend?details=1');
    const {samples, stepSeconds, session} = data;
    const now = archived ? data.nowEpoch : data.uptimeSeconds;
    const origin = archived ? 0 : (sent + Date.now()) / 2 - now * 1000;
    trendLoadedAt = performance.now();
    if (session !== trendData?.session || archived !== trendData?.archived) trendSelection = null;
    trendData = {samples, stepSeconds, now, origin, session, archived,
      archiveUnavailable:archived && !data.persistent,
      clockUnavailable:!archived && state?.trendClockReady === false};
    renderTrend();
  } catch {
    setText(trendNote, 'Could not load room trends. Retrying…');
  } finally {
    trendLoading = false;
  }
}

roomTrends.addEventListener('toggle', () => {
  if (roomTrends.open) {
    trendLoadedAt = 0;
    refreshTrend();
  }
});

async function request(path, options, timeoutMs = 4500) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(path, {...options, cache:'no-store', signal:controller.signal});
    if (!response.ok) {
      const error = new Error(await response.text());
      error.fromDevice = true;
      error.status = response.status;
      throw error;
    }
    return await response.json();
  } finally {
    clearTimeout(timeout);
  }
}

function scheduleRefresh() {
  clearTimeout(statusRefreshTimer);
  if (!document.hidden) statusRefreshTimer = setTimeout(refresh, statusDelays[statusFailures]);
}

async function refresh() {
  if (refreshing || document.hidden) return;
  if (saving) { scheduleRefresh(); return; }
  clearTimeout(statusRefreshTimer);
  refreshing = true;
  const version = writeVersion;
  const timerVersion = sharedTimerVersion;
  try {
    const updated = await request('/api/status');
    if (version !== writeVersion) return;
    if (!connected) { message = ''; tone = ''; }
    statusFailures = 0;
    applyCareGeneration(updated.dataGeneration);
    state = updated;
    connected = true;
    ensureTrendClock();
    refreshSharedTimer(updated, timerVersion);
    publishTimer();
  } catch {
    if (version !== writeVersion) return;
    statusFailures = Math.min(statusDelays.length - 1, statusFailures + 1);
    connected = false;
    tone = 'error';
    message = location.hostname === '192.168.4.1' ? 'Connection lost. Rejoin the Nursery Wi-Fi network.' :
      'Connection lost. Check home Wi-Fi or read the NodeMCU’s current address in Serial Monitor.';
  } finally {
    refreshing = false;
    scheduleRefresh();
    render();
  }
}

function updateEntryFields() {
  const subtype = selectedSubtype();
  const nursing = subtype === 1;
  const dirty = draft.event === 'diaper' && subtype >= 2;
  stoolDetails.hidden = stoolFields.disabled = !dirty;
  if (!dirty) stoolDetails.open = false;
  quantityField.hidden = draft.event !== 'feed' || !subtype;
  fullnessField.hidden = draft.event !== 'diaper' || !subtype;
  entrySide.hidden = draft.event !== 'feed' || !nursing;
  for (const input of entrySide.querySelectorAll('input')) input.disabled = entrySide.hidden;
  const timerAvailable = nursing && draft.event === 'feed' && !draft.record && !draft.skipTimer;
  timerPanel.hidden = !timerAvailable;
  entryQuantity.disabled = quantityField.hidden || Boolean(timerAvailable && feedTimer && !feedTimer.stoppedAt);
  entryQuantity.min = nursing ? '1' : '0.1';
  entryQuantity.max = nursing ? '1440' : '99.9';
  entryQuantity.step = nursing ? '1' : '0.1';
  entryQuantity.inputMode = nursing ? 'numeric' : 'decimal';
  setText(quantityLabel, nursing ? 'Duration (minutes, optional)' : 'Amount (fl oz, optional)');
  renderTimer();
  fillBottle();
}

function checkNotes() {
  const bytes = encoder.encode(entryNotes.value.trim()).length;
  setText(noteCount, `${bytes} / 160`);
  entryNotes.setCustomValidity(bytes > 160 ? 'Shorten the note. Emoji and some letters take extra space.' : '');
}

function populateOptions(select, labels) {
  select.replaceChildren(...labels.map((label, index) => new Option(label || 'Choose if known', String(index))));
}

populateOptions(stoolColorInput, stoolColors);
populateOptions(stoolTextureInput, stoolTextures);
populateOptions(seedinessInput, seedinessLabels);

function selectedSubtype() {
  return Number(entryKind.querySelector(':checked')?.value || 0);
}

function populateTypes(kind, selected) {
  const names = kind === 'feed' ? ['Breastfeeding', 'Bottled breast milk', 'Formula'] : ['Wet', 'Dirty', 'Both'];
  entryKind.setAttribute('aria-label', kind === 'feed' ? 'Feeding type' : 'Diaper type');
  entryKind.replaceChildren(...names.map((name, index) => {
    const label = document.createElement('label');
    const radio = document.createElement('input');
    radio.type = 'radio';
    radio.name = 'subtype';
    radio.value = String(index + 1);
    radio.checked = selected === index + 1;
    const symbol = (kind === 'feed' ? ['nurse','milk','feed'] : ['drop','dirty','both'])[index];
    label.append(radio, journalIcon(symbol,'icon'), name);
    return label;
  }));
}

// The when chips cover the usual late log. A set time, from an edit, a timer or Other time, shows the field.
function setWhen(open) {
  const other = open || Boolean(entryTime.value);
  entryWhen.hidden = !other;
  const value = other ? 'other' : String(draft?.ago || 0);
  for (const input of entryAgo.querySelectorAll('input')) input.checked = input.value === value;
}

function selectedSide() {
  return Number(entrySide.querySelector('input:checked')?.value) || 0;
}
function setSide(side) {
  for (const input of entrySide.querySelectorAll('input')) input.checked = Number(input.value) === side;
}
// The side to suggest: the other one after a single side, within half a day.
function suggestedSide() {
  const [epoch, side] = state?.nursing || [];
  return side === 1 || side === 2 ? (Date.now() / 1000 - epoch < 43200 ? 3 - side : 0) : 0;
}

function newRequestId() {
  return crypto.getRandomValues(new Uint32Array(1))[0] || 1;
}

function readPendingCare(prune = false) {
  const saves = [];
  const stale = [];
  try {
    for (let index = 0; index < localStorage.length; index++) {
      const key = localStorage.key(index);
      if (!key?.startsWith(careSavePrefix)) continue;
      try {
        const {event, payload, savedAt, generation = 0} = JSON.parse(localStorage.getItem(key));
        if (generation !== careGeneration) {
          stale.push(key);
          continue;
        }
        if ((event === 'feed' || event === 'diaper') && Number.isInteger(payload?.epoch) &&
            Number.isInteger(payload?.requestId) && typeof payload.notes === 'string') {
          saves.push({key, event, payload, savedAt:Number.isFinite(savedAt) ? savedAt : payload.epoch * 1000});
        }
      } catch { /* Ignore malformed saved drafts. */ }
    }
    if (prune) for (const key of stale) localStorage.removeItem(key);
  } catch { /* The open form still supports retries with browser storage disabled. */ }
  return saves.sort((a, b) => a.payload.epoch - b.payload.epoch || a.savedAt - b.savedAt);
}

function applyCareGeneration(generation) {
  if (!Number.isInteger(generation) || generation === careGeneration) return;
  careGeneration = generation;
  rememberFamily(careGenerationKey, String(generation));
  pendingCare = readPendingCare(true);
  feedTimer = readTimer(true);
  mirrorPending = undefined;
  rememberFamily(timerClearKey, '');
  sharedTimer = undefined;
  sharedTimerVersion++;
  receipt = confirmed = undefined;
  today = displayedDay = displayedEvents = journalPlace = recentCareTarget = undefined;
  timelineList.replaceChildren();
  trendLoadedAt = 0;
  rotationCache.clear();
  rememberFamily(replayKey,'');
  rememberFamily(rotationKey,'');
  clearLightDraft();
  resetGarden();
  resetKeepsakes();
  clearMemoryDraft();
  firstsList.replaceChildren();
  firstsBefore = 0;
  firstsMore.hidden = bookDownloads.hidden = true;
  setText(document.getElementById('book-count'), 'Our keepsake book');
  setText(firstsStatus, '');
  if (story.open) dismissSheet(story);
  if (discardDialog.open) dismissSheet(discardDialog);
  if (deleteDialog.open) dismissSheet(deleteDialog);
  if (firsts.open && saving !== 'reset') loadFirsts();
  if (dialog.open) dismissSheet(dialog);
}

function pendingFor(event) {
  return pendingCare.find(item => item.event === event);
}

function pendingTimer() {
  return timerPersisted && feedTimer?.pending ? feedTimer : null;
}

function pendingEntries() {
  const timer = pendingTimer();
  if (!timer) return pendingCare;
  return [...pendingCare, {event:'feed', payload:timer.pending, savedAt:timer.stoppedAt}]
    .sort((a, b) => a.payload.epoch - b.payload.epoch || a.savedAt - b.savedAt);
}

function renderPendingReview() {
  const timer = pendingTimer();
  if (reviewedCare === pendingCare && reviewedTimer === timer) return;
  reviewedCare = pendingCare;
  reviewedTimer = timer;
  pendingList.replaceChildren(...pendingEntries().map(entry => {
    const {event, payload} = entry;
    const feed = event === 'feed';
    const item = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'event-open pending-open';
    const title = document.createElement('strong');
    title.textContent = feed ? 'Feed' : 'Diaper change';
    const details = document.createElement('span');
    details.className = 'event-line';
    details.textContent = [dateFormat.format(new Date(payload.epoch * 1000)),
      ...eventDetails(event, Number(payload.subtype), Number(feed ? payload.quantity : payload.fullness), Number(payload.side) || 0),
      familyNames[payload.caregiver]].filter(Boolean).join(' · ');
    const copy = document.createElement('span');
    copy.append(title, details);
    button.append(copy, journalIcon('chevron', 'event-chevron'));
    button.addEventListener('click', () => openEntry(event, button, null, {selectedPending:entry}));
    item.append(button);
    return item;
  }));
}

pendingShortcut.addEventListener('click', () => {
  navigateDashboard('today');
  pendingReview.open = true;
  const summary = pendingReview.querySelector('summary');
  summary.focus({preventScroll:true});
  scrollToControl(pendingSync);
});
pendingReview.addEventListener('toggle', () => { if (pendingReview.open) renderPendingReview(); });

function pendingCareKey(event, payload) {
  return `${careSavePrefix}${event}:${payload.requestId}:${payload.epoch}`;
}

// A backup is "NURSERY4", the record count and body size, then each 32-byte record followed by
// its note, then a checksum of the body.
const backupLimit = 24576;
function parseCareBackup(buffer) {
  const recordSize = 32;
  const headerSize = 16;
  const footerSize = 4;
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  if (bytes.length < headerSize + footerSize ||
      String.fromCharCode(...bytes.subarray(0,8)) !== 'NURSERY4') throw new Error('Invalid backup');
  const slots = view.getUint32(8, true);
  const end = headerSize + view.getUint32(12, true);
  if (slots > backupLimit || end + footerSize !== bytes.length) throw new Error('Invalid backup size');
  let checksum = 2166136261;
  for (let offset = headerSize; offset < end; offset++) checksum = Math.imul(checksum ^ bytes[offset], 16777619);
  if ((checksum >>> 0) !== view.getUint32(end, true)) throw new Error('Damaged backup');

  let records = 0, earliest = 0, latest = 0, lastId = 0, count = 0, offset = headerSize;
  for (; offset + recordSize <= end; count++) {
    const epoch = view.getUint32(offset, true);
    const id = view.getUint32(offset + 4, true);
    const removed = bytes[offset + 30] & 0x80;
    const note = bytes[offset + 31];
    if (epoch < 1704067200 || epoch > 4102444799 || id <= lastId || bytes[offset + 26] > 1 || note > 160 ||
        (removed && note) || bytes.subarray(offset + recordSize, offset + recordSize + note).includes(0)) {
      throw new Error('Invalid record');
    }
    lastId = id;
    offset += recordSize + note;
    if (removed) continue;
    records++;
    earliest = earliest ? Math.min(earliest, epoch) : epoch;
    latest = Math.max(latest, epoch);
  }
  if (offset !== end || count !== slots) throw new Error('Invalid backup size');
  return {slots, records, earliest, latest};
}

function updateRestoreButton() {
  restoreBackup.hidden = !reviewedBackup;
  restoreBackup.disabled = !reviewedBackup || !restoreAllowed || !connected || Boolean(saving);
}

chooseBackup.addEventListener('click', () => backupFile.click());
backupFile.addEventListener('change', async () => {
  const file = backupFile.files[0];
  backupFile.value = '';
  if (!file) return;
  reviewedBackup = undefined;
  chooseBackup.disabled = true;
  updateRestoreButton();
  backupPreview.dataset.tone = '';
  setText(backupPreview, 'Checking backup…');
  try {
    if (file.size > 16 + backupLimit * (32 + 160) + 4) throw new Error('Backup is too large');
    const {slots, records, earliest, latest} = parseCareBackup(await file.arrayBuffer());
    if (!slots) {
      setText(backupPreview, 'This backup contains an empty care log.');
      return;
    }
    const range = records ? ` · ${dayFormat.format(new Date(earliest * 1000))} to ${dayFormat.format(new Date(latest * 1000))}` : '';
    reviewedBackup = file;
    setText(backupPreview, `${records} ${records === 1 ? 'entry' : 'entries'}${range} · ${slots} log slots`);
  } catch {
    backupPreview.dataset.tone = 'error';
    setText(backupPreview, 'This file is not a valid Clover Nursery Companion care log backup.');
  } finally {
    chooseBackup.disabled = false;
    updateRestoreButton();
  }
});

restoreBackup.addEventListener('click', async () => {
  if (restoreBackup.disabled) return;
  const body = new FormData();
  body.append('backup', reviewedBackup);
  saving = 'restore';
  receipt = confirmed = undefined;
  writeVersion++;
  chooseBackup.disabled = true;
  backupPreview.dataset.tone = '';
  setText(backupPreview, 'Restoring care log…');
  render();
  try {
    state = await request('/api/restore', {method:'POST', body,
      headers:{'X-Nursery-Client':'1', 'X-Nursery-Restore':String(newRequestId())}}, 120000);
    reviewedBackup = undefined;
    restoreAllowed = false;
    deviceCheckedAt = null;
    backupPreview.dataset.tone = 'success';
    setText(backupPreview, 'Care log restored. The entries are available in the journal.');
  } catch (error) {
    if (error.status === 409) restoreAllowed = false;
    backupPreview.dataset.tone = 'error';
    setText(backupPreview, error.fromDevice ? error.message : 'Restore could not be confirmed. Check the journal before retrying.');
  } finally {
    saving = '';
    chooseBackup.disabled = false;
    render();
  }
});

function rememberCare(event, payload) {
  const key = pendingCareKey(event, payload);
  try {
    localStorage.setItem(key, JSON.stringify({event, payload, savedAt:Date.now(), generation:careGeneration}));
    pendingCare = readPendingCare();
    return key;
  } catch {
    return '';
  }
}

function parsePendingTransfer(data) {
  if (data?.format !== pendingTransferFormat || data.version !== 1 || !Array.isArray(data.entries)) {
    throw new Error('Unsupported transfer file');
  }
  function integer(value, min, max) {
    const number = typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value;
    if (!Number.isSafeInteger(number) || number < min || number > max) throw new Error('Invalid entry value');
    return number;
  }
  return data.entries.map(({event, payload:source, savedAt}) => {
    if ((event !== 'feed' && event !== 'diaper') || !source || typeof source.notes !== 'string' ||
        source.notes.includes('\0') || encoder.encode(source.notes).length > 160) throw new Error('Invalid entry');
    const subtype = integer(source.subtype, 1, 3);
    const dirty = event === 'diaper' && subtype >= 2;
    const payload = {
      epoch:integer(source.epoch, 1704067200, 4102444799),
      requestId:integer(source.requestId, 1, 4294967295),
      subtype,
      quantity:integer(source.quantity ?? 0, 0, event === 'feed' ? (subtype === 1 ? 1440 : 999) : 0),
      fullness:integer(source.fullness ?? 0, 0, event === 'diaper' ? 3 : 0),
      side:integer(source.side ?? 0, 0, event === 'feed' && subtype === 1 ? 3 : 0),
      notes:source.notes,
      stoolColor:integer(source.stoolColor ?? 0, 0, dirty ? 8 : 0),
      stoolTexture:integer(source.stoolTexture ?? 0, 0, dirty ? 6 : 0),
      seediness:integer(source.seediness ?? 0, 0, dirty ? 3 : 0),
      caregiver:integer(source.caregiver ?? 0, 0, 2)
    };
    return {event, payload, savedAt:Number.isSafeInteger(savedAt) ? savedAt : payload.epoch * 1000};
  });
}

exportPending.addEventListener('click', () => {
  const entries = pendingEntries().map(({event, payload, savedAt}) => ({event, payload, savedAt}));
  if (!entries.length) return;
  const file = JSON.stringify({format:pendingTransferFormat, version:1, generation:careGeneration, entries});
  downloadFile(file, 'application/json', 'nursery-pending-entries.json');
  transferNotice.dataset.tone = 'success';
  setText(transferNotice, 'Transfer file downloaded. The pending entries are still in this browser.');
});

importPending.addEventListener('click', () => pendingFile.click());
pendingFile.addEventListener('change', async () => {
  const file = pendingFile.files[0];
  pendingFile.value = '';
  if (!file) return;
  importPending.disabled = true;
  transferNotice.dataset.tone = '';
  setText(transferNotice, 'Reading transfer file…');
  let entries;
  try {
    if (file.size > 8 * 1024 * 1024) throw new Error('Transfer file too large');
    const data = JSON.parse(await file.text());
    entries = parsePendingTransfer(data);
    if ((data.generation ?? 0) !== careGeneration) {
      transferNotice.dataset.tone = 'error';
      setText(transferNotice, 'This transfer is from before a data reset or from another device.');
      importPending.disabled = false;
      return;
    }
  } catch {
    transferNotice.dataset.tone = 'error';
    setText(transferNotice, 'This file is not a valid Clover Nursery Companion pending-entry export.');
    importPending.disabled = false;
    return;
  }
  let added = 0;
  let skipped = 0;
  pendingCare = readPendingCare();
  const known = new Set(pendingEntries().map(({event, payload}) => pendingCareKey(event, payload)));
  try {
    for (const entry of entries) {
      const key = pendingCareKey(entry.event, entry.payload);
      if (known.has(key)) { skipped++; continue; }
      localStorage.setItem(key, JSON.stringify({...entry, generation:careGeneration}));
      known.add(key);
      added++;
    }
    transferNotice.dataset.tone = 'success';
    setText(transferNotice, `Added ${added} to this browser’s pending queue. ${skipped} already queued. Use Sync entries when ready.`);
  } catch {
    transferNotice.dataset.tone = 'error';
    setText(transferNotice, `Added ${added}. Browser storage could not hold the rest. Keep the transfer file to retry.`);
  } finally {
    pendingCare = readPendingCare();
    importPending.disabled = false;
    render();
  }
});

function forgetCare(key) {
  try {
    localStorage.removeItem(key);
    pendingCare = readPendingCare();
  } catch { /* Leave the stored copy available for a safe retry. */ }
}

function applyPendingCare({key, payload}) {
  draft.pendingKey = key;
  draft.requestId = payload.requestId;
  draft.retry = payload;
  draft.caregiver = Number(payload.caregiver) || 0;
  const subtype = Number(payload.subtype);
  entryTime.value = localInput(new Date(payload.epoch * 1000));
  const quantity = Number(payload.quantity);
  entryQuantity.value = quantity ? String(subtype === 1 ? quantity : quantity / 10) : '';
  entryFullness.value = String(payload.fullness);
  setSide(Number(payload.side) || 0);
  stoolColorInput.value = String(payload.stoolColor);
  stoolTextureInput.value = String(payload.stoolTexture);
  seedinessInput.value = String(payload.seediness);
  stoolDetails.open = Boolean(Number(payload.stoolColor) || Number(payload.stoolTexture) || Number(payload.seediness));
  entryNotes.value = payload.notes;
  moreDetails.open = true;
  setWhen(false);
  entryFields.disabled = true;
  discardPending.hidden = false;
  setText(entrySave, 'Retry save');
  setText(entryError, 'This save is pending on this phone. Retry to confirm it with the NodeMCU.');
}

function readTimer(prune = false) {
  try {
    const timer = JSON.parse(localStorage.getItem(timerKey));
    if (timer && (timer.generation ?? 0) !== careGeneration) {
      if (prune) localStorage.removeItem(timerKey);
      return null;
    }
    return timer && Number.isSafeInteger(timer.startedAt) && timer.startedAt >= 1704067200000 &&
      Number.isSafeInteger(timer.stoppedAt) && (timer.stoppedAt === 0 || timer.stoppedAt >= timer.startedAt) &&
      Number.isInteger(timer.requestId) && timer.requestId > 0 && timer.requestId <= 4294967295 ? timer : null;
  } catch {
    return null;
  }
}

function storeTimer(timer) {
  const previous = feedTimer;
  if (timer) timer = {...timer, generation:careGeneration};
  feedTimer = timer;
  try {
    if (timer) localStorage.setItem(timerKey, JSON.stringify(timer));
    else localStorage.removeItem(timerKey);
    timerPersisted = true;
  } catch {
    timerPersisted = false;
  }
  queueSharedTimer(timer || previous, Boolean(timer && !timer.stoppedAt));
}

function timerElapsed() {
  const seconds = feedTimer ? Math.floor(Math.max(0, (feedTimer.stoppedAt || Date.now()) - feedTimer.startedAt) / 1000) : 0;
  const parts = [Math.floor(seconds / 60) % 60, seconds % 60].map(part => String(part).padStart(2, '0'));
  if (seconds >= 3600) parts.unshift(Math.floor(seconds / 3600));
  return parts.join(':');
}

function renderTimer() {
  if (timerPanel.hidden) return;
  timerPanel.toggleAttribute('data-running',Boolean(feedTimer && !feedTimer.stoppedAt));
  setText(timerClock, timerElapsed());
  timerToggle.hidden = Boolean(feedTimer?.stoppedAt);
  timerDiscard.hidden = !feedTimer;
  setText(timerToggle, feedTimer ? 'Stop timer' : 'Start timer');
  setText(timerNote, feedTimer?.stoppedAt ? 'Start time and duration filled in. You can adjust either.' :
    feedTimer ? (timerPersisted ? 'Running on this phone.' : 'Keep this page open to retain the timer.') : '');
}

function applyStoppedTimer() {
  if (!feedTimer?.stoppedAt || draft.skipTimer || draft.record || draft.event !== 'feed' || selectedSubtype() !== 1 ||
      (draft.timerId === feedTimer.requestId && (!feedTimer.pending || draft.retry))) return;
  const {startedAt, stoppedAt, requestId, pending} = feedTimer;
  draft.timerId = requestId;
  draft.timerTime = localInput(new Date(startedAt));
  entryTime.value = pending ? localInput(new Date(pending.epoch * 1000)) : draft.timerTime;
  entryQuantity.value = String(pending?.quantity ?? Math.max(1, Math.round((stoppedAt - startedAt) / 60000)));
  moreDetails.open = true;
  setWhen(false);
  if (pending) {
    entryNotes.value = pending.notes;
    draft.retry = pending;
    entryFields.disabled = true;
    setText(entrySave, 'Retry save');
    setText(entryError, 'The previous save could not be confirmed. Retry to check.');
    checkNotes();
  }
}

function clearTimerFields() {
  if (!draft.timerId) return;
  entryTime.value = '';
  entryQuantity.value = '';
  draft.timerId = undefined;
  draft.timerTime = undefined;
  setWhen(!entryWhen.hidden);
}

function saveLabel(event, record) {
  if (!record && (!connected || !state?.storageReady)) return 'Save on this device';
  return record ? 'Save changes' : event === 'feed' ? 'Save feed' : 'Save diaper';
}

function updateEntryActions() {
  const stored = pendingCare.some(item => item.key === draft.pendingKey) ||
    (timerPersisted && feedTimer?.pending && feedTimer.requestId === draft.timerId);
  logAnother.hidden = !draft.retry || !stored || Boolean(saving);
  repeatBottle.hidden = !draft.bottle || Boolean(feedTimer && !draft.skipTimer) || Boolean(draft.retry);
  if (saving) return;
  setText(logAnother, draft.event === 'feed' ? 'Log another feed' : 'Log another diaper');
  setText(entryCancel, draft.retry ? 'Close' : 'Cancel');
  setText(entrySave, draft.retry ? 'Retry save' : saveLabel(draft.event, draft.record));
}

function openEntry(event, button, record, {another = false, selectedPending, journalDay = ''} = {}) {
  const queued = selectedPending || (!journalDay && !another && !record && pendingFor(event));
  const pending = queued?.key ? queued : null;
  const skipTimer = Boolean(journalDay || pending || (another && feedTimer));
  const resuming = event === 'feed' && !record && !skipTimer && feedTimer;
  if (saving || (record && (!connected || !state?.storageReady))) return;
  opener = button;
  const [bottleType, bottleAmount] = state?.bottleDetails || [];
  const bottle = event === 'feed' && !pending && !resuming && !record && !journalDay &&
    (bottleType === 2 || bottleType === 3) ? {type:bottleType, amount:bottleAmount} : null;
  draft = {event, record, skipTimer, journalDay, bottle, requestId:newRequestId()};
  if (bottle) setText(repeatBottleDetails, eventDetails('feed', bottle.type, bottle.amount).join(' · '));
  entryForm.reset();
  entryFields.disabled = false;
  entrySave.disabled = entryCancel.disabled = false;
  discardPending.hidden = true;
  const lastType = event === 'feed' && !record ? state?.feedDetails?.[0] || undefined : undefined;
  populateTypes(event, pending ? Number(pending.payload.subtype) : resuming ? 1 : record?.[3] ?? lastType);
  setSide(pending ? Number(pending.payload.side) || 0 : record ? (event === 'feed' ? record[5] : 0) : suggestedSide());
  moreDetails.open = Boolean(record);
  stoolDetails.open = false;
  entryAgo.hidden = whenTitle.hidden = Boolean(journalDay);
  journalWhen.hidden = journalTime.disabled = !journalDay;
  journalTime.required = Boolean(journalDay);
  if (journalDay) setText(journalDayLabel, dayFormat.format(new Date(`${journalDay}T00:00:00`)));
  if (record) {
    const [, epoch,, subtype, quantity, fullness, notes, stoolColor, stoolTexture, seediness] = record;
    entryTime.value = localInput(new Date(epoch * 1000));
    draft.originalTime = entryTime.value;
    entryQuantity.value = quantity ? String(subtype === 1 ? quantity : quantity / 10) : '';
    entryFullness.value = String(fullness);
    stoolColorInput.value = String(stoolColor || 0);
    stoolTextureInput.value = String(stoolTexture || 0);
    seedinessInput.value = String(seediness || 0);
    stoolDetails.open = Boolean(stoolColor || stoolTexture || seediness);
    entryNotes.value = notes || '';
  }
  setWhen(false);
  setText(entryTitle, record ? (event === 'feed' ? 'Edit feed' : 'Edit diaper change') : labels[event]);
  setText(entrySave, saveLabel(event, record));
  setText(entryError, '');
  delete entryError.dataset.queued;
  if (pending) applyPendingCare(pending);
  else if (resuming) applyStoppedTimer();
  updateEntryFields();
  checkNotes();
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
  updateEntryActions();
  entryForm.focus({preventScroll:true});
}

repeatBottle.addEventListener('click', () => {
  if (repeatBottle.hidden || saving || !draft?.bottle || (feedTimer && !draft.skipTimer)) return;
  const {type, amount} = draft.bottle;
  entryKind.querySelector(`input[value="${type}"]`).checked = true;
  clearTimerFields();
  updateEntryFields();
  entryQuantity.value = amount > 0 && amount <= 999 ? String(amount / 10) : '';
  fillBottle();
});

entryKind.addEventListener('change', () => {
  if (selectedSubtype() !== 1) clearTimerFields();
  entryQuantity.value = '';
  applyStoppedTimer();
  updateEntryFields();
});
timerToggle.addEventListener('click', () => {
  const stopping = Boolean(feedTimer);
  if (!feedTimer) {
    storeTimer({startedAt:Date.now(), stoppedAt:0, requestId:newRequestId()});
  } else if (!feedTimer.stoppedAt) {
    storeTimer({...feedTimer, stoppedAt:Math.max(Date.now(), feedTimer.startedAt)});
    applyStoppedTimer();
  }
  setText(entryError, '');
  updateEntryFields();
  if (stopping) entryQuantity.focus({preventScroll:true});
  render();
});
timerDiscard.addEventListener('click', () => {
  if (feedTimer?.pending) return;
  storeTimer(null);
  clearTimerFields();
  updateEntryFields();
  setText(entryError, '');
  timerToggle.focus({preventScroll:true});
  render();
});
window.addEventListener('storage', event => {
  if (event.key === careGenerationKey) {
    refresh();
    return;
  }
  if (event.key === appearanceKey) {
    applyAppearance(event.newValue);
    updateAppearanceOptions();
    return;
  }
  if (event.key?.startsWith(careSavePrefix)) {
    pendingCare = readPendingCare();
    render();
    return;
  }
  if (event.key !== timerKey) return;
  feedTimer = readTimer();
  timerPersisted = true;
  if (dialog.open && !saving && !draft.retry) {
    if (draft.timerId && draft.timerId !== feedTimer?.requestId) clearTimerFields();
    applyStoppedTimer();
    updateEntryFields();
  }
  render();
});
entryAgo.addEventListener('change', () => {
  const value = entryAgo.querySelector('input:checked')?.value;
  if (value === 'other') {
    // Start from the current minute, which is easier to adjust than an empty field.
    draft.ago = 0;
    if (!entryTime.value) entryTime.value = localInput(new Date());
    entryWhen.hidden = false;
    return;
  }
  draft.ago = Number(value) || 0;
  entryTime.value = '';
  entryWhen.hidden = true;
});
entryTime.addEventListener('change', () => setWhen(true));
entryNotes.addEventListener('input', checkNotes);
entryNotes.addEventListener('invalid', () => { moreDetails.open = true; });
const discardDialog = document.getElementById('discard-dialog');
const discardKeep = document.getElementById('discard-keep');
const discardConfirm = document.getElementById('discard-confirm');
let discardAction;
function confirmDiscard(title, explanation, action, keep = 'Keep editing') {
  if (discardDialog.open) return;
  discardAction = action;
  setText(document.getElementById('discard-title'), title);
  setText(document.getElementById('discard-explanation'), explanation);
  setText(discardKeep, keep);
  discardDialog.showModal();
}
discardKeep.addEventListener('click', () => dismissSheet(discardDialog));
discardConfirm.addEventListener('click', async () => {
  if (closingSheets.has(discardDialog)) return;
  const action = discardAction;
  const generation = careGeneration;
  await dismissSheet(discardDialog);
  if (generation === careGeneration) action?.();
});
discardDialog.addEventListener('close', () => { discardAction = undefined; });

function cancelEntry() {
  if (saving || closingSheets.has(dialog)) return;
  const savedLocally = draft.pendingKey || (timerPersisted && feedTimer?.pending?.requestId === draft.requestId);
  if (!savedLocally && entryNotes.value.trim() !== (draft.record?.[6] || '').trim()) {
    confirmDiscard('Discard your changes?', 'Your note has unsaved changes.', () => dismissSheet(dialog));
  } else dismissSheet(dialog);
}
entryCancel.addEventListener('click', cancelEntry);
logAnother.addEventListener('click', () => {
  if (!logAnother.hidden) openEntry(draft.event, opener, null, {another:true, journalDay:draft.journalDay});
});
discardPending.addEventListener('click', () => {
  if (saving || !draft?.pendingKey) return;
  const key = draft.pendingKey;
  confirmDiscard('Discard pending entry?', 'This removes the unsynced copy from this browser.', () => {
    forgetCare(key);
    dismissSheet(dialog);
    render();
  }, 'Keep entry');
});
dialog.addEventListener('cancel', e => {
  e.preventDefault();
  cancelEntry();
});
dialog.addEventListener('close', () => {
  if (!opener?.disabled && opener?.isConnected) opener.focus({preventScroll:true});
  else if (opener?.matches('.pending-open')) {
    const target = pendingSync.hidden ? buttons[draft.event === 'feed' ? 0 : 1] : pendingReview.querySelector('summary');
    target.focus({preventScroll:true});
  }
});

async function postEntry(path, payload) {
  try {
    return await request(`/api/${path}`, {
      method:'POST', headers:{'X-Nursery-Client':'1'}, body:new URLSearchParams({...payload, generation:careGeneration})
    }, 20000);
  } catch (error) {
    if (error.status === 412) setTimeout(refresh, 0);
    throw error;
  }
}

syncEntries.addEventListener('click', async () => {
  if (saving || !connected || !state?.storageReady) return;
  const queue = pendingEntries();
  if (!queue.length) return;

  saving = 'sync';
  setText(journalSaveFeedback, '');
  confirmed = receipt = undefined;
  writeVersion++;
  let sent = 0;
  tone = '';
  message = '';
  render();
  try {
    for (const {key, event, payload} of queue) {
      message = `Syncing ${sent + 1} of ${queue.length}…`;
      setText(elements.feedback, message);
      state = await postEntry(event, {...payload,silent:1});
      if (key) forgetCare(key);
      else if (feedTimer?.requestId === payload.requestId) storeTimer(null);
      sent++;
    }
    tone = 'success';
    message = sent === 1 ? '1 pending entry added to the journal.' : `${sent} pending entries added to the journal.`;
    celebrateCare('sync');
  } catch (error) {
    if (!error.fromDevice) connected = false;
    tone = 'error';
    const next = !error.fromDevice ? 'Reconnect and try again.' : error.status === 503 ?
      'The NodeMCU could not save an entry. Try again when storage is available.' :
      'Open the pending entry to review it.';
    message = `Synced ${sent} of ${queue.length}. Remaining entries are saved on this device. ${next}`;
  } finally {
    saving = '';
    const restoreFocus = document.activeElement === syncEntries;
    render();
    if (restoreFocus && pendingSync.hidden) buttons[0].focus({preventScroll:true});
  }
});

function openDelete(button, record) {
  if (saving || !connected || !state?.storageReady) return;
  const [id, epoch, kind, subtype, quantity, fullness] = record;
  const row = button.closest('li');
  const event = kind === 0 ? 'feed' : 'diaper';
  const stamp = dateFormat.format(new Date(epoch * 1000));
  deletion = {id, kind, revision:record[10] || 0, requestId:newRequestId(), button, row, who:record[11] || 0};
  setText(document.getElementById('delete-title'), kind === 0 ? 'Delete this feed?' : 'Delete this diaper change?');
  setText(document.getElementById('delete-summary'), [stamp, ...eventDetails(event, subtype, kind === 0 ? quantity : fullness, kind === 0 ? fullness : 0),
    familyNames[record[11]]].filter(Boolean).join(' · '));
  setText(deleteError, '');
  setText(deleteConfirm, 'Delete entry');
  deleteConfirm.disabled = false;
  deleteDialog.showModal();
  deleteCancel.focus({preventScroll:true});
}

deleteCancel.addEventListener('click', () => dismissSheet(deleteDialog));
deleteDialog.addEventListener('cancel', event => { if (saving === 'delete') event.preventDefault(); });
deleteDialog.addEventListener('close', () => {
  const target = deletion?.button.isConnected ? deletion.button : deletion?.focusAfter;
  (target?.isConnected ? target : historyToggle).focus({preventScroll:true});
  deletion = undefined;
});

document.getElementById('delete-form').addEventListener('submit', async event => {
  event.preventDefault();
  if (saving || !deletion || deletion.conflict) return;
  if (!connected || !state?.storageReady) {
    setText(deleteError, 'Reconnect to the NodeMCU and try again.');
    return;
  }
  const {id, kind, revision, requestId, row} = deletion;
  saving = 'delete';
  writeVersion++;
  deleteConfirm.disabled = deleteCancel.disabled = true;
  setText(deleteError, '');
  setText(deleteConfirm, 'Deleting…');
  try {
    state = await postEntry('delete', {id, revision, requestId});
    deletion.focusAfter = (row.nextElementSibling || row.previousElementSibling)?.querySelector('.event-open');
    if (today?.events?.some(entry => entry[0] === id)) {
      today.events = today.events.filter(entry => entry[0] !== id);
      if (today.totals) today.totals[kind] = Math.max(0, today.totals[kind] - 1);
      if (today.people?.[deletion.who]) today.people[deletion.who]--;
    }
    if (receipt?.id === id) {
      if (receipt.inJournal) setText(journalSaveFeedback, '');
      receipt = confirmed = undefined;
      if (tone === 'success') { message = ''; tone = ''; }
    }
    setText(journalFeedback, 'Entry deleted.');
    await dismissSheet(deleteDialog);
  } catch (error) {
    deletion.conflict = error.status === 409;
    setText(deleteError, deletion.conflict ? 'This entry changed or was already removed. Close this dialog to check the journal.' :
      error.fromDevice ? error.message : 'Deletion could not be confirmed. Try again.');
  } finally {
    saving = '';
    deleteCancel.disabled = false;
    deleteConfirm.disabled = deletion?.conflict === true;
    setText(deleteConfirm, 'Delete entry');
    render();
    if (deletion?.conflict) {
      deleteCancel.focus({preventScroll:true});
      refresh();
    }
  }
});

entryForm.addEventListener('submit', async submitEvent => {
  submitEvent.preventDefault();
  if (saving || !draft || draft.conflict) return;
  const ready = connected && state?.storageReady;
  if (!ready && draft.record) {
    setText(entryError, 'The NodeMCU is unavailable. Reconnect and try again.');
    return;
  }
  const {event, record, journalDay} = draft;
  const inJournal = Boolean(record || journalDay);
  const subtype = selectedSubtype();
  if (!subtype && !record) {
    setText(entryError, event === 'feed' ? 'Choose a feeding type.' : 'Choose a diaper type.');
    entryKind.querySelector('input').focus();
    return;
  }
  if (!draft.skipTimer && event === 'feed' && !record && subtype === 1 && feedTimer && !feedTimer.stoppedAt) {
    setText(entryError, 'Stop the timer before saving this feed.');
    timerToggle.focus();
    return;
  }
  const timed = event === 'feed' && !record && subtype === 1 && feedTimer?.stoppedAt && feedTimer.requestId === draft.timerId;
  const requestId = timed ? feedTimer.requestId : draft.requestId;
  const now = Date.now();
  const backdated = journalDay ? `${journalDay}T${journalTime.value}` : '';
  const selected = backdated ? new Date(backdated).getTime() :
    record && entryTime.value === draft.originalTime ? record[1] * 1000 :
    timed && entryTime.value === draft.timerTime ? feedTimer.startedAt : entryTime.value ? new Date(entryTime.value).getTime() :
    now - (draft.ago || 0) * 60000;
  if (!draft.retry && (!Number.isFinite(selected) || selected < 1704067200000 ||
      selected > Math.max(now, record ? record[1] * 1000 : 0) ||
      (backdated && localInput(new Date(selected)) !== backdated))) {
    setText(entryError, journalDay ? 'Choose a valid time on this date.' : 'Choose a past date and time, or leave it blank for now.');
    (journalDay ? journalTime : entryTime).focus();
    return;
  }
  const quantity = entryQuantity.disabled ? 0 : Math.round(Number(entryQuantity.value) * (subtype === 1 ? 1 : 10));
  const payload = draft.retry || {epoch:Math.floor(selected / 1000), requestId, subtype, quantity,
    fullness:event === 'diaper' ? entryFullness.value : '0', side:String(event === 'feed' && subtype === 1 ? selectedSide() : 0),
    notes:entryNotes.value.trim(),
    stoolColor:stoolFields.disabled ? '0' : stoolColorInput.value,
    stoolTexture:stoolFields.disabled ? '0' : stoolTextureInput.value,
    seediness:stoolFields.disabled ? '0' : seedinessInput.value, caregiver:String(draft.caregiver ?? caregiver())};
  if (record) { payload.id = record[0]; payload.revision = record[10] || 0; }
  if (timed) storeTimer({...feedTimer, pending:payload});
  if (!record && !timed && !draft.pendingKey) draft.pendingKey = rememberCare(event, payload);
  discardPending.hidden = !draft.pendingKey;
  if (!ready) {
    draft.retry = payload;
    entryFields.disabled = true;
    setText(entrySave, 'Retry save');
    const savedLocally = Boolean(draft.pendingKey || (timed && timerPersisted));
    entryError.toggleAttribute('data-queued', savedLocally);
    setText(entryError, savedLocally ?
      'Saved in this browser. Reconnect and tap Retry save to add it to the journal.' : 'Reconnect and retry while this form is open.');
    render();
    return;
  }
  saving = event;
  entryFields.disabled = entryCancel.disabled = entrySave.disabled = true;
  setText(entrySave, 'Saving…');
  delete entryError.dataset.queued;
  setText(entryError, '');
  confirmed = undefined;
  receipt = undefined;
  setText(journalSaveFeedback, '');
  if (inJournal) setText(journalFeedback, '');
  writeVersion++;
  message = '';
  tone = '';
  render();
  try {
    state = await postEntry(event, payload);
    if (timed && feedTimer?.requestId === requestId) storeTimer(null);
    if (draft.pendingKey) forgetCare(draft.pendingKey);
    const savedText = record ? 'Changes saved.' : event === 'feed' ? 'Feed saved.' : 'Diaper change saved.';
    showSaveFeedback(savedText, inJournal);
    if (journalDay && journalDay === selectedDate && selectedKind) {
      selectedKind = event;
      saveJournalLocation();
    }
    const animation = confirmed = {event};
    const saved = receipt = {event, record, inJournal, id:state.savedId, revision:requestId, requestId:newRequestId()};
    await dismissSheet(dialog);
    if (!record) reveal(event, payload);
    setTimeout(() => {
      if (confirmed !== animation) return;
      confirmed = undefined;
      render();
    }, 1050);
    // Keep the full Undo window available after the celebration.
    const startUndoWindow = () => setTimeout(() => {
      if (receipt !== saved || saving === 'undo') return;
      receipt = undefined;
      if (inJournal) setText(journalSaveFeedback, '');
      else if (tone === 'success') { message = ''; tone = ''; }
      render();
    }, 25000);
    if (story.open) story.addEventListener('close', startUndoWindow, {once:true});
    else startUndoWindow();
  } catch (error) {
    if (!error.fromDevice) connected = false;
    if (!error.fromDevice || error.status === 503) {
      draft.retry = payload;
    } else {
      if (timed && feedTimer?.requestId === requestId) {
        if (error.status === 409) {
          storeTimer(null);
          clearTimerFields();
        } else {
          storeTimer({...feedTimer, pending:undefined});
        }
        updateEntryFields();
      }
      if (draft.pendingKey) forgetCare(draft.pendingKey);
      draft.pendingKey = '';
      draft.retry = undefined;
      draft.conflict = error.status === 409;
      discardPending.hidden = true;
    }
    tone = 'error';
    setText(entryError, error.fromDevice ? error.message : draft.pendingKey ?
      'Save could not be confirmed. The details are saved on this phone. Retry when connected.' :
      'Save could not be confirmed. Your details are still here. Try again when connected.');
  } finally {
    saving = '';
    entryFields.disabled = Boolean(draft.retry);
    entryCancel.disabled = false;
    entrySave.disabled = Boolean(draft.conflict);
    setText(entrySave, draft.retry ? 'Retry save' : saveLabel(event, record));
    render();
  }
});

async function undoSave(click) {
  if (!receipt || saving || !connected || !state?.storageReady) return;
  const button = click.currentTarget;
  const restoreFocus = document.activeElement === button;
  const {event, record, inJournal, id, revision, requestId} = receipt;
  if (!celebration.hidden) {
    nextCelebration = undefined;
    closeCelebration();
  }
  saving = 'undo';
  confirmed = undefined;
  writeVersion++;
  render();
  try {
    if (record) {
      const [,epoch,,subtype,quantity,fullness,notes,stoolColor,stoolTexture,seediness] = record;
      state = await postEntry(event, {id, revision, requestId, epoch, subtype, quantity, fullness, notes,
        stoolColor, stoolTexture, seediness});
    } else {
      state = await postEntry('undo', {id, revision, requestId});
    }
    receipt = undefined;
    showSaveFeedback(record ? 'Changes undone.' : 'Entry undone.', inJournal);
  } catch (error) {
    if (error.status === 409 || error.status === 404) receipt = undefined;
    showSaveFeedback(error.fromDevice ? error.message : 'Undo could not be confirmed. Try again.', inJournal, 'error');
  } finally {
    saving = '';
    render();
    if (restoreFocus && document.activeElement === document.body) {
      const target = receipt ? button : inJournal ? historyToggle : buttons[event === 'feed' ? 0 : 1];
      target.focus({preventScroll:true});
    }
  }
}
undoButton.addEventListener('click', undoSave);
journalUndo.addEventListener('click', undoSave);

wifiForm.addEventListener('submit', async event => {
  event.preventDefault();
  if (savingWifi || !connected || !state?.setupMode) return;
  savingWifi = true;
  wifiMessage = 'Saving Wi-Fi settings…';
  render();
  try {
    await request('/api/wifi', {method:'POST', headers:{'X-Nursery-Client':'1'},
      body:new URLSearchParams(new FormData(wifiForm))});
    wifiForm.reset();
    wifiMessage = 'Settings saved. Rejoin your home Wi-Fi and send ? in Serial Monitor to get the dashboard address.';
  } catch (error) {
    wifiMessage = error.fromDevice ? error.message : 'Save could not be confirmed. Check Serial Monitor.';
    savingWifi = false;
  } finally {
    render();
  }
});

for (const button of buttons) button.addEventListener('click', () => openEntry(button.dataset.event, button));
retryConnection.addEventListener('click', async () => {
  const restoreFocus = document.activeElement === retryConnection;
  retryConnection.disabled = true;
  try { await refresh(); }
  finally { retryConnection.disabled = false; }
  if (restoreFocus && retryConnection.hidden && document.activeElement === document.body) settingsOpen.focus({preventScroll:true});
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) clearTimeout(statusRefreshTimer);
  else {
    if (dialog.open) renderTimer();
    render();
    refresh();
  }
});
const dedication = document.getElementById('dedication');
const dedicationOpen = document.getElementById('dedication-open');
const dedicationStatus = document.getElementById('dedication-status');
let dedicationCloseTimer;
const dedicationKey = 'nursery-dedication-seen';
const viewLinks = [...document.querySelectorAll('[data-view]')];
const viewPanels = Object.fromEntries(viewLinks.map(link => [link.dataset.view, document.getElementById(`view-${link.dataset.view}`)]));
const todayDate = document.getElementById('today-date');
const dashboardDate = new Intl.DateTimeFormat(undefined, {weekday:'long', month:'long', day:'numeric'});
const greetingDate = new Intl.DateTimeFormat(undefined, {weekday:'long', month:'short', day:'numeric'});
const roomTemperature = document.getElementById('room-temperature');
const roomHumidity = document.getElementById('room-humidity');
const roomStatus = document.getElementById('room-status');
const memoryDate = new Intl.DateTimeFormat(undefined, {month:'short',day:'numeric',year:'numeric'});
const sharedFeedTimer = document.getElementById('shared-feed-timer');
let sharedTimer;
let sharedTimerVersion = 0;
const firsts = document.getElementById('firsts');
const composer = document.getElementById('compose-first');
const firstsForm = document.getElementById('firsts-form');
const firstsStatus = document.getElementById('firsts-status');
const firstsList = document.getElementById('firsts-list');
const firstsMore = document.getElementById('firsts-more');
const firstsExport = document.getElementById('firsts-export');
const bookDownloads = document.getElementById('book-downloads');
const firstsText = document.getElementById('firsts-text');
const memoryFields = firstsForm.elements;
const memoryLimit = document.getElementById('memory-limit');
const clearMemory = document.getElementById('clear-memory');
const memoryKey = 'nursery-memory-draft';
let firstsBefore = 0;
let firstsBusy = false;
let firstDraft;
let mirrorPending;
let mirrorBusy = false;
const timerClearKey = 'nursery-timer-to-clear';

function familyPreference(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}

function rememberFamily(key, value) {
  try { if (value) localStorage.setItem(key, value); else localStorage.removeItem(key); } catch { /* Use the open page. */ }
}

function dashboardView() {
  const hash = location.hash.slice(1);
  if (hash === 'room') return hash;
  if (hash === 'book') return 'firsts';
  const params = new URLSearchParams(hash);
  return hash === 'journal' || params.has('journal') || params.has('kind') ? 'journal' : 'today';
}

const journalLink = viewLinks.find(link => link.dataset.view === 'journal');
function turnPage(direction) {
  if (reducedMotion.matches) return;
  for (const node of [timelineList, dayNav.querySelector('.date-trigger')]) {
    node.classList.remove('turn-back', 'turn-forward');
    void node.offsetWidth;
    node.classList.add('turn-' + direction);
  }
}
previousDay.addEventListener('click', () => turnPage('back'));
nextDay.addEventListener('click', () => turnPage('forward'));
// A quick sideways swipe on the journal works like the day arrows. Swipes from the screen edge
// stay with the browser, and form fields keep their own gestures.
let swipe;
viewPanels.journal.addEventListener('touchstart', event => {
  const touch = event.touches[0];
  swipe = event.touches.length === 1 && touch.clientX > 24 && touch.clientX < innerWidth - 24 &&
    !event.target.closest('input,textarea,select,dialog') ? {x:touch.clientX, y:touch.clientY, at:Date.now()} : null;
}, {passive:true});
viewPanels.journal.addEventListener('touchend', event => {
  if (!swipe) return;
  const touch = event.changedTouches[0], dx = touch.clientX - swipe.x, dy = touch.clientY - swipe.y;
  const quick = Date.now() - swipe.at < 700;
  swipe = null;
  if (!quick || Math.abs(dx) < 70 || Math.abs(dx) < Math.abs(dy) * 2 || dayNav.dataset.rolling === 'true') return;
  const arrow = dx > 0 ? previousDay : nextDay;
  if (!arrow.disabled) arrow.click();
}, {passive:true});
let journalPlace;
function showDashboardView(view, focus = false) {
  if (view !== 'journal' && !viewPanels.journal.hidden) {
    journalPlace = {day:today, y:window.scrollY};
  }
  const changedView = viewPanels[view].hidden;
  if (changedView && !celebration.hidden) {
    nextCelebration = undefined;
    closeCelebration();
  }
  if (view === 'journal') {
    restoreJournalLocation();
    journalLink.hash = journalHash(selectedDate, selectedKind, last24Hours);
  }
  for (const link of viewLinks) {
    const active = link.dataset.view === view;
    const panel = viewPanels[link.dataset.view];
    panel.hidden = !active;
    if (!active) delete panel.dataset.entering;
    else if (focus && changedView) panel.dataset.entering = '';
    if (active) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  // The highlight glides to the chosen tab.
  journalLink.parentElement.style.setProperty('--tab', viewLinks.findIndex(link => link.dataset.view === view));
  roomTrends.open = view === 'room';
  firsts.open = view === 'firsts';
  if (view === 'journal') {
    showCalendar(false);
    journalAdd.open = false;
    setText(journalFeedback, '');
  }
  if (focus) {
    window.scrollTo(0, 0);
    viewPanels[view].querySelector('h1').focus({preventScroll:true});
  }
  render();
  if (view === 'journal' && changedView && journalPlace?.day === today && journalPlace?.y) {
    window.scrollTo({top:journalPlace.y, behavior:'instant'});
  }
}

function navigateDashboard(view, hash = '') {
  if (dashboardView() === view) return;
  const url = new URL(location.href);
  url.hash = view === 'journal' ? hash || journalLink.hash : view === 'today' ? '' : view === 'firsts' ? 'book' : view;
  history.pushState(null, '', url);
  showDashboardView(view, true);
}

for (const link of viewLinks) {
  link.addEventListener('click', event => {
    if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    navigateDashboard(link.dataset.view);
  });
}
window.addEventListener('hashchange', () => showDashboardView(dashboardView(), true));

const wax = document.getElementById('wax');
const parchment = document.getElementById('parchment');
wax.addEventListener('click', async () => {
  if (dedication.hasAttribute('data-unsealed')) return;
  dedication.dataset.unsealed = '';
  wax.setAttribute('aria-disabled','true');
  chime(extras.lullaby);
  const lift = parchment.getAnimations().find(a => a.animationName === 'unfold-letter');
  if (lift) await lift.finished.catch(()=>{});
  if (!dedication.open || !dedication.hasAttribute('data-unsealed')) return;
  parchment.inert = false;
  dedicationOpen.focus({preventScroll:true});
  wax.parentElement.inert = true;
});
document.getElementById('dedication-form').addEventListener('submit', event => {
  event.preventDefault();
  if (parchment.inert || dedicationCloseTimer) return;
  if (!familyPreference(dedicationKey)) sendLightCue(7);
  dedicationOpen.dataset.confirmed = 'true';
  dedication.dataset.celebrating = 'true';
  dedicationOpen.setAttribute('aria-disabled', 'true');
  setText(dedicationStatus, 'Entering Baby’s garden.');
  dedicationCloseTimer = setTimeout(() => dismissSheet(dedication), reducedMotion.matches ? 450 : 3350);
});
dedication.addEventListener('close', () => {
  clearTimeout(dedicationCloseTimer);
  dedicationCloseTimer = undefined;
  delete dedicationOpen.dataset.confirmed;
  delete dedication.dataset.celebrating;
  dedicationOpen.removeAttribute('aria-disabled');
  setText(dedicationStatus, '');
  if (dedication.hasAttribute('data-unsealed')) rememberFamily(dedicationKey, 'seen');
  delete dedication.dataset.unsealed;
  if (!familyPreference(profileKey) && familyPreference(dedicationKey)) askProfile();
  parchment.inert = true;
  wax.parentElement.inert = false;
  wax.removeAttribute('aria-disabled');
});
document.getElementById('read-dedication').addEventListener('click', async () => {
  if (closingSheets.has(settingsDialog)) return;
  await dismissSheet(settingsDialog);
  showCeremony(dedication);
});

const profileDialog = document.getElementById('profile-dialog');
const profileOpen = document.getElementById('profile-open');
const memoryAuthor = document.getElementById('memory-author');
function initial(name) {
  return [...name][0] || '';
}
for (const button of profileDialog.querySelectorAll('.profile-choices button')) {
  button.querySelector('.profile-initial').textContent = initial(familyNames[button.value]);
}

function renderProfile() {
  const chosen = familyPreference(profileKey);
  const id = caregiver();
  const name = familyNames[id] || 'Guest';
  setText(document.getElementById('you-summary'), id ?
    `This browser knows you as ${name}. Feeds, changes, memories and letters saved here carry your name.` :
    chosen ? 'This browser is set up for a guest. Entries saved here have no name, and letters for a parent stay sealed.' :
    'Choose who uses this browser so your entries carry your name.');
  document.getElementById('you-switch').textContent = chosen ? 'Switch person' : 'Choose who you are';
  profileOpen.hidden = !chosen;
  profileOpen.firstElementChild.textContent = id ? initial(name) : '';
  setText(document.getElementById('profile-name'), name);
  profileOpen.setAttribute('aria-label', `Using Clover as ${name}. Switch person`);
  for (const button of profileDialog.querySelectorAll('button[value]')) {
    button.setAttribute('aria-pressed', String(button.value === chosen));
  }
  // Memories are signed by the person on this phone. A guest still picks a name.
  memoryAuthor.hidden = Boolean(id);
  if (id) memoryFields.author.value = String(id);
  else if (memoryAuthor.dataset.signed) memoryFields.author.value = '';
  memoryAuthor.dataset.signed = id ? 'true' : '';
  lettersForProfile();
  showSavedSignature();
  if (state) render();
}

function askProfile() {
  if (profileDialog.open || closingSheets.has(profileDialog)) return;
  profileDialog.showModal();
  // Nobody is preselected on a first visit, so focus the form rather than a name.
  (profileDialog.querySelector('button[aria-pressed=true]') || profileDialog.querySelector('form')).focus({preventScroll:true});
}

document.getElementById('profile-form').addEventListener('submit', event => {
  event.preventDefault();
  const value = event.submitter?.value;
  if (value !== '1' && value !== '2' && value !== 'guest') return;
  rememberFamily(profileKey, value);
  renderProfile();
  dismissSheet(profileDialog);
});
profileOpen.addEventListener('click', askProfile);
document.getElementById('you-switch').addEventListener('click', async () => {
  if (closingSheets.has(settingsDialog)) return;
  await dismissSheet(settingsDialog);
  askProfile();
});
window.addEventListener('storage', event => { if (event.key === profileKey || event.key === null) renderProfile(); });

function familyPost(path, data) {
  return request(path, {method:'POST', headers:{'X-Nursery-Client':'1'}, body:new URLSearchParams(data)});
}

function renderResetDialog() {
  const factory = resetMode === 'factory';
  if (resetComplete) {
    setText(resetStep, '');
    setText(resetTitle, factory ? 'Factory reset complete' : 'Data reset complete');
    setText(resetDescription, factory ?
      'The unit is restarting in setup hotspot mode. Use Serial Monitor to find its new hotspot password.' :
      'The unit is restarting on the same Wi-Fi. Give it a few seconds, then reload the dashboard.');
    resetConfirm.hidden = factory;
    setText(resetConfirm, 'Reload dashboard');
    setText(resetCancel, 'Close');
    return;
  }
  resetConfirm.hidden = false;
  setText(resetCancel, 'Cancel');
  setText(resetStep, resetConfirmation ? 'Confirmation 2 of 2' : 'Confirmation 1 of 2');
  setText(resetTitle, resetConfirmation ? (factory ? 'Confirm factory reset' : 'Confirm data reset') :
    factory ? 'Factory reset?' : 'Reset data?');
  const scope = factory ?
    'Erase the care journal, room trends, firsts, daily lines, growth, hearts, signatures, birthday, letters, and saved Wi-Fi. The unit will restart in setup hotspot mode.' :
    'Erase the care journal, room trends, firsts, daily lines, growth, hearts, signatures, birthday, letters, and pending entries. The unit will keep its Wi-Fi settings.';
  setText(resetDescription, resetConfirmation ? `${scope} The erase is permanent.` : scope);
  const label = resetConfirmation ? (factory ? 'Erase data and Wi-Fi' : 'Erase data and restart') :
    'Continue to final confirmation';
  const remaining = Math.max(0, resetUnlockAt - Date.now());
  resetConfirm.disabled = resetBusy || remaining > 0;
  setText(resetConfirm, remaining ? `${label} (${Math.ceil(remaining / 1000)}s)` : label);
  clearTimeout(resetCountdownTimer);
  if (remaining) resetCountdownTimer = setTimeout(renderResetDialog, remaining % 1000 || 1000);
}

for (const button of resetButtons) {
  button.addEventListener('click', () => {
    resetMode = button.dataset.resetKind;
    resetConfirmation = undefined;
    resetComplete = false;
    resetUnlockAt = Date.now() + 5000;
    setText(resetError, '');
    renderResetDialog();
    resetDialog.showModal();
  });
}
resetCancel.addEventListener('click', () => { if (!resetBusy) dismissSheet(resetDialog); });
resetDialog.addEventListener('cancel', event => { if (resetBusy) event.preventDefault(); });
resetDialog.addEventListener('close', () => {
  clearTimeout(resetCountdownTimer);
  resetConfirmation = undefined;
});
resetForm.addEventListener('submit', async event => {
  event.preventDefault();
  if (resetConfirm.disabled || resetBusy) return;
  if (resetComplete) {
    if (resetMode === 'data') location.replace(location.pathname + location.search);
    return;
  }
  resetBusy = resetCancel.disabled = resetConfirm.disabled = true;
  setText(resetError, '');
  const committing = Boolean(resetConfirmation);
  try {
    if (!committing) {
      const result = await familyPost('/api/reset/prepare', {kind:resetMode});
      if (!result.token) throw new Error('Missing confirmation');
      resetConfirmation = result.token;
      resetUnlockAt = Date.now() + 5000;
    } else {
      saving = 'reset';
      writeVersion++;
      const body = new URLSearchParams({kind:resetMode, token:resetConfirmation});
      const result = await request('/api/reset/commit', {method:'POST', headers:{'X-Nursery-Client':'1'}, body}, 25000);
      if (!result.reset) throw new Error('Reset unconfirmed');
      if (resetMode === 'data') applyCareGeneration(result.dataGeneration);
      else clearMemoryDraft();
      resetComplete = true;
    }
  } catch (error) {
    if (committing) {
      resetConfirmation = undefined;
      resetUnlockAt = Date.now() + 5000;
    }
    setText(resetError, error.fromDevice ? error.message :
      committing ? 'The reset could not be confirmed. Check the dashboard before trying again.' :
      'Could not reach the NodeMCU. Try again.');
  } finally {
    if (committing) saving = '';
    resetBusy = resetCancel.disabled = resetConfirm.disabled = false;
    renderResetDialog();
    resetCancel.focus({preventScroll:true});
  }
});

function renderSharedTimer() {
  const {timerId, timerSince, timerBy} = sharedTimer || {};
  const seconds = timerSince ? Math.floor(Date.now() / 1000 - timerSince) : -1;
  const visible = Boolean(connected && timerId && seconds >= 0 && seconds < 7200 &&
    !(feedTimer?.requestId === timerId && !feedTimer.stoppedAt));
  sharedFeedTimer.hidden = !visible;
  if (visible) {
    const elapsed = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
    setText(sharedFeedTimer, ['Breastfeeding timer', elapsed, familyNames[timerBy]].filter(Boolean).join(' · '));
  }
}

// The status poll carries the shared timer. Skip a reading taken while this phone was changing it.
function refreshSharedTimer({timerId, timerSince, timerBy}, version) {
  if (mirrorBusy || version !== sharedTimerVersion) return;
  sharedTimer = {timerId, timerSince, timerBy};
  if (feedTimer && !feedTimer.stoppedAt && !timerId && Date.now() - feedTimer.startedAt < 7200000) {
    queueSharedTimer(feedTimer, true);
  }
  renderSharedTimer();
}

function queueSharedTimer(timer, active) {
  if (!timer) return;
  mirrorPending = {id:timer.requestId, epoch:active ? Math.floor(timer.startedAt / 1000) : 0, generation:careGeneration,
    caregiver:caregiver()};
  rememberFamily(timerClearKey, active ? '' : String(timer.requestId));
  publishTimer();
}

async function publishTimer() {
  if (!connected || mirrorBusy || !mirrorPending) return;
  const update = mirrorPending;
  mirrorBusy = true;
  sharedTimerVersion++;
  try {
    sharedTimer = await familyPost('/api/feed-timer', update);
    if (mirrorPending === update) {
      mirrorPending = undefined;
      if (!update.epoch) rememberFamily(timerClearKey, '');
    }
  } catch { /* Retry when the dashboard next reaches the NodeMCU. */ }
  finally {
    mirrorBusy = false;
    renderSharedTimer();
    if (mirrorPending && mirrorPending !== update) publishTimer();
  }
}

function updateMemoryDate() {
  const day = memoryFields.day;
  day.max = localInput(new Date()).slice(0,10);
  if (!day.value && !day.validity.badInput) day.value = day.max;
}

function clearMemoryDraft() {
  firstDraft = undefined;
  memoryFields.text.value = '';
  memoryFields.text.setCustomValidity('');
  memoryFields.day.value = '';
  updateMemoryDate();
  try { sessionStorage.removeItem(memoryKey); } catch { /* No tab storage. */ }
  setText(memoryLimit, '');
  clearMemory.hidden = true;
}

function keepMemoryDraft() {
  const {text, author, day} = memoryFields;
  const length = encoder.encode(text.value.trim()).length;
  const warning = length > 240 ? 'Shorten the memory. Emoji and some letters take extra space.' : '';
  text.setCustomValidity(warning);
  clearMemory.hidden = !length;
  let hint = '';
  try {
    if (!length) sessionStorage.removeItem(memoryKey);
    else {
      sessionStorage.setItem(memoryKey, JSON.stringify({generation:careGeneration,
        text:text.value, author:author.value, day:day.value, retry:firstDraft}));
      hint = 'Draft kept in this tab.';
    }
  } catch { hint = 'Keep this page open to keep your draft.'; }
  setText(memoryLimit, warning || (length ? hint + (length > 180 ? ' ' + (240-length) + ' bytes left.' : '') : ''));
}

function restoreMemoryDraft() {
  try {
    const item = JSON.parse(sessionStorage.getItem(memoryKey));
    if (!item) return;
    if (item.generation !== careGeneration || typeof item.text !== 'string') return clearMemoryDraft();
    memoryFields.author.value = item.author;
    memoryFields.text.value = item.text;
    memoryFields.day.value = item.day;
    firstDraft = item.retry;
    composer.open = true;
    keepMemoryDraft();
  } catch { /* Draft recovery is optional. */ }
}

firstsForm.addEventListener('input', () => {
  firstDraft = undefined;
  keepMemoryDraft();
});
clearMemory.addEventListener('click', () => {
  confirmDiscard('Clear your draft?', 'This memory hasn’t been added to Baby’s book.', () => {
    clearMemoryDraft();
    memoryFields.text.focus();
  });
});

function renderFirsts(page, append = false) {
  if (!append) {
    if (firstDraft && !memoryFields.text.disabled && page.firsts.some(([id, epoch, author, text]) =>
        id === firstDraft.id && epoch === firstDraft.epoch && author === Number(firstDraft.author) && text === firstDraft.text)) {
      clearMemoryDraft();
      composer.open = false;
    }
    firstsList.replaceChildren();
    setText(document.getElementById('book-count'), page.count ? page.count === 1 ? 'One memory' : page.count + ' memories' : 'Our keepsake book');
    if (!page.count) composer.open = true;
  }
  for (const [id, epoch, author, text] of page.firsts) {
    const row = document.createElement('li');
    row.dataset.id = String(id);
    const date = document.createElement('p');
    date.className = 'feedback memory-date';
    date.textContent = `${familyNames[author]} · ${memoryDate.format(new Date(epoch * 1000))}`;
    const memory = document.createElement('p');
    memory.className = 'family-note';
    memory.textContent = text;
    const revisit = document.createElement('button');
    revisit.type = 'button';
    revisit.className = 'revisit';
    revisit.append(journalIcon('flower', 'icon'), 'Revisit');
    revisit.setAttribute('aria-label', 'Revisit ' + date.textContent);
    revisit.addEventListener('click', () => showStory('first', 'Baby’s keepsake book',
      draw('revisit',[
        'Through @’s eyes','A memory from @','As @ remembers it','In @’s words','A page by @',
        'From @, with love','A page saved by @','A story about Baby, by @','A little note from @','@ wrote this'
      ]).replace('@',familyNames[author]), '“' + text + '”', memoryDate.format(new Date(epoch * 1000)), true));
    const actions = document.createElement('div');
    actions.className = 'memory-actions';
    const heart = heartButton(2, id, author, epoch);
    actions.append(...(heart ? [heart] : []), revisit);
    row.append(date, memory, actions);
    row.dataset.epoch = epoch;
    const age = document.createElement('span');
    age.className = 'then-age';
    date.append(age);
    annotateAge(row);
    firstsList.append(row);
  }
  paintHearts();
  firstsBefore = page.before;
  firstsMore.hidden = !firstsBefore;
  bookDownloads.hidden = !page.count && collection.hidden;
  setText(firstsStatus, page.count ? '' : 'What did Baby do that you never want to forget?');
}

async function loadFirsts(before = 0) {
  if (firstsBusy) return;
  firstsBusy = true;
  firstsMore.disabled = true;
  const generation = careGeneration;
  try {
    const page = await request(`/api/firsts?before=${before}`);
    if (generation === careGeneration) renderFirsts(page, Boolean(before));
  } catch {
    setText(firstsStatus, 'Could not load the firsts book. Try reopening it.');
  } finally {
    firstsBusy = false;
    firstsMore.disabled = false;
    if (generation !== careGeneration && firsts.open && saving !== 'reset') loadFirsts();
  }
}

firsts.addEventListener('toggle', () => {
  if (!firsts.open) return;
  updateMemoryDate();
  if (!memoryFields.text.value) restoreMemoryDraft();
  renderProfile();
  loadFirsts();
});
firstsMore.addEventListener('click', () => { if (firstsBefore) loadFirsts(firstsBefore); });
firstsForm.addEventListener('submit', async event => {
  event.preventDefault();
  if (firstsBusy) { setText(firstsStatus, 'The book is busy. Try saving again in a moment.'); return; }
  const text = memoryFields.text.value.trim();
  const author = memoryFields.author.value;
  const day = memoryFields.day.value;
  const now = new Date();
  const happened = new Date(day + 'T12:00:00');
  if (!day || !Number.isFinite(happened.getTime()) || day > localInput(now).slice(0,10)) {
    setText(firstsStatus, 'Choose today or an earlier day.');
    return;
  }
  if (!text || encoder.encode(text).length > 240) { setText(firstsStatus, 'Enter a short memory to save.'); return; }
  if (!firstDraft || firstDraft.text !== text || firstDraft.author !== author || firstDraft.day !== day) {
    // Noon avoids shifting a past calendar day at a daylight-saving boundary.
    const epoch = Math.floor((day === localInput(now).slice(0,10) ? now : happened).getTime() / 1000);
    firstDraft = {text, author, id:newRequestId(), day, epoch, generation:careGeneration};
  }
  keepMemoryDraft();
  firstsBusy = true;
  const hadFocus = firstsForm.contains(document.activeElement);
  for (const input of memoryFields) input.disabled = true;
  setText(firstsStatus, 'Saving your memory…');
  const savedMemory = firstDraft;
  try {
    const {id, epoch, generation} = savedMemory;
    const page = await familyPost('/api/firsts', {text, author, id, epoch, generation});
    if (generation !== careGeneration) return;
    renderFirsts(page);
    const newMemory = firstsList.querySelector(`[data-id="${id}"]`);
    newMemory?.classList.add('memory-new');
    if (!viewPanels.firsts.hidden) {
      if (hadFocus) composer.querySelector('summary').focus({preventScroll:true});
      composer.open = false;
      scrollToControl(newMemory || composer);
      reveal('first', savedMemory);
    }
    clearMemoryDraft();
    setText(firstsStatus, 'Saved in Baby’s book.');
    refresh();
  } catch (error) {
    if (error.status === 412) await refresh();
    if (savedMemory.generation === careGeneration)
      setText(firstsStatus, error.fromDevice ? error.message : 'Could not confirm the save. Your memory is still in the form.');
  } finally {
    firstsBusy = false;
    for (const input of memoryFields) input.disabled = false;
  }
});
// Standalone print edition. All paths are local, and family text only enters text nodes or
// passes through text(). Photos are JPEG data made on this phone and signatures are checked path data.
function illustratedBook(rows, duplex=false, extra={}) {
  const text=value=>{const node=document.createElement('p');node.textContent=value;return node.innerHTML;};
  const ids=['spark','fur','honey','petal-pair','blossom','little-rabbit',
    ...new Set([...medalCatalog.map(m=>m[1]),...birthdays.map(m=>m[2]),'diaper','drop'].map(icon=>'i-'+icon))];
  const art=ids.map(id=>document.getElementById(id).outerHTML).join('');
  const use=(id,x,y,scale=1,angle=0)=>`<use href="#${id}" transform="translate(${x} ${y}) rotate(${angle}) scale(${scale})"/>`;
  const mirror=shape=>shape+'<g transform="scale(-1 1)">'+shape+'</g>';
  const definitions=`<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>${art}
    <linearGradient id="dusk" x2="0" y2="1"><stop stop-color="#213204"/><stop offset=".58" stop-color="#307545"/><stop offset="1" stop-color="#f4b29e"/></linearGradient>
    <radialGradient id="silken"><stop stop-color="#ddf4e4"/><stop offset="1" stop-color="#51965f"/></radialGradient>
    <g id="pet"><path d="M0 0C-10-3-22-16-12-23Q-6-28 0-24C9-31 22-19 11-9Q6-3 0 0" fill="url(#silken)" stroke="#347143" stroke-width=".8"/>
      <path d="M0 0V-17M0-3L-7-14M1-4L7-13" fill="none" stroke="#1b623a" stroke-width=".65"/></g>
    <g id="viola">${[34,-34,108,-108,180].map(a=>use('pet',0,0,1,a)).join('')}
      <circle r="5.5" fill="#ffe5a4" stroke="#ad7638"/><circle r="2.8" fill="#b67c31"/></g>
    <g id="leaf"><path d="M0 0Q-23-15-6-41Q12-22 0 0" fill="#91a690" stroke="#527261"/>
      <path d="M0 0L-6-36M-3-19L-10-24M-2-12L2-21" stroke="#f8f4dd" fill="none"/></g>
    <g id="vine">
      <path d="M0 0Q-83 4-116-38T-153-139M-74-14Q-112-49-100-89M-105-29Q-155-52-184-29M-145-93Q-149-135-118-158M-72-14Q-42-10-44-57" stroke="#678272" stroke-width="2" fill="none"/>
      ${[[-18,0,-53],[-38,-2,-24],[-68,-10,-94],[-98,-24,17],[-105,-48,-22],[-143,-44,-76],[-147,-80,-40],[-150,-108,42],[-141,-124,13],[-44,-28,48]].map(([x,y,r])=>use('leaf',x,y,.83,r)).join('')}
      <g fill="#ce9c52"><circle cx="-181" cy="-30" r="5"/><circle cx="-192" cy="-22" r="3"/><circle cx="-119" cy="-158" r="4"/></g>
      ${use('viola',-152,-141,.71,-22)+use('viola',-110,-61,1.05,25)+use('viola',-143,-27,.68)+use('viola',-60,-18,.62,-15)+use('viola',-44,-53,.42)}
    </g>
    <g id="corner">
      <path d="M0 101V31Q31 31 31 0H128M8 81V38Q38 38 38 8H90" fill="none" stroke="#b68c49"/>
      ${use('leaf',24,22,.86,83)+use('leaf',24,24,.73,123)+use('leaf',18,22,.77,181)+use('viola',21,20,.7,15)+use('viola',65,14,.36)+use('viola',11,67,.29)}
    </g>
    <clipPath id="skyline"><circle r="134"/></clipPath>
    <g id="plate">
      <circle r="143" fill="none" stroke="#ac7d39"/><circle r="139" fill="none" stroke="#b68c49" stroke-width="2" stroke-dasharray="1 5"/>
      <g clip-path="url(#skyline)">
        <circle r="134" fill="url(#dusk)"/>
        <path d="M65-102a33 33 0 1 0 28 42A31 31 0 0 1 65-102" fill="#ffdfa1"/>
        <g fill="#ffe8b2">${[[-70,-64,1.1],[-100,-17,.58],[10,-107,.8],[101,-16,1.1],[-33,-85,.44],[44,-40,.5]].map(a=>use('spark',...a)).join('')}
        ${Array.from({length:40},(_,i)=>`<circle cx="${i*71%242-121}" cy="${-i*47%137}" r="${i%3*.46+.56}"/>`).join('')}</g>
        <path d="M-140 6Q-90-10 20 45T140 0V140H-140" fill="#74ad9a"/>
        <path d="M140 10Q76 4-26 53T-140 31V140H140" fill="#37734a"/>
        <path d="M-140 60Q-70 87 0 68T140 48V140H-140" fill="#28481f"/>
        ${use('little-rabbit',0,20,.88)}
      </g>
      ${mirror(use('vine',0,137))}${use('viola',0,129,1.1)}
    </g>
  </defs></svg>`;
  const svg=(cls,view,shape)=>`<svg class="${cls}" viewBox="${view}" aria-hidden="true">${shape}</svg>`;
  const vignette=svg('plate','-205 -151 410 315',use('plate',0,0));
  const ornament=svg('rule','-105 -14 210 28',mirror('<path d="M-100 0H-21" stroke="#ba9654"/>'+use('spark',-20,0,.53))+use('viola',0,0,.48));
  const flourish=svg('flourish','-160 -22 320 44',mirror(
    '<path d="M0 18Q-12-11-49 1T-106 4Q-129-7-99-12C-83-12-77 2-91 4Q-100 4-96-4M-17 7Q-46-13-72-1T-143-3M0 18Q-32-12-44 8Q-46 17-34 14" fill="none" stroke="#b38b4d" stroke-width="1.4"/>'+
    use('spark',-148,-4,.9))+use('viola',0,2,.56));
  const corners=[0,1,2,3].map(i=>svg('edge e'+i,'-4 -4 138 112',use('corner',0,0))).join('');
  const edition=`<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Baby’s Story</title><style>
*{box-sizing:border-box}
body{margin:0;background:#e6eee9;color:#1c3825;font:14pt/1.4 Georgia,"Times New Roman",serif}
.sheet{margin:1em auto;width:8.5in;height:10.98in;padding:.55in .55in .55in 1.05in;background:white;box-shadow:0 5px 22px #24452524;break-after:page}
.sheet:last-child{break-after:auto}
.duplex .sheet:nth-child(even){padding-inline:.55in 1.05in}
.frame{position:relative;height:100%;border:1px solid #c5a368;outline:1px solid #e3d1af;outline-offset:-6px;text-align:center;padding:.44in .5in .35in;display:flex;flex-direction:column;align-items:center}
.edge{width:1.37in;position:absolute;fill:#b18848}
.e0,.e1{top:-4px}.e2,.e3{bottom:-4px}.e0,.e2{left:-4px}.e1,.e3{right:-4px}
.e1{transform:scaleX(-1)}.e2{transform:scaleY(-1)}.e3{transform:scale(-1)}
svg{display:block;flex:none}
.flourish{width:3.5in;fill:#b38b4d}.flourish:last-child{transform:rotate(180deg)}.plate{width:5.3in}.rule{width:2in;fill:#b18848;margin:.09in auto}
.cover .frame{justify-content:center;gap:.18in}
h1,h2,h3,p{margin:0;font-weight:400}
h1,h2{overflow-wrap:anywhere;max-width:100%;font-family:"Palatino Linotype",Palatino,Georgia,serif;font-style:italic;font-size:56pt;line-height:1.08;color:#1c4d2d;letter-spacing:-.045em}
h1{font-size:55pt}h2{font-size:32pt;margin:.1in auto 0}
h3{font-size:17pt;line-height:1.2;color:#166440;margin-bottom:.04in}
small,footer{font:600 8.5pt/1.45 "Segoe UI",Arial,sans-serif;color:#705237;letter-spacing:.2em;text-transform:uppercase}
.cover small{letter-spacing:.32em}.cover p{font-size:18pt;font-style:italic;color:#3c684e}
.entries{width:100%;display:flex;flex-direction:column;flex:1;justify-content:space-evenly;min-height:0}
article{display:grid;grid-template-columns:.95in 1fr;gap:.23in;text-align:left;align-items:center;position:relative;min-width:0;break-inside:avoid;padding-block:.11in}
article+article:before{content:"";position:absolute;top:0;width:75%;left:12.5%;border-top:1px solid #e3d5be}
article small{display:block;letter-spacing:.095em;font-size:9pt;margin-bottom:.055in;color:#755d6c}
article p{white-space:pre-wrap;overflow-wrap:anywhere;font-size:14pt;line-height:1.36}
article div{min-width:0}
article:not(.award) p{font-style:italic;font-size:16pt;color:#15492a}
.award p{font-size:13pt;color:#375041}
aside{position:relative;padding-bottom:.14in}.tails{position:absolute;width:.68in;bottom:0;left:50%;transform:translateX(-50%)}
.badge{position:relative;background:white;width:.68in;padding:.135in;color:#976323;border:3px double #c79e5a;border-radius:50%;margin:auto}
.memory{width:.95in}
footer{margin-top:auto;width:100%;display:flex;justify-content:center;align-items:center;gap:.15in;font-size:7.5pt}
footer svg{width:.2in}
.notes{width:88%;color:#327350;font-style:italic;margin:.22in auto .35in}
.notes div{height:.38in;border-bottom:1px solid #ded1d9}
.line{grid-template-columns:1fr;padding-block:.05in}.line p{font-style:normal!important;font-size:12.5pt!important;color:#1c3825!important}
.summary{font-style:italic;font-size:13pt;color:#3c684e;margin-top:.02in}
.facts{display:grid;grid-template-columns:1fr 1fr;gap:.12in .35in;width:86%;margin:.18in auto .1in;text-align:left}
.facts dt{font:600 8pt "Segoe UI",Arial,sans-serif;letter-spacing:.14em;text-transform:uppercase;color:#755d6c}.facts dd{margin:0;font-size:14pt;color:#15492a}
.story{white-space:pre-wrap;overflow-wrap:anywhere;text-align:left;font-size:12.5pt;line-height:1.5;width:86%;margin-top:.12in}
table{width:86%;border-collapse:collapse;font-size:11pt;margin-top:.12in;text-align:left}td,th{padding:.05in .06in;border-bottom:1px solid #e3d5be}
th{font:600 7.5pt "Segoe UI",Arial,sans-serif;letter-spacing:.12em;text-transform:uppercase;color:#705237}
.growth{width:86%;margin-top:.15in}.growth path{fill:none;stroke:#166440;stroke-width:2}.growth line{stroke:#e3d5be}
.photos{flex:1;min-height:0;width:100%;display:flex;flex-direction:column;justify-content:space-evenly;gap:.2in}
.photos img{display:block;max-width:92%;max-height:4.05in;margin:auto;border:5px solid white;outline:1px solid #c5a368}
.signatures{display:flex;flex-direction:column;gap:.4in;margin:.45in auto 0;width:62%}.signatures figure{margin:0}
.signatures svg{width:100%;fill:none;stroke:#1c3825;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}
.signatures figcaption{border-top:1px solid #c5a368;padding-top:.06in;font:600 8.5pt "Segoe UI",Arial,sans-serif;letter-spacing:.2em;text-transform:uppercase;color:#705237}
@page{size:letter portrait;margin:0}
@media print{body{background:white}.sheet{margin:0;box-shadow:none}}
@media screen and (max-width:819px){.sheet{zoom:.45;zoom:calc(100vw / 816px)}}
</style><body>${definitions}<main class="${duplex?'duplex':''}">`;
  const groups=new Map();
  const monthFormat=new Intl.DateTimeFormat(undefined,{month:'long',year:'numeric'});
  const host=document.createElement('div');
  host.style.cssText='position:fixed;top:0;left:0;visibility:hidden;pointer-events:none';
  const root=host.attachShadow({mode:'closed'});
  root.innerHTML=edition.slice(edition.indexOf('<style>'),edition.indexOf('</style>')+8)+
    '<section class="sheet" style="zoom:1"><div class="frame"><div class="entries" style="display:block"></div></div></section>';
  const measure=root.querySelector('.entries');
  document.body.append(host);
  try {
    for (const [,epoch,author,text,medal,type] of rows) {
      const day=epoch && new Date(epoch*1000);
      const month=day?monthFormat.format(day):'Undated medals';
      if (!groups.has(month)) groups.set(month,[]);
      const item=document.createElement('article');
      const copy=document.createElement('div');
      const caption=document.createElement('small');
      caption.textContent=[medalDate(epoch),medal?'Medal':familyNames[author],day && ageLabel(day)].filter(Boolean).join(' · ');
      copy.append(caption);
      if (medal) {
        item.className='award';
        const title=document.createElement('h3');
        title.textContent=medal[0];
        const seal=document.createElement('aside');
        seal.innerHTML=svg('tails','-40 0 80 24',mirror('<path d="M-8 0L-26 0L-34 22L-21 17L-13 24Z" fill="#3f8269"/><path d="M-22 2L-28 18M-13 2L-18 18" stroke="#f4cc83" fill="none"/>'));
        seal.append(journalIcon(medal[1],'badge'));
        item.append(seal);
        copy.append(title);
      } else if (type==='line') {
        item.className='line';
      } else {
        item.innerHTML=svg('memory','-70 -60 140 120',mirror(use('vine',0,45,.32))+use('viola',0,0,1.4));
      }
      const note=document.createElement('p');
      note.textContent=text;
      copy.append(note);
      item.append(copy);
      measure.append(item);
      item.dataset.weight=type==='line'?'.34':'1';
      groups.get(month).push(item);
    }
    // Measure in the print typeface. Keep each event together with room for font substitutions.
    const sheets=[];
    for (const [month,items] of groups) {
      const sizes=items.map(item=>item.offsetHeight);
      // A month summary takes a line under the heading.
      const room=extra.summaries?.has(month)?535:565;
      const parts=[];
      let part=[],height=0,weight=0;
      for (const [index,item] of items.entries()) {
        let size=sizes[index];
        const share=Number(item.dataset.weight);
        if (size>530) {
          item.querySelector('p').style.whiteSpace='normal';
          size=item.offsetHeight;
        }
        if (part.length && (weight+share>4.01 || height+size>room)) {
          parts.push(part);
          part=[];height=weight=0;
        }
        item.removeAttribute('data-weight');
        part.push({html:item.outerHTML,size});
        height+=size;
        weight+=share;
      }
      parts.push(part);
      const last=parts.at(-1),previous=parts.at(-2);
      if (previous?.length>2 && last.length===1 && last[0].size+previous.at(-1).size<room)
        last.unshift(previous.pop());
      parts.forEach((items,i)=>sheets.push({month,items,number:i+1,total:parts.length}));
    }
    const sheet=(cls,body)=>`<section class="sheet ${cls}"><div class="frame">${corners}${body}</div></section>`;
    const cover=sheet('cover',`${flourish}<small>A family keepsake</small>${vignette}<h1>Baby’s Story</h1>${ornament}<p>Firsts &amp; little victories</p>${flourish}`);
    let folio=0;
    const footer=()=>`<footer>Baby’s Story ${svg('folio','-30 -30 60 60',use('viola',0,0))} ${String(++folio).padStart(2,'0')}</footer>`;
    const pages=[];
    const birth=extra.birth;
    if (birth) pages.push(sheet('birth',`<small>The day you arrived</small><h2>${text(birth.title)}</h2>${ornament}
      ${birth.facts.length?'<dl class="facts">'+birth.facts.map(([label,value])=>`<div><dt>${text(label)}</dt><dd>${text(value)}</dd></div>`).join('')+'</dl>':''}
      ${birth.story?'<p class="story">'+text(birth.story)+'</p>':''}${footer()}`));
    for (const {month,items,number,total} of sheets) {
      const notes=items.reduce((sum,item)=>sum+item.size,0)<305?
        '<div class="notes">A little more to remember'+ '<div></div>'.repeat(4)+'</div>':'';
      const summary=number===1 && extra.summaries?.get(month);
      pages.push(sheet('chapter',`<small>${total>1?'Part '+number+' of '+total:'From our journal'}</small>
        <h2>${month}</h2>${ornament}${summary?'<p class="summary">'+text(summary)+'</p>':''}<div class="entries">${items.map(item=>item.html).join('')}</div>
        ${notes}${footer()}`));
    }
    const growth=extra.growth || [];
    if (growth.length) {
      const weights=growth.filter(row=>row[2]);
      let chart='';
      if (weights.length>1) {
        const times=weights.map(row=>dayFromNumber(row[1]).getTime()),grams=weights.map(row=>row[2]);
        const [t0,t1,g0,g1]=[Math.min(...times),Math.max(...times),Math.min(...grams),Math.max(...grams)];
        chart=svg('growth','0 0 300 110','<line x1="6" y1="100" x2="294" y2="100"/><path d="'+weights.map((row,i)=>
          (i?'L':'M')+(6+288*(times[i]-t0)/Math.max(1,t1-t0)).toFixed(1)+' '+(100-90*(grams[i]-g0)/Math.max(1,g1-g0)).toFixed(1)).join('')+'"/>');
      }
      const recent=growth.slice(-16);
      pages.push(sheet('growing',`<small>Measured with love</small><h2>Growing</h2>${ornament}${chart}
        <table><tr><th>Date</th><th>Weight</th><th>Length</th><th>Head</th></tr>${recent.map(([,day,grams,length,head])=>
          `<tr><td>${text(memoryDate.format(dayFromNumber(day)))}</td><td>${grams?text(weightLabel(grams)):''}</td><td>${length?text(inches(length)):''}</td><td>${head?text(inches(head)):''}</td></tr>`).join('')}</table>${footer()}`));
    }
    const photos=(extra.photos || []).filter(url=>/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(url));
    for (let i=0;i<photos.length;i+=2) {
      pages.push(sheet('pictures',`<small>${i?'More pictures':'Pictures'}</small>${ornament}<div class="photos">${photos.slice(i,i+2)
        .map(url=>'<img alt="" src="'+url+'">').join('')}</div>${footer()}`));
    }
    const signed=[1,2].filter(author=>/^[MLQCZmlqcz0-9 .,-]+$/.test(extra.signatures?.[author-1] || ''));
    if (signed.length) {
      pages.push(sheet('signed',`<small>With all our love</small><h2>Yours, always</h2>${ornament}<div class="signatures">${signed.map(author=>
        `<figure>${svg('signature','0 0 300 100','<path d="'+extra.signatures[author-1]+'"/>')}<figcaption>${text(familyNames[author])}</figcaption></figure>`).join('')}</div>${footer()}`));
    }
    return edition+cover+pages.join('')+'</main></body></html>';
  } finally { host.remove(); }
}



async function downloadFirsts(plain) {
  if (firstsBusy) return;
  const generation = careGeneration;
  firstsBusy = firstsExport.disabled = firstsText.disabled = true;
  setText(firstsStatus, 'Preparing your book…');
  try {
    const rows = await allFirsts(generation);
    const now=new Date();
    if (Number.isInteger(state.familyVersion) && profile?.revision!==state.familyVersion)
      throw new Error('Waiting for birthday settings');
    const snapshot=await syncGarden(now,generation);
    if (generation!==careGeneration || snapshot.generation!==generation || snapshot.firsts!==rows.length ||
        !Array.isArray(snapshot.medals)) throw new Error('Incomplete medal timeline');
    for (const medal of earnedMedals(snapshot,now)) rows.push([null,medal[3],0,medal[2],medal]);
    const extra = await bookKeepsakes(generation, now, rows);
    if (!rows.length) {
      setText(firstsStatus, 'There are no saved memories to download.');
      return;
    }
    rows.sort((a,b) => (a[1] || Infinity) - (b[1] || Infinity));
    if (plain) {
      const memories = rows.map(([, epoch, author, text, medal, type]) =>
        `${medalDate(epoch)} · ${medal ? "Medal · "+medal[0] : familyNames[author] + (type === 'line' ? ' · One line' : '')}\n${text}`);
      downloadFile(['Baby’s story · Firsts, family medals and our days', ...memories].join('\n\n'), 'text/plain;charset=utf-8', 'clover-firsts.txt');
    } else {
      downloadFile(illustratedBook(rows,document.getElementById("duplex").checked,extra), 'text/html;charset=utf-8', 'clover-firsts.html');
    }
    setText(firstsStatus, 'Your copy is ready. Check your downloads.');
  } catch {
    if (generation===careGeneration) setText(firstsStatus, 'Could not verify all memories and medals. Try downloading again.');
  } finally {
    firstsBusy = firstsExport.disabled = firstsText.disabled = false;
  }
}
firstsExport.addEventListener('click', () => downloadFirsts(false));
firstsText.addEventListener('click', () => downloadFirsts(true));

// Local days follow the phone's calendar, including short and long DST days.
const gardenEl = id => document.getElementById(id);
const localDay = date => localInput(date).slice(0,10);
const birthForm = gardenEl('birth-form');
const letterForm = gardenEl('letter-form');
const mailFields = letterForm.elements;
const familyNote = gardenEl('family-status');
const collection = gardenEl('milestones');
const reflection = gardenEl('reflect');
const mailAlert = gardenEl('mail-alert');
const welcome = todayDate.parentElement;
let garden, profile, gardenLoading, profileSaving, gardenRetry = 0;
let gardenStamp = '', medalStamp = '', mailStamp = '', seasonStamp = '', pathStamp = '';
let mailDirty = false, birthDirty = false;
let lastAwards, savedMoment;
const storyProgress = 'nursery-garden-progress';
let progress = readProgress();

function readProgress() {
  try {
    const stored = JSON.parse(familyPreference(storyProgress));
    if (stored?.generation === careGeneration && Array.isArray(stored.read) && Array.isArray(stored.delivered)) return stored;
  } catch { /* No saved progress. */ }
  return {generation:careGeneration, read:[], delivered:[]};
}

function keepProgress() {
  rememberFamily(storyProgress, JSON.stringify(progress));
}

function resetGarden() {
  garden = profile = lastAwards = savedMoment = null;
  medalsToShow.length=0;
  gardenStamp = medalStamp = mailStamp = seasonStamp = pathStamp = '';
  rememberFamily(storyProgress,'');
  progress = readProgress();
  mailAlert.onclick=null;
  gardenRetry=0;
  birthForm.reset();
  letterForm.reset();
  mailFields.slot.replaceChildren();
  birthDirty = mailDirty = false;
  for (const id of ['medals','path-list','letters','garden-plants','garden-lights','season-art']) gardenEl(id).replaceChildren();
  for (const id of ['mailbox','mail-alert','milestones','reflect','child-age']) gardenEl(id).hidden = true;
  setText(familyNote,'');
  setText(gardenEl('letter-count'),'');
  gardenEl('remove-letter').hidden = true;
  setFamilyControls();
}

function birthday() {
  if (!profile?.birth) return '';
  return String(profile.birth).replace(/^(....)(..)(..)$/, '$1-$2-$3');
}
const plural = (n,word) => n+' '+word+(n===1?'':'s');
function ageAt(date) {
  const start = birthday();
  if (!start || localDay(date) < start) return null;
  const [y,m,d] = start.split('-').map(Number);
  const end = Date.UTC(date.getFullYear(),date.getMonth(),date.getDate());
  let months = 12*(date.getFullYear()-y)+date.getMonth()+1-m;
  // A Jan 31 birthday reaches a month on the last day of February.
  const anniversary = n => Date.UTC(y,m-1+n,Math.min(d,new Date(Date.UTC(y,m+n,0)).getUTCDate()));
  if (anniversary(months)>end) months--;
  return {months, days:(end-anniversary(months))/86400000, total:(end-Date.UTC(y,m-1,d))/86400000};
}
function ageLabel(date) {
  const age = ageAt(date);
  if (!age) return '';
  if (!age.total) return 'First day here';
  const parts = [];
  if (age.months >= 12) parts.push(plural(Math.floor(age.months/12),'year'));
  if (age.months%12) parts.push(plural(age.months%12,'month'));
  if (age.days && age.months<12) parts.push(plural(age.days,'day'));
  return parts.join(', ')+' old';
}
function annotateAge(row) {
  const age = ageLabel(new Date(Number(row.dataset.epoch)*1000));
  setText(row.querySelector('.then-age'),age);
}

function setFamilyControls() {
  const ready = Boolean(profile && connected && state?.storageReady && !profileSaving && state?.familyVersion === profile.revision);
  for (const form of [birthForm,letterForm]) {
    for (const control of form.elements) control.disabled = !ready || (control===mailFields.when && mailFields.trigger.value!=='0');
  }
}

// Letter rows are [slot, id, when, trigger, text, from, to]. From and to are 0 for anyone, or an author.
// Older letters have no writer. When the profile's sender is one of the authors, they are that author's.
const letterFrom = row => row?.[5] || Math.max(0, familyNames.indexOf('Family'));
const letterTo = row => row?.[6] || 0;
const letterAuthor = row => familyNames[letterFrom(row)] || 'Family';
// A letter waiting for the person on this phone stays sealed in the editor until it arrives.
function sealed(row) {
  return Boolean(row && letterTo(row) && letterTo(row) === caregiver() && !progress.delivered.includes(row[1]));
}
function letterChoice(i) {
  const row = letterAt(i+1);
  const label = !row ? 'Empty' : sealed(row) ? 'Sealed for you' :
    [letterTo(row) ? 'For '+familyNames[letterTo(row)] : 'For everyone', dateFormat.format(new Date(row[2]*1000))].join(' · ');
  const option = new Option('Letter '+(i+1)+' · '+label, String(i+1));
  option.disabled = sealed(row);
  return option;
}
function displayProfile(data) {
  const pendingSlot = mailDirty && mailFields.slot.value;
  if (!profile) setText(familyNote,'');
  profile = data;
  if (!birthDirty) birthForm.elements.birth.value = birthday();
  birthForm.elements.birth.max = localDay(new Date());
  mailFields.slot.replaceChildren(...Array.from({length:8},(_,i) => letterChoice(i)));
  const me = caregiver();
  for (const option of mailFields.to.options) option.hidden = option.disabled = Boolean(me) && Number(option.value) === me;
  mailFields.slot.value = [...mailFields.slot.options].find(option=>!letterAt(option.value))?.value ||
    [...mailFields.slot.options].find(option=>!option.disabled)?.value || '';
  if (pendingSlot && !mailFields.slot.querySelector(`[value="${pendingSlot}"]`).disabled) mailFields.slot.value = pendingSlot;
  else loadLetter();
  for (const row of firstsList.children) annotateAge(row);
  setFamilyControls();
  drawGarden();
}

function letterAt(slot) {
  return profile?.letters.find(row=>row[0]===Number(slot));
}
function letterHint() {
  const reader = familyNames[Number(mailFields.to.value)];
  setText(mailFields.trigger.options[1], reader ? `After ${reader}’s next feed` : 'After the next feed');
  setText(mailFields.trigger.options[2], reader ? `After ${reader}’s next change` : 'After the next change');
  const scheduled = mailFields.trigger.value==='0';
  gardenEl('send-time').hidden = mailFields.when.disabled = !scheduled;
  const length = encoder.encode(mailFields.words.value.trim()).length;
  const invalid = length>400 ? 'Shorten this letter to 400 bytes.' : '';
  mailFields.words.setCustomValidity(invalid);
  setText(gardenEl('letter-count'),invalid || (length ? (400-length)+' bytes left.' : 'A few words from you can make a long night feel shorter.'));
}
// New letters go to the other parent by default.
function defaultRecipient() {
  return caregiver() ? 3 - caregiver() : 0;
}
function lettersForProfile() {
  if (!profile) return;
  mailStamp = '';
  renderMail();
  if (!mailDirty) displayProfile(profile);
}
function loadLetter() {
  const row = letterAt(mailFields.slot.value);
  mailFields.slot.dataset.current = mailFields.slot.value;
  mailFields.to.value = String(row ? letterTo(row) : defaultRecipient());
  if (mailFields.to.selectedOptions[0]?.disabled) mailFields.to.value = '0';
  mailFields.trigger.value = String(row?.[3] || 0);
  mailFields.words.value = row?.[4] || '';
  mailFields.when.value = localInput(row ? new Date(row[2]*1000) : new Date());
  gardenEl('remove-letter').hidden = !row;
  mailDirty = false;
  letterHint();
}
birthForm.addEventListener('input',()=>{birthDirty=true;});
letterForm.addEventListener('input',event=>{
  if (event.target===mailFields.slot) return;
  mailDirty = true;
  letterHint();
});
mailFields.slot.addEventListener('change',()=>{
  if (!mailDirty) return loadLetter();
  const next = mailFields.slot.value;
  mailFields.slot.value = mailFields.slot.dataset.current;
  confirmDiscard('Switch letters?', 'Unsaved changes to this letter will be lost.',()=>{
    mailFields.slot.value=next;
    loadLetter();
  });
});

async function writeProfile(fields) {
  if (!profile || profileSaving || !connected) return;
  const generation = careGeneration;
  const revision = profile.revision;
  profileSaving = true;
  setFamilyControls();
  setText(familyNote,'Saving…');
  try {
    await familyPost('/api/family',{...fields,revision,generation});
    const updated = await request('/api/family');
    if (generation!==careGeneration || updated.generation!==generation) return;
    state.familyVersion = updated.revision;
    if (fields.slot) mailDirty = false;
    else birthDirty = false;
    displayProfile(updated);
    setText(familyNote,fields.remove ? 'Letter removed.' : fields.slot ? 'Letter saved on the nursery device.' :
      fields.birth ? 'Baby’s birthday is saved.' : 'Birthday removed.');
  } catch (error) {
    if (generation!==careGeneration) return;
    setText(familyNote,error.fromDevice?error.message:'Could not confirm changes. Check the connection before trying again.');
    if (error.status===412) refresh();
  } finally {
    profileSaving=false;
    setFamilyControls();
  }
}
birthForm.addEventListener('submit',event=>{
  event.preventDefault();
  writeProfile({slot:0,birth:Number(birthForm.elements.birth.value.replaceAll('-',''))});
});
letterForm.addEventListener('submit', event=>{
  event.preventDefault();
  const text = mailFields.words.value.trim();
  if (!text) return setText(familyNote,'Write a message before saving.');
  if (!mailFields.slot.value) return setText(familyNote,'All eight letters are in use.');
  const trigger = Number(mailFields.trigger.value);
  const when = Math.floor((trigger ? Date.now() : new Date(mailFields.when.value).getTime())/1000);
  // Editing keeps the original writer. A new letter is signed by the person on this phone.
  const existing = letterAt(mailFields.slot.value);
  const from = existing ? letterFrom(existing) : caregiver();
  writeProfile({slot:mailFields.slot.value,when,trigger,text,from,to:Number(mailFields.to.value)});
});
gardenEl('remove-letter').addEventListener('click',()=>{
  const slot = mailFields.slot.value;
  confirmDiscard('Delete this letter?', 'The letter will be removed from the nursery device for both of you.',
    ()=>writeProfile({slot,remove:1}), 'Keep letter');
});

function openLetter(row) {
  const preview = !row;
  const text = preview ? mailFields.words.value.trim() : row[4];
  if (!text) return mailFields.words.focus();
  if (!preview) sendLightCue(4);
  const from = preview ? letterAt(mailFields.slot.value) ? letterFrom(letterAt(mailFields.slot.value)) : caregiver() : letterFrom(row);
  const author = familyNames[from] || 'Family';
  // The profile's signature belongs to the sender. A letter from the other parent signs with their name.
  const signature = author === 'Family' ? 'With love, always' : 'With love, '+author;
  showStory('letter',preview?'Preview · Nothing saved':'A letter from '+author,'For you',text,signature);
  signStory(from);
  if (!preview && !progress.read.includes(row[1])) {
    progress.read.push(row[1]);
    keepProgress();
    renderMail();
  }
}
gardenEl('preview-letter').addEventListener('click',()=>openLetter());
// A letter for one parent waits for that parent's next feed or change. Letters for everyone skip
// the phones of the person who wrote them.
function forThisPhone(row) {
  const me = caregiver();
  return (!letterTo(row) || letterTo(row) === me) && !(letterFrom(row) && letterFrom(row) === me);
}
function letterArrived([,id,when,trigger], to) {
  if (progress.delivered.includes(id)) return true;
  if (when > Date.now()/1000) return false;
  if (!trigger) return true;
  const latest = trigger===1 ? state.lastFeed : state.lastDiaper;
  const by = (trigger===1 ? state.feedDetails : state.diaperDetails)?.[2];
  return latest>=when && (!to || by===to);
}
function renderMail() {
  if (!profile) return;
  const arrived = profile.letters.filter(row=>letterArrived(row, letterTo(row)));
  const ready = arrived.filter(forThisPhone);
  const stamp = ready.map(row=>row[1]+':'+progress.read.includes(row[1])).join(',')+'-'+profile.revision+'-'+caregiver();
  if (mailStamp===stamp) return;
  mailStamp=stamp;
  progress.delivered = arrived.map(row=>row[1]);
  progress.read = progress.read.filter(id=>progress.delivered.includes(id));
  keepProgress();
  const unread = ready.filter(row=>!progress.read.includes(row[1]));
  mailAlert.hidden = !unread.length;
  mailAlert.onclick = ()=>openLetter(unread[0]);
  if (unread.length) setText(mailAlert.lastElementChild, 'A letter from '+letterAuthor(unread[0]));
  gardenEl('mailbox').hidden = !ready.length;
  gardenEl('letters').replaceChildren(...ready.map(row=>{
    const button = document.createElement('button');
    button.type='button';
    button.className='text-button';
    button.append(journalIcon('letter','icon'), 'From '+letterAuthor(row)+(progress.read.includes(row[1])?'':' · New'));
    button.onclick=()=>openLetter(row);
    return button;
  }));
}
setFamilyControls();
async function syncGarden(now,generation) {
  const at = hour => new Date(now.getFullYear(),now.getMonth(),now.getDate(),hour).getTime()/1000;
  const sync = midnight => request('/api/garden',{method:'POST',headers:{'X-Nursery-Client':'1'},
    body:new URLSearchParams({start:at(0),end:at(24),night:at(5),generation,midnight})},15000);
  let data=await sync(0);
  const midnight=data.feedTimes?.find(epoch=>new Date(epoch*1000).getHours()<5);
  if (midnight && generation===careGeneration) data=await sync(midnight);
  delete data.feedTimes;
  return data;
}

async function renderGarden(now) {
  setFamilyControls();
  if (!connected || !state.storageReady || !Number.isInteger(state.familyVersion)) return;
  renderMail();
  const day = localDay(now);
  const stamp = [day,state.historyVersion,welcome.dataset.sky,now.getTimezoneOffset()].join('/');
  const conflict=profile && profile.revision!==state.familyVersion && (mailDirty || birthDirty);
  if (conflict) setText(familyNote,'Settings changed elsewhere. Copy your draft and reload before saving.');
  if (gardenLoading || profileSaving || Date.now()<gardenRetry) return;
  const generation = careGeneration;
  gardenLoading = true;
  try {
    if (!conflict && profile?.revision !== state.familyVersion) {
      const data = await request('/api/family');
      if (profileSaving || generation!==careGeneration || data.generation!==generation || data.revision!==state.familyVersion) return;
      if (profile && (mailDirty || birthDirty)) {
        setText(familyNote,'Settings changed elsewhere. Copy your draft and reload before saving.');
      } else displayProfile(data);
    }
    if (gardenStamp !== stamp) {
      const data = await syncGarden(now,generation);
      if (generation!==careGeneration || data.generation!==generation || data.version!==state.historyVersion) return;
      garden = data;
      gardenStamp = stamp;
      drawGarden();
    }
  } catch {
    gardenRetry = Date.now()+15000;
    if (!profile) setText(familyNote,'Waiting for the nursery device…');
  } finally { gardenLoading=false; }
}

// All SVG fragments below are fixed artwork and numeric coordinates.
function paintGroup(id, count, make) {
  gardenEl(id).innerHTML = Array.from({length:Math.min(count,28)},(_,i)=>make(i)).join('');
}
function specialDay(date,age) {
  const month=date.getMonth()+1, day=date.getDate();
  if (age && !age.days && age.months) return age.months%12 ? plural(age.months,'month')+' today!' : 'Happy birthday, Baby';
  const family=familyDay(date);
  if (family) return family;
  if (month===12 && day===25) return 'Merry Christmas, Baby';
  if (month===2 && day===14) return 'A little Valentine';
  // Gregorian Easter, Sunday following the paschal full moon.
  const y=date.getFullYear(), a=y%19, b=Math.floor(y/100), c=y%100;
  const h=(19*a+b-Math.floor(b/4)-Math.floor((b-Math.floor((b+8)/25)+1)/3)+15)%30;
  const l=(32+2*(b%4)+2*Math.floor(c/4)-h-c%4)%7;
  const n=h+l-7*Math.floor((a+11*h+22*l)/451)+114;
  return month===Math.floor(n/31) && day===n%31+1 ? 'Happy Easter, Baby' : '';
}
function drawGarden() {
  const date=new Date(), age=ageAt(date), special=specialDay(date,age);
  birthForm.elements.birth.max=localDay(date);
  const label=gardenEl('child-age');
  label.hidden=!special && !age;
  setText(label,special || ageLabel(date));
  renderMail();
  if (!garden) return;
  const night=['evening','night'].includes(welcome.dataset.sky);
  const month=date.getMonth();
  const season=localDay(date)+'/'+special;
  if (seasonStamp!==season) {
    seasonStamp=season;
    paintGroup('season-art',special?6:month===11||month<2?12:month>=8?4:0,i=>{
      const x=48+i*47%125,y=12+i*31%80;
      if (special) return '<use href="#spark" x="'+x+'" y="'+y+'" fill="#fff1b9"/>';
      if (month>=8 && month<11) return '<path transform="translate('+x+' '+y+') rotate('+i*43+')" fill="#f9ad7b" d="M0 0Q-9-7 1-12Q6-5 0 0"/>';
      return '<circle cx="'+x+'" cy="'+y+'" r="1.6" fill="#fff" opacity=".75"/>';
    });
  }
  // A flower each: Dad's feeds bloom as buttercups and their changes bring sky-blue
  // butterflies, spread evenly through the garden.
  const second=(counts,i,total)=>{
    const shown=Math.min(total,28), share=Math.round(shown*(counts?.[2]||0)/Math.max(1,total));
    return Math.floor((i+1)*share/shown)>Math.floor(i*share/shown);
  };
  paintGroup('garden-plants',garden.feeds,i=>{
    const x=155-(i*49)%116,y=182+(i*13)%28;
    const bloom=second(garden.feedsBy,i,garden.feeds)?'<use href="#buttercup" transform="scale('+(i%2?.2:.24)+')"/>':
      '<use href="#blossom" transform="scale('+(i%2?.17:.21)+')"/>';
    return '<g transform="translate('+x+' '+y+')"><path d="M0 32Q-3 16 0 0m0 18q15-13 10-4Z" stroke="#96c8ab" fill="#98c5a3"/>'+bloom+'</g>';
  });
  paintGroup('garden-lights',garden.diapers,i=>{
    let x=54+i*53%115,y=83+i*31%67;
    if (x>65 && x<135) y=23+i*19%68;
    const sky=second(garden.diapersBy,i,garden.diapers);
    return '<g transform="translate('+x+' '+y+')"><g class="wings" style="animation-delay:'+(-i*.7)+'s">'+(night?
      '<circle r="8" fill="'+(sky?'#bfe3ff':'#ffd77a')+'" opacity=".24"/><circle r="2.6" fill="'+(sky?'#eef8ff':'#fff8c0')+'"/>':
      '<path fill="'+(sky?'#bfe3ff':'#ffd4bc')+'" d="M0 0C-13-18-12-1-5-1Q-7 7 0 1Q7 7 5-1C12-1 13-18 0 0"/><path stroke="#824561" d="M0-4V3"/>')+'</g></g>';
  });
  reflection.hidden=false;
  setText(reflection.querySelector('span'),night?'Goodnight garden':'Today’s garden');
  drawMedals();
  drawPath();
  gardenLights(age,date);
}
let hopTimer, hops=0;
gardenEl('clover').onclick=()=>{
  clearTimeout(hopTimer);
  welcome.classList.remove('hop','leap');
  void welcome.offsetWidth;
  welcome.classList.add(++hops>=3?'leap':'hop');
  hopTimer=setTimeout(()=>{welcome.classList.remove('hop','leap');hops=0;},1400);
};
reflection.onclick=()=>{
  if (!garden) return;
  const {feeds,diapers,memories}=garden;
  const art=welcome.querySelector('.meadow').cloneNode(true);
  art.querySelector('#clover-kiss').remove();
  for(const node of art.querySelectorAll('[id]')) node.removeAttribute('id');
  art.setAttribute('class','dream');
  art.setAttribute('data-sky','night');
  art.querySelectorAll('.wings').forEach(node=>node.innerHTML='<circle r="7" fill="#ffefa5" opacity=".25"/><circle r="2.4" fill="#ffefa5"/>');
  story.querySelector('.dream')?.remove();
  story.querySelector('.prize').prepend(art);
  const [title,words]=gardenCopy(garden);
  // Who did what today, when both parents helped.
  const shares=[1,2].map(who=>(garden.feedsBy?.[who]||0)+(garden.diapersBy?.[who]||0));
  showStory('reflection',dashboardDate.format(new Date()),title,words,
    [plural(feeds,'feed'),plural(diapers,'change'),memories?plural(memories,'First'):'',
      ...(shares[0]&&shares[1]?[familyNames[1]+' '+shares[0],familyNames[2]+' '+shares[1]]:[])].filter(Boolean).join(' · '));
};
// Same permanent slot order as Garden::Medal. Display order follows the earned dates.
const medalCatalog=[
  ['Midnight Club','moon','A feed between midnight and five. Just you, Baby and the moon.'],
  ['First Chapter','flower','The first memory in Baby’s book. One day you can read it to them.'],
  ['Little Sommelier','milk','Baby’s first recorded bottle. A little moment in your arms.'],
  ['Double Trouble','both','Wet and dirty, all in one. Clover brought a raincoat.'],
  ['Love One Hundred Times','heart','A hundred little acts of care, written down one by one.'],
  ['At Your Table','feed','The first feed in the journal. A quiet beginning.'],
  ['Fresh as a Daisy','diaper','The first change in the journal. A fresh start for Baby.'],
  ['A Table for Two','nurse','Twenty-five feeds. Twenty-five pauses in the day for Baby.'],
  ['Fifty Fresh Starts','drop','Fifty changes, down to the very last little snap.'],
  ['In Both Our Voices','letter','Mom and Dad have each written a memory for Baby.'],
  ['A Little Library','archive','Ten memories tucked between the covers of the book.'],
  ['A Meadow of Care','flower','Two hundred and fifty feeds and changes. A whole meadow of little moments.'],
  ['A Sky Full of Stars','star','Five hundred acts of care. Imagine a star for every one.'],
  ['Tag Team','moon','Mom and Dad both fed Baby between midnight and five. A night shared.'],
  ['Night Owls','star','Seven nights shared between you. The moon knows you both by name.']
];
const birthdays=[
  [0,'A Week of Baby','calendar','Seven mornings since the day you met.'],
  [1,'One Little Month','star','A whole month of getting to know Baby.'],
  [3,'A Season Together','flower','Three months of discovering each other.'],
  [6,'Halfway Around the Sun','moon','Six months. Half a trip around the sun together.'],
  [12,'Baby’s First Birthday','heart','One whole year since the day you met. Happy birthday, Baby.']
];
// The local midnight a birthday medal arrives: a week after birth, then whole months.
function medalDay(months) {
  const [y,m,d]=birthday().split('-').map(Number);
  return new Date(y,m-1+months,months?Math.min(d,new Date(y,m+months,0).getDate()):d+7);
}
function earnedMedals(data,now=new Date()) {
  const earned=[];
  for (const [slot,medal] of medalCatalog.entries()) {
    const epoch=data.medals?.[slot];
    if (epoch) earned.push([...medal,epoch]);
  }
  if (birthday()) {
    for (const [months,...medal] of birthdays) {
      const day=medalDay(months);
      if (day<=now) earned.push([...medal,day.getTime()/1000]);
    }
  }
  return earned.sort((a,b)=>b[3]-a[3]);
}
// Counted medals: [slot, goal, garden count, unit, the care that moves it].
// A series waits its turn, so 250 appears once 100 is earned.
const medalGoals=[
  [7,25,'allFeeds','feeds','feed'],
  [8,50,'allChanges','changes','diaper'],
  [4,100,'entries','feeds and changes','feed diaper'],
  [11,250,'entries','feeds and changes','feed diaper'],
  [12,500,'entries','feeds and changes','feed diaper'],
  [10,10,'firsts','memories','first'],
  [14,7,'sharedNights','nights shared','']
];
// The medals still ahead, closest first.
function pathAhead(data,now=new Date()) {
  const steps=[], series=new Set();
  for (const [slot,need,count,unit,kinds] of medalGoals) {
    const have=Math.max(0,data[count]||0);
    if (data.medals?.[slot] || series.has(count) || have>=need) continue;
    series.add(count);
    const [name,icon]=medalCatalog[slot];
    steps.push({name,icon,have,need,kinds,caption:`${have} of ${need} ${unit}`});
  }
  if (birthday()) {
    const [y,m,d]=birthday().split('-').map(Number);
    const born=new Date(y,m-1,d), today=new Date(now.getFullYear(),now.getMonth(),now.getDate());
    const next=birthdays.find(([months])=>medalDay(months)>now);
    if (next) {
      const [months,name,icon]=next, day=medalDay(months);
      const need=Math.round((day-born)/864e5), left=Math.round((day-today)/864e5);
      steps.push({name,icon,have:Math.max(0,need-left),need,kinds:'',
        caption:left===1?'Tomorrow':plural(left,'day')+' to go'});
    }
  }
  return steps.sort((a,b)=>b.have/b.need-a.have/a.need);
}
// The counted medal a new feed or change moves closest to. The garden may not count it yet.
function nextStep(kind) {
  if (!garden || !['feed','diaper'].includes(kind)) return null;
  const data={...garden};
  if (garden.version!==state.historyVersion) {
    const count=kind==='feed'?'allFeeds':'allChanges';
    data[count]=(data[count]||0)+1;
    data.entries=(data.entries||0)+1;
  }
  return pathAhead(data).find(step=>step.kinds.includes(kind)) || null;
}
function pathRow(step) {
  const row=document.createElement('li');
  const name=document.createElement('strong');
  name.textContent=step.name;
  const caption=document.createElement('small');
  caption.textContent=step.caption;
  row.append(journalIcon(step.icon,'icon'),name,pathBar(step.have/step.need),caption);
  return row;
}
function pathBar(fraction,from=0) {
  const bar=document.createElement('span');
  bar.className='path-bar';
  bar.setAttribute('aria-hidden','true');
  bar.style.setProperty('--from',from);
  bar.style.setProperty('--progress',Math.min(1,fraction));
  return bar;
}
function drawPath() {
  const steps=pathAhead(garden).slice(0,3);
  const stamp=steps.map(step=>step.name+step.caption).join('/');
  collection.hidden=!lastAwards?.length && !steps.length;
  if (stamp===pathStamp) return;
  pathStamp=stamp;
  gardenEl('path-ahead').hidden=!steps.length;
  gardenEl('path-list').replaceChildren(...steps.map(pathRow));
}
// After a save, the bar moves one step toward the next medal.
function showPath(kind) {
  const path=gardenEl('award-path'), step=nextStep(kind);
  path.hidden=!step;
  if (!step) return;
  setText(path.querySelector('strong'),step.name);
  setText(path.querySelector('small'),step.caption);
  path.querySelector('.path-bar').replaceWith(pathBar(step.have/step.need,Math.max(0,step.have-1)/step.need));
}
function medalDate(epoch) {
  return epoch ? memoryDate.format(new Date(epoch*1000)) : 'Date unknown';
}
function presentMedal([name,icon,meaning,epoch], replay) {
  story.querySelector('.coin').replaceChildren(journalIcon(icon,'emblem'));
  const age=epoch && ageLabel(new Date(epoch*1000));
  showStory('medal',replay?'Baby’s medals':'A new medal',name,meaning,
    [medalDate(epoch),age].filter(Boolean).join(' · '),replay);
  if (medalsToShow.length) setText(story.querySelector('button'),'Next medal');
}

function drawMedals() {
  const earned=earnedMedals(garden);
  const names=earned.map(item=>item[0]);
  const stamp=earned.map(item=>item[0]+item[3]).join('/');
  const newOnes=names.filter(name=>lastAwards && !lastAwards.includes(name));
  lastAwards=names;
  if (newOnes.length && savedMoment && story.open && story.dataset.kind===savedMoment) {
    const notice=gardenEl('medal-earned');
    setText(notice,'✦  '+newOnes.join('  ·  '));
    notice.hidden=false;
    gardenEl('award-path').hidden=true;
    medalsToShow.push(...earned.filter(([name])=>newOnes.includes(name)));
    setText(story.querySelector('button'),newOnes.length===1?'See your medal':'See your medals');
    savedMoment=null;
  }
  if (stamp===medalStamp) return;
  medalStamp=stamp;
  gardenEl('medal-count').textContent=earned.length?plural(earned.length,'medal'):'None yet';
  gardenEl('medals-help').hidden=!earned.length;
  if (earned.length) bookDownloads.hidden=false;
  gardenEl('medals').replaceChildren(...earned.map(award=>{
    const [name,icon,,epoch]=award;
    const button=document.createElement('button');
    button.type='button';
    const when=document.createElement('small');
    when.textContent=medalDate(epoch);
    button.append(journalIcon(icon,'icon'),name,when);
    button.onclick=()=>presentMedal(award,true);
    return button;
  }));
}
function fillBottle() {
  const line=gardenEl('bottle-line');
  line.hidden=quantityField.hidden || selectedSubtype()<2;
  gardenEl('milk-level').style.width=Math.min(100,Math.max(0,Number(entryQuantity.value)*12.5))+'%';
}
entryQuantity.addEventListener('input',fillBottle);
const sounds=gardenEl('sounds');
sounds.checked=familyPreference('nursery-chime')==='on';
let synth;
function prepareChime() {
  if (!sounds.checked || !window.AudioContext) return;
  try {
    synth ||= new AudioContext();
    if (synth.state==='suspended') synth.resume().catch(()=>{});
  } catch { /* Audio is optional. */ }
}
document.addEventListener('pointerdown',prepareChime,{passive:true});
sounds.onchange=()=>{
  rememberFamily('nursery-chime',sounds.checked?'on':'off');
  prepareChime();
  chime();
};
let playing=[];
// A song is [[note, beats], ...] with notes such as "E5", "F#4" or "rest".
function pitch(name) {
  const [,letter,accidental,octave]=/^([A-G])([#b]?)(\d)$/.exec(name);
  const step={C:-9,D:-7,E:-5,F:-4,G:-2,A:0,B:2}[letter]+(accidental==='#')-(accidental==='b');
  return 440*2**((Number(octave)-4)+step/12);
}
function hush() {
  for (const note of playing) try { note.stop(); } catch { /* Already stopped. */ }
  playing=[];
}
function chime(song) {
  if (!sounds.checked || !synth) return;
  hush();
  let t=synth.currentTime;
  const notes=song?.length ? song.map(([name,beats])=>{
    const start=t;
    t+=beats*.42;
    return name==='rest' ? null : [pitch(name),start,Math.max(.5,beats*.42+.35)];
  }).filter(Boolean) : [523.25,659.25,783.99].map((tone,i)=>[tone,t+.14*i,.85]);
  for (const [tone,start,length] of notes) {
    const note=synth.createOscillator(), env=synth.createGain();
    note.frequency.value=tone;
    env.gain.setValueAtTime(0,start);
    env.gain.linearRampToValueAtTime(.034,start+.035);
    env.gain.exponentialRampToValueAtTime(.0001,start+length);
    note.connect(env).connect(synth.destination);
    note.start(start);
    note.stop(start+length+.02);
    playing.push(note);
  }
}
for (const scene of [story,dedication]) scene.addEventListener('close',hush);

// Status tuple: revision, master %, mode, flags, start, end, quiet %, local minute.
const lightUI=Object.fromEntries('level mode events timer quiet visitor from until night preview test off soft state note help schedule value'.split(' ').map(k=>[k,gardenEl('light-'+k)]));
const lightForm=gardenEl('lights-form');
const lightFlags=['events','timer','quiet','visitor'];
const lightLabels=[
  'Each flower drifts in and out at its own pace.',
  'A slow, fourteen-second breath together.',
  'The light travels gently from side to side.',
  'Two steady points of warm light.',
  'Dark between events. Preview plays a single bloom.'
];
const wallSeconds=()=>{ const t=new Date(); return t.getHours()*3600+t.getMinutes()*60+t.getSeconds(); };
const hhmm=n=>[Math.floor(n/60),n%60].map(v=>String(v).padStart(2,'0')).join(':');
let lightRevision,writingLight=false,lightPending,lightEditing=false,lightSync=0,lightMessageTimer,visitorTimeout;
function clearLightDraft(){
  clearTimeout(visitorTimeout);
  lightPending=lightRevision=undefined;
  lightEditing=false;
  lightSync=0;
  lightNote('');
}
function lightNote(message,ms=0){
  clearTimeout(lightMessageTimer);
  setText(lightUI.note,message);
  if(ms) lightMessageTimer=setTimeout(()=>setText(lightUI.note,''),ms);
}
function readLightControls(){
  const l=lightUI;
  return {level:+l.level.value,mode:l.mode.selectedIndex,
    flags:lightFlags.reduce((v,k,i)=>v+(l[k].checked?1<<i:0),0),
    start:l.from.valueAsNumber/60000,end:l.until.valueAsNumber/60000,night:+l.night.value};
}
function showLightControls(){
  const l=lightUI, c=readLightControls();
  const m=Math.floor(wallSeconds()/60);
  const quiet=l.quiet.checked && (c.start<c.end?m>=c.start&&m<c.end:m>=c.start||m<c.end);
  const cap=quiet?Math.min(c.level,c.night):c.level;
  const card=lightForm.querySelector('.firefly-card');
  card.style.setProperty('--shine',cap?Math.pow(cap/100,.34):0);
  card.dataset.mode=c.mode;
  setText(l.state,!connected?'Disconnected':!state?.lights?'Waiting for the board':!c.level?'Both flowers are off':
    quiet?'Quiet hours · '+(cap?cap+'% limit':'lights off'):l.mode.options[c.mode].text);
  setText(l.value,c.level+'%');
  setText(gardenEl('night-value'),c.night+'%');
  setText(l.help,lightLabels[c.mode]);
  l.schedule.hidden=!l.quiet.checked;
  l.test.disabled=l.preview.disabled=!cap || lightEditing || writingLight;
}
function renderLights(){
  const data=state?.lights;
  lightForm.querySelector('fieldset').disabled=!connected || !data || !state.storageReady;
  if(!connected || !data){showLightControls();return;}
  const [rev,level,mode,flags,start,end,night]=data;
  if(rev!==lightRevision && !lightEditing && !writingLight){
    lightRevision=rev;
    lightUI.level.value=level;
    lightUI.mode.selectedIndex=mode;
    lightUI.from.value=hhmm(start);
    lightUI.until.value=hhmm(end);
    lightUI.night.value=night;
    lightFlags.forEach((k,i)=>lightUI[k].checked=!!(flags&(1<<i)));
  }
  showLightControls();
  if(level && (flags&4) && !writingLight && !document.hidden && Date.now()>=lightSync){
    const generation=careGeneration;
    lightSync=Date.now()+600000;
    familyPost('/api/lights',{action:'clock',seconds:wallSeconds(),generation}).then(data=>{
      if(state?.lights?.[0]===rev && generation===careGeneration) {
        state.lights[7]=data.lights[7];
        if (garden) gardenLights(ageAt(new Date()),new Date());
      }
    }).catch(()=>{lightSync=Date.now()+15000;});
  }
}
async function writeLights(){
  if(writingLight || !lightPending) return;
  const config=lightPending,generation=careGeneration;
  lightPending=undefined;
  writingLight=true;
  showLightControls();
  lightNote('Saving on the nursery device…');
  try{
    const result=await familyPost('/api/lights',{action:'save',...config,revision:lightRevision,generation,seconds:wallSeconds()});
    if(generation!==careGeneration)return;
    writeVersion++;
    state.lights=result.lights;
    lightRevision=result.lights[0];
    lightSync=Date.now()+600000;
    if(!lightPending && !lightEditing) lightNote('Saved for both phones.',2400);
  }catch(error){
    if(generation!==careGeneration)return;
    lightPending=lightRevision=undefined;
    lightEditing=false;
    lightNote(error.fromDevice?error.message:'Could not confirm the change. Check the connection and try again.');
    refresh();
  }finally{
    writingLight=false;
    renderLights();
    if(lightPending)writeLights();
  }
}
function saveLightControls(){
  const c=readLightControls();
  if(!Number.isFinite(c.start)||!Number.isFinite(c.end)||((c.flags&4)&&c.start===c.end)){
    if(c.level && (c.flags&4)){
      lightNote('Choose two different times for quiet hours.');
      return;
    }
    c.start=state.lights[4];c.end=state.lights[5];
    lightUI.from.value=hhmm(c.start);lightUI.until.value=hhmm(c.end);
  }
  lightEditing=false;
  lightPending=c;
  showLightControls();
  writeLights();
}
lightForm.onsubmit=e=>e.preventDefault();
lightForm.oninput=()=>{ lightEditing=true;showLightControls(); };
settingsDialog.addEventListener('close',()=>{
  if(lightEditing){lightEditing=false;lightRevision=undefined;renderLights();}
});
lightForm.onchange=saveLightControls;
lightUI.off.onclick=()=>{lightUI.level.value=0;saveLightControls();};
lightUI.soft.onclick=()=>{lightUI.level.value=8;saveLightControls();};
async function sendLightCue(id){
  const data=state?.lights;
  if(!connected || !data?.[1] || (id<10 && !(data[3]&(id===9?8:1)))) return;
  try{
    const result=await familyPost('/api/lights',{action:'cue',id,generation:careGeneration});
    if(id>=10) lightNote(!result.played?'The flowers are off. Check your quiet hours.':
      id===10?'Left flower first, then right.':'Previewing the glow on the device.',6500);
    return result.played;
  }catch{
    if(id>=10) lightNote('The device didn’t confirm the preview. Try again.');
  }
}
lightUI.test.onclick=()=>sendLightCue(10);
lightUI.preview.onclick=()=>sendLightCue(11);
function gardenLights(age,date){
  const data=state?.lights;
  if(!connected || !data?.[1] || document.hidden || viewPanels.today.hidden || document.querySelector('dialog[open]'))return;
  const [,,,flags,start,end,,minute]=data;
  if((flags&4)&&(minute<0 || (start<end?minute>=start&&minute<end:minute>=start||minute<end)))return;
  const day=localDay(date);
  if((flags&1)&&age?.months && !age.days && progress.birthday!==day){
    progress.birthday=day;keepProgress();sendLightCue(8);return;
  }
  if(!(flags&8)||reducedMotion.matches || progress.visit===day || Math.random()>.14)return;
  clearTimeout(visitorTimeout);
  visitorTimeout=setTimeout(()=>{
    if(document.hidden || viewPanels.today.hidden || document.querySelector('dialog[open]') ||
      !state?.lights?.[1] || !(state.lights[3]&8) || reducedMotion.matches)return;
    progress.visit=day;keepProgress();
    const spark=document.createElement('i');
    spark.id='visitor-spark';spark.setAttribute('aria-hidden','true');
    welcome.append(spark);
    visitorTimeout=setTimeout(()=>{
      spark.remove();
      if(!document.hidden && !viewPanels.today.hidden)sendLightCue(9);
    },3000);
  },8500);
}

// Keepsakes: hearts, the handoff after time away, one line a day, on this day, monthly chapters,
// growth and signatures. Family words only enter text nodes. Signatures are checked path data.
const keepsakeEl = id => document.getElementById(id);
const dayNumber = date => date.getFullYear()*10000+(date.getMonth()+1)*100+date.getDate();
const dayFromNumber = n => new Date(Math.floor(n/10000),Math.floor(n/100)%100-1,n%100);
const shortDate = new Intl.DateTimeFormat(undefined,{month:'short',day:'numeric'});
const otherParent = () => caregiver() ? 3-caregiver() : 0;
const signatureData = /^[MLQCZmlqcz0-9 .,-]*$/;
const gramsPerOunce = 28.349523125;
let keepsakes, keepsakesLoading = false, keepsakesRetry = 0;
let firstsCache, firstsCaching = false;
let awayVisit, visitSavedAt = 0;

// Family words from extras.json join the rotations. Dates and the lullaby are read where they are used.
for (const [group,lines] of Object.entries(extras.words || {})) {
  if (group==='garden') for (const pool of ['mixed','feeds','diapers','quiet']) gardenWords[pool].push(...lines);
  else if (group==='first') extraTitles.first += '|'+lines.join('|');
  else extraLines[group].push(...lines);
}
function familyDay(date) {
  const day = localDay(date);
  const match = extras.dates?.find(entry=>entry.date.slice(-5)===day.slice(5));
  if (!match) return '';
  const years = match.date.length>5 ? date.getFullYear()-Number(match.date.slice(0,4)) : 0;
  return years>0 ? match.title+' · '+plural(years,'year') : match.title;
}

function resetKeepsakes() {
  keepsakes = firstsCache = awayVisit = undefined;
  keepsakesRetry = 0;
  daysLoaded = undefined;
  for (const id of ['away-card','hearts-card','on-this-day','line-form','chapter-open','growth-chart']) keepsakeEl(id).hidden = true;
  for (const id of ['away-card','hearts-card','on-this-day']) delete keepsakeEl(id).dataset.stamp;
  for (const id of ['days-list','growth-list']) keepsakeEl(id).replaceChildren();
  growthStamp = '';
  bookPhotos = [];
  updatePhotoNote();
  clearGrowthForm();
}

// The care journal's last week and the same day in each of the past twelve months.
function keepsakeDays(now) {
  const days = [dayNumber(now), dayNumber(new Date(now.getFullYear(),now.getMonth(),now.getDate()-7))];
  for (let n = 1; n<=12; n++) {
    const length = new Date(now.getFullYear(),now.getMonth()-n+1,0).getDate();
    days.push(dayNumber(new Date(now.getFullYear(),now.getMonth()-n,Math.min(now.getDate(),length))));
  }
  return [...new Set(days)].filter(day=>day>=20240101);
}

async function loadKeepsakes(now) {
  const generation = careGeneration, version = state.keepsakeVersion, day = dayNumber(now);
  keepsakesLoading = true;
  try {
    // One request at a time keeps the board responsive.
    const {hearts} = await request('/api/hearts');
    const {lines} = await request('/api/lines?days='+keepsakeDays(now).join(','));
    const {growth} = await request('/api/growth');
    const {signatures} = await request('/api/signatures');
    if (generation!==careGeneration) return;
    keepsakes = {version, day, generation, hearts, lines, growth,
      signatures:signatures.map(path=>signatureData.test(path) ? path : '')};
    showSavedSignature();
  } catch {
    keepsakesRetry = Date.now()+15000;
  } finally {
    keepsakesLoading = false;
  }
  if (keepsakes) renderKeepsakes(new Date());
}

async function allFirsts(generation) {
  const rows = [];
  let before = 0;
  do {
    const page = await request(`/api/firsts?before=${before}`);
    if (generation!==careGeneration) throw new Error('Reset');
    if (page.before+page.firsts.length!==(before || page.count) || (page.before && !page.firsts.length)) throw new Error('Incomplete book');
    rows.push(...page.firsts);
    before = page.before;
  } while (before);
  return rows.reverse();
}

async function cacheFirsts(count) {
  firstsCaching = true;
  const generation = careGeneration;
  try {
    const rows = count ? await allFirsts(generation) : [];
    if (generation===careGeneration) firstsCache = {count, rows};
  } catch { /* Try again with the next garden update. */ }
  finally { firstsCaching = false; }
}

function renderKeepsakes(now) {
  if (!connected || !state?.storageReady || !Number.isInteger(state.keepsakeVersion)) return;
  if (!keepsakesLoading && Date.now()>=keepsakesRetry && (keepsakes?.version!==state.keepsakeVersion ||
      keepsakes.day!==dayNumber(now) || keepsakes.generation!==careGeneration)) loadKeepsakes(now);
  if (!keepsakes) return;
  if (garden && Number.isInteger(garden.firsts) && firstsCache?.count!==garden.firsts && !firstsCaching)
    cacheFirsts(garden.firsts).then(()=>renderOnThisDay(new Date()));
  renderHeartsCard();
  renderLineCard(now);
  renderOnThisDay(now);
  renderChapterButton(now);
  checkAway(now);
  paintHearts();
  if (!viewPanels.firsts.hidden) {
    renderGrowth();
    if (ourDays.open && daysLoaded?.version!==keepsakes.version) loadDays(daysLoaded?.windows || 1);
  }
}

function listItem(...parts) {
  const item = document.createElement('li');
  item.append(...parts);
  return item;
}
function quoteLine(author, text, label = familyNames[author]) {
  const row = document.createElement('p');
  const name = document.createElement('small');
  name.textContent = label;
  const words = document.createElement('span');
  words.className = 'family-note';
  words.textContent = text;
  row.append(name, words);
  return row;
}

// Hearts -----------------------------------------------------------------------------------
// A heart is [kind, id, from, epoch, at]: kind 0 is a feed, 1 a change and 2 a First.
const heartsOn = (kind, id) => keepsakes?.hearts.filter(heart=>heart[0]===kind && heart[1]===id) || [];
function heartButton(kind, id, who, epoch) {
  const me = caregiver();
  if (!me || !who || who===me || !id) return null;
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'text-button heart-button';
  button.dataset.heart = [kind,id,epoch,who].join(':');
  button.append(journalIcon('heart','icon'), document.createElement('span'));
  updateHeartButton(button);
  button.addEventListener('click', async () => {
    if (button.getAttribute('aria-disabled')==='true') return;
    const remove = button.getAttribute('aria-pressed')==='true';
    button.setAttribute('aria-disabled','true');
    if (await sendHearts([[kind,id,epoch]], remove) && !remove)
      celebrateCare('heart', familyNames[who]+' will see it next time.');
    button.removeAttribute('aria-disabled');
  });
  return button;
}
function updateHeartButton(button) {
  const [kind,id,,who] = button.dataset.heart.split(':').map(Number);
  const sent = heartsOn(kind,id).some(heart=>heart[2]===caregiver());
  button.setAttribute('aria-pressed', String(sent));
  button.disabled = !keepsakes || !connected;
  setText(button.lastChild, sent ? 'Heart sent' : 'Send '+familyNames[who]+' a heart');
}
async function sendHearts(targets, remove = false) {
  const me = caregiver(), generation = careGeneration;
  if (!me || !keepsakes || !connected) return false;
  const at = Math.floor(Date.now()/1000);
  try {
    for (const [kind,id,epoch] of targets) {
      await familyPost('/api/hearts', {kind,id,from:me,epoch,at,generation,...(remove ? {remove:1} : {})});
      if (generation!==careGeneration) return false;
      keepsakes.hearts = keepsakes.hearts.filter(heart=>!(heart[0]===kind && heart[1]===id && heart[2]===me));
      if (!remove) keepsakes.hearts.push([kind,id,me,epoch,at]);
    }
    return true;
  } catch (error) {
    if (error.status===412) refresh();
    return false;
  } finally {
    paintHearts();
  }
}
function paintHearts() {
  for (const row of document.querySelectorAll('#timeline>li[data-id],#recent-care-list>li[data-id],#firsts-list>li[data-id]')) {
    const kind = row.parentElement===firstsList ? 2 : row.classList.contains('feed') ? 0 : 1;
    const from = heartsOn(kind, Number(row.dataset.id)).map(heart=>familyNames[heart[2]]);
    const host = kind===2 ? row.querySelector('.feedback') : row.querySelector('.event-copy strong');
    let mark = host?.querySelector('.heart-mark');
    if (!from.length) mark?.remove();
    else if (host) {
      if (!mark) {
        mark = document.createElement('span');
        mark.className = 'heart-mark';
        host.append(mark);
      }
      const label = 'A heart from '+from.join(' and ');
      if (mark.title!==label) {
        const words = document.createElement('span');
        words.className = 'sr-only';
        words.textContent = label;
        mark.title = label;
        mark.replaceChildren(journalIcon('heart','icon'), words);
      }
    }
    for (const button of row.querySelectorAll('[data-heart]')) updateHeartButton(button);
  }
  const away = keepsakeEl('away-heart');
  if (awayVisit?.rows) away.hidden = awayVisit.rows.every(row=>heartsOn(row[2],row[0]).some(heart=>heart[2]===caregiver()));
}

const heartsSeenKey = () => 'nursery-hearts-seen-'+caregiver();
function heartTarget(kind, epoch) {
  const date = new Date(epoch*1000);
  if (kind===2) return 'For your First from '+memoryDate.format(date);
  const when = (date.toDateString()===new Date().toDateString() ? timeFormat : dateFormat).format(date);
  return `For your ${kind ? 'change' : 'feed'} at ${when}`;
}
function renderHeartsCard() {
  const card = keepsakeEl('hearts-card'), me = caregiver(), other = otherParent();
  const seen = Number(familyPreference(heartsSeenKey())) || 0;
  const fresh = me ? keepsakes.hearts.filter(heart=>heart[2]===other && heart[4]>seen).sort((a,b)=>b[4]-a[4]) : [];
  card.hidden = !fresh.length;
  const stamp = me+'/'+fresh.map(heart=>heart.join(':')).join(',');
  if (!fresh.length || card.dataset.stamp===stamp) return;
  card.dataset.stamp = stamp;
  setText(keepsakeEl('hearts-title'), familyNames[other]+' sent you '+(fresh.length===1 ? 'a heart' : fresh.length+' hearts'));
  keepsakeEl('hearts-list').replaceChildren(...fresh.slice(0,4).map(([kind,,,epoch])=>listItem(heartTarget(kind,epoch))));
  keepsakeEl('hearts-done').onclick = () => {
    rememberFamily(heartsSeenKey(), String(fresh[0][4]));
    fadeAway(card, renderHeartsCard);
  };
}
// A card someone has finished with settles away before it is hidden.
function fadeAway(card, then) {
  if (reducedMotion.matches || card.hidden) return then();
  if ('leaving' in card.dataset) return;
  card.dataset.leaving = '';
  setTimeout(() => { delete card.dataset.leaving; then(); }, 340);
}

// While you were away ------------------------------------------------------------------------
// Each parent's phone remembers when they last looked. After three hours or more, the other
// parent's entries since then are gathered into one card.
const visitKey = () => 'nursery-last-visit-'+caregiver();
function saveVisit() {
  if (!caregiver() || awayVisit?.state!=='done') return;
  visitSavedAt = Date.now();
  rememberFamily(visitKey(), String(Math.floor(visitSavedAt/1000)));
}
function checkAway(now) {
  const me = caregiver();
  if (!me) return renderAway();
  if (awayVisit?.me!==me) awayVisit = {me, since:Number(familyPreference(visitKey())) || 0, state:'new'};
  const visit = awayVisit;
  if (visit.state==='new') {
    visit.state = visit.since && now.getTime()-visit.since*1000>3*3600000 ? 'loading' : 'done';
    if (visit.state==='loading') loadAway(visit, now);
  }
  if (!document.hidden && Date.now()-visitSavedAt>60000) saveVisit();
  renderAway();
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) saveVisit();
  else if (awayVisit?.state==='done') awayVisit = undefined;
});
async function loadAway(visit, now) {
  const generation = careGeneration, other = otherParent();
  const end = Math.floor(now.getTime()/1000)+1, start = Math.max(visit.since, end-25*3600);
  try {
    const rows = [];
    let before = 0, beforeEpoch = 0, pages = 0;
    do {
      const page = await request(`/api/today?start=${start}&end=${end}&details=1&order=time&before=${before}&beforeEpoch=${beforeEpoch}&kind=`, undefined, 10000);
      rows.push(...page.events);
      before = page.before;
      beforeEpoch = page.beforeEpoch;
    } while (before && ++pages<4);
    if (generation!==careGeneration || awayVisit!==visit) return;
    visit.rows = rows.filter(row=>row[11]===other).sort((a,b)=>a[1]-b[1]);
    visit.state = visit.rows.length ? 'shown' : 'done';
  } catch {
    if (awayVisit===visit) visit.state = 'done';
  }
  renderAway();
  paintHearts();
}
function renderAway() {
  const card = keepsakeEl('away-card'), visit = awayVisit;
  card.hidden = visit?.state!=='shown' || visit.me!==caregiver();
  if (card.hidden || card.dataset.stamp===String(visit.since)) return;
  card.dataset.stamp = String(visit.since);
  const name = familyNames[otherParent()];
  const feeds = visit.rows.filter(row=>row[2]===0).length, changes = visit.rows.length-feeds;
  const since = new Date(visit.since*1000);
  const overnight = (since.getHours()>=19 || since.getHours()<4) && new Date().getHours()<12;
  setText(keepsakeEl('away-title'), overnight ? 'While you slept' : 'While you were away');
  setText(keepsakeEl('away-summary'), `${name} looked after ${[feeds && plural(feeds,'feed'), changes && plural(changes,'change')]
    .filter(Boolean).join(' and ')} since ${(since.toDateString()===new Date().toDateString() ? timeFormat : dateFormat).format(since)}.`);
  keepsakeEl('away-list').replaceChildren(...visit.rows.slice(-6).map(([,epoch,kind,subtype,quantity,fullness])=>listItem(
    [timeFormat.format(new Date(epoch*1000)), kind ? 'Change' : 'Feed', ...eventDetails(kind ? 'diaper' : 'feed', subtype, kind ? fullness : quantity, kind ? 0 : fullness)].join(' · '))));
  setText(keepsakeEl('away-heart').lastChild, 'Send '+name+' a heart');
}
function finishAway() {
  if (!awayVisit) return;
  awayVisit.state = 'done';
  saveVisit();
  fadeAway(keepsakeEl('away-card'), renderAway);
}
keepsakeEl('away-done').addEventListener('click', finishAway);
keepsakeEl('away-heart').addEventListener('click', async event => {
  const button = event.currentTarget;
  if (!awayVisit?.rows || button.getAttribute('aria-disabled')==='true') return;
  button.setAttribute('aria-disabled','true');
  const name = familyNames[otherParent()];
  if (await sendHearts(awayVisit.rows.slice(-6).map(([id,epoch,kind])=>[kind,id,epoch]))) {
    celebrateCare('heart', name+' will see it next time.');
    finishAway();
  }
  button.removeAttribute('aria-disabled');
});

// One line a day ---------------------------------------------------------------------------
// A line is [day, author, epoch, text]. Each parent keeps one line per day.
const lineForm = keepsakeEl('line-form');
const lineField = lineForm.elements.text;
const lineStatus = keepsakeEl('line-status');
function renderLineCard(now) {
  const me = caregiver(), day = dayNumber(now);
  const rows = keepsakes.lines.filter(row=>row[0]===day);
  const mine = rows.find(row=>row[1]===me), theirs = rows.filter(row=>row[1]!==me);
  lineForm.hidden = !me && !theirs.length;
  keepsakeEl('line-mine').hidden = !me;
  const other = keepsakeEl('line-other');
  const stamp = theirs.map(row=>row.join(':')).join(',');
  if (other.dataset.stamp!==stamp) {
    other.dataset.stamp = stamp;
    other.replaceChildren(...theirs.map(([,author,,text])=>quoteLine(author,text)));
  }
  other.hidden = !theirs.length;
  if (lineForm.dataset.day!==String(day) || (!lineForm.dataset.dirty && document.activeElement!==lineField)) {
    if (lineForm.dataset.day!==String(day)) delete lineForm.dataset.dirty;
    lineForm.dataset.day = String(day);
    lineField.value = mine?.[3] || '';
  }
  lineForm.querySelector('button').disabled = !connected || lineForm.dataset.busy==='true';
}
lineForm.addEventListener('input', () => {
  lineForm.dataset.dirty = 'true';
  const bytes = encoder.encode(lineField.value.trim()).length;
  lineField.setCustomValidity(bytes>140 ? 'Shorten your line. Emoji and some letters take extra space.' : '');
  setText(lineStatus, bytes>100 ? (140-bytes)+' bytes left.' : '');
});
lineForm.addEventListener('submit', async event => {
  event.preventDefault();
  const me = caregiver(), text = lineField.value.trim(), now = new Date(), day = dayNumber(now), generation = careGeneration;
  if (!me || !keepsakes || lineForm.dataset.busy==='true') return;
  if (encoder.encode(text).length>140) return setText(lineStatus, 'Shorten your line to 140 bytes.');
  const epoch = Math.floor(now.getTime()/1000);
  lineForm.dataset.busy = 'true';
  setText(lineStatus, 'Saving…');
  try {
    await familyPost('/api/lines', {day,author:me,epoch,text,generation});
    if (generation!==careGeneration) return;
    keepsakes.lines = keepsakes.lines.filter(row=>!(row[0]===day && row[1]===me));
    if (text) keepsakes.lines.push([day,me,epoch,text]);
    delete lineForm.dataset.dirty;
    setText(lineStatus, text ? 'Saved in Baby’s book.' : 'Removed.');
  } catch (error) {
    setText(lineStatus, error.fromDevice ? error.message : 'Could not confirm the save. Your line is still here.');
    if (error.status===412) refresh();
  } finally {
    delete lineForm.dataset.busy;
    renderLineCard(new Date());
  }
});

// On this day ------------------------------------------------------------------------------
function agoLabel(day, now) {
  const date = dayFromNumber(day);
  if (Math.round((new Date(now.getFullYear(),now.getMonth(),now.getDate())-date)/86400000)===7) return 'A week ago';
  const months = (now.getFullYear()-date.getFullYear())*12+now.getMonth()-date.getMonth();
  return months===12 ? 'One year ago today' : months===1 ? 'One month ago today' : months+' months ago today';
}
function renderOnThisDay(now) {
  if (!keepsakes) return;
  const card = keepsakeEl('on-this-day');
  const items = [];
  for (const day of keepsakeDays(now).slice(1)) {
    const label = agoLabel(day, now);
    for (const [,author,,text] of keepsakes.lines.filter(row=>row[0]===day)) items.push([label+' · '+familyNames[author], text]);
    for (const [,epoch,author,text] of firstsCache?.rows || [])
      if (dayNumber(new Date(epoch*1000))===day) items.push([label+' · A First, by '+familyNames[author], text]);
  }
  card.hidden = !items.length;
  const stamp = JSON.stringify(items.slice(0,3));
  if (card.dataset.stamp===stamp) return;
  card.dataset.stamp = stamp;
  keepsakeEl('on-this-day-list').replaceChildren(...items.slice(0,3).map(([label,text])=>listItem(quoteLine(0,text,label))));
}

// Monthly chapters -------------------------------------------------------------------------
function monthiversary(n) {
  const [y,m,d] = birthday().split('-').map(Number);
  return new Date(y,m-1+n,Math.min(d,new Date(y,m+n,0).getDate()));
}
function renderChapterButton(now) {
  const age = ageAt(now), button = keepsakeEl('chapter-open');
  button.hidden = !(age && !age.days && age.months);
  if (!button.hidden) setText(button.querySelector('span'), age.months%12 ? `Month ${age.months}: a chapter` : `Year ${age.months/12}: a chapter`);
}
// Compact care rows are [epoch, kind, subtype, amount, who], at most 32 days per request.
async function careSummary(start, end) {
  const rows = await request(`/api/today?start=${start.getTime()/1000}&end=${end.getTime()/1000}`, undefined, 15000);
  const summary = {feeds:0, changes:0, by:[0,0,0], nights:0, minutes:0, ounces:0, busiest:['',0]};
  const days = new Map();
  for (const [epoch,kind,subtype,amount,who] of rows) {
    const date = new Date(epoch*1000);
    if (kind===0) {
      summary.feeds++;
      if (date.getHours()<5) summary.nights++;
      if (subtype===1) summary.minutes += amount;
      else summary.ounces += amount/10;
    } else summary.changes++;
    summary.by[who] = (summary.by[who] || 0)+1;
    const key = localDay(date), count = (days.get(key) || 0)+1;
    days.set(key, count);
    if (count>summary.busiest[1]) summary.busiest = [key,count];
  }
  return summary;
}
function chapterWords(summary, firsts, weight) {
  const lines = [draw('chapterOpening',[
    'Look how much love fit into one month.','One more month of learning each other by heart.',
    'A month of small moments, and every one of them counted.','Every number here was a moment with Baby.',
    'Another month in the garden. Look what grew.','The days were long. The month went by in a blink.'
  ])];
  lines.push(`${plural(summary.feeds,'feed')} and ${plural(summary.changes,'change')}.`);
  if (summary.by[1] && summary.by[2]) lines.push(`${familyNames[1]} logged ${summary.by[1]} and ${familyNames[2]} logged ${summary.by[2]}.`);
  if (summary.nights) lines.push(`${plural(summary.nights,'feed')} between midnight and five.`);
  if (summary.minutes>=60) lines.push(`${roomNumber.format(summary.minutes/60)} hours of nursing.`);
  if (summary.ounces) lines.push(`${roomNumber.format(summary.ounces)} fl oz from bottles.`);
  if (summary.busiest[1]>1) lines.push(`The busiest day was ${shortDate.format(new Date(summary.busiest[0]+'T12:00:00'))}, with ${summary.busiest[1]} entries.`);
  if (firsts) lines.push(plural(firsts,'new First')+' in the book.');
  if (weight) lines.push('Latest weight: '+weightLabel(weight)+'.');
  return lines.join('\n');
}
keepsakeEl('chapter-open').addEventListener('click', async event => {
  const button = event.currentTarget, now = new Date(), age = ageAt(now), generation = careGeneration;
  if (!age || button.getAttribute('aria-disabled')==='true') return;
  button.setAttribute('aria-disabled','true');
  try {
    const start = monthiversary(age.months-1), end = monthiversary(age.months);
    const summary = await careSummary(start, end);
    if (generation!==careGeneration) return;
    const firsts = (firstsCache?.rows || []).filter(([,epoch])=>epoch*1000>=start.getTime() && epoch*1000<end.getTime()).length;
    const weight = (keepsakes?.growth || []).filter(row=>row[2] && dayFromNumber(row[1])<end).sort((a,b)=>b[1]-a[1])[0]?.[2];
    const last = new Date(end.getFullYear(),end.getMonth(),end.getDate()-1);
    showStory('chapter', 'A chapter in Baby’s story', age.months%12 ? 'Month '+age.months : 'Year '+age.months/12,
      chapterWords(summary, firsts, weight), shortDate.format(start)+' – '+shortDate.format(last));
  } catch {
    message = 'Could not gather this month’s chapter. Try again in a moment.';
    tone = 'error';
    render();
  } finally {
    button.removeAttribute('aria-disabled');
  }
});

// Growing ----------------------------------------------------------------------------------
// Growth rows are [id, day, grams, lengthMm, headMm, author]. The form uses pounds and inches.
const growthForm = keepsakeEl('growth-form');
const growthFields = growthForm.elements;
const growthStatus = keepsakeEl('growth-status');
let growthStamp = '';
function weightLabel(grams) {
  let ounces = grams/gramsPerOunce, pounds = Math.floor(ounces/16);
  ounces = Math.round((ounces-pounds*16)*10)/10;
  if (ounces>=16) { pounds++; ounces = 0; }
  return pounds ? `${pounds} lb ${roomNumber.format(ounces)} oz` : `${roomNumber.format(ounces)} oz`;
}
const inches = mm => roomNumber.format(mm/25.4)+' in';
function growthParts([,,grams,length,head]) {
  return [grams && weightLabel(grams), length && inches(length)+' long', head && 'head '+inches(head)].filter(Boolean);
}
function renderGrowth() {
  if (!keepsakes) return;
  const rows = [...keepsakes.growth].sort((a,b)=>b[1]-a[1] || b[0]-a[0]);
  const stamp = JSON.stringify([rows, connected, caregiver()]);
  if (stamp===growthStamp) return;
  growthStamp = stamp;
  keepsakeEl('growth-list').replaceChildren(...rows.map(row=>{
    const [id,day,,,,author] = row;
    const label = document.createElement('p');
    label.textContent = [memoryDate.format(dayFromNumber(day)), ...growthParts(row), familyNames[author]].filter(Boolean).join(' · ');
    const edit = document.createElement('button');
    edit.type = 'button';
    edit.className = 'text-button';
    edit.textContent = 'Edit';
    edit.disabled = !connected;
    edit.onclick = () => editGrowth(row);
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'text-button journal-delete';
    remove.textContent = 'Delete';
    remove.disabled = !connected;
    remove.onclick = () => confirmDiscard('Delete this measurement?', 'It will be removed from the nursery device for both of you.',
      () => saveGrowth({id, remove:1}), 'Keep measurement');
    const actions = document.createElement('div');
    actions.className = 'journal-actions';
    actions.append(edit, remove);
    return listItem(label, actions);
  }));
  const weights = rows.filter(row=>row[2]).reverse();
  const chart = keepsakeEl('growth-chart');
  chart.hidden = weights.length<2;
  if (chart.hidden) return;
  const times = weights.map(row=>dayFromNumber(row[1]).getTime()), grams = weights.map(row=>row[2]);
  const [t0,t1] = [Math.min(...times), Math.max(...times)], [g0,g1] = [Math.min(...grams), Math.max(...grams)];
  const x = t => 8+284*(t-t0)/Math.max(1,t1-t0), y = g => 66-58*(g-g0)/Math.max(1,g1-g0);
  chart.querySelector('path').setAttribute('d', weights.map((row,i)=>(i ? 'L' : 'M')+x(times[i]).toFixed(1)+' '+y(grams[i]).toFixed(1)).join(''));
  setText(chart.querySelector('small'), `${weightLabel(weights[0][2])} on ${shortDate.format(new Date(t0))} to ${weightLabel(weights.at(-1)[2])} on ${shortDate.format(new Date(t1))}`);
}
function clearGrowthForm() {
  growthForm.reset();
  growthFields.id.value = '0';
  growthFields.day.max = localDay(new Date());
  keepsakeEl('growth-cancel').hidden = true;
  setText(keepsakeEl('growth-save'), 'Save measurement');
}
function editGrowth([id,day,grams,length,head]) {
  clearGrowthForm();
  growthFields.id.value = String(id);
  growthFields.day.value = localDay(dayFromNumber(day));
  if (grams) {
    const ounces = grams/gramsPerOunce;
    growthFields.lb.value = String(Math.floor(ounces/16));
    growthFields.oz.value = String(Math.round((ounces-Math.floor(ounces/16)*16)*10)/10);
  }
  if (length) growthFields.lengthInches.value = String(Math.round(length/25.4*10)/10);
  if (head) growthFields.head.value = String(Math.round(head/25.4*10)/10);
  keepsakeEl('growth-cancel').hidden = false;
  setText(keepsakeEl('growth-save'), 'Save changes');
  growthFields.day.focus();
}
keepsakeEl('growth-cancel').addEventListener('click', clearGrowthForm);
async function saveGrowth(fields) {
  const generation = careGeneration;
  if (growthForm.dataset.busy==='true' || !connected) return;
  growthForm.dataset.busy = 'true';
  setText(growthStatus, 'Saving…');
  try {
    await familyPost('/api/growth', {...fields, generation});
    if (generation!==careGeneration) return;
    if (fields.remove) keepsakes.growth = keepsakes.growth.filter(row=>row[0]!==fields.id);
    setText(growthStatus, fields.remove ? 'Measurement removed.' : 'Saved in Baby’s book.');
    clearGrowthForm();
    refresh();
  } catch (error) {
    setText(growthStatus, error.fromDevice ? error.message : 'Could not confirm the save. Try again.');
    if (error.status===412) refresh();
  } finally {
    delete growthForm.dataset.busy;
    growthStamp = '';
    renderGrowth();
  }
}
growthForm.addEventListener('submit', event => {
  event.preventDefault();
  const number = field => Number(field.value) || 0;
  const day = growthFields.day.value;
  const grams = Math.round((number(growthFields.lb)*16+number(growthFields.oz))*gramsPerOunce);
  const length = Math.round(number(growthFields.lengthInches)*25.4), head = Math.round(number(growthFields.head)*25.4);
  if (!day || day>localDay(new Date())) return setText(growthStatus, 'Choose today or an earlier day.');
  if (!grams && !length && !head) return setText(growthStatus, 'Enter a weight, length or head size.');
  saveGrowth({id:Number(growthFields.id.value), day:Number(day.replaceAll('-','')), grams, length, head, author:caregiver()});
});

// Our days: the one-line diary in the book ----------------------------------------------
const ourDays = keepsakeEl('our-days');
let daysLoaded, daysBusy = false;
async function loadDays(windows) {
  if (daysBusy || !keepsakes) return;
  daysBusy = true;
  const generation = careGeneration, version = keepsakes.version, now = new Date();
  const from = Math.max(20240101, dayNumber(new Date(now.getFullYear(),now.getMonth(),now.getDate()-60*windows+1)));
  try {
    const {lines} = await request(`/api/lines?from=${from}&to=${dayNumber(now)}`, undefined, 10000);
    if (generation!==careGeneration) return;
    const days = new Map();
    for (const row of lines.sort((a,b)=>b[0]-a[0] || a[1]-b[1])) {
      if (!days.has(row[0])) days.set(row[0], []);
      days.get(row[0]).push(row);
    }
    keepsakeEl('days-list').replaceChildren(...[...days].map(([day,rows])=>{
      const heading = document.createElement('h3');
      const date = dayFromNumber(day);
      heading.textContent = [memoryDate.format(date), ageLabel(date)].filter(Boolean).join(' · ');
      return listItem(heading, ...rows.map(([,author,,text])=>quoteLine(author,text)));
    }));
    setText(keepsakeEl('days-status'), days.size ? '' : 'Write a line on the Today page, and your days collect here.');
    const start = birthday() ? Number(birthday().replaceAll('-','')) : 20240101;
    keepsakeEl('days-more').hidden = from<=Math.max(start, 20240101);
    daysLoaded = {windows, version};
  } catch {
    setText(keepsakeEl('days-status'), 'Could not load your days. Try reopening this section.');
  } finally {
    daysBusy = false;
  }
}
ourDays.addEventListener('toggle', () => { if (ourDays.open) loadDays(daysLoaded?.windows || 1); });
keepsakeEl('days-more').addEventListener('click', () => loadDays((daysLoaded?.windows || 1)+1));

// The birth story from extras.json ------------------------------------------------------
if (extras.birth) {
  const story = keepsakeEl('birth-story');
  story.hidden = false;
  setText(keepsakeEl('birth-title'), extras.birth.title);
  keepsakeEl('birth-facts').replaceChildren(...extras.birth.facts.map(([label,value])=>{
    const row = document.createElement('div');
    const term = document.createElement('dt');
    const detail = document.createElement('dd');
    term.textContent = label;
    detail.textContent = value;
    row.append(term, detail);
    return row;
  }));
  setText(keepsakeEl('birth-text'), extras.birth.story);
}

// Signatures ---------------------------------------------------------------------------
// Strokes are drawn in a 300 x 100 box and saved as SVG path data.
const pad = keepsakeEl('signature-canvas');
const padNote = keepsakeEl('signature-note');
let strokes = [], stroke, signatureDirty = false;
function padPoint(event) {
  const box = pad.getBoundingClientRect();
  return [Math.round(Math.max(0,Math.min(300,(event.clientX-box.left)/box.width*300))),
    Math.round(Math.max(0,Math.min(100,(event.clientY-box.top)/box.height*100)))];
}
function strokesPath(list) {
  return list.map(points=>'M'+points.map(point=>point.join(' ')).join('L')+(points.length===1 ? 'L'+points[0].join(' ') : '')).join('');
}
function fittedPath() {
  let list = strokes, path = strokesPath(list);
  // Long signatures drop every other point until they fit the board's limit.
  while (path.length>1800) {
    list = list.map(points=>points.length>2 ? points.filter((_,i)=>i%2===0 || i===points.length-1) : points);
    path = strokesPath(list);
    if (list.every(points=>points.length<=2) && path.length>1800) return '';
  }
  return path;
}
function drawPad(path = strokesPath(strokes)) {
  const context = pad.getContext('2d');
  context.setTransform(1,0,0,1,0,0);
  context.clearRect(0,0,pad.width,pad.height);
  if (!path) return;
  context.setTransform(pad.width/300,0,0,pad.height/100,0,0);
  context.lineWidth = 2.2;
  context.lineCap = context.lineJoin = 'round';
  context.strokeStyle = getComputedStyle(pad).color;
  context.stroke(new Path2D(path));
}
function showSavedSignature() {
  const me = caregiver();
  keepsakeEl('signature-pad').hidden = !me || !keepsakes;
  if (!me || !keepsakes || signatureDirty) return;
  strokes = [];
  drawPad(keepsakes.signatures[me-1]);
  setText(padNote, keepsakes.signatures[me-1] ? 'Your signature closes your letters and the printed book.' :
    'Sign with your finger. It closes your letters and the printed book.');
}
pad.addEventListener('pointerdown', event => {
  event.preventDefault();
  pad.setPointerCapture(event.pointerId);
  if (!signatureDirty) strokes = [];
  signatureDirty = true;
  stroke = [padPoint(event)];
  strokes.push(stroke);
  drawPad();
});
pad.addEventListener('pointermove', event => {
  if (!stroke) return;
  const point = padPoint(event), last = stroke.at(-1);
  if (Math.hypot(point[0]-last[0], point[1]-last[1])<2) return;
  stroke.push(point);
  drawPad();
});
for (const type of ['pointerup','pointercancel']) pad.addEventListener(type, () => { stroke = undefined; });
keepsakeEl('signature-clear').addEventListener('click', () => {
  strokes = [];
  signatureDirty = true;
  drawPad();
  setText(padNote, 'Save to remove your signature, or sign again.');
});
keepsakeEl('signature-save').addEventListener('click', async event => {
  const button = event.currentTarget, me = caregiver(), generation = careGeneration;
  if (!me || !keepsakes || button.getAttribute('aria-disabled')==='true') return;
  const path = fittedPath();
  if (strokes.length && !path) return setText(padNote, 'That signature is too detailed. Clear it and sign a little more simply.');
  button.setAttribute('aria-disabled','true');
  setText(padNote, 'Saving…');
  try {
    await familyPost('/api/signatures', {author:me, path, generation});
    if (generation!==careGeneration) return;
    keepsakes.signatures[me-1] = path;
    signatureDirty = false;
    showSavedSignature();
    setText(padNote, path ? 'Saved. Your next letter will carry it.' : 'Signature removed.');
  } catch (error) {
    setText(padNote, error.fromDevice ? error.message : 'Could not confirm the save. Try again.');
  } finally {
    button.removeAttribute('aria-disabled');
  }
});
function signStory(author) {
  const mark = keepsakeEl('award-signature'), path = keepsakes?.signatures[author-1];
  // An svg element has no hidden property, so set the attribute.
  mark.toggleAttribute('hidden', !path);
  if (path) mark.firstElementChild.setAttribute('d', path);
}

// Photos for the downloaded book only. They stay in this tab and never reach the board.
let bookPhotos = [];
const photosFile = keepsakeEl('photos-file');
function updatePhotoNote() {
  setText(keepsakeEl('photos-note'), bookPhotos.length ? plural(bookPhotos.length,'photo')+' ready for this copy. They stay on this phone.' :
    'Photos go into the downloaded copy only. They aren’t saved anywhere else.');
  keepsakeEl('photos-clear').hidden = !bookPhotos.length;
}
function shrinkPhoto(file) {
  return new Promise((resolve, reject) => {
    const image = new Image(), url = URL.createObjectURL(file);
    image.onload = () => {
      const scale = Math.min(1, 1400/Math.max(image.naturalWidth, image.naturalHeight));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(image.naturalWidth*scale);
      canvas.height = Math.round(image.naturalHeight*scale);
      canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL('image/jpeg', .82));
    };
    image.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Unreadable photo')); };
    image.src = url;
  });
}
keepsakeEl('photos-add').addEventListener('click', () => photosFile.click());
keepsakeEl('photos-clear').addEventListener('click', () => { bookPhotos = []; updatePhotoNote(); });
photosFile.addEventListener('change', async () => {
  const files = [...photosFile.files].slice(0, Math.max(0, 40-bookPhotos.length));
  photosFile.value = '';
  setText(keepsakeEl('photos-note'), 'Preparing photos…');
  let skipped = 0;
  for (const file of files) {
    try { bookPhotos.push(await shrinkPhoto(file)); } catch { skipped++; }
  }
  updatePhotoNote();
  if (skipped) setText(keepsakeEl('photos-note'), keepsakeEl('photos-note').textContent+' '+plural(skipped,'photo')+' couldn’t be read.');
});
updatePhotoNote();

// Everything the printed book adds to the memories and medals.
async function bookKeepsakes(generation, now, rows) {
  const {lines} = await request(`/api/lines?from=20240101&to=${dayNumber(now)}`, undefined, 15000);
  const {growth} = await request('/api/growth');
  const {signatures} = await request('/api/signatures');
  if (generation!==careGeneration) throw new Error('Reset');
  for (const [day,author,,text] of lines) rows.push([null, dayFromNumber(day).getTime()/1000+43200, author, text, null, 'line']);
  // Month summaries come from the care log. When the log is full, its oldest month is partial.
  const summaries = new Map();
  const dated = rows.filter(row=>row[1]).map(row=>row[1]*1000);
  const first = new Date(Math.max(new Date(2024,0,1).getTime(),
    birthday() ? new Date(birthday()+'T00:00:00').getTime() : dated.length ? Math.min(...dated) : now.getTime()));
  const info = await request('/api/device');
  const months = [];
  for (let month = new Date(first.getFullYear(), first.getMonth(), 1); month<=now;
       month = new Date(month.getFullYear(), month.getMonth()+1, 1)) {
    const next = new Date(month.getFullYear(), month.getMonth()+1, 1);
    const summary = await careSummary(month, next<=now ? next : new Date(Math.floor(now.getTime()/1000)*1000+1000));
    if (generation!==careGeneration) throw new Error('Reset');
    if (summary.feeds || summary.changes) months.push([month, summary]);
  }
  if (info.careSlotsUsed>=info.careSlotLimit) months.shift();
  const label = new Intl.DateTimeFormat(undefined,{month:'long',year:'numeric'});
  for (const [month,summary] of months) {
    summaries.set(label.format(month), [summary.feeds && plural(summary.feeds,'feed'), summary.changes && plural(summary.changes,'change'),
      summary.nights && plural(summary.nights,'night feed')].filter(Boolean).join(' · '));
  }
  return {summaries, growth:growth.sort((a,b)=>a[1]-b[1]), photos:bookPhotos,
    signatures:signatures.map(path=>signatureData.test(path) ? path : ''), birth:extras.birth};
}

// Home screen ------------------------------------------------------------------------------
// Added to the home screen, Clover opens full screen with its own icon. Today offers the steps
// once on a phone using it in the browser, and Settings → Style keeps them.
const homeTipKey = 'nursery-home-tip-seen';
const shareSymbol = '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-label="Share"><path d="M12 3v12M8 7l4-4 4 4M7 11H5v10h14V11h-2"/></svg>';
function homePlatform() {
  if (matchMedia('(display-mode: standalone)').matches || navigator.standalone) return 'installed';
  const agent = navigator.userAgent;
  if (/iPhone|iPad|iPod/.test(agent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) return 'ios';
  return /Android/.test(agent) ? 'android' : 'other';
}
// Fixed wording with one fixed icon, so the steps can be markup.
const homeSteps = {
  ios:['In Safari, tap '+shareSymbol+' <b>Share</b>. On newer iPhones it sits under <b>⋯</b> next to the address.',
    'Scroll down and tap <b>Add to Home Screen</b>.', 'Tap <b>Add</b>. Clover opens full screen from its new icon.'],
  android:['In Chrome, tap <b>⋮</b> at the top right.', 'Tap <b>Add to Home screen</b>.', 'Tap <b>Add</b>, then open Clover from its new icon.']
};
const homeSummary = {
  ios:'Open Clover from an icon, full screen, without Safari’s toolbars. The home-screen copy asks who you are once, the first time.',
  android:'Open Clover from an icon on your home screen.',
  installed:'Clover is on this phone’s home screen.',
  other:'On your phone, open this page and add it to the home screen to open Clover from an icon.'
};
function renderHomeTip() {
  const platform = homePlatform(), steps = homeSteps[platform] || [];
  for (const list of document.querySelectorAll('.home-steps')) list.innerHTML = steps.map(step => '<li>'+step+'</li>').join('');
  setText(keepsakeEl('home-summary'), homeSummary[platform]);
  keepsakeEl('home-tip').hidden = !steps.length || familyPreference(homeTipKey) === 'seen';
}
keepsakeEl('home-tip-done').addEventListener('click', () => {
  rememberFamily(homeTipKey, 'seen');
  fadeAway(keepsakeEl('home-tip'), renderHomeTip);
});
renderHomeTip();


window.addEventListener('online', refresh);
const previousTimerToClear = Number(familyPreference(timerClearKey));
if (feedTimer) queueSharedTimer(feedTimer, !feedTimer.stoppedAt);
else if (previousTimerToClear) queueSharedTimer({requestId:previousTimerToClear}, false);
// A tap on the dimmed page outside a sheet works like Escape, including the unsaved-note check.
// Both the press and the release must land outside, so a drag out of the sheet does not close it.
const outsideSheet = (sheet, event) => {
  if (event.target !== sheet) return false;
  const box = sheet.getBoundingClientRect();
  return event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom;
};
for (const sheet of document.querySelectorAll('dialog')) {
  sheet.addEventListener('cancel', event => {
    if (event.defaultPrevented) return;
    event.preventDefault();
    dismissSheet(sheet);
  });
  let pressedOutside = false;
  sheet.addEventListener('pointerdown', event => { pressedOutside = outsideSheet(sheet, event); });
  sheet.addEventListener('click', event => {
    if (!pressedOutside || !outsideSheet(sheet, event)) return;
    pressedOutside = false;
    sheet.dispatchEvent(new Event('cancel', {cancelable:true}));
  });
}
renderProfile();
if (!familyPreference(dedicationKey)) showCeremony(dedication);
else if (!familyPreference(profileKey)) askProfile();
showDashboardView(dashboardView());
refresh();
setInterval(() => { if (!document.hidden) render(); }, 15000);
setInterval(() => {
  if (document.hidden) return;
  renderSharedTimer();
  if (!feedTimer || feedTimer.stoppedAt) return;
  setText(feedTimerElapsed, timerElapsed());
  if (dialog.open) renderTimer();
}, 1000);
</script>
</body>
</html>)HTML";
