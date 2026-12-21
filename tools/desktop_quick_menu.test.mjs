import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {JSDOM} from 'jsdom';

const source = readFileSync(new URL('../src/cherrift_quick_menu.js', import.meta.url), 'utf8');

function fixture() {
  const dom = new JSDOM('<div class="crystal-topbar"></div><div id="resourceBarV082"><span>100</span></div><div id="menu"><button>Play</button></div><dialog id="existing"></dialog>', {runScripts:'outside-only'});
  const w = dom.window;
  const {document} = w;
  const calls = [];
  w.matchMedia = () => ({matches:true});
  w.HTMLElement.prototype.getClientRects = function () {return this.closest('[hidden],.hidden') ? [] : [{}];};
  w.HTMLDialogElement.prototype.showModal = function () {this.open = true;};
  w.HTMLDialogElement.prototype.close = function () {this.open = false;};
  w.UI = {
    save:{settings:{language:'en'}},
    open:route => calls.push(route),
    openWorldSelect:() => calls.push('native:worlds')
  };
  w.CHERRIFT_V082 = {openMenuTool:tool => calls.push('native:'+tool)};
  w.CHERRIFT_EVENT_HUB = {open:() => calls.push('native:events')};
  w.CHERRIFT_PREBETA = {open:route => {calls.push('native:'+route);return true;}};
  w.eval(source);
  document.querySelector('.crystal-topbar').innerHTML = w.CHERRIFT_QUICK_MENU.triggerMarkup();
  w.dispatchEvent(new w.Event('cherrift:runtime-clean-ready'));
  const $ = selector => document.querySelector(selector);
  return {w,$,calls,launcher:$('.crystal-topbar [data-qm-trigger]'),dialog:() => $('#cherriftQuickMenu'),close:() => w.close()};
}

test('click keeps the current screen in place and exposes all grouped destinations', () => {
  const f = fixture();
  try {
    f.launcher.click();
    assert.equal(f.dialog().open, true);
    assert.equal(f.launcher.getAttribute('aria-expanded'), 'true');
    assert.equal(f.dialog().querySelectorAll('section').length, 3);
    const routes = [...f.dialog().querySelectorAll('[data-qm-route]')].map(button => button.dataset.qmRoute);
    assert.equal(routes.length, 22);
    assert.equal(new Set(routes).size, routes.length);
    assert.equal(f.$('#menu').hidden, false);
    assert.deepEqual(f.calls, []);
  } finally {f.close();}
});

test('opening the drawer scrolls only its list, never the sliding dialog', () => {
  const f = fixture();
  try {
    const scrolls = [];
    f.w.HTMLElement.prototype.scrollIntoView = function (options) {
      scrolls.push([this.dataset.qmRoute, options?.container, options?.behavior]);
    };
    f.w.document.body.dataset.crScreen = 'settings';
    f.launcher.click();
    assert.deepEqual(scrolls, [['settings', 'nearest', 'instant']]);
    assert.equal(f.w.document.activeElement, f.$('[data-qm-close]'));
    const css = readFileSync(new URL('../assets/cherrift_quick_menu.css', import.meta.url), 'utf8');
    assert.match(css, /#cherriftQuickMenu\[open\]\s*\{[^}]*overflow:\s*clip\b/);
  } finally {f.close();}
});

test('Escape closes only the drawer, suppresses repeats and leaves later Escape handling to the active screen', () => {
  const f = fixture();
  try {
    let underlying = 0;
    f.w.addEventListener('keydown', event => {if (event.key === 'Escape') underlying++;}, true);
    const escape = type => f.w.document.activeElement.dispatchEvent(new f.w.KeyboardEvent(type,{key:'Escape',bubbles:true,cancelable:true}));
    escape('keydown');
    assert.equal(underlying, 1);
    assert.equal(f.dialog(), null);
    f.launcher.focus();
    f.launcher.click();
    f.$('[data-qm-close]').focus();
    escape('keydown');
    escape('keydown');
    assert.equal(f.dialog().open, false);
    assert.equal(f.launcher.getAttribute('aria-expanded'), 'false');
    assert.equal(f.w.document.activeElement, f.launcher);
    assert.equal(underlying, 1);
    escape('keyup');
    escape('keydown');
    assert.equal(underlying, 2);
    assert.deepEqual(f.calls, []);
  } finally {f.close();}
});

test('outside click is isolated and existing modals already own the screen', () => {
  const f = fixture();
  try {
    f.$('#existing').open = true;
    f.launcher.click();
    assert.equal(f.dialog(), null);
    f.$('#existing').close();
    f.$('#resourceBarV082 [data-qm-trigger]').click();
    assert.equal(f.dialog().open, true);
    f.dialog().dispatchEvent(new f.w.MouseEvent('pointerdown',{bubbles:true}));
    f.dialog().click();
    assert.equal(f.dialog().open, false);
    assert.deepEqual(f.calls, []);
  } finally {f.close();}
});

test('tiles delegate once to the proper native routes after closing the drawer', () => {
  const f = fixture();
  try {
    let legacyClicks = 0;
    f.w.addEventListener('click', event => {
      if (event.target.closest('dialog')) {
        legacyClicks++;
        event.stopImmediatePropagation();
      }
    }, true);
    for (const route of ['gear','worlds','eventHubPrebeta','mail','rankingPrebeta','settings']) {
      f.launcher.click();
      f.$('[data-qm-route="'+route+'"]').click();
      assert.equal(f.dialog().open, false);
    }
    assert.equal(legacyClicks, 0);
    assert.deepEqual(f.calls, ['gear','native:worlds','native:events','native:mail','native:rankingPrebeta','settings']);
  } finally {f.close();}
});

test('glass drawer uses CSS surfaces and retains all native icon images and route tiles',()=>{const css=readFileSync(new URL('../assets/cherrift_quick_menu.css',import.meta.url),'utf8');assert(!css.includes('--qm-frame'));assert(!css.includes('--qm-banner'));assert(!css.includes('--qm-tile'));assert.match(css,/\.qm-sheet\s*\{[\s\S]*?border-radius:24px/);assert.match(css,/grid-template-columns:repeat\(4,minmax\(0,1fr\)\)/);const f=fixture();try{f.launcher.click();const tiles=[...f.dialog().querySelectorAll('.qm-tile')];assert.equal(tiles.length,22);for(const tile of tiles)assert(tile.querySelector('img')?.getAttribute('src')?.endsWith('.webp'));assert.deepEqual(f.calls,[])}finally{f.close()}});

test('wheel on the pinned header scrolls only overflowing sections, preserving browser zoom',()=>{
  const f=fixture();
  try{
    f.launcher.click();
    const list=f.$('.qm-sections'),header=f.$('.qm-header');
    Object.defineProperties(list,{scrollHeight:{value:710},clientHeight:{value:560}});
    const wheel=ctrlKey=>header.dispatchEvent(new f.w.WheelEvent('wheel',{deltaY:52,ctrlKey,bubbles:true,cancelable:true}));
    assert.equal(wheel(false),false);
    assert.equal(list.scrollTop,52);
    assert.equal(wheel(true),true);
    assert.equal(list.scrollTop,52);
    assert.equal(f.$('#cherriftQuickMenu').scrollTop,0);
  }finally{f.close();}
});
