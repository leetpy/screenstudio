const bank=[
  ['细胞膜有什么特点？','选择性通透','完全封闭'],
  ['哪种物质能直接通过脂双层？','氧气','葡萄糖'],
  ['葡萄糖通常借助什么跨膜？','转运蛋白','细胞壁'],
  ['细胞膜的基本骨架是？','磷脂双层','纤维素'],
  ['氧气顺浓度梯度穿膜属于？','简单扩散','主动运输'],
  ['二氧化碳穿膜需要载体吗？','不需要','必须有'],
  ['渗透现象涉及哪种溶剂分子？','水','蛋白质'],
  ['课堂观察用的是哪种材料？','洋葱表皮','番茄果肉'],
  ['高浓度盐水中洋葱细胞会怎样？','失水','吸水膨胀'],
  ['简单扩散是否直接消耗 ATP？','不消耗','消耗']
]
const explanations=[
  "膜上的脂质和蛋白质决定了哪些物质能够通过。",
  "氧气体积小且非极性，可以穿过膜的疏水内部。",
  "葡萄糖具有极性，需要转运蛋白协助。",
  "磷脂的疏水尾朝内，形成双层结构。",
  "氧气从高浓度一侧向低浓度一侧扩散。",
  "二氧化碳能直接穿过磷脂双层。",
  "渗透指水等溶剂通过半透膜的净移动。",
  "本节用洋葱表皮观察细胞在盐水中的变化。",
  "外液浓度较高，水分从细胞向外移动。",
  "简单扩散由浓度差驱动，无需直接消耗 ATP。"
]
const params=new URLSearchParams(location.search)
const size=[10,5,3][Number(params.get('size'))]||10
function indices(key){
  return [...new Set((params.get(key)||'').split(',').filter(x=>/^\d$/.test(x)).map(Number).filter(x=>x<size))]
}
const subset=indices('retry')
const deck=subset.length?subset:Array.from({length:size},(_,i)=>i)
const total=deck.length
