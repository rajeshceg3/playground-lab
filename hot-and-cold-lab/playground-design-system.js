/* Shared playground design contract v1. No user data, network calls or libraries.
   New worlds reuse the rig and semantic material slots, not literal subject colors. */
window.PlaygroundDesignSystem=Object.freeze({
  version:1, storageKey:'playground-color-mode-v1', defaultMode:'light', order:['light','dark','kids'],
  spacing:{phoneEdge:16,desktopEdge:28,controlGap:8,tapHeight:44,primaryHeight:56,badgeClearance:196,noticeMs:1200},
  performance:{pixelRatioCap:2,shadowMap:1024,steamParticles:50,geometrySegments:48,targetPhoneFPS:30,maxRuntimeBytes:750000,maxDrawCalls:110,maxTriangles:45000},
  presets:{ceramic:{roughness:.28,metalness:.02},steel:{roughness:.23,metalness:.72},wood:{roughness:.82,metalness:0},ice:{roughness:.12,metalness:.05,opacity:.82},cloth:{roughness:.95,metalness:0}},
  modes:{
    light:{name:'Light',icon:'☀',tokens:{'--cream':'#1d2f42','--cream-dim':'#465d73','--amber':'#f0a63c','--amber-deep':'#b4762a','--kids-action-ink':'#14202d','--kids-paper':'#e3eef8','--page-top':'#eef6fc','--page-mid':'#dcebf7','--page-low':'#c6dbec'},materials:{ceramic:'#4f86b8',bench:'#aebfd2',edge:'#8399b0',cloth:'#8db5ad',saucer:'#9fb1c6',steam:'#8197ab'},lighting:{sky:'#fff7eb',ground:'#b6b8ae',hemisphere:1.7,key:'#fff8ec',keyPower:1.8,fill:'#c2e5eb',fillPower:.9}},
    dark:{name:'Dark',icon:'☾',tokens:{'--cream':'#f9efdc','--cream-dim':'#c4d6dc','--amber':'#f7b85d','--amber-deep':'#aa6c2e','--kids-action-ink':'#342513','--page-top':'#203f59','--page-mid':'#162d43','--page-low':'#102235'},materials:{ceramic:'#e3a485',bench:'#405b6b',edge:'#2b4557',cloth:'#698e99',saucer:'#b99b69',steam:'#d6e7ef'},lighting:{sky:'#d4e9fa',ground:'#536b7e',hemisphere:1.55,key:'#ffe1b3',keyPower:1.75,fill:'#8bc9f3',fillPower:.85}},
    kids:{name:'Kids',icon:'✿',tokens:{'--cream':'#22364a','--cream-dim':'#4a6178','--amber':'#a5422c','--amber-deep':'#6e3829','--kids-action-ink':'#fffaf0','--kids-paper':'#e6f3fb','--page-top':'#e9f5fc','--page-mid':'#e9f5fc','--page-low':'#d4e8f6'},materials:{ceramic:'#e8735a',bench:'#a9d0e6',edge:'#6fa0c2',cloth:'#368c8b',saucer:'#4c9c9b',steam:'#8197ab'},lighting:{sky:'#fff7eb',ground:'#b6b8ae',hemisphere:1.7,key:'#fff8ec',keyPower:1.8,fill:'#c2e5eb',fillPower:.9}}
  }
});
