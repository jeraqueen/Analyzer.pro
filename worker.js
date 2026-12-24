import { connect } from "cloudflare:sockets";
import { ScannerStateDO } from "./scanner-state.js";
import { evaluateSixStage, calculateProgress, DEFAULT_MODES, STAGE_NAMES, sessionAt } from "./scanner-engine.js";
export { ScannerStateDO };
const MAX_BODY_BYTES = 9 * 1024 * 1024;
const ALLOWED_PAIRS = new Set(["EURUSD", "GBPUSD"]);
const APP_HTML = `<!doctype html>\n<html lang=\"en\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1,viewport-fit=cover\"><meta name=\"theme-color\" content=\"#08111d\"><title>Analyzer Pro | Market Terminal</title>\n<style>\n:root{color-scheme:dark;--bg:#08111d;--panel:#111e2f;--panel2:#0d1928;--border:#25374c;--text:#e8f1fc;--muted:#91a6bd;--blue:#55a4f6;--green:#47d3a0;--red:#ff777d}\n*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--text);font:14px/1.45 Inter,system-ui,Segoe UI,sans-serif;padding-bottom:86px}button,input,select{font:inherit}button{cursor:pointer;color:var(--text);border:1px solid var(--border);background:#14253a;border-radius:12px;padding:11px 13px;font-weight:700}button:active{transform:scale(.98)}button.active{background:#194c79;border-color:#4c9eea}header{height:64px;position:sticky;top:0;z-index:10;display:flex;align-items:center;justify-content:space-between;padding:10px 15px;background:#08111df0;backdrop-filter:blur(12px);border-bottom:1px solid var(--border)}.brand{display:flex;gap:10px;align-items:center}.logo{width:38px;height:38px;border-radius:12px;background:linear-gradient(145deg,#5ba9f8,#214e8e);display:grid;place-items:center;font-weight:950;font-size:20px;color:white}.brand h1{font-size:16px;margin:0}.brand small{color:var(--muted);font-size:11px}.livepill{color:#77e2b6;background:#153729;border:1px solid #275b47;padding:5px 9px;border-radius:99px;font-size:10px;font-weight:800}main{max-width:1100px;margin:auto;padding:14px}.view{display:none}.view.active{display:block}.section-title{font-size:20px;font-weight:850;margin:5px 0 3px}.sub{color:var(--muted);font-size:12px;margin:0 0 14px}.panel{background:linear-gradient(160deg,#142239,#101b2b);border:1px solid var(--border);border-radius:17px;padding:15px;margin-bottom:13px}.market-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.market{background:#0e1b2b;border:1px solid #25394f;border-radius:14px;padding:13px;text-align:left;width:100%;display:flex;align-items:center;gap:10px}.market .coin{width:38px;height:38px;border-radius:12px;background:#1b3047;display:grid;place-items:center;font-size:13px;font-weight:900;color:#9dcaff;flex-shrink:0}.market .marketname{font-weight:800}.market .ticker{font-size:11px;color:var(--muted)}.market .arrow{margin-left:auto;color:#8aa6c2}.market.selected{border-color:#3d88d3;background:#122b45}.market-list{display:grid;gap:8px}.chart-head{display:flex;justify-content:space-between;align-items:center;gap:9px;flex-wrap:wrap}.chart-title{font-weight:900;font-size:17px}.chart-price{font-size:20px;font-weight:900}.chart-wrap{height:370px;width:100%;margin-top:10px;background:#091321;border-radius:12px;overflow:hidden}.timeframes{display:flex;gap:6px;overflow-x:auto;padding:10px 0 4px}.timeframes button{flex:0 0 auto;padding:9px 11px;font-size:12px}.statrow{display:grid;grid-template-columns:repeat(3,1fr);gap:7px;margin-top:9px}.stat{border:1px solid var(--border);background:#0c1827;border-radius:11px;padding:9px;min-width:0}.stat label{display:block;color:var(--muted);font-size:9px;text-transform:uppercase;letter-spacing:.09em}.stat strong{font-size:13px;display:block;overflow-wrap:anywhere}.message{font-size:12px;color:var(--muted);padding:9px 3px;min-height:24px}.message.error{color:#ffaaa9}.message.good{color:var(--green)}.upload label{font-weight:800;display:block;margin-bottom:7px}.upload input{width:100%;font-size:11px;color:var(--muted)}.btn-main{background:linear-gradient(135deg,#2175ca,#185392);border:0;width:100%;margin-top:12px;padding:14px}.btn-clear{width:100%;margin-top:8px}.result{display:none;white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.65;background:#0b1726;border:1px solid var(--border);border-radius:13px;padding:13px}.result.show{display:block}.settings input{width:100%;padding:12px;border:1px solid var(--border);border-radius:11px;background:#0a1725;color:var(--text);margin:8px 0}.settings button{width:100%}.bottomnav{position:fixed;bottom:0;left:0;right:0;z-index:9999;isolation:isolate;background:#091320f5;backdrop-filter:blur(15px);border-top:1px solid #26374b;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));grid-auto-flow:column;grid-auto-rows:1fr;align-items:stretch;gap:3px;padding:6px 5px calc(6px + env(safe-area-inset-bottom));}.bottomnav .navbtn{width:100%;max-width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:6px 1px;font-size:10px;min-height:48px;line-height:1.1}.bottomnav .navbtn .ico{font-size:17px}.navbtn{border:0;background:transparent;border-radius:11px;padding:8px 4px;color:#8195ad;font-size:11px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;min-width:0;min-height:52px;touch-action:manipulation;pointer-events:auto}.navbtn .ico{font-size:19px;line-height:1}.navbtn.active{color:#78baff;background:#112a43}.homehero{padding:19px;background:linear-gradient(130deg,#183452,#0e1b2b 65%);border:1px solid #2a4969;border-radius:18px;margin-bottom:14px}.homehero h2{font-size:23px;margin:0}.homehero p{color:#a9c1d9;font-size:12px;margin:6px 0 0}.quick{display:grid;grid-template-columns:repeat(2,1fr);gap:9px}.quick button{height:80px;text-align:left}.muted{color:var(--muted)}.photo-sheet p{font-size:12px;color:var(--muted);margin:5px 0 12px}.photo-sheet img{flex:1;width:100%;min-height:0;object-fit:contain;background:#050a12;border-radius:12px}.photo-actions button{min-height:48px}.photo-actions .done{background:#1b6caa;border-color:#287fbe}.chart-panel-full{position:fixed!important;inset:0!important;z-index:100!important;margin:0!important;border-radius:0!important;padding:12px!important;display:flex!important;flex-direction:column!important;background:#08111d!important;overflow:auto!important}.chart-panel-full .chart-wrap{height:calc(100dvh - 245px)!important;min-height:240px!important}.chart-panel-full .chart-head{flex-shrink:0}.chart-panel-full .timeframes{flex-shrink:0}.chart-panel-full .statrow{flex-shrink:0}.chart-panel-full .message{flex-shrink:0}@media(min-width:760px){main{padding:22px}.market-grid{grid-template-columns:repeat(5,minmax(0,1fr))}.market-list{grid-template-columns:repeat(2,minmax(0,1fr))}.chart-wrap{height:480px}}@media(max-width:420px){main{padding:10px}.panel{padding:12px}.chart-wrap{height:300px}.market{padding:10px;gap:8px}.market .coin{width:34px;height:34px}.timeframes button{padding:9px 10px}}\n.signal-top{display:flex;align-items:center;justify-content:space-between;gap:10px}.signal-status{font-weight:850;color:#8dc4ff}.signal-summary{color:#c7d8ea;font-size:13px;margin-top:10px}.signal-cards{display:grid;gap:12px}.signal-card{background:linear-gradient(155deg,#14243a,#0d1928);border:1px solid var(--border);border-radius:16px;padding:14px}.signal-rank-label{font-size:11px;font-weight:900;letter-spacing:1px;color:#ff8d94;margin:12px 0 6px}.signal-card.best{border-color:#3d8bce}.signal-card-head{display:flex;align-items:center;justify-content:space-between;gap:10px}.signal-name{font-weight:900;font-size:16px}.signal-pill{font-size:11px;font-weight:850;padding:5px 9px;border-radius:99px;background:#20334a;color:#a9c7e8}.signal-pill.buy{background:#153c31;color:#69e0ae}.signal-pill.sell{background:#45252c;color:#ff9ba0}.signal-pill.wait{background:#3b3421;color:#f0d28a}.signal-grid,.signal-levels{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px;margin-top:12px}.signal-metric,.signal-level{background:#0a1625;border-radius:10px;padding:9px}.signal-metric small,.signal-level small{display:block;color:var(--muted);font-size:10px}.signal-metric strong,.signal-level strong{display:block;font-size:13px;margin-top:3px;overflow-wrap:anywhere}.signal-reason{color:#b8c9db;font-size:12px;margin-top:11px;line-height:1.55}@media(min-width:760px){.signal-cards{grid-template-columns:repeat(2,minmax(0,1fr))}}\n/* Analyzer Pro: restrained monochrome terminal + compact mobile signals */\n:root{color-scheme:dark;--bg:#080808;--panel:#141414;--panel2:#101010;--border:#303030;--text:#f5f5f5;--muted:#a0a0a0;--blue:#d7d7d7;--green:#b8e2c5;--red:#f0b5b5}\nbody{background:#080808;color:#f5f5f5}header,.bottomnav{background:#090909f5;border-color:#303030}\n.logo{background:#f1f1f1;color:#080808}.livepill{color:#ddd;background:#191919;border-color:#444}\n.panel,.signal-card{background:#141414;border-color:#303030;box-shadow:none}button{background:#1b1b1b;border-color:#3a3a3a;color:#f5f5f5}\nbutton.active,.navbtn.active{background:#292929;border-color:#777;color:#fff}.homehero{background:#151515;border-color:#393939}\n.homehero p,.sub,.muted{color:#aaa}.market,.market.selected{background:#151515;border-color:#363636}.market .coin{background:#262626;color:#eee}\n.chart-wrap,.stat,.upload,.result{background:#0d0d0d;border-color:#303030}.btn-main,.photo-actions .done{background:#ededed;color:#090909;border:0}\n.signal-cards{gap:8px}.signal-card{padding:10px;border-radius:12px}.signal-card.best{border-color:#777}.signal-card-head{gap:7px}\n.signal-name{font-size:14px}.signal-pill{background:#292929;color:#eee;border:1px solid #444}\n.signal-pill.buy{background:#17251c;color:#b8e2c5;border-color:#395344}.signal-pill.sell{background:#2a1919;color:#f0b5b5;border-color:#654040}\n.signal-pill.wait{background:#252525;color:#ddd;border-color:#444}\n\n.signal-grid,.signal-levels{gap:6px;margin-top:8px}.signal-metric,.signal-level{background:#0e0e0e;border:1px solid #292929;padding:7px;border-radius:8px}\n.signal-metric small,.signal-level small{font-size:9px;color:#aaa}.signal-metric strong,.signal-level strong{font-size:12px;margin-top:2px}\n.signal-reason{font-size:11px;color:#bbb;margin-top:8px}\n\n@media(max-width:420px){.signal-card{padding:9px}.signal-grid,.signal-levels{gap:5px}.signal-metric,.signal-level{padding:6px}}\n\n.bottomnav{grid-template-columns:repeat(4,minmax(0,1fr))}\n.chat-panel{padding:12px;display:flex;flex-direction:column;height:calc(100dvh - 190px);min-height:360px;max-height:900px}\n.chat-head{display:flex;align-items:center;gap:10px;padding:4px 2px 12px;border-bottom:1px solid var(--border)}\n.gemini-mark{width:38px;height:38px;flex:0 0 38px;border-radius:13px;background:#eee;color:#090909;display:grid;place-items:center;font-size:23px;font-weight:950}\n.gemini-mark.large{width:58px;height:58px;border-radius:20px;font-size:34px;margin:0 auto 12px}\n.chat-messages{flex:1;overflow-y:auto;min-height:160px;padding:14px 2px;display:flex;flex-direction:column;gap:14px}\n.chat-welcome{text-align:center;margin:auto;max-width:440px;padding:18px 5px}.chat-welcome h2{font-size:21px;margin:8px 0}.chat-welcome p{color:var(--muted);font-size:13px}\n.suggestions{display:grid;gap:8px;margin-top:18px}.suggestions button{text-align:left;font-size:12px}\n.chat-bubble{max-width:92%;padding:12px 14px;border:1px solid #333;border-radius:15px;white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.6}\n.chat-bubble.user{align-self:flex-end;background:#252525}.chat-bubble.assistant{align-self:flex-start;background:#111}\n.bubble-label{font-size:10px;color:#aaa;font-weight:800;margin-bottom:5px}\n.chat-composer{display:flex;gap:8px;align-items:flex-end;border:1px solid #444;background:#0c0c0c;border-radius:17px;padding:8px}\n.chat-composer textarea{flex:1;resize:none;max-height:130px;min-height:42px;border:0;outline:0;background:transparent;color:var(--text);padding:10px;font:inherit}\n.chat-composer button{width:44px;height:44px;border:0;background:#eee;color:#080808;font-size:23px;padding:0}\n.chat-composer button:disabled{opacity:.45}.chat-panel .message{font-size:10px;text-align:center;min-height:18px}\n.homeSnapshots{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}\n.snapshot-card{background:#0e0e0e;border:1px solid #303030;border-radius:12px;padding:12px}\n.snapshot-card small{display:block;color:#aaa;font-size:10px}.snapshot-card strong{display:block;font-size:18px;margin:5px 0}.snapshot-card span{font-size:11px;color:#aaa}\n@media(max-width:420px){.chat-panel{height:calc(100dvh - 170px);padding:9px}.chat-bubble{max-width:96%}.homeSnapshots{gap:6px}}\n\n.gemini-launcher{position:fixed;right:18px;bottom:94px;z-index:50;width:58px;height:58px;padding:0;border:2px solid rgba(255,255,255,.78);border-radius:50%;display:grid;place-items:center;background:radial-gradient(circle at 32% 24%,#fff 0%,#e6e6e6 18%,#9b9b9b 48%,#333 82%);color:#080808;font-size:31px;font-weight:950;box-shadow:0 0 10px #fff8,0 0 24px #aaa9,0 8px 28px #000b;touch-action:none;user-select:none;cursor:grab;animation:geminiGlow 2.8s ease-in-out infinite}\n.gemini-launcher:active{cursor:grabbing;transform:scale(.96)}\n@keyframes geminiGlow{0%,100%{box-shadow:0 0 8px #fff6,0 0 18px #aaa8,0 8px 25px #000b}50%{box-shadow:0 0 14px #fff,0 0 32px #ddd,0 8px 28px #000b}}\n@media(prefers-reduced-motion:reduce){.gemini-launcher{animation:none}}\n\n/* Two-page navigation, chart overlay, and six-stage scalping terminal */\n.chart-modal{display:none;position:fixed;inset:0;z-index:80;background:#000d;padding:12px;overflow:auto}\n.chart-modal.open{display:flex;align-items:center;justify-content:center}\n.chart-modal-card{width:min(1100px,100%);max-height:calc(100dvh - 24px);overflow:auto}\n.chart-modal-head{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:8px}\n.chart-modal-head button{width:auto;white-space:nowrap}\n.chart-modal .chart-wrap{height:min(52vh,470px);min-height:260px}\n.market-card{display:grid;gap:8px;min-width:0}\n.market-card .market{width:100%;min-height:62px}\n.market-actions{display:grid;grid-template-columns:1fr 1fr;gap:7px}\n.market-actions button{font-size:11px;padding:9px 6px}\n.signal-meta{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;padding:10px 12px;border:1px solid #303030;border-radius:12px;background:#101010;color:#bbb;font-size:11px;margin-bottom:12px}\n.signal-method{margin-top:12px}.signal-method strong{font-size:13px}.signal-method .sub{margin:5px 0 0}\n.signal-cards{display:grid;gap:12px}.signal-card{background:#141414;border:1px solid #303030;border-radius:15px;padding:13px;min-width:0}\n.signal-card-head{display:flex;align-items:center;justify-content:space-between;gap:9px;flex-wrap:wrap}\n.signal-name{font-size:16px;font-weight:900}.signal-pill{font-size:10px;font-weight:900;padding:5px 9px;border-radius:99px;border:1px solid #444;background:#222;color:#ddd}\n.signal-pill.buy{background:#14281c;border-color:#386449;color:#8fe2ad}.signal-pill.sell{background:#30191b;border-color:#704044;color:#ffaaaa}.signal-pill.wait{background:#242424;border-color:#555;color:#ddd}\n.signal-progress{height:6px;border-radius:99px;background:#292929;overflow:hidden;margin:11px 0 7px}.signal-progress span{display:block;height:100%;background:#39c783;border-radius:99px}\n.signal-count{font-size:11px;color:#bbb}.stage-section-heading{font-size:11px;font-weight:900;letter-spacing:.05em;color:#eee;margin:12px 0 7px}.stage-list{display:grid;gap:7px;margin-top:7px}\n.stage-row{display:grid;grid-template-columns:27px minmax(0,1fr) auto;align-items:start;gap:8px;padding:9px;background:#0e0e0e;border:1px solid #292929;border-radius:10px}\n.stage-bullet{width:25px;height:25px;border-radius:50%;display:grid;place-items:center;font-size:11px;font-weight:950;background:#242424;border:1px solid #4a4a4a;color:#ddd}\n.stage-bullet.done{background:#123522;border-color:#28734a;color:#7ce2a7}.stage-bullet.fail{background:#351b1d;border-color:#784044;color:#ffaaaa}\n.stage-name{font-size:12px;font-weight:850;color:#f2f2f2}.stage-detail{font-size:11px;color:#aaa;line-height:1.45;margin-top:3px;overflow-wrap:anywhere}.stage-time{font-size:10px;color:#777;margin-top:3px}\n.approach-details{margin-top:5px}.approach-details summary{display:flex;justify-content:flex-end;align-items:center;gap:7px;cursor:pointer;list-style:none;color:#ff9ba1;font-size:10px;font-weight:800;padding:3px 0}.approach-details summary::-webkit-details-marker{display:none}.approach-chevron{display:inline-block;transition:transform .15s}.approach-details[open] .approach-chevron{transform:rotate(180deg)}.approach-details .stage-detail{margin-top:5px}.approach-details .stage-time{margin-top:4px}.stage-state{font-size:9px;font-weight:900;letter-spacing:.04em;color:#aaa;white-space:nowrap;padding-top:5px}.stage-state.done{color:#7ce2a7}.stage-state.fail{color:#ffaaaa}\n.liquidity-heading{font-size:12px;font-weight:850;margin:13px 0 7px}.level-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}\n.level-item{background:#0e0e0e;border:1px solid #292929;border-radius:9px;padding:8px;min-width:0}\n.level-label{display:block;font-size:9px;color:#999;letter-spacing:.05em;text-transform:uppercase}\n.level-value{display:block;font-size:13px;font-weight:850;color:#eee;margin-top:3px;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}\n.level-time{display:block;font-size:9px;color:#777;margin-top:3px}\n.entry-plan{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;margin-top:12px}.trade-copy-controls{display:grid;gap:8px;margin-top:10px}.trade-copy-controls label{display:grid;gap:5px;font-size:10px;color:#bbaaad}.trade-copy-controls input{width:100%;min-height:42px;border:1px solid #67212b;border-radius:9px;background:#090707;color:#fff;padding:9px;font:inherit}.trade-copy-controls button{min-height:44px;width:100%;background:linear-gradient(135deg,#ff303b,#a50919);border:1px solid #ff626a;border-radius:10px;color:#fff;font-weight:900}.trade-copy-status{font-size:10px;color:#77df9a;min-height:14px}\n.entry-item{padding:9px;border:1px solid #3b624b;background:#102217;border-radius:9px}\n.entry-item small{display:block;color:#a5c6af;font-size:9px;text-transform:uppercase}.entry-item strong{display:block;color:#e0f8e7;font-size:13px;margin-top:3px}
.trade-journal{margin:0 0 13px;padding:13px;border:1px solid #542027;border-radius:13px;background:linear-gradient(145deg,#170d0f,#0c0909)}
.journal-heading{display:flex;justify-content:space-between;gap:8px;font-size:12px;font-weight:900}.journal-heading span{color:#c9aeb1;font-size:10px}
.journal-stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px;margin-top:10px}
.journal-stats>div{padding:9px 7px;border-radius:9px;background:#090707;min-width:0}
.journal-stats small{display:block;color:#bbaaad;font-size:9px}.journal-stats b{display:block;font-size:19px;margin:3px 0;font-variant-numeric:tabular-nums}
.journal-history{margin-top:12px;border-top:1px solid #452027;padding-top:9px}.journal-history summary{cursor:pointer;font-size:11px;font-weight:850;color:#ff9ba1}
.journal-live-section{margin-top:13px;padding:11px;border:1px solid #5a2831;border-radius:11px;background:linear-gradient(145deg,#1b1012,#0b0809)}.journal-live-heading{display:flex;align-items:center;gap:7px;margin-bottom:9px;font-size:10px;letter-spacing:.04em;color:#ffd9dc}.journal-live-heading b{margin-left:auto;color:#ff8791;font-size:9px}.journal-live-pulse{width:7px;height:7px;border-radius:50%;background:#ff5968;box-shadow:0 0 9px #ff5968}.journal-live-card{padding:10px;margin-top:8px;border:1px solid #452027;border-radius:9px;background:#0b0809}.journal-live-card-head{display:flex;justify-content:space-between;align-items:center;gap:8px}.journal-live-card-head strong{display:block;font-size:13px}.journal-live-card-head small{display:block;margin-top:3px;color:#ad999c;font-size:9px}.journal-live-r{font-size:14px;font-weight:950}.journal-live-prices{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:5px;margin-top:10px}.journal-live-prices span{min-width:0;padding:7px 5px;border-radius:6px;background:#171012;color:#a99598;font-size:8px}.journal-live-prices b{display:block;margin-top:3px;color:#f5e8e9;font-size:10px;overflow-wrap:anywhere}.journal-live-progress{height:7px;margin-top:10px;border-radius:8px;background:#382126;overflow:hidden}.journal-live-progress span{display:block;height:100%;border-radius:8px;background:linear-gradient(90deg,#a91c2b,#ff6571);transition:width .25s}.journal-live-progress.against span{background:linear-gradient(90deg,#8f2630,#ff737b)}.journal-live-foot{display:flex;justify-content:space-between;gap:8px;margin-top:6px;color:#c5aeb1;font-size:8px}.journal-live-empty p{margin:0;color:#a99598;font-size:10px;line-height:1.5}
.journal-row{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:10px 2px;border-bottom:1px solid #291719}
.journal-row>div:first-child{min-width:0}.journal-row strong{display:block;font-size:11px}.journal-row small{display:block;color:#a99598;font-size:9px;margin-top:3px}
.journal-result{text-align:right;font-size:10px;font-weight:900}.journal-result small{font-size:10px}.journal-result.positive{color:#77df9a}.journal-result.negative{color:#ff737b}.journal-result.open{color:#f0d28a}
.journal-disclaimer{font-size:9px;color:#9f8e91;line-height:1.4;margin:10px 0 0}
@media(max-width:380px){.journal-stats{gap:4px}.journal-stats>div{padding:7px 5px}.journal-stats b{font-size:16px}}
.journal-heading-actions{display:flex;align-items:center;gap:9px}.journal-heading-actions>span{font-size:10px;color:#bbaaad}.journal-filter{position:relative;margin:0;border:1px solid #71303a;border-radius:8px;background:#180d10;z-index:5}.journal-filter>summary{list-style:none;display:flex;align-items:center;justify-content:center;gap:5px;min-width:38px;min-height:36px;padding:5px 8px;cursor:pointer;font-size:10px;font-weight:900;color:#f0c5c8}.journal-filter>summary::-webkit-details-marker{display:none}.journal-hamburger{font-size:22px;line-height:1;color:#ff5968}.journal-filter-current{color:#ff8791;font-size:9px}.journal-filter-options{position:absolute;right:0;top:calc(100% + 6px);width:174px;display:grid;grid-template-columns:1fr;gap:6px;padding:9px;border:1px solid #71303a;border-radius:9px;background:#10090b;box-shadow:0 8px 24px #000b;z-index:20}.journal-filter-options{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;padding:0 10px 10px}.journal-period-choice{border:1px solid #452027;border-radius:8px;background:#1b1013;color:#f5dfe1;padding:10px 8px;font-size:11px;text-align:left}.journal-period-list[hidden]{display:none!important}.journal-period-list{padding:4px 0 10px}.journal-periods{margin-top:14px;display:grid;gap:8px}.journal-period{border:1px solid #452027;border-radius:10px;background:#0c090a;overflow:hidden}.journal-period summary{list-style:none;cursor:pointer;display:flex;align-items:center;justify-content:space-between;padding:12px;font-size:11px;font-weight:900;color:#f0c5c8}.journal-period summary::-webkit-details-marker{display:none}.journal-period summary:before{content:"›";font-size:18px;margin-right:8px;transition:transform .15s}.journal-period[open] summary:before{transform:rotate(90deg)}.journal-period summary span:first-of-type{margin-right:auto}.journal-period summary span:last-child{color:#bbaaad;font-size:10px}.journal-period-body{padding:0 10px 8px}.trade-monitor{margin-top:11px;padding:11px;border:1px solid #542027;border-radius:11px;background:#10090a}
.trade-monitor-head{display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:11px}
.trade-monitor-head strong{letter-spacing:.04em}.trade-monitor-head span{font-size:15px;font-weight:950}
.trade-monitor-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-top:9px}
.trade-monitor-grid>div{padding:8px;background:#090707;border-radius:8px;min-width:0}
.trade-monitor-grid small{display:block;color:#bbaaad;font-size:9px}.trade-monitor-grid b{display:block;font-size:13px;margin-top:3px;overflow-wrap:anywhere}
.trade-monitor .positive{color:#77df9a}.trade-monitor .negative{color:#ff737b}
.trade-validity{margin-top:9px;border:1px solid #452027;border-radius:8px;padding:8px;background:#0a0708}
.trade-validity summary{cursor:pointer;list-style:none;font-size:10px;font-weight:850;color:#f0c5c8;display:flex;align-items:center;gap:7px}
.trade-validity summary::-webkit-details-marker{display:none}
.validity-arrow{display:inline-flex;align-items:center;justify-content:center;width:17px;height:17px;border-radius:50%;background:#35171c;color:#ff9ba1;font-size:17px;line-height:1;transition:transform .15s}
.trade-validity[open] .validity-arrow{transform:rotate(90deg)}
.validity-content{padding:9px 2px 2px;font-size:10px;line-height:1.5;color:#c9b9bb}
.validity-content p{margin:5px 0}.validity-content small{color:#9f8e91}
.trade-monitor-bar{height:7px;background:#3a171b;border-radius:20px;overflow:hidden;margin-top:9px}
.trade-monitor-bar span{display:block;height:100%;background:#77df9a;border-radius:20px}.trade-monitor-bar.against span{background:#ff737b}
.trade-monitor-note{display:block;color:#aa999b;font-size:9px;line-height:1.45;margin-top:7px}\n.signal-reason{font-size:11px;color:#aaa;line-height:1.5;margin-top:10px}.signal-foot{font-size:10px;color:#777;margin-top:10px;padding-top:8px;border-top:1px solid #292929}\n@media(min-width:760px){.signal-cards{grid-template-columns:repeat(2,minmax(0,1fr))}}\n@media(max-width:420px){.stage-row{grid-template-columns:25px minmax(0,1fr) auto;gap:6px;padding:8px}.stage-name{font-size:11px}.stage-detail{font-size:10px}.stage-state{font-size:8px}.level-grid{gap:5px}.level-item{padding:7px}}\n/* BLACK + SIGNAL RED visual system */\n:root{color-scheme:dark;--bg:#050505;--panel:#111;--panel2:#0b0b0b;--border:#3b171b;--text:#f7f4f4;--muted:#b5a4a6;--blue:#ff303b;--green:#77df9a;--red:#ff303b}\nbody{background:#050505;color:#f7f4f4}\nheader,.bottomnav{background:rgba(5,5,5,.97);border-color:#4a171d}\n.logo{background:linear-gradient(145deg,#ff303b,#8c0712);color:#fff;box-shadow:0 0 18px #ff202533}\n.livepill{color:#ff747b;background:#26090d;border:1px solid #76202a}\n.panel,.signal-card{background:linear-gradient(150deg,#171011,#0c0a0a);border:1px solid #42171d;box-shadow:0 10px 28px #0008}\nbutton{background:#1b0d0f;border-color:#542027;color:#fff}\nbutton:hover,button.active,.navbtn.active{background:#4a1018;border-color:#ff303b;color:#fff}\n.navbtn{color:#a88f92}.navbtn.active{box-shadow:inset 0 0 0 1px #ff303b}\n.homehero{background:radial-gradient(circle at 100% 0%,#5a101b 0,#1b090d 42%,#0b0909 100%);border-color:#76202a;box-shadow:0 12px 32px #ff172012}\n.homehero p,.sub,.muted{color:#bbaaad}\n.market,.market.selected{background:#110b0c;border-color:#542027}\n.market.selected{box-shadow:0 0 0 1px #ff303b55,0 0 20px #ff202018}\n.market .coin{background:#3a1118;color:#ff727a}\n.chart-wrap,.stat,.upload,.result{background:#090707;border-color:#42171d}\n.btn-main,.photo-actions .done{background:linear-gradient(135deg,#ff303b,#a50919);color:#fff;border:1px solid #ff626a;box-shadow:0 7px 22px #ff172033}\n.signal-card.best{border-color:#ff303b;box-shadow:0 0 0 1px #ff303b22,0 10px 28px #0008}\n.signal-pill{background:#281014;color:#f6dfe1;border-color:#67212b}\n.signal-pill.buy{background:#10291a;color:#8fe2a9;border-color:#39714a}\n.signal-pill.sell{background:#3a0d14;color:#ff9ba1;border-color:#a52a36}\n.signal-pill.wait{background:#251316;color:#ffb4b8;border-color:#6e2931}\n.signal-meta{background:#110a0b;border-color:#4a171d;color:#d1bfc1}\n.signal-metric,.signal-level,.level-item,.stage-row{background:#0a0808;border-color:#35171b}\n.stage-bullet.done{background:#123522;border-color:#28734a;color:#7ce2a7}\n.stage-bullet.fail{background:#451018;border-color:#a52a36;color:#ffaaaa}\n.signal-progress span{background:linear-gradient(90deg,#b5091b,#ff424d)}\n.entry-item{background:#102217;border-color:#39714a}\n.chat-panel{background:linear-gradient(180deg,#10090a,#080707);border-color:#4b171e;border-radius:20px;box-shadow:0 15px 40px #000b}\n.chat-head{border-color:#4a171d}\n.gemini-mark{background:linear-gradient(145deg,#ff3b46,#9b0715);color:#fff;box-shadow:0 0 22px #ff263044}\n.gemini-mark.large{box-shadow:0 0 28px #ff263055}\n.chat-welcome h2{color:#fff}\n.chat-bubble{border-color:#492027;border-radius:18px}\n.chat-bubble.user{background:linear-gradient(135deg,#58131d,#2a0b10);border-color:#a52a36}\n.chat-bubble.assistant{background:#151011;border-color:#3c1a20}\n.chat-composer{background:#090707;border-color:#79232d;box-shadow:0 0 0 1px #ff303b18}\n.chat-composer:focus-within{border-color:#ff303b;box-shadow:0 0 0 2px #ff303b30}\n.chat-composer button{background:linear-gradient(135deg,#ff303b,#a50919);color:#fff}\n.chat-composer textarea::placeholder{color:#8f777a}\n.gemini-launcher{border:2px solid #ff7b82;background:radial-gradient(circle at 32% 24%,#ff9da2 0%,#ff303b 38%,#7b0712 82%);color:#fff;box-shadow:0 0 12px #ff303b99,0 0 30px #ff303b55,0 8px 28px #000b;animation:redGeminiGlow 2.2s ease-in-out infinite}\n@keyframes redGeminiGlow{0%,100%{box-shadow:0 0 10px #ff303b88,0 0 24px #ff303b44,0 8px 25px #000b}50%{box-shadow:0 0 18px #ff303b,0 0 38px #ff303b88,0 8px 28px #000b}}\n.chart-modal{background:#000e}\n.chart-modal-head button{background:#3a0d14;border-color:#a52a36}\n.snapshot-card{background:#10090a;border-color:#42171d}\n.snapshot-card strong{color:#ff747b}\n@media(prefers-reduced-motion:reduce){.gemini-launcher{animation:none}}\n.calendar-panel{border-color:#42171d;background:linear-gradient(150deg,#171011,#0c0a0a);box-shadow:0 10px 28px #0008}.calendar-heading{display:flex;align-items:center;justify-content:space-between;gap:10px}.calendar-heading .sub{margin-bottom:10px}.calendar-refresh{width:38px;height:38px;padding:0;font-size:19px;flex-shrink:0}.calendar-filters{display:flex;gap:7px;overflow-x:auto;padding:2px 0 11px}.calendar-filters button{padding:7px 12px;border-radius:99px;font-size:10px;background:#110a0b;border-color:#4a171d;color:#bbaaad}.calendar-filters button.active{background:#4a1018;border-color:#ff303b;color:#fff}.calendar-alert{padding:9px 11px;border-radius:10px;background:#110a0b;border:1px solid #4a171d;color:#d1bfc1;font-size:11px;margin-bottom:9px}.calendar-alert.warning{border-color:#a52a36;background:#3a0d14;color:#ffb4b8}.calendar-list{display:grid;gap:8px}.calendar-event{display:grid;grid-template-columns:65px minmax(0,1fr);gap:10px;padding:10px;border:1px solid #35171b;border-radius:12px;background:#0a0808}.calendar-time{font-size:11px;font-weight:850;color:#ff9ba1;line-height:1.4}.calendar-time small{display:block;color:#9b8588;font-size:9px;font-weight:600}.calendar-event-main{min-width:0}.calendar-event-top{display:flex;align-items:center;gap:6px;flex-wrap:wrap}.calendar-currency{font-size:9px;font-weight:900;padding:3px 6px;border-radius:5px;background:#3a1118;color:#ffb4b8}.calendar-impact{font-size:9px;font-weight:850;text-transform:uppercase}.calendar-impact.high{color:#ff7b83}.calendar-impact.medium{color:#f0c875}.calendar-impact.low{color:#a99a9c}.calendar-event-title{font-size:12px;font-weight:800;margin-top:4px;line-height:1.35}.calendar-values{display:flex;gap:12px;flex-wrap:wrap;margin-top:5px;color:#a88f92;font-size:10px}.calendar-values b{color:#f0e5e6;font-weight:750}.calendar-countdown{font-size:10px;color:#77df9a;margin-top:4px;font-weight:800}.calendar-empty{padding:14px;text-align:center;color:#a88f92;font-size:12px;border:1px dashed #542027;border-radius:11px}.calendar-foot{font-size:9px;color:#8f777a;margin-top:10px}@media(min-width:760px){.calendar-list{grid-template-columns:repeat(2,minmax(0,1fr))}} .watchlist-tabs{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:7px;margin:12px 0}.watchlist-tabs button{padding:10px 4px;font-size:11px;border-radius:10px}.watchlist-tabs button.active{background:#4a1018;border-color:#ff303b;color:#fff}.gemini-overlay{display:none;position:fixed;inset:0;z-index:10000;background:#050505;padding:0;overflow:hidden}.gemini-overlay.open{display:flex;flex-direction:column;align-items:stretch;justify-content:flex-start}.gemini-overlay>.section-title,.gemini-overlay>.sub{display:none}.gemini-overlay .chat-panel{width:100%;height:100%;height:100dvh;max-height:none;min-height:0;flex:1;margin:0;padding:calc(10px + env(safe-area-inset-top)) 12px calc(10px + env(safe-area-inset-bottom));border:0;border-radius:0;box-shadow:none;overflow:hidden}.gemini-overlay .chat-head{flex-shrink:0;padding:6px 0 12px}.gemini-overlay .chat-messages{min-height:0}.gemini-overlay .chat-composer{flex-shrink:0}.gemini-overlay #closeGeminiBtn{margin-left:0;min-width:42px;min-height:42px;font-size:23px;background:#250b0f;border-color:#7a202a;color:#fff}.gemini-overlay #newChatBtn{margin-left:auto!important}@media(max-width:380px){.watchlist-tabs{gap:4px}.watchlist-tabs button{font-size:10px;padding:9px 2px}}\n/* Compact one-line mobile navigation */\n.bottomnav{grid-template-columns:repeat(4,minmax(0,1fr));gap:5px;padding:7px 8px calc(7px + env(safe-area-inset-bottom));}\n.navbtn{flex-direction:row;gap:7px;min-height:46px;padding:9px 5px;white-space:nowrap;font-size:12px;}\n.navbtn .ico{font-size:17px;flex:0 0 auto;}\n@media(max-width:360px){.navbtn{font-size:11px;gap:5px;padding-left:2px;padding-right:2px}.bottomnav{gap:3px;padding-left:5px;padding-right:5px}}\n.market-rank-board{display:grid;gap:7px;margin:12px 0 16px}.market-rank-row{display:grid;grid-template-columns:30px minmax(0,1fr) auto;align-items:center;gap:9px;background:#110b0c;border:1px solid #542027;border-radius:11px;padding:10px}.market-rank-number{font-size:13px;font-weight:900;color:#ff737d;text-align:center}.market-rank-name{font-size:13px;font-weight:800}.market-rank-meta{font-size:10px;color:#bbaaad;margin-top:3px}.market-rank-value{font-size:15px;font-weight:900;color:#ff8c94;font-variant-numeric:tabular-nums}.market-rank-track{height:4px;background:#342025;border-radius:9px;overflow:hidden;margin-top:6px}.market-rank-track span{display:block;height:100%;background:linear-gradient(90deg,#9f1831,#ff5360);border-radius:9px}.market-rank-head{display:flex;justify-content:space-between;align-items:center;gap:8px;margin:14px 0 6px}.market-rank-head strong{font-size:14px}.market-rank-head span{font-size:10px;color:#bbaaad}\n .market-loading-grid{display:grid;grid-template-columns:1fr;gap:10px}.market-loading-card{border:1px solid var(--border,#293747);background:var(--panel,#121c2a);border-radius:12px;padding:12px}.market-loading-head{display:flex;justify-content:space-between;align-items:center;margin-bottom:8px}.market-loading-head span{font-weight:700;color:var(--accent,#6ed3a1)}.market-loading-bar{height:8px;background:rgba(120,140,160,.18);border-radius:99px;overflow:hidden}.market-loading-bar span{display:block;height:100%;background:linear-gradient(90deg,#39a980,#83e3b4);transition:width .25s ease}.market-loading-card small{display:block;margin-top:7px;color:var(--muted,#8fa3b9)}.session-mode-controls{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin:10px 0}.session-mode-controls label{display:flex;align-items:center;gap:6px;color:#a9b9ca;font-size:12px}.session-mode-controls select{background:#101b29;color:#f1f5f9;border:1px solid #34465c;border-radius:8px;padding:7px 10px;font:inherit}.session-mode-controls #sessionModeStatus{font-size:11px;color:#94a9c0}.liquidity-activity{display:grid;gap:6px;margin:9px 0 12px}.liquidity-activity-item{background:#0a0808;border:1px solid #35171b;border-radius:9px;padding:8px}.liquidity-activity-top{display:flex;justify-content:space-between;align-items:center;gap:8px}.liquidity-activity-top strong{font-size:10px;color:#f3e7e8}.liquidity-status{font-size:8px;font-weight:900;color:#bbaaad;text-align:right}.liquidity-status.approaching{color:#f0c875}.liquidity-status.swept{color:#ff9ba1}.liquidity-status.potential{color:#8fe2a9}.liquidity-activity-detail{font-size:9px;color:#bbaaad;line-height:1.4;margin-top:5px}</style><script src=\"https://unpkg.com/lightweight-charts@5.0.8/dist/lightweight-charts.standalone.production.js\"></script><script src=\"https://cdnjs.cloudflare.com/ajax/libs/microsoft-signalr/8.0.0/signalr.min.js\"></script><link rel=\"manifest\" href=\"/api/manifest.webmanifest?v=831\"><meta name=\"mobile-web-app-capable\" content=\"yes\"><meta name=\"apple-mobile-web-app-capable\" content=\"yes\"><meta name=\"apple-mobile-web-app-status-bar-style\" content=\"black-translucent\"><meta name=\"apple-mobile-web-app-title\" content=\"Analyzer Pro\"><link rel=\"icon\" type=\"image/svg+xml\" href=\"/api/app-icon.svg\"></head>\n<body>\n<header><div class=\"brand\"><div class=\"logo\">A</div><div><h1>Analyzer Pro</h1><small>13 GLOBAL MARKETS · GEMINI AI</small></div></div><span class=\"livepill\">● MARKET VIEW</span></header>\n<main>\n<section class=\"view active\" id=\"homeView\"><div class=\"homehero\"><h2>Economic Calendar</h2><p>Upcoming USD, EUR and GBP events · all times in East Africa Time (EAT).</p></div><div class=\"panel calendar-panel\"><div class=\"calendar-heading\"><div><div class=\"section-title\">Economic Calendar</div><p class=\"sub\">USD, EUR and GBP economic events · East Africa Time</p></div><button id=\"refreshCalendar\" type=\"button\" class=\"calendar-refresh\">↻</button></div><div class=\"calendar-filters\" id=\"calendarFilters\"><button class=\"active\" data-currency=\"ALL\">ALL</button><button data-currency=\"USD\">USD</button><button data-currency=\"EUR\">EUR</button><button data-currency=\"GBP\">GBP</button></div><div class=\"calendar-alert\" id=\"calendarAlert\">Loading upcoming market events…</div><div class=\"calendar-list\" id=\"calendarEvents\"><div class=\"calendar-empty\">Connecting to economic calendar…</div></div><div class=\"calendar-foot\" id=\"calendarUpdated\">Source: Forex Factory · Times shown in EAT</div></div><div class=\"panel news-panel\"><div class=\"calendar-heading\"><div><div class=\"section-title\">Latest Market News</div><p class=\"sub\">Financial headlines · live RSS updates</p></div><button id=\"refreshNews\" type=\"button\" class=\"calendar-refresh\">↻</button></div><div id=\"marketNewsList\" class=\"calendar-list\"><div class=\"calendar-empty\">Loading market headlines…</div></div><div id=\"marketNewsUpdated\" class=\"calendar-foot\">Source: Free financial news feeds</div></div><div class=\"panel\"><strong>Trading news at a glance</strong><p class=\"sub\">Check high-impact events before choosing a setup.</p><div class=\"market-actions\"><button type=\"button\" data-nav-view=\"watchlist\">Open Watchlist</button><button type=\"button\" data-nav-view=\"market\">View Signals</button></div></div></section><section class=\"view\" id=\"watchlistView\"><div class=\"homehero\"><h2>Market Watchlist</h2><p>16 global markets · select a category, then open a live chart or ask Gemini.</p></div><div class=\"watchlist-tabs\" id=\"watchlistTabs\"><button class=\"active\" data-category=\"Forex\">Forex</button><button data-category=\"Indices\">Indices</button><button data-category=\"Commodities\">Commodities</button><button data-category=\"Crypto\">Crypto</button></div><div class=\"panel\"><div class=\"section-title\" id=\"watchlistCategoryTitle\">Forex markets</div><p class=\"sub\" id=\"watchlistCategoryCount\">7 instruments</p><div class=\"market-grid\" id=\"watchlistMarkets\"></div></div><div class=\"chart-modal\" id=\"chartModal\" aria-hidden=\"true\"><div class=\"chart-modal-card\"><div class=\"chart-modal-head\"><strong id=\"chartModalTitle\">Live chart</strong><button id=\"closeChartModal\" type=\"button\">Close chart</button></div><div class=\"panel\" id=\"chartPanel\"><div class=\"chart-head\"><div><div class=\"chart-title\" id=\"chartSymbolTitle\">EUR/USD</div><div class=\"sub\" id=\"chartFeedStatus\">Connecting to market feed…</div></div><div style=\"display:flex;align-items:center;gap:8px\"><div class=\"chart-price\" id=\"chartPrice\">—</div><button id=\"chartFullPageBtn\" title=\"Open full-page chart\">⛶ Full page</button></div></div><div class=\"timeframes\" id=\"tfButtons\"></div><div class=\"chart-wrap\" id=\"chartContainer\"></div><div class=\"statrow\"><div class=\"stat\"><label>Last close</label><strong id=\"lastClose\">—</strong></div><div class=\"stat\"><label>Change</label><strong id=\"change\">—</strong></div><div class=\"stat\"><label>Candles</label><strong id=\"barsCount\">—</strong></div></div><div class=\"message\" id=\"chartMessage\">Choose a market.</div></div></div></section><section class=\"view\" id=\"marketView\"><div class=\"signal-top\"><div><div class=\"section-title\">SMC / ICT Market Signals</div><p class=\"sub\">13 markets · six-stage session-aware scanner</p></div><button id=\"refreshSignals\" type=\"button\">↻ Refresh</button></div><div class=\"signal-meta\"><span id=\"signalStatus\">Connecting to market scanner…</span><span id=\"signalUpdated\">Waiting for first scan</span></div><div class="signal-meta"><span>● LIVE SCANNING · ASIAN · LONDON · NEW YORK</span><span>Market-driven six-stage progress</span></div><div class=\"signal-method panel\"><strong>Strategy sequence</strong><p class=\"sub\">Context → Six Liquidity Levels (PDH/PDL, Session High/Low, confirmed Swing High/Low) → Liquidity Sweep → Swing Break Confirmation (M5) → Next-Candle Entry (M1) → Risk & Execution Validation. Minimum reward-to-risk: 1:1.5.</p></div><div class=\"signal-cards\" id=\"signalCards\"><div class=\"panel\">Loading top-ranked market opportunities…</div></div></section><section class=\"view\" id=\"journalView\"><div class=\"section-title\">Trade Journal</div><p class=\"sub\">Completed and active setups · EAT timestamps · planned risk/reward.</p><div id=\"journalContent\"><div class=\"panel\">Waiting for the first market scan…</div></div></section>\n<section class=\"gemini-overlay\" id=\"geminiView\" aria-hidden=\"true\"><div class=\"section-title\">Gemini AI</div><p class=\"sub\">Ask about trading, school, technology, writing, or anything else.</p><div class=\"panel chat-panel\"><div class=\"chat-head\"><div class=\"gemini-mark\">G</div><div><strong>Gemini assistant</strong><div class=\"sub\">General-purpose AI · Powered by Gemini</div></div><button id=\"closeGeminiBtn\" type=\"button\" aria-label=\"Back to previous page\" title=\"Back\" style=\"min-width:42px;min-height:42px;font-size:22px\">←</button><button id=\"newChatBtn\" style=\"margin-left:auto\">New chat</button></div><div id=\"chatMessages\" class=\"chat-messages\"><div class=\"chat-welcome\"><div class=\"gemini-mark large\">G</div><h2>What can I help you with?</h2><p>Ask any question. No chart uploads required.</p><div class=\"suggestions\"><button data-prompt=\"Explain a trading concept in simple terms.\">Explain a trading concept</button><button data-prompt=\"Help me create a study timetable for this week.\">Create a study plan</button><button data-prompt=\"Explain a difficult topic step by step.\">Learn something new</button></div></div></div><form id=\"chatForm\" class=\"chat-composer\"><textarea id=\"chatInput\" rows=\"1\" maxlength=\"6000\" placeholder=\"Ask Gemini anything…\" aria-label=\"Message Gemini\"></textarea><button id=\"sendChatBtn\" type=\"submit\" aria-label=\"Send message\">↑</button></form><div id=\"chatStatus\" class=\"message\">Gemini can make mistakes. Check important information.</div></div></section></main>\n<button id=\"geminiLauncher\" class=\"gemini-launcher\" type=\"button\" aria-label=\"Open Gemini assistant\" title=\"Open Gemini\">G</button><nav class=\"bottomnav\" aria-label=\"Main navigation\"><button class=\"navbtn active\" data-view=\"home\" type=\"button\" data-nav-view=\"home\" onclick=\"event.preventDefault();event.stopPropagation();if(window.navigate){window.navigate('home')}else{document.querySelectorAll('.view').forEach(v=>v.classList.remove('active'));document.getElementById('homeView').classList.add('active');window.scrollTo(0,0)}\"><span class=\"ico\">⌂</span>Home</button><button class=\"navbtn\" data-view=\"watchlist\" type=\"button\" data-nav-view=\"watchlist\" onclick=\"event.preventDefault();event.stopPropagation();if(window.navigate){window.navigate('watchlist')}else{document.querySelectorAll('.view').forEach(v=>v.classList.remove('active'));document.getElementById('watchlistView').classList.add('active');window.scrollTo(0,0)}\"><span class=\"ico\">◈</span>Watchlist</button><button class=\"navbtn\" data-view=\"market\" type=\"button\" data-nav-view=\"market\" onclick=\"event.preventDefault();event.stopPropagation();if(window.navigate){window.navigate('market')}else{document.querySelectorAll('.view').forEach(v=>v.classList.remove('active'));document.getElementById('marketView').classList.add('active');window.scrollTo(0,0)}\"><span class=\"ico\">▥</span>Market</button><button class=\"navbtn\" data-view=\"journal\" type=\"button\" data-nav-view=\"journal\" onclick=\"event.preventDefault();event.stopPropagation();if(window.navigate){window.navigate('journal')}else{document.querySelectorAll('.view').forEach(v=>v.classList.remove('active'));document.getElementById('journalView').classList.add('active');window.scrollTo(0,0)}\"><span class=\"ico\">▤</span>Journal</button></nav>\n<script>\nconst symbols=[{id:\"EURUSD\",title:\"EUR/USD\",short:\"EUR/USD\",icon:\"€\"},{id:\"GBPUSD\",title:\"GBP/USD\",short:\"GBP/USD\",icon:\"£\"},{id:\"USDJPY\",title:\"USD/JPY\",short:\"USD/JPY\",icon:\"¥\"},{id:\"AUDUSD\",title:\"AUD/USD\",short:\"AUD/USD\",icon:\"A$\"},{id:\"USDCAD\",title:\"USD/CAD\",short:\"USD/CAD\",icon:\"C$\"},{id:\"USDCHF\",title:\"USD/CHF\",short:\"USD/CHF\",icon:\"Fr\"},{id:\"NZDUSD\",title:\"NZD/USD\",short:\"NZD/USD\",icon:\"NZ$\"},{id:\"US30\",title:\"US30\",short:\"Dow Jones\",icon:\"DJ\"},{id:\"US500\",title:\"US500\",short:\"S&P 500\",icon:\"S&P\"},{id:\"DXY\",title:\"DXY\",short:\"US Dollar Index\",icon:\"$\"},{id:\"XAUUSD\",title:\"Gold\",short:\"XAU/USD\",icon:\"Au\"},{id:\"XAGUSD\",title:\"Silver\",short:\"XAG/USD\",icon:\"Ag\"},{id:\"BTCUSD\",title:\"Bitcoin\",short:\"BTC/USD\",icon:\"₿\"}];\nconst timeframes=['1m','5m','15m','30m','1h','4h','1d'];let selectedSymbol='EURUSD',selectedTf='5m',chartHasData=false,pendingFile=null,pendingTf=null,chart=null,series=null,resizeObserver=null,chartStarted=false,requestCounter=0,uploads={},chartPollTimer=null,liveConnection=null,liveConnected=false,lastLiveBar=null,lastTickAt=0;\nconst $=id=>document.getElementById(id);\nfunction navIcon(view){return {home:'⌂',trade:'▥',charts:'⌁',ai:'✧',settings:'⚙'}[view]||'•'}\nlet journalSnapshotBusy=false,journalSnapshotLoaded=false;
async function loadJournalSnapshot(){
 if(journalSnapshotBusy)return;journalSnapshotBusy=true;
 const root=$('journalContent');
 if(!journalSnapshotLoaded)root.innerHTML='<div class="panel">Loading saved trade history…</div>';
 try{
  const response=await fetch('/api/journal',{cache:'no-store',signal:AbortSignal.timeout(15000)}),data=await response.json().catch(()=>({}));
  if(!response.ok&&!Array.isArray(data.records))throw Error(data.error||'Journal history unavailable ('+response.status+')');
  const records=Array.isArray(data.records)?data.records:[],failures=Array.isArray(data.readFailures)?data.readFailures:[];
  const key=x=>String(x.setupId||[x.symbol||'',x.createdAt||x.at||'',x.status||'',x.direction||''].join('|')),unique=new Map();
  for(const item of records){const status=String(item.status||'').toUpperCase();if(!['OPEN','WIN','LOSS'].includes(status))continue;const normalized={...item,status},old=unique.get(key(normalized));if(!old||Number(normalized.closedAt||normalized.createdAt||normalized.at||0)>=Number(old.closedAt||old.createdAt||old.at||0))unique.set(key(normalized),normalized)}
  const all=[...unique.values()].sort((a,b)=>Number(b.closedAt||b.createdAt||b.at||0)-Number(a.closedAt||a.createdAt||a.at||0));
  const wins=all.filter(x=>x.status==='WIN').length,losses=all.filter(x=>x.status==='LOSS').length,opens=all.filter(x=>x.status==='OPEN').length,closed=wins+losses;
  const eatDate=v=>new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Nairobi',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(Number(v||0)*1000));
  const today=eatDate(Date.now()/1000),offset=v=>Math.round((Date.parse(today+'T00:00:00Z')-Date.parse(eatDate(v)+'T00:00:00Z'))/86400000);
  const groups=[{id:'today',label:'Today',min:0,max:0},{id:'yesterday',label:'Yesterday',min:1,max:1},{id:'week',label:'This week',min:0,max:6},{id:'lastWeek',label:'Last week',min:7,max:13},{id:'month',label:'Last month',min:14,max:30},{id:'older',label:'Older',min:31,max:99999},{id:'all',label:'All history',min:0,max:99999}],selected=groups.some(g=>g.id===(window.analyzerJournalPeriod||'all'))?(window.analyzerJournalPeriod||'all'):'all';
  const formatEAT=v=>{const t=Number(v);return Number.isFinite(t)&&t>0?new Intl.DateTimeFormat('en-KE',{timeZone:'Africa/Nairobi',year:'numeric',month:'short',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).format(new Date(t*1000))+' EAT':'Unavailable'};
  const formatDuration=(start,end)=>{const a=Number(start),b=Number(end)||Date.now()/1000;if(!Number.isFinite(a)||a<=0)return 'Unavailable';const sec=Math.max(0,Math.floor(b-a)),h=Math.floor(sec/3600),m=Math.floor((sec%3600)/60),ss=sec%60;return (h?h+'h ':'')+(m?m+'m ':'')+ss+'s'};
  const rows=items=>items.map(x=>{const start=Number(x.createdAt||x.at||0),end=Number(x.closedAt||0),entry=x.plan?.entry??'—',stop=x.plan?.stopLoss??'—',r=x.status==='OPEN'?Number(x.liveR||0):Number(x.finalR||0),timeRows='<small>STARTED · '+formatEAT(start)+'</small><small>'+(x.status==='OPEN'?'ELAPSED · '+formatDuration(start):'ENDED · '+formatEAT(end)+' · DURATION · '+formatDuration(start,end))+'</small>';return '<div class="journal-row"><div><strong>'+escHtml(x.symbol||'—')+' · '+escHtml(x.direction||'—')+'</strong>'+timeRows+'<small>Entry '+escHtml(String(entry))+' · SL '+escHtml(String(stop))+'</small></div><div class="journal-result '+(x.status==='WIN'?'positive':x.status==='LOSS'?'negative':'open')+'">'+x.status+'<small>'+(r>=0?'+':'')+r.toFixed(2)+'R</small></div></div>'}).join('');
  const active=all.filter(x=>x.status==='OPEN'),activeHtml=active.length?'<section class="journal-live-section"><div class="journal-live-heading"><strong>LIVE · OPEN TRADES</strong><b>'+active.length+' ACTIVE</b></div>'+rows(active)+'</section>':'<section class="journal-live-section journal-live-empty"><div class="journal-live-heading"><strong>LIVE · OPEN TRADES</strong><b>0 ACTIVE</b></div><p>No active trades right now. Your completed trade history remains available below.</p></section>';
  const periodHtml=groups.map(g=>{const items=all.filter(x=>{const d=offset(x.closedAt||x.createdAt||x.at||0);return d>=g.min&&d<=g.max});return '<div class="journal-period-list" data-journal-period="'+g.id+'" '+(g.id===selected?'':'hidden')+'>'+(rows(items)||(all.length===0&&g.id==="all"?'<p class="sub">No saved trade records yet. This history is independent of the current Market-page stages and will remain visible when no setup has reached Stage 6.</p>':'<p class="sub">No trades in this period.</p>'))+'</div>'}).join('');
  const todayClosed=all.filter(x=>x.status!=='OPEN'&&eatDate(x.closedAt||x.createdAt||x.at||0)===today),todayWins=todayClosed.filter(x=>x.status==='WIN').length;
  const warning=failures.length?'<p class="journal-disclaimer">HISTORY READ WARNING · '+failures.length+' market storage read(s) failed: '+escHtml(failures.map(x=>x.symbol).join(', '))+'. Counts may be incomplete; stored records were not changed.</p>':'';
  const menu='<details class="journal-filter"><summary><span class="journal-hamburger">☰</span><span>TRADE HISTORY</span><span class="journal-filter-current">'+escHtml(groups.find(g=>g.id===selected).label.toUpperCase())+'</span></summary><div class="journal-filter-options">'+groups.map(g=>'<button type="button" class="journal-period-choice" data-period="'+g.id+'">'+g.label+'</button>').join('')+'</div></details>';
  root.innerHTML='<section class="trade-journal"><div class="journal-heading"><strong>TRADE PERFORMANCE</strong><div class="journal-heading-actions"><span>'+all.length+' records</span>'+menu+'<button type="button" onclick="window.loadJournalSnapshot()" aria-label="Refresh journal">↻</button></div></div>'+warning+'<div class="journal-stats"><div><small>TODAY · WIN RATE</small><b>'+(todayClosed.length?(todayWins/todayClosed.length*100).toFixed(1):'0.0')+'%</b><small>'+todayWins+' wins · '+(todayClosed.length-todayWins)+' losses</small></div><div><small>ALL-TIME · WIN RATE</small><b>'+(closed?(wins/closed*100).toFixed(1):'0.0')+'%</b><small>'+wins+' wins · '+losses+' losses</small></div><div><small>ACTIVE TRADES</small><b>'+opens+'</b><small>Still monitored</small></div></div>'+activeHtml+'<div class="journal-periods">'+periodHtml+'</div><p class="journal-disclaimer">WIN/LOSS uses Analyzer Pro planned TP/SL levels, not broker-account cash P&amp;L.</p></section>';
  journalSnapshotLoaded=true;
  if(!failures.length&&!all.length)root.querySelector('.journal-period-list[data-journal-period="today"]')?.insertAdjacentHTML('beforeend','<p class="sub">No trades recorded yet. The Journal is ready for the next validated trade.</p>');
 }catch(error){
  if(!journalSnapshotLoaded)root.innerHTML='<section class="trade-journal"><div class="journal-heading"><strong>TRADE PERFORMANCE</strong><span>History unavailable</span></div><div class="journal-live-section journal-live-empty"><div class="journal-live-heading"><strong>LIVE · OPEN TRADES</strong><b>0 ACTIVE</b></div><p>There are no active trades. Saved history could not be loaded: '+escHtml(error.message||error)+'</p></div></section>';
 }finally{journalSnapshotBusy=false}
}
window.loadJournalSnapshot=loadJournalSnapshot;
// Journal refreshes on entry to the Journal view. Avoid polling all 14 Durable Objects every 30 seconds; live trade prices update over the tick feed.
function navigate(view){const target=$(String(view||'')+'View');if(!target)return false;document.querySelectorAll('.view').forEach(v=>v.classList.remove('active'));target.classList.add('active');document.querySelectorAll('.navbtn').forEach(b=>b.classList.toggle('active',(b.dataset.view||b.dataset.navView)===view));if(view==='market')refreshSignals(true,true);if(view==='watchlist')renderMarkets();if(view==='journal')loadJournalSnapshot();if(view==='market'&&chart){setTimeout(()=>{chart.applyOptions({width:$('chartContainer').clientWidth,height:$('chartContainer').clientHeight});chart.timeScale().scrollToRealTime()},70)}window.scrollTo({top:0,behavior:'instant'});return true}\nwindow.navigate=navigate;\ndocument.addEventListener('click',e=>{const choice=e.target.closest('.journal-period-choice');if(choice){const id=choice.dataset.period;window.analyzerJournalPeriod=id;document.querySelectorAll('.journal-period-list').forEach(el=>el.hidden=el.dataset.journalPeriod!==id);const labels={today:'TODAY',yesterday:'YESTERDAY',week:'THIS WEEK',lastWeek:'LAST WEEK',month:'LAST MONTH',older:'OLDER',all:'ALL HISTORY'};const current=document.querySelector('.journal-filter-current');if(current)current.textContent=labels[id]||'TODAY';const menu=choice.closest('.journal-filter');if(menu)menu.open=false;return;}const b=e.target.closest('.navbtn,[data-nav-view]');if(!b)return;const view=b.dataset.view||b.dataset.navView;if(view){e.preventDefault();navigate(view)}});\n(function makeGeminiDraggable(){const b=$('geminiLauncher');let sx=0,sy=0,ox=0,oy=0,moved=false,active=false;\nb.addEventListener('pointerdown',e=>{active=true;moved=false;sx=e.clientX;sy=e.clientY;const r=b.getBoundingClientRect();ox=r.left;oy=r.top;b.setPointerCapture(e.pointerId)});\nb.addEventListener('pointermove',e=>{if(!active)return;const dx=e.clientX-sx,dy=e.clientY-sy;if(Math.abs(dx)+Math.abs(dy)>7)moved=true;if(moved){const x=Math.max(4,Math.min(innerWidth-b.offsetWidth-4,ox+dx)),y=Math.max(4,Math.min(innerHeight-b.offsetHeight-4,oy+dy));b.style.left=x+'px';b.style.top=y+'px';b.style.right='auto';b.style.bottom='auto'}});\nb.addEventListener('pointerup',()=>{active=false;if(moved){b.dataset.dragged='1';setTimeout(()=>delete b.dataset.dragged,250)}});\nb.addEventListener('click',e=>{if(b.dataset.dragged==='1'){e.preventDefault();e.stopImmediatePropagation()}else {$('geminiView').classList.add('open');$('geminiView').setAttribute('aria-hidden','false')}});\n})();\nfunction marketButton(s,selected=false){return '<div class=\"market-card\"><div class=\"market '+(selected?'selected':'')+'\"><span class=\"coin\">'+s.icon+'</span><span><span class=\"marketname\">'+s.title+'</span><span class=\"ticker\">'+s.short+'</span></span><span class=\"arrow\">● LIVE</span></div><div class=\"market-actions\"><button type=\"button\" data-chart-symbol=\"'+s.id+'\">Open chart</button><button type=\"button\" data-chat-symbol=\"'+s.id+'\">Ask Gemini</button></div></div>'}\nasync function refreshHomeSnapshots(){const box=$('homeSnapshots');if(!box)return;const cards=await Promise.all(symbols.filter(s=>s.id==='EURUSD'||s.id==='GBPUSD').map(async s=>{try{const r=await fetch('/api/market-candles?symbol='+encodeURIComponent(s.id)+'&interval=1d',{cache:'no-store'});if(!r.ok)throw Error();const d=await r.json(),a=Array.isArray(d)?d:(d.candles||d.data||d.result||d.ohlc||d.bars||[]);if(!a.length)throw Error();const x=a[a.length-1],p=Number(x.close??x.c),o=Number(x.open??x.o),pct=o?(p-o)/o*100:0;if(!Number.isFinite(p))throw Error();return '<div class=\"snapshot-card\"><small>'+s.title+'</small><strong>'+p.toFixed(5)+'</strong><span style=\"color:'+(pct>=0?'#b8e2c5':'#f0b5b5')+'\">'+(pct>=0?'+':'')+pct.toFixed(2)+'% daily</span></div>'}catch{return '<div class=\"snapshot-card\"><small>'+s.title+'</small><strong>—</strong><span>Feed unavailable</span></div>'}}));box.innerHTML=cards.join('')}\nlet activeMarketCategory='Forex';function marketCategory(id){if(['EURUSD','GBPUSD','USDJPY','AUDUSD','USDCAD','USDCHF','NZDUSD'].includes(id))return 'Forex';if(['US30','US500','DXY'].includes(id))return 'Indices';if(['XAUUSD','XAGUSD','USOIL'].includes(id))return 'Commodities';return 'Crypto'}function renderMarkets(){const list=symbols.filter(s=>marketCategory(s.id)===activeMarketCategory);$('watchlistMarkets').innerHTML=list.map(s=>marketButton(s,s.id===selectedSymbol)).join('');$('watchlistCategoryTitle').textContent=activeMarketCategory+' markets';$('watchlistCategoryCount').textContent=list.length+' instruments';$('watchlistTabs').querySelectorAll('button').forEach(b=>b.classList.toggle('active',b.dataset.category===activeMarketCategory));document.querySelectorAll('[data-chart-symbol]').forEach(b=>b.addEventListener('click',()=>openChart(b.dataset.chartSymbol)));document.querySelectorAll('[data-chat-symbol]').forEach(b=>b.addEventListener('click',()=>openPairChat(b.dataset.chatSymbol)))}$('watchlistTabs').addEventListener('click',e=>{const b=e.target.closest('button[data-category]');if(!b)return;activeMarketCategory=b.dataset.category;renderMarkets()});$('closeGeminiBtn').addEventListener('click',()=>{$('geminiView').classList.remove('open');$('geminiView').setAttribute('aria-hidden','true')});\nfunction openChart(symbol){const previous=selectedSymbol;selectedSymbol=symbol;renderMarkets();const pair=symbols.find(s=>s.id===symbol);$('chartSymbolTitle').textContent=pair.title;$('chartModalTitle').textContent=pair.title+' · Live chart';$('chartModal').classList.add('open');$('chartModal').setAttribute('aria-hidden','false');if(liveConnection&&liveConnected&&previous!==symbol){liveConnection.invoke('Unsubscribe',[previous]).catch(()=>{});liveConnection.invoke('Subscribe',[symbol]).catch(()=>{});}if(chartStarted){setTimeout(()=>{chart.applyOptions({width:$('chartContainer').clientWidth,height:$('chartContainer').clientHeight});loadCandles()},80)}else{setTimeout(initChart,80)}}\nfunction closeChartModal(){$('chartModal').classList.remove('open');$('chartModal').setAttribute('aria-hidden','true');if($('chartPanel').classList.contains('chart-panel-full'))toggleChartFullPage()}\nfunction openPairChat(symbol){activeGeminiSymbol=symbol;const pair=symbols.find(s=>s.id===symbol);$('geminiView').classList.add('open');$('geminiView').setAttribute('aria-hidden','false');$('chatInput').value='Help me review '+pair.title+' using the six-stage SMC/ICT strategy. Explain the liquidity levels and what evidence is needed before an entry.';$('chatInput').focus()}\nfunction buildTfButtons(target,active,handler){$(target).innerHTML=timeframes.map(t=>'<button class=\"'+(t===active?'active':'')+'\" data-tf=\"'+t+'\">'+t.toUpperCase()+'</button>').join('');$(target).querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>handler(b.dataset.tf)))}\nfunction setChartTf(t){selectedTf=t;lastLiveBar=null;buildTfButtons('tfButtons',selectedTf,setChartTf);loadCandles()}buildTfButtons('tfButtons',selectedTf,setChartTf);\n\nlet calendarData=[],calendarCurrency=\"ALL\",calendarBusy=false,calendarFetchedAt=0;\nfunction calTime(d){return new Intl.DateTimeFormat(\"en-KE\",{timeZone:\"Africa/Nairobi\",hour:\"2-digit\",minute:\"2-digit\",hourCycle:\"h23\"}).format(d)}\nfunction calDay(d){return new Intl.DateTimeFormat(\"en-KE\",{timeZone:\"Africa/Nairobi\",weekday:\"short\",day:\"2-digit\",month:\"short\"}).format(d)}\nfunction calCountdown(d){const m=Math.round((d.getTime()-Date.now())/60000);if(m<0)return \"Released\";if(m<1)return \"Starting now\";if(m<60)return \"In \"+m+\" min\";return \"In \"+Math.floor(m/60)+\"h \"+(m%60)+\"m\"}\nfunction renderCalendar(){const root=$(\"calendarEvents\");if(!root)return;const now=Date.now(),filtered=calendarData.filter(x=>calendarCurrency===\"ALL\"||x.currency===calendarCurrency).sort((a,b)=>Date.parse(a.date)-Date.parse(b.date)),future=filtered.filter(x=>Date.parse(x.date)>=now-3600000),shown=(future.length?future:filtered.slice(-6)).slice(0,8),high=calendarData.filter(x=>x.impact===\"High\"&&Date.parse(x.date)>=now).sort((a,b)=>Date.parse(a.date)-Date.parse(b.date))[0],mins=high?Math.round((Date.parse(high.date)-now)/60000):null,alert=$(\"calendarAlert\");if(high&&mins<=180){alert.className=\"calendar-alert warning\";alert.textContent=\"HIGH IMPACT · \"+high.currency+\" · \"+high.title+\" · \"+(mins<=0?\"scheduled now\":calCountdown(new Date(high.date)))+\" EAT\"}else{alert.className=\"calendar-alert\";alert.textContent=high?\"Next high-impact event: \"+high.currency+\" · \"+high.title+\" · \"+calDay(new Date(high.date))+\" at \"+calTime(new Date(high.date))+\" EAT\":\"No upcoming high-impact USD, EUR or GBP events in this week's feed.\"}if(!shown.length){root.innerHTML='<div class=\"calendar-empty\">No matching events are available in the current weekly calendar.</div>';return}root.innerHTML=shown.map(x=>{const d=new Date(x.date),impact=String(x.impact||\"Low\").toLowerCase();return '<article class=\"calendar-event\"><div class=\"calendar-time\">'+calTime(d)+'<small>'+calDay(d)+' · EAT</small></div><div class=\"calendar-event-main\"><div class=\"calendar-event-top\"><span class=\"calendar-currency\">'+escHtml(x.currency)+'</span><span class=\"calendar-impact '+escHtml(impact)+'\">'+escHtml(x.impact||\"Low\")+' impact</span></div><div class=\"calendar-event-title\">'+escHtml(x.title)+'</div><div class=\"calendar-values\"><span>Actual <b>'+escHtml(x.actual||\"—\")+'</b></span><span>Forecast <b>'+escHtml(x.forecast||\"—\")+'</b></span><span>Previous <b>'+escHtml(x.previous||\"—\")+'</b></span></div><div class=\"calendar-countdown\">'+calCountdown(d)+'</div></div></article>'}).join('')}\nasync function refreshCalendar(force=false){if(calendarBusy)return;calendarBusy=true;try{const r=await fetch(\"/api/calendar\"+(force?\"?refresh=\"+Date.now():\"\"),{cache:\"no-store\",signal:AbortSignal.timeout(14000)}),data=await r.json();if(!r.ok&&!data.events?.length)throw Error(data.error||\"Calendar feed unavailable\");calendarData=Array.isArray(data.events)?data.events:[];calendarFetchedAt=Date.now();renderCalendar();$(\"calendarUpdated\").textContent=(data.stale?\"Last successful update · \":\"Updated \")+calTime(new Date(data.fetchedAt||Date.now()))+\" EAT · Source: \"+(data.source||\"Free calendar\")}catch(e){if(!calendarData.length)$(\"calendarEvents\").innerHTML='<div class=\"calendar-empty\">Economic calendar is temporarily unavailable. Please refresh shortly.</div>';$(\"calendarUpdated\").textContent=\"Calendar feed delayed · \"+String(e.message||e)}finally{calendarBusy=false}}\n$(\"calendarFilters\").addEventListener(\"click\",e=>{const b=e.target.closest(\"button[data-currency]\");if(!b)return;calendarCurrency=b.dataset.currency;$(\"calendarFilters\").querySelectorAll(\"button\").forEach(x=>x.classList.toggle(\"active\",x===b));renderCalendar()});\n$(\"refreshCalendar\").addEventListener(\"click\",()=>refreshCalendar(true));let marketNewsBusy=false;
function renderMarketNews(items){const root=$("marketNewsList");if(!root)return;if(!items.length){root.innerHTML='<div class="calendar-empty">No current market headlines are available. Refresh shortly.</div>';return}root.innerHTML=items.slice(0,8).map(x=>'<article class="calendar-event"><div class="calendar-event-main"><div class="calendar-event-top"><span class="calendar-currency">NEWS</span><span class="calendar-impact low">'+escHtml(x.source||"Market news")+'</span></div><a class="calendar-event-title" href="'+escHtml(x.link)+'" target="_blank" rel="noopener noreferrer">'+escHtml(x.title)+'</a><div class="calendar-values">'+(x.publishedAt?escHtml(calDay(new Date(x.publishedAt))+" · "+calTime(new Date(x.publishedAt))+" EAT"):"Latest update")+'</div></div></article>').join("")}
async function refreshMarketNews(force=false){if(marketNewsBusy)return;marketNewsBusy=true;try{const r=await fetch("/api/news"+(force?"?refresh="+Date.now():""),{cache:"no-store",signal:AbortSignal.timeout(18000)}),data=await r.json();if(!r.ok&&!data.items?.length)throw Error(data.error||"News feed unavailable");renderMarketNews(Array.isArray(data.items)?data.items:[]);$("marketNewsUpdated").textContent=(data.cached?"Cached headlines · ":"Updated ")+calTime(new Date(data.fetchedAt||Date.now()))+" EAT · "+(data.source||"Financial news")}catch(e){if(!$("marketNewsList").querySelector(".calendar-event"))$("marketNewsList").innerHTML='<div class="calendar-empty">Market news is temporarily unavailable. Tap refresh to retry.</div>';$("marketNewsUpdated").textContent="News feed delayed · "+String(e.message||e)}finally{marketNewsBusy=false}}
$("refreshNews").addEventListener("click",()=>refreshMarketNews(true));
\nrenderMarkets();refreshCalendar();refreshMarketNews();setInterval(()=>{if($('homeView').classList.contains('active')){renderCalendar();if(Date.now()-calendarFetchedAt>900000)refreshCalendar();refreshMarketNews()}},30000);\nfunction parseCandleData(raw){let arr=Array.isArray(raw)?raw:(raw?.candles||raw?.data||raw?.result||raw?.ohlc||raw?.bars||[]);return arr.map(x=>{let t=x.time??x.timestamp??x.date??x.t??x.openTime,o=Number(x.open??x.o),h=Number(x.high??x.h),l=Number(x.low??x.l),c=Number(x.close??x.c);if(!t||![o,h,l,c].every(Number.isFinite))return null;let time=typeof t==='number'?t:Math.floor(Date.parse(t)/1000);if(time>1e12)time=Math.floor(time/1000);return Number.isFinite(time)?{time,open:o,high:h,low:l,close:c}:null}).filter(Boolean).sort((a,b)=>a.time-b.time)}\nfunction tfInterval(t){return t}\nasync function loadCandles(){if(!chartStarted)return;const rid=++requestCounter,symbol=selectedSymbol,tf=selectedTf;try{const url='/api/market-candles?symbol='+encodeURIComponent(symbol)+'&interval='+encodeURIComponent(tfInterval(tf));const res=await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(15000)});if(!res.ok){const detail=await res.text().catch(()=> '');throw Error('Feed status '+res.status+(detail?' · '+detail.slice(0,120):''))}const raw=await res.json();if(rid!==requestCounter||symbol!==selectedSymbol||tf!==selectedTf)return;const bars=parseCandleData(raw);if(!bars.length)throw Error('The provider returned no usable candles for '+symbol+' ('+tf+')');series.setData(bars);if(!chartHasData){chart.timeScale().fitContent();chartHasData=true}else{chart.timeScale().scrollToRealTime()}lastLiveBar=bars[bars.length-1];const last=bars[bars.length-1],change=(last.close-bars[0].open)/bars[0].open*100;$('chartPrice').textContent=last.close.toLocaleString(undefined,{maximumFractionDigits:5});$('lastClose').textContent=last.close.toLocaleString(undefined,{maximumFractionDigits:5});$('change').textContent=(change>=0?'+':'')+change.toFixed(2)+'%';$('barsCount').textContent=bars.length;$('chartFeedStatus').textContent=liveConnected?'Live market stream · connected':'Live polling · refreshing every 5 seconds';$('chartMessage').textContent=liveConnected?'Live price stream connected.':'Chart refreshes automatically every 5 seconds; no timeframe switching needed.';$chartFeedStatusColor(change)}catch(e){if(rid!==requestCounter)return;$('chartFeedStatus').textContent='Feed temporarily unavailable · retrying';$('chartMessage').textContent=e.message+' · Automatic retry is enabled; no simulated prices are shown.';$('chartMessage').className='message error';$('chartPrice').textContent='—'}}function $chartFeedStatusColor(change){$('change').style.color=change>=0?'var(--green)':'var(--red)'}\n$('closeChartModal').addEventListener('click',closeChartModal);$('chartModal').addEventListener('click',e=>{if(e.target===$('chartModal'))closeChartModal()});\nfunction toggleChartFullPage(){const panel=$('chartPanel');const on=panel.classList.toggle('chart-panel-full');$('chartFullPageBtn').textContent=on?'✕ Exit full page':'⛶ Full page';document.body.style.overflow=on?'hidden':'';if(chart)setTimeout(()=>chart.applyOptions({width:$('chartContainer').clientWidth,height:$('chartContainer').clientHeight}),80)}$('chartFullPageBtn').addEventListener('click',toggleChartFullPage);document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('chartPanel').classList.contains('chart-panel-full'))toggleChartFullPage();else if(e.key==='Escape'&&$('chartModal').classList.contains('open'))closeChartModal()});\nfunction liveBarSeconds(){return ({'1m':60,'5m':300,'15m':900,'30m':1800,'1h':3600,'4h':14400,'1d':86400})[selectedTf]||300}\nfunction handleLiveTick(tick){\n  if(!tick||String(tick.symbol||'').toUpperCase()!==selectedSymbol)return;\n  lastTickAt=Date.now();\n  const price=Number(tick.mid??tick.price??tick.bid);\n  if(!Number.isFinite(price)||price<=0)return;\n  const stamp=tick.timestamp?Math.floor(new Date(tick.timestamp).getTime()/1000):Math.floor(Date.now()/1000);\n  if(!Number.isFinite(stamp))return;\n  const step=liveBarSeconds(),bucket=Math.floor(stamp/step)*step;\n  if(!lastLiveBar||lastLiveBar.time!==bucket){\n    const open=lastLiveBar&&lastLiveBar.time<bucket?lastLiveBar.close:price;\n    lastLiveBar={time:bucket,open,high:Math.max(open,price),low:Math.min(open,price),close:price};\n  }else{\n    lastLiveBar={...lastLiveBar,high:Math.max(lastLiveBar.high,price),low:Math.min(lastLiveBar.low,price),close:price};\n  }\n  if(series){try{series.update(lastLiveBar)}catch(e){}}\n  $('chartPrice').textContent=price.toLocaleString(undefined,{maximumFractionDigits:5});\n  $('lastClose').textContent=price.toLocaleString(undefined,{maximumFractionDigits:5});\n  $('chartFeedStatus').textContent='Live market stream · '+(liveConnected?'connected':'reconnecting');\n  $('chartMessage').textContent='Live price updates are arriving as the market moves.';\n}\nasync function connectLiveFeed(){\n  if(liveConnection||!window.signalR)return;\n  liveConnection=new signalR.HubConnectionBuilder().withUrl('https://biquote.io/hubs/tick').withAutomaticReconnect().build();\n  liveConnection.on('ReceiveTick',handleLiveTick);\n  liveConnection.onreconnected(async()=>{liveConnected=true;try{await liveConnection.invoke('Subscribe',[selectedSymbol]);$('chartFeedStatus').textContent='Live market stream · connected'}catch(e){$('chartFeedStatus').textContent='Live stream reconnecting…'}});\n  liveConnection.onclose(()=>{liveConnected=false;$('chartFeedStatus').textContent='Live stream disconnected · retrying'});\n  try{\n    await liveConnection.start();\n    liveConnected=true;\n    await liveConnection.invoke('Subscribe',[selectedSymbol]);\n    $('chartFeedStatus').textContent='Live market stream · connected';\n  }catch(e){\n    liveConnected=false;\n    $('chartFeedStatus').textContent='Live stream unavailable · historical candles remain visible';\n  }\n}\nfunction initChart(){if(!window.LightweightCharts||chartStarted)return;chart=LightweightCharts.createChart($('chartContainer'),{width:$('chartContainer').clientWidth,height:$('chartContainer').clientHeight,layout:{background:{color:'#091321'},textColor:'#94a9c0'},grid:{vertLines:{color:'#152336'},horzLines:{color:'#152336'}},rightPriceScale:{borderColor:'#203248'},timeScale:{borderColor:'#203248',timeVisible:true},crosshair:{mode:1}});series=chart.addSeries(LightweightCharts.CandlestickSeries,{upColor:'#35c992',downColor:'#fa727b',borderUpColor:'#35c992',borderDownColor:'#fa727b',wickUpColor:'#35c992',wickDownColor:'#fa727b'});chartStarted=true;loadCandles();connectLiveFeed();if(chartPollTimer)clearInterval(chartPollTimer);chartPollTimer=setInterval(()=>{if($('chartModal').classList.contains('open')&&(!liveConnected||Date.now()-lastTickAt>8000))loadCandles()},5000);resizeObserver=new ResizeObserver(()=>chart.applyOptions({width:$('chartContainer').clientWidth,height:$('chartContainer').clientHeight}));resizeObserver.observe($('chartContainer'))}\nconst chartModalObserver=new MutationObserver(()=>{if($('chartModal').classList.contains('open')){if(!chartStarted)initChart();else setTimeout(()=>chart.applyOptions({width:$('chartContainer').clientWidth,height:$('chartContainer').clientHeight}),70)}});chartModalObserver.observe($('chartModal'),{attributes:true,attributeFilter:['class']});\n\n\n\nfunction escHtml(v){return String(v??'').replace(/[&<>\"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;',\"'\":'&#39;'}[c]))}\nlet signalBusy=false,signalRefreshPending=false,signalLastData=null,clientSignalScanBusy=false,clientSignalData=null;
let journalLiveConnection=null,journalLiveSymbols=[];\nasync function scanAllMarkets(){
 if(clientSignalScanBusy)throw Error("A market scan is already running.");
 clientSignalScanBusy=true;
 try {
  const parts=[];
  for(let offset=0;offset<symbols.length;offset+=8){
   const batch=await Promise.all(symbols.slice(offset,offset+8).map(async market=>{
    try {
     const response=await fetch("/api/signals?symbol="+encodeURIComponent(market.id),{cache:"no-store",signal:AbortSignal.timeout(12000)});
     const data=await response.json().catch(()=>({}));
     if(!response.ok||!Array.isArray(data.results)||!data.results[0])throw Error(data.error||"Worker scanner unavailable ("+response.status+")");
     return data.results[0];
    } catch(error) {
     return {symbol:market.id,status:"FEED DELAYED",direction:"WAIT",reason:String(error?.message||error).slice(0,180),progress:0,completedStages:0,planReady:false,stages:[]};
    }
   }));
   parts.push(...batch);
  }
  const btc=parts.find(x=>x.symbol==="BTCUSD"),btcDirection=btc?.setupDirection;
  if(btcDirection==="BUY"||btcDirection==="SELL"){
   for(const alt of parts.filter(x=>false&&["BUY","SELL"].includes(x.setupDirection)&&x.setupDirection!==btcDirection)){
    const reason="Blocked · "+alt.symbol+" direction conflicts with BTC "+btcDirection+" bias.";
    alt.btcDirectionBlocked=true;alt.alertEligible=false;alt.planReady=false;alt.plan=null;alt.direction="WAIT";alt.status="BTC DIRECTION BLOCKED";alt.reason=reason;
    if(alt.stages?.[5]?.confirmed){alt.stages[5]={...alt.stages[5],progress:0,confirmed:false,status:"BLOCKED",detail:reason};const done=alt.stages.filter(x=>x.confirmed).length;alt.completedStages=done;alt.progress=Number((done/6*100).toFixed(2));}
   }
  }
  parts.sort((a,b)=>(Number(b.progress)||0)-(Number(a.progress)||0)||(Number(b.completedStages)||0)-(Number(a.completedStages)||0)||(Number(b.stages?.[Math.min(Number(b.completedStages)||0,5)]?.progress)||0)-(Number(a.stages?.[Math.min(Number(a.completedStages)||0,5)]?.progress)||0)||Number(!!b.planReady)-Number(!!a.planReady));
  const timestamp=new Date().toISOString();
  clientSignalData={ok:true,provider:"Free multi-provider candle scanner · isolated per-market Worker scans",symbols:parts.length,total:parts.length,available:parts.filter(x=>x.status!=="FEED DELAYED").length,generatedAt:Math.floor(Date.now()/1000),timestamp,results:parts};
  return clientSignalData;
 } finally {clientSignalScanBusy=false}
}
function renderSignalCard(item,enableGemini=false){
 const names={EURUSD:"EUR/USD",GBPUSD:"GBP/USD",USDJPY:"USD/JPY",AUDUSD:"AUD/USD",USDCAD:"USD/CAD",USDCHF:"USD/CHF",NZDUSD:"NZD/USD",US30:"US30",US500:"US500",DXY:"DXY",XAUUSD:"Gold",XAGUSD:"Silver",BTCUSD:"Bitcoin"};
 const stages=Array.isArray(item.stages)?item.stages:[],progress=Number(item.progress)||0,done=Number(item.completedStages)||0,direction=String(item.direction||"WAIT"),pill=direction==="BUY"?"buy":direction==="SELL"?"sell":"wait";
 const stageHtml=stages.map((st,i)=>{const ok=!!st.confirmed,p=ok?100:Math.max(0,Math.min(99,Number(st.progress)||0)),bad=st.status==="CANCELLED"||st.status==="INVALIDATED";return '<div class="stage-row"><span class="stage-bullet '+(ok?'done':bad?'fail':'')+'">'+(ok?'✓':bad?'×':String(i+1))+'</span><div class="stage-main"><div class="stage-top"><div class="stage-name">'+escHtml((i+1)+'. '+st.name)+'</div><strong class="stage-percent '+(ok?'done':bad?'fail':'active')+'">'+Math.round(p)+'%</strong></div><div class="stage-bar"><span class="'+(ok?'complete':'in-progress')+'" style="width:'+p+'%"></span></div><div class="stage-detail">'+escHtml(st.detail||"Waiting for verified candle evidence.")+'</div></div><span class="stage-state '+(ok?'done':bad?'fail':'')+'">'+escHtml(st.status||"WAITING")+'</span></div>'}).join("");
 const mainPools=(item.mainLiquidityPools||[]).map(p=>'<div class="level-item"><span class="level-label">'+escHtml(p.label)+' · '+escHtml(p.timeframe||"")+'</span><strong class="level-value">'+escHtml(p.high?.label||"High unavailable")+' · '+escHtml(p.high?String(p.high.price):"—")+'</strong><span class="level-time">'+escHtml(p.low?.label||"Low unavailable")+' · '+escHtml(p.low?String(p.low.price):"—")+'</span></div>').join("");
 const activity=(item.liquidityActivity||[]).map(x=>'<div class="liquidity-activity-item"><div class="liquidity-activity-top"><strong>'+escHtml(x.label)+'</strong><span class="liquidity-status '+(x.status==="SWEPT · SETUP POTENTIAL"?"potential":x.status==="APPROACHING"?"approaching":x.status==="SWEPT · WAIT"?"swept":"")+'">'+escHtml(x.status||"WAITING")+'</span></div><div class="liquidity-activity-detail">'+escHtml(x.detail||"Waiting for price interaction.")+(x.price!==null&&x.price!==undefined?' · Level '+escHtml(String(x.price)):"")+'</div></div>').join("");
 const tm=item.tradeMonitor;
 const openJournal=(item.journalEntries||[]).find(t=>t&&t.status==="OPEN");
 const displayPlan=openJournal?.plan||item.plan||(tm?{entry:tm.entry,stopLoss:tm.stopLoss,takeProfit:tm.takeProfit}:null);
 const planTargets=Array.isArray(displayPlan?.targets)?displayPlan.targets.slice(0,3):[];
 const finalTarget=Number(displayPlan?.takeProfit??planTargets.at(-1)?.price??tm?.takeProfit);
 const entryValue=Number(displayPlan?.entry??tm?.entry),stopValue=Number(displayPlan?.stopLoss??tm?.stopLoss),riskValue=Math.abs(entryValue-stopValue);
 const visibleTargets=planTargets.length===3?planTargets:(Number.isFinite(entryValue)&&Number.isFinite(finalTarget)&&finalTarget!==entryValue?[0.30,0.60,1].map((f,i)=>({price:entryValue+(finalTarget-entryValue)*f,riskReward:riskValue>0?Math.abs(finalTarget-entryValue)*f/riskValue:NaN})):[]);
 const plan=displayPlan&&(item.planReady||openJournal||tm)?'<div class="entry-plan">'+[['Entry',displayPlan.entry??tm?.entry],['Stop loss',displayPlan.stopLoss??tm?.stopLoss],...visibleTargets.map((t,i)=>['TP'+(i+1),t.price]),['Risk / reward','1:'+Number(displayPlan.riskReward??(riskValue>0?Math.abs(finalTarget-entryValue)/riskValue:0)).toFixed(2)]].map(x=>'<div class="entry-item"><small>'+x[0]+'</small><strong>'+escHtml(String(x[1]??"—"))+'</strong></div>').join("")+'</div>':"";
 const tradeEntry=Number(tm?.entry??item.plan?.entry),tradeTarget=Number(tm?.takeProfit??item.plan?.takeProfit),tradePrice=Number(tm?.currentPrice??item.lastPrice),tradeSign=(tm?.direction??item.plan?.direction??item.direction)==="BUY"?1:-1,tradeReward=Math.abs(tradeTarget-tradeEntry),tradeRisk=Math.abs(tradeEntry-Number(tm?.stopLoss??item.plan?.stopLoss)),tradeMove=(tradePrice-tradeEntry)*tradeSign,displayTargetProgress=tradeEntry>0&&tradeReward>0&&Number.isFinite(tradePrice)?Math.max(-100,Math.min(100,tradeMove/tradeReward*100)):Math.max(-100,Math.min(100,Number(tm?.targetProgressPercent||0))),displayR=tradeRisk>0&&Number.isFinite(tradePrice)?tradeMove/tradeRisk:Number(tm?.rMultiple||0);
 const monitor=tm?'<div class="trade-monitor"><div class="trade-monitor-head"><strong>LIVE TRADE FEEDBACK</strong><span class="'+(displayR>=0?'positive':'negative')+'">'+(displayR>=0?'+':'')+displayR.toFixed(2)+'R</span></div><div class="trade-monitor-grid"><div><small>Market price</small><b>'+escHtml(String(tm.currentPrice))+'</b></div><div><small>Price move</small><b class="'+(tm.movePercent>=0?'positive':'negative')+'">'+(tm.movePercent>=0?'+':'')+Number(tm.movePercent).toFixed(3)+'%</b></div><div><small>Target progress</small><b class="'+(displayTargetProgress>=0?'positive':'negative')+'">'+(displayTargetProgress>=0?'+':'')+displayTargetProgress.toFixed(1)+'%</b></div><div><small>Trade status</small><b>'+escHtml(tm.status)+'</b></div></div><div class="trade-monitor-bar '+(displayTargetProgress<0?\'against\':\'favour\')+'"><span style="width:'+Math.min(100,Math.abs(displayTargetProgress))+'%"></span></div><details class="trade-validity"><summary><span class="validity-arrow">›</span> WHY IS PRICE MOVING THIS WAY? · '+escHtml(tm.validity||"STATUS CHECK")+'</summary><div class="validity-content"><strong class="'+(tm.validity?.startsWith("INVALID")?"negative":tm.validity?.startsWith("STILL VALID")?"positive":"")+'">'+escHtml(tm.validity||"Monitoring")+'</strong><p>'+escHtml(tm.reason||"No additional explanation available from the current price snapshot.")+'</p><small>Adverse move has used '+Number(tm.adverseRiskUsedPercent||0).toFixed(1)+'% of planned risk. '+(tm.validity?.startsWith("STILL VALID")?"The stop-loss remains the defined invalidation level.":"")+'</small></div></details><small class="trade-monitor-note">Progress is measured from the validated entry against planned risk and target. Price movement only; not account P&L.</small></div>':"";
 const geminiAction=enableGemini?'<button class="signal-gemini-btn" data-gemini-symbol="'+escHtml(item.symbol)+'">Ask Gemini</button>':"";
 return '<article class="signal-card" data-signal-symbol="'+escHtml(item.symbol)+'"><div class="signal-card-head"><div><div class="signal-name">'+escHtml(names[item.symbol]||item.symbol)+'</div><div class="stage-detail">'+escHtml(item.status||"MONITORING")+' · '+escHtml(item.session||"")+' · '+escHtml(item.mode||"")+' · '+escHtml(item.grade||"C")+'</div></div><span class="signal-pill '+pill+'">'+escHtml(direction)+'</span></div><div class="signal-progress"><span style="width:'+progress+'%"></span></div><div class="signal-count">'+done+' / 6 stages · '+progress.toFixed(2)+'%</div><div class="stage-detail">SPREAD: '+(item.spread&&typeof item.spread==="object"?escHtml(item.spread.label||((item.spread.available&&Number.isFinite(Number(item.spread.value)))?Number(item.spread.value).toPrecision(6):"N/A · quote spread unavailable")):(item.spread!==null&&item.spread!==undefined?escHtml(String(item.spread)):"N/A · quote spread unavailable"))+'</div><div class="stage-section"><div class="stage-section-heading">SIX SCANNER STAGES · '+done+'/6</div><div class="stage-list">'+stageHtml+'</div></div><details class="signal-info-accordion" style="margin-top:10px;border:1px solid #42171d;border-radius:10px;padding:10px;background:#0d090a"><summary style="cursor:pointer;font-size:11px;font-weight:850;color:#f0dfe1">LIQUIDITY & SWING LEVELS · 6 LEVELS · tap to expand</summary><div class="level-grid">'+mainPools+'</div><div class="liquidity-activity"><div class="liquidity-heading">LIQUIDITY ACTIVITY</div>'+(activity||'<div class="liquidity-activity-item">Waiting for fresh M5 candles.</div>')+'</div></details>'+geminiAction+plan+monitor+'<div class="signal-reason">'+escHtml(item.reason||"Waiting for valid market structure.")+'</div><div class="signal-foot">Setup '+escHtml(item.setupId||"pending")+' · Last candle '+escHtml(item.lastCandleTime||"unavailable")+'</div></article>';
}
window.askGeminiForSignal=function(symbol){\n const ctx=window.marketGeminiSnapshots&&window.marketGeminiSnapshots[symbol];if(!ctx){alert('This market snapshot is not available. Refresh the Market page.');return}\n activeGeminiSymbol=symbol;\n const pair=symbols.find(x=>x.id===symbol),name=pair?.title||symbol;\n const prompt='Analyze '+name+' using the live Analyzer Pro candles and exact scanner snapshot below. Do not invent prices or confirmations.\\n\\nSCANNER SNAPSHOT:\\n'+JSON.stringify(ctx)+'\\n\\nLIQUIDITY MAP: show only six levels: PDH/PDL from the previous completed daily candle; SessionHigh/SessionLow from the full active Asia (09:00–18:00 Tokyo), London (08:00–17:00 London), or New York (08:00–17:00 New York) session; and the latest confirmed 5-bar SwingHigh/SwingLow from M5. Priority is PDH/PDL, then Session H/L, then Swing H/L. Stage 2 is map-only.\\n\\nSTAGE 3: identify the exact one of those six levels swept. Bearish sweep requires candle high strictly above a liquidity high and candle close below that same level. Bullish sweep requires candle low strictly below a liquidity low and close above that same level. State level name, exact price, candle time, sweep extreme and reclaim close. A wick alone is not a sweep.\\n\\nENTRY: after a bearish sweep, wait for a completed M5 candle close below the latest confirmed SwingLow; after a bullish sweep, wait for a completed M5 close above the latest confirmed SwingHigh. Enter only at the OPEN of the immediately following M1 candle. Never enter on the sweep candle or chase a missed next-candle entry.\\n\\nRISK: short stop = sweep candle high + 0.05%; long stop = sweep candle low - 0.05%. Target the nearest opposing one of the six liquidity levels that is beyond entry and provides at least 1.5R. If none qualifies, skip. Apply session, spread, risk, max-trade and 30-minute same-level cooldown filters. If spread or a required filter is unavailable, say WAIT and name the missing filter.\\n\\nTHREE REQUIRED INDEPENDENT CHARTS: the application renders three separate clickable charts from live candle data. In your written analysis, explicitly name which of the six liquidity levels is currently being approached, its exact price and distance from current price, and classify it as untouched, approaching, swept or confirmed. Diagram 1 is the six-level liquidity map. Diagram 2 is the observed liquidity sweep or, if not swept, an approach-only view; never depict an unobserved sweep as completed. Diagram 3 is the entry, structural stop-loss and opposing-liquidity take-profit risk/reward box. Use only actual scanner prices. If no valid plan or structural preview exists, say so and leave the trade boxes absent rather than inventing them.\\n\\nCRITICAL OUTPUT GATE: issue an actionable BUY/SELL plan only when scanner planReady is exactly true and all six stages are confirmed. If planReady is false, output WAIT only; do not provide hypothetical entry, stop, take-profit, reward-to-risk or chart trade boxes. Clearly separate observed candle facts from interpretation. State the exact next trigger needed. No profit guarantees or automatic execution.';\n $('geminiView').classList.add('open');$('geminiView').setAttribute('aria-hidden','false');\n $('chatInput').value='';sendGeminiMessage(prompt);\n};\nwindow.copyDerivTradePlan=async function(button){const card=button.closest('.signal-card'),status=card?.querySelector('.trade-copy-status'),lot=Number(card?.querySelector('.deriv-lot-size')?.value);if(!Number.isFinite(lot)||lot<0.01){if(status)status.textContent='Enter a valid lot size first.';return}let plan;try{plan=JSON.parse(decodeURIComponent(button.dataset.tradePlan||''))}catch(e){if(status)status.textContent='This trade plan could not be read. Refresh the signals.';return}if(!plan.entry||!plan.stopLoss||!plan.tp1){if(status)status.textContent='Entry, stop loss and TP1 must be available before copying.';return}const value=x=>x===null||x===undefined||x===''?'—':String(x);const text=['DERIV MT5 · DEMO ORDER DETAILS','Symbol: '+value(plan.symbol),'Direction: '+value(plan.direction),'Execution: '+value(plan.orderType),'Lot size: '+lot,'Entry: '+value(plan.entry),'Entry zone: '+value(plan.entryZone),'Stop loss: '+value(plan.stopLoss),'TP1: '+value(plan.tp1),'TP2: '+value(plan.tp2),'TP3: '+value(plan.tp3),'Entry timeframe: '+value(plan.timeframe),'Risk / reward: '+value(plan.riskReward),'','Manual order only — verify symbol, volume, entry and risk in Deriv MT5 before placing.'].join('\\n');try{if(navigator.clipboard&&navigator.clipboard.writeText){await navigator.clipboard.writeText(text)}else{const box=document.createElement('textarea');box.value=text;box.style.position='fixed';box.style.opacity='0';document.body.appendChild(box);box.select();if(!document.execCommand('copy'))throw Error('Clipboard permission unavailable');box.remove()}if(status)status.textContent='Copied. Open Deriv MT5 and paste the order details.'}catch(e){if(status)status.textContent='Copy failed. Allow clipboard access or copy manually.'}};\nfunction renderMarketLoading(){
 const names=["Context","Six Liquidity Levels","Liquidity Sweep","Swing Break Confirmation (M5)","Next-Candle Entry (M1)","Risk & Execution Validation"];
 const rows=symbols.map(m=>'<details class="market-rank-expand" open><summary><span class="market-rank-number">—</span><span class="market-rank-summary-name">'+escHtml(m.title)+'<small>WAITING FOR WORKER</small></span><span class="market-rank-value">0.00%</span></summary><div class="market-rank-expanded"><div class="signal-card"><div class="stage-list">'+names.map((n,i)=>'<div class="stage-row"><span class="stage-bullet">'+(i+1)+'</span><div class="stage-main"><div class="stage-name">'+n+'</div><div class="stage-detail">Waiting for Worker candle analysis.</div></div><span class="stage-state">WAITING</span></div>').join("")+'</div></div></div></details>').join("");
 $("signalCards").innerHTML='<div class="market-rank-head"><strong>POST-SWEEP OPPORTUNITIES · 13 MARKETS SCANNED</strong><span>Stage 3 confirmed · Stage 5 entry window live</span></div><div class="market-rank-board">'+(rows||'<div class="panel">No post-sweep opportunities yet. All 13 markets continue scanning; a market appears here only after Stage 3 is confirmed and Stage 5 remains valid.</div>')+'</div>';
}
function updateJournalLiveTick(tick){
 if(!tick)return;
 const symbol=String(tick.symbol||"").toUpperCase(),price=Number(tick.mid??tick.price??tick.bid);
 if(!symbol||!Number.isFinite(price)||price<=0)return;
 document.querySelectorAll('[data-journal-live-card][data-journal-symbol="'+symbol+'"]').forEach(card=>{
  const entry=Number(card.dataset.entry),stop=Number(card.dataset.stop),target=Number(card.dataset.target),direction=card.dataset.direction,sign=direction==="BUY"?1:-1;
  const risk=Math.abs(entry-stop),reward=Math.abs(target-entry),move=(price-entry)*sign;
  if(!(entry>0&&risk>0&&reward>0))return;
  const pct=Math.max(-100,Math.min(100,move/reward*100)),r=move/risk,riskUsed=Math.max(0,Math.min(100,(risk-(direction==="BUY"?price-stop:stop-price))/risk*100));
  const hitStop=move<=-risk,hitTarget=move>=reward,structurallyInvalid=String(card.dataset.validity||"").startsWith("INVALIDATED");
  if((hitStop||hitTarget)&&card.dataset.terminalSent!=="1"){
   card.dataset.terminalSent="1";
   const adviceNow=card.querySelector("[data-journal-advice]");if(adviceNow)adviceNow.textContent="SAVING "+(hitTarget?"WIN":"LOSS")+" RESULT…";
   fetch("/api/journal/tick",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({symbol,price})})
    .then(async response=>{const result=await response.json().catch(()=>({}));if(response.ok&&result.closed){const progressLabel=card.querySelector("[data-journal-progresslabel]"),adviceSaved=card.querySelector("[data-journal-advice]");if(progressLabel)progressLabel.textContent=result.status+" · SAVED";if(adviceSaved)adviceSaved.textContent="RESULT RECORDED · SCANNING AGAIN";refreshSignals(true,true)}else{card.dataset.terminalSent="";const adviceRetry=card.querySelector("[data-journal-advice]");if(adviceRetry)adviceRetry.textContent="RESULT NOT SAVED · "+(result.error||result.status||"waiting for next live tick")}})
    .catch(()=>{card.dataset.terminalSent="";const adviceDelayed=card.querySelector("[data-journal-advice]");if(adviceDelayed)adviceDelayed.textContent="RESULT SAVE DELAYED · waiting for next live tick"});
  }
  let targetHits=[];try{targetHits=JSON.parse(card.dataset.targetHits||"[]")}catch{}
  let targets=[];try{targets=JSON.parse(card.dataset.targets||"[]")}catch{}
  let newTargetHit=false;
  targets.forEach((t,i)=>{if((sign>0?price>=Number(t.price):price<=Number(t.price))&&!targetHits.includes(i+1)){targetHits.push(i+1);newTargetHit=true}});
  card.dataset.targetHits=JSON.stringify(targetHits);
  if(newTargetHit&&!hitStop&&!hitTarget){
   fetch("/api/journal/tick",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({symbol,price})}).then(r=>r.json()).then(result=>{if(!result.ok)console.warn("Target milestone save delayed",result.error||result.status)}).catch(()=>{});
  }
  targets.forEach((t,i)=>{const node=card.querySelector('[data-journal-tp="'+(i+1)+'"]');if(node){const hit=targetHits.includes(i+1);node.textContent="TP"+(i+1)+" "+t.price+" · "+(hit?"HIT":"WAITING");node.classList.toggle("positive",hit)}});
  const advice=hitStop||structurallyInvalid?"EXIT MANUALLY":hitTarget?"FINAL TARGET REACHED":targetHits.includes(1)&&targetHits.includes(2)?"TP1 + TP2 HIT · MOVE SL TO BREAK-EVEN":"TP milestone pending · monitor while valid";
  const now=card.querySelector("[data-journal-now]"),rNode=card.querySelector("[data-journal-r]"),bar=card.querySelector("[data-journal-progressbar]"),label=card.querySelector("[data-journal-progresslabel]"),adviceNode=card.querySelector("[data-journal-advice]"),riskNode=card.querySelector("[data-journal-riskused]");
  if(now)now.textContent=price.toLocaleString("en-US",{maximumFractionDigits:5});
  if(rNode){rNode.textContent=(r>=0?"+":"")+r.toFixed(2)+"R";rNode.classList.toggle("positive",r>=0);rNode.classList.toggle("negative",r<0)}
  if(bar)bar.style.width=Math.min(100,Math.abs(pct))+"%";
  const progress=card.querySelector(".journal-live-progress");if(progress){progress.classList.toggle("against",pct<0);progress.classList.toggle("favour",pct>=0)}
  if(label)label.textContent=(pct<0?"MOVING AGAINST · ":"TOWARD TARGET · ")+Math.abs(pct).toFixed(1)+"%";
  if(adviceNode)adviceNode.textContent=advice;
  const beNode=card.querySelector('[data-journal-breakeven]');if(beNode)beNode.textContent=targetHits.includes(1)&&targetHits.includes(2)?'TP1 + TP2 HIT · MOVE SL TO ENTRY '+entry:'BREAK-EVEN · after TP1 and TP2';
  if(riskNode)riskNode.textContent="RISK USED · "+riskUsed.toFixed(1)+"%";
 });
}
function connectJournalLiveFeed(activeTrades){
 if(!window.signalR)return;
 const symbolsNow=[...new Set((activeTrades||[]).map(x=>String(x.symbol||"").toUpperCase()).filter(Boolean))];
 if(!symbolsNow.length)return;
 journalLiveSymbols=symbolsNow;
 if(!journalLiveConnection){
  journalLiveConnection=new signalR.HubConnectionBuilder().withUrl("https://biquote.io/hubs/tick").withAutomaticReconnect().build();
  journalLiveConnection.on("ReceiveTick",updateJournalLiveTick);
  journalLiveConnection.onreconnected(async()=>{try{await journalLiveConnection.invoke("Subscribe",journalLiveSymbols)}catch(e){}});
  journalLiveConnection.start().then(()=>journalLiveConnection.invoke("Subscribe",journalLiveSymbols)).catch(()=>{journalLiveConnection=null});
 }else if(journalLiveConnection.state===signalR.HubConnectionState.Connected){
  journalLiveConnection.invoke("Subscribe",symbolsNow).catch(()=>{});
 }
}
function refreshSignals(showLoading=true,force=false){
 if(signalBusy){if(force)signalRefreshPending=true;return;}signalBusy=true;const status=$("signalStatus");
 if(showLoading&&!signalLastData){status.textContent="LOADING WORKER SCAN · 13 MARKETS";renderMarketLoading()}
 (async()=>{try{
  const data=await scanAllMarkets();signalLastData=data;
  const results=Array.isArray(data.results)?data.results:[];
  window.marketGeminiSnapshots=Object.fromEntries(results.map(x=>[x.symbol,x]));
  const valid=results.filter(x=>x&&x.status!=="FEED DELAYED"&&Array.isArray(x.stages)&&x.stages.length===6);
  // Retain confirmed post-sweep setups across transient scan regressions.
  // Retention is display-only: current scan data remains authoritative for entry validation.
  const hasOpenJournalTrade=x=>Array.isArray(x?.journalEntries)&&x.journalEntries.some(t=>t?.status==="OPEN");
  const isTerminalTrade=x=>/^TRADE CLOSED · (WIN|LOSS)$/.test(String(x?.status||"").toUpperCase());
  const expiredStates=["EXPIRED","ENTRY WINDOW PASSED","CANCELLED","NEWS BLOCKED","INVALIDATED"];
  const isPostSweepCandidate=x=>!isTerminalTrade(x)&&(hasOpenJournalTrade(x)
    ||(!!x.stages?.[2]?.confirmed
      &&!expiredStates.includes(String(x.stages?.[4]?.status||"").toUpperCase())
      &&!x.entryWindowExpired
      &&!expiredStates.includes(String(x.status||"").toUpperCase())));
  const retentionKey="analyzerProPostSweepRetentionV1";
  const retentionNow=Date.now(),retentionTtl=20*60*1000;
  let retained={};try{retained=JSON.parse(sessionStorage.getItem(retentionKey)||"{}")||{}}catch(e){retained={}}
  for(const [symbol,item] of Object.entries(retained))if(!item||retentionNow-Number(item.lastSeen||item.firstSeen||0)>retentionTtl)delete retained[symbol];
  const currentBySymbol=new Map(valid.map(x=>[String(x.symbol||"").toUpperCase(),x]));
  for(const x of valid){
    const symbol=String(x.symbol||"").toUpperCase();
    if(isTerminalTrade(x)||expiredStates.includes(String(x.status||"").toUpperCase())||expiredStates.includes(String(x.stages?.[4]?.status||"").toUpperCase())||x.entryWindowExpired){delete retained[symbol];continue}
    if(isPostSweepCandidate(x)){
      const prior=retained[symbol];
      retained[symbol]={snapshot:x,firstSeen:prior?.firstSeen||retentionNow,lastSeen:retentionNow,stale:false};
    }
  }
  const ranked=[];
  for(const [symbol,item] of Object.entries(retained)){
    const current=currentBySymbol.get(symbol);
    if(current&&isPostSweepCandidate(current)){ranked.push({...current,_retentionFirstSeen:item.firstSeen,_retainedDisplay:false});continue}
    const previous=item.snapshot;
    // Do not retain a candidate if a fresh scan explicitly says its setup expired or was cancelled.
    if(current&&(isTerminalTrade(current)||expiredStates.includes(String(current.status||"").toUpperCase())||expiredStates.includes(String(current.stages?.[4]?.status||"").toUpperCase())||current.entryWindowExpired)){delete retained[symbol];continue}
    if(previous&&isPostSweepCandidate(previous)){
      ranked.push({...previous,_retentionFirstSeen:item.firstSeen,_retainedDisplay:true,status:"MONITORING · LAST CONFIRMED"});
      item.stale=true;
    }
  }
  try{sessionStorage.setItem(retentionKey,JSON.stringify(retained))}catch(e){}
  // Keep existing setups in their original queue position; new setups join behind them.
  ranked.sort((a,b)=>Number(hasOpenJournalTrade(b))-Number(hasOpenJournalTrade(a))
    ||Number(a._retentionFirstSeen||0)-Number(b._retentionFirstSeen||0));
  const isWeekendClosed=(x)=>{const d=new Date((Number(data.generatedAt)||Date.now()/1000)*1000).getUTCDay();return x&&x.status==="FEED DELAYED"&&x.symbol!=="BTCUSD"&&(d===0||d===6)};const weekendClosed=results.filter(isWeekendClosed);const unavailable=results.filter(x=>!x||x.status==="FEED DELAYED"&&!isWeekendClosed(x));
  // Every scanned market belongs in the ranking, even before a liquidity sweep.
  // Retained post-sweep snapshots remain available, while fresh markets fill the board.
  const rankedBySymbol=new Map(ranked.map(x=>[String(x.symbol||"").toUpperCase(),x]));
  for(const x of results){
    const symbol=String(x?.symbol||"").toUpperCase();
    if(symbol&&!rankedBySymbol.has(symbol)){ranked.push(x);rankedBySymbol.set(symbol,x)}
  }
  const rankIndex=new Map(results.map((x,i)=>[String(x?.symbol||"").toUpperCase(),i]));
  ranked.sort((a,b)=>Number(hasOpenJournalTrade(b))-Number(hasOpenJournalTrade(a))
    ||Number(b.progress||0)-Number(a.progress||0)
    ||Number(b.completedStages||0)-Number(a.completedStages||0)
    ||Number(a._retentionFirstSeen||0)-Number(b._retentionFirstSeen||0)
    ||Number(rankIndex.get(String(a.symbol||"").toUpperCase())||0)-Number(rankIndex.get(String(b.symbol||"").toUpperCase())||0));
  const stageNames=["Context","Six Liquidity Levels","Liquidity Sweep","Swing Break Confirmation (M5)","Next-Candle Entry (M1)","Risk & Execution Validation"];
  const rows=ranked.slice(0,16).map((x,i)=>{
    const p=Math.max(0,Math.min(100,Number(x.progress)||0)),pct=p.toFixed(2)+"%",direction=x.planReady?x.direction:"WAIT";
    if(i<3){
      const full={...x,stages:Array.isArray(x.stages)&&x.stages.length===6?x.stages:stageNames.map(name=>({name,confirmed:false,progress:0,status:"WAITING",detail:"Waiting for verified candle evidence."}))};
      return '<div class="market-ranked-detail"><div class="market-rank-headline"><strong>#'+(i+1)+' · '+escHtml(x.symbol||"Market")+'</strong><span>'+Number(x.completedStages||0)+'/6 · '+pct+'</span></div>'+renderSignalCard(full,true)+'</div>';
    }
    return '<div class="market-rank-row"><span class="market-rank-number">#'+(i+1)+'</span><div><div class="market-rank-name">'+escHtml(x.symbol||"Market")+'</div><div class="market-rank-meta">'+escHtml(direction)+' · '+escHtml(x.status||"MONITORING")+'</div><div class="market-rank-track"><span style="width:'+p+'%"></span></div></div><span class="market-rank-value">'+pct+'</span></div>';
  }).join("");
  // Count recorded outcomes even when legacy records lack a complete plan object.
  const journalTime=x=>Number(x?.closedAt||x?.createdAt||x?.at||0);
  const journalKey=x=>String(x?.setupId||[x?.symbol||"",x?.createdAt||x?.at||"",x?.status||"",x?.direction||""].join("|"));
  const journalMap=new Map();
  for(const item of results.flatMap(x=>Array.isArray(x.journalEntries)?x.journalEntries:[])){
    const status=String(item?.status||"").toUpperCase();
    if(!item||!["OPEN","WIN","LOSS"].includes(status))continue;
    const record={...item,status},key=journalKey(record),saved=journalMap.get(key);
    if(!saved||journalTime(record)>=journalTime(saved))journalMap.set(key,record);
  }
  const allJournal=[...journalMap.values()].sort((a,b)=>journalTime(b)-journalTime(a));
  const journalReadFailures=results.filter(x=>x&&x.journalAvailable===false);
  const journalWriteFailures=results.filter(x=>x&&x.statePersistenceError);
  const wins=allJournal.filter(x=>x.status==="WIN").length,losses=allJournal.filter(x=>x.status==="LOSS").length,openTrades=allJournal.filter(x=>x.status==="OPEN").length,closed=wins+losses,winRate=closed?wins/closed*100:0;
  const eatDay=new Intl.DateTimeFormat("en-CA",{timeZone:"Africa/Nairobi",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
  const todayClosed=allJournal.filter(x=>x.closedAt&&new Intl.DateTimeFormat("en-CA",{timeZone:"Africa/Nairobi",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date(x.closedAt*1000))===eatDay);
  const todayWins=todayClosed.filter(x=>x.status==="WIN").length,todayLosses=todayClosed.filter(x=>x.status==="LOSS").length,todayRate=todayClosed.length?todayWins/todayClosed.length*100:0;
  const journalRows=allJournal.sort((a,b)=>b.createdAt-a.createdAt).slice(0,40).map(x=>'<div class="journal-row"><div><strong>'+escHtml(x.symbol)+' · '+escHtml(x.direction||"—")+'</strong><small>'+new Date(x.createdAt*1000).toLocaleString("en-KE",{timeZone:"Africa/Nairobi"})+' EAT · Entry '+escHtml(String(x.plan?.entry??"—"))+'</small></div><div class="journal-result '+(x.status==="WIN"?"positive":x.status==="LOSS"?"negative":"open")+'">'+escHtml(x.status==="OPEN"?(x.liveStatus||"OPEN"):x.status)+'<small>'+(x.status==="OPEN"?(Number(x.liveR)>=0?"+":"")+Number(x.liveR||0).toFixed(2)+"R":(Number(x.finalR)>=0?"+":"")+Number(x.finalR||0).toFixed(2)+"R")+'</small></div></div>').join("");
  const eatDate=value=>new Intl.DateTimeFormat("en-CA",{timeZone:"Africa/Nairobi",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date((Number(value)||0)*1000));
  const todayKey=eatDate(Date.now()/1000),todayMidnight=Date.parse(todayKey+"T00:00:00Z"),dayOffset=key=>Math.round((todayMidnight-Date.parse(key+"T00:00:00Z"))/86400000);
  const journalItem=x=>{const when=x.closedAt||x.createdAt||x.at||0,entry=Number(x.plan?.entry),stop=Number(x.plan?.stopLoss),risk=Math.abs(entry-stop),ratio=x.status==="OPEN"?(Number(x.liveR)>=0?"+":"")+Number(x.liveR||0).toFixed(2)+"R":(Number(x.finalR)>=0?"+":"")+Number(x.finalR||0).toFixed(2)+"R",hits=new Set(x.targetHits||[]),targets=Array.isArray(x.plan?.targets)?x.plan.targets.slice(0,3):[],milestones=targets.map((t,i)=>{const rr=Number.isFinite(Number(t.riskReward))?Number(t.riskReward):(risk>0?Math.abs(Number(t.price)-entry)/risk:NaN);return "TP"+(i+1)+" "+escHtml(String(t.price??"—"))+" · "+(hits.has(i+1)?"HIT":"NOT HIT")+" · "+(Number.isFinite(rr)?"1:"+rr.toFixed(2):"R:R —")}).join("  |  "),calc="Risk: "+(risk>0?String(risk):"—")+" price units · TP3 result: "+ratio;return '<div class="journal-row"><div><strong>'+escHtml(x.symbol)+' · '+escHtml(x.direction||"—")+'</strong><small>'+new Date(when*1000).toLocaleString("en-KE",{timeZone:"Africa/Nairobi"})+' EAT · Entry '+escHtml(String(x.plan?.entry??"—"))+' · SL '+escHtml(String(x.plan?.stopLoss??"—"))+' · '+(x.status==="OPEN"?"OPEN":"Exit "+escHtml(String(x.exitPrice??"—")))+'</small><small class="journal-target-history">'+(milestones||"TP1–TP3 data unavailable")+"</small><small class=\\\"journal-target-history\\\">"+escHtml(calc)+'</small></div><div class="journal-result '+(x.status==="WIN"?"positive":x.status==="LOSS"?"negative":"open")+'">'+escHtml(x.status)+'<small>'+ratio+'</small></div></div>'};
  const activeJournal=allJournal.filter(x=>x.status==="OPEN").sort((a,b)=>b.createdAt-a.createdAt);
  const activeJournalPanel=activeJournal.length?'<section class="journal-live-section"><div class="journal-live-heading"><span class="journal-live-pulse"></span><strong>LIVE · OPEN TRADES</strong><b>'+activeJournal.length+' ACTIVE</b></div>'+activeJournal.map(x=>{const entry=Number(x.plan?.entry),savedTargets=Array.isArray(x.plan?.targets)?x.plan.targets:[],finalTP=Number(x.plan?.takeProfit??savedTargets.at(-1)?.price),riskDistance=Math.abs(entry-Number(x.plan?.stopLoss)),targets=savedTargets.length===3?savedTargets:(Number.isFinite(entry)&&Number.isFinite(finalTP)&&finalTP!==entry?[0.30,0.60,1].map((f,i)=>({label:'TP'+(i+1),price:entry+(finalTP-entry)*f,riskReward:riskDistance>0?Math.abs(finalTP-entry)*f/riskDistance:0})):[]),tp=targets.length?Number(targets.at(-1).price):finalTP,nowPrice=Number(x.currentPrice),sign=x.direction==="BUY"?1:-1,reward=Math.abs(tp-entry),risk=Math.abs(entry-Number(x.plan?.stopLoss)),derivedMove=(nowPrice-entry)*sign,pct=entry>0&&reward>0&&Number.isFinite(nowPrice)?Math.max(-100,Math.min(100,derivedMove/reward*100)):Number(x.targetProgressPercent||0),bar=Math.min(100,Math.abs(pct)),r=risk>0&&Number.isFinite(nowPrice)?derivedMove/risk:Number(x.liveR||0),positive=r>=0,targetHits=new Set(x.targetHits||[]),targetRows=targets.map((t,i)=>'<span class="journal-target '+(targetHits.has(i+1)?'positive':'')+'" data-journal-tp="'+(i+1)+'">TP'+(i+1)+' '+escHtml(String(t.price))+' · '+(targetHits.has(i+1)?'HIT':'WAITING')+'</span>').join('');return '<article class="journal-live-card" data-journal-live-card data-journal-symbol="'+escHtml(x.symbol)+'" data-direction="'+escHtml(x.direction||"")+'" data-entry="'+entry+'" data-stop="'+Number(x.plan?.stopLoss)+'" data-target="'+tp+'" data-targets="'+escHtml(JSON.stringify(targets))+'" data-target-hits="'+escHtml(JSON.stringify([...(x.targetHits||[])]))+'" data-validity="'+escHtml(x.validity||"")+'"><div class="journal-live-card-head"><div><strong>'+escHtml(x.symbol)+'</strong><small>'+escHtml(x.direction||"—")+' · ENTRY '+escHtml(String(x.plan?.entry??"—"))+'</small></div><span class="journal-live-r '+(positive?"positive":"negative")+'" data-journal-r>'+(positive?"+":"")+r.toFixed(2)+'R</span></div><div class="journal-live-prices"><span>NOW <b data-journal-now>'+escHtml(String(x.currentPrice??"—"))+'</b></span><span>FINAL TARGET <b>'+escHtml(String(tp??"—"))+'</b></span><span>STOP <b>'+escHtml(String(x.plan?.stopLoss??"—"))+'</b></span></div><div class="journal-live-progress '+(pct<0?'against':'favour')+'"><span data-journal-progressbar style="width:'+bar+'%"></span></div><div class="journal-live-prices">'+(targetRows||'<span>TP1–TP3 <b>Waiting for a valid saved target</b></span>')+'</div><div class="journal-live-foot"><span class="journal-break-even" data-journal-breakeven>'+(x.breakEvenSuggested?'TP1 + TP2 HIT · MOVE SL TO ENTRY '+escHtml(String(x.breakEvenPrice??entry)):'BREAK-EVEN · after TP1 and TP2')+'</span></div><div class="journal-live-foot"><span data-journal-progresslabel>'+(pct<0?"MOVING AGAINST · ":"TOWARD TARGET · ")+Math.abs(pct).toFixed(1)+'%</span><span data-journal-advice>'+escHtml(x.advice||"CHECKING SETUP")+'</span></div><div class="journal-live-foot"><span data-journal-riskused>RISK USED · '+Number(x.adverseRiskUsedPercent||0).toFixed(1)+'%</span><span data-journal-validity>'+escHtml(x.validity||"AWAITING STRUCTURE CHECK")+'</span></div><small class="trade-monitor-note" data-journal-reason>'+escHtml(x.reason||"Waiting for the next structural scan.")+'</small></article>'}).join('')+'</section>':'<section class="journal-live-section journal-live-empty"><div class="journal-live-heading"><strong>LIVE · OPEN TRADES</strong><b>0 ACTIVE</b></div><p>No open trades right now. New validated trades will appear here with live progress.</p></section>';
  const groups=[{id:"today",label:"Today",min:0,max:0},{id:"yesterday",label:"Yesterday",min:1,max:1},{id:"week",label:"This week",min:0,max:6},{id:"lastWeek",label:"Last week",min:7,max:13},{id:"month",label:"Last month",min:14,max:30},{id:"older",label:"Older",min:31,max:99999},{id:"all",label:"All history",min:0,max:99999}];
  const selectedJournalPeriod=groups.some(g=>g.id===(window.analyzerJournalPeriod||"all"))?(window.analyzerJournalPeriod||"all"):"today";
  const grouped=groups.map((g,i)=>{const items=allJournal.filter(x=>{const d=dayOffset(eatDate(x.closedAt||x.createdAt||x.at||0));return d>=g.min&&d<=g.max}).sort((a,b)=>(b.closedAt||b.createdAt||b.at||0)-(a.closedAt||a.createdAt||a.at||0));return '<div class="journal-period-list" data-journal-period="'+g.id+'" '+(g.id===selectedJournalPeriod?'':'hidden')+'>'+(items.map(journalItem).join("")||'<p class="sub">No trades in this period.</p>')+'</div>'}).join("");
  const periodMenu='<details class="journal-filter"><summary aria-label="Choose trade history period"><span class="journal-hamburger">☰</span><span>TRADE HISTORY</span><span class="journal-filter-current">'+escHtml(groups.find(g=>g.id===selectedJournalPeriod)?.label.toUpperCase()||'ALL HISTORY')+'</span></summary><div class="journal-filter-options">'+groups.map(g=>'<button type="button" class="journal-period-choice" data-period="'+g.id+'">'+g.label+'</button>').join("")+'</div></details>';
  const journalHealth=journalReadFailures.length?'<p class="journal-disclaimer">HISTORY READ WARNING · '+journalReadFailures.length+' market storage read(s) failed: '+escHtml(journalReadFailures.map(x=>x.symbol).join(', '))+'. The displayed count may be incomplete; stored records have not been deleted.</p>':journalWriteFailures.length?'<p class="journal-disclaimer">SAVE WARNING · '+journalWriteFailures.length+' market journal write(s) need retry: '+escHtml(journalWriteFailures.map(x=>x.symbol).join(', '))+'.</p>':'';
  const journalPanel='<section class="trade-journal"><div class="journal-heading"><strong>TRADE PERFORMANCE</strong><div class="journal-heading-actions"><span>'+allJournal.length+' records'+(journalReadFailures.length?' · INCOMPLETE':'')+'</span>'+periodMenu+'</div></div>'+journalHealth+'<div class="journal-stats"><div><small>TODAY · WIN RATE</small><b>'+todayRate.toFixed(1)+'%</b><small>'+todayWins+' wins · '+todayLosses+' losses</small></div><div><small>ALL-TIME · WIN RATE</small><b>'+winRate.toFixed(1)+'%</b><small>'+wins+' wins · '+losses+' losses</small></div><div><small>ACTIVE TRADES</small><b>'+openTrades+'</b><small>Still monitored</small></div></div>'+activeJournalPanel+'<div class="journal-periods">'+grouped+'</div><p class="journal-disclaimer">WIN/LOSS uses Analyzer Pro planned TP/SL levels, not broker-account cash P&amp;L.</p></section>';
  $("journalContent").innerHTML=journalPanel;
  connectJournalLiveFeed(activeJournal);
  const board='<div class="market-rank-head"><strong>TOP 3 · FULL SIX-STAGE BREAKDOWN</strong><span>Ranks 4–16 · percentage only</span></div><div class="market-rank-board">'+(rows||'<div class="panel">Waiting for the 16 market scan results.</div>')+'</div>';
  const ready=valid.filter(x=>x.planReady===true&&(x.direction==="BUY"||x.direction==="SELL"));
  $("signalCards").innerHTML=board+(ready.length?'<details class="liquidity-details"><summary>Validated entry plans · '+ready.length+'</summary>'+ready.map((x,i)=>'<div class="signal-rank-label">VALID ENTRY '+(i+1)+'</div>'+renderSignalCard(x,true)).join("")+'</details>':'<div class="panel"><strong>WAIT · No fully validated entry.</strong><p class="sub">All six sequential stages and the active session profile are required.</p></div>')+(weekendClosed.length?'<div class="panel"><strong>MARKET CLOSED · WEEKEND ('+weekendClosed.length+')</strong><p class="sub">'+weekendClosed.map(x=>escHtml(x.symbol+": Waiting for its next market session.")).join("<br>")+'</p></div>':"")+(unavailable.length?'<div class="panel"><strong>FEED DELAYED ('+unavailable.length+')</strong><p class="sub">'+unavailable.map(x=>escHtml(x.symbol+": "+(x.reason||"Provider data stale"))).join("<br>")+'</p></div>':"");
  const stamp=new Date(data.timestamp||Date.now());$("signalUpdated").textContent="Last Worker scan "+new Intl.DateTimeFormat("en-KE",{timeZone:"Africa/Nairobi",hour:"2-digit",minute:"2-digit",second:"2-digit"}).format(stamp)+" EAT";
  status.textContent=valid.length+"/"+results.length+" MARKETS · "+ready.length+" VALIDATED ENTRIES · SIX STAGES";
 }catch(e){status.textContent="FEED DELAYED · "+String(e?.message||e).slice(0,110)}finally{signalBusy=false;if(signalRefreshPending){signalRefreshPending=false;setTimeout(()=>{if(document.visibilityState!=="hidden"&&$("marketView")?.classList.contains("active"))refreshSignals(false,false)},250)}}})();
}
$('refreshSignals').addEventListener('click',()=>refreshSignals(true,true));
$('signalCards').addEventListener('click',e=>{const b=e.target.closest('.signal-gemini-btn');if(b)askGeminiForSignal(b.dataset.geminiSymbol)});
setInterval(()=>{if(document.visibilityState!=="hidden"&&!signalBusy&&$("marketView")?.classList.contains("active"))refreshSignals(false,false)},7000);
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible"&&$("marketView")?.classList.contains("active"))refreshSignals(true,true)});
window.addEventListener("pageshow",()=>{if($("marketView")?.classList.contains("active"))refreshSignals(true,true)});
window.addEventListener("focus",()=>{if($("marketView")?.classList.contains("active"))refreshSignals(true,true)});
\nlet activeGeminiSymbol=null;const chatHistory=[];\nfunction addChatBubble(role,text){const wrap=$('chatMessages'),welcome=wrap.querySelector('.chat-welcome');if(welcome)welcome.remove();const b=document.createElement('div');b.className='chat-bubble '+role;const label=document.createElement('div');label.className='bubble-label';label.textContent=role==='user'?'YOU':'GEMINI';const content=document.createElement('div');content.textContent=text;b.append(label,content);wrap.appendChild(b);wrap.scrollTop=wrap.scrollHeight;return b}
function renderGeminiChart(target,chartData){
 if(!target||!chartData||!Array.isArray(chartData.bars)||!chartData.bars.length){return}
 const rawBars=chartData.bars.slice(-60).filter(b=>[b.open,b.high,b.low,b.close].every(v=>Number.isFinite(Number(v))&&Number(v)>0)&&Number(b.high)>=Math.max(Number(b.open),Number(b.close))&&Number(b.low)<=Math.min(Number(b.open),Number(b.close))&&Number(b.high)>Number(b.low));
 const closes=rawBars.map(b=>Number(b.close)).sort((a,b)=>a-b),medianClose=closes.length?closes[Math.floor(closes.length/2)]:0;
 const bars=rawBars.filter(b=>medianClose>0&&Number(b.low)>=medianClose*.5&&Number(b.high)<=medianClose*1.5).slice(-48);
 if(!bars.length)return;
 const validPrice=v=>v!==null&&v!==undefined&&v!==""&&Number.isFinite(Number(v))&&Number(v)>0;
 const plan=chartData.plan&&chartData.plan.direction&&[chartData.plan.entry,chartData.plan.stopLoss,chartData.plan.takeProfit].every(validPrice)?chartData.plan:null;
 const activeLiquidity=chartData.activeLiquidity&&validPrice(chartData.activeLiquidity.price)?chartData.activeLiquidity:null;
 const preview=chartData.stageFourPreview&&[chartData.stageFourPreview.entry,chartData.stageFourPreview.stopLoss,chartData.stageFourPreview.takeProfit].every(validPrice)?chartData.stageFourPreview:null;
 const references=Array.isArray(chartData.referenceLevels)?chartData.referenceLevels.filter(x=>Number.isFinite(Number(x.price))):[];
 const candleLows=bars.map(b=>Number(b.low)),candleHighs=bars.map(b=>Number(b.high));
 let lo=Math.min(...candleLows),hi=Math.max(...candleHighs),candleSpan=Math.max(hi-lo,Math.abs(hi)*0.0001,1);
 const visible=(v)=>Number.isFinite(Number(v))&&Number(v)>=lo-candleSpan*.35&&Number(v)<=hi+candleSpan*.35;
 const nearMarket=(v,pct=.02)=>Number.isFinite(Number(v))&&medianClose>0&&Math.abs(Number(v)-medianClose)<=medianClose*pct;
 const overlayValues=[];
 const addNearby=(...values)=>values.forEach(v=>{if(v!==null&&v!==undefined&&v!==""&&Number.isFinite(Number(v))&&Number(v)>0&&nearMarket(v,.02))overlayValues.push(Number(v))});
 // Never coerce null/undefined liquidity bounds to zero: that was stretching the US30 axis below zero.
 if(activeLiquidity&&nearMarket(activeLiquidity.price))addNearby(activeLiquidity.price,activeLiquidity.zoneLow,activeLiquidity.zoneHigh);
 if(chartData.sweep&&nearMarket(chartData.sweep.level))addNearby(chartData.sweep.level,chartData.sweep.extreme);
 if(chartData.targetLiquidity&&nearMarket(chartData.targetLiquidity.price))addNearby(chartData.targetLiquidity.price);
 if(chartData.structure&&nearMarket(chartData.structure.breakLevel))addNearby(chartData.structure.breakLevel,chartData.structure.fvg?.low,chartData.structure.fvg?.high);
 if(chartData.entryZone&&nearMarket((Number(chartData.entryZone.low)+Number(chartData.entryZone.high))/2,.02))addNearby(chartData.entryZone.low,chartData.entryZone.high);
 const levels=plan||preview;
 if(levels&&[levels.entry,levels.stopLoss,levels.takeProfit].every(v=>v!==null&&v!==undefined&&nearMarket(v)))addNearby(levels.entry,levels.stopLoss,levels.takeProfit);
 references.filter(x=>x.price!==null&&x.price!==undefined&&nearMarket(x.price,.01)).sort((a,b)=>Math.abs(Number(a.price)-medianClose)-Math.abs(Number(b.price)-medianClose)).slice(0,12).forEach(x=>addNearby(x.price));
 // Scale to candle history only: distant liquidity/TP overlays must not flatten price action.
 const finiteValues=candleLows.concat(candleHighs).filter(Number.isFinite);
 if(!finiteValues.length)return;
 // Include nearby, validated plan/liquidity levels in the visible scale. Keep distant pools
 // out so a remote target cannot flatten the actual candle structure.
 const chartScaleValues=finiteValues.concat(overlayValues.filter(v=>validPrice(v)&&nearMarket(v,.02)));
 lo=Math.min(...chartScaleValues);hi=Math.max(...chartScaleValues);
 if(!(hi>lo)){const padBase=Math.max(Math.abs(lo)*0.0005,1);lo-=padBase;hi+=padBase}
 const candleRange=hi-lo,midPrice=Math.abs((hi+lo)/2),pad=Math.max(candleRange*.12,midPrice*.000015,1e-8);lo-=pad;hi+=pad;
 const W=960,H=470,L=54,R=900,T=62,B=382,plotH=B-T,step=(R-L)*.88/bars.length,candleW=Math.max(3,Math.min(9,step*.72));
 const y=v=>T+(hi-Number(v))/(hi-lo)*plotH;
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const precisionValues=bars.flatMap(b=>[b.open,b.high,b.low,b.close]).concat((plan||preview)?[(plan||preview).entry,(plan||preview).stopLoss,(plan||preview).takeProfit]:[]).map(v=>String(v??"").split(".")[1]?.length||0);
 const priceDigits=Math.max(2,Math.min(8,...[Math.max(2,...precisionValues)]));
 const price=v=>Number(v).toFixed(priceDigits);
 let svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Live '+esc(chartData.symbol)+' candlestick chart with liquidity levels and trade plan"><rect width="100%" height="100%" fill="#080808"/>';
 for(let i=0;i<=5;i++){const yy=T+i*plotH/5,p=hi-(hi-lo)*i/5;svg+='<line x1="'+L+'" y1="'+yy+'" x2="'+R+'" y2="'+yy+'" stroke="#292020" stroke-width="1"/><text x="954" y="'+(yy+4)+'" text-anchor="end" fill="#d8d0d1" font-size="12" font-weight="bold">'+esc(price(p))+'</text>'}
 const candidatePlan=plan||preview,minRR=Number(chartData.minRR)>0?Number(chartData.minRR):1.5;
 const validTargetLadder=Array.isArray(candidatePlan?.targets)&&candidatePlan.targets.length>=3&&candidatePlan.targets.slice(0,3).every(t=>validPrice(t?.price)&&Number.isFinite(Number(t?.riskReward)));
 if(candidatePlan&&!validTargetLadder){
  const en=Number(candidatePlan.entry),fin=Number(candidatePlan.takeProfit),sl=Number(candidatePlan.stopLoss),risk=Math.abs(en-sl),reward=Math.abs(fin-en),rr=risk>0?reward/risk:0;
  const side=String(candidatePlan.direction||"").toUpperCase(),isBuy=side==="BUY"||side==="LONG",isSell=side==="SELL"||side==="SHORT";
  if([en,fin,sl].every(Number.isFinite)&&risk>0&&reward>0&&rr>=minRR&&((isBuy&&fin>en&&sl<en)||(isSell&&fin<en&&sl>en))){
   candidatePlan.targets=[.30,.60,1].map((f,i)=>({label:"TP"+(i+1),price:en+(fin-en)*f,riskReward:rr*f,progressFraction:f}));
  }
 }
 const candidateRisk=candidatePlan?Math.abs(Number(candidatePlan.entry)-Number(candidatePlan.stopLoss)):0,candidateReward=candidatePlan?Math.abs(Number(candidatePlan.takeProfit)-Number(candidatePlan.entry)):0;
 const planSide=String(candidatePlan?.direction||"").toUpperCase(),validPlanGeometry=candidatePlan&&candidateRisk>0&&candidateReward>0&&((planSide==="BUY"||planSide==="LONG")?Number(candidatePlan.stopLoss)<Number(candidatePlan.entry)&&Number(candidatePlan.takeProfit)>Number(candidatePlan.entry):(planSide==="SELL"||planSide==="SHORT")?Number(candidatePlan.stopLoss)>Number(candidatePlan.entry)&&Number(candidatePlan.takeProfit)<Number(candidatePlan.entry):false);
 const levelsPlan=validPlanGeometry?candidatePlan:null;
 if(levelsPlan){const entry=Number(levelsPlan.entry),tp=Number(levelsPlan.takeProfit),sl=Number(levelsPlan.stopLoss),risk=Math.abs(entry-sl),reward=Math.abs(tp-entry),rr=risk>0&&reward>0?reward/risk:null,rrText=rr!==null?'R:R 1:'+rr.toFixed(2):'R:R N/A',ye=y(entry),yt=y(tp),ys=y(sl),greenTop=Math.min(ye,yt),greenHeight=Math.max(2,Math.abs(ye-yt)),redTop=Math.min(ye,ys),redHeight=Math.max(2,Math.abs(ye-ys));svg+='<rect x="'+(L+Math.round((R-L)*.42))+'" y="'+greenTop+'" width="'+Math.round((R-L)*.58)+'" height="'+greenHeight+'" fill="#168447" fill-opacity="'+(plan?".52":".32")+'" stroke="#48d982" stroke-width="2.6" stroke-dasharray="'+(plan?"0":"5 4")+'"/><rect x="'+(L+Math.round((R-L)*.42))+'" y="'+redTop+'" width="'+Math.round((R-L)*.58)+'" height="'+redHeight+'" fill="#a51e2b" fill-opacity="'+(plan?".56":".34")+'" stroke="#ff5966" stroke-width="2.6" stroke-dasharray="'+(plan?"0":"5 4")+'"/><line x1="'+L+'" y1="'+ye+'" x2="'+R+'" y2="'+ye+'" stroke="#fff" stroke-width="1.8" stroke-dasharray="5 3"/><rect x="741" y="'+Math.max(T+13,Math.min(B-18,greenTop+5))+'" width="144" height="19" rx="4" fill="#07351d" fill-opacity=".94"/><text x="748" y="'+Math.max(T+27,Math.min(B-4,greenTop+19))+'" fill="#b8ffd0" font-size="12" font-weight="bold">TP3 '+esc(price(tp))+'</text><text x="748" y="'+Math.max(T+42,Math.min(B-4,greenTop+35))+'" fill="#b8ffd0" font-size="11" font-weight="bold">'+rrText+'</text><rect x="741" y="'+Math.max(T+13,Math.min(B-18,redTop+5))+'" width="144" height="19" rx="4" fill="#470b12" fill-opacity=".94"/><text x="748" y="'+Math.max(T+27,Math.min(B-4,redTop+19))+'" fill="#ffc0c4" font-size="12" font-weight="bold">SL '+esc(price(sl))+'</text><rect x="'+(R-152)+'" y="'+Math.max(T+2,Math.min(B-21,ye-20))+'" width="147" height="19" rx="4" fill="#252525" stroke="#eee"/><text x="'+(R-145)+'" y="'+Math.max(T+16,Math.min(B-7,ye-6))+'" fill="#fff" font-size="11" font-weight="bold">ENTRY '+esc(price(entry))+'</text>'}
 if(levelsPlan&&Array.isArray(candidatePlan.targets)){candidatePlan.targets.slice(0,3).forEach((t,i)=>{const yy=y(Number(t.price));if(yy<T||yy>B)return;const label="TP"+(i+1)+" "+price(t.price)+" · 1:"+Number(t.riskReward||0).toFixed(2);svg+='<line x1="'+(R-175)+'" y1="'+yy+'" x2="'+R+'" y2="'+yy+'" stroke="#48d982" stroke-width="'+(i===0?2.2:1.5)+'" stroke-dasharray="'+(i===0?"0":"5 3")+'"/><rect x="'+(R-172)+'" y="'+Math.max(T+2,Math.min(B-18,yy-16))+'" width="166" height="16" rx="3" fill="#07351d" fill-opacity=".95"/><text x="'+(R-166)+'" y="'+Math.max(T+14,Math.min(B-6,yy-4))+'" fill="#b8ffd0" font-size="10" font-weight="bold">'+esc(label)+'</text>'})}
 references.forEach(ref=>{if(activeLiquidity&&String(ref.side).toUpperCase()===String(activeLiquidity.side).toUpperCase()&&Math.abs(Number(ref.price)-Number(activeLiquidity.price))<1e-9)return;const yy=y(ref.price);if(yy>=T&&yy<=B){const c=String(ref.side).toUpperCase()==="HIGH"?"#7aa8d8":"#a78bca";svg+='<line x1="'+L+'" y1="'+yy+'" x2="'+R+'" y2="'+yy+'" stroke="'+c+'" stroke-width="1.5" stroke-dasharray="3 7" opacity=".72"/><text x="'+(R-5)+'" y="'+(yy-5)+'" text-anchor="end" fill="'+c+'" font-size="10">'+esc(ref.label||(ref.side==="HIGH"?"BUY-SIDE LIQUIDITY":"SELL-SIDE LIQUIDITY"))+' '+esc(price(ref.price))+'</text>'}});
 if(activeLiquidity){const yy=y(activeLiquidity.price);if(yy>=T&&yy<=B){const swept=!!chartData.sweep;const lineColor=swept?'#f3d36b':'#ff424d';if(Number.isFinite(activeLiquidity.zoneLow)&&Number.isFinite(activeLiquidity.zoneHigh)&&activeLiquidity.zoneHigh>activeLiquidity.zoneLow){const zy=y(activeLiquidity.zoneHigh),zl=y(activeLiquidity.zoneLow);svg+='<rect x="'+L+'" y="'+Math.min(zy,zl)+'" width="'+(R-L)+'" height="'+Math.max(2,Math.abs(zl-zy))+'" fill="'+lineColor+'" fill-opacity=".08"/>'}svg+='<line x1="'+L+'" y1="'+yy+'" x2="'+R+'" y2="'+yy+'" stroke="'+lineColor+'" stroke-width="3.5" stroke-linecap="round"/><rect x="'+(L+5)+'" y="'+Math.max(T+4,yy-25)+'" width="238" height="20" rx="5" fill="#16090b" stroke="'+lineColor+'"/><text x="'+(L+12)+'" y="'+Math.max(T+18,yy-11)+'" fill="'+lineColor+'" font-size="12" font-weight="bold">ACTIVE LIQUIDITY · '+(swept?'SWEPT':'APPROACH')+'</text><text x="'+(L+250)+'" y="'+(yy-7)+'" fill="'+lineColor+'" font-size="12" font-weight="bold">'+esc(String(activeLiquidity.label||"LIQUIDITY").slice(0,22))+' '+esc(price(activeLiquidity.price))+'</text>'}}
 if(chartData.sweep&&Number.isFinite(Number(chartData.sweep.level))){const rawY=y(chartData.sweep.level),off=rawY<T||rawY>B,yy=Math.max(T,Math.min(B,rawY)),edge=rawY<T?'ABOVE':'BELOW';svg+='<line x1="'+L+'" y1="'+yy+'" x2="'+R+'" y2="'+yy+'" stroke="#f3d36b" stroke-width="2.5" stroke-dasharray="8 4"/><path d="M '+(R-238)+' '+(yy-5)+' l 5 5 -5 5 -5 -5 z" fill="#f3d36b" stroke="#080808" stroke-width="1"/><rect x="'+(R-226)+'" y="'+(yy>=B-32?yy-29:yy+8)+'" width="218" height="19" rx="5" fill="#29210a" stroke="#f3d36b"/><text x="'+(R-219)+'" y="'+(yy>=B-32?yy-16:yy+21)+'" fill="#f3d36b" font-size="11" font-weight="bold">SWEEP '+(off?edge+' VIEW · ':'CONFIRMED · ')+esc(price(chartData.sweep.level))+'</text>'}
 bars.forEach((c,i)=>{const x=L+(i+.5)*step,o=y(c.open),cl=y(c.close),h=y(c.high),l=y(c.low),up=Number(c.close)>=Number(c.open),color=up?'#56d58b':'#ff5966';svg+='<line x1="'+x+'" y1="'+h+'" x2="'+x+'" y2="'+l+'" stroke="'+color+'" stroke-width="1.5"/><rect x="'+(x-candleW/2)+'" y="'+Math.min(o,cl)+'" width="'+candleW+'" height="'+Math.max(1.5,Math.abs(cl-o))+'" fill="'+color+'" stroke="'+color+'" stroke-width="1"/>'});
 const last=bars.at(-1),direction=(plan||preview)?((plan||preview).direction==='BUY'?'LONG':'SHORT'):'WAIT';
 const chartEnd=L+(R-L)*.88,stageFlags=Array.isArray(chartData.stages)?chartData.stages:[],confirmed=i=>!!stageFlags[i]?.confirmed;
 const pathPlan=plan||preview,side=String(activeLiquidity?.side||"").toUpperCase(),buy=pathPlan?pathPlan.direction==="BUY":side==="LOW",recent=bars.slice(-24),recentHigh=Math.max(...recent.map(b=>Number(b.high))),recentLow=Math.min(...recent.map(b=>Number(b.low))),range=Math.max(recentHigh-recentLow,(hi-lo)*.08);
 const pts=[[chartEnd+2,Number(last.close)]],labels=["NOW"],add=(label,value)=>{if(Number.isFinite(Number(value))&&Number(value)>0){pts.push([chartEnd+pts.length*16,Number(value)]);labels.push(label)}};
 const sweepDone=confirmed(2)||!!chartData.sweep,structureDone=confirmed(3)||!!chartData.structure,retracementDone=confirmed(4),entryDone=confirmed(5)||!!plan;
 if(!entryDone){
   if(!sweepDone&&activeLiquidity){const poolPrice=Number(activeLiquidity.price),ahead=buy?poolPrice>=Number(last.close):poolPrice<=Number(last.close);if(ahead){add("NEXT LIQUIDITY",poolPrice);const ext=Number(chartData.sweep?.extreme);add("POSSIBLE SWEEP",Number.isFinite(ext)&&ext>0?ext:poolPrice+(buy?-1:1)*range*.035)}}
   if(!structureDone){const br=Number(chartData.structure?.breakLevel);if(Number.isFinite(br)&&br>0)add("MSS TRIGGER",br);else if(sweepDone)add("MSS STILL NEEDED",buy?recentHigh:recentLow)}
   if(structureDone&&!retracementDone){const f=chartData.structure?.fvg,z=f?(Number(f.low)+Number(f.high))/2:Number(chartData.structure?.breakLevel);if(Number.isFinite(z)&&z>0)add("RETRACE / ENTRY ZONE",z)}
   if(retracementDone&&!entryDone){const z=chartData.entryZone;const midpoint=z?(Number(z.low)+Number(z.high))/2:Number(pathPlan?.entry);add("M1 CONFIRMATION",midpoint)}
   if(chartData.targetLiquidity&&(sweepDone||structureDone))add("CONTINUATION TARGET",Number(chartData.targetLiquidity.price));
   if(pathPlan)add("TARGET AREA",Number(pathPlan.takeProfit));
 }else if(plan){add("ENTRY",Number(plan.entry));add("TAKE PROFIT",Number(plan.takeProfit))}
 if(pts.length>1){const path=pts.map((p,i)=>(i?'L':'M')+p[0]+' '+y(p[1])).join(' ');svg+='<defs><marker id="pricePathArrow" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto"><path d="M0,0 L0,6 L7,3 z" fill="#f5d36c"/></marker></defs><path d="'+path+'" fill="none" stroke="#f5d36c" stroke-width="3" stroke-dasharray="7 4" stroke-linecap="round" stroke-linejoin="round" marker-end="url(#pricePathArrow)"/>';pts.forEach((p,i)=>{svg+='<circle cx="'+p[0]+'" cy="'+y(p[1])+'" r="4" fill="#f5d36c" stroke="#080808" stroke-width="2"/><text x="'+(p[0]+3)+'" y="'+Math.max(T+13,Math.min(B-5,y(p[1])-9))+'" fill="#f5d36c" font-size="9" font-weight="bold">'+labels[i]+'</text>'});svg+='<text x="'+(chartEnd+4)+'" y="'+(T+15)+'" fill="#f5d36c" font-size="10" font-weight="bold">POSSIBLE NEXT MOVE · '+(buy?'LONG BIAS':'SHORT BIAS')+'</text><text x="'+(chartEnd+4)+'" y="'+(B+18)+'" fill="#f5d36c" font-size="9">Completed stages are not replayed · scenario only</text>'}else{svg+='<text x="'+(chartEnd+8)+'" y="'+(T+25)+'" fill="#f3d36b" font-size="12" font-weight="bold">WAIT · NO VALID FUTURE LEVEL</text>'}

 svg+='<text x="'+L+'" y="28" fill="#fff" font-size="20" font-weight="bold">'+esc(chartData.symbol)+' · M1 CANDLESTICKS · '+direction+'</text><text x="'+L+'" y="47" fill="#aaa" font-size="11">Actual Analyzer Pro candles · '+esc(chartData.fetchedAt||'')+'</text><text x="'+R+'" y="28" text-anchor="end" fill="'+(plan?'#75e39b':'#f3d36b')+'" font-size="16" font-weight="bold">'+(plan?'VALIDATED '+direction:'WAIT · NO CONFIRMED ENTRY')+'</text><text x="'+L+'" y="415" fill="#aaa" font-size="11">Earlier</text><text x="'+R+'" y="415" text-anchor="end" fill="#aaa" font-size="11">Latest · '+esc(last.time||'')+'</text>';
 if(!plan&&!preview)svg+='<text x="'+(W/2)+'" y="452" text-anchor="middle" fill="#f3d36b" font-size="12">Yellow route = next structural trigger and liquidity continuation · scenario only.</text>';
 svg+='</svg>';
 const card=document.createElement('div');card.className='gemini-chart-card';card.innerHTML='<div class="gemini-chart-title">LIVE MARKET CHART · '+esc(chartData.symbol)+'</div>'+svg+'<div class="gemini-chart-legend"><span>— Liquidity pools</span><span>— Swept level</span><span>■ Green: TP</span><span>■ Red: SL</span></div><div class="gemini-chart-note">'+(plan?'Validated '+direction+' plan · verify price and spread in MT5.':preview?'Stage-four structural SL/TP preview only · not an entry signal.':'No stage-four structure preview yet. Wait for the actual sweep and MSS.')+'</div>';
 const openChart=()=>openGeminiChartFullscreen(chartData,card);
 card.setAttribute('role','button');card.setAttribute('tabindex','0');card.setAttribute('aria-label','Open '+chartData.symbol+' chart full screen');card.style.cursor='zoom-in';
 card.addEventListener('click',openChart);card.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();openChart()}});
 target.appendChild(card);
}\nasync function renderGeminiChartSet(target,chartData){
 if(!target||!chartData||!Array.isArray(chartData.bars)||!chartData.bars.length)return;
 const fetchInterval=async interval=>{try{const r=await fetch('/api/market-candles?symbol='+encodeURIComponent(chartData.symbol)+'&interval='+interval,{cache:'no-store',signal:AbortSignal.timeout(12000)});if(!r.ok)throw Error();const d=await r.json(),bars=parseCandleData(d);return bars.length?bars:null}catch{return null}};
 const [bars15m,bars5m,bars1m]=await Promise.all([fetchInterval('15m'),fetchInterval('5m'),fetchInterval('1m')]);
 const baseBars=bars1m||chartData.bars;
 const grid=document.createElement("div");grid.className="gemini-chart-set";grid.style.cssText="display:grid;grid-template-columns:minmax(0,1fr);gap:12px;margin-top:14px;width:100%;";
 const completedFlags=(chartData.stages||[]).map(()=>({confirmed:true}));
 const variants=[
  {title:"1 · SIX-LEVEL LIQUIDITY MAP · "+(bars15m?"15M":bars5m?"5M":"1M FALLBACK"),note:(bars15m?"15-minute":bars5m?"5-minute":"1-minute fallback")+" structure · all mapped liquidity references are listed below; candles remain enlarged and readable.",data:{...chartData,bars:bars15m||bars5m||baseBars,chartInterval:bars15m?'15m':'5m',diagramTitle:"1 · SIX-LEVEL LIQUIDITY MAP",plan:null,stageFourPreview:null,sweep:null,structure:null,targetLiquidity:null,stages:completedFlags,entryZone:null}},
  {title:"2 · LIQUIDITY APPROACH / SWEEP · "+(bars5m?"5M":bars15m?"15M":"1M FALLBACK"),note:(bars5m?"5-minute":bars15m?"15-minute":"1-minute fallback")+" candles · "+(chartData.sweep?"sweep shown only where scanner evidence confirms it.":"approach view only. No confirmed sweep is being claimed."),data:{...chartData,bars:bars5m||bars15m||baseBars,chartInterval:bars5m?'5m':'15m',diagramTitle:"2 · LIQUIDITY APPROACH / SWEEP",plan:null,stageFourPreview:null,stages:chartData.stages||[]}},
  {title:"3 · 1M ENTRY · STRUCTURAL SL / TP",note:chartData.plan?"1-minute entry structure · green reward zone / red risk zone.":chartData.stageFourPreview?"1-minute provisional structure preview · wait for entry confirmation.":"1-minute candles · no defensible entry/SL/TP geometry yet, so no artificial boxes are drawn.",data:{...chartData,bars:bars1m||baseBars,chartInterval:'1m',diagramTitle:"3 · 1M ENTRY · STRUCTURAL SL / TP",activeLiquidity:null,referenceLevels:[],sweep:null,structure:chartData.structure,targetLiquidity:null,stages:completedFlags}}
 ];
 for(const item of variants){
  const section=document.createElement("section");section.className="gemini-chart-section";section.style.cssText="min-width:0;border:1px solid #542027;border-radius:14px;background:#0c090a;padding:10px;overflow:hidden;";
  const heading=document.createElement("div");heading.textContent=item.title;heading.style.cssText="font-size:12px;font-weight:900;letter-spacing:.04em;margin:2px 2px 8px;color:#f5e9ea;";
  const host=document.createElement("div");host.style.cssText="width:100%;min-width:0;";
  section.append(heading,host);grid.appendChild(section);renderGeminiChart(host,item.data);
  if(item.title.startsWith("1 · SIX-LEVEL")){
   const levels=Array.isArray(chartData.referenceLevels)?chartData.referenceLevels:(Array.isArray(chartData.rawLevels)?chartData.rawLevels:[]);
   const levelBox=document.createElement("div");levelBox.style.cssText="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;margin-top:9px;";
   levels.slice(0,6).forEach(level=>{if(!Number.isFinite(Number(level.price)))return;const cell=document.createElement("div");cell.style.cssText="min-width:0;padding:9px;border:1px solid #452027;border-radius:8px;background:#100a0b;";const name=document.createElement("strong");name.style.cssText="display:block;font-size:10px;color:"+(String(level.side).toUpperCase()==="HIGH"?"#8db9ee":"#c4a6ed");name.textContent=String(level.label||level.name||"LIQUIDITY").toUpperCase();const val=document.createElement("span");val.style.cssText="display:block;margin-top:4px;font-size:12px;font-weight:900;color:#fff;font-variant-numeric:tabular-nums;overflow-wrap:anywhere";val.textContent=Number(level.price).toLocaleString(undefined,{maximumFractionDigits:8});cell.append(name,val);levelBox.appendChild(cell)});
   if(levelBox.childElementCount)host.appendChild(levelBox);
  }
  const card=host.querySelector(".gemini-chart-card");
  if(card){const title=card.querySelector(".gemini-chart-title");if(title)title.textContent=item.title;const note=card.querySelector(".gemini-chart-note");if(note)note.textContent=item.note;}
 }
 target.appendChild(grid);
}
function openGeminiChartFullscreen(chartData,card){
 const prior=document.getElementById('geminiChartFullscreen');if(prior)prior.remove();
 const overlay=document.createElement('div');overlay.id='geminiChartFullscreen';overlay.className='gemini-chart-fullscreen';overlay.style.overscrollBehavior='contain';overlay.setAttribute('role','dialog');overlay.setAttribute('aria-modal','true');overlay.setAttribute('aria-label','Expanded market chart');
 const top=document.createElement('div');top.className='gemini-chart-fullscreen-top';
 const heading=document.createElement('div');heading.className='gemini-chart-fullscreen-heading';heading.textContent=(chartData.diagramTitle||chartData.symbol)+' · FULL-SCREEN CHART';
 const close=document.createElement('button');close.type='button';close.className='gemini-chart-fullscreen-close';close.setAttribute('aria-label','Close chart and return to Gemini');close.textContent='✕';
 const body=document.createElement('div');body.className='gemini-chart-fullscreen-body';
 const chartWrap=document.createElement('div');chartWrap.className='gemini-chart-fullscreen-chart';chartWrap.style.cssText='width:100%;min-height:0;flex:1;display:flex;align-items:center;justify-content:center;overflow:hidden;touch-action:pan-y';
 const svg=card.querySelector('svg');let originalViewBox='0 0 960 470';
 if(svg){const clone=svg.cloneNode(true);clone.removeAttribute('role');clone.setAttribute('preserveAspectRatio','xMidYMid meet');clone.style.width='100%';clone.style.height='100%';clone.style.maxHeight='100%';clone.style.display='block';clone.style.touchAction='none';chartWrap.appendChild(clone);originalViewBox=clone.getAttribute('viewBox')||originalViewBox}
 const zoom=document.createElement('div');zoom.className='gemini-chart-zoom-controls';
 const minus=document.createElement('button');minus.type='button';minus.textContent='−';minus.setAttribute('aria-label','Zoom out');
 const plus=document.createElement('button');plus.type='button';plus.textContent='+';plus.setAttribute('aria-label','Zoom in');
 const reset=document.createElement('button');reset.type='button';reset.textContent='RESET';reset.setAttribute('aria-label','Reset chart zoom');
 zoom.append(minus,plus,reset);
 let zoomLevel=1,panX=0,panY=0,drag=null;
 const base=originalViewBox.split(/\s+/).map(Number);
 const applyZoom=()=>{if(!svg)return;const w=base[2]/zoomLevel,h=base[3]/zoomLevel,maxX=base[2]-w,maxY=base[3]-h;panX=Math.max(-maxX/2,Math.min(maxX/2,panX));panY=Math.max(-maxY/2,Math.min(maxY/2,panY));svg.setAttribute('viewBox',(base[0]+(base[2]-w)/2-panX)+' '+(base[1]+(base[3]-h)/2-panY)+' '+w+' '+h)};
 const setZoom=z=>{zoomLevel=Math.max(1,Math.min(12,z));applyZoom()};
 plus.addEventListener('click',()=>setZoom(zoomLevel*1.35));
 minus.addEventListener('click',()=>setZoom(zoomLevel/1.35));
 reset.addEventListener('click',()=>{zoomLevel=1;panX=0;panY=0;applyZoom()});
 if(svg){svg.addEventListener('wheel',e=>{e.preventDefault();setZoom(zoomLevel*(e.deltaY<0?1.15:1/1.15))},{passive:false});svg.addEventListener('pointerdown',e=>{drag={x:e.clientX,y:e.clientY,px:panX,py:panY};svg.setPointerCapture?.(e.pointerId)});svg.addEventListener('pointermove',e=>{if(!drag)return;const rect=svg.getBoundingClientRect(),scale=base[2]/Math.max(1,rect.width)/zoomLevel;panX=drag.px-(e.clientX-drag.x)*scale;panY=drag.py-(e.clientY-drag.y)*scale;applyZoom()});const endDrag=()=>{drag=null};svg.addEventListener('pointerup',endDrag);svg.addEventListener('pointercancel',endDrag)}
 const levels=chartData.plan||chartData.stageFourPreview||null;
 const table=document.createElement('div');table.className='gemini-scenario-table';
 const heading2=document.createElement('div');heading2.className='gemini-scenario-title';heading2.textContent='TRADE SCENARIO · '+(levels?(chartData.plan?'VALIDATED':'PROJECTED · NOT CONFIRMED'):'WAITING FOR STAGE 4');
 table.appendChild(heading2);
 if(levels){
  const rows=[['DIRECTION',String(levels.direction||'').toUpperCase()==='BUY'||String(levels.direction||'').toUpperCase()==='LONG'?'LONG':'SHORT',true],['POSSIBLE ENTRY',levels.entry,false],['STRUCTURAL STOP LOSS',levels.stopLoss,false],...(Array.isArray(levels.targets)&&levels.targets.length?levels.targets.slice(0,3).map((t,i)=>['TP'+(i+1)+' · '+String(t.label||'NEXT LIQUIDITY'),Number(t.price),false,'1:'+Number(t.riskReward).toFixed(2)]):[['TAKE PROFIT',levels.takeProfit,false]])];
  rows.forEach(([k,v,isText,rr])=>{const row=document.createElement('div');row.className='gemini-scenario-row';const key=document.createElement('span');key.textContent=k;const val=document.createElement('strong');val.textContent=isText?v:Number.isFinite(Number(v))?Number(v).toLocaleString(undefined,{maximumFractionDigits:8}):'NOT AVAILABLE';if(rr&&rr!=='1:NaN')val.textContent+=' · '+rr;row.append(key,val);table.appendChild(row)});
 }else{
  const msg=document.createElement('div');msg.className='gemini-scenario-wait';msg.textContent='No confirmed Stage 4 structure yet. Direction and SL/TP are not invented. The yellow route is an illustrative scenario only.';table.appendChild(msg);
 }
 const note=document.createElement('div');note.className='gemini-chart-fullscreen-note';note.textContent='Yellow route = expected next structural path and opposing-liquidity continuation, not confirmed price movement or a guaranteed prediction. Verify live price, spread and structure in MT5.';
 body.append(chartWrap,zoom,table,note);top.append(heading,close);overlay.append(top,body);document.body.appendChild(overlay);document.body.style.overflow='hidden';
 const dismiss=()=>{zoomLevel=1;panX=0;panY=0;if(svg)svg.setAttribute('viewBox',originalViewBox);const sourceSvg=card&&card.querySelector('svg');if(sourceSvg)sourceSvg.setAttribute('viewBox',originalViewBox);overlay.remove();document.body.style.overflow='';document.documentElement.style.overflow='';document.removeEventListener('keydown',onKey)};
 const onKey=e=>{if(e.key==='Escape')dismiss()};
 close.addEventListener('click',dismiss);overlay.addEventListener('click',e=>{if(e.target===overlay)dismiss()});document.addEventListener('keydown',onKey);close.focus();
}
async function sendGeminiMessage(message){const clean=message.trim();if(!clean)return;const input=$('chatInput'),send=$('sendChatBtn');addChatBubble('user',clean);chatHistory.push({role:'user',text:clean});input.value='';send.disabled=true;$('chatStatus').textContent='Gemini is thinking…';const pending=addChatBubble('assistant','Thinking…');try{const res=await fetch('/api/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({messages:chatHistory.slice(-20),symbol:activeGeminiSymbol||selectedSymbol||'EURUSD',includeChart:!!activeGeminiSymbol,snapshot:activeGeminiSymbol?(window.marketGeminiSnapshots&&window.marketGeminiSnapshots[activeGeminiSymbol]):null}),signal:AbortSignal.timeout(65000)});const data=await res.json().catch(()=>({}));if(!res.ok)throw Error(data.error||'Gemini could not answer ('+res.status+')');const answer=String(data.text||'').trim();if(!answer)throw Error('Gemini returned an empty answer.');pending.lastChild.textContent=answer;if(data.chart)renderGeminiChartSet(pending,data.chart);else if(activeGeminiSymbol){try{const feed=await fetch('/api/market-candles?symbol='+encodeURIComponent(activeGeminiSymbol)+'&interval=1m',{cache:'no-store',signal:AbortSignal.timeout(12000)});if(feed.ok){const raw=await feed.json(),bars=parseCandleData(raw),snap=window.marketGeminiSnapshots&&window.marketGeminiSnapshots[activeGeminiSymbol],p=snap?.planReady&&snap?.plan?snap.plan:null;if(bars.length)renderGeminiChartSet(pending,{symbol:activeGeminiSymbol,bars,plan:p?{...p,targets:p.targets||[0.30,0.60,1].map((f,i)=>({label:'TP'+(i+1),price:Number(p.entry)+(Number(p.takeProfit)-Number(p.entry))*f,riskReward:Number(p.riskReward)*f}))}:null,stageFourPreview:null,referenceLevels:[]})}}catch{}}chatHistory.push({role:'assistant',text:answer});$('chatStatus').textContent='Gemini · ready'}catch(e){pending.lastChild.textContent='I could not complete that response: '+e.message;$('chatStatus').textContent='Please try again.'}finally{send.disabled=false;input.focus();$('chatMessages').scrollTop=$('chatMessages').scrollHeight}}\n$('chatForm').addEventListener('submit',e=>{e.preventDefault();sendGeminiMessage($('chatInput').value)});\n$('chatInput').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();$('chatForm').requestSubmit()}});\nfunction wireSuggestions(){document.querySelectorAll('[data-prompt]').forEach(b=>b.onclick=()=>sendGeminiMessage(b.dataset.prompt))}\nwireSuggestions();\n$('closeGeminiBtn').addEventListener('click',()=>{$('geminiView').classList.remove('open');$('geminiView').setAttribute('aria-hidden','true');});
$('newChatBtn').addEventListener('click',()=>{chatHistory.length=0;$('chatMessages').innerHTML='<div class=\"chat-welcome\"><div class=\"gemini-mark large\">G</div><h2>What can I help you with?</h2><p>Ask any question. No screenshots required.</p><div class=\"suggestions\"><button data-prompt=\"Explain a trading concept in simple terms.\">Explain a trading concept</button><button data-prompt=\"Help me create a study timetable for this week.\">Create a study plan</button><button data-prompt=\"Explain a difficult topic step by step.\">Learn something new</button></div></div>';$('chatStatus').textContent='New conversation started.';wireSuggestions()});\n</script><script>if(\"serviceWorker\" in navigator){window.addEventListener(\"load\",()=>navigator.serviceWorker.register(\"/api/service-worker.js?v=832\",{scope:\"/api/\"}).catch(e=>console.warn(\"PWA service worker:\",e)));}</script>\n<script>refreshHomeSnapshots();renderMarketLoading();refreshSignals(true);</script></body></html>\n<style>\n.stage-row{grid-template-columns:27px minmax(0,1fr) auto;align-items:start}\n.stage-main{min-width:0}\n.stage-top{display:flex;align-items:center;justify-content:space-between;gap:8px}\n.stage-percent{font-size:11px;color:#aaa;white-space:nowrap;font-variant-numeric:tabular-nums}\n.stage-percent.done{color:#7ce2a7}.stage-percent.fail{color:#ffaaaa}.stage-percent.active{color:#ff777f}\n.stage-bar{height:5px;background:#2b2021;border-radius:99px;overflow:hidden;margin:6px 0}\n.stage-bar span{display:block;height:100%;background:#7ce2a7;border-radius:99px;transition:width .4s}\n.stage-bar.scanning span{width:100%;background:linear-gradient(90deg,#6b171e 0%,#ff303b 45%,#ff9aa0 50%,#ff303b 55%,#6b171e 100%);background-size:220% 100%;animation:stageScan 1.8s linear infinite}\n@keyframes stageScan{from{background-position:100% 0}to{background-position:-120% 0}}\n.stage-state{align-self:start}\n.liquidity-details{margin-top:12px;border:1px solid #42171d;border-radius:10px;background:#0d090a;overflow:hidden}\n.liquidity-details summary{list-style:none;cursor:pointer;display:flex;align-items:center;justify-content:space-between;gap:10px;padding:11px 12px;font-size:12px;font-weight:850;color:#f0dfe1}\n.liquidity-details summary::-webkit-details-marker{display:none}\n.liquidity-details summary:after{content:'⌄';font-size:17px;color:#ff777f;transition:transform .2s}\n.liquidity-details[open] summary:after{transform:rotate(180deg)}\n.liquidity-details .level-grid{padding:0 9px 9px}\n.details-hint{margin-left:auto;color:#9e8588;font-size:10px;font-weight:600}\n</style>\n<style>.stage-bar span{height:100%;border-radius:99px;transition:width 1.2s ease,background-color 1.2s ease;background:#a51c29}.stage-bar span.in-progress{background:linear-gradient(90deg,#a5101c 0%,#e12a35 55%,#8fd6a5 100%)}.stage-bar span.complete{background:#78d99a}.entry-alert{margin-top:12px;padding:12px;border:1px solid #5a9a69;border-radius:10px;background:#102719;color:#a6efb8;font-size:12px;font-weight:950;letter-spacing:.04em;text-align:center}</style>\n\n<style>\n.market-ranked-detail{margin:9px 0 13px}.market-rank-headline{display:flex;justify-content:space-between;align-items:center;padding:7px 3px;font-size:13px;font-weight:900}.market-rank-headline span{font-variant-numeric:tabular-nums;color:#b8e2c5}.market-rank-expand{border:1px solid #303030;border-radius:12px;background:#111;margin:7px 0;overflow:hidden}.market-rank-expand>summary{list-style:none;display:grid;grid-template-columns:28px minmax(0,1fr) auto 20px;align-items:center;gap:9px;padding:12px;cursor:pointer}.market-rank-expand>summary::-webkit-details-marker{display:none}.market-rank-number{width:25px;height:25px;display:grid;place-items:center;border:1px solid #555;border-radius:50%;font-size:11px;font-weight:900}.market-rank-summary-name{font-size:13px;font-weight:850}.market-rank-summary-name small{display:block;font-size:10px;color:#999;font-weight:500;margin-top:2px}.market-rank-value{font-size:13px;font-weight:900;font-variant-numeric:tabular-nums}.market-rank-arrow{font-size:19px;color:#aaa;transition:transform .2s}.market-rank-expand[open] .market-rank-arrow{transform:rotate(180deg)}.market-rank-expanded{padding:0 7px 8px}.market-rank-expanded .signal-card{margin:0}.market-ranked-detail .signal-card{margin:0}\n.gemini-chart-fullscreen{position:fixed;inset:0;z-index:100000;background:#050505;color:#f4eeee;display:flex;flex-direction:column;padding:env(safe-area-inset-top) 10px env(safe-area-inset-bottom);overflow:auto}.gemini-chart-fullscreen-top{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:54px;border-bottom:1px solid #4c2025;flex-shrink:0}.gemini-chart-fullscreen-heading{font-size:14px;font-weight:900;letter-spacing:.06em;color:#ff858d}.gemini-chart-fullscreen-close{width:42px;height:42px;border:1px solid #713039;border-radius:50%;background:#190d0f;color:#fff;font-size:20px;font-weight:800;cursor:pointer}.gemini-chart-fullscreen-body{flex:1;display:flex;flex-direction:column;justify-content:center;min-height:0;gap:12px}.gemini-chart-fullscreen-body svg{width:100%;height:auto;max-height:calc(100dvh - 150px);object-fit:contain;background:#080808;border-radius:8px}.gemini-chart-fullscreen-note{font-size:12px;line-height:1.5;color:#d9c9ca;background:#160d0f;border:1px solid #482027;border-radius:9px;padding:10px}.gemini-chart-card:focus-visible{outline:2px solid #ff747e;outline-offset:3px}\n.gemini-chart-card{margin-top:12px;padding:10px;border:1px solid #542027;border-radius:12px;background:#090707;overflow:hidden}.gemini-chart-title{font-size:12px;font-weight:900;letter-spacing:.06em;color:#ff8b92;margin:2px 0 8px}.gemini-chart-card svg{display:block;width:100%;height:300px;max-height:none;background:#080808;border-radius:8px}@media(min-width:700px){.gemini-chart-card svg{height:360px}}.gemini-chart-fullscreen-chart svg{width:100%;height:100%;max-height:calc(100dvh - 190px);object-fit:contain}.gemini-chart-section{width:100%;min-width:0}.gemini-chart-set{width:100%;min-width:0;overflow:visible}.gemini-chart-legend{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px;color:#cbbfc0;font-size:10px}.gemini-chart-note{font-size:11px;line-height:1.5;color:#d0c2c4;margin-top:8px;padding:9px;background:#160d0f;border-radius:8px}.gemini-chart-card .gemini-chart-legend span:nth-child(3){color:#75e39b}.gemini-chart-card .gemini-chart-legend span:nth-child(4){color:#ff777d}\n
.gemini-chart-fullscreen{padding:env(safe-area-inset-top) 8px env(safe-area-inset-bottom);height:100dvh;max-height:100dvh;overflow:hidden}
.gemini-chart-fullscreen-top{min-height:48px}
.gemini-chart-fullscreen-body{justify-content:flex-start;gap:6px;padding-bottom:4px;flex:1;min-height:0;overflow-y:auto}
.gemini-chart-fullscreen-chart{height:48dvh;min-height:260px;max-height:54dvh;width:100%;flex:0 0 48dvh;background:#080808;border:1px solid #2b2020;border-radius:8px;overflow:hidden}
.gemini-chart-fullscreen-chart svg{width:100%!important;height:100%!important;max-height:none!important;object-fit:fill}.gemini-scenario-table{flex-shrink:0;width:100%}.journal-break-even{color:#f5d36c;font-weight:800}
.gemini-chart-zoom-controls{display:flex;justify-content:center;align-items:center;gap:12px;flex-shrink:0}
.gemini-chart-zoom-controls button{min-width:48px;height:38px;border:1px solid #713039;border-radius:9px;background:#190d0f;color:#fff;font-size:20px;font-weight:800}
.gemini-chart-zoom-controls button:last-child{font-size:11px;min-width:72px}
.gemini-scenario-table{flex-shrink:0;border:1px solid #552129;border-radius:10px;background:#10090a;overflow:hidden}
.gemini-scenario-title{padding:10px 12px;color:#ff9aa1;font-size:12px;font-weight:900;letter-spacing:.04em;border-bottom:1px solid #392025}
.gemini-scenario-row{display:flex;justify-content:space-between;gap:14px;padding:9px 12px;border-bottom:1px solid #282020;font-size:12px}
.gemini-scenario-row span{color:#aa9b9d}.gemini-scenario-row strong{color:#fff;font-variant-numeric:tabular-nums;text-align:right}
.gemini-scenario-wait{padding:12px;color:#e6cc78;font-size:12px;line-height:1.5}
.gemini-chart-fullscreen-note{flex-shrink:0;font-size:11px;line-height:1.45;color:#d9c9ca;background:#160d0f;border:1px solid #482027;border-radius:9px;padding:9px}
</style>`;

async function getGeminiMarketContext(symbol) {
 if(!SCAN_SYMBOLS.has(symbol))return {ok:false,error:"No supported market was selected."};
 const intervals=["15m","5m","1m"];
 const timeframes=await Promise.all(intervals.map(async interval=>{
  try{
   const req=new Request("https://internal/api/market-candles?symbol="+encodeURIComponent(symbol)+"&interval="+interval);
   const res=await handleMarketCandles(req),data=await res.json();
   if(!res.ok||data.error)throw Error(data.error||"Market feed unavailable");
   const bars=Array.isArray(data.bars)?data.bars:[];
   if(!bars.length)throw Error("No valid candles returned");
   const latest=bars.at(-1),ageSeconds=Math.floor(Date.now()/1000)-Number(latest.time),maxAge=interval==="1m"?90:interval==="5m"?360:interval==="15m"?960:interval==="30m"?1860:interval==="1h"?3660:interval==="4h"?14520:87000;
   if(!Number.isFinite(ageSeconds)||ageSeconds<0||ageSeconds>maxAge)throw Error("Stale "+interval+" candles · latest candle is "+Math.max(0,ageSeconds)+" seconds old");
   return {interval,source:data.source||"Analyzer Pro market feed",bars:bars.slice(-60).map(b=>({time:new Date(Number(b.time)*1000).toISOString(),open:b.open,high:b.high,low:b.low,close:b.close,volume:b.volume??null})),latestClose:latest.close,latestCandleTime:new Date(Number(latest.time)*1000).toISOString()};
  }catch(e){return {interval,error:String(e?.message||e)}}
 }));
 const valid=timeframes.some(x=>x.interval==="1m"&&Array.isArray(x.bars)&&x.bars.length);let scanner=null;try{const map=Object.fromEntries(timeframes.filter(x=>Array.isArray(x.bars)).map(x=>[x.interval,sigCandles(x.bars)]));scanner=sigSMC(symbol,map)}catch{}return valid?{ok:true,symbol,fetchedAt:new Date().toISOString(),timeframes,scanner}:{ok:false,symbol,error:"A fresh 1m candle feed is required before displaying the live chart.",timeframes};
}
async function handleChat(request, env) {
 const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Methods":"POST, OPTIONS","Access-Control-Allow-Headers":"Content-Type"};
 const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{...cors,"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"}});
 if(request.method==="OPTIONS")return new Response(null,{status:204,headers:cors});
 if(request.method!=="POST")return json({error:"POST required."},405);
 if(!env.GEMINI_API_KEY)return json({error:"Gemini API key is not configured in Cloudflare."},503);
 let payload;try{const raw=await request.text();if(raw.length>60000)return json({error:"Chat request is too large."},413);payload=JSON.parse(raw)}catch{return json({error:"Invalid chat request."},400)}
 const messages=Array.isArray(payload.messages)?payload.messages.slice(-20):[];
  const requestedSymbol=String(payload.symbol||"").toUpperCase();
  const suppliedSnapshot=payload.snapshot&&typeof payload.snapshot==="object"&&!Array.isArray(payload.snapshot)?payload.snapshot:null;
  const marketContext=await getGeminiMarketContext(requestedSymbol);
  const marketInstruction=marketContext?.ok
   ? "LIVE ANALYZER PRO MARKET DATA (fetched for this request):\\n"+JSON.stringify({...marketContext,scannerSnapshot:suppliedSnapshot})+"\\nUse only these fresh candles and the supplied six-level scanner snapshot. Explicitly identify the nearest of the six liquidity levels being approached, its exact label, side, price and distance from current price, and classify it as untouched, approaching, swept or confirmed. Distinguish observed facts from interpretation. Never invent prices, candles, sweeps or patterns."
   : "LIVE MARKET DATA IS UNAVAILABLE for the selected symbol. Do not claim to see a live chart or quote prices; explain that the feed could not be retrieved.";

 const contents=[];
 for(const item of messages){const role=item?.role==="assistant"?"model":"user";const value=String(item?.text||"").trim();if(value)contents.push({role,parts:[{text:value.slice(0,6000)}]})}
 if(!contents.length||contents[contents.length-1].role!=="user")return json({error:"Write a message first."},400);
 const models=[...new Set([env.GEMINI_MODEL,"gemini-3.8-flash","gemini-3.6-flash","gemini-3.5-flash-lite","gemini-3.1-flash-lite"].filter(Boolean))];
 const failures=[];
 for(const model of models){
  try{
   const endpoint="https://generativelanguage.googleapis.com/v1beta/models/"+encodeURIComponent(model)+":generateContent?key="+encodeURIComponent(env.GEMINI_API_KEY);
   const response=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({systemInstruction:{parts:[{text:"You are Gemini inside Analyzer Pro. Answer general questions too. For market questions, use the LIVE ANALYZER PRO MARKET DATA included in the system instruction as your chart context. Never say you cannot access live data when a valid snapshot is supplied. Never claim a feed is live if unavailable. Distinguish observed candle facts from interpretation, explain uncertainty, and never promise profits.\\n\\n"+marketInstruction}]},contents,generationConfig:{maxOutputTokens:3500}}),signal:AbortSignal.timeout(18000)});
   const data=await response.json().catch(()=>({}));
   if(!response.ok){const detail=data?.error?.message||"HTTP "+response.status;failures.push(model+": "+detail);if([401,403].includes(response.status))return json({error:"Gemini API key was rejected. Check the GEMINI_API_KEY secret in Cloudflare.",detail},502);continue}
   const answer=(data.candidates?.[0]?.content?.parts||[]).map(part=>typeof part.text==="string"?part.text:"").filter(Boolean).join("\n").trim();
   if(answer){
    let chart=null;
    if(payload.includeChart===true&&marketContext?.ok){
      const oneMinute=marketContext.timeframes.find(x=>x.interval==="1m");
      const rawLevelsInput=Array.isArray(suppliedSnapshot?.liquidityLevels)?suppliedSnapshot.liquidityLevels:[];
       const allowedLiquidityLabel=/^(Previous Day (High|Low) · PD[HL]|Session (High|Low) · (Asia|London|New York) · Session(High|Low)|Swing (High|Low) · Swing(High|Low))$/i;
       const rawLevels=rawLevelsInput.filter(x=>x&&allowedLiquidityLabel.test(String(x.label||""))&&["HIGH","LOW"].includes(String(x.side||"").toUpperCase())&&Number.isFinite(Number(x.price))&&Number(x.price)>0)
         .filter((x,i,a)=>a.findIndex(y=>String(y.side).toUpperCase()===String(x.side).toUpperCase()&&Math.abs(Number(y.price)-Number(x.price))<1e-9)===i).slice(0,6);
       const rawPool=suppliedSnapshot?.pool&&typeof suppliedSnapshot.pool==="object"?suppliedSnapshot.pool:null;
       const setup=suppliedSnapshot?.setup&&typeof suppliedSnapshot.setup==="object"?suppliedSnapshot.setup:{};
       const poolPrice=Number(suppliedSnapshot?.sweep?.level??rawPool?.price??setup.poolPrice);
       const poolSide=String(rawPool?.side||(String(setup.direction||"").toUpperCase()==="BUY"?"LOW":String(setup.direction||"").toUpperCase()==="SELL"?"HIGH":"")).toUpperCase();
       const activePoolLabel=String(suppliedSnapshot?.sweep?.levelName??rawPool?.label??"");
       const matchedActivePool=rawLevels.find(x=>String(x.label)===activePoolLabel&&String(x.side).toUpperCase()===poolSide);
       const currentPrice=Number(oneMinute?.bars?.at(-1)?.close);
       const nearestPool=Number.isFinite(currentPrice)&&rawLevels.length?rawLevels.slice().sort((a,b)=>Math.abs(Number(a.price)-currentPrice)-Math.abs(Number(b.price)-currentPrice))[0]:null;
       const activeLiquidity=matchedActivePool?{label:String(matchedActivePool.label).slice(0,80),side:String(matchedActivePool.side),price:Number(matchedActivePool.price),zoneLow:Number.isFinite(Number(rawPool?.zoneLow))?Number(rawPool.zoneLow):null,zoneHigh:Number.isFinite(Number(rawPool?.zoneHigh))?Number(rawPool.zoneHigh):null}:nearestPool?{label:String(nearestPool.label).slice(0,80),side:String(nearestPool.side),price:Number(nearestPool.price),zoneLow:null,zoneHigh:null,status:"APPROACHING",distance:Math.abs(Number(nearestPool.price)-currentPrice)}:null;
       const referenceLevels=rawLevels.map(x=>({label:String(x.label).slice(0,60),side:String(x.side).toUpperCase(),price:Number(x.price)}));
       const minRR=1.5;
      const rawPlan=suppliedSnapshot?.planReady===true&&suppliedSnapshot?.plan&&typeof suppliedSnapshot.plan==="object"?suppliedSnapshot.plan:null;
      const cleanPlan=(()=>{
        if(!rawPlan||!["BUY","SELL"].includes(String(rawPlan.direction||"").toUpperCase())||![rawPlan.entry,rawPlan.stopLoss,rawPlan.takeProfit].every(x=>Number.isFinite(Number(x))))return null;
        const d=String(rawPlan.direction).toUpperCase(),entry=Number(rawPlan.entry),stopLoss=Number(rawPlan.stopLoss),takeProfit=Number(rawPlan.takeProfit);
        if(d==="BUY" ? !(stopLoss<entry&&takeProfit>entry) : !(takeProfit<entry&&stopLoss>entry))return null;
        const risk=Math.abs(entry-stopLoss),reward=Math.abs(takeProfit-entry),rr=risk>0?reward/risk:0;
        const targets=[0.30,0.60,1.00].map((fraction,i)=>({label:"TP"+(i+1)+" · "+Math.round(fraction*100)+"% of planned reward",price:entry+(takeProfit-entry)*fraction,riskReward:rr*fraction,progressFraction:fraction}));
        return rr>=minRR?{direction:d,entry,stopLoss,takeProfit,riskReward:rr,targets}:null;
      })();
      const suppliedSweep=suppliedSnapshot?.sweep;
      const rawSweep=suppliedSweep&&Number.isFinite(Number(suppliedSweep.level))?{level:Number(suppliedSweep.level),extreme:Number(suppliedSweep.extreme),time:suppliedSweep.time||null,direction:suppliedSweep.direction||setup.direction||null}:suppliedSnapshot?.stages?.[2]?.confirmed&&Number.isFinite(Number(setup.sweepExtreme))&&Number.isFinite(Number(setup.poolPrice))?{level:Number(setup.poolPrice),extreme:Number(setup.sweepExtreme),time:setup.sweepTime||null,direction:setup.direction||null}:null;
      const rawShift=setup.shift;
      const structure=rawShift&&Number.isFinite(Number(rawShift.breakLevel))?{breakLevel:Number(rawShift.breakLevel),confirmed:!!(suppliedSnapshot?.stages?.[3]?.confirmed&&rawShift.confirmed),fvg:rawShift.fvg&&Number.isFinite(Number(rawShift.fvg.low))&&Number.isFinite(Number(rawShift.fvg.high))?{low:Number(rawShift.fvg.low),high:Number(rawShift.fvg.high)}:null}:null;
      const direction=["BUY","SELL"].includes(String(suppliedSnapshot?.setupDirection||suppliedSnapshot?.direction||setup.direction||"").toUpperCase())?String(suppliedSnapshot.setupDirection||suppliedSnapshot.direction||setup.direction).toUpperCase():null;
      const bars=oneMinute?.bars||[],ranges=bars.slice(-14).map(x=>Math.max(Number(x.high)-Number(x.low),Math.abs(Number(x.high)-Number(x.close)),Math.abs(Number(x.low)-Number(x.close)))).filter(Number.isFinite),buffer=ranges.length?ranges.reduce((a,b)=>a+b,0)/ranges.length*.08:0;
      const current=Number(bars.at(-1)?.close);
      const zone=setup.entryZone&&Number.isFinite(Number(setup.entryZone.low))&&Number.isFinite(Number(setup.entryZone.high))&&Number(setup.entryZone.high)>Number(setup.entryZone.low)?{low:Number(setup.entryZone.low),high:Number(setup.entryZone.high),source:String(setup.entryZone.source||"M5 entry zone")}:null;
      const stageFiveReached=!!suppliedSnapshot?.stages?.[4]?.confirmed&&String(suppliedSnapshot?.stages?.[4]?.status||"").toUpperCase()!=="EXPIRED";
      // Once Stage 5 has an M5 retracement zone, project from that zone's midpoint.
      // Stage 6 remains a separate M1 validation gate and must not hide the preview.
      const previewEntry=zone?(zone.low+zone.high)/2:structure?Number(structure.breakLevel):NaN;
      const previewStop=rawSweep&&Number.isFinite(Number(rawSweep.extreme))?(direction==="BUY"?Number(rawSweep.extreme)-buffer:Number(rawSweep.extreme)+buffer):NaN;
      const previewRisk=Math.abs(previewEntry-previewStop);
      const targetCandidates=direction?rawLevels.filter(x=>String(x.side||"").toUpperCase()===(direction==="BUY"?"HIGH":"LOW")&&Number.isFinite(Number(x.price))&&(direction==="BUY"?Number(x.price)>Math.max(current,previewEntry):Number(x.price)<Math.min(current,previewEntry))).sort((a,b)=>Math.abs(Number(a.price)-current)-Math.abs(Number(b.price)-current)):[];
      // TP1-TP3 are the next three genuine opposing points of interest.
      // RR is only a minimum safety filter (>= 1.5), never a target-selection band.
      const qualifyingTargets=targetCandidates
        .map(x=>({...x,riskReward:previewRisk>0?Math.abs(Number(x.price)-previewEntry)/previewRisk:0}))
        .filter(x=>x.riskReward>=minRR)
        .sort((a,b)=>Math.abs(Number(a.price)-previewEntry)-Math.abs(Number(b.price)-previewEntry))
        .slice(0,3)
        .map((x,i)=>({label:"TP"+(i+1)+" · "+String(x.label||"Next opposing point of interest"),price:Number(x.price),riskReward:x.riskReward}));
      const target=qualifyingTargets.at(-1)||null;
      const liquidityTarget=direction?rawLevels.filter(x=>String(x.side||"").toUpperCase()===(direction==="BUY"?"HIGH":"LOW")&&Number.isFinite(Number(x.price))&&(direction==="BUY"?Number(x.price)>current:Number(x.price)<current)).sort((a,b)=>Math.abs(Number(a.price)-current)-Math.abs(Number(b.price)-current))[0]||null:null;
      const previewStructureReady=!!structure&&(structure.confirmed||stageFiveReached);
      const finalPreviewTarget=target?Number(target.price):NaN,previewRR=previewRisk>0?Math.abs(finalPreviewTarget-previewEntry)/previewRisk:0;
      const previewTargets=Number.isFinite(finalPreviewTarget)&&previewRisk>0?[0.30,0.60,1.00].map((fraction,i)=>({label:"TP"+(i+1)+" · "+Math.round(fraction*100)+"% of planned reward",price:previewEntry+(finalPreviewTarget-previewEntry)*fraction,riskReward:previewRR*fraction,progressFraction:fraction})):[];
      const previewIsValid=!cleanPlan&&previewStructureReady&&!!rawSweep&&!!zone&&!!direction&&Number.isFinite(previewEntry)&&Number.isFinite(previewStop)&&previewRisk>0&&Number.isFinite(finalPreviewTarget)&&previewRR>=minRR&&((direction==="BUY"&&previewStop<previewEntry&&finalPreviewTarget>previewEntry)||(direction==="SELL"&&finalPreviewTarget<previewEntry&&previewStop>previewEntry));
      const stageFourPreview=cleanPlan?{...cleanPlan,confirmed:true,label:"VALIDATED · NEXT-CANDLE ENTRY PLAN"}:previewIsValid?{direction,entry:previewEntry,stopLoss:previewStop,takeProfit:finalPreviewTarget,riskReward:previewRR,targets:previewTargets,confirmed:false,label:"PROVISIONAL · STRUCTURE-BASED RISK / REWARD PREVIEW"}:null;
      chart=bars.length?{symbol:requestedSymbol,fetchedAt:marketContext.fetchedAt,candleSource:oneMinute?.source||"Unknown",latestCandleTime:oneMinute?.latestCandleTime||null,currentPrice,approachingLiquidity:activeLiquidity,liquidityCount:referenceLevels.length,bars,activeLiquidity,referenceLevels,liquidityLevels:referenceLevels,sweep:rawSweep,structure,stages:Array.isArray(suppliedSnapshot?.stages)?suppliedSnapshot.stages.map(s=>({confirmed:!!s?.confirmed})):[],stageFourPreview,targetLiquidity:(liquidityTarget||target)?{label:String((liquidityTarget||target).label||"Next opposing liquidity"),side:String((liquidityTarget||target).side||"").toUpperCase(),price:Number((liquidityTarget||target).price)}:null,entryZone:setup.entryZone&&Number.isFinite(Number(setup.entryZone.low))&&Number.isFinite(Number(setup.entryZone.high))?{low:Number(setup.entryZone.low),high:Number(setup.entryZone.high),source:String(setup.entryZone.source||"M5 entry zone")}:null,minRR,plan:cleanPlan}:null;
    }
    return json({text:answer,model,provider:"Google Gemini",chart},200);
   }
   failures.push(model+": no text response");
  }catch(error){failures.push(model+": "+String(error.message||error))}
 }
 console.error("Analyzer Pro Gemini chat exhausted model fallbacks",JSON.stringify({models,failures:failures.slice(-5)}));
 const detail=failures.slice(-5).join(" | ").slice(0,900);
 const rateLimited=/429|quota|rate limit|resource_exhausted/i.test(detail);
 return json({error:rateLimited?"Gemini rate limit or quota reached. Wait briefly and retry.":"Gemini could not complete the request using the available models.",code:rateLimited?"GEMINI_RATE_LIMIT":"GEMINI_UPSTREAM_FAILURE",detail,retryable:true},502);
}
async function handleAnalyze(request, env) {
  const cors = {"Access-Control-Allow-Origin":"*","Access-Control-Allow-Methods":"POST, OPTIONS","Access-Control-Allow-Headers":"Content-Type"};
  const json = (data, status = 200) => new Response(JSON.stringify(data), {status,headers:{...cors,"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"}});
  if (request.method === "OPTIONS") return new Response(null,{status:204,headers:cors});
  if (request.method !== "POST") return json({error:"POST required."},405);
  if (!env.GEMINI_API_KEY) return json({error:"Gemini API key is not configured."},503);
  const declaredLength=Number(request.headers.get("content-length")||0);
  if (declaredLength>MAX_BODY_BYTES) return json({error:"Screenshot request is too large."},413);
  let payload; try { const raw=await request.text(); if(raw.length>MAX_BODY_BYTES)return json({error:"Screenshot request is too large."},413); payload=JSON.parse(raw); } catch { return json({error:"Invalid screenshot request."},400); }
  const pair=String(payload?.pair||"").toUpperCase();
  if(!ALLOWED_PAIRS.has(pair)) return json({error:"Only EUR/USD and GBP/USD screenshot analysis is supported."},400);
  const charts=payload?.charts;
  if(!charts||typeof charts!=="object"||Array.isArray(charts)) return json({error:"Upload at least one chart screenshot."},400);
  const timeframes=Object.keys(charts).filter(tf=>["1m","5m","15m","30m","1h","4h","1d"].includes(tf));
  if(!timeframes.length||timeframes.length!==Object.keys(charts).length) return json({error:"Unsupported or missing screenshot timeframe."},400);
  const submitted=[{pair,charts}];
  const eatNow=new Intl.DateTimeFormat("en-KE",{timeZone:"Africa/Nairobi",dateStyle:"medium",timeStyle:"medium"}).format(new Date());
const prompt = [
    "You are Analyzer Pro's SMC/ICT multi-timeframe analyst. Analyze only uploaded screenshots of " + submitted[0].pair + " Do not discuss or use any other trading strategy.",
    "Use only this six-stage sequence, in order: (1) Context: confirm H4/D1 bias and session mode; (2) Six Liquidity Levels: PDH/PDL from the previous completed daily candle, full-session SessionHigh/SessionLow (Asia 09:00–18:00 Tokyo, London 08:00–17:00 London, New York 08:00–17:00 New York), and latest confirmed 5-bar M5 SwingHigh/SwingLow; priority PDH/PDL > Session H/L > Swing H/L; (3) Liquidity Sweep: bearish requires candle high above a selected liquidity high and close below that same level; bullish requires candle low below a selected liquidity low and close above that same level; (4) Swing Break Confirmation (M5): after bearish sweep require completed M5 close below latest confirmed SwingLow; after bullish sweep require completed M5 close above latest confirmed SwingHigh; (5) Next-Candle Entry (M1): entry only at the OPEN of the immediately following M1 candle, never the sweep candle or a late candle; (6) Risk & Execution Validation: short SL = sweep high + 0.05%, long SL = sweep low - 0.05%; choose nearest opposing approved liquidity level giving at least 1.5R; apply session, spread, risk, max-trade and 30-minute same-level cooldown filters.",
    "For every stage report CONFIRMED, WAIT, or NOT VISIBLE; give the exact screenshot timeframe, readable price, candle evidence, and timestamp only when visible. Reconstruct earlier stages from the uploaded historical candles/screenshots; do not assume a sweep must happen after the screenshot was taken. Keep EUR/USD and GBP/USD independent.",
    "Do not combine, mention, or calculate EMA strategies, RSI, MACD, moving-average crossovers, volume-profile strategies, Asian-range breakout strategies, trend-pullback strategies, or any other legacy strategy. SMC/ICT six-stage sequence is the only strategy.",
    "Do not invent unreadable prices, dates, session boundaries, candle data, or confirmations. Distinguish wick from candle-body close. If any required stage or execution filter is missing, unclear, invalidated, stale, spread is unavailable, no opposing liquidity target provides 1.5R, or the immediate next M1 entry candle has passed, final verdict is WAIT / INVALID / MISSED ENTRY and no entry plan is issued.",
    "Only issue a BUY or SELL plan when all six stages and required execution filters are confirmed, entry is the immediate next M1 candle open, stop uses the 0.05% sweep-extreme buffer, and the nearest opposing approved liquidity target provides at least 1.5R. Use actual visible liquidity targets; never stretch targets to manufacture reward. Report entry zone, stop loss, TP1/TP2/TP3 where supported, each risk/reward, invalidation, setup age, and missing evidence. Otherwise say WAIT and explain which stage is pending or why the setup is rejected.",
    "Return the report in this exact order: pair and uploaded timeframes; higher-timeframe context; eight numbered stages with status and evidence; pending/invalidating condition; final BUY/SELL/WAIT; and entry/SL/TP/RR only if the complete setup qualifies. No strategy score, strategy count, confidence percentage, or unrelated analysis. No automatic trading or profit guarantees. Kenya timezone is Africa/Nairobi; show UTC as well when screenshot time cannot be established."
  ].join("\\n");

  const parts = [{ text: prompt }];
  for (const item of submitted) {
    for (const tf of timeframes) {
      const match = item.charts[tf].match(/^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=]+)$/);
      if (!match) return json({ error: item.pair + " " + tf + " screenshot is not a supported base64 image." }, 400);
      if (item.charts[tf].length > 5 * 1024 * 1024) return json({ error: item.pair + " " + tf + " screenshot is too large." }, 413, cors);
      const mimeType = match[1] ? (match[1] === "jpg" ? "image/jpeg" : "image/" + match[1]) : "image/jpeg";
      parts.push({ text: "Instrument " + item.pair + " — next image is its " + tf + " chart screenshot. Treat only as evidence for this instrument and timeframe." });
      parts.push({ inlineData: { mimeType, data: match[2] } });
    }
  }

  const primaryModel = env.GEMINI_MODEL || "gemini-3.1-flash-lite";
  // Keep the configured model first, then use official stable multimodal fallbacks
  // when Google reports temporary overload or rate limiting.
  const models = [...new Set([primaryModel, "gemini-3.5-flash-lite", "gemini-3.8-flash", "gemini-3.7-flash"])];
  const aiRequestBody = JSON.stringify({
    contents: [{ role: "user", parts }],
    generationConfig: { temperature: 0, maxOutputTokens: 5000 }
  });
  let lastStatus = 0;
  let lastError = "The AI service could not complete the request.";
  let lastCode = "GEMINI_TEMPORARILY_UNAVAILABLE";
  for (const model of models) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(env.GEMINI_API_KEY)}`;
    let moveToFallback = false;
    for (let attempt = 1; attempt <= 2; attempt++) {
      let response;
      let result = {};
      try {
        response = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: aiRequestBody
        });
        result = await response.json().catch(() => ({}));
      } catch {
        lastStatus = 0;
        lastError = "Could not reach Google's Gemini service (network error).";
        lastCode = "UPSTREAM_NETWORK_ERROR";
        console.error("Gemini request failed", JSON.stringify({ model, attempt, status: 0, reason: "network_error" }));
        if (attempt < 2) {
          await new Promise(resolve => setTimeout(resolve, 1000));
          continue;
        }
        moveToFallback = true;
        break;
      }
      if (!response.ok) {
        lastStatus = response.status;
        lastError = result?.error?.message || `Gemini API returned HTTP ${response.status}`;
        const retryable = [408, 429, 500, 502, 503, 504].includes(response.status);
        console.error("Gemini API returned an error", JSON.stringify({ model, attempt, status: response.status, retryable, message: String(lastError).slice(0, 300) }));
        if (!retryable) {
          const status = response.status === 401 || response.status === 403 ? response.status : 502;
          const code = response.status === 401 || response.status === 403 ? "GEMINI_AUTH_ERROR" : `GEMINI_HTTP_${response.status}`;
          return json({ error: lastError, code, upstreamStatus: response.status, retryable: false }, status, cors);
        }
        lastCode = response.status === 429 ? "GEMINI_RATE_LIMIT" : response.status === 503 ? "GEMINI_OVERLOADED" : `GEMINI_HTTP_${response.status}`;
        if (attempt < 2) {
          const retryAfter = Number(response.headers.get("Retry-After") || 0);
          const delayMs = retryAfter > 0 ? Math.min(retryAfter * 1000, 8000) : 1000;
          await new Promise(resolve => setTimeout(resolve, delayMs));
          continue;
        }
        moveToFallback = true;
        break;
      }
      const analysis = (result.candidates?.[0]?.content?.parts || [])
        .map(part => typeof part.text === "string" ? part.text : "")
        .filter(Boolean)
        .join("\n").trim();
      if (!analysis) {
        const finishReason = result?.candidates?.[0]?.finishReason || "UNKNOWN";
        lastStatus = response.status;
        lastError = "Gemini returned no readable analysis.";
        lastCode = "EMPTY_AI_RESPONSE";
        console.error("Gemini returned no readable analysis", JSON.stringify({ model, attempt, status: response.status, finishReason }));
        moveToFallback = true;
        break;
      }
      return json({ text: analysis, model, provider: "Google Gemini" }, 200, cors);
    }
    if (moveToFallback) {
      console.warn("Switching Gemini model after temporary failure", JSON.stringify({ failedModel: model, nextModel: models[models.indexOf(model) + 1] || null, upstreamStatus: lastStatus, code: lastCode }));
      continue;
    }
  }
  console.error("All Gemini models exhausted", JSON.stringify({ models, upstreamStatus: lastStatus, code: lastCode, reason: String(lastError).slice(0, 300) }));
  return json({
    error: "All available Gemini models are temporarily unavailable. No trade plan was produced. Please retry shortly.",
    code: "GEMINI_ALL_MODELS_UNAVAILABLE",
    upstreamStatus: lastStatus || undefined,
    lastError: String(lastError).slice(0, 300),
    retryable: true
  }, 502, cors);
}


function sigCandles(raw){const a=Array.isArray(raw)?raw:(raw?.candles||raw?.data||raw?.result||raw?.ohlc||raw?.bars||[]);return a.map(x=>{const o=Number(x.open??x.o),h=Number(x.high??x.h),l=Number(x.low??x.l),c=Number(x.close??x.c);const rv=Number(x.volume??x.vol),tv=Number(x.tickVolume??x.tick_volume);const v=Number.isFinite(rv)&&rv>0?rv:(Number.isFinite(tv)&&tv>0?tv:null);const rawTime=x.timestamp??x.time??x.openTime??x.open_time;const numericTime=typeof rawTime==="number"||(typeof rawTime==="string"&&rawTime.trim()!==""&&Number.isFinite(Number(rawTime)));let t=numericTime?Number(rawTime):Date.parse(rawTime)/1000;if(Number.isFinite(t)&&t>1e12)t=Math.floor(t/1000);return [o,h,l,c].every(Number.isFinite)&&[o,h,l,c].every(v=>v>0)&&Number.isFinite(t)&&t>0&&h>=Math.max(o,c)&&l<=Math.min(o,c)&&h>=l?{open:o,high:h,low:l,close:c,volume:v,volumeKind:Number.isFinite(rv)&&rv>0?"real":"tick",time:Math.floor(t)}:null}).filter(Boolean).sort((x,y)=>x.time-y.time)}

const SCANNER_STATE_MEMORY_CACHE = new Map();
const SCANNER_STATE_MEMORY_CACHE_TTL_MS = 60_000;
function cachedScannerState(symbol) {
  const item=SCANNER_STATE_MEMORY_CACHE.get(symbol);
  if(!item)return null;
  if(Date.now()-item.at>SCANNER_STATE_MEMORY_CACHE_TTL_MS){SCANNER_STATE_MEMORY_CACHE.delete(symbol);return null;}
  return structuredClone(item.state);
}
function rememberScannerState(symbol,state) {
  if(SCANNER_STATE_MEMORY_CACHE.size>32)SCANNER_STATE_MEMORY_CACHE.clear();
  SCANNER_STATE_MEMORY_CACHE.set(symbol,{at:Date.now(),state:structuredClone(state)});
}
async function readScannerState(env,symbol,stub=null,forceFresh=false) {
  const cached=forceFresh?null:cachedScannerState(symbol);
  const target=stub||await scannerObjectState(env,symbol);
  if(cached)return {stub:target,state:cached,cached:true};
  const response=await target.fetch("https://scanner-state/state");
  if(!response.ok)throw Error("Durable Object returned HTTP "+response.status);
  const state=await response.json();
  rememberScannerState(symbol,state);
  return {stub:target,state,cached:false};
}
async function scannerObjectState(env, symbol) {
  return env.SCANNER_STATE.get(env.SCANNER_STATE.idFromName(symbol));
}
function scannerNewsEvent(symbol,events,now) {
  const currencies=symbol.length===6?[symbol.slice(0,3),symbol.slice(3,6)]:(["US30","US500","DXY"].includes(symbol)?["USD"]:[]);
  return (events||[]).find(event=>{
    if(String(event.impact||"").toLowerCase()!=="high"||!currencies.includes(String(event.currency||"").toUpperCase()))return false;
    const t=Date.parse(event.date);
    return Number.isFinite(t)&&t>=now*1000-5*60*1000&&t<=now*1000+30*60*1000;
  })||null;
}
function preserveConfirmedStageHistory(result, previous) {
  if (!previous || !Array.isArray(previous.lockedStages) || !previous.lockedStages.length || !Array.isArray(result.stages)) return;
  const stages = result.stages.slice();
  const invalidated = stages.find(x => String(x?.detail || "").includes("INVALIDATED"));
  for (let i = 0; i < 6; i++) {
    const locked = previous.lockedStages.find(x => Number(x?.index) === i) || previous.lockedStages[i];
    if (!locked?.confirmed) continue;
    if (stages[i]?.status === "EXPIRED") {
      stages[i] = { ...locked, progress: 0, confirmed: false, status: "EXPIRED", detail: String(stages[i].detail || "ENTRY WINDOW PASSED · do not enter late.") };
    } else if (invalidated && String(stages[i]?.detail || "").includes("INVALIDATED")) {
      stages[i] = { ...locked, progress: 100, confirmed: true, status: "CONFIRMED",
        detail: String(locked.detail || "Previously confirmed.") + " · Historical confirmation retained; later price action invalidated this setup." };
    } else {
      stages[i] = { ...locked };
    }
  }
  result.stages = stages;
  const progress = calculateProgress(stages);
  result.completedStages = progress.completedStages;
  result.progress = progress.progress;
  result.setupId = result.setupId || previous.id || null;
  if (invalidated) result.setupInvalidated = invalidated.detail;
  if (result.setup) {
    const byIndex = new Map((result.setup.lockedStages || []).map(x => [Number(x.index), x]));
    for (let i = 0; i < 6; i++) {
      const locked = previous.lockedStages.find(x => Number(x?.index) === i) || previous.lockedStages[i];
      if (locked?.confirmed && stages[i]?.status !== "EXPIRED") byIndex.set(i, { index: i, ...locked });
      else if (locked?.confirmed && stages[i]?.status === "EXPIRED") byIndex.delete(i);
    }
    result.setup.lockedStages = [...byIndex.values()].sort((a,b) => a.index-b.index);
    result.setup.lastProgress = result.progress;
  }
}
function recalculateWorkerProgress(result) {
  const calculated=calculateProgress(result.stages);
  result.completedStages=calculated.completedStages;
  result.progress=calculated.progress;
  if(result.setup){
    result.setup.lockedStages=result.stages.slice(0,calculated.completedStages).map((x,i)=>({index:i,...x}));
    result.setup.lastProgress=result.progress;
  }
}
function blockUnpersistedTrade(result,message) {
  const detail=String(message||"Durable Object journal storage is unavailable.");
  const reason="Trade validation blocked because the journal cannot be saved. "+detail+" No untracked entry signal will be issued.";
  result.planReady=false;
  result.plan=null;
  result.direction="WAIT";
  result.alertEligible=false;
  result.status="STORAGE BLOCKED";
  result.reason=reason;
  result.tradeMonitor=null;
  result.journalAvailable=false;
  result.journalError=detail;
  if(result.setup){
    result.setup.plan=null;
    result.setup.planReady=false;
    result.setup.status="STORAGE BLOCKED";
  }
  if(Array.isArray(result.stages)&&result.stages[5]){
    result.stages[5]={...result.stages[5],progress:0,confirmed:false,status:"BLOCKED",detail:"BLOCKED · "+reason};
    recalculateWorkerProgress(result);
  }
}
async function handleJournalTick(request,env){
  let body;try{body=await request.json()}catch{return Response.json({error:"Invalid tick payload"},{status:400})}
  const symbol=String(body.symbol||"").toUpperCase(),price=Number(body.price);
  if(!SCAN_SYMBOLS.has(symbol)||!Number.isFinite(price)||price<=0)return Response.json({error:"Invalid symbol or price"},{status:400});
  let stub;try{stub=await scannerObjectState(env,symbol)}catch{}
  if(!stub)return Response.json({error:"Journal storage unavailable; result not changed"},{status:503});
  let state;try{state=(await readScannerState(env,symbol,stub)).state}catch(e){return Response.json({error:"Journal state unavailable; retry next tick: "+String(e?.message||e)},{status:503})}
  const journal=Array.isArray(state.journal)?state.journal:[],trade=journal.filter(x=>x.status==="OPEN"&&x.symbol===symbol).sort((a,b)=>b.createdAt-a.createdAt)[0];
  if(!trade?.plan)return Response.json({ok:true,closed:false,status:"NO_OPEN_TRADE"});
  const p=trade.plan,entry=Number(p.entry),sl=Number(p.stopLoss),sign=trade.direction==="BUY"?1:-1,risk=Math.abs(entry-sl),move=(price-entry)*sign;
  if(!(entry>0&&risk>0))return Response.json({error:"Saved trade plan is invalid"},{status:409});
  const targets=Array.isArray(p.targets)?p.targets:[],hits=new Set(Array.isArray(trade.targetHits)?trade.targetHits:[]);
  for(let i=0;i<targets.length;i++){const level=Number(targets[i]?.price);if(Number.isFinite(level)&&(sign>0?price>=level:price<=level))hits.add(i+1);}
  trade.targetHits=[...hits].sort((a,b)=>a-b);
  // Journal guidance only: suggest protecting entry after TP1 and TP2 are both reached.
  if(hits.has(1)&&hits.has(2)){trade.breakEvenSuggested=true;trade.breakEvenPrice=entry;trade.breakEvenSuggestedAt=trade.breakEvenSuggestedAt||Math.floor(Date.now()/1000)}
  const finalTarget=targets.length?Number(targets.at(-1).price):Number(p.takeProfit),finalMove=(price-entry)*sign,hitStop=move<=-risk,rawTargetProgress=Number.isFinite(finalTarget)&&Math.abs(finalTarget-entry)>0?finalMove/Math.abs(finalTarget-entry)*100:0,hitFinal=Number.isFinite(finalTarget)&&((sign>0?price>=finalTarget:price<=finalTarget)||rawTargetProgress>=100);
  trade.targetProgressPercent=Number.isFinite(finalTarget)&&Math.abs(finalTarget-entry)>0?Math.max(0,Math.min(100,rawTargetProgress)):0;
  trade.currentPrice=price;trade.liveR=move/risk;trade.liveStatus=hitStop?"STOP LOSS REACHED":hitFinal?"TP3 REACHED":trade.targetHits.length?"TP"+Math.max(...trade.targetHits)+" HIT":move>=0?"MOVING IN FAVOUR":"MOVING AGAINST";
  if(!hitStop&&!hitFinal){const saved=await stub.fetch("https://scanner-state/state",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({modes:state.modes,setups:state.setups,journal})});if(!saved.ok)return Response.json({error:"Could not save target progress"},{status:503});rememberScannerState(symbol,{modes:state.modes,setups:state.setups,journal});return Response.json({ok:true,closed:false,status:"OPEN",price,targetHits:trade.targetHits,targetProgressPercent:trade.targetProgressPercent});}
  const status=hitStop?"LOSS":"WIN";
  const now=Math.floor(Date.now()/1000);
  trade.status=status;trade.closedAt=now;trade.exitPrice=status==="WIN"?finalTarget:price;trade.finalR=status==="WIN"?Math.abs(finalTarget-entry)/risk:-1;
  trade.currentPrice=undefined;trade.liveStatus=undefined;trade.liveR=undefined;trade.targetProgressPercent=undefined;
  trade.validity=status==="WIN"?"COMPLETED · final target reached":"INVALID · planned stop-loss reached";
  trade.advice=status==="WIN"?"TARGET REACHED":"EXIT MANUALLY";
  trade.reason=status==="WIN"?"Live tick reached the final saved target. Result saved.":"Live tick reached planned stop-loss. Loss saved.";
  const setups=state.setups&&typeof state.setups==="object"?state.setups:{},setup=setups[trade.setupId]||{};
  setup.status=status;setup.closedAt=now;setup.exitPrice=price;
  setup.history=[...(setup.history||[]),{type:status,reason:status==="WIN"?"Take-profit reached on live tick.":"Stop-loss reached on live tick.",at:now,price}];
  setups[trade.setupId]=setup;if(setups.__active===trade.setupId)delete setups.__active;
  try{const saved=await stub.fetch("https://scanner-state/state",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({modes:state.modes,setups,journal})});if(!saved.ok)throw Error("State save failed");rememberScannerState(symbol,{modes:state.modes,setups,journal});}
  catch(e){return Response.json({error:"Could not persist terminal result: "+String(e.message||e)},{status:503})}
  return Response.json({ok:true,closed:true,symbol,status,price,finalR:trade.finalR,closedAt:now,targetHits:trade.targetHits});
}
async function handleJournalHistory(env){
  // Keep completed history readable even when a market is removed from live scanning.
  // USOIL is intentionally history-only: it must not return to the 13-market scanner.
  const symbols=[...SCAN_SYMBOLS,"USOIL"];
  const reads=await Promise.all(symbols.map(async symbol=>{
    try{
      const stub=await scannerObjectState(env,symbol);
      if(!stub)throw Error("Durable Object namespace unavailable");
      const state=(await readScannerState(env,symbol,stub)).state,journal=Array.isArray(state.journal)?state.journal.slice():[];
      const setups=state.setups&&typeof state.setups==="object"?state.setups:{},known=new Set(journal.map(x=>String(x?.setupId||"")).filter(Boolean)),now=Math.floor(Date.now()/1000);
      // Recover a validated active trade if the setup snapshot survived but its
      // journal row did not. Only the explicit active pointer can qualify; an
      // ordinary in-progress scanner setup must never become a trade.
      let recoveredOpen=false;
      const activeId=String(setups.__active||""),activeSetup=activeId?setups[activeId]:null;
      if(activeId&&activeSetup&&typeof activeSetup==="object"&&!known.has(activeId)){
        const plan=activeSetup.plan&&typeof activeSetup.plan==="object"?activeSetup.plan:null;
        const direction=String(activeSetup.direction||plan?.direction||"").toUpperCase();
        const entry=Number(plan?.entry),stop=Number(plan?.stopLoss),target=Number(plan?.takeProfit??plan?.targets?.at?.(-1)?.price);
        const setupStatus=String(activeSetup.status||"").toUpperCase();
        const validated=activeSetup.planReady===true||setupStatus.includes("TRADE ACTIVE")||setupStatus.includes("TRADE MONITORING");
        if(validated&&plan&&["BUY","SELL"].includes(direction)&&Number.isFinite(entry)&&entry>0&&Number.isFinite(stop)&&stop>0&&Number.isFinite(target)&&target>0&&Math.abs(entry-stop)>0&&((direction==="BUY"&&target>entry)||(direction==="SELL"&&target<entry))){
          journal.push({setupId:activeId,symbol:String(activeSetup.symbol||symbol),session:activeSetup.session||null,direction,plan:{...plan,direction},status:"OPEN",createdAt:Number(activeSetup.createdAt||activeSetup.startedAt||activeSetup.sweepTime||0)||null,closedAt:null,exitPrice:null,finalR:null,targetHits:Array.isArray(activeSetup.targetHits)?activeSetup.targetHits:[],recoveredFrom:"active-durable-setup"});
          known.add(activeId);recoveredOpen=true;
        }
      }
      for(const [id,setup] of Object.entries(setups)){
        if(!id||id==="__active"||!setup||typeof setup!=="object"||known.has(id))continue;
        const history=Array.isArray(setup.history)?setup.history:[],terminal=history.slice().reverse().find(h=>["WIN","LOSS"].includes(String(h?.type||"").toUpperCase()));
        const status=["WIN","LOSS"].includes(String(setup.status||"").toUpperCase())?String(setup.status).toUpperCase():String(terminal?.type||"").toUpperCase();
        if(!["WIN","LOSS"].includes(status))continue;
        const plan=setup.plan&&typeof setup.plan==="object"?setup.plan:null,direction=String(setup.direction||plan?.direction||"").toUpperCase(),entry=Number(plan?.entry),stop=Number(plan?.stopLoss),exitPrice=Number(setup.exitPrice??terminal?.price),risk=Math.abs(entry-stop),sign=direction==="BUY"?1:direction==="SELL"?-1:0,finalR=sign&&risk>0&&Number.isFinite(exitPrice)?((exitPrice-entry)*sign)/risk:null;
        journal.push({setupId:id,symbol:String(setup.symbol||symbol),session:setup.session||null,direction,plan:plan?{...plan}:null,status,createdAt:Number(setup.createdAt||setup.sweepTime||terminal?.at||setup.closedAt||now),closedAt:Number(setup.closedAt||terminal?.at||now),exitPrice:Number.isFinite(exitPrice)?exitPrice:null,finalR:Number.isFinite(finalR)?finalR:null,targetHits:Array.isArray(setup.targetHits)?setup.targetHits:[],recoveredFrom:"durable-setup-history"});
        known.add(id);
      }
      if(recoveredOpen){
        try{
          const saved=await stub.fetch("https://scanner-state/state",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({modes:state.modes,setups,journal})});
          if(!saved.ok)throw Error("Durable Object write returned HTTP "+saved.status);
          const confirmation=await saved.json().catch(()=>null);
          if(!confirmation||confirmation.ok!==true)throw Error("Durable Object did not confirm recovered trade");
          rememberScannerState(symbol,{modes:state.modes,setups,journal});
        }catch(error){console.error("[Analyzer Pro Journal] Active trade recovery was returned but not persisted",symbol,String(error?.message||error));}
      }
      return {symbol,journal};
    }catch(error){const message=String(error?.stack||error?.message||error||"Journal read failed").slice(0,1200);console.error("[Analyzer Pro Journal] Durable Object read failed",symbol,message);return {symbol,error:message}}
  }));
  const readFailures=reads.filter(x=>x.error).map(x=>({symbol:x.symbol,error:x.error})),byKey=new Map();
  for(const item of reads.flatMap(x=>x.journal||[])){
    const status=String(item?.status||"").toUpperCase();if(!item||!["OPEN","WIN","LOSS"].includes(status))continue;
    const record={...item,status},key=String(record.setupId||[record.symbol||"",record.createdAt||record.at||"",record.status||"",record.direction||""].join("|")),old=byKey.get(key);
    if(!old||Number(record.closedAt||record.createdAt||record.at||0)>=Number(old.closedAt||old.createdAt||old.at||0))byKey.set(key,record);
  }
  const records=[...byKey.values()].sort((a,b)=>Number(a.closedAt||a.createdAt||a.at||0)-Number(b.closedAt||b.createdAt||b.at||0));
  return Response.json({ok:readFailures.length===0,records,readFailures,marketsRead:reads.length,generatedAt:Date.now()},{headers:{"Cache-Control":"no-store"}});
}
async function handleSixStageSignals(env, requestedSymbol=null) {
  if(requestedSymbol&&!SCAN_SYMBOLS.has(requestedSymbol))return Response.json({error:"Unsupported scanner symbol."},{status:400});
  const symbols=requestedSymbol?[requestedSymbol]:[...SCAN_SYMBOLS],timeframes=["1m","5m","15m","1h","4h","1d"],now=Math.floor(Date.now()/1000),session=sessionAt(now),results=[];
  let newsEvents=[];
  try{const calendar=await handleCalendar(),payload=await calendar.json();newsEvents=Array.isArray(payload.events)?payload.events:[]}catch{}
  for(let offset=0;offset<symbols.length;offset+=4){
    const batch=await Promise.all(symbols.slice(offset,offset+4).map(async symbol=>{
      let stub=null,state={modes:{...DEFAULT_MODES},setups:{},journal:[]},journal=[],stateReadError=null;
      try{
      // Load durable journal before candle analysis so a later feed/analysis error
      // cannot hide previously saved records from the Journal page.
      try{stub=await scannerObjectState(env,symbol)}catch(e){stateReadError=String(e?.message||e)}
      if(stub&&!stateReadError){
        try{
          state=(await readScannerState(env,symbol,stub)).state;
        }catch(e){stateReadError=String(e?.message||e)}
      }
      if(!stub&&!stateReadError)stateReadError="Durable Object namespace unavailable";
      // Storage quotas can be exhausted independently of market-data feeds.
      // Keep candle analysis running in a clearly non-persistent fallback mode;
      // never fabricate or overwrite journal history while state cannot be read.
      const stateCanPersist=!stateReadError;
      if(stateReadError){
        state={modes:{...DEFAULT_MODES},setups:{},journal:[]};
        journal=[];
      }
      const setups=state.setups||{};
      journal=Array.isArray(state.journal)?state.journal:[];
      const persistedJournalSnapshot=structuredClone(journal);
      // Recover terminal history from the durable setup archive if an older
      // release wrote the outcome to setups.history but not to journal[].
      // Only explicit WIN/LOSS outcomes are migrated; no result is inferred.
      const recoveredAt=new Set(journal.map(x=>String(x?.setupId||"")).filter(Boolean));
      for(const [id,setup] of Object.entries(setups)){
        if(!id||id==="__active"||!setup||typeof setup!=="object"||recoveredAt.has(id))continue;
        const history=Array.isArray(setup.history)?setup.history:[];
        const terminal=history.slice().reverse().find(h=>["WIN","LOSS"].includes(String(h?.type||"").toUpperCase()));
        const status=["WIN","LOSS"].includes(String(setup.status||"").toUpperCase())?String(setup.status).toUpperCase():String(terminal?.type||"").toUpperCase();
        if(!["WIN","LOSS"].includes(status))continue;
        const plan=setup.plan&&typeof setup.plan==="object"?setup.plan:null;
        const direction=String(setup.direction||plan?.direction||"").toUpperCase();
        const entry=Number(plan?.entry),stop=Number(plan?.stopLoss),exitPrice=Number(setup.exitPrice??terminal?.price);
        const risk=Math.abs(entry-stop),sign=direction==="BUY"?1:direction==="SELL"?-1:0;
        const finalR=sign&&risk>0&&Number.isFinite(exitPrice)?((exitPrice-entry)*sign)/risk:null;
        journal.push({
          setupId:id,symbol:String(setup.symbol||symbol),session:setup.session||null,direction,
          plan:plan?{...plan}:null,status,
          createdAt:Number(setup.createdAt||setup.sweepTime||terminal?.at||setup.closedAt||now),
          closedAt:Number(setup.closedAt||terminal?.at||now),
          exitPrice:Number.isFinite(exitPrice)?exitPrice:null,finalR:Number.isFinite(finalR)?finalR:null,
          targetHits:Array.isArray(setup.targetHits)?setup.targetHits:[],recoveredFrom:"durable-setup-history"
        });
        recoveredAt.add(id);
      }
      const activeId=setups.__active||null;
      let previous=activeId?setups[activeId]:null;
      // Never restore a setup whose journal trade has already reached TP or SL.
      if(activeId&&journal.some(x=>x.setupId===activeId&&x.status!=="OPEN")){
        delete setups.__active;
        previous=null;
      }
      if(previous&&previous.session!==session){
        previous.status="PAUSED";
        previous.history=[...(previous.history||[]),{type:"PAUSED",reason:"Session boundary: "+previous.session+" → "+session,at:now}];
        setups[activeId]=previous;delete setups.__active;previous=null;
      }
      const mode=session==="Dead zone"?"MONITOR":"LIVE";
      state.modes={...DEFAULT_MODES};
      const errors={};
      const loaded=await Promise.all(timeframes.map(async tf=>{
        try{
          const req=new Request("https://internal/api/market-candles?symbol="+encodeURIComponent(symbol)+"&interval="+tf);
          const response=await handleMarketCandles(req),payload=await response.json();
          if(!response.ok||payload.error)throw Error(payload.error||"HTTP "+response.status);
          const seconds={"1m":60,"5m":300,"15m":900,"1h":3600,"4h":14400,"1d":86400}[tf],bars=sigCandles(payload.bars),closed=bars.filter(c=>c.time+seconds<=now),live=bars.at(-1);return [tf,closed,tf==="1m"&&live&&now-live.time<=90?live.close:null,tf==="1m"&&live&&now-live.time<=90?live.time:null,tf==="1m"&&live&&now-live.time<=90?live:null,tf==="1m"?{spread:payload.spread,bid:payload.bid,ask:payload.ask}:null];
        }catch(e){errors[tf]=String(e?.message||e);return [tf,[]]}
      }));
      const candles=Object.fromEntries(loaded.map(([tf,bars])=>[tf,bars]));candles.livePrice=loaded.find(x=>x[0]==="1m")?.[2]||null;candles.livePriceTime=loaded.find(x=>x[0]==="1m")?.[3]||null;candles.liveCandle=loaded.find(x=>x[0]==="1m")?.[4]||null;const quote=loaded.find(x=>x[0]==="1m")?.[5]||{};candles.spread=quote.spread;candles.bid=quote.bid;candles.ask=quote.ask;
      const expiredSetups=Object.values(setups).filter(x=>x&&((x.status==="EXPIRED")||String(x.status||"").includes("ENTRY WINDOW PASSED"))&&x.direction&&x.session).slice(-100);
      const cooldowns=journal.filter(x=>x&&x.poolLabel&&Number(x.createdAt)>0).map(x=>({poolLabel:x.poolLabel,poolPrice:x.poolPrice,setupId:x.setupId,createdAt:x.createdAt}));
      const openTradeSetupIds=journal.filter(x=>x&&x.status==="OPEN").map(x=>x.setupId);
      let result=evaluateSixStage(symbol,candles,{modes:state.modes,activeSetup:previous,startDistance:previous?.startDistance,expiredSetups,cooldowns,openTradeSetupIds,riskPercent:1},now);
      // When an entry window expires, archive that exact pool immediately and
      // rescan this same market against fresh liquidity in the same Worker pass.
      // Do not let the expired setup occupy a ranked opportunity slot.
      const expiredOpenForSymbol=journal.some(x=>x&&x.symbol===symbol&&x.status==="OPEN");
      if(result.entryWindowExpired&&!expiredOpenForSymbol&&result.setup){
        const expiredRecord={...result.setup,status:"EXPIRED",expiredAt:now,updatedAt:now,
          history:[...(result.setup.history||[]),{type:"EXPIRED",reason:"Entry window passed; pool archived and fresh liquidity scan started.",at:now}]};
        setups[expiredRecord.id]=expiredRecord;
        delete setups.__active;
        previous=null;
        const excluded=[...expiredSetups,{...expiredRecord,direction:expiredRecord.direction,session:expiredRecord.session,expiredAt:now,updatedAt:now}];
        result=evaluateSixStage(symbol,candles,{modes:state.modes,activeSetup:null,expiredSetups:excluded},now);
      }else{
        preserveConfirmedStageHistory(result, previous);
      }
      // Continue monitoring validated plans against each fresh market scan.
      // Percentages are price movement metrics, not account/broker P&L.
      const journalSetupId=result.setupId||previous?.id||activeId||null;
      const openJournalTrade=journal.find(x=>x.status==="OPEN"&&x.setupId===journalSetupId)||journal.filter(x=>x.status==="OPEN"&&x.symbol===symbol).sort((a,b)=>b.createdAt-a.createdAt)[0]||null;
      const expiredOpenTrade=result.entryWindowExpired?openJournalTrade:null;
      // An OPEN journal record owns its original plan until TP/SL closes it.
      // Never let a newer scanner setup or a cleared cached setup detach monitoring.
      const monitoredPlan=openJournalTrade?.plan||(!result.entryWindowExpired&&result.planReady===true?(result.plan||result.setup?.plan||null):null);
      const monitorPrice=Number(candles.livePrice??result.lastPrice);
      if(monitoredPlan&&Number.isFinite(monitorPrice)&&monitorPrice>0){
        const entry=Number(monitoredPlan.entry),sl=Number(monitoredPlan.stopLoss),tp=Number(monitoredPlan.takeProfit),sign=monitoredPlan.direction==="BUY"?1:-1;
        const risk=Math.abs(entry-sl),reward=Math.abs(tp-entry),signedMove=(monitorPrice-entry)*sign;
        if(entry>0&&risk>0&&reward>0){
          const rawTargetProgress=signedMove/reward*100,hitTarget=rawTargetProgress>=100,hitStop=signedMove<=-risk;
          const rMultiple=hitTarget?reward/risk:hitStop?-1:signedMove/risk;
          const targetProgress=Math.max(-100,Math.min(100,rawTargetProgress));
          const status=hitTarget?"TAKE PROFIT REACHED":hitStop?"STOP LOSS REACHED":signedMove>0?"MOVING IN FAVOUR":signedMove<0?"MOVING AGAINST":"AT ENTRY";
          const adverseDistance=monitoredPlan.direction==="BUY"?monitorPrice-sl:sl-monitorPrice;
          const adversePct=Math.max(0,Math.min(100,(risk-adverseDistance)/risk*100));
          const invalidationDetail=result.setupInvalidated||(result.stages||[]).find(x=>/INVALIDATED/i.test(String(x.detail||"")))?.detail||null;
          const structureCheckAvailable=!!(candles["1m"]?.length&&candles["5m"]?.length&&!errors["1m"]&&!errors["5m"]);
          const validity=hitStop?"INVALID · planned stop-loss reached":hitTarget?"COMPLETED · take-profit reached":invalidationDetail?"INVALIDATED · structure broken":structureCheckAvailable?"STILL VALID · latest M1/M5 structure checked":"STRUCTURE CHECK DELAYED · M1/M5 feed unavailable";
          const advice=hitStop||invalidationDetail?"EXIT MANUALLY":hitTarget?"TARGET REACHED":!structureCheckAvailable||adversePct>=70?"CAUTION · verify structure and risk":"HOLD · setup intact";
          const reason=hitStop?"Price reached or crossed the planned stop-loss. Exit the position manually; Analyzer Pro cannot close broker orders.":hitTarget?"Price reached the planned take-profit. Confirm the result in your broker account.":invalidationDetail?"The scanner detected structural invalidation: "+String(invalidationDetail)+" Review the position and exit manually if still open.":!structureCheckAvailable?"The original open trade is still being monitored against its saved entry, stop and target, but fresh M1/M5 candles are unavailable. Do not treat this as confirmation that structure remains valid; check the broker chart.":adversePct>=70?"The setup has not broken on the latest M1/M5 check, but most of its planned risk is being used. Watch closely; the stop-loss remains the hard risk limit.":signedMove<0?"Price is moving against the prediction. The latest M1/M5 scan has not detected structural invalidation; reassess on every fresh scan.":"Price is moving in the predicted direction or holding near entry; the latest M1/M5 scan has not detected structural invalidation.";
          result.tradeMonitor={direction:monitoredPlan.direction,entry,currentPrice:monitorPrice,stopLoss:sl,takeProfit:tp,movePercent:signedMove/entry*100,rMultiple,targetProgressPercent:targetProgress,progressPercent:rMultiple*100,status,validity,advice,reason,adverseRiskUsedPercent:adversePct,updatedAt:now};
        }
      }
      result.feedDiagnostics=Object.fromEntries(Object.entries(errors).map(([tf,message])=>[tf,String(message).slice(0,500)]));
      if(result.status==="FEED DELAYED"&&Object.keys(errors).length){const diagnostic=Object.entries(errors).map(([tf,message])=>tf+": "+String(message).slice(0,240)).join(" | ");result.reason=String(result.reason||"Feed delayed")+" · Provider diagnostics: "+diagnostic;}
      result.spread={available:false,label:"SPREAD: N/A (no bid/ask feed)",source:null};
      const imminentNews=scannerNewsEvent(symbol,newsEvents,now);
      if(imminentNews){
        const newsReason="Blocked by imminent high-impact "+imminentNews.currency+" news: "+imminentNews.title+" · "+imminentNews.date;
        result.newsBlocked=true;result.alertEligible=false;result.planReady=false;result.plan=null;result.direction="WAIT";result.status="NEWS BLOCKED";result.reason=newsReason;
        if(result.stages?.[5])result.stages[5]={...result.stages[5],progress:0,confirmed:false,status:"BLOCKED",detail:newsReason};
        recalculateWorkerProgress(result);
        if(result.setup)result.setup.status="BLOCKED";
      }
      preserveConfirmedStageHistory(result, previous);
      // Candle history can rediscover an old sweep after its trade has closed.
      // Keep that result in Journal, but reset the market to Stage 1 rather than
      // ranking the same completed plan as a new opportunity.
      // A validated open journal trade owns Stage 6 until its saved plan reaches TP3 or SL.
      if(openJournalTrade&&result.stages?.[5]){
        result.stages[5]={...result.stages[5],progress:100,confirmed:true,status:"CONFIRMED",detail:"TRADE VALIDATED · 100% LOCKED. Live execution progress is tracked separately in the Journal against the saved TP1–TP3 levels and stop-loss."};
        recalculateWorkerProgress(result);
        result.plan=openJournalTrade.plan;result.planReady=true;result.direction=openJournalTrade.direction;result.status="TRADE ACTIVE";
      }
      const completedSetup=result.setupId&&journal.find(x=>x.setupId===result.setupId&&x.status!=="OPEN");
      if(completedSetup){
        result.stages=(result.stages||[]).map((s,i)=>i===0
          ? {...s,progress:1,confirmed:true,status:"CONFIRMED"}
          : {...s,progress:0,confirmed:false,status:"WAITING",detail:"WAITING · previous setup already "+completedSetup.status+"; scanning for fresh liquidity."});
        const resetProgress=calculateProgress(result.stages);
        result.progress=resetProgress.progress;
        result.completedStages=resetProgress.completedStages;
        result.setupId=null;result.setup=null;result.plan=null;result.planReady=false;
        result.direction="WAIT";result.status="MONITORING";result.grade="C";result.alertEligible=false;
        result.reason="Previous setup "+completedSetup.status+" · saved in Journal. Market reset to Stage 1 and is scanning for a new setup.";
      }
      if(previous&&["PAUSED","FEED DELAYED"].includes(result.status)){
        const reason=result.reason||"Context gate paused the setup.";
        const history=previous.history||[],last=history.at(-1);
        if(!last||last.type!=="PAUSED"||last.reason!==reason)history.push({type:"PAUSED",reason,at:now});
        previous.history=history;previous.status="PAUSED";setups[previous.id]=previous;
      }
      const invalidStage=(result.stages||[]).find(x=>String(x.detail||"").includes("INVALIDATED")) || (result.setupInvalidated ? {detail:result.setupInvalidated} : null);
      if(invalidStage&&result.setupId){
        const id=result.setupId,record={...(setups[id]||previous||{}),id,symbol,session:result.session||previous?.session};
        record.status="CANCELLED";
        record.history=[...(record.history||[]),{type:"CANCELLED",reason:invalidStage.detail,at:now}];
        setups[id]=record;delete setups.__active;
        result.status="CANCELLED";result.reason=invalidStage.detail;
      }else if(result.setup){
        const id=result.setup.id,old=setups[id]||{};
        const incoming=result.setup.lockedStages||[],existing=old.lockedStages||[],lockedStages=Array.from({length:6},(_,i)=>incoming[i]?.confirmed?incoming[i]:(existing[i]?.confirmed?existing[i]:incoming[i]||existing[i])).filter(Boolean);
        const expiredOpen=journal.some(x=>x.setupId===id&&x.status==="OPEN");
        setups[id]={...old,...result.setup,plan:result.entryWindowExpired?(expiredOpen?(old.plan||journal.find(x=>x.setupId===id&&x.status==="OPEN")?.plan||null):null):(result.plan||old.plan||null),planReady:result.entryWindowExpired?false:result.setup.planReady,status:result.entryWindowExpired?(expiredOpen?"TRADE MONITORING · ENTRY WINDOW PASSED":"EXPIRED"):(result.setup.status||old.status),history:old.history||[],lockedStages};
        if(result.entryWindowExpired&&!expiredOpen){
          const history=setups[id].history||[],last=history.at(-1);
          if(!last||last.type!=="EXPIRED")history.push({type:"EXPIRED",reason:"The immediate next M1 candle entry window passed. No late entry; wait for a fresh liquidity sweep.",at:now});
          setups[id].history=history;delete setups.__active;
          if(!journal.some(x=>x.setupId===id))journal.push({setupId:id,symbol,status:"EXPIRED",createdAt:now,closedAt:now,expiredAt:now});
        }else setups.__active=id;
        if(result.mode==="PAPER"&&!journal.some(x=>x.setupId===id))journal.push({setupId:id,symbol,session:result.session,grade:result.grade,progress:result.progress,reason:"PAPER mode · journal only",at:now});
      }
      // Never expose a validated entry when its permanent journal cannot be read.
      // Otherwise a user could execute a signal that cannot be tracked or counted.
      if(!stateCanPersist){
        blockUnpersistedTrade(result,stateReadError||"Durable Object storage is unavailable.");
      }
      // Permanent journal: create one record when a plan is first validated,
      // then close it only when the live price reaches its planned TP or SL.
      const journalId=openJournalTrade?.setupId||result.setupId||result.setup?.id||previous?.id||activeId||null;
      const journalPlan=openJournalTrade?.plan||result.plan||result.setup?.plan||previous?.plan||null;
      const makeTargets=(plan,tradeDirection=plan?.direction)=>{
        const sign=String(tradeDirection||"").toUpperCase()==="BUY"?1:-1,entry=Number(plan?.entry),stop=Number(plan?.stopLoss);
        const finalTarget=Number(plan?.takeProfit??plan?.targets?.at?.(-1)?.price),risk=Math.abs(entry-stop),reward=Math.abs(finalTarget-entry);
        if(!Number.isFinite(entry)||!Number.isFinite(stop)||!Number.isFinite(finalTarget)||risk<=0||reward<=0||(sign>0?finalTarget<=entry:finalTarget>=entry))return [];
        const finalRR=reward/risk;
        if(finalRR<1.5)return [];
        return [0.30,0.60,1.00].map((fraction,i)=>({label:"TP"+(i+1)+" · "+Math.round(fraction*100)+"% of planned reward",price:entry+(finalTarget-entry)*fraction,riskReward:finalRR*fraction,progressFraction:fraction}));
      };
      if(result.planReady&&journalId&&journalPlan&&!journal.some(x=>x.setupId===journalId)){
        const targetLevels=makeTargets(journalPlan,journalPlan.direction||result.direction);
        const finalTarget=targetLevels.at(-1)?.price??journalPlan.takeProfit;
        const savedPlan={...journalPlan,direction:journalPlan.direction||result.direction,takeProfit:finalTarget,targets:targetLevels};
        result.plan=savedPlan;
        if(result.setup)result.setup.plan=savedPlan;
        if(setups[journalId])setups[journalId].plan=savedPlan;
        journal.push({setupId:journalId,symbol,session:result.session||session,direction:journalPlan.direction||result.direction,poolLabel:result.setup?.poolLabel||null,poolPrice:result.setup?.poolPrice??null,plan:{entry:journalPlan.entry,stopLoss:journalPlan.stopLoss,takeProfit:finalTarget,riskReward:journalPlan.riskReward,targets:targetLevels},targetHits:[],targetProgressPercent:0,status:"OPEN",createdAt:now,closedAt:null,exitPrice:null,finalR:null});
      }
      const journalRecord=journalId?journal.find(x=>x.setupId===journalId):null;
      if(journalRecord&&journalRecord.status==="OPEN"){
        // Normalize an already-open legacy trade to the same 30/60/100 milestone ladder.
        // Its final TP3 price remains the previously saved final target; only intermediate milestones are recalculated.
        const migratedTargets=makeTargets(journalRecord.plan,journalRecord.direction);
        if(migratedTargets.length===3){
          journalRecord.plan={...journalRecord.plan,direction:journalRecord.direction,takeProfit:migratedTargets[2].price,targets:migratedTargets};
          const observedPrice=Number(journalRecord.currentPrice??result.tradeMonitor?.currentPrice??result.lastPrice);
          if(Number.isFinite(observedPrice)){
            const sign=journalRecord.direction==="BUY"?1:-1,entry=Number(journalRecord.plan.entry);
            const hits=new Set(Array.isArray(journalRecord.targetHits)?journalRecord.targetHits:[]);
            migratedTargets.forEach((t,i)=>{if(sign>0?observedPrice>=t.price:observedPrice<=t.price)hits.add(i+1)});
            journalRecord.targetHits=[...hits].sort((a,b)=>a-b);
          }
          result.plan=journalRecord.plan;
          if(result.setup)result.setup.plan=journalRecord.plan;
        }
      }
      if(journalRecord&&journalRecord.status==="OPEN"&&result.tradeMonitor){
        const observedPrice=Number(result.tradeMonitor.currentPrice),tradeSign=journalRecord.direction==="BUY"?1:-1,knownHits=new Set(Array.isArray(journalRecord.targetHits)?journalRecord.targetHits:[]);
        if(Number.isFinite(observedPrice))for(const [i,target] of (journalRecord.plan?.targets||[]).entries()){const level=Number(target?.price);if(Number.isFinite(level)&&(tradeSign>0?observedPrice>=level:observedPrice<=level))knownHits.add(i+1)}
        journalRecord.targetHits=[...knownHits].sort((a,b)=>a-b);
        journalRecord.currentPrice=result.tradeMonitor.currentPrice;
        journalRecord.liveStatus=result.tradeMonitor.status;
        journalRecord.liveR=Number(result.tradeMonitor.rMultiple);
        journalRecord.targetProgressPercent=Number(result.tradeMonitor.targetProgressPercent);
        journalRecord.validity=result.tradeMonitor.validity;
        journalRecord.advice=result.tradeMonitor.advice;
        journalRecord.reason=result.tradeMonitor.reason;
        journalRecord.adverseRiskUsedPercent=Number(result.tradeMonitor.adverseRiskUsedPercent);
        journalRecord.priceUpdatedAt=result.tradeMonitor.updatedAt;
        if(result.tradeMonitor.status==="TAKE PROFIT REACHED"||result.tradeMonitor.status==="STOP LOSS REACHED"){
          journalRecord.status=result.tradeMonitor.status==="TAKE PROFIT REACHED"?"WIN":"LOSS";
          journalRecord.closedAt=now;journalRecord.exitPrice=journalRecord.status==="WIN"?Number(journalRecord.plan?.takeProfit??journalRecord.plan?.targets?.at(-1)?.price):Number(result.tradeMonitor.currentPrice);
          journalRecord.finalR=journalRecord.status==="WIN"?Math.abs(Number(journalRecord.exitPrice)-Number(journalRecord.plan?.entry))/Math.abs(Number(journalRecord.plan?.entry)-Number(journalRecord.plan?.stopLoss)):Number(result.tradeMonitor.rMultiple);
          journalRecord.currentPrice=undefined;journalRecord.liveStatus=undefined;
          journalRecord.liveR=undefined;journalRecord.targetProgressPercent=undefined;
          const closedId=journalRecord.setupId,closedStatus=journalRecord.status;
          const closedSetup=setups[closedId]||previous||{};
          closedSetup.status=closedStatus;
          closedSetup.closedAt=now;
          closedSetup.exitPrice=journalRecord.exitPrice;
          closedSetup.history=[...(closedSetup.history||[]),{type:closedStatus,reason:closedStatus==="WIN"?"Take-profit level reached. Trade closed as a win.":"Stop-loss level reached. Trade closed as a loss.",at:now,price:journalRecord.exitPrice}];
          setups[closedId]=closedSetup;
          if(setups.__active===closedId)delete setups.__active;
          result.status="TRADE CLOSED · "+closedStatus;
          result.reason=closedStatus==="WIN"?"Take-profit reached. WIN saved to the journal. Scanning for a fresh setup on the next market scan.":"Stop-loss reached. LOSS saved to the journal. Scanning for a fresh setup on the next market scan.";
          result.alertEligible=false;
        }
      }
      result.journalLive=journalRecord&&journalRecord.status==="OPEN"?{currentPrice:journalRecord.currentPrice,liveStatus:journalRecord.liveStatus,liveR:journalRecord.liveR,targetProgressPercent:journalRecord.targetProgressPercent}:null;
      result.journalEntries=journal.filter(x=>x.symbol===symbol).sort((a,b)=>Number(b.closedAt||b.createdAt||b.at||0)-Number(a.closedAt||a.createdAt||a.at||0)).slice(0,100);
      result.journalAvailable=false;
      result.history=result.setupId?(setups[result.setupId]?.history||[]):[];
      result.journalCount=journal.length;
      if(Object.keys(errors).length){result.providerErrors=errors;if(result.status==="FEED DELAYED")result.reason=(result.reason||"Feed delayed")+". Provider details: "+Object.entries(errors).map(([tf,msg])=>tf+" "+String(msg).slice(0,110)).join(" | ");}
      if(stub&&stateCanPersist){
        try{
          const saved=await stub.fetch("https://scanner-state/state",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({modes:state.modes,setups,journal})});
          if(!saved.ok)throw Error("Durable Object write returned HTTP "+saved.status);
          const confirmation=await saved.json().catch(()=>null);
          if(!confirmation||confirmation.ok!==true)throw Error("Durable Object did not confirm journal persistence");
          rememberScannerState(symbol,{modes:state.modes,setups,journal});
          result.journalAvailable=true;
        }catch(e){
          result.statePersistenceError=String(e?.message||e);
          blockUnpersistedTrade(result,result.statePersistenceError);
          result.journalEntries=persistedJournalSnapshot.filter(x=>x.symbol===symbol).sort((a,b)=>Number(b.closedAt||b.createdAt||b.at||0)-Number(a.closedAt||a.createdAt||a.at||0)).slice(0,100);
          result.journalCount=persistedJournalSnapshot.length;
        }
      }else{
        result.statePersistenceError=stateReadError
          ? "Durable Object state read failed: "+String(stateReadError).slice(0,350)+". Journal persistence is disabled until storage reads succeed; existing history has not been modified."
          : "Durable Object storage unavailable; live scan ran without persisted history.";
        blockUnpersistedTrade(result,result.statePersistenceError);
        result.journalEntries=persistedJournalSnapshot.filter(x=>x.symbol===symbol).sort((a,b)=>Number(b.closedAt||b.createdAt||b.at||0)-Number(a.closedAt||a.createdAt||a.at||0)).slice(0,100);
        result.journalCount=persistedJournalSnapshot.length;
      }
      return result;
      }catch(error){
        const message=String(error?.message||error||"Unknown scanner error").slice(0,500);
        return {symbol,direction:"WAIT",setupDirection:null,status:"FEED DELAYED",session,mode:session==="Dead zone"?"OFF":"LIVE",reason:"Symbol scan failed safely: "+message,progress:0,completedStages:0,feedAvailable:false,feedDiagnostics:{worker:message},stages:STAGE_NAMES.map(name=>({name,progress:0,confirmed:false,status:"WAITING",detail:"Scan could not complete for this symbol.",timeframe:""})),planReady:false,plan:null,journalAvailable:!stateReadError,journalError:stateReadError||null,journalEntries:journal.filter(x=>x.symbol===symbol).sort((a,b)=>Number(b.closedAt||b.createdAt||b.at||0)-Number(a.closedAt||a.createdAt||a.at||0)).slice(0,100),journalCount:journal.length,generatedAt:now};
      }
    }));
    results.push(...batch);
  }
  const btc=results.find(x=>x.symbol==="BTCUSD"),btcDirection=btc?.setupDirection;
  if(btcDirection==="BUY"||btcDirection==="SELL"){
    for(const alt of results.filter(x=>["ETHUSD","XRPUSD"].includes(x.symbol)&&["BUY","SELL"].includes(x.setupDirection)&&x.setupDirection!==btcDirection)){
      const reason="Blocked · "+alt.symbol+" direction conflicts with BTC "+btcDirection+" bias.";
      alt.btcDirectionBlocked=true;alt.alertEligible=false;alt.planReady=false;alt.plan=null;alt.direction="WAIT";alt.status="BTC DIRECTION BLOCKED";alt.reason=reason;
      if(alt.stages?.[5]?.confirmed){alt.stages[5]={...alt.stages[5],progress:0,confirmed:false,status:"BLOCKED",detail:reason};recalculateWorkerProgress(alt)}
      if(alt.setupId){
        try{
          const stub=await scannerObjectState(env,alt.symbol),state=(await readScannerState(env,alt.symbol,stub)).state,record=state.setups?.[alt.setupId];
          if(record){record.status="BLOCKED";record.history=[...(record.history||[]),{type:"PAUSED",reason,at:now}];state.setups[alt.setupId]=record;const saved=await stub.fetch("https://scanner-state/state",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(state)});if(saved.ok)rememberScannerState(alt.symbol,state)}
        }catch{}
      }
    }
  }
  results.sort((a,b)=>{const ae=!!a.entryWindowExpired||a.status==="ENTRY WINDOW PASSED"||a.status==="EXPIRED",be=!!b.entryWindowExpired||b.status==="ENTRY WINDOW PASSED"||b.status==="EXPIRED";return Number(ae)-Number(be)||(Number(b.progress)||0)-(Number(a.progress)||0)});
  for(const result of results){result.feedAvailable=result.status!=="FEED DELAYED";result.generatedAt=now;}
  return Response.json({ok:true,provider:"Free multi-provider candle scanner · fresh six-stage Worker scan",symbols:results.length,generatedAt:now,timestamp:new Date(now*1000).toISOString(),timeframes:["1m","5m","15m"],contextTimeframes:["4h","1d"],total:results.length,available:results.filter(x=>x.feedAvailable).length,results},{headers:{"Cache-Control":"no-store, max-age=0"}});
}
async function handleScannerMode(request,env){
 const symbol=new URL(request.url).searchParams.get("symbol")||"EURUSD";
 if(!SCAN_SYMBOLS.has(symbol))return Response.json({error:"Unsupported symbol."},{status:400});
 if(request.method==="GET")return Response.json({symbol,modes:{...DEFAULT_MODES},fixed:true},{headers:{"Cache-Control":"no-store"}});
 return Response.json({ok:true,mode:"LIVE",message:"Asian, London and New York sessions are fixed to LIVE."},{headers:{"Cache-Control":"no-store"}});
}
const SCAN_SYMBOLS=new Set(["EURUSD","GBPUSD","USDJPY","AUDUSD","USDCAD","USDCHF","NZDUSD","US30","US500","DXY","XAUUSD","XAGUSD","BTCUSD"]);
const YAHOO_SYMBOLS={EURUSD:"EURUSD=X",GBPUSD:"GBPUSD=X",USDJPY:"JPY=X",AUDUSD:"AUDUSD=X",USDCAD:"CAD=X",USDCHF:"CHF=X",NZDUSD:"NZDUSD=X",US30:"^DJI",US500:"^GSPC",DXY:"DX-Y.NYB",XAUUSD:"GC=F",XAGUSD:"SI=F",BTCUSD:"BTC-USD"};
const CANDLE_CACHE=new Map();
function proxyCleanBars(bars){const map=new Map();for(const b of Array.isArray(bars)?bars:[]){if(!b)continue;const t=Number(b.time),o=Number(b.open),h=Number(b.high),l=Number(b.low),c=Number(b.close);if(!Number.isFinite(t)||t<=0||t>Date.now()/1000+300||![o,h,l,c].every(Number.isFinite)||Math.min(o,h,l,c)<=0||h<Math.max(o,c,l)||l>Math.min(o,c,h))continue;map.set(Math.floor(t),{time:Math.floor(t),open:o,high:h,low:l,close:c,volume:Number(b.volume)||0})}return [...map.values()].sort((a,b)=>a.time-b.time)}
function proxyValidBars(bars,interval){const clean=proxyCleanBars(bars);return clean.length>=25&&clean.at(-1).time>clean[0].time;}
function proxyParseBiquote(raw){const candidates=[raw?.bars,raw?.data?.bars,raw?.candles,raw?.data,raw?.result?.bars,raw?.result,raw?.ohlc,raw],a=candidates.find(Array.isArray)||[];return a.map(x=>{const rawTime=x.timestamp??x.time??x.openTime??x.open_time??x.datetime??x.date;let t=typeof rawTime==="number"||String(rawTime||"").trim()!==""&&Number.isFinite(Number(rawTime))?Number(rawTime):Date.parse(rawTime)/1000;if(Number.isFinite(t)&&t>1e12)t=Math.floor(t/1000);const o=Number(x.open??x.o),h=Number(x.high??x.h),l=Number(x.low??x.l),c=Number(x.close??x.c);return [o,h,l,c].every(Number.isFinite)?{time:Number.isFinite(t)?Math.floor(t):null,open:o,high:h,low:l,close:c,volume:Number(x.volume??x.tickVolume??x.tick_volume??0)||0}:null}).filter(Boolean).sort((a,b)=>(a.time??0)-(b.time??0));}
function proxyParseYahoo(raw){const r=raw?.chart?.result?.[0],q=r?.indicators?.quote?.[0],ts=r?.timestamp||[];if(!r||!q)return[];return ts.map((t,i)=>{const o=q.open?.[i],h=q.high?.[i],l=q.low?.[i],c=q.close?.[i];return [o,h,l,c].every(x=>Number.isFinite(Number(x)))?{time:Number(t),open:Number(o),high:Number(h),low:Number(l),close:Number(c),volume:Number(q.volume?.[i]||0)}:null}).filter(Boolean).sort((a,b)=>a.time-b.time);}
function proxyResample4h(bars){const groups=new Map();for(const b of bars){const t=Math.floor(b.time/14400)*14400,g=groups.get(t);if(!g)groups.set(t,{time:t,open:b.open,high:b.high,low:b.low,close:b.close,volume:b.volume||0});else{g.high=Math.max(g.high,b.high);g.low=Math.min(g.low,b.low);g.close=b.close;g.volume+=(b.volume||0)}}return [...groups.values()].sort((a,b)=>a.time-b.time);}
async function proxyFetchYahoo(sym,tf){const y=YAHOO_SYMBOLS[sym];if(!y)throw Error("Yahoo symbol mapping missing");const interval=tf==="4h"?"1h":tf==="1h"?"60m":tf;const range=tf==="1d"?"1y":tf==="1h"||tf==="4h"?"1mo":"5d";const path="/v8/finance/chart/"+encodeURIComponent(y)+"?interval="+interval+"&range="+range+"&includePrePost=false";let last="";for(const host of ["query1.finance.yahoo.com","query2.finance.yahoo.com"]){try{const r=await fetch("https://"+host+path,{headers:{Accept:"application/json"},signal:AbortSignal.timeout(5000)});if(!r.ok)throw Error("Yahoo "+r.status);const raw=await r.json(),bars=proxyCleanBars(proxyParseYahoo(raw));const out=(tf==="4h"?proxyCleanBars(proxyResample4h(bars)):bars).slice(-500);if(proxyValidBars(out,tf))return {source:"Yahoo Finance chart (free fallback)",bars:out};last="Yahoo returned insufficient candles";}catch(e){last=String(e?.message||e)}}throw Error(last||"Yahoo chart feed failed");}
async function proxyFetchBinance(sym,tf){const map={BTCUSD:"BTCUSDT"},interval=tf==="1h"?"1h":tf==="4h"?"4h":tf==="1d"?"1d":tf;if(!map[sym])throw Error("Binance fallback only supports crypto");const r=await fetch("https://api.binance.com/api/v3/klines?symbol="+map[sym]+"&interval="+interval+"&limit=500",{headers:{Accept:"application/json"},signal:AbortSignal.timeout(5000)});if(!r.ok)throw Error("Binance "+r.status);const a=await r.json(),bars=proxyCleanBars(a.map(x=>({time:Math.floor(Number(x[0])/1000),open:Number(x[1]),high:Number(x[2]),low:Number(x[3]),close:Number(x[4]),volume:Number(x[5])})));if(!proxyValidBars(bars,tf))throw Error("Binance insufficient candles");return {source:"Binance public klines (USDT≈USD)",bars};}
async function proxyFetchKraken(sym,tf){const pairs={BTCUSD:"XBTUSD"},minutes={"1m":1,"5m":5,"15m":15,"30m":30,"1h":60,"4h":240,"1d":1440};if(!pairs[sym]||!minutes[tf])throw Error("Kraken fallback does not support this market/timeframe");const url="https://api.kraken.com/0/public/OHLC?pair="+pairs[sym]+"&interval="+minutes[tf];const r=await fetch(url,{headers:{Accept:"application/json"},signal:AbortSignal.timeout(7000)});if(!r.ok)throw Error("Kraken HTTP "+r.status);const raw=await r.json();if(raw.error?.length)throw Error("Kraken "+raw.error.join(", "));const key=Object.keys(raw.result||{}).find(k=>k!=="last"),rows=key?raw.result[key]:null;if(!Array.isArray(rows))throw Error("Kraken returned no OHLC rows");const bars=proxyCleanBars(rows.map(x=>({time:Number(x[0]),open:Number(x[1]),high:Number(x[2]),low:Number(x[3]),close:Number(x[4]),volume:Number(x[6])})));if(!proxyValidBars(bars,tf))throw Error("Kraken insufficient or stale candles");return {source:"Kraken public OHLC",bars};}
let marketNewsCache=null,marketNewsCacheAt=0,marketNewsFlight=null;
async function handleMarketNews(request){
 const force=new URL(request.url).searchParams.has("refresh"),now=Date.now();
 if(!force&&marketNewsCache&&now-marketNewsCacheAt<300000)return Response.json({...marketNewsCache,cached:true},{headers:{"Cache-Control":"public, max-age=120"}});
 if(!force&&marketNewsFlight)return Response.json(await marketNewsFlight,{headers:{"Cache-Control":"public, max-age=120"}});
 marketNewsFlight=(async()=>{const feeds=["https://www.cnbc.com/id/100003114/device/rss/rss.html","https://feeds.marketwatch.com/marketwatch/topstories/","https://finance.yahoo.com/news/rssindex"],errors=[],items=[];
 for(const feed of feeds){try{const res=await fetch(feed,{headers:{Accept:"application/rss+xml, application/xml, text/xml"},signal:AbortSignal.timeout(7000)});if(!res.ok)throw Error("RSS HTTP "+res.status);const xml=await res.text(),blocks=xml.match(/<item\b[\s\S]*?<\/item>/gi)||[];
 for(const block of blocks.slice(0,12)){const get=tag=>{const m=block.match(new RegExp("<"+tag+"[^>]*>([\\s\\S]*?)</"+tag+">","i"));return m?m[1].replace(/<!\[CDATA\[|\]\]>/g,"").replace(/<[^>]+>/g," ").replace(/&amp;/g,"&").replace(/&quot;/g,'"').replace(/&#39;/g,"'").trim():""};const title=get("title"),link=get("link"),date=Date.parse(get("pubDate")||get("date"));if(title&&link&&/^https?:\/\//i.test(link))items.push({title,link,publishedAt:Number.isFinite(date)?new Date(date).toISOString():null,source:new URL(feed).hostname})}
 }catch(e){errors.push(String(e?.message||e))}}
 const seen=new Set(),unique=items.filter(x=>{const k=x.title.toLowerCase();if(seen.has(k))return false;seen.add(k);return true}).sort((a,b)=>(Date.parse(b.publishedAt)||0)-(Date.parse(a.publishedAt)||0)).slice(0,12);
 return {ok:unique.length>0,items:unique,source:"Free financial RSS feeds",fetchedAt:Date.now(),error:unique.length?null:"Financial news feeds are temporarily unavailable.",errors}})();
 try{const data=await marketNewsFlight;if(data.ok){marketNewsCache=data;marketNewsCacheAt=Date.now()}return Response.json(data,{status:data.ok||data.items.length?200:502,headers:{"Cache-Control":data.ok?"public, max-age=120":"no-store"}})}finally{marketNewsFlight=null}
}

let economicCalendarCache=null,economicCalendarCacheAt=0,economicCalendarInFlight=null;
async function handleCalendar(request){
 const force=!!request&&new URL(request.url).searchParams.has("refresh");
 const now=Date.now(),ttl=30*60*1000;
 if(!force&&economicCalendarCache&&now-economicCalendarCacheAt<ttl)return Response.json({...economicCalendarCache,cached:true},{headers:{'Cache-Control':'public, max-age=300'}});
 if(!force&&economicCalendarInFlight){const data=await economicCalendarInFlight;return Response.json(data,{headers:{'Cache-Control':'public, max-age=300'}})}
 economicCalendarInFlight=(async()=>{
  const urls=['https://nfs.faireconomy.media/ff_calendar_thisweek.json','https://cdn-nfs.faireconomy.media/ff_calendar_thisweek.json'],errors=[];
  for(const url of urls){try{
   const response=await fetch(url,{headers:{Accept:'application/json'},signal:AbortSignal.timeout(10000)});
   if(!response.ok)throw Error('Calendar provider HTTP '+response.status);
   const raw=await response.json();if(!Array.isArray(raw))throw Error('Calendar provider returned an invalid format');
   const events=raw.map(x=>{const date=String(x.date||x.datetime||x.dateTimeUtc||'').trim(),time=Date.parse(date),currency=String(x.currency||x.country||x.countryCode||'').toUpperCase();if(!Number.isFinite(time)||!['USD','EUR','GBP'].includes(currency))return null;const impact=String(x.impact||'Low');return {date:new Date(time).toISOString(),currency,title:String(x.title||x.event||'Economic event'),impact:({high:'High',medium:'Medium',low:'Low',holiday:'Low'}[impact.toLowerCase()]||'Low'),actual:String(x.actual||''),forecast:String(x.forecast||''),previous:String(x.previous||'')}}).filter(Boolean).sort((a,b)=>Date.parse(a.date)-Date.parse(b.date));
   if(!events.length)throw Error('Calendar provider returned no usable USD/EUR/GBP events');
   return {ok:true,events,source:'Forex Factory weekly calendar',fetchedAt:Date.now(),stale:false};
  }catch(e){errors.push(String(e?.message||e))}}
  if(economicCalendarCache?.events?.length)return {...economicCalendarCache,stale:true,error:'Calendar refresh failed; showing the last successful calendar.',errors};
  return {ok:false,events:[],source:'Forex Factory weekly calendar',fetchedAt:Date.now(),stale:true,error:'Economic calendar is temporarily unavailable.',errors};
 })();
 try{const data=await economicCalendarInFlight;if(data.ok){economicCalendarCache=data;economicCalendarCacheAt=Date.now()}return Response.json(data,{status:data.ok||data.events.length?200:502,headers:{'Cache-Control':data.ok?'public, max-age=300':'no-store'}})}
 finally{economicCalendarInFlight=null}
}
async function handleMarketCandles(request){
 const u=new URL(request.url),sym=u.searchParams.get("symbol")||"",tf=u.searchParams.get("interval")||"5m";
 if(!SCAN_SYMBOLS.has(sym)||!["1m","5m","15m","30m","1h","4h","1d"].includes(tf))return Response.json({error:"Unsupported scanner symbol or timeframe"},{status:400});
 const key=sym+"|"+tf,fresh=u.searchParams.get("fresh")==="1";if(fresh)CANDLE_CACHE.delete(key);
 const cached=CANDLE_CACHE.get(key),cacheTtl=tf==="1m"?6000:60000;if(!fresh&&cached&&Date.now()-cached.at<cacheTtl)return Response.json(cached.data,{headers:{"Cache-Control":"public, max-age=5"}});
 const errors=[],crypto=sym==="BTCUSD";
 const accept=async(data,provider)=>{const bars=proxyCleanBars(data.bars),last=bars.at(-1),ageLimit={"1m":180,"5m":600,"15m":1800,"30m":3600,"1h":7200,"4h":32400,"1d":172800}[tf],age=last?Date.now()/1000-last.time:Infinity;if(!proxyValidBars(bars,tf))throw Error(provider+" insufficient/invalid candles");if(!last||age>ageLimit)throw Error(provider+" returned stale "+tf+" candles ("+Math.round(age)+"s old; maximum "+ageLimit+"s)");data.bars=bars;data.symbol=sym;data.interval=tf;CANDLE_CACHE.set(key,{at:Date.now(),data});return Response.json(data,{headers:{"Cache-Control":fresh?"no-store":"public, max-age=15"}})};
 try{const r=await fetch("https://biquote.io/api/"+encodeURIComponent(sym)+"/ohlc?interval="+tf+"&limit="+(tf==="5m"?500:180),{headers:{Accept:"application/json"},signal:AbortSignal.timeout(7000)});if(!r.ok)throw Error("BiQuote HTTP "+r.status);const bars=proxyCleanBars(proxyParseBiquote(await r.json()));return await accept({source:"BiQuote",bars},"BiQuote")}catch(e){errors.push("BiQuote: "+String(e?.message||e))}
 try{return await accept(await proxyFetchYahoo(sym,tf),"Yahoo")}catch(e){errors.push("Yahoo: "+String(e?.message||e))}
 if(crypto){for(const provider of [proxyFetchKraken,proxyFetchBinance]){try{return await accept(await provider(sym,tf),"Crypto fallback")}catch(e){errors.push(String(e?.message||e))}}}
 return Response.json({symbol:sym,interval:tf,error:"All free candle providers failed · "+errors.join(" | "),providerErrors:errors},{status:502,headers:{"Cache-Control":"no-store"}});
}

async function handleCandles(request) { const u=new URL(request.url); const symbol=u.searchParams.get('symbol')||''; const interval=u.searchParams.get('interval')||'5m'; const limit=Math.min(500,Math.max(10,Number(u.searchParams.get('limit')||250))); if(!ALLOWED_PAIRS.has(symbol)) return new Response(JSON.stringify({error:'Symbol not supported'}),{status:400,headers:{'Content-Type':'application/json'}}); const allowedIntervals=new Set(['1m','5m','15m','30m','1h','4h','1d']); if(!allowedIntervals.has(interval)) return new Response(JSON.stringify({error:'Timeframe not supported'}),{status:400,headers:{'Content-Type':'application/json'}}); try { const upstream=await fetch('https://biquote.io/api/'+encodeURIComponent(symbol)+'/ohlc?interval='+encodeURIComponent(interval)+'&limit='+limit,{headers:{'Accept':'application/json'},signal:AbortSignal.timeout(12000)}); const body=await upstream.text(); return new Response(body,{status:upstream.status,headers:{'Content-Type':upstream.headers.get('content-type')||'application/json','Cache-Control':'no-store'}}); } catch(e) {return new Response(JSON.stringify({error:'Candle data provider could not be reached',detail:String(e.message||e)}),{status:502,headers:{'Content-Type':'application/json'}})} }

const CTRADER_REDIRECT_URI = "https://analyzer-pro.fx77.workers.dev/api/ctrader/callback";
const CT_KV_KEY = "ctrader:oauth";
function ctVarint(n){let x=BigInt(n),a=[];while(x>127n){a.push(Number(x&127n)|128);x>>=7n}a.push(Number(x));return a}
function ctFieldString(no,s){const b=new TextEncoder().encode(String(s));return Uint8Array.from([...ctVarint((no<<3)|2),...ctVarint(b.length),...b])}
function ctFieldInt(no,n){return Uint8Array.from([...ctVarint(no<<3),...ctVarint(n)])}
function ctJoin(...parts){const n=parts.reduce((s,p)=>s+p.length,0),o=new Uint8Array(n);let at=0;for(const p of parts){o.set(p,at);at+=p.length}return o}
function ctEnvelope(type,payload){const body=ctJoin(ctFieldInt(1,type),Uint8Array.from([18,...ctVarint(payload.length)]),payload);const h=new Uint8Array(4);new DataView(h.buffer).setUint32(0,body.length,false);return ctJoin(h,body)}
function ctReadVar(b,p){let v=0n,s=0n;while(p.i<b.length){const x=b[p.i++];v|=BigInt(x&127)<<s;if(!(x&128))return v;s+=7n;if(s>70n)throw Error("Invalid protobuf varint")}throw Error("Truncated protobuf varint")}
function ctParseFields(b){const out=[];const p={i:0};while(p.i<b.length){const tag=Number(ctReadVar(b,p)),no=tag>>3,w=tag&7;if(w===0)out.push({no,w,v:ctReadVar(b,p)});else if(w===2){const n=Number(ctReadVar(b,p));if(n<0||p.i+n>b.length)throw Error("Invalid protobuf length");out.push({no,w,v:b.slice(p.i,p.i+n)});p.i+=n}else if(w===1){out.push({no,w,v:b.slice(p.i,p.i+8)});p.i+=8}else if(w===5){out.push({no,w,v:b.slice(p.i,p.i+4)});p.i+=4}else throw Error("Unsupported protobuf wire type")}return out}
function ctDecodeEnvelope(b){const f=ctParseFields(b);return {type:Number(f.find(x=>x.no===1)?.v||0n),payload:f.find(x=>x.no===2)?.v||new Uint8Array()}}
function ctDecodeAccounts(b){return ctParseFields(b).filter(x=>x.no===4&&x.w===2).map(x=>{const f=ctParseFields(x.v),get=n=>f.find(y=>y.no===n)?.v;return {accountId:String(get(1)||""),isLive:Boolean(get(2)||0),login:get(3)?String(get(3)):"",broker:f.find(y=>y.no===6)?.v?new TextDecoder().decode(f.find(y=>y.no===6).v):""}})}
async function ctSocketExchange(payloads,expected,host="live1.p.ctrader.com"){
 const socket=connect({hostname:host,port:5035},{secureTransport:"on"});await socket.opened;
 const writer=socket.writable.getWriter(),reader=socket.readable.getReader();let buf=new Uint8Array(0);
 async function exact(n){while(buf.length<n){const r=await reader.read();if(r.done)throw Error("cTrader closed the connection");buf=ctJoin(buf,new Uint8Array(r.value))}const out=buf.slice(0,n);buf=buf.slice(n);return out}
 async function receive(){const h=await exact(4),n=new DataView(h.buffer,h.byteOffset,4).getUint32(0,false);if(!n||n>1048576)throw Error("Invalid cTrader frame");return ctDecodeEnvelope(await exact(n))}
 try{for(const item of payloads){await writer.write(ctEnvelope(item.type,item.payload));let got=null;for(let i=0;i<6;i++){const r=await receive();if(r.type===2142){const err=ctParseFields(r.payload),code=err.find(x=>x.no===3),desc=err.find(x=>x.no===4);throw Error("cTrader "+(code?new TextDecoder().decode(code.v):"error")+(desc?": "+new TextDecoder().decode(desc.v):""))}if(r.type===item.expected){got=r;break}}if(!got)throw Error("cTrader response "+item.expected+" was not received");if(item.type===2149)return {accounts:ctDecodeAccounts(got.payload)};if(item.type===2102)return {authorized:true,accountId:String(ctParseFields(got.payload).find(x=>x.no===2)?.v||"")}}
 return {ok:true}}finally{try{await writer.close()}catch{}try{await reader.cancel()}catch{}try{socket.close()}catch{}}
}
async function ctGetToken(env){let token=await env.CTRADER_KV.get(CT_KV_KEY,"json");if(!token?.refreshToken)throw Error("cTrader account has not been authorized yet");if(Number(token.expiresAt||0)<Date.now()+120000){const u=new URL("https://openapi.ctrader.com/apps/token");u.searchParams.set("grant_type","refresh_token");u.searchParams.set("refresh_token",token.refreshToken);u.searchParams.set("client_id",env.CTRADER_CLIENT_ID);u.searchParams.set("client_secret",env.CTRADER_CLIENT_SECRET);const r=await fetch(u,{method:"POST",headers:{Accept:"application/json"}});const j=await r.json();if(!r.ok||j.errorCode||!j.accessToken)throw Error(j.description||j.errorCode||"cTrader token refresh failed");token={accessToken:j.accessToken,refreshToken:j.refreshToken,expiresAt:Date.now()+Number(j.expiresIn||2628000)*1000,permissionScope:token.permissionScope};await env.CTRADER_KV.put(CT_KV_KEY,JSON.stringify(token))}return token}
async function ctListAccounts(env){const t=await ctGetToken(env);const app=ctJoin(ctFieldString(2,env.CTRADER_CLIENT_ID),ctFieldString(3,env.CTRADER_CLIENT_SECRET));const list=ctFieldString(2,t.accessToken);return await ctSocketExchange([{type:2100,expected:2101,payload:app},{type:2149,expected:2150,payload:list}])}
async function ctAuthorizeAccount(env,accountId){const t=await ctGetToken(env);const app=ctJoin(ctFieldString(2,env.CTRADER_CLIENT_ID),ctFieldString(3,env.CTRADER_CLIENT_SECRET));const list=ctFieldString(2,t.accessToken);const id=ctFieldInt(2,BigInt(accountId));const auth=ctJoin(ctFieldInt(2,BigInt(accountId)),ctFieldString(3,t.accessToken));const info=await ctListAccounts(env);const account=info.accounts.find(a=>a.accountId===String(accountId));if(!account)throw Error("Selected cTrader account was not granted to this application");const host=account.isLive?"live1.p.ctrader.com":"demo1.p.ctrader.com";const result=await ctSocketExchange([{type:2100,expected:2101,payload:app},{type:2102,expected:2103,payload:auth}],host);return {authorized:true,account:{accountId:account.accountId,isLive:account.isLive,login:account.login,broker:account.broker}}}
function ctPage(title,body){return new Response('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+title+'</title><style>body{background:#08111d;color:#eef5ff;font:16px system-ui;padding:24px;max-width:560px;margin:auto}section{background:#142139;border:1px solid #345071;border-radius:16px;padding:18px;margin:12px 0}button{background:#79b5ff;color:#071322;border:0;border-radius:10px;padding:12px 16px;font-weight:800;width:100%}small{color:#aabbd1}</style><h2>Analyzer Pro · cTrader</h2>'+body,{headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store"}})}
async function handleCTrader(request,env){
 const u=new URL(request.url),p=u.pathname;
 if(p==="/api/ctrader/connect"){if(!env.CTRADER_CLIENT_ID||!env.CTRADER_CLIENT_SECRET||!env.CTRADER_KV)return ctPage("cTrader setup","<section>cTrader configuration is incomplete.</section>");const state=crypto.randomUUID();await env.CTRADER_KV.put("ctrader:state:"+state,"1",{expirationTtl:600});const a=new URL("https://id.ctrader.com/my/settings/openapi/grantingaccess/");a.searchParams.set("client_id",env.CTRADER_CLIENT_ID);a.searchParams.set("redirect_uri",CTRADER_REDIRECT_URI);a.searchParams.set("scope","trading");a.searchParams.set("product","web");a.searchParams.set("state",state);return Response.redirect(a.toString(),302)}
 if(p==="/api/ctrader/callback"){const code=u.searchParams.get("code"),state=u.searchParams.get("state");if(!code||!state||!await env.CTRADER_KV.get("ctrader:state:"+state))return ctPage("Authorization failed","<section>Authorization state expired or did not match. <a href='/api/ctrader/connect'>Try again</a>.</section>");await env.CTRADER_KV.delete("ctrader:state:"+state);const turl=new URL("https://openapi.ctrader.com/apps/token");turl.searchParams.set("grant_type","authorization_code");turl.searchParams.set("code",code);turl.searchParams.set("redirect_uri",CTRADER_REDIRECT_URI);turl.searchParams.set("client_id",env.CTRADER_CLIENT_ID);turl.searchParams.set("client_secret",env.CTRADER_CLIENT_SECRET);const tr=await fetch(turl,{headers:{Accept:"application/json"}}),j=await tr.json();if(!tr.ok||j.errorCode||!j.accessToken)return ctPage("Authorization failed","<section>"+String(j.description||j.errorCode||"Token exchange failed").replace(/[<>&]/g,"")+"</section>");await env.CTRADER_KV.put(CT_KV_KEY,JSON.stringify({accessToken:j.accessToken,refreshToken:j.refreshToken,expiresAt:Date.now()+Number(j.expiresIn||2628000)*1000,permissionScope:"trading"}));try{const a=await ctListAccounts(env);const rows=a.accounts.map(x=>'<section><b>'+String(x.broker||"cTrader broker").replace(/[<>&]/g,"")+'</b><p>'+ (x.isLive?"LIVE":"DEMO")+' account · '+x.accountId+(x.login?" · Login "+x.login:"")+'</p><button onclick="choose(\''+x.accountId+'\')">Authorize this account</button></section>').join("");return ctPage("Choose cTrader account",'<p>cTrader authorization received. Choose the account to connect to Analyzer Pro.</p>'+ (rows||"<section>No accounts were returned. Re-authorize and grant access to at least one account.</section>")+'<p id="status"></p><script>async function choose(id){let s=document.getElementById("status");s.textContent="Connecting…";try{let r=await fetch("/api/ctrader/authorize",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({accountId:id})});let j=await r.json();if(!r.ok)throw Error(j.error||"Connection failed");s.textContent="CONNECTED · "+(j.account.isLive?"LIVE":"DEMO")+" · "+j.account.accountId}catch(e){s.textContent=e.message}}</script>')}catch(e){return ctPage("Account connection pending","<section>Authorization was saved, but account discovery failed: "+String(e.message).replace(/[<>&]/g,"")+"</section><p><a href='/api/ctrader/accounts'>Retry account discovery</a></p>")}}
 if(p==="/api/ctrader/health"){try{const payload=ctJoin(ctFieldString(2,env.CTRADER_CLIENT_ID),ctFieldString(3,env.CTRADER_CLIENT_SECRET));await ctSocketExchange([{type:2100,expected:2101,payload}]);return Response.json({ok:true,tcp:true,applicationAuthorized:true},{headers:{"Cache-Control":"no-store"}})}catch(e){return Response.json({ok:false,tcp:false,error:String(e.message||e)},{status:502,headers:{"Cache-Control":"no-store"}})}}
 if(p==="/api/ctrader/status"){const t=await env.CTRADER_KV.get(CT_KV_KEY,"json");const a=await env.CTRADER_KV.get("ctrader:selected","json");return Response.json({configured:!!(env.CTRADER_CLIENT_ID&&env.CTRADER_CLIENT_SECRET&&env.CTRADER_KV),authorized:!!t?.refreshToken,account:a||null,scope:t?.permissionScope||null},{headers:{"Cache-Control":"no-store"}})}
 if(p==="/api/ctrader/accounts"){try{return Response.json(await ctListAccounts(env),{headers:{"Cache-Control":"no-store"}})}catch(e){return Response.json({error:String(e.message||e)},{status:400})}}
 if(p==="/api/ctrader/authorize"&&request.method==="POST"){try{const b=await request.json(),result=await ctAuthorizeAccount(env,String(b.accountId||""));await env.CTRADER_KV.put("ctrader:selected",JSON.stringify(result.account));return Response.json(result,{headers:{"Cache-Control":"no-store"}})}catch(e){return Response.json({error:String(e.message||e)},{status:400})}}
 return new Response("Not found",{status:404})
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/ctrader/")) return handleCTrader(request, env);
    if (request.method === "GET" && url.pathname === "/api/manifest.webmanifest") return new Response(JSON.stringify({name:"Analyzer Pro",short_name:"Analyzer Pro",id:"/api/home?appVersion=834",start_url:"/api/home?appVersion=834",scope:"/api/",display:"standalone",orientation:"portrait",background_color:"#08111d",theme_color:"#ff4b55",description:"Analyzer Pro market analysis terminal",icons:[{src:"/api/app-icon.svg",sizes:"192x192 512x512",type:"image/svg+xml",purpose:"any maskable"}]}),{headers:{"Content-Type":"application/manifest+json; charset=utf-8","Cache-Control":"no-store"}});
    if (request.method === "GET" && url.pathname === "/api/app-icon.svg") return new Response('<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512"><rect width="512" height="512" rx="110" fill="#08111d"/><rect x="34" y="34" width="444" height="444" rx="94" fill="#192638" stroke="#ff4b55" stroke-width="18"/><path d="M125 340 225 150l60 120 105-145" fill="none" stroke="#ff4b55" stroke-width="36" stroke-linecap="round" stroke-linejoin="round"/><circle cx="390" cy="125" r="30" fill="#ff4b55"/></svg>',{headers:{"Content-Type":"image/svg+xml","Cache-Control":"public, max-age=86400"}});
    if (request.method === "GET" && url.pathname === "/api/service-worker.js") return new Response('self.addEventListener("install",e=>{self.skipWaiting()});self.addEventListener("activate",e=>{e.waitUntil(self.clients.claim())});self.addEventListener("fetch",e=>{if(e.request.method!=="GET")return;const u=new URL(e.request.url);if(u.origin!==self.location.origin||u.pathname.startsWith("/api/"))return;e.respondWith(fetch(e.request).catch(()=>caches.match(e.request)))})',{headers:{"Content-Type":"application/javascript; charset=utf-8","Cache-Control":"no-cache","Service-Worker-Allowed":"/api/"}});
    if (url.pathname === "/api/home" && request.method === "GET") return new Response(APP_HTML, { status: 200, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
    if (url.pathname === "/api/calendar" && request.method === "GET") return handleCalendar(request);
    if (url.pathname === "/api/news" && request.method === "GET") return handleMarketNews(request);
    if (url.pathname === "/api/market-candles" && request.method === "GET") return handleMarketCandles(request);
    if (url.pathname === "/api/mt5/signals" && request.method === "GET") return handleSixStageSignals(env,url.searchParams.get("symbol")||null);
    if (url.pathname === "/api/candles" && request.method === "GET") return handleCandles(request);
    if (url.pathname === "/api/journal/tick" && request.method === "POST") return handleJournalTick(request,env);
    if (url.pathname === "/api/journal" && request.method === "GET") return handleJournalHistory(env);
    if (url.pathname === "/api/signals" && request.method === "GET") return handleSixStageSignals(env,url.searchParams.get("symbol")||null);
    if (url.pathname === "/api/scanner/mode" && (request.method === "GET" || request.method === "POST")) return handleScannerMode(request,env);
    if (url.pathname === "/api/analyze") return handleAnalyze(request, env);
    if (url.pathname === "/api/chat") return handleChat(request, env);
    if (url.pathname === "/api/execute-trade") return handleExecuteTrade(request, env);
    if (request.method === "GET" && (url.pathname === "/" || url.pathname === "/index.html")) return Response.redirect(new URL("/api/home?appVersion=834", url.origin).toString(), 302);
    if (env.ASSETS) {
      const assetResponse = await env.ASSETS.fetch(request);
      if (request.method === "GET" && (url.pathname === "/" || url.pathname.endsWith(".html"))) {
        const headers = new Headers(assetResponse.headers);
        headers.set("Cache-Control", "no-store, max-age=0, must-revalidate");
        return new Response(assetResponse.body, { status: assetResponse.status, statusText: assetResponse.statusText, headers });
      }
      return assetResponse;
    }
    return new Response("Not found", { status: 404 });
  }
};

// Daily/session/swing liquidity scanner · validated for production deployment.
