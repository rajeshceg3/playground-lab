/* Local v2 adapter. The frozen shared module is unchanged. */
export function bindPlaygroundTheme({scene,renderer,hemisphere,keyLight,fillLight,world,materials,refit}){
  const theme=window.LearningTheme,button=document.getElementById('btnTheme'),notice=document.getElementById('themeNotice');
  theme.bind(button,state=>{
    const target=state.mode==='light'?'Dark':'Light';button.textContent=target;button.setAttribute('aria-label',`Switch to ${target} mode`);
    notice.hidden=state.storageAvailable;if(!state.storageAvailable)notice.textContent='Color changes work here. This browser is not saving them.';
    requestAnimationFrame(()=>refit?.());
  });
  const itemMaterials=key=>{const found=[];world.items[key].traverse(o=>{if(o.isMesh)found.push(o.material);});return found;};
  return theme.bindScene({scene,renderer,hemisphere,key:keyLight,fill:fillLight,materials:{
    wood:[materials.wood,world.base.material,...itemMaterials('block'),...itemMaterials('cork')],
    stone:[...itemMaterials('rock'),...itemMaterials('stone')],
    ceramic:[materials.cream,...itemMaterials('hollowBall'),...itemMaterials('solidBall'),world.boat.children[0].material],
    water:[world.water.material,world.surf.material,world.glass],metal:[world.tank.children[0].material,world.rimMaterial],
    brass:materials.brass,amber:[materials.amber,world.raftSpot.material,world.boat.children[1].material],charcoal:materials.dark
  },update(state){
    const motes=scene.getObjectByName('motes');if(motes)motes.material.opacity=0;
    world.glass.opacity=state.mode==='light'?.10:.12;world.glass.depthWrite=false;
    world.water.material.opacity=.20;world.water.material.depthWrite=false;world.surf.material.opacity=.30;world.surf.material.depthWrite=false;
    world.items.hollowBall.material.roughness=.5;world.items.solidBall.material.roughness=.5;
  }});
}
