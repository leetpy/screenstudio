const bottomBars = {
  stretch: {
    name:'伸缩标签', en:'Expanding label', accent:'#6034b4',
    hint:'选中项横向伸展显示文字，其余标签同步收窄。', help:'The active pill expands to reveal its label.',
    motion:'标签伸展 240–360ms，文字延迟淡入',
    css:`
      button{border-radius:36px;flex:1 1 0;transition:flex-grow var(--time) var(--out),background .18s}
      .on{flex-grow:2.1;color:var(--accent);background:color-mix(in srgb,var(--accent) 14%,transparent)}
      i{flex:none;width:30px}
      span{display:block;max-width:0;white-space:nowrap;overflow:hidden;opacity:0}
      .on span{max-width:calc(100% - 32px);text-overflow:ellipsis;opacity:1;transition:opacity .16s .1s}
    `
  },
  island: {
    name:'浮岛上位', en:'Rising island', accent:'#076856',
    hint:'选中的图标从底栏升起，浮在独立圆岛上。', help:'The selected icon rises onto a separate island.',
    motion:'圆岛上移 32px，标签在升起后出现',
    css:`
      nav{background:none;box-shadow:none}
      nav:before{content:'';position:absolute;inset:0;background:var(--surface);border-radius:inherit;mask:radial-gradient(circle 29px at var(--x) 2px,transparent 98%,black)}
      i{border-radius:50%;transition:translate var(--time) var(--spring,cubic-bezier(.34,1.56,.64,1)),background .16s}
      .on i{translate:0 -32px;background:var(--accent);color:var(--paper);box-shadow:0 7px 14px #142a4225}
      span{display:block;position:absolute;bottom:2px;opacity:0}
      .on span{opacity:1;transition:opacity .14s .12s}
    `
  },
  spring: {
    darkAccent:'#ff9069', radius:18, name:'弹线落点', en:'Elastic landing', accent:'#d44220',
    hint:'点击不同入口，观察弹线蓄力、圆点起跳和落点回弹。', help:'Tap a tab to load the string, launch the ball and watch it settle.',
    motion:'SVG 贝塞尔弹线，蓄力 60ms，抛物线飞行 180–300ms，落地阻尼回弹 220ms。跳高随距离从 12px 增至 18px。',
    css:`
      nav{height:80px;align-items:flex-start}
      nav button{height:58px}
      .string{position:absolute;bottom:0;width:100%;height:32px;overflow:visible;pointer-events:none}
      .string path{stroke:var(--highlight);stroke-opacity:.64;stroke-width:1.8;stroke-linecap:round;fill:none}
      .dot{bottom:12px;width:8px;height:8px;border-radius:50%;background:var(--highlight);box-shadow:0 0 0 1px var(--surface)}
      .landed{color:var(--highlight)}
      .landed i{translate:0 -4px}
      nav i{transition:translate min(160ms,var(--time)) var(--out)}
    `
  },
  lens: {
    name:'磨砂透镜', en:'Frosted lens', accent:'#292253',
    hint:'拖动透镜预览相邻选项，松手吸附，也可以点击。', help:'Drag the lens to preview a tab and release to snap, or tap.',
    motion:'拖动实时跟随，释放吸附，透镜内图标放大至 1.2 倍',
    css:`
      nav{background:color-mix(in srgb,var(--surface) 44%,transparent);backdrop-filter:blur(18px);box-shadow:inset 0 1px 1px #fff9,0 15px 30px #42145138}
      .track{width:var(--cell);height:52px;border-radius:32px;background:linear-gradient(145deg,var(--surface),transparent);backdrop-filter:blur(8px) saturate(2);box-shadow:inset 0 1px 2px #fffd,inset 0 -2px 3px #fffa,0 3px 9px #46299830}
      button{color:var(--text)}
    `
  },
  flip: {
    radius:14, name:'翻页选中', en:'Page turn', accent:'#873624',
    hint:'点击标签，卡页翻转，显示选中图标和名称。', help:'Each tab turns down from its top edge to reveal a new face.',
    motion:'固定底页，前页绕顶部 X 轴翻下 96°，240–360ms',
    css:`
      button{perspective:380px}
      i{position:relative;width:90%;height:54px;border-radius:8px;background:color-mix(in srgb,var(--text) 7%,var(--surface));box-shadow:inset 0 3px #80808030}
      .face{position:absolute;inset:0;display:grid;justify-items:center;align-content:center;gap:3px;background:linear-gradient(#0003,transparent 24%),var(--accent);color:var(--paper);border-radius:8px;transform-origin:top;transform:rotateX(-96deg);backface-visibility:hidden;font-style:normal;transition:transform var(--time) var(--out),box-shadow var(--time)}
      .on .face{transform:rotateX(0);box-shadow:0 4px 7px #0002}
    `
  },
  orbit: {
    name:'环轨居中', en:'Orbital center', accent:'#b9ffdd',
    hint:'点击或左右滑动，让选项沿弧线轮换到中心光环。', help:'Swipe or tap to move tabs along an arc to the central ring.',
    motion:'沿环轨就近换位，中心抬升 26px，边缘循环淡出',
    css:`
      button{position:absolute;width:var(--cell);left:0}
      .track{width:52px;height:52px;border:1px solid var(--accent);border-radius:50%;margin-top:-52px;box-shadow:0 0 0 5px var(--surface);background:color-mix(in srgb,var(--accent) 12%,var(--surface))}
      .track:before{content:'';position:absolute;inset:-6px;border:1px solid color-mix(in srgb,var(--accent) 40%,transparent);border-radius:50%}
    `
  },
  bookmark: {
    radius:13, name:'抽屉书签', en:'Bookmark drawer', accent:'#a52249',
    hint:'书签从槽口抽出，露出名称，上一枚同步收回。', help:'A ribbon slides out of its slot to reveal the tab name.',
    motion:'书签沿槽口滑出 86px，文字保持原比例',
    css:`
      button{clip-path:inset(0 0 -36px);align-items:flex-start}
      button:before{content:'';position:absolute;top:0;height:4px;width:84%;border-radius:4px;background:#aa768c66}
      i{margin-top:4px;z-index:1}
      span{display:grid;place-items:center;position:absolute;top:1px;height:86px;width:87%;padding-top:28px;clip-path:polygon(0 0,100% 0,100% 100%,50% 86%,0 100%);background:var(--accent);color:transparent;translate:0 -100%;transition:translate var(--time) var(--out)}
      .on span{translate:0;color:var(--paper);transition:translate var(--time) var(--out),color .12s .14s}
      .on i{translate:0 -5px;color:var(--paper);transition:color .12s .06s,translate var(--time)}
    `
  },
  spotlight: {
    radius:18, name:'聚光追踪', en:'Spotlight tracker', accent:'#ffe499',
    hint:'移动指针或滑动预览光束，点击或松手确认。', help:'Hover or slide to aim the beam. Click or release to select.',
    motion:'灯带追踪 240–360ms，图标上移 4px',
    css:`
      nav{background:#29292e;box-shadow:inset 0 1px #ffffff20,0 12px 28px #0005;touch-action:none}
      button{color:#a5a5ac}
      .track{top:0;width:34px;height:3px;border-radius:3px;background:#fff1be;box-shadow:0 2px 12px #ffd767}
      .track:after{content:'';position:absolute;left:-23px;top:2px;width:80px;height:62px;clip-path:polygon(29% 0,71% 0,100% 100%,0 100%);background:linear-gradient(#ffdf8466,transparent)}
      .on i{translate:0 -4px;filter:drop-shadow(0 0 5px #ffc65777)}
    `
  },
  split: {
    name:'双岛开合', en:'Twin islands', accent:'#1446bd',
    hint:'选中项独立成岛，其余入口左右分组，间隙随选项移动。', help:'The bar splits around the selected tab and joins behind it.',
    motion:'双侧圆岛随滑块联动，按位移调整间隙，240–360ms',
    css:`
      nav{background:none;box-shadow:none}
      .left,.right{position:absolute;height:58px;border-radius:inherit;background:var(--surface);box-shadow:0 8px 14px #1f428c18}
      .left{left:0;width:max(0px,calc(var(--x) - var(--cell)/2 - var(--gap)))}
      .right{right:0;width:max(0px,calc(100% - var(--x) - var(--cell)/2 - var(--gap)))}
      .track{width:var(--cell);height:58px;background:var(--accent);border-radius:inherit;box-shadow:0 6px 14px #1446bd35}
    `
  },
  ink: {
    name:'墨滴相连', en:'Ink fusion', accent:'#202b22',
    hint:'点击不同入口，两滴墨在移动中拉出连接，再融合成一滴。', help:'Two ink drops stretch apart and merge at the destination.',
    motion:'两滴错速运动，液桥拉伸后断开并融合，最长 450ms',
    css:`
      .pool{position:absolute;inset:0;display:flex;align-items:center;filter:url(#goo);pointer-events:none}
      .track,.dot,.bridge{background:var(--accent);border-radius:50%}
      .track,.dot{width:48px;height:48px}
      .bridge{position:absolute;height:12px;border-radius:10px}
    `
  }
};

// Each example runs in its own shadow root and can also run offline.
const items = [
  ...Object.entries(bottomBars).map(([id,v])=>[
    id,v.name,v.en,0,[5,3],v.hint,v.help,'App 底部导航','App 底部导航 底栏 标签栏 tabbar bottom navigation',v.motion,renderBottomBar
  ]),
  ['dock','流体收缩导航栏','Adaptive dock',0,[0,1],'在预览内向下滚动收起，向上滚动展开。也可点击当前导航项切换。','Scroll down to collapse, up to expand, or tap the active tab to toggle.',
    '内容流、商城底部导航', '底栏 tabbar bottom navigation scroll', '宽度 300ms，透明度 180ms，滚动阈值 8px', renderDock],
  ['tabs','胶囊多任务切换器','Workspace switcher',0,[1,2],'点击胶囊打开任务，点卡片切换，点 × 关闭，可撤销。','Open the pill to switch or close a workspace. Undo to restore it.',
    '多文档工作台、浏览器', '多标签 任务切换 tab switcher', '入场 250ms，位移 10px', renderTabs],
  ['route','空间连续导航','Persistent navigation',0,[0,3],'进入文章再返回，观察固定的工具栏。点击星标收藏。','Open the story and go back. The toolbar stays put. Star to save.',
    '文章列表与详情页', '页面切换 共享工具栏 toolbar', '内容横移 35%，300ms，图标淡入淡出 200ms', renderRoute],
  ['sources','上下文选择面板','Source picker',1,[2,4],'点击调节按钮，多选资料后确认，或取消本次更改。','Use the sliders to select sources, then apply or cancel.',
    'AI 对话资料选择与筛选', '多选 底部抽屉 bottom sheet filter', '入场 250ms，位移 10px', renderSources],
  ['bloom','花瓣快捷菜单','Bloom menu',1,[3,4],'点击加号展开，或按住加号拖向工具后松开。','Click + or drag from it and release over a tool.',
    '创作工具和快捷发布', '扇形 径向 菜单 radial fan menu', '展开 300ms，透明度 200ms，拖动阈值 29px', renderBloom],
  ['stats','立体数据卡片','Listening cards',2,[0,3],'点击翻面查看数据，用左右箭头切换卡片。','Flip the card for details. Use the arrows to browse.',
    '年度报告与成就展示', '翻转 翻牌 3D flip card', '翻转 180°，300ms，切换 250ms', renderStats],
];
const categories = ['导航','操作','数据展示'];
const categoriesEn = ['Navigation','Actions','Data'];
const tagNames = ['转场','胶囊','面板','动效','工具','底部导航'];
const tagNamesEn = ['Transition','Pill','Panel','Motion','Tools','Bottom navigation'];

function navigationSpec(id) {
  const v=bottomBars[id];
  const rules={
    stretch:'选中项与普通项的宽度权重为 2.1:1。仅选中项显示文字，先扩展再淡入，取消时先隐藏文字。',
    island:'选中图标置于 44px 圆岛，向上移 32px。底座留出半径 29px 的凹槽，名称在圆岛下方出现。',
    spring:'连续弹线距底边 16px，线宽 1.8px，圆点直径 8px。两端固定，落点两侧以贝塞尔曲线平滑连接。空中改向从当前位置继续，不重复蓄力。',
    lens:'透镜宽度与单项相同，高 52px。拖动时跟随指针，镜下图标逐渐放大。释放时吸附到最近入口，取消时还原。',
    flip:'保留固定图标底页，上层卡片高 54px，以上边缘为轴翻下。翻至侧面时仍能辨认底页图标。',
    orbit:'52px 圆环固定在中心。按最短路径循环换位，图标沿弧线升降，越过边缘时淡出再从另一端出现。滑动结束只提交一次。',
    bookmark:'顶部开槽，书签宽为单项的 87%，从槽内滑出，底端为 V 形。保持文字原始比例，预留下方伸出空间。',
    spotlight:'34×3px 灯带沿顶边移动，光束向下展开至 80px。指针悬停只预览，离开后恢复选中态。',
    split:'选中岛高度 58px，两侧剩余入口各自组成圆角岛，间距随移动由 7px 收至 2px 后恢复。首尾不保留空岛。',
    ink:'直径 48px 的主墨滴与滞后墨滴通过液桥连接。随距离拉伸、断开、融合，按实际覆盖位置调整图标对比度。'
  };
  return {
    scope:'只实现底部导航，复用宿主页面、图标和路由，不添加示例页面、装饰背景、设备外框或配置面板。',
    layout:{width:'92%，最大 410px',height:id==='spring'?80:68,radius:v.radius??34,
      tabs:id==='orbit'?[3,5]:[3,4,5],icon:23,iconStroke:1.8,label:11,unit:'px',placement:'靠底居中，避开系统安全区'},
    accent:v.accent,structure:rules[id],interaction:v.hint,motion:v.motion,
    states:'每次仅选中一项，区分预览与确认。与现有路由同步，连续操作从当前视觉位置衔接。',
    accessibility:'入口保留可读名称和选中语义，触控目标至少 44×44px。支持键盘切换和系统减少动态效果设置。'
  };
}

// Serializable view of the same registry used for gallery previews.
export const uiComponents = items.map(([id,name,nameEn,cat,tags,interaction,interactionEn,usage,keywords,motion]) => ({
  id,name,nameEn,platforms:bottomBars[id]?['mobile']:['mobile','web'],category:categories[cat],categoryEn:categoriesEn[cat],
  tags:tags.map(i=>tagNames[i]),tagsEn:tags.map(i=>tagNamesEn[i]),
  interaction,interactionEn,usage,keywords,motion,
  ...(bottomBars[id]?{designSpec:navigationSpec(id)}:{})
}));

export function componentHtml(id,platform='mobile',lang='zh',options={}) {
  const item=items.find(row=>row[0]===id);
  if(!item || (bottomBars[id] && platform!=='mobile')) throw new Error('Unknown component');
  const en=lang==='en';
  const bar=bottomBars[id];
  const script=bar
    ? `(${renderBottomBar})(document.querySelector('main'),"${id}",${JSON.stringify(bar)},${en},false,${JSON.stringify(options).replaceAll('<','\\u003c')})`
    : `(${mount})(document.querySelector('main'),"${id}",${platform==='web'},${en},false,${item.at(-1)})`;
  return `<!doctype html><html lang="${en?'en':'zh-CN'}"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>${item[en?2:1]}</title>
<body style="margin:0"><main style="${bar?'position:fixed;bottom:env(safe-area-inset-bottom);width:100%;height:144px':'height:100dvh'}"></main>
<script>${script}</script></body></html>`;
}

let web=false, category=-1, tag=-1, selected=null, scroll=0;
export function renderComponents(en) {
  const section=document.querySelector('#components'), bar=document.querySelector('#componentBar');
  const t=(zh,english)=>en?english:zh;
  const cats=t(categories,categoriesEn);
  const tags=t(tagNames,tagNamesEn);
  const draw=()=>renderComponents(en);
  function filters(labels,value,change){
    const row=document.createElement('div');
    row.className='mcats';
    labels.forEach((label,i)=>{
      const b=document.createElement('button');
      b.className='mcat'+(i===value?' is-on':'');
      b.setAttribute('aria-pressed',i===value);
      b.textContent=label;
      b.onclick=()=>{change(i);draw()};
      row.append(b);
    });
    return row;
  }
  bar.innerHTML='<h2 class="top-mod-title">'+t('组件','Components')+'</h2><span class="top-mod-sep"></span>';
  bar.append(filters([t('移动端','Mobile'),t('Web 端','Web')],+web,i=>{web=!!i;if(web){if(tag===5)tag=-1;if(selected&&bottomBars[selected[0]])selected=null}}));
  section.replaceChildren();
  const stage=document.querySelector('#stage');
  const name=item=>item[en?2:1];
  const meta=item=>[cats[item[3]],...item[4].map(i=>tags[i])].join('  ·  ');
  function preview(parent,item,small){
    const host=document.createElement('div');
    const bar=bottomBars[item[0]];
    host.className='cx-stage'+(web?' web':'')+(bar?' cx-bar':'');
    host.inert=small;
    parent.append(host);
    if(bar) renderBottomBar(host,item[0],bar,en,small);
    else mount(host,item[0],web,en,small,item.at(-1));
  }
  if(selected){
    const item=selected;
    section.innerHTML=`<div class="cx-head"><button class="back-btn">← ${t('全部组件','Library')}</button>
      <strong>${name(item)}</strong><span>${meta(item)}</span><button class="apply-btn">${t('下载 HTML','Download HTML')}</button></div>
      <p>${item[en?6:5]}</p>`;
    section.querySelector('.back-btn').onclick=()=>{
      selected=null;draw();stage.scrollTop=scroll;
      section.querySelector('#cx-'+item[0]).focus({preventScroll:true});
    };
    section.querySelector('.apply-btn').onclick=()=>{
      const html=componentHtml(item[0],web?'web':'mobile',en?'en':'zh');
      const a=document.createElement('a');
      a.href=URL.createObjectURL(new Blob([html],{type:'text/html'}));
      a.download=item[0]+(web?'-web':'-mobile')+'.html';
      a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000);
    };
    preview(section,item,false);
    return;
  }
  const all=t('全部','All');
  section.append(filters([all,...cats],category+1,i=>{category=i-1;tag=-1}));
  const subset=items.filter(x=>(!web||!bottomBars[x[0]])&&(category<0||x[3]===category));
  const available=tags.map((_,i)=>i).filter(i=>subset.some(x=>x[4].includes(i)));
  section.append(filters([t('全部标签','All tags'),...available.map(i=>'# '+tags[i])],available.indexOf(tag)+1,i=>tag=available[i-1]??-1));
  const grid=document.createElement('div');
  grid.className='cx-grid';section.append(grid);
  for(const item of subset.filter(x=>tag<0||x[4].includes(tag))){
    const card=document.createElement('button');
    card.className='cx-card';card.id='cx-'+item[0];
    preview(card,item,true);
    card.insertAdjacentHTML('beforeend',`<strong>${name(item)}</strong><span>${meta(item)}</span>`);
    card.onclick=()=>{scroll=stage.scrollTop;selected=item;draw();stage.scrollTop=0;section.querySelector('.back-btn').focus()};
    grid.append(card);
  }
}

function mount(host,id,web,en,small,render){
  const root=host.attachShadow({mode:'open'});
  const t=(a,b)=>en?b:a;
  const bg={
    dock:'radial-gradient(ellipse at 15% 95%,#ffe4a3,transparent 55%),linear-gradient(150deg,#617bce,#dda1ba 70%,#fb9168)',
    tabs:'#c9d7fb',route:'#d9e1d4',sources:'#f1dfce',bloom:'radial-gradient(ellipse at bottom,#57448d,#181630 75%)',stats:'#252329'
  };
  root.innerHTML=`<style>
  :host{display:grid;grid-template: minmax(0,1fr) / minmax(0,1fr);place-items:center;overflow:hidden;background:${bg[id]};container-type:size;color:#20212b;font:14px system-ui}
  *{box-sizing:border-box}button,input{font:inherit;color:inherit}button{border:0;background:none;cursor:pointer;padding:0;transition:transform .18s var(--ease,ease-out)}
  button:active{transform:scale(.95)}button:focus-visible{outline:3px solid #408aff}
  .scene{position:relative;width:${web?560:328}px;height:282px;display:grid;place-items:center}
  .box{background:#fff;border-radius:22px;padding:16px;width:94%;box-shadow:0 16px 36px -14px #20253840}
  .row{display:flex;align-items:center;gap:9px}.between{justify-content:space-between}
  .round{display:grid;place-items:center;width:44px;height:44px;border-radius:50%;font-size:22px;background:#f1f2f6}
  .pill{padding:11px 18px;border-radius:30px;background:#20212b;color:white;font-weight:600}
  .enter{animation:enter .25s var(--ease,ease-out)}@keyframes enter{from{opacity:0;translate:0 10px}}
  .pop{transition:translate .3s var(--ease,ease-out),opacity .2s,rotate .3s var(--ease,ease-out)}
  @media(prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}
  </style><div class="scene"></div>`;
  const scene=root.querySelector('.scene');
  const $=s=>scene.querySelector(s);
  const fit=()=>scene.style.transform='scale('+Math.min(host.clientWidth/scene.offsetWidth,host.clientHeight/282,small?1:1.25)+')';
  new ResizeObserver(fit).observe(host);
  const paths={
    home:'M3 10L12 3l9 7v11h-7v-7h-4v7H3Z',search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6',
    star:'M12 2l3 7 7 .5-5.5 5 1.5 7-6-4-6 4 1.5-7-5.5-5L9 9Z',grid:'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
    sliders:'M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0M17 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
    photo:'M3 4h18v16H3zM3 16l6-6 6 6 3-3 3 3',pen:'M4 16L17 3l4 4L8 20l-5 1zM14 6l4 4',plus:'M4 12h16M12 4v16'
  };
  const icon=k=>`<svg width="21" height="21" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.8" viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[k]}"/></svg>`;
  render({scene,$,icon,t,web,small});
}

function renderDock({scene,$,icon,t,small}){
    const labels=t(['首页','探索','收藏','搜索'],['Home','Explore','Saved','Search']);
    scene.innerHTML=`<style>
    ${small?'':'.scene{width:100%;height:100%;transform:none!important}'}
    article{width:100%;height:100%;position:absolute;inset:0;overflow:auto;scrollbar-width:none;overscroll-behavior:contain;color:white;padding:18px 5% 92px}
    article div{height:128px;padding:17px;margin-bottom:12px;background:#30204e30;border:1px solid #fff4;border-radius:22px;font:bold 28px Georgia}
    nav{position:absolute;bottom:20px;width:90%;max-width:560px;pointer-events:none}
    nav>div,nav>button.round{pointer-events:auto;background:#ffffffda;backdrop-filter:blur(14px);padding:6px;border:1px solid white;box-shadow:0 8px 20px #391e4933}
    nav>div{position:relative;width:calc(100% - 70px);height:58px;border-radius:40px;transition:width .3s var(--ease,ease-out)}
    nav>button.round{width:58px;height:58px}
    nav div button{position:absolute;left:var(--pos);translate:-50% 0;top:6px;height:44px;width:33%;min-width:44px;border-radius:30px;display:grid;place-items:center;font-size:10px;transition:left .3s var(--ease,ease-out),width .3s var(--ease,ease-out),opacity .18s,background .18s}
    nav div button span{transition:opacity .18s}
    nav svg{transition:translate .3s var(--ease,ease-out)}
    nav .active{background:#20212b;color:white;z-index:1}
    nav.mini div{width:58px}
    nav.mini div button{left:50%;width:44px}
    nav.mini div button:not(.active),nav.mini span{opacity:0;pointer-events:none}
    nav.mini div svg{translate:0 9px}
    </style><article tabindex="0"></article><nav class="row between"><div class="row"></div></nav>`;
    const feed=$('article'),nav=$('nav');
    let active=0,last=0;
    function collapse(value){
      nav.classList.toggle('mini',value);
      nav.querySelectorAll('div button').forEach((b,i)=>{
        b.inert=value&&i!==active;
        if(i===active)b.setAttribute('aria-expanded',!value);
        else b.removeAttribute('aria-expanded');
      });
    }
    function select(i){
      if(i!==3)active=i;
      collapse(false);
      nav.querySelectorAll('button').forEach((b,j)=>{
        b.classList.toggle('active',j===active);
        b.setAttribute('aria-pressed',j===i);
      });
      feed.innerHTML=['Aurora','Mirage','Solstice','Dusk','Orbit','Eclipse','Horizon','Nova'].map((v,j)=>`<div><small style="display:block;font:12px system-ui">${labels[i]}　/　0${j+1}</small>${v}</div>`).join('');
      last=feed.scrollTop=0;
    }
    ['home','grid','star','search'].forEach((key,i)=>{
      const b=document.createElement('button');
      b.ariaLabel=labels[i];b.innerHTML=icon(key)+(i===3?'':'<span>'+labels[i]+'</span>');
      b.style.setProperty('--pos',((i+.5)*100/3)+'%');
      if(i===3)b.className='round';
      b.onclick=()=>i===active&&b.getAttribute('aria-pressed')==='true'?collapse(!nav.classList.contains('mini')):select(i);
      (i===3?nav:$('nav div')).append(b);
    });
    feed.onscroll=()=>{
      const y=Math.max(0,Math.min(feed.scrollTop,feed.scrollHeight-feed.clientHeight));
      if(y>0&&Math.abs(y-last)<8)return;
      collapse(y>10&&y>last);
      last=y;
    };
    select(0);
}

function renderTabs({scene,$,icon,t,web,small}){
    let tasks=t(['工作台','日程','素材库','项目'],['Workspace','Schedule','Assets','Projects']).map((name,i)=>({name,i}));
    let current=tasks[0],open=small,removed=null;
    scene.innerHTML=`<button class="pill" style="position:absolute;top:10px"></button>
      <div class="box" style="position:absolute;top:66px;display:grid;grid-template-columns:repeat(${web?4:2},1fr);gap:9px"></div>
      <button class="undo" style="position:absolute;bottom:0;padding:6px"></button>`;
    const pill=$('.pill'),box=$('.box'),undo=$('.undo');
    pill.onclick=()=>{open=!open;paint()};
    undo.onclick=()=>{
      tasks.splice(removed.index,0,removed.task);
      removed=null;open=true;paint();pill.focus();
    };
    scene.onkeydown=e=>{if(e.key==='Escape'){open=false;paint();pill.focus()}};

    function paint(){
      pill.textContent=current.name+'　'+tasks.length+(open?'　⌃':'　⌄');
      pill.setAttribute('aria-expanded',open);
      undo.hidden=!removed;
      if(removed)undo.textContent=removed.task.name+' · '+t('撤销关闭','Undo close');
      box.replaceChildren();
      box.classList.toggle('enter',open);
      if(!open){
        box.innerHTML=`<div class="enter" style="grid-column:1/-1;padding:10px">${icon(['grid','home','photo','star'][current.i])}
          <strong>${current.name}</strong>
          ${[86,54,70].map(w=>`<div style="height:9px;border-radius:5px;background:#e5eaf7;width:${w}%;margin-top:14px"></div>`).join('')}</div>`;
        return;
      }
      for(const task of tasks){
        const cell=document.createElement('div');
        cell.style.cssText='position:relative;border-radius:14px;background:'+['#dae4ff','#ffdfb9','#d7efd9','#e6dbfa'][task.i]+(task===current?';outline:2px solid #5378ff':'');
        cell.innerHTML=`<button style="width:100%;padding:13px;text-align:left">${icon(['grid','home','photo','star'][task.i])}<br>${task.name}</button>
        <button aria-label="${t('关闭','Close')} ${task.name}" style="position:absolute;right:0;top:0;width:34px;height:34px;font-size:19px">×</button>`;
        cell.firstElementChild.onclick=()=>{current=task;open=false;paint();pill.focus()};
        cell.lastElementChild.hidden=tasks.length===1;
        cell.lastElementChild.onclick=()=>{
          removed={task,index:tasks.indexOf(task)};
          tasks.splice(removed.index,1);
          if(current===task)current=tasks[Math.min(removed.index,tasks.length-1)];
          paint();undo.focus();
        };
        $('.box').append(cell);
      }
    }
    paint();
}

function renderRoute({scene,$,icon,t}){
    scene.innerHTML=`<div class="box"><header class="row between"><button class="round"></button><b>Field Notes</b><button class="round" aria-label="${t('收藏','Save')}">${icon('star')}</button></header><main></main></div>`;
    let reading=false;
    $('main').style.overflow='hidden';
    $('header button').innerHTML=`<span style="grid-area:1/1;display:flex" class="pop">${icon('grid')}</span><span style="grid-area:1/1" class="pop">←</span>`;
    const save=$('header button:last-child');
    save.onclick=()=>{const on=save.getAttribute('aria-pressed')!=='true';save.setAttribute('aria-pressed',on);$('header button:last-child svg').style.fill=on?'#ffbf41':'none'};
    function paint(){
      $('header button span').style.opacity=+!reading;
      $('header button span:last-child').style.opacity=+reading;
      $('header button').ariaLabel=reading?t('返回','Back'):t('打开','Open');
      $('main').innerHTML=`<div class="enter" style="height:155px;margin-top:10px;border-radius:14px;padding:18px;background:radial-gradient(circle at 77% 24%,#fff8be 0 16px,transparent 17px),linear-gradient(150deg,transparent 55%,#29493f 55%),linear-gradient(30deg,#66977b 46%,#d6eae1 46%)">
      <strong style="font:28px Georgia">Into the Wild</strong><br><br>${reading?'<span style="background:white;padding:5px">'+t('穿过松林，沿河谷向北。','Follow the valley north.')+'</span>':'<button class="pill">'+t('阅读','Read')+' →</button>'}</div>`;
      if(!reading)$('main button').onclick=toggle;
    }
    function toggle(){
      reading=!reading;paint();
      if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
        $('main div').classList.remove('enter');
        $('main div').animate([{transform:'translateX('+(reading?35:-35)+'%)',opacity:0},{transform:'none',opacity:1}],{duration:300,easing:'ease-out'});
      }
      $('header button').focus({preventScroll:true});
    }
    $('header button').onclick=toggle;paint();
}

function renderSources({scene,$,icon,t,small}){
    const names=t(['用户访谈','调研报告','产品手册'],['Interviews','Research','Handbook']);
    let saved=[true,true,false];
    scene.innerHTML=`<div class="box"><div class="row"><button class="round" aria-label="${t('选择资料','Sources')}">${icon('sliders')}</button><input style="border:none;width:60%" placeholder="${t('输入问题…','Ask anything…')}"><b></b></div><form class="enter"></form></div>`;
    const form=$('form');
    $('.box').style.cssText='position:absolute;bottom:10px;display:flex;flex-direction:column-reverse';
    form.style.paddingBottom='10px';
    function close(){form.hidden=true;$('.round').setAttribute('aria-expanded',false);$('b').textContent=saved.filter(Boolean).length+' / 3'}
    function open(){
      form.hidden=false;
      $('.round').setAttribute('aria-expanded',true);
      form.innerHTML=names.map((n,i)=>`<label style="display:block;padding:9px"><input type="checkbox" ${saved[i]?'checked':''}>　${n}</label>`).join('')+
        `<div class="row between"><button type="button">${t('取消','Cancel')}</button><button class="pill">${t('确认','Apply')}</button></div>`;
      $('form button').onclick=close;
    }
    form.onsubmit=e=>{e.preventDefault();saved=Array.from(form.querySelectorAll('input'),x=>x.checked);close()};
    $('.round').onclick=()=>form.hidden?open():close();close();if(small)open();
    scene.onkeydown=e=>{if(e.key==='Escape'){close();$('.round').focus()}};
}

function renderBloom({scene,$,icon,t,web,small}){
    const labels=t(['图片','写作','收藏','调节','搜索'],['Image','Write','Save','Adjust','Search']);
    scene.innerHTML=`<output style="position:absolute;top:14px;color:white"></output><button class="round pop" style="position:absolute;bottom:28px;width:58px;height:58px;background:#c2ff84;touch-action:none" aria-label="${t('工具','Tools')}">${icon('plus')}</button>`;
    const plus=$('button');
    let open=false,drag=false;
    const tools=['photo','pen','star','sliders','search'].map((k,i)=>{
      const b=document.createElement('button');
      b.className='round pop';b.ariaLabel=b.title=labels[i];b.innerHTML=icon(k);
      b.style.cssText='position:absolute;bottom:35px;background:#ffffffed;box-shadow:0 6px 20px #13112750';
      b.onclick=()=>choose(i);scene.prepend(b);return b;
    });
    function choose(i){$('output').textContent=labels[i];show(false);plus.focus({preventScroll:true})}
    function offset(i){
      const angle=(i-2)*.72;
      return [Math.sin(angle)*(web?180:117),-Math.cos(angle)*130];
    }
    function show(value){
      open=value;plus.style.rotate=open?'45deg':'0deg';plus.setAttribute('aria-expanded',open);
      tools.forEach((b,i)=>{
        const [x,y]=offset(i);
        b.inert=!open;b.style.opacity=+open;
        b.style.translate=open?x+'px '+y+'px':'0 0';
      });
    }
    // Hit-test the final positions even during the opening transition.
    function distance(e,i){
      const rect=scene.getBoundingClientRect();
      const scale=rect.width/scene.offsetWidth;
      const [x,y]=i==null?[0,0]:offset(i);
      return Math.hypot((e.clientX-rect.left-rect.width/2)/scale-x,(e.clientY-rect.bottom)/scale+57-y);
    }
    function hit(e){return tools.findIndex((_,i)=>distance(e,i)<30)}
    function reset(){tools.forEach(b=>b.style.background='white');show(false)}
    plus.onpointerdown=e=>{drag=false;plus.setPointerCapture(e.pointerId)};
    plus.onpointermove=e=>{
      if(!plus.hasPointerCapture(e.pointerId))return;
      if(!drag&&distance(e)>29){drag=true;show(true)}
      if(drag){const index=hit(e);tools.forEach((b,i)=>b.style.background=i===index?'#c2ff84':'white')}
    };
    plus.onpointerup=e=>{
      if(!drag)return;
      const i=hit(e);reset();if(i>=0)choose(i);
    };
    plus.onpointercancel=()=>{drag=false;reset()};
    scene.onkeydown=e=>{if(e.key==='Escape'){reset();plus.focus()}};
    plus.onclick=e=>{if(!drag||!e.detail)show(!open);drag=false};
    show(small);
}

function renderStats({scene,$,t,web}){
    let index=0,back=false;
    scene.innerHTML=`<div class="row between" style="width:94%;perspective:800px"><button class="round" aria-label="${t('上一张','Previous')}">‹</button>
    <button class="pop" style="width:${web?320:186}px;height:214px;border-radius:20px;box-shadow:6px 6px #fff,-6px -6px #70677f;transform-style:preserve-3d"></button>
    <button class="round" aria-label="${t('下一张','Next')}">›</button></div>`;
    const card=$('.pop');
    function paint(){
      const color=['#ddff64','#ff9e79','#c8adff'][index];
      card.setAttribute('aria-pressed',back);
      card.style.background=color;card.style.rotate=back?'y 180deg':'y 0deg';
      card.innerHTML=[['12,480','726','93'][index],t(['收听分钟','播放曲目','发现艺人'],['Minutes played','Tracks played','Artists found'])[index]].map((v,i)=>`<span style="position:absolute;inset:0;backface-visibility:hidden;transform:rotateY(${180*i}deg);display:grid;place-items:center">ON REPEAT　0${index+1}<strong style="font:bold ${i?21:42}px Georgia">${v}</strong><span style="width:80%;height:65px;background:repeating-radial-gradient(ellipse at 50% 100%,#242129 0 4px,transparent 5px 9px)"></span></span>`).join('');
    }
    card.onclick=()=>{back=!back;paint()};
    function browse(direction){
      index=(index+direction+3)%3;back=false;paint();
      if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
        card.animate([{translate:direction*32+'px 0',opacity:.4},{translate:'0 0',opacity:1}],{duration:250,easing:'ease-out'});
      }
    }
    scene.querySelectorAll('.round').forEach((b,i)=>b.onclick=()=>browse(i?1:-1));
    scene.onkeydown=e=>{
      if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();browse(e.key==='ArrowLeft'?-1:1)}
    };
    paint();
}

function renderBottomBar(host,id,variant,en,small,options={}) {
  const scene=host.attachShadow({mode:'open'});
  const $=selector=>scene.querySelector(selector);
  const t=(zh,english)=>en?english:zh;
  const defaults=t(['首页','发现','消息','收藏','我的'],['Home','Explore','Chat','Saved','Me']);
  const paths=[
    'M3 10 12 3l9 7v9a2 2 0 0 1-2 2h-5v-7h-4v7H5a2 2 0 0 1-2-2Z',
    'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM16 8l-2.5 5.5L8 16l2.5-5.5Z',
    'M21 11.5a9 8.5 0 0 1-9 8.5 10 10 0 0 1-4-.8L3 21l1.4-5A9 8.5 0 1 1 21 11.5ZM8 11.5h.1m3.9 0h.1m3.9 0h.1',
    'M12 21S2 15 2 8.5A5.5 5.5 0 0 1 12 5a5.5 5.5 0 0 1 10 3.5C22 15 12 21 12 21Z',
    'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21a8 7 0 0 1 16 0Z'
  ];
  const orbit=id==='orbit', ink=id==='ink', lens=id==='lens', spot=id==='spotlight';
  const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
  const count=(orbit?[3,5]:[3,4,5]).includes(options.count)?options.count:5;
  const middle=(count-1)/2;
  const speed=clamp(Number(options.speed)||1,.5,2);
  const dark=options.theme==='dark'||(options.theme!=='light'&&(spot||orbit));
  const surface=dark?'#252834':'#fff';
  const lum=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255)
    .reduce((sum,c,i)=>sum+[.2126,.7152,.0722][i]*(c<=.04045?c/12.92:((c+.055)/1.055)**2.4),0);
  const accent=/^#[0-9a-f]{6}$/i.test(options.accent)?options.accent:dark&&variant.darkAccent||variant.accent;
  const paper=lum(accent)>.18?'#131722':'white';
  const text=dark?'#edf1fe':'#232739';
  const contrast=(Math.max(lum(surface),lum(accent))+.05)/(Math.min(lum(surface),lum(accent))+.05);
  const highlight=contrast<3?text:accent;
  const labels=Array.from({length:count},(_,i)=>String(options.labels?.[i]??defaults[i===count-1?4:i]));
  const radius=clamp(Number(options.radius??variant.radius??34),0,44);
  scene.innerHTML=`<style>
    :host{display:grid;place-items:center;font:14px system-ui;--surface:${surface};--accent:${accent};--paper:${paper};--text:${text};--highlight:${highlight};--cell:${100/count}%;--time:300ms;--out:cubic-bezier(.16,1,.3,1)}
    *{box-sizing:border-box}
    button{border:0;background:none;font:inherit;padding:0;cursor:pointer}
    @media(prefers-reduced-motion:reduce){*{transition:none!important;animation:none!important}}
    nav{position:relative;width:min(92%,410px);height:68px;display:flex;align-items:center;justify-content:space-around;background:var(--surface);border-radius:${radius}px;box-shadow:0 14px 26px -9px #17203836;isolation:isolate;touch-action:pan-y}
    button{position:relative;display:flex;align-items:center;justify-content:center;flex:1;height:54px;min-width:0;color:${dark?'#b6bfd2':'#606c80'};user-select:none;-webkit-tap-highlight-color:transparent;transition:none}
    button:focus-visible{outline-offset:-3px;border-radius:14px}
    i{display:grid;place-items:center;width:44px;height:44px;transition:translate var(--time) var(--out)}
    span{display:none;font-size:11px;font-weight:600}
    .on{color:var(--highlight)}
    .track,.dot{position:absolute;left:var(--x);translate:-50% 0;pointer-events:none}
    ${variant.css}
    ${spot?'nav{background:var(--surface)}button{color:var(--text)}.track{background:var(--highlight);box-shadow:0 0 10px var(--highlight)}.track:after{background:linear-gradient(color-mix(in srgb,var(--highlight) 38%,transparent),transparent)}':''}
    ${orbit?'.track{border-color:var(--highlight)}':''}
    ${id==='stretch'?'.on{color:var(--highlight)}':''}
  </style>
  <nav aria-label="${t('底部导航','Bottom navigation')}">
    ${id==='spring'?'<svg class="string" viewBox="0 0 1000 32" preserveAspectRatio="none" aria-hidden="true"><path vector-effect="non-scaling-stroke"/></svg><div class="dot"></div>':ink?`<svg width="0" height="0" style="position:absolute"><filter id="goo" x="-20%" y="-50%" width="140%" height="200%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="4"/><feColorMatrix values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 22 -9"/></filter></svg><div class="pool"><div class="bridge"></div><div class="track"></div><div class="dot"></div></div>`:
      '<div class="left"></div><div class="right"></div><div class="track"></div><div class="dot"></div>'}
  </nav>`;
  const nav=$('nav'), track=$('.track'),dot=$('.dot');
  const buttons=labels.map((label,i)=>{
    const button=document.createElement('button');
    button.type='button';button.ariaLabel=label;
    const svg='<svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path/></svg>';
    button.innerHTML='<i>'+svg+'</i><span></span>';
    button.lastChild.textContent=label;
    if(id==='flip'){
      const face=document.createElement('span');
      face.className='face';face.innerHTML=svg;face.append(label);
      button.firstChild.append(face);
    }
    button.querySelectorAll('path').forEach(p=>p.setAttribute('d',options.icons?.[i]??paths[i===count-1?4:i]));
    nav.append(button);
    return button;
  });
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let active=small?Math.floor(middle):0, position=active,tail=active,frame=0;
  const percent=n=>100*(n+.5)/count+'%';
  const wrap=n=>n-count*Math.floor(n/count+.5);
  const linked=ink||id==='split';
  const travel=orbit||linked||lens||spot;
  const string=$('.string path');
  let ballY=0, bend=0, anchor=0, landed=-1;
  function drawString(x,height,center,depth,contact){
    position=x;ballY=height;anchor=center;bend=depth;
    dot.style.left=percent(x);
    dot.style.transform='translateY('+height+'px)';
    // Pin both ends and keep the tangent horizontal under the ball.
    const cx=(center+.5)*1000/count;
    const left=Math.max(32,cx-170),right=Math.min(968,cx+170);
    const y=16+depth;
    string.setAttribute('d',`M32 16H${left} C${(left+cx)/2} 16 ${cx-(cx-left)*.26} ${y} ${cx} ${y} C${cx+(right-cx)*.26} ${y} ${(right+cx)/2} 16 ${right} 16 H968`);
    if(landed!==contact){
      buttons[landed]?.classList.remove('landed');
      buttons[contact]?.classList.add('landed');
      landed=contact;
    }
  }
  function jump(to,ms){
    const from=position,distance=Math.abs(to-from);
    const rest=()=>drawString(to,0,to,0,to);
    if(!ms||(!distance&&!ballY&&!bend)){rest();return}
    const initial=ballY,previousBend=bend,previousAnchor=anchor;
    const airborne=initial<0&&landed<0;
    const load=airborne?0:60;
    const flight=ms*speed-60;
    const rise=clamp(10+2*distance,12,18);
    const start=performance.now();
    function tick(now){
      const elapsed=Math.max(0,(now-start)*speed);
      const phase=(elapsed-load)/flight;
      const after=elapsed-load-flight;
      if(after>=220||reduced.matches||!scene.isConnected){rest();return}
      if(phase<0){
        const u=elapsed/load;
        const depth=initial*(1-u)+4*Math.sin(Math.PI*u);
        drawString(from,depth,from,depth,landed);
      }else if(phase<1){
        const u=phase;
        const height=(airborne?initial*(1-u):0)-4*(rise+(airborne?initial*.5:0))*u*(1-u);
        const wave=airborne?previousBend*(1-u)**3:-3*Math.sin(3*Math.PI*u)*(1-u)**3;
        drawString(from+(to-from)*u,height,airborne?previousAnchor:from,wave,-1);
      }else{
        const u=after/220;
        const depth=(8+distance)*Math.sin(3*Math.PI*u)*Math.exp(-2.4*u)*(1-u);
        drawString(to,depth,to,depth,to);
      }
      frame=requestAnimationFrame(tick);
    }
    frame=requestAnimationFrame(tick);
  }
  function paint(x,y=x,pulse=0){
    position=x;tail=ink?y:x;
    nav.style.setProperty('--x',percent(orbit?middle:x));
    if(orbit){
      buttons.forEach((b,i)=>{
        const d=wrap(i-x),distance=Math.abs(d);
        const elevation=Math.max(0,Math.cos(distance*Math.PI/count));
        b.style.translate=(middle+d)*100+'% '+(-26*elevation**2)+'px';
        b.style.opacity=clamp((count/2-distance)*2,0,1);
        b.style.pointerEvents=distance>middle+.25?'none':'auto';
        b.firstChild.style.scale=.88+.2*elevation;
        b.style.color=distance<.5?'var(--highlight)':'';
      });
    }
    if(id==='split'){
      nav.style.setProperty('--gap',(7-5*pulse)+'px');
      track.style.scale=(1+.14*pulse)+' '+(1-.07*pulse);
    }
    if(ink){
      dot.style.left=percent(y);
      dot.style.scale=1-.42*pulse;
      track.style.scale=1-.16*pulse;
      const bridge=$('.bridge');
      bridge.style.left=percent(Math.min(x,y));
      bridge.style.width=Math.abs(x-y)*100/count+'%';
      bridge.style.scale='1 '+Math.max(0,1-Math.abs(x-y)*.72);
    }
    if(lens)track.style.scale=(1+.14*pulse)+' '+(1-.08*pulse);
    if(spot||lens||linked){
      buttons.forEach((b,i)=>{
        const d=Math.abs(i-x),strength=Math.max(0,1-d*1.6);
        if(linked){
          const covered=ink?Math.min(d/(1-.16*pulse),Math.abs(i-y)/(1-.42*pulse))<.35:d<.5;
          b.style.color=covered?'var(--paper)':'var(--text)';
          b.firstChild.style.filter='drop-shadow(0 0 1px var('+(covered?'--accent':'--surface')+'))';
        }else{
          b.style.color=d<.5?'var(--highlight)':'var(--text)';
          b.firstChild.style.transform=spot?'translateY('+(-4*strength)+'px)':'scale('+(1+.2*strength)+')';
        }
      });
    }
  }
  // Continue from the visible positions, including both drops on a reversal.
  function move(to,instant=false){
    cancelAnimationFrame(frame);
    const from=position,lag=tail,delta=orbit?wrap(to-from):to-from;
    const ms=instant||reduced.matches?0:(240+Math.min(3,Math.max(0,Math.abs(delta)-1))*40)/speed;
    nav.style.setProperty('--time',ms+'ms');
    if(string){jump(to,ms);return}
    if(!travel||!ms||(!delta&&lag===to)){paint(to);return}
    const start=performance.now();
    const ease=t=>t*t*(3-2*t);
    function tick(now){
      const t=clamp((now-start)/(ink?ms*1.25:ms),0,1);
      if(t===1||!scene.isConnected||reduced.matches){paint(to);return}
      const progress=ease(Math.min(1,t*(ink?1.25:1)));
      const trailing=ease(Math.max(0,(t-.23)/.77));
      paint(from+delta*progress,lag+(to-lag)*trailing,Math.sin(Math.PI*t));
      frame=requestAnimationFrame(tick);
    }
    frame=requestAnimationFrame(tick);
  }
  function select(index,instant=false){
    const changed=index!==active;
    active=index;
    if(changed||instant)move(index,instant);
    else if(lens||spot||orbit)move(index);
    buttons.forEach((b,i)=>{
      b.classList.toggle('on',!string&&i===index);
      if(i===index)b.setAttribute('aria-current','page');
      else b.removeAttribute('aria-current');
    });
    if(!changed)return;
    host.dispatchEvent(new CustomEvent('tabchange',{bubbles:true,composed:true,detail:{index,label:labels[index]}}));
    options.onHaptic?.(index);
  }
  buttons.forEach((b,i)=>b.onclick=()=>select(i));
  nav.onkeydown=e=>{
    if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
    e.preventDefault();
    const i=e.key==='Home'?0:e.key==='End'?count-1:(buttons.indexOf(e.target)+(e.key==='ArrowLeft'?count-1:1))%count;
    buttons[i].focus({preventScroll:true});select(i,true);
  };
  if(lens||spot||orbit){
    let down=null,hover=-1,handled=false;
    // A drag may generate a click on the button that moved under the pointer.
    nav.addEventListener('click',e=>{
      if(handled&&e.detail>0)e.stopPropagation();
      handled=false;
    },true);
    const coord=e=>{
      const r=nav.getBoundingClientRect();
      return (e.clientX-r.left)*count/r.width-.5;
    };
    const bound=n=>clamp(n,0,count-1);
    nav.onpointerdown=e=>{
      if(!e.isPrimary||e.button!==0)return;
      handled=false;
      down={id:e.pointerId,x:coord(e),start:position,drag:false};
      if(!orbit)nav.setPointerCapture(e.pointerId);
    };
    nav.onpointermove=e=>{
      if(down?.id===e.pointerId){
        const x=coord(e);
        if(Math.abs(x-down.x)>.08)down.drag=true;
        if(!down.drag)return;
        nav.setPointerCapture(e.pointerId);
        cancelAnimationFrame(frame);
        const pos=orbit?down.start+down.x-x:bound(x);
        paint(pos,pos,1);
      }else if(!down&&spot&&e.pointerType==='mouse'){
        const next=Math.round(bound(coord(e)));
        if(next!==hover){hover=next;move(next)}
      }
    };
    nav.onpointerup=e=>{
      if(down?.id!==e.pointerId)return;
      if(!orbit||down.drag){
        handled=true;
        const n=orbit?Math.round(down.start+down.x-coord(e)):Math.round(bound(coord(e)));
        select((n%count+count)%count);
      }
      down=null;
    };
    nav.onpointercancel=()=>{down=null;move(active)};
    nav.onpointerleave=()=>{hover=-1;if(!down&&spot)move(active)};
  }
  select(active,true);
}
