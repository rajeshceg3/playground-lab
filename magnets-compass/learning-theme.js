/* Learning playground themes v2.0.0. Same file in every app.
   Offline, no dependencies. The lesson owns its subject, geometry and layout. */
(function () {
  'use strict';
  const VERSION = '2.1.0';
  const STORAGE_KEY = 'learning-playground-theme-v2';
  const freeze = value => {
    Object.values(value).forEach(child => { if (child && typeof child === 'object' && !Object.isFrozen(child)) freeze(child); });
    return Object.freeze(value);
  };
  const modes = freeze({
    light: {
      name: 'Light',
      ui: { ink:'#22303a', muted:'#51636e', accent:'#0f7d8c', focus:'#167d91', surface:'#f2f7f9', edge:'#8fa5b0', top:'#eef4f6', middle:'#e4edf2', low:'#d2e0e8', action:'#12607a', actionInk:'#f4fbfb' },
      materials: { wood:'#3a4a56', stone:'#b8b4a7', metal:'#7d969e', ceramic:'#d29270', paper:'#e8eef0', copper:'#b97945', brass:'#d9a53c', charcoal:'#344450', water:'#4d9ca7', leaf:'#729665', red:'#d14b3c', blue:'#1e8a96', amber:'#c58a24' },
      lighting: { sky:'#fff8ec', ground:'#b4bec1', hemisphere:1.75, key:'#fff2d8', keyPower:2.0, fill:'#c5e5f1', fillPower:0.85, background:'#f6e9ce' }
    },
    dark: {
      name: 'Dark',
      ui: { ink:'#f9efdc', muted:'#c4d6dc', accent:'#f7b85d', focus:'#9edcea', surface:'#193449', edge:'#8ba6b5', top:'#203f59', middle:'#162d43', low:'#102235', action:'#eeb363', actionInk:'#26313a' },
      materials: { wood:'#a87c5b', stone:'#9aa7ab', metal:'#9eb5c0', ceramic:'#dcab85', paper:'#c9bca7', copper:'#d79b6a', brass:'#dfb65d', charcoal:'#21303b', water:'#3b8aa4', leaf:'#8ba878', red:'#e27d62', blue:'#78b7ca', amber:'#f0b957' },
      lighting: { sky:'#d9eaf6', ground:'#4a6474', hemisphere:1.45, key:'#ffe5bc', keyPower:1.8, fill:'#8cc6ee', fillPower:0.9, background:'#162d43' }
    }
  });
  let mode = 'light';
  let storageAvailable = true;
  try { const saved = localStorage.getItem(STORAGE_KEY); if (saved === 'light' || saved === 'dark') mode = saved; }
  catch (_) { storageAvailable = false; }
  const listeners = new Set();
  const root = document.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  function current() { return {mode, ...modes[mode], reducedMotion:reduced.matches, storageAvailable}; }
  function paint() {
    root.dataset.theme = mode;
    root.style.colorScheme = mode;
    const ui = modes[mode].ui;
    const aliases = {cream:'ink','cream-dim':'muted',amber:'accent','amber-deep':'accent','theme-ink':'ink','theme-muted':'muted','theme-focus':'focus','theme-surface':'surface','theme-edge':'edge','page-top':'top','page-mid':'middle','page-low':'low','theme-action':'action','theme-action-ink':'actionInk'};
    Object.entries(aliases).forEach(([name,key]) => root.style.setProperty('--'+name,ui[key]));
  }
  paint();
  function emit() { const value=current(); listeners.forEach(fn=>fn(value)); }
  function set(next, remember = true) {
    if (next !== 'light' && next !== 'dark') throw new TypeError('Unknown learning theme');
    mode = next;
    if (remember) { try { localStorage.setItem(STORAGE_KEY,mode); storageAvailable=true; } catch (_) { storageAvailable=false; } }
    paint(); emit();
    return storageAvailable;
  }
  function subscribe(fn) { if (typeof fn !== 'function') throw new TypeError('Theme listener must be a function'); listeners.add(fn); fn(current()); return ()=>listeners.delete(fn); }
  const bound = new WeakMap();
  function bind(button, onChange) {
    if (typeof button === 'string') button=document.querySelector(button);
    if (!button) throw new Error('Theme button is missing');
    if (bound.has(button)) throw new Error('Theme button was bound twice');
    button.type='button';
    button.classList.add('learning-theme-choice');
    const unlisten=subscribe(state=>{
      button.innerHTML=state.mode==='light'?'&#9790;':'&#9788;';
      button.setAttribute('aria-label','Color mode: '+state.name+'. Switch to '+(state.mode==='light'?'Dark':'Light'));
      button.title=state.storageAvailable ? 'Change color mode' : 'Change color mode. This browser is not saving the choice.';
      if (onChange) onChange(state);
    });
    const click=()=>set(mode==='light'?'dark':'light');
    button.addEventListener('click',click);
    const remove=()=>{unlisten();button.removeEventListener('click',click);bound.delete(button);};
    bound.set(button,remove);
    return remove;
  }
  function color(target, value) { if (target && typeof target.set === 'function') target.set(value); }
  function bindScene(rig) {
    return subscribe(state=>{
      const light=state.lighting;
      if (rig.hemisphere) { color(rig.hemisphere.color,light.sky);color(rig.hemisphere.groundColor,light.ground);rig.hemisphere.intensity=light.hemisphere; }
      if (rig.key) { color(rig.key.color,light.key);rig.key.intensity=light.keyPower; }
      if (rig.fill) { color(rig.fill.color,light.fill);rig.fill.intensity=light.fillPower; }
      if (rig.scene && rig.scene.fog) color(rig.scene.fog.color,light.background);
      if (rig.scene && rig.scene.background && rig.background !== false) color(rig.scene.background,light.background);
      if (rig.renderer && rig.transparent !== false) rig.renderer.setClearColor(light.background,0);
      Object.entries(rig.materials || {}).forEach(([role,items])=>{
        const value=state.materials[role];
        if (!value) throw new Error('Unknown semantic material role: '+role);
        (Array.isArray(items)?items:[items]).forEach(material=>{ if(material)color(material.color,value); });
      });
      if (rig.update) rig.update(state);
    });
  }
  const style=document.createElement('style');
  style.id='learning-theme-controls';
  style.textContent='.learning-theme-choice{box-sizing:border-box;min-width:64px;min-height:44px;padding:0 12px;border:1px solid var(--theme-edge);border-radius:999px;background:var(--theme-surface);color:var(--theme-ink);font-family:inherit;font-size:14px;font-weight:600;line-height:1.2;letter-spacing:0;cursor:pointer;touch-action:manipulation}.learning-theme-choice:focus-visible{outline:3px solid var(--theme-focus);outline-offset:3px}.learning-theme-choice:active{transform:translateY(1px)}@media(prefers-reduced-motion:reduce){.learning-theme-choice{transition:none!important;animation:none!important;transform:none!important}}';
  document.head.appendChild(style);
  reduced.addEventListener('change',emit);
  window.LearningTheme=Object.freeze({version:VERSION,storageKey:STORAGE_KEY,defaultMode:'light',modes,get mode(){return mode;},get storageAvailable(){return storageAvailable;},get systemHint(){return matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';},set,subscribe,bind,bindScene});
})();
