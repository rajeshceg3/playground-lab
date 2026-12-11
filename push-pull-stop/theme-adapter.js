/* Local adapter. The frozen shared theme file is unchanged. */
export function bindPlaygroundTheme({scene,renderer,hemisphere,keyLight,fillLight,world,materials,refit}) {
  const notice=document.getElementById('themeNotice');
  const theme=window.LearningTheme;
  theme.bind(document.getElementById('btnTheme'),state=>{
    notice.hidden=state.storageAvailable;
    if(!state.storageAvailable)notice.textContent='Color changes work here. This browser is not saving them.';
    requestAnimationFrame(()=>refit?.());
  });
  return theme.bindScene({scene,renderer,hemisphere,key:keyLight,fill:fillLight,materials:{
    wood:[world.platform.material,materials.wood],
    leaf:world.grass.material,
    paper:[world.path.material,world.tower.children[2].material],
    ceramic:world.ball.material,
    amber:[world.ballStripe.material,world.flag.children[1].material,world.goal.children[0].material],
    brass:[materials.brass,world.rope.material],
    charcoal:materials.dark,
    red:world.tower.children[0].material,
    metal:world.tower.children[1].material
  },update(state){const motes=scene.getObjectByName('motes');if(motes)motes.material.opacity=state.mode==='light'?.1:.28;}});
}
