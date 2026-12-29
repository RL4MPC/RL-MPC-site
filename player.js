'use strict';
const $ = id => document.getElementById(id);
const labels = ['RL-MPC · RL150','MPC · Default','MPC · Track','MPC · Occupancy','TMPC · Default','TMPC · Track','TMPC · Occupancy'];
const source = $('source'), grid = $('grid'), selected = new Set([0,1]);
const seconds = t => t.toFixed(1)+' s';
let scene = scenes[0], width = matchMedia('(max-width:780px)').matches ? 640 : 960;
let tiles = [], end = 0, clock = 0, playing = false, resume = false;
let pending = null, version = 0, frame = null, zoomed = null, clickDelay;
const perFrame = typeof source.requestVideoFrameCallback === 'function';
function button(parent,text,handler){
  const b = document.createElement('button');
  b.textContent=text; b.onclick=handler; parent.append(b); return b;
}
function status(text){$('status').textContent=text}
function showTime(t){
  clock = Math.max(0, Math.min(end,t));
  $('time').textContent=seconds(clock); $('seek').value=clock;
}
function updateButton(){
  $('play').textContent=playing?'暂停':source.error?'重新加载':clock>=end?'重新播放':selected.size===1?'播放':'同步播放';
}
function paint(){
  if(source.readyState<2 || source.seeking || pending!==null)return;
  const cols=selected.size===1?1:3;
  const w=source.videoWidth/cols, h=source.videoHeight/cols;
  for(const {index,ctx,card} of tiles){
    if(zoomed && zoomed!==card)continue;
    const pos=cols===1?0:index;
    ctx.drawImage(source,(pos%cols)*w,Math.floor(pos/cols)*h,w,h,0,0,ctx.canvas.width,ctx.canvas.height);
  }
}
function cancelFrame(){
  if(frame===null)return;
  if(perFrame)source.cancelVideoFrameCallback(frame);
  else cancelAnimationFrame(frame);
  frame=null;
}
function schedule(){
  if(!playing || frame!==null)return;
  frame=perFrame?source.requestVideoFrameCallback(tick):requestAnimationFrame(tick);
}
function tick(now,meta){
  frame=null;
  if(!playing)return;
  if(!source.seeking && source.readyState>=2 && pending===null){
    const t=meta?meta.mediaTime:source.currentTime;
    if(t>=end-0.001){finish();return}
    paint();showTime(t);
  }
  schedule();
}
function stop(message='已暂停'){
  playing=false;version++;cancelFrame();source.pause();status(message);updateButton();
}
function seek(t){
  showTime(t);
  if(!source.readyState)pending=clock;
  else {
    pending=null;
    source.currentTime=clock;
  }
  updateButton();
}
function finish(){
  stop('播放结束');
  // The selected subset can finish before the full atlas.
  if(Math.abs(source.currentTime-end)>.015)seek(end);
  else {showTime(end);paint();updateButton()}
}
function play(){
  if(playing)return;
  if(source.error){loadSource(true,clock);return}
  if(clock>=end)seek(0);
  playing=true;const id=++version;
  updateButton();status('正在加载…');
  source.play().then(()=>{
    if(id===version)schedule();
  }).catch(err=>{
    if(id!==version || err.name==='AbortError')return;
    stop('请点击播放重试');
  });
}
function toggle(){playing?stop():play()}
function loadSource(run,t){
  const path=selected.size===1?scene.clips[[...selected][0]].file:'assets/atlas/'+scene.n+'p-'+width+'.mp4';
  stop('正在加载…');showTime(t);pending=t;
  source.src=path;source.playbackRate=Number($('speed').value);
  updateButton();
  if(run)play();
}
source.onloadedmetadata=()=>{
  if(pending!==null){
    const t=pending;pending=null;
    if(t>0)seek(t);
  }
};
source.onloadeddata=source.onseeked=()=>{
  paint();
  if(!playing)status(clock>=end?'播放结束':clock?'已暂停':'已就绪');
  schedule();
};
source.onplaying=()=>{if(playing){status(selected.size>1?'同步播放中':'播放中');schedule()}};
source.onwaiting=()=>{if(playing)status('正在缓冲…')};
source.onended=()=>{if(playing)finish()};
source.onerror=()=>{
  if(!source.error)return;
  if(selected.size>1 && width===960){
    width=640;draw(false,true);status('正在切换流畅画质…');
  }else stop('加载失败，请重试');
};
function zoom(card){
  clearTimeout(clickDelay);
  zoomed=zoomed===card?null:card;
  grid.classList.toggle('enlarged',!!zoomed);
  for(const tile of tiles){
    tile.card.classList.toggle('focus',tile.card===zoomed);
    tile.zoomButton.textContent=tile.card===zoomed?'还原':'放大';
  }
  paint();
  if(zoomed)grid.scrollIntoView({block:'nearest'});
}
function tile(index){
  const clip=scene.clips[index], card=document.createElement('figure');
  const canvas=document.createElement('canvas');
  canvas.width=selected.size===1?1920:width; canvas.height=canvas.width*9/16;
  canvas.style.backgroundImage='url("'+clip.file.replace('.mp4','.jpg')+'")';
  canvas.setAttribute('aria-label',labels[index]);
  canvas.onclick=()=>{clearTimeout(clickDelay);clickDelay=setTimeout(toggle,260)};
  canvas.ondblclick=()=>zoom(card);
  const cap=document.createElement('figcaption'),title=document.createElement('b');
  const time=document.createElement('span'), link=document.createElement('a');
  title.textContent=labels[index];time.textContent=seconds(clip.duration);
  link.href=clip.file;link.download='';link.textContent='下载 MP4';
  cap.append(title,time);
  const zoomButton=button(cap,'放大',()=>zoom(card));
  if(selected.size===1)zoomButton.hidden=true;
  cap.append(link);card.append(canvas,cap);
  return {index,ctx:canvas.getContext('2d'),card,zoomButton};
}
function draw(reset=false,force=false){
  clearTimeout(clickDelay);
  const ids=[...selected].sort((a,b)=>a-b), run=playing;
  const reload=force || reset || tiles.length===1 || ids.length===1;
  zoomed=null;tiles=ids.map(tile);
  grid.style.setProperty("--rows",Math.ceil(ids.length/(ids.length>4?3:2)));
  grid.className=ids.length===1?'single':ids.length>4?'many':'';
  grid.replaceChildren(...tiles.map(t=>t.card));
  end=Math.max(...ids.map(i=>scene.clips[i].duration));
  $('seek').max=end;$('end').textContent=seconds(end);
  $('quality').disabled=ids.length===1;
  $('quality').value=String(ids.length===1?1920:width);
  $('seedbox').textContent='种子  '+scene.seed;
  $('title').textContent=scene.n+' 人场景  ·  '+ids.length+' 种方法';
  [...$('crowds').children].forEach((b,i)=>b.setAttribute('aria-pressed',scene===scenes[i]));
  [...$('choices').children].forEach((b,i)=>b.setAttribute('aria-pressed',selected.has(i)));
  if(reload)loadSource(run,reset?0:Math.min(clock,end));
  else if(clock>=end)finish();
  else{paint();updateButton();status(playing?'同步播放中':clock?'已暂停':'已就绪')}
}
scenes.forEach(s=>button($('crowds'),s.n+' 人',()=>{if(s!==scene){scene=s;draw(true)}}));
labels.forEach((name,i)=>button($('choices'),name,()=>{
  if(selected.has(i)){
    if(selected.size===1){status('请至少保留一种方法');return}
    selected.delete(i);
  }else selected.add(i);
  draw();
}));
$('all').onclick=()=>{labels.forEach((_,i)=>selected.add(i));draw()};
$('one').onclick=()=>{selected.clear();selected.add(0);draw()};
$('play').onclick=toggle;
$('again').onclick=()=>{stop();seek(0);play()};
$('speed').onchange=()=>{source.playbackRate=Number($('speed').value)};
$('quality').onchange=()=>{width=Number($('quality').value);draw(false,true)};
$('seek').oninput=()=>{if(playing){resume=true;stop()}seek(Number($('seek').value))};
$('seek').onchange=()=>{if(resume&&clock<end)play();resume=false};
document.addEventListener('visibilitychange',()=>{if(document.hidden&&playing)stop()});
function fit(){
  if(zoomed)zoom(zoomed);
  const enabled=document.body.classList.toggle('fit');
  $('fit').setAttribute('aria-pressed',enabled);
  $('fit').textContent=enabled?'退出一屏':'一屏对比';
}
$('fit').onclick=fit;
document.addEventListener('keydown',e=>{
  if(e.key!=='Escape')return;
  if(zoomed)zoom(zoomed);
  else if(document.body.classList.contains('fit'))fit();
});
draw(true);
