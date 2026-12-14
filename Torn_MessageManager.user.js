// ==UserScript==
// @name         MessageManager for Torn
// @namespace    https://github.com/ShavedW00kie/
// @version      1.3.15
// @description  Message Manager for storing and automatically pasting in pre-generated messages into mails within Torn. Modular, robust, and compatible with Tampermonkey/Violentmonkey (desktop & mobile) and TornPDA.
// @author       ShavedW00kie (Torn: ThaWookie [2954173] )
// @homepageURL  https://github.com/ShavedW00kie/MessageManager
// @supportURL   https://github.com/ShavedW00kie/MessageManager/issues
// @license      BSD-3-Clause
// @match        https://www.torn.com/messages.php*
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_addStyle
// @grant        GM_registerMenuCommand
// @grant        GM_info
// @run-at       document-idle

// @noframes
// ==/UserScript==

(function (GM_info) {
  'use strict';
if (window.top!==window.self || !/^https:\/\/(www\.)?torn\.com$/.test(location.origin) || !(location.pathname==='/messages.php')) return;

  // Required modular debugger instance for this userscript.
  const MyDebug = initializeModularDebugger(GM_info.script.name);
/* W00kie Command Deck 1.0.0 | Client 1.0.0 | Debugger 1.0.5 | Donation UI 1.4 (inline tip) | API Master Codex 1.0.1 | Usage Guide 1.0.1 | OpenAPI 6.24.1 */
/* Local lifecycle for the host. Only public capabilities cross the DOM. */
let wd=null, wdShared=false, wdSlot=null, wdTip=null;
function wdLocal(target) {
    if (target) wdSlot = target;
    if (wdShared || !wdSlot) {wdTip?.remove();return;}
    if (!wdTip) wdTip = deckSupport('msg');
    if (wdTip.parentNode!==wdSlot) wdSlot.append(wdTip);
    return wdTip;
}
function wdJoin(render, info, change) {
    if(wd){wd.refresh();return;}
    wd=createDeckClient('msg', MyDebug, render, joined=>{
        wdShared=joined;wdLocal();change?.(joined);
    },info);
}
function wdRemove(){
    wd?.destroy();wd=null;wdShared=false;wdTip?.remove();wdSlot=null;
}
function wdReport(ok) {
    if(!wd?.mounted)return;
    const msg=document.querySelector('#wdc-host .wdc-status');
    if(msg){msg.textContent=ok?'Settings saved':'Could not save. Check storage.';msg.classList.toggle('wdc-warn',!ok);}
}
function wdActive(){
    return !document.hidden && (typeof document.hasFocus!=='function'||document.hasFocus());
}

/* W00kie Command Deck client 1.0.0 | BSD-3-Clause | ShavedW00kie
 * An owner offers its existing settings element on the current route.
 * Events have no payload. No settings, authentication or network operations via events. */
function createDeckClient(id, debug, provide, after, describe) {
    "use strict";
    if(!/^[a-z][a-z0-9-]{0,23}$/.test(id))throw TypeError('Invalid Deck client ID');
    const doc = document, marker = doc.createElement("span");
    const findHub = () => doc.getElementById("wdc-host");
    marker.hidden = true;
    marker.dataset.wdcClient = id;
    marker.dataset.wdcProtocol = "1";
    let node, origin, restore, host, claimed = false, ownDebug, opened = false, busy = false;
    const send = name => marker.dispatchEvent(new Event("wdc:" + name, {bubbles:true}));
    function release() {
        if (!node) return;
        const old = node;
        node = null;
        try {
            delete old.dataset.wdcPanel;
            if (origin?.parentNode?.isConnected) origin.replaceWith(old);
            else if (!old.isConnected || old.closest("#wdc-host")) doc.body.append(old);
            origin?.remove();
            restore?.();
        } finally {
            origin = restore = null;
            ownDebug?.remove();
            ownDebug = null;
            delete marker.dataset.wdcMounted;
            opened = false;
        }
    }
    function attach() {
        if (busy) return;
        const hub = findHub();
        const slot = hub?.querySelector('[data-wdc-slot="' + id + '"]');
        const valid = hub?.dataset.wdcHub === "1" && hub.parentNode === doc.body && marker.isConnected &&
            marker.dataset.wdcProtocol==='1' && !!hub.querySelector('[data-wdc-owner-tools]');
        if (!valid || !slot || node && !slot.contains(node)) release();
        if (claimed !== valid || host !== hub) {
            host = hub; claimed = !!valid;
            marker.toggleAttribute('data-wdc-joined', claimed);
            after?.(claimed);
        }
        if (!valid || !slot || node) return;
        busy = true;
        try {
            const item = provide();
            if (!item || !item.panel || item.panel.ownerDocument !== doc || item.panel.contains(hub)) return;
            node = item.panel;
            restore = item.restore;
            if (node.parentNode) {
                origin = doc.createComment('Settings return point');
                node.before(origin);
            }
            node.dataset.wdcPanel = id;
            slot.append(node);
            item.show?.();
            const bar = hub.querySelector('[data-wdc-owner-tools]');
            if (bar) {
                ownDebug = deckDebugControls(debug);
                bar.append(ownDebug);
            }
            marker.dataset.wdcMounted = '1';
            opened = true;
        } catch (_) {
            release();
            debug.log({event:'Settings mount failed'},'WARN');
        } finally { busy = false; }
    }
    function publish() {
        if (!doc.body) return;
        if (!marker.isConnected) doc.body.append(marker);
        if (describe) {
            let state;
            try { state = describe(); } catch (_) {}
            if (['session','configured','missing','partial','ready','paused','external'].includes(state) && marker.dataset.wdcAccess !== state)
                marker.dataset.wdcAccess = state;
        }
        attach();
        send("ready");
    }
    function select() {
        if (busy || !findHub() || !marker.isConnected) return false;
        send('select');
        return !!node && opened && node.isConnected;
    }
    function close() { if (!node || busy) return false; send('close'); return !node; }
    const observer = new MutationObserver(records=>{
        if (!marker.isConnected || host !== findHub() || (node && !node.isConnected)) publish();
    });
    function start(){
        if (!doc.body) return;
        if (doc.querySelector('[data-wdc-client="'+id+'"]')) return;
        marker.addEventListener('wdc:layout', attach);
        marker.addEventListener('wdc:query', publish);
        observer.observe(doc.body,{childList:true});
        publish();
    }
    function destroy(){
        doc.removeEventListener('DOMContentLoaded',start);
        observer.disconnect();
        release();
        marker.removeEventListener('wdc:layout',attach);
        marker.removeEventListener('wdc:query',publish);
        marker.remove();
        doc.dispatchEvent(new Event('wdc:removed'));
    }
    if(doc.body) start(); else doc.addEventListener('DOMContentLoaded',start,{once:true});
    return {select,close,refresh:publish,destroy,get active(){return claimed},get mounted(){return !!node}};
}
function deckDebugControls(debug) {
    const group=document.createElement('span');
    group.className='wdc-diag';
    function action(label,call){
        const b=document.createElement('button');
        b.type='button';
        b.textContent=label;
        b.addEventListener('click',function(event){
            if(event.isTrusted) call.call(this);
        });
        group.append(b);
        return b;
    }
    action('View logs',()=>debug.toggleView());
    action('📋 Copy Logs to Clipboard',function(){ void debug.copy(this); });
    return group;
}
function deckPanel(panel, extra) {
    if(!panel) return null;
    const before = [panel.hidden,panel.getAttribute("aria-hidden"),panel.classList.contains('open'),panel.open];
    return {panel,show(){
        panel.hidden=false;
        panel.removeAttribute("aria-hidden");
        if(panel.tagName==='DETAILS')panel.open=true;
        panel.classList.add('open');
        extra?.(true);
    },restore(){
        panel.hidden=before[0];
        if(before[1]!==null)panel.setAttribute('aria-hidden',before[1]);
        if(panel.tagName==='DETAILS')panel.open=before[3];
        panel.classList.toggle('open',before[2]);
        extra?.(false);
    }};
}

// Donation UI Module 1.4, inline in-game option. Real-money control omitted pending permission.
function deckSupport(owner) {
    const tornUserId='2954173';
const tipLink =
    document.createElement("a");

tipLink.href =
    "https://www.torn.com/item.php";

tipLink.target =
    "_blank";

tipLink.rel =
    "noopener noreferrer";

tipLink.className =
    "tw-support-btn tw-torn-tip";

tipLink.title =
    `Opens Items - search "Xanax", ` +
    `tap Send, enter ThaWookie ` +
    `[${tornUserId}]`;

tipLink.setAttribute(
    "aria-label",
    `Send a Xanax tip to ThaWookie ` +
    `[${tornUserId}]`
);

tipLink.textContent =
    "💊 Send a Xanax Tip";
    tipLink.classList.add('wd-tip');
    tipLink.dataset.wdSupport=owner;
    tipLink.style.cssText='display:inline-flex;align-items:center;min-height:36px;color:#a4f1f2;background:#12303a;border:1px solid #366675;border-radius:7px;padding:5px 10px;font:600 13px system-ui;text-decoration:none';
    return tipLink;
}


  /* ===========================
     Module: Utils
     =========================== */
  const Utils = (function () {
    function uuidv4() {
      return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
        const r = (Math.random() * 16) | 0;
        const v = c === 'x' ? r : (r & 0x3) | 0x8;
        return v.toString(16);
      });
    }

    function debounce(fn, wait = 200) {
      let t = null;
      return function (...args) {
        clearTimeout(t);
        t = setTimeout(() => fn.apply(this, args), wait);
      };
    }

    function escapeHtml(str) {
      if (!str) return '';
      return str.replace(/[&<>"']/g, function (m) {
        return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m];
      });
    }

    function waitForElement(selector, root = document) {
      return new Promise((resolve, reject) => {
        try {
          const find = () => {
            try {
              return root.querySelector(selector);
            } catch (err) {
              reject(err);
              return null;
            }
          };

          const immediate = find();
          if (immediate) {
            resolve(immediate);
            return;
          }

          if (typeof MutationObserver === 'undefined') {
            reject(new Error('MutationObserver is unavailable while waiting for: ' + selector));
            return;
          }

          const observer = new MutationObserver(() => {
            const found = find();
            if (found) {
              observer.disconnect();
              resolve(found);
            }
          });

          observer.observe(root, { childList: true, subtree: true });
        } catch (err) {
          reject(err);
        }
      });
    }

    return { uuidv4, debounce, escapeHtml, waitForElement };
  })();

  /* ===========================
     Module: Storage
     =========================== */
  const Storage = (function () {
    const DEFAULTS = {
      schemaVersion: 1,
      enabled: true,
      templates: [
        {
          id: 'template-coldcall',
          name: 'Cold Call Recruitment',
          subject: 'Recruitment Opportunity',
          body: "Hello,\n\nWe are recruiting motivated players to join our faction. If you're interested, reply and we'll discuss details.\n\nBest,\nRecruiter",
          createdAt: Date.now()
        }
      ],
      selectedTemplateId: 'template-coldcall',
      autoApplyOnOpen: false
    };
    const KEY = 'MM_state_v1';
    async function getRaw(key, fallback = null) {
      try {
        if (typeof PDA_storage!=='undefined' && typeof PDA_storage?.get==='function') {
            const native=await PDA_storage.get(key,null);
            if(native!==null&&native!==undefined)return native;
        }
        if (typeof GM_getValue === 'function') {
          const val = await GM_getValue(key);
          return val === undefined ? fallback : val;
        } else {
          const raw = localStorage.getItem(key);
          return raw ? JSON.parse(raw) : fallback;
        }
      } catch (err) {
        MyDebug.error({ module: 'Storage', operation: 'getRaw', key, error: err });
        return fallback;
      }
    }
    async function setRaw(key, value) {
      try {
        if (typeof PDA_storage!=='undefined' && typeof PDA_storage?.set==='function'){ if(await PDA_storage.set(key,value)===false)throw Error('Native write failed'); } else if (typeof GM_setValue === 'function') {
          if(await GM_setValue(key, value)===false)throw Error('Storage denied');
        } else {
          localStorage.setItem(key, JSON.stringify(value));
        }
        wdReport(true);
        return true;
      } catch (err) {
        wdReport(false);
        MyDebug.error({ module: 'Storage', operation: 'setRaw', key, error: err });
        return false;
      }
    }

    function cloneDefaults() {
      return JSON.parse(JSON.stringify(DEFAULTS));
    }

    function normalizeTemplate(template, index = 0) {
      if (!template || typeof template !== 'object') return null;
      const id = typeof template.id === 'string' && template.id.trim()
        ? template.id
        : `template-${Date.now()}-${index}`;
      return {
        id,
        name: String(template.name ?? `Template ${index + 1}`).trim() || `Template ${index + 1}`,
        subject: String(template.subject ?? ''),
        body: String(template.body ?? ''),
        createdAt: Number.isFinite(Number(template.createdAt)) ? Number(template.createdAt) : Date.now(),
        ...(Number.isFinite(Number(template.updatedAt)) ? { updatedAt: Number(template.updatedAt) } : {})
      };
    }

    function normalizeState(raw) {
      const defaults = cloneDefaults();
      const source = raw && typeof raw === 'object' ? raw : {};
      const templates = Array.isArray(source.templates)
        ? source.templates.map(normalizeTemplate).filter(Boolean)
        : defaults.templates;

      const selectedTemplateId = templates.some(t => t.id === source.selectedTemplateId)
        ? source.selectedTemplateId
        : (templates[0]?.id ?? null);

      return {
        schemaVersion: 1,
        enabled: source.enabled !== false,
        templates,
        selectedTemplateId,
        autoApplyOnOpen: source.autoApplyOnOpen === true
      };
    }

    async function load() {
      const raw = await getRaw(KEY, null);
      if (!raw) {
        const defaults = cloneDefaults();
        if (!(await setRaw(KEY, defaults))) {
          throw new Error('Unable to initialize MessageManager storage.');
        }
        return defaults;
      }

      const normalized = normalizeState(raw);
      const serializedBefore = JSON.stringify(raw);
      const serializedAfter = JSON.stringify(normalized);

      if (serializedBefore !== serializedAfter) {
        await setRaw(KEY, normalized);
      }

      return normalized;
    }

    async function save(state) {
      const normalized = normalizeState(state);
      if (!(await setRaw(KEY, normalized))) {
        throw new Error('Unable to save MessageManager state.');
      }
      return normalized;
    }

    const FLOAT_KEY = 'MM_floating_v1';
    async function loadFloating() {
      const f = (await getRaw(FLOAT_KEY, null)) || { locked: false, x: null, y: null };
      return f;
    }
    async function saveFloating(floating) {
      await setRaw(FLOAT_KEY, floating);
    }

    const BANNER_KEY = 'MM_support_banner_v1';
    async function bannerDismissed() {
      const b = (await getRaw(BANNER_KEY, null)) || { dismissed: false };
      return !!b.dismissed;
    }
    async function dismissBanner() {
      await setRaw(BANNER_KEY, { dismissed: true });
    }

    return { load, save, loadFloating, saveFloating, bannerDismissed, dismissBanner };
  })();

  /* ===========================
     Module: UI
     =========================== */
  const UI = (function () {
    const IDS = {
      btn: 'mm-sidebar-btn',
      panel: 'mm-settings-panel',
      quick: 'mm-quick-picker',
      toast: 'mm-toast'
    };

    function injectStyles() {
      if (document.getElementById('mm-styles')) return;
      const css = `
#${IDS.btn} { display:inline-flex; align-items:center; justify-content:center; width:36px; height:28px; border-radius:4px; cursor:pointer; font-weight:700; color:#b7f5b7; background:linear-gradient(#0b3,#060); box-shadow:0 0 12px rgba(0,255,100,0.45); border:1px solid rgba(0,120,0,0.6); transition:transform .12s ease; z-index:9999; position:fixed; right:18px; top:80px; user-select:none; touch-action:none; pointer-events:auto; font-family: sans-serif; line-height:1; }
#${IDS.btn}.mm-disabled { background:linear-gradient(#444,#222); color:#999; box-shadow:none; border:1px solid rgba(0,0,0,0.4); opacity:0.8; }
#${IDS.btn}.mm-locked { box-shadow:0 0 6px rgba(0,255,100,0.25) inset; cursor:default; }
#${IDS.panel} { position:fixed; right:18px; top:120px; width:420px; max-width:calc(100% - 40px); max-height:calc(100dvh - 158px);overflow:auto;background:#111; color:#ddd; border:1px solid #333; border-radius:8px; padding:12px; box-shadow:0 6px 30px rgba(0,0,0,0.6); z-index:99999; font-size:13px; display:none; }
#${IDS.panel}.open { display:block; }
#${IDS.panel} input[type="text"], #${IDS.panel} textarea, #${IDS.panel} select { width:100%; box-sizing:border-box; background:#0f0f0f; color:#ddd; border:1px solid #333; padding:6px; border-radius:4px; }
#${IDS.panel} .mm-templates-list { max-height:160px; overflow:auto; border:1px solid #222; padding:6px; background:#0b0b0b; }
#${IDS.panel} button { background:#1a1a1a; color:#cfc; border:1px solid #2a2a2a; padding:6px 8px; border-radius:4px; cursor:pointer; }
#${IDS.quick} { position:fixed; top:110px; right:18px; z-index:99998; background:#0b0b0b; border:1px solid #222; padding:6px; border-radius:6px; display:flex; gap:6px; flex-direction:column; max-width:320px; font-size:13px; }
#${IDS.toast} { position:fixed; right:20px; bottom:20px; background:#0b0; color:#012; padding:8px 12px; border-radius:6px; display:none; z-index:999999; }
@keyframes mm-toast-hide { from { opacity: 1; } 85% { opacity: 1; } to { opacity: 0; } }
#mm-toast.mm-toast-hide { animation: mm-toast-hide 2.2s ease forwards; }
.mm-support-banner { display:flex; gap:10px; align-items:flex-start; justify-content:space-between; background:linear-gradient(180deg,#0f2b0f,#071207); border:1px solid rgba(0,120,0,0.18); color:#dfffe0; padding:8px 10px; border-radius:6px; margin-bottom:10px; font-size:13px; }
.mm-debug-actions { display:flex; flex-wrap:wrap; gap:6px; align-items:center; }
.mm-delete-btn { background: transparent; border: 1px solid rgba(255,255,255,0.06); color: #f88; padding: 4px 6px; border-radius: 4px; cursor: pointer; font-size: 12px; margin-left: 6px; }
.mm-delete-btn:hover { background: rgba(255,0,0,0.06); color: #ffb3b3; }
`;
      const s = document.createElement('style');
      s.id = 'mm-styles';
      s.textContent = css;
      document.head.appendChild(s);
    }

    function createButton() {
      if (document.getElementById(IDS.btn)) return document.getElementById(IDS.btn);
      const btn = document.createElement('button');
      btn.id = IDS.btn;
      btn.title = 'MessageManager (toggle)';
      btn.setAttribute('aria-pressed', 'true');
      btn.textContent = 'M/M';
      btn.type = 'button';
      btn.tabIndex = 0;
      // ensure visible and accessible
      btn.style.display = 'inline-flex';
      btn.style.alignItems = 'center';
      btn.style.justifyContent = 'center';
      btn.style.fontFamily = 'sans-serif';
      document.body.appendChild(btn);
      return btn;
    }

    function createPanel() {
      if (document.getElementById(IDS.panel)) return document.getElementById(IDS.panel);
      const panel = document.createElement('div');
      panel.id = IDS.panel;
      panel.setAttribute('aria-hidden', 'true');
      panel.innerHTML = `
<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
  <strong>MessageManager Settings</strong>
  <div>
    <button id="mm-lock-btn" aria-label="Lock button">Lock</button>
    <button id="mm-close-btn" aria-label="Close settings">Close</button>
  </div>
</div>
<div class="mm-row">
  <label><input type="checkbox" id="mm-enabled-checkbox"> Enable MessageManager</label>
</div>
<div class="mm-row">
  <label>Auto apply template on compose open
    <input type="checkbox" id="mm-autoapply-checkbox" style="margin-left:8px;">
  </label>
</div>
<div class="mm-row">
  <label>Templates</label>
  <div class="mm-templates-list" id="mm-templates-list"></div>
</div>
<div class="mm-row">
  <label>Template Name</label>
  <input type="text" id="mm-template-name" placeholder="Template name">
</div>
<div class="mm-row">
  <label>Subject</label>
  <input type="text" id="mm-template-subject" placeholder="Email subject">
</div>
<div class="mm-row">
  <label>Body</label>
  <textarea id="mm-template-body" rows="6" placeholder="Message body (plain text or markdown)"></textarea>
</div>
<div class="mm-row mm-actions">
  <button id="mm-save-template" type="button">Save Template</button>
  <button id="mm-delete-template" type="button">Delete Selected</button>
  <button id="mm-insert-template" type="button">Insert into Compose</button>
</div>
<div class="mm-row mm-debug-actions">
  <strong style="display:block;margin-bottom:6px;">Diagnostics</strong>
  <button id="mm-debug-view" type="button" title="Open MessageManager debugger">🪲 Debugger</button>
  <button id="mm-debug-copy" type="button" title="Copy debugger logs to clipboard">📋 Copy Logs to Clipboard</button>
</div>
`;
      document.body.appendChild(panel);
      return panel;
    }

    function createQuickPicker() {
      if (document.getElementById(IDS.quick)) return document.getElementById(IDS.quick);
      const container = document.createElement('div');
      container.id = IDS.quick;
      container.innerHTML = `
<div style="font-weight:700;color:#cfc">MessageManager</div>
<select id="mm-quick-select" style="background:#0f0f0f;color:#ddd;border:1px solid #222;padding:6px;"></select>
<div style="display:flex;gap:6px;">
  <button id="mm-quick-apply">Apply</button>
  <button id="mm-quick-page-source">Page source</button>
  <button id="mm-quick-settings">Settings</button>
</div>
`;
      container.querySelector('#mm-quick-settings').addEventListener('click',()=>setPanelOpen(true));
      document.body.appendChild(container);
      return container;
    }

    function createToast() {
      let t = document.getElementById(IDS.toast);
      if (!t) {
        t = document.createElement('div');
        t.id = IDS.toast;
        document.body.appendChild(t);
      }
      return t;
    }

    function showToast(msg, ms = 2200) {
      const t = createToast();
      t.textContent = msg;
      t.style.display = 'block';
      t.dataset.mmToastDuration = String(Math.max(800, Number(ms) || 2200));
      t.classList.remove('mm-toast-hide');
      void t.offsetWidth;
      t.classList.add('mm-toast-hide');
    }

    async function insertSupportBanner(panel) {
      try {
        if (!panel) return;
        if (panel.querySelector('.mm-support-banner')) return;
        const dismissed = await Storage.bannerDismissed();
        if (dismissed) return;
        const banner = document.createElement('div');
        banner.className = 'mm-support-banner';
        const text = document.createElement('div');
        text.innerHTML = 'If this is useful to you & you like it, send a Xanax to <a href="https://www.torn.com/profiles.php?XID=2954173" target="_blank" rel="noopener noreferrer">ThaWookie [2954173]</a> ^_^';
        const actions = document.createElement('div');
        const closeBtn = document.createElement('button');
        closeBtn.textContent = 'Dismiss';
        closeBtn.className = 'mm-support-close';
        closeBtn.addEventListener('click', async () => {
          banner.remove();
          await Storage.dismissBanner();
        });
        actions.appendChild(closeBtn);
        banner.appendChild(text);
        banner.appendChild(actions);
        panel.insertBefore(banner, panel.firstChild);
      } catch (err) {
        MyDebug.error({ module: 'UI', operation: 'insertSupportBanner', error: err });
      }
    }

    function setPanelOpen(open) {
      if (open ? wd?.select() : wd?.close()) return open;
      const panel = document.getElementById(IDS.panel);
      if (!panel) return false;
      const isOpen = !!open;
      panel.classList.toggle('open', isOpen);
      panel.setAttribute('aria-hidden', String(!isOpen));
      return isOpen;
    }

    return { injectStyles, createButton, createPanel, createQuickPicker, showToast, insertSupportBanner, setPanelOpen };
  })();


  const DonationModule={mount(panel){wdLocal(panel);}};

  /* ===========================
     Module: FloatingButton
     =========================== */
  const FloatingButton = (function (UI, Storage, Utils) {
    let btnEl = null;
    let currentFloatingState = { locked: false, x: null, y: null };
    let eventsAttachedTo = null;

    async function init(state) {
      UI.injectStyles();
      btnEl = UI.createButton();
      const floatingState = (await Storage.loadFloating()) || { locked: false, x: null, y: null };
      if (floatingState.locked) btnEl.classList.add('mm-locked');
      if (floatingState.x !== null && floatingState.y !== null) {
        btnEl.style.right = 'auto';
        btnEl.style.left = floatingState.x + 'px';
        btnEl.style.top = floatingState.y + 'px';
      }
      // ensure visible text/icon fallback
      if (!btnEl.textContent || btnEl.textContent.trim() === '') btnEl.textContent = 'M/M';
      btnEl.style.display = 'inline-flex';
      attachEvents();
      // cache floating state
      currentFloatingState = { ...floatingState };
    }

    function attachEvents() {
      if (!btnEl || eventsAttachedTo === btnEl) return;
      eventsAttachedTo = btnEl;
      btnEl.addEventListener('click', async (e) => {
        if (btnEl._mm_suppressClick) {
          btnEl._mm_suppressClick = false;
          return;
        }
        if (btnEl._mm_isDragging) return;
        const s = await Storage.load();
        s.enabled = !s.enabled;
        await Storage.save(s);
        btnEl.classList.toggle('mm-disabled', !s.enabled);
        btnEl.setAttribute('aria-pressed', String(s.enabled));
        UI.showToast('MessageManager ' + (s.enabled ? 'enabled' : 'disabled'));
      });

      btnEl.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        const panel = document.getElementById('mm-settings-panel');
        UI.setPanelOpen(true);
      });

      btnEl.addEventListener('keydown', async (ev) => {
        try {
          const f = (await Storage.loadFloating()) || { locked: false };
          if (f.locked) return;
          const step = ev.shiftKey ? 10 : 2;
          const rect = btnEl.getBoundingClientRect();
          let newLeft = rect.left;
          let newTop = rect.top;
          const maxLeft = Math.max(6, window.innerWidth - btnEl.offsetWidth - 6);
          const maxTop = Math.max(6, window.innerHeight - btnEl.offsetHeight - 6);
          if (ev.key === 'ArrowLeft') newLeft = Math.max(6, rect.left - step);
          if (ev.key === 'ArrowRight') newLeft = Math.min(maxLeft, rect.left + step);
          if (ev.key === 'ArrowUp') newTop = Math.max(6, rect.top - step);
          if (ev.key === 'ArrowDown') newTop = Math.min(maxTop, rect.top + step);
          if (newLeft !== rect.left || newTop !== rect.top) {
            btnEl.style.left = newLeft + 'px';
            btnEl.style.top = newTop + 'px';
            btnEl.style.right = 'auto';
            await Storage.saveFloating({ ...f, x: Math.round(newLeft), y: Math.round(newTop) });
            currentFloatingState = { ...f, x: Math.round(newLeft), y: Math.round(newTop) };
            UI.showToast('Button position saved');
            ev.preventDefault();
          }
        } catch (err) {
          MyDebug.error({ module: 'FloatingButton', operation: 'keyboard', error: err });
        }
      });

      let isDragging = false;
      let draggingStarted = false;
      let startX = 0;
      let startY = 0;
      let origLeft = 0;
      let origTop = 0;
      const DRAG_THRESHOLD = 6;

      async function onPointerDown(e) {
        try {
          if (e.button !== undefined && e.button !== 0) return;
          const f = currentFloatingState || { locked: false };
          if (f.locked) return;
          isDragging = true;
          draggingStarted = false;
          startX = e.clientX;
          startY = e.clientY;
          const rect = btnEl.getBoundingClientRect();
          origLeft = rect.left;
          origTop = rect.top;
          btnEl._mm_isDragging = false;
          btnEl._mm_suppressClick = false;
          try { (e.target || e.srcElement).setPointerCapture && (e.target || e.srcElement).setPointerCapture(e.pointerId); } catch (err) {}
          btnEl.style.transition = 'none';
          e.preventDefault();
        } catch (err) {
          MyDebug.error({ module: 'FloatingButton', operation: 'pointerdown', error: err });
        }
      }

      function onPointerMove(e) {
        try {
          if (!isDragging) return;
          const f = currentFloatingState || { locked: false };
          if (f.locked) return;
          const dx = e.clientX - startX;
          const dy = e.clientY - startY;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (!draggingStarted && dist < DRAG_THRESHOLD) return;
          draggingStarted = true;
          btnEl._mm_isDragging = true;
          btnEl._mm_suppressClick = true;
          const maxLeft = Math.max(6, window.innerWidth - btnEl.offsetWidth - 6);
          const maxTop = Math.max(6, window.innerHeight - btnEl.offsetHeight - 6);
          const newLeft = Math.min(maxLeft, Math.max(6, origLeft + dx));
          const newTop = Math.min(maxTop, Math.max(6, origTop + dy));
          btnEl.style.left = newLeft + 'px';
          btnEl.style.top = newTop + 'px';
          btnEl.style.right = 'auto';
        } catch (err) {
          MyDebug.error({ module: 'FloatingButton', operation: 'pointermove', error: err });
        }
      }

      // Single debounced floating-position saver (consolidated)
      const saveFloatingDebounced = Utils.debounce(async () => {
        try {
          const rect = btnEl.getBoundingClientRect();
          const f = (await Storage.loadFloating()) || { locked: false, x: null, y: null };
          f.x = Math.round(rect.left);
          f.y = Math.round(rect.top);
          await Storage.saveFloating(f);
          currentFloatingState = { ...f };
        } catch (err) {
          MyDebug.error({ module: 'FloatingButton', operation: 'savePosition', error: err });
        }
      }, 180);

      async function onPointerUp(e) {
        try {
          if (!isDragging) return;
          isDragging = false;
          draggingStarted = false;
          btnEl.style.transition = '';
          try { (e.target || e.srcElement).releasePointerCapture && (e.target || e.srcElement).releasePointerCapture(e.pointerId); } catch (err) {}
          await saveFloatingDebounced();
          btnEl._mm_isDragging = false;
          UI.showToast('Button position saved');
        } catch (err) {
          MyDebug.error({ module: 'FloatingButton', operation: 'pointerup', error: err });
        }
      }

      btnEl.addEventListener('pointerdown', onPointerDown);
      window.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', onPointerUp);
      window.addEventListener('pointercancel', onPointerUp);
    }

    // expose lock API so other modules can toggle lock reliably
    async function setLocked(value) {
      try {
        const f = (await Storage.loadFloating()) || { locked: false, x: null, y: null };
        f.locked = !!value;
        await Storage.saveFloating(f);
        currentFloatingState = { ...f };
        if (btnEl) btnEl.classList.toggle('mm-locked', f.locked);
      } catch (err) {
        MyDebug.error({ module: 'FloatingButton', operation: 'setLocked', error: err });
      }
    }

    async function toggleLocked() {
      try {
        const f = (await Storage.loadFloating()) || { locked: false, x: null, y: null };
        await setLocked(!f.locked);
        return currentFloatingState;
      } catch (err) {
        MyDebug.error({ module: 'FloatingButton', operation: 'toggleLocked', error: err });
      }
    }


    return { init, setLocked, toggleLocked };
  })(UI, Storage, Utils);

  /* ===========================
     Module: TemplatesManager
     =========================== */
  const TemplatesManager = (function (Storage, Utils, UI, FloatingButton) {
    async function init() {
      await refreshUI();
      const panel = document.getElementById('mm-settings-panel');
      if (!panel || panel.dataset.mmEventsBound === '1') return;
      panel.dataset.mmEventsBound = '1';
      panel.querySelector('#mm-save-template').addEventListener('click', saveTemplate);
      panel.querySelector('#mm-delete-template').addEventListener('click', deleteTemplate);
      panel.querySelector('#mm-insert-template').addEventListener('click', insertSelectedIntoCompose);
      panel.querySelector('#mm-close-btn').addEventListener('click', () => UI.setPanelOpen(false));
      panel.querySelector('#mm-lock-btn').addEventListener('click', async () => {
        try {
          const newState = await FloatingButton.toggleLocked();
          UI.showToast(newState?.locked ? 'Button locked' : 'Button unlocked');
        } catch (err) {
          MyDebug.error({ module: 'TemplatesManager', operation: 'lock', error: err });
        }
      });
      panel.querySelector('#mm-enabled-checkbox').addEventListener('change', async (e) => {
        const s = await Storage.load();
        s.enabled = e.target.checked;
        try{await Storage.save(s);}catch{e.target.checked=!e.target.checked;wdReport(false);UI.showToast('Could not save');return;}
        const button = document.getElementById('mm-sidebar-btn');
        button?.classList.toggle('mm-disabled', !s.enabled);
        button?.setAttribute('aria-pressed', String(s.enabled));
      });
      panel.querySelector('#mm-autoapply-checkbox').addEventListener('change', async (e) => {
        const s = await Storage.load();
        s.autoApplyOnOpen = e.target.checked;
        try{await Storage.save(s);}catch{e.target.checked=!e.target.checked;wdReport(false);UI.showToast('Could not save');return;}
      });
      panel.querySelector('#mm-debug-view')?.addEventListener('click', () => {
        MyDebug.toggleView();
      });
      panel.querySelector('#mm-debug-copy')?.addEventListener('click', function () {
        void MyDebug.copy(this);
      });

      DonationModule.mount(panel);
    }

    async function refreshUI() {
      try {
        const s = await Storage.load();
        const list = document.getElementById('mm-templates-list');
        if (!list) return;
        list.innerHTML = '';
        // Build rows deterministically and include per-row Delete button
        s.templates.forEach((tpl) => {
          const row = document.createElement('div');
          row.style.display = 'flex';
          row.style.justifyContent = 'space-between';
          row.style.alignItems = 'center';
          row.style.padding = '6px';
          row.style.borderBottom = '1px solid #111';

          // left side: name + subject
          const left = document.createElement('div');
          left.style.flex = '1';
          left.style.cursor = 'pointer';

          const nameEl = document.createElement('div');
          nameEl.style.cssText = 'font-weight:700;color:#cfc';
          nameEl.textContent = tpl.name;

          const subjectEl = document.createElement('div');
          subjectEl.style.cssText = 'font-size:12px;color:#999';
          subjectEl.textContent = tpl.subject || '(no subject)';

          left.append(nameEl, subjectEl);

          // right side container (select + delete)
          const right = document.createElement('div');
          right.style.marginLeft = '8px';
          right.style.display = 'flex';
          right.style.gap = '6px';
          right.style.alignItems = 'center';

          // Select button
          const selectBtn = document.createElement('button');
          selectBtn.className = 'mm-select-btn';
          selectBtn.dataset.id = tpl.id;
          selectBtn.textContent = 'Select';
          selectBtn.addEventListener('click', async () => {
            const s2 = await Storage.load();
            s2.selectedTemplateId = tpl.id;
            await Storage.save(s2);
            const panel = document.getElementById('mm-settings-panel');
            if (panel) {
              const nameEl = panel.querySelector('#mm-template-name');
              const subjEl = panel.querySelector('#mm-template-subject');
              const bodyEl = panel.querySelector('#mm-template-body');
              if (nameEl) nameEl.value = tpl.name;
              if (subjEl) subjEl.value = tpl.subject;
              if (bodyEl) bodyEl.value = tpl.body;
            }
            UI.showToast('Template selected');
          });

          // Delete button
          const deleteBtn = document.createElement('button');
          deleteBtn.className = 'mm-delete-btn';
          deleteBtn.type = 'button';
          deleteBtn.textContent = 'Delete';
          deleteBtn.addEventListener('click', async (ev) => {
            ev.preventDefault();
            ev.stopPropagation();
            if (!confirm('Delete this template? This action cannot be undone.')) return;
            try {
              const s3 = await Storage.load();
              s3.templates = s3.templates.filter(t => t.id !== tpl.id);
              if (s3.selectedTemplateId === tpl.id) s3.selectedTemplateId = s3.templates.length ? s3.templates[0].id : null;
              await Storage.save(s3);
              await refreshUI();
              UI.showToast('Template deleted');
            } catch (err) {
              MyDebug.error({ module: 'TemplatesManager', operation: 'deleteTemplate', error: err });
              UI.showToast('Failed to delete template');
            }
          });

          left.addEventListener('click', () => selectBtn.click());

          right.appendChild(selectBtn);
          right.appendChild(deleteBtn);
          row.appendChild(left);
          row.appendChild(right);
          list.appendChild(row);
        });

        // Update settings panel fields and quick picker
        const panel = document.getElementById('mm-settings-panel');
        if (!panel) return;
        panel.querySelector('#mm-enabled-checkbox').checked = !!s.enabled;
        panel.querySelector('#mm-autoapply-checkbox').checked = !!s.autoApplyOnOpen;
        if (s.selectedTemplateId) {
          const tpl = s.templates.find(t => t.id === s.selectedTemplateId);
          if (tpl) {
            panel.querySelector('#mm-template-name').value = tpl.name;
            panel.querySelector('#mm-template-subject').value = tpl.subject;
            panel.querySelector('#mm-template-body').value = tpl.body;
          }
        }
        const quick = document.getElementById('mm-quick-select');
        if (quick) {
          quick.innerHTML = '';
          s.templates.forEach(t => {
            const opt = document.createElement('option');
            opt.value = t.id;
            opt.textContent = t.name;
            quick.appendChild(opt);
          });
          if (s.selectedTemplateId) quick.value = s.selectedTemplateId;
        }
      } catch (err) {
        MyDebug.error({ module: 'TemplatesManager', operation: 'refreshUI', error: err });
      }
    }

    async function saveTemplate() {
      const name = document.getElementById('mm-template-name').value.trim();
      const subject = document.getElementById('mm-template-subject').value.trim();
      const body = document.getElementById('mm-template-body').value;
      if (!name) return UI.showToast('Template name required');
      const s = await Storage.load();
      const id = Utils.uuidv4();
      const tpl = { id, name, subject, body, createdAt: Date.now() };
      s.templates.push(tpl);
      s.selectedTemplateId = id;
      await Storage.save(s);
      await refreshUI();
      UI.showToast('Template saved');
    }

    async function deleteTemplate() {
      const s = await Storage.load();
      if (!s.selectedTemplateId) return UI.showToast('No template selected');
      s.templates = s.templates.filter(t => t.id !== s.selectedTemplateId);
      s.selectedTemplateId = s.templates.length ? s.templates[0].id : null;
      await Storage.save(s);
      await refreshUI();
      UI.showToast('Template deleted');
    }

    async function insertSelectedIntoCompose() {
      const s = await Storage.load();
      const tpl = s.templates.find(t => t.id === s.selectedTemplateId);
      if (!tpl) return UI.showToast('No template selected');
      await ComposeIntegration.applyTemplate(tpl);
      UI.showToast('Template inserted into compose fields');
    }

    return { init, refreshUI, saveTemplate, deleteTemplate, insertSelectedIntoCompose };
  })(Storage, Utils, UI, FloatingButton);

  /* ===========================
     Module: ComposeIntegration
     =========================== */
  const ComposeIntegration = (function (Storage, Utils, UI) {
    const SELECTORS = {
      subjectInput: [
        'input[name="subject"]',
        'input#subject',
        'input.compose-subject',
        'input[name="message_subject"]',
        'input[name="subject_field"]',
        '.compose-subject input'
      ],
      bodyTextarea: [
        'textarea[name="message"]',
        'textarea#message',
        'textarea.compose-body',
        'textarea[name="message_body"]',
        '.compose-body textarea'
      ],
      bodyContentEditable: [
        '[contenteditable="true"].editor',
        '.editor-content[contenteditable="true"]',
        '[contenteditable="true"].compose-editor'
      ]
    };

    function findFirst(list, root = document) {
      for (const sel of list) {
        try {
          const el = root.querySelector(sel);
          if (el) return el;
        } catch (err) { /* ignore invalid selector */ }
      }
      return null;
    }

    function isComposePage() {
      return location.pathname.includes('/messages.php') &&
        /(?:^|[\\/&])p=compose(?:&|$)/.test(location.hash.replace(/^#/, ''));
    }

    function onComposePage(callback) {
      let lastComposeKey = '';
      let observer = null;

      const check = () => {
        if(!wdActive())return;
        if (!isComposePage()) {
          lastComposeKey = '';
          return;
        }

        const subject = findFirst(SELECTORS.subjectInput);
        const body = findFirst(SELECTORS.bodyTextarea) || findFirst(SELECTORS.bodyContentEditable);

        if (!subject && !body) return;

        const key = [
          subject ? subject : 'no-subject',
          body ? body : 'no-body'
        ].map(el => el === 'no-subject' || el === 'no-body' ? el : (el.dataset.mmComposeInstance || (el.dataset.mmComposeInstance = Utils.uuidv4()))).join('|');

        if (key === lastComposeKey) return;
        lastComposeKey = key;
        void callback({ subject, body, key });
      };

      const root = document.documentElement || document.body;
      if (root && typeof MutationObserver !== 'undefined') {
        observer = new MutationObserver(() => check());
        observer.observe(root, { childList: true, subtree: true });
      }

      window.addEventListener('hashchange', check);
      window.addEventListener('focus', check);
      window.addEventListener('popstate', check);
      document.addEventListener('visibilitychange', check);

      check();

      return () => {
        observer?.disconnect();
        window.removeEventListener('hashchange', check);
        window.removeEventListener('focus', check);
        window.removeEventListener('popstate', check);
        document.removeEventListener('visibilitychange', check);
      };
    }

    function setInputValue(element, value) {
      const nextValue = String(value ?? '');
      const proto = element instanceof HTMLTextAreaElement
        ? HTMLTextAreaElement.prototype
        : HTMLInputElement.prototype;
      const descriptor = Object.getOwnPropertyDescriptor(proto, 'value');

      if (descriptor?.set) {
        descriptor.set.call(element, nextValue);
      } else {
        element.value = nextValue;
      }

      element.dispatchEvent(new Event('input', { bubbles: true }));
      element.dispatchEvent(new Event('change', { bubbles: true }));
    }

    async function applyTemplate(template) {
      if (!template) return;
      try {
        let subject = findFirst(SELECTORS.subjectInput);
        let body = findFirst(SELECTORS.bodyTextarea) || findFirst(SELECTORS.bodyContentEditable);

        if (!subject && !body) {
          MyDebug.warn('ComposeIntegration: no compose fields found');
          UI.showToast('Compose fields not found. Open compose or update selectors.');
          return;
        }

        if (subject) {
          try {
            subject.focus();
            setInputValue(subject, template.subject || '');
          } catch (err) {
            MyDebug.warn({ module: 'ComposeIntegration', operation: 'setSubject', error: err });
          }
        }

        if (body && body.tagName && body.tagName.toLowerCase() === 'textarea') {
          try {
            body.focus();
            setInputValue(body, template.body || '');
          } catch (err) {
            MyDebug.warn({ module: 'ComposeIntegration', operation: 'setTextarea', error: err });
          }
        } else if (body && body.getAttribute && body.getAttribute('contenteditable') === 'true') {
          try {
            body.focus();
            body.replaceChildren();
            const lines = String(template.body || '').split('\n');
            lines.forEach((line, index) => {
              body.appendChild(document.createTextNode(line));
              if (index < lines.length - 1) body.appendChild(document.createElement('br'));
            });
            body.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: null }));
          } catch (err) {
            MyDebug.warn({ module: 'ComposeIntegration', operation: 'setContentEditable', error: err });
          }
        } else {
          const fallback = document.querySelector('textarea:not(#mm-template-body)');
          if (fallback) {
            setInputValue(fallback, template.body || '');
          } else {
            MyDebug.warn('ComposeIntegration: fallback textarea not found');
          }
        }
      } catch (err) {
        MyDebug.error({ module: 'ComposeIntegration', operation: 'applyTemplate', error: err });
      }
    }

    async function pasteFormatted(template) {
      const formatted = `**${template.subject || ''}**\n\n${template.body || ''}`;
      try {
        const bodyTA = findFirst(SELECTORS.bodyTextarea);
        const bodyCE = findFirst(SELECTORS.bodyContentEditable);
        if (bodyTA) {
          bodyTA.focus();
          setInputValue(bodyTA, formatted);
          return;
        } else if (bodyCE) {
          bodyCE.focus();
          bodyCE.replaceChildren();
          const lines = formatted.split('\n');
          lines.forEach((line, index) => {
            bodyCE.appendChild(document.createTextNode(line));
            if (index < lines.length - 1) bodyCE.appendChild(document.createElement('br'));
          });
          bodyCE.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: null }));
          return;
        } else {
          const fallback = document.querySelector('textarea:not(#mm-template-body):not(#wdc-host *)');
          if (fallback) {
            fallback.value = formatted;
            fallback.dispatchEvent(new Event('input', { bubbles: true }));
          } else {
            MyDebug.warn('ComposeIntegration: no body field for page source paste');
          }
        }
      } catch (err) {
        MyDebug.error({ module: 'ComposeIntegration', operation: 'pasteFormatted', error: err });
      }
    }

    async function init() {
      onComposePage(async ({ subject, body, key }) => {
        const state = await Storage.load();
        if (!isComposePage()) return;

        UI.createPanel();
        UI.createQuickPicker();
        await TemplatesManager.refreshUI();

        if (state.enabled && state.autoApplyOnOpen && state.selectedTemplateId) {
          const tpl = state.templates.find(t => t.id === state.selectedTemplateId);
          if (tpl && subject && body) {
            await applyTemplate(tpl);
            MyDebug.info({
              module: 'ComposeIntegration',
              operation: 'autoApply',
              count: 1
            });
          }
        }

        bindQuickPicker();
      });
    }

    function bindQuickPicker() {
      const quick = document.getElementById('mm-quick-picker');
      if (!quick || quick.dataset.mmEventsBound === '1') return;

      quick.dataset.mmEventsBound = '1';

      quick.querySelector('#mm-quick-apply')?.addEventListener('click', async () => {
        const id = quick.querySelector('#mm-quick-select')?.value;
        const state = await Storage.load();
        const tpl = state.templates.find(t => t.id === id);
        if (!tpl) return UI.showToast('No template selected');
        state.selectedTemplateId = tpl.id;
        await Storage.save(state);
        await applyTemplate(tpl);
        await TemplatesManager.refreshUI();
        UI.showToast('Template applied');
      });

      quick.querySelector('#mm-quick-page-source')?.addEventListener('click', async () => {
        const id = quick.querySelector('#mm-quick-select')?.value;
        const state = await Storage.load();
        const tpl = state.templates.find(t => t.id === id);
        if (!tpl) return UI.showToast('No template selected');
        state.selectedTemplateId = tpl.id;
        await Storage.save(state);
        await pasteFormatted(tpl);
        await TemplatesManager.refreshUI();
        UI.showToast('Page source inserted');
      });


    }

    return { init, applyTemplate, pasteFormatted };
  })(Storage, Utils, UI);

  /* ===========================
     Module: Diagnostics
     =========================== */
  const Diagnostics = (function (Storage) {
    async function dumpState() {
      const s = await Storage.load();
      const f = await Storage.loadFloating();
      MyDebug.info({ module: 'Diagnostics', count:s.templates.length });
      return { state: s, floating: f };
    }
    return { dumpState };
  })(Storage);

  /* ===========================
     Module: Core / Bootstrap
     =========================== */
  const Core = (function (UI, Storage, FloatingButton, TemplatesManager, ComposeIntegration) {
    let lifecycleObserver = null;
    let reconcileInFlight = false;
    let menuRegistered = false;

    async function reconcile(reason = 'mutation') {
      if (reconcileInFlight) return;
      reconcileInFlight = true;

      try {
        UI.injectStyles();

        const state = await Storage.load();

        const panel = UI.createPanel();
        UI.createQuickPicker();

        const button = document.getElementById('mm-sidebar-btn');
        if (!button) {
          await FloatingButton.init(state);
        } else {
          button.classList.toggle('mm-disabled', !state.enabled);
          button.setAttribute('aria-pressed', String(state.enabled));
        }

        await TemplatesManager.init();
        DonationModule.mount(panel);
        if (!wd) wdJoin(()=>deckPanel(document.getElementById('mm-settings-panel')));

        MyDebug.info({
          module: 'Core',
          operation: 'reconcile',
          reason
        });
      } catch (err) {
        MyDebug.error({
          module: 'Core',
          operation: 'reconcile',
          reason,
          error: err
        });
      } finally {
        reconcileInFlight = false;
      }
    }

    const panelTip=()=>document.querySelector('#mm-settings-panel [data-wd-support]');
    function attachLifecycleObserver() {
      if (lifecycleObserver || typeof MutationObserver === 'undefined') return;

      const root = document.documentElement || document.body;
      if (!root) return;

      lifecycleObserver = new MutationObserver((mutations) => {
        const removedNodes = mutations.some(mutation =>
          mutation.type === 'childList' && mutation.removedNodes.length > 0
        );

        if (!removedNodes) return;

        const requiredIds = [
          'mm-sidebar-btn',
          'mm-settings-panel',
          'mm-quick-picker'
        ];

        const missing = requiredIds.some(id => !document.getElementById(id));
        const donationMissing = !wdShared && !panelTip();

        if (missing || donationMissing) {
          void reconcile('Torn DOM replacement');
        }
      });

      lifecycleObserver.observe(root, { childList: true, subtree: true });
    }

    async function init() {
      try {
        await reconcile('initialization');
        attachLifecycleObserver();
        await ComposeIntegration.init();

        if (!menuRegistered && typeof GM_registerMenuCommand === 'function') {
          GM_registerMenuCommand('Open MessageManager Settings', () => {
            UI.setPanelOpen(true);
          });
          menuRegistered = true;
        }

        MyDebug.info('MessageManager modular init complete (v1.3.15)');
      } catch (err) {
        MyDebug.error({ module: 'Core', operation: 'init', error: err });
      }
    }

    return { init, reconcile };
  })(UI, Storage, FloatingButton, TemplatesManager, ComposeIntegration);


/**
 * File: userscript-debugger-module.js
 * Version: 1.0.5
 * Module ID: userscript-debugger-module
 * 2026-12-12: preserve named counters, filter private fields before clipping,
 * stop on focus loss or detach, batch watch paints and isolate debugger UI.
 * In-memory only. No network, storage, interception or independent matches.
 * Send reviewed event names, numeric counts/statuses and route templates only.
 * Never supply page text, raw responses, secrets, proxies or personal data.
 * Filters cannot identify arbitrary prose or private application identifiers.
 * Structural selectors are best effort. Review reports before sharing.
 * Limits below count UTF-16 units. Copy includes all retained entries.
 * Sample up to 8 changes per delivery, retain 40. Re-pick after replacement.
 * Host owns settings, donations and teardown. If GM_info.script.name is
 * unavailable use the literal host name. Bind once per mounted settings row.
 * Keep the toggle and Copy Logs to Clipboard beside the support controls.
 * Frozen API. log(message, level="INFO"), info/warn/error(message), clear(),
 * stopInspection() and destroy() return undefined. toggleView() returns
 * visibility. inspect(), inspectElement(node) and watchElement(node=selection)
 * return success booleans. getInspectionReport() returns plain text.
 * copy(button=null) and copyInspection(button=null) resolve to booleans.
 * Only use inspection on the page the user opened and is actively viewing.
 * Blur ends selection. Stop watch retains only selection lifecycle tracking.
 * Clipboard fallback briefly creates a read-only textarea in the page.
 * Reserved count labels are literal only as keys. Other ambiguous credential-
 * shaped names get distinct masked labels. No raw headers or stack traces.
 * Advanced Modular Userscript Debugger with optional DOM Inspector
 * Author: ShavedW00kie (Torn: ThaWookie [2954173] )
 * Namespace: https://github.com/ShavedW00kie/
 * Target: Embedded inside a Torn.com userscript IIFE (desktop and TornPDA).
 * License: BSD-3-Clause
 *
 * Copyright (c) 2026 ShavedW00kie
 * Redistribution and use in source and binary forms, with or without
 * modification, are permitted provided that the following conditions are met:
 * 1. Redistributions of source code must retain the above copyright notice,
 *    this list of conditions and the following disclaimer.
 * 2. Redistributions in binary form must reproduce the above copyright notice,
 *    this list of conditions and the following disclaimer in the documentation
 *    and/or other materials provided with the distribution.
 * 3. Neither the name of the copyright holder nor the names of its contributors
 *    may be used to endorse or promote products derived from this software
 *    without specific prior written permission.
 * THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS"
 * AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE
 * IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE
 * ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE
 * LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR
 * CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF
 * SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS
 * INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN
 * CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE)
 * ARISING IN ANY WAY OUT OF THE USE OF THIS SOFTWARE, EVEN IF ADVISED OF THE
 * POSSIBILITY OF SUCH DAMAGE.
 *
 * Integration inside the host userscript's IIFE, AFTER this function definition:
 *   const MyDebug = initializeModularDebugger(GM_info.script.name);
 *   MyDebug.log("Ready");
 *   bugButton.addEventListener("click", () => MyDebug.toggleView());
 *   copyButton.addEventListener("click", function () { void MyDebug.copy(this); });
 *   // Optional: MyDebug.inspect(), MyDebug.inspectElement(element),
 *   // MyDebug.watchElement(element), MyDebug.stopInspection(), MyDebug.destroy().
 *
 * This file is a source module, not an independently installable userscript.
 * The host userscript supplies its own ==UserScript== metadata and IIFE.
 */
function initializeModularDebugger(scriptNamespace) {
    "use strict";
    if (scriptNamespace === undefined) scriptNamespace = "App";


    const randomId = (() => {
        try {
            if (typeof crypto !== "undefined" && crypto.randomUUID) {
                return crypto.randomUUID().replace(/-/g, "");
            }
        } catch (_) { /* WebView fallback. */ }
        return Math.random().toString(36).slice(2) + Date.now().toString(36);
    })();
    const id = `tw-debug-${randomId}`;
    const LIMITS = Object.freeze({
        buffer: (10 * 1024 * 1024) - (900 * 1024),
        entry: 64 * 1024,
        renderEntries: 180,
        renderChars: 128 * 1024,
        report: 15000,
        html: 6000,
        parents: 6,
        children: 12,
        nodes: 65,
        mutations: 40
    });
    const state = {
        logs: [], head: 0, length: 0, destroyed: false, 
        controls: new Map(), frames: new Set(), statuses: new Map(), resizeObserver: null,
        root: null, logArea: null, inspector: null, inspectorText: null,
        style: null, statusBar: null, highlight: null,
        panelMode: "logs", selected: null, picking: false,
        watching: false, changeLog: [],
        observer: null, parentObserver: null, uiObserver: null,
        observedBody: null, renderPending: false,
        pendingMutations: 0, mutationLogPending: false,
        viewportListeners: false, highlightPending: false
    };
    const SENSITIVE = /(?:key$|headers?|payload|postdata|requestbody|response(?!Status|Time|Code|Count)|body$|private|^form|formData|value$|^text$|pageText|innerText|textContent|html|stack|url|href|query|^data$|api[_-]?key|apikey|token|auth|authorization|cookie|secret|passwd|password|csrf|session|bearer|credential|client[_-]?secret|refresh[_-]?token|access[_-]?token)/i;
    const SAFE_ATTRIBUTES = new Set([
        "id", "class", "role", "type", "aria-expanded",
        "aria-hidden", "data-testid", "data-test", "data-role", "data-state"
    ]);

    /* ---------- Redacted, bounded logging ---------- */
    const counters = new Set(["outsideContainer", "comparisonErrors"]);
    const namespace = typeof scriptNamespace === "string" ? redact(scriptNamespace) : "App";
    function redact(value) {
        const text = String(value);
        // Drop whole credential-bearing lines, including multi-cookie tails.
        // Match each assignment name once even on long repeated input.
        const clean = /[:=]|\b(?:bearer|basic|apikey)\s/i.test(text) ?
            text.split(/\r?\n/).map(line => {
                if (/\b(?:bearer|basic|apikey)\s/i.test(line)) return "[REDACTED]";
                const assignment = /(?:^|[^\w-])([\w-]+)["']?\s*[:=]/g;
                let match;
                while ((match = assignment.exec(line))) {
                    if (SENSITIVE.test(match[1])) return "[REDACTED]";
                    assignment.lastIndex--; // Reuse the delimiter for chained assignments.
                }
                return line;
            }).join("\n") : text;
        return clean
            .replace(/(?:[a-z][\w+.-]{0,20}:\/\/|\/\/|(?:^|\s)\/[^\s?]*[?#]|\?\w+=|\b(?:data|javascript|mailto):)[^\s]*/gi, "[URL OMITTED]")
            .replace(/(^|[^A-Za-z0-9])[A-Za-z0-9]{16}(?![A-Za-z0-9])/g, "$1[POSSIBLE KEY REDACTED]");
    }
    function fieldName(result, key) {
        const base = counters.has(key) ? key : trim(redact(key), 160);
        let name = base;
        for (let i = 2; Object.prototype.hasOwnProperty.call(result, name); i++) name = base + "#" + i;
        return name;
    }

    // Does not call getters or toJSON. Proxies can still execute traps; never
    // deliberately pass hostile proxies to an in-process diagnostic function.
    function safeSerialize(value) {
        let remaining = 240;
        const path = new WeakSet();
        function visit(item, depth) {
            if (--remaining < 0) return "[Traversal limit]";
            if (typeof item === "string") return trim(redact(item), 8192);
            if (typeof item === "number" && /^\d{16}$/.test(String(item))) return "[POSSIBLE KEY REDACTED]";
            if (item === null || typeof item === "boolean" || typeof item === "number") return item;
            if (typeof item === "undefined") return "[undefined]";
            if (typeof item === "bigint" || typeof item === "symbol") return redact(item);
            if (typeof item === "function") return "[Function]";
            if (path.has(item)) return "[Circular]";
            if (depth >= 5) return "[Depth limit]";
            path.add(item);
            try {
                const result = Object.create(null);
                let count = 0;
                // Lazy stack formatting can invoke custom message/name getters.
                if (item instanceof Error) {
                    for (const key of ["name", "message"]) {
                        const d = Object.getOwnPropertyDescriptor(item, key);
                        result[key] = d && "value" in d ? visit(d.value, depth + 1) : "[Unavailable/accessor]";
                    }
                    result.stack = "[REDACTED]";
                }
                if (typeof Node === "function" && item instanceof Node) return "[DOM omitted]";
                // for-in permits early exit without allocating Object.keys for
                // every property. Reflection itself is not a hard time limit.
                for (const key in item) {
                    if (!Object.prototype.hasOwnProperty.call(item, key)) continue;
                    if (++count > 40 || remaining <= 0) { result["[Truncated]"] = true; break; }
                    const descriptor = Object.getOwnPropertyDescriptor(item, key);
                    if (item instanceof Error && ["name", "message", "stack"].includes(key)) continue;
                    result[fieldName(result, key)] = SENSITIVE.test(key) ? "[REDACTED]"
                        : descriptor && "value" in descriptor ? visit(descriptor.value, depth + 1) : "[Accessor omitted]";
                }
                return result;
            } catch (_) { return "[Unserializable]"; }
            finally { path.delete(item); }
        }
        try {
            if (typeof value === "string") return trim(redact(value), LIMITS.entry);
            return JSON.stringify(visit(value, 0));
        } catch (_) { return "[Unserializable]"; }
    }
    function scheduleFrame(callback) {
        if (state.destroyed) return;
        if (typeof requestAnimationFrame !== "function") { callback(); return; }
        const handle = requestAnimationFrame(() => {
            state.frames.delete(handle);
            if (!state.destroyed) callback();
        });
        state.frames.add(handle);
    }
    function trim(text, max) {
        text = String(text);
        return text.length > max ? `${text.slice(0, Math.max(0, max - 17))}[TRUNCATED]` : text;
    }
    function log(message, level = "INFO") {
        if (state.destroyed) return;
        const label = typeof level === "string" && /^(INFO|WARN|ERROR|DEBUG)$/i.test(level) ? level.toUpperCase() : "INFO";
        const timestamp = new Date().toISOString();
        const entry = trim(`[${timestamp}] [${label}] ${safeSerialize(message)}`, LIMITS.entry);
        const size = entry.length + 1;
        while (state.head < state.logs.length && state.length + size > LIMITS.buffer) {
            state.length -= state.logs[state.head].length + 1;
            state.logs[state.head++] = null; // Release pruned strings immediately.
        }
        if (state.head > 2048) { state.logs = state.logs.slice(state.head); state.head = 0; }
        state.logs.push(entry);
        state.length += size;
        queueRender();
    }
    const info = message => log(message, "INFO");
    const warn = message => log(message, "WARN");
    const error = message => log(message, "ERROR");
    function clear() {
        state.logs.length = 0;
        state.head = 0;
        state.length = 0;
        renderLogs();
    }
    function queueRender() {
        if (!state.logArea || !state.root || state.root.hidden || state.panelMode !== "logs") return;
        if (state.renderPending) return;
        state.renderPending = true;
        scheduleFrame(() => { state.renderPending = false; renderLogs(); });
    }
    function renderLogs() {
        if (state.destroyed || !state.root || state.root.hidden || !state.logArea || !state.logArea.isConnected || state.panelMode !== "logs") return;
        const subset = [];
        let chars = 0;
        for (let i = state.logs.length - 1; i >= state.head && subset.length < LIMITS.renderEntries; i--) {
            if (chars + state.logs[i].length + 1 > LIMITS.renderChars) break;
            subset.unshift(state.logs[i]); chars += state.logs[i].length + 1;
        }
        const skipped = state.logs.length - state.head - subset.length;
        state.logArea.textContent = (skipped ? `[${skipped} earlier entries retained for copying]\n` : "") + subset.join("\n");
        state.logArea.scrollTop = state.logArea.scrollHeight;
    }

    /* ---------- Clipboard (Tampermonkey, TornPDA, browser) ---------- */
    function copyFallback(text) {
        if (!document.body) return false;
        const input = document.createElement("textarea");
        const previousFocus = document.activeElement;
        const selection = typeof window.getSelection === "function" ? window.getSelection() : null;
        const ranges = [];
        if (selection) for (let i = 0; i < selection.rangeCount; i++) ranges.push(selection.getRangeAt(i).cloneRange());
        let caret = null;
        try { if (previousFocus && typeof previousFocus.selectionStart === "number") caret = [previousFocus.selectionStart, previousFocus.selectionEnd, previousFocus.selectionDirection]; } catch (_) {}
        markUI(input);
        input.value = text;
        input.readOnly = true;
        input.style.cssText = "position:fixed;left:0;top:0;width:1px;height:1px;opacity:0;z-index:-1";
        try {
            document.body.appendChild(input);
            input.focus();
            input.select();
            input.setSelectionRange(0, text.length);
            return Boolean(document.execCommand("copy"));
        } catch (_) { return false; }
        finally {
            input.remove();
            try { if (previousFocus && previousFocus.isConnected) previousFocus.focus({ preventScroll: true });
                if (caret) previousFocus.setSelectionRange(...caret);
                else if (selection) { selection.removeAllRanges(); ranges.forEach(range => selection.addRange(range)); } } catch (_) { /* Non-focusable element. */ }
        }
    }
    async function writeClipboard(text) {
        try {
            if (typeof GM_setClipboard === "function") {
                if (await Promise.resolve(GM_setClipboard(text, "text")) !== false) return true;
            }
        } catch (_) { /* Try modern manager. */ }
        try {
            if (typeof GM !== "undefined" && typeof GM.setClipboard === "function") {
                if (await GM.setClipboard(text, "text") !== false) return true;
            }
        } catch (_) { /* Try browser APIs. */ }
        try {
            if (typeof navigator !== "undefined" && navigator.clipboard && navigator.clipboard.writeText) {
                await navigator.clipboard.writeText(text);
                return true;
            }
        } catch (_) { /* Restricted WebView. */ }
        return copyFallback(text);
    }
    function showCopyResult(button, result) {
        if (state.destroyed || !button || !button.isConnected) return;
        let saved = state.statuses.get(button);
        if (saved) clearTimeout(saved.timer);
        else saved = { nodes: Array.from(button.childNodes), timer: null };
        button.textContent = result;
        // This timer is only UI feedback, never element discovery or polling.
        saved.timer = setTimeout(() => {
            button.replaceChildren(...saved.nodes);
            state.statuses.delete(button);
        }, 1300);
        state.statuses.set(button, saved);
    }
    async function copy(button = null) {
        if (!active()) return false;
        const text = state.logs.slice(state.head).join("\n");
        if (!text) { showCopyResult(button, "Empty"); return false; }
        const success = await writeClipboard(text);
        showCopyResult(button, success ? "Copied!" : "Failed");
        if (!success) warn("Clipboard unavailable. Open debugger to select and copy manually.");
        return success;
    }

    /* ---------- Safe DOM descriptions ---------- */
    function isElement(node) { return Boolean(node && node.nodeType === 1 && node.tagName); }
    function tag(node) { return isElement(node) ? redact(node.tagName.toLowerCase()) : "(none)"; }
    function safeToken(name) {
        return /^[\w-]+$/.test(name) && !SENSITIVE.test(name) && redact(name) === name;
    }
    function firstChildren(element) {
        const list = [];
        for (let child = element.firstElementChild; child && list.length < LIMITS.children; child = child.nextElementSibling) {
            if (!isOurUI(child)) list.push(child);
        }
        return list;
    }
    function describe(node) {
        if (!isElement(node) || isOurUI(node)) return "(none)";
        let text = tag(node);
        const nodeId = node.getAttribute("id");
        if (nodeId && safeToken(nodeId)) text += `#${trim(redact(nodeId), 50)}`;
        const classes = Array.from(node.classList || []).filter(name => safeToken(name)).slice(0, 3);
        if (classes.length) text += "." + classes.map(name => trim(redact(name), 48)).join(".");
        return trim(text, 180);
    }
    function selectorSegment(node) {
        if (!isElement(node)) return "";
        const nodeId = node.getAttribute("id");
        if (nodeId && /^[A-Za-z_][\w-]{0,60}$/.test(nodeId) && safeToken(nodeId)) {
            return `#${nodeId}`;
        }
        let part = tag(node);
        const classNames = Array.from(node.classList || [])
            .filter(name => /^[A-Za-z_][\w-]{0,45}$/.test(name) && safeToken(name))
            .slice(0, 2);
        part += classNames.map(name => `.${name}`).join("");
        if (node.parentElement) {
            const same = Array.from(node.parentElement.children).filter(sibling => sibling.tagName === node.tagName);
            if (same.length > 1) part += `:nth-of-type(${same.indexOf(node) + 1})`;
        }
        return part;
    }
    function makeSelector(element) {
        const segments = [];
        let current = element;
        for (let step = 0; step < LIMITS.parents && isElement(current); step++) {
            const segment = selectorSegment(current);
            segments.unshift(segment);
            if (segment.startsWith("#")) break;
            current = current.parentElement;
        }
        const selector = segments.join(" > ");
        if (selector.length > 500) return "(selector exceeds safe length)";
        if (redact(selector) !== selector) return "(selector omitted: possible credential)";
        return selector;
    }
    function safeAttributeText(element) {
        const result = [];
        if (!isElement(element)) return "";
        for (const attr of Array.from(element.attributes || [])) {
            if (!SAFE_ATTRIBUTES.has(attr.name) || SENSITIVE.test(attr.name)) continue;
            if (!attr.value.split(/\s+/).every(safeToken)) continue;
            if (attr.name !== "class" && /\s/.test(attr.value)) continue;
            result.push(`${attr.name}="${escapeHTML(trim(redact(attr.value), 90))}"`);
            if (result.length >= 8) break;
        }
        return result.length ? ` ${result.join(" ")}` : "";
    }
    function escapeHTML(value) {
        return String(value).replace(/[&<>"']/g, character => ({
            "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
        })[character]);
    }
    function structuralHTML(element) {
        let budget = LIMITS.nodes;
        const skip = /^(script|style|noscript|template|iframe|object|embed)$/i;
        function recurse(node, depth) {
            if (!isElement(node) || budget-- <= 0) return "";
            const name = tag(node);
            const open = `<${name}${safeAttributeText(node)}>`;
            if (skip.test(name)) return `${open}[contents omitted]</${name}>`;
            if (depth >= 2) return `${open}[descendants omitted]</${name}>`;
            const kids = firstChildren(node);
            const nested = kids.map(child => recurse(child, depth + 1)).join("\n");
            const note = node.children.length > LIMITS.children ? "\n[additional children omitted]" : "";
            return `${open}${nested ? `\n${nested}${note}\n` : "[text omitted]"}</${name}>`;
        }
        return trim(recurse(element, 0), LIMITS.html);
    }
    function reactRootHint(element) {
        let node = element;
        for (let i = 0; i < LIMITS.parents && isElement(node); i++, node = node.parentElement) {
            const candidateId = node.getAttribute("id") || "";
            if (/^(?:react-root|root|__next)$/i.test(candidateId) || node.hasAttribute("data-reactroot")) {
                return `${describe(node)} (heuristic only)`;
            }
        }
        return "Not detected (does not rule out React)";
    }
    function getInspectionReport() {
        const element = state.selected;
        if (!active() || !isElement(element) || !element.isConnected) return "No element selected.";
        const ancestors = [];
        let ancestor = element.parentElement;
        for (let i = 0; i < LIMITS.parents && isElement(ancestor); i++, ancestor = ancestor.parentElement) {
            ancestors.push(`  ${i + 1}. ${describe(ancestor)}`);
        }
        const children = firstChildren(element)
            .map((child, index) => `  ${index + 1}. ${describe(child)}`);
        const page = typeof location !== "undefined" && location.hostname === "www.torn.com"
            ? "www.torn.com" : "(origin omitted)";
        return trim([
            `DOM INSPECTION | ${redact(namespace)}`,
            `Time: ${new Date().toISOString()}`,
            `Page (path and query omitted): ${redact(page)}`,
            `Selected: ${describe(element)}`,
            `Connected: ${element.isConnected}`,
            `Selector (best effort): ${makeSelector(element)}`,
            `React container hint: ${reactRootHint(element)}`,
            `Parent chain:\n${ancestors.join("\n") || "  (none)"}`,
            `Immediate children (${element.children.length}):\n${children.join("\n") || "  (none)"}`,
            `Sibling context: previous=${describe(element.previousElementSibling)}, next=${describe(element.nextElementSibling)}`,
            `Structural preview (text nodes, form values, URLs and scripts omitted; review attributes before sharing):\n${structuralHTML(element)}`,
            `Recent observed mutations (${state.changeLog.length}):\n${state.changeLog.join("\n") || "  (none)"}`
        ].join("\n\n"), LIMITS.report);
    }

    /* ---------- On-demand DOM selection and mutation watch ---------- */
    function active() {
        return !state.destroyed && typeof document !== "undefined" && !document.hidden &&
            (typeof document.hasFocus !== "function" || document.hasFocus());
    }
    function markUI(node) { node.setAttribute("data-tw-debug-ui", ""); }
    function isOurUI(node) {
        return Boolean(isElement(node) && ((node.closest && node.closest("[data-tw-debug-ui]")) ||
            (state.root && state.root.contains(node)) || node === state.highlight));
    }
    function leavePage() {
        if (state.selected || state.picking || state.panelMode === "inspect") stopInspection();
    }
    function onVisibility() { if (!active()) leavePage(); }
    function ensureHighlight() {
        if (state.destroyed || !state.selected || !state.root || state.root.hidden || state.panelMode !== "inspect") return null;
        if (state.highlight && state.highlight.isConnected) return state.highlight;
        if (!document.body) return null;
        const node = document.createElement("div");
        markUI(node);
        node.setAttribute("aria-hidden", "true");
        node.style.cssText = "position:fixed;pointer-events:none;z-index:2147483646;border:2px solid #00dbff;box-shadow:0 0 0 1px #001e28;box-sizing:border-box;display:none";
        document.body.appendChild(node);
        state.highlight = node;
        return node;
    }
    function updateHighlight() {
        if (!active()) return;
        const marker = ensureHighlight();
        if (!marker) return;
        const node = state.selected;
        if (!isElement(node) || !node.isConnected || !state.root || state.root.hidden || state.panelMode !== "inspect") {
            marker.style.display = "none";
            return;
        }
        const rect = node.getBoundingClientRect();
        marker.style.display = "block";
        marker.style.top = `${rect.top}px`;
        marker.style.left = `${rect.left}px`;
        marker.style.width = `${rect.width}px`;
        marker.style.height = `${rect.height}px`;
    }
    function onViewportChanged() {
        if (state.destroyed || !state.selected || state.highlightPending || state.panelMode !== "inspect") return;
        state.highlightPending = true;
        scheduleFrame(() => {
            state.highlightPending = false;
            updateHighlight();
        });
    }
    function setViewportListeners(enable) {
        if (typeof window === "undefined" || enable === state.viewportListeners) return;
        state.viewportListeners = enable;
        const method = enable ? "addEventListener" : "removeEventListener";
        window[method]("blur", leavePage);
        window[method]("pagehide", leavePage);
        document[method]("visibilitychange", onVisibility);
        window[method]("scroll", onViewportChanged, true);
        window[method]("resize", onViewportChanged);
    }
    function removeHighlight() {
        if (state.highlight) { state.highlight.remove(); state.highlight = null; }
    }
    function updateInspector() {
        if (!state.inspectorText || !active() || state.panelMode !== "inspect") return;
        state.inspectorText.textContent = state.selected ? trim([
            `Selected: ${describe(state.selected)}`,
            `Parent: ${describe(state.selected.parentElement)}`,
            `Children: ${state.selected.children.length}`,
            `Selector: ${makeSelector(state.selected)}`,
            `Connected: ${state.selected.isConnected}`,
            `Watch: ${state.watching ? "ON" : "OFF"} | Changes: ${state.changeLog.length}`
        ].join("\n"), 1100) : "Tap Pick, then tap a Torn page element.\nNo page data is collected until inspection is used.";
        if (state.statusBar) state.statusBar.textContent = state.picking ? "PICK MODE: tap a page element or press Esc" : "Inspector idle";
        updateHighlight();
    }
    function suppressPickAction(event) {
        if (isOurUI(event.target)) return;
        event.stopImmediatePropagation();
        // Preserve the browser synthetic click needed for tap selection.
    }
    function onPickClick(event) {
        if (isOurUI(event.target)) return;
        // Capture before Torn/React click handlers so selecting a link does not navigate.
        event.preventDefault();
        event.stopImmediatePropagation();
        if (isElement(event.target)) inspectElement(event.target);
        stopPicker();
    }
    function onPickKey(event) {
        if (event.key === "Escape") {
            event.stopImmediatePropagation();
            event.preventDefault();
            stopPicker();
            updateInspector();
        }
    }
    function startPicker() {
        if (!active() || !state.root || !state.root.isConnected || state.root.hidden || state.picking) return;
        state.picking = true;
        document.addEventListener("click", onPickClick, true);
        ["pointerdown", "pointerup", "touchstart", "touchend", "mousedown", "mouseup"].forEach(type => document.addEventListener(type, suppressPickAction, { capture: true, passive: false }));
        document.addEventListener("keydown", onPickKey, true);
        updateInspector();
    }
    function stopPicker() {
        if (!state.picking) return;
        state.picking = false;
        document.removeEventListener("click", onPickClick, true);
        ["pointerdown", "pointerup", "touchstart", "touchend", "mousedown", "mouseup"].forEach(type => document.removeEventListener(type, suppressPickAction, true));
        document.removeEventListener("keydown", onPickKey, true);
        updateInspector();
    }
    function stopWatch() {
        if (state.observer) state.observer.disconnect();
        state.observer = null;
        state.watching = false;
        state.pendingMutations = 0;
        updateInspector();
    }
    function handleMutations(mutations) {
        if (!active()) { leavePage(); return; }
        if (!state.watching || !state.selected) return;
        const stamp = new Date().toISOString();
        let changed = 0;
        for (const mutation of mutations) {
            if (changed >= 8) break;
            if (isOurUI(mutation.target)) continue;
            if (mutation.type === "childList" &&
                Array.prototype.every.call(mutation.addedNodes, isOurUI) &&
                Array.prototype.every.call(mutation.removedNodes, isOurUI)) continue;
            const detail = mutation.type === "characterData" ? "text node changed (content omitted)" : mutation.type === "attributes"
                ? `attribute ${mutation.attributeName} on ${describe(mutation.target)}`
                : `childList (+${mutation.addedNodes.length}/-${mutation.removedNodes.length}) on ${describe(mutation.target)}`;
            state.changeLog.push(`[${stamp}] ${detail}`);
            changed++;
        }
        while (state.changeLog.length > LIMITS.mutations) state.changeLog.shift();
        if (changed) {
            state.pendingMutations += changed;
            if (!state.mutationLogPending) {
                state.mutationLogPending = true;
                scheduleFrame(() => {
                    state.mutationLogPending = false;
                    const count = state.pendingMutations;
                    state.pendingMutations = 0;
                    if (!active()) { leavePage(); return; }
                    if (count && state.watching) updateInspector();
                    if (count && state.watching) log(`DOM watch: ${count} sampled change(s) near ${describe(state.selected)}`, "DEBUG");
                });
            }
        }
        checkSelection();
    }
    function parentOf(node) {
        return node.parentNode || (node.nodeType === 11 ? node.host : null);
    }
    function checkSelection() {
        if (!state.selected) return;
        if (!active()) { leavePage(); return; }
        if (!state.selected.isConnected || isOurUI(state.selected)) {
            warn("DOM selection detached or replaced. Pick again.");
            stopInspection();
        } else if (state.ancestors.some((node, i) => node !==
            parentOf(i ? state.ancestors[i - 1] : state.selected))) {
            observeParents();
        }
    }
    function observeParents() {
        if (state.parentObserver) state.parentObserver.disconnect();
        state.ancestors = [];
        if (!state.selected || typeof MutationObserver === "undefined") return;
        state.parentObserver = new MutationObserver(records => {
            if (state.watching) handleMutations(records);
            else checkSelection();
        });
        for (let node = state.selected.parentNode; node; node = parentOf(node)) {
            state.ancestors.push(node);
            state.parentObserver.observe(node, { childList: true });
        }
    }
    function watchElement(element = state.selected) {
        if (!active() || !isElement(element) || isOurUI(element) || !element.isConnected || element === document.documentElement || element === document.body) {
            warn("DOM watch requires a specific element, not the document root/body.");
            return false;
        }
        if (typeof MutationObserver === "undefined") {
            warn("MutationObserver is unavailable in this WebView.");
            return false;
        }
        stopWatch();
        if (element !== state.selected && !inspectElement(element)) return false;
        state.changeLog.length = 0;
        // Observe the chosen subtree and direct child lists along its ancestor chain.
        state.observer = new MutationObserver(handleMutations);
        state.observer.observe(element, {
            attributes: true, childList: true, characterData: true, subtree: true,
            attributeFilter: ["class", "id", "role", "aria-expanded", "hidden", "disabled", "data-state"]
        });
        state.watching = true;
        info(`DOM watch enabled: ${describe(element)}`);
        updateInspector();
        return true;
    }
    function moveSelection(direction) {
        const selected = state.selected;
        if (!isElement(selected)) return;
        const next = direction === "parent" ? selected.parentElement : selected.firstElementChild;
        if (next && next !== document.body && next !== document.documentElement) inspectElement(next);
    }
    function inspectElement(element) {
        if (!active() || !isElement(element) || !element.isConnected || (element.ownerDocument && element.ownerDocument !== document) || isOurUI(element) || !ensureUI()) return false;
        if (state.watching && state.selected !== element) stopWatch();
        state.selected = element;
        observeParents();
        if (state.resizeObserver) state.resizeObserver.disconnect();
        if (typeof ResizeObserver === "function") {
            state.resizeObserver = new ResizeObserver(onViewportChanged);
            state.resizeObserver.observe(element);
        }
        state.changeLog.length = 0;
        showPanel("inspect");
        info(`DOM selected: ${describe(element)} | ${makeSelector(element)}`);
        return true;
    }
    function inspect() {
        if (!active() || !showPanel("inspect")) return false;
        startPicker();
        return true;
    }
    function stopInspection() {
        stopPicker();
        stopWatch();
        state.selected = null;
        if (state.parentObserver) state.parentObserver.disconnect();
        state.parentObserver = null;
        state.ancestors = [];
        if (state.resizeObserver) state.resizeObserver.disconnect();
        state.resizeObserver = null;
        state.changeLog.length = 0;
        removeHighlight();
        setViewportListeners(false);
        if (!state.destroyed && state.root && state.root.isConnected && !state.root.hidden) showPanel("logs");
        state.panelMode = "logs";
        if (state.inspectorText) state.inspectorText.textContent = "";
    }
    async function copyInspection(button = null) {
        if (state.destroyed) return false;
        if (!active() || !state.selected || !state.selected.isConnected) { showCopyResult(button, "No selection"); return false; }
        const result = await writeClipboard(getInspectionReport());
        showCopyResult(button, result ? "Copied!" : "Failed");
        return result;
    }

    /* ---------- Compact UI, created on first use ---------- */
    function createButton(text, label, handler) {
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = text;
        button.title = label;
        button.setAttribute("aria-label", label);
        button.className = `${id}-btn`;
        button.addEventListener("click", handler);
        state.controls.set(button, handler);
        return button;
    }
    function ensureStyles() {
        if (state.destroyed) return;
        if (state.style && state.style.isConnected) return;
        if (!document.head && !document.body) return;
        const style = document.createElement("style");
        markUI(style);
        style.id = `${id}-styles`;
        style.textContent = `
          @keyframes ${id}-reset {from{opacity:.7}to{opacity:1}}
          .${id}-flash{animation:${id}-reset 1.3s ease 1}
          #${id}{position:fixed;right:12px;bottom:12px;width:min(430px,calc(100vw - 24px));
            height:320px;max-height:70vh;display:flex;flex-direction:column;gap:8px;padding:10px;
            background:#191919;color:#e2ffe7;border:1px solid #46db85;border-radius:8px;
            box-shadow:0 6px 25px #0009;box-sizing:border-box;font:12px/1.45 monospace;
            z-index:2147483647;touch-action:manipulation}
          #${id}[hidden],#${id} [hidden]{display:none!important}
          #${id} button{font:11px/1.2 sans-serif;min-height:30px;cursor:pointer}
          #${id} .${id}-btn{border:1px solid #616161;border-radius:4px;background:#292929;
            color:#fff;padding:6px;touch-action:manipulation}
          #${id} .${id}-toolbar{display:flex;flex-wrap:wrap;align-items:center;gap:4px}
          #${id} .${id}-title{font-weight:bold;flex:1 1 120px;min-width:0;overflow:hidden;text-overflow:ellipsis}
          #${id} .${id}-body{flex:1;min-height:0;overflow:auto;white-space:pre-wrap;
            overflow-wrap:anywhere;user-select:text}
          #${id} .${id}-actions{display:flex;flex-wrap:wrap;gap:5px;margin-bottom:5px}
          #${id} .${id}-status{font-size:11px;color:#ace3fc}
          #${id} button:focus-visible{outline:2px solid #91dfff;outline-offset:2px}
          @media(max-width:480px){#${id}{right:8px;bottom:8px;width:calc(100vw - 16px);
            height:290px;font-size:11px}}
          @media(prefers-reduced-motion:reduce){.${id}-flash{animation:none}}
        `;
        (document.head || document.body).appendChild(style);
        state.style = style;
    }
    function ensureUI() {
        if (state.destroyed || typeof document === "undefined") return false;
        if (state.root && state.root.isConnected && state.observedBody === document.body) { ensureStyles(); return true; }
        if (state.root && !state.uiObserver && state.root.isConnected) { ensureStyles(); return true; }
        if (state.root) releasePanel();
        if (!document.body) return false;
        ensureStyles();
        const root = document.createElement("section");
        markUI(root);
        root.id = id;
        root.hidden = true;
        root.setAttribute("aria-label", `Debug console: ${namespace}`);
        const toolbar = document.createElement("div");
        toolbar.className = `${id}-toolbar`;
        const title = document.createElement("span");
        title.className = `${id}-title`;
        title.textContent = `🪲 ${namespace}`;
        toolbar.append(title,
            createButton("Copy", "Copy logs", function () { void copy(this); }),
            createButton("Clear", "Clear logs", clear),
            createButton("🔍", "Inspect Torn DOM element", inspect),
            createButton("Hide", "Hide debugger", () => toggleView()));
        const logArea = document.createElement("pre");
        logArea.className = `${id}-body`;
        logArea.style.margin = "0";
        const inspector = document.createElement("div");
        inspector.className = `${id}-body`;
        inspector.hidden = true;
        const actions = document.createElement("div");
        actions.className = `${id}-actions`;
        actions.append(
            createButton("Pick", "Pick element by tapping it", startPicker),
            createButton("↑ Parent", "Inspect parent element", () => moveSelection("parent")),
            createButton("↓ Child", "Inspect first child element", () => moveSelection("child")),
            createButton("Watch", "Watch selected element for DOM mutations", () => { watchElement(); }),
            createButton("Stop watch", "Stop recording changes", stopWatch),
            createButton("Copy DOM", "Copy sanitized DOM report", function () { void copyInspection(this); }),
            createButton("Exit", "Close inspector", stopInspection));
        const status = document.createElement("div");
        status.className = `${id}-status`;
        const details = document.createElement("pre");
        details.style.cssText = "white-space:pre-wrap;overflow-wrap:anywhere;margin:5px 0;font:inherit";
        inspector.append(actions, status, details);
        root.append(toolbar, logArea, inspector);
        document.body.appendChild(root);
        Object.assign(state, { root, logArea, inspector, inspectorText: details, statusBar: status });
        attachUIObserver();
        return true;
    }
    function releasePanel() {
        if (state.uiObserver) state.uiObserver.disconnect();
        state.uiObserver = state.observedBody = null;
        for (const [button, handler] of state.controls) {
            button.removeEventListener("click", handler);
            const saved = state.statuses.get(button);
            if (saved) {
                clearTimeout(saved.timer);
                button.replaceChildren(...saved.nodes);
                state.statuses.delete(button);
            }
        }
        state.controls.clear();
        stopInspection();
        if (state.root) state.root.remove();
        state.root = state.logArea = state.inspector = state.inspectorText = state.statusBar = null;
    }
    function attachUIObserver() {
        if (typeof MutationObserver === "undefined" || !document.body) return;
        if (state.uiObserver) state.uiObserver.disconnect();
        // Only direct children of body, not the constantly changing React subtree.
        state.uiObserver = new MutationObserver(() => {
            if (state.root && (!state.root.isConnected || state.observedBody !== document.body)) {
                releasePanel();
            }
        });
        state.uiObserver.observe(document.body, { childList: true });
        if (document.documentElement) state.uiObserver.observe(document.documentElement, { childList: true });
        state.observedBody = document.body;
    }
    function showPanel(panel) {
        if (!ensureUI()) return false;
        state.root.hidden = false;
        state.panelMode = panel;
        setViewportListeners(panel === "inspect");
        state.logArea.hidden = panel !== "logs";
        state.inspector.hidden = panel !== "inspect";
        if (panel === "logs") renderLogs();
        else updateInspector();
        return true;
    }
    function toggleView() {
        if (!ensureUI()) return false;
        if (!state.root.hidden) {
            // A hidden debugger must not keep an active DOM picker or watch.
            stopInspection();
            state.root.hidden = true;
            return false;
        }
        showPanel("logs");
        return true;
    }

    function destroy() {
        if (state.destroyed) return;
        state.destroyed = true;
        releasePanel();

        for (const handle of state.frames) {
            if (typeof cancelAnimationFrame === "function") cancelAnimationFrame(handle);
        }
        state.frames.clear();
        for (const [button, saved] of state.statuses) {
            clearTimeout(saved.timer);
            button.replaceChildren(...saved.nodes);
        }
        state.statuses.clear();
        if (state.style) state.style.remove();
        removeHighlight();
        state.root = state.logArea = state.inspector = state.inspectorText = state.statusBar = state.style = null;
        clear();
    }

    return Object.freeze({
        log, info, warn, error, copy, clear, toggleView,
        inspect, inspectElement, watchElement, stopInspection,
        getInspectionReport, copyInspection, destroy
    });
}


  // Start
  Core.init();

})(typeof GM_info!=='undefined'&&GM_info?.script?.name?GM_info:{script:{name:'MessageManager for Torn'}});
