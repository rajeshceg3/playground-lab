/* Shared playground design contract v1. No user data, network calls or libraries.
   New worlds reuse the rig and semantic material slots, not literal subject colors. */
window.PlaygroundDesignSystem=Object.freeze({
  version:1, storageKey:'playground-color-mode-v1', defaultMode:'light', order:['light','dark','kids'],
  spacing:{phoneEdge:16,desktopEdge:28,controlGap:8,tapHeight:44,primaryHeight:56,badgeClearance:196,noticeMs:1200},
  performance:{pixelRatioCap:2,shadowMap:1024,steamParticles:50,geometrySegments:48,targetPhoneFPS:30,maxRuntimeBytes:750000,maxDrawCalls:110,maxTriangles:45000},
  presets:{ceramic:{roughness:.28,metalness:.02},steel:{roughness:.23,metalness:.72},wood:{roughness:.82,metalness:0},ice:{roughness:.12,metalness:.05,opacity:.82},cloth:{roughness:.95,metalness:0}},
  modes:{
    light:{name:'Light',icon:'☀',tokens:{'--cream':'#3d2b15','--cream-dim':'#695538','--amber':'#f0a63c','--amber-deep':'#b4762a','--kids-action-ink':'#241708','--kids-paper':'#f6e8cd','--page-top':'#fdf4e3','--page-mid':'#f6e8cd','--page-low':'#edd9b6'},materials:{ceramic:'#c79258',bench:'#ddc29b',edge:'#bc9568',cloth:'#9cae90',saucer:'#c9a16a',steam:'#a59580'},lighting:{sky:'#fff7eb',ground:'#b6b8ae',hemisphere:1.7,key:'#fff8ec',keyPower:1.8,fill:'#c2e5eb',fillPower:.9}},
    dark:{name:'Dark',icon:'☾',tokens:{'--cream':'#f9efdc','--cream-dim':'#c4d6dc','--amber':'#f7b85d','--amber-deep':'#aa6c2e','--kids-action-ink':'#342513','--page-top':'#203f59','--page-mid':'#162d43','--page-low':'#102235'},materials:{ceramic:'#e3a485',bench:'#405b6b',edge:'#2b4557',cloth:'#698e99',saucer:'#b99b69',steam:'#d6e7ef'},lighting:{sky:'#d4e9fa',ground:'#536b7e',hemisphere:1.55,key:'#ffe1b3',keyPower:1.75,fill:'#8bc9f3',fillPower:.85}},
    kids:{name:'Kids',icon:'✿',tokens:{'--cream':'#493328','--cream-dim':'#765d4a','--amber':'#a5422c','--amber-deep':'#6e3829','--kids-action-ink':'#fffaf0','--kids-paper':'#f7eedd','--page-top':'#f7eedd','--page-mid':'#f7eedd','--page-low':'#f3e6d0'},materials:{ceramic:'#e8735a',bench:'#e6bc8d',edge:'#bd7756',cloth:'#368c8b',saucer:'#4c9c9b',steam:'#a59580'},lighting:{sky:'#fff7eb',ground:'#b6b8ae',hemisphere:1.7,key:'#fff8ec',keyPower:1.8,fill:'#c2e5eb',fillPower:.9}}
  }
});
