/* Local v2 adapter. The shared module is byte-identical across playgrounds. */
export function bindPlaygroundTheme({scene,renderer,hemisphere,keyLight,fillLight,world,materials,refit}){
  const theme=window.LearningTheme,button=document.getElementById('btnTheme'),notice=document.getElementById('themeNotice');
  theme.bind(button,state=>{
    const target=state.mode==='light'?'Dark':'Light';
    button.textContent=target;button.setAttribute('aria-label',`Switch to ${target} mode`);
    notice.hidden=state.storageAvailable;
    if(!state.storageAvailable)notice.textContent='Color changes work here. This browser is not saving them.';
    requestAnimationFrame(()=>refit?.());
  });
  return theme.bindScene({scene,renderer,hemisphere,key:keyLight,fill:fillLight,materials:{
    wood:[materials.wood,world.base.material],leaf:[world.hillGrass,...world.tufts.map(v=>v.material)],water:world.hillIce,
    ceramic:materials.cream,brass:materials.brass,amber:[materials.amber,world.hoop.children[0].material,...[world.spotRaise,world.spotMat,world.spotLow,world.spotHigh].map(v=>v.children[0].material)],
    charcoal:materials.dark,paper:world.matRough.material,metal:world.matShiny.material
  },update(state){const motes=scene.getObjectByName('motes');if(motes)motes.material.opacity=0;}});
}
