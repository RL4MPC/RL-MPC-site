'use strict';
const $ = id => document.getElementById(id);
const labels = ['RL-MPC · RL150','MPC · Default','MPC · Track','MPC · Occupancy','TMPC · Default','TMPC · Track','TMPC · Occupancy'];
let scene = scenes[0], selected = new Set([0,1]), videos = [], clock = 0, end = 0;
let playing = false, buffering = false, frame = 0, token = 0, speed = 1, resume = false;
const seconds = x => x.toFixed(1)+' s';
function button(parent,text,handler){
  const b = document.createElement('button');
  b.textContent=text; b.onclick=handler; $(parent).append(b);
}
function showTime(t){
  clock=Math.max(0,Math.min(t,end));
  $('time').textContent=seconds(clock); $('seek').value=clock;
}
function stop(message='已暂停'){
  ++token; cancelAnimationFrame(frame); playing=false; buffering=false;
  videos.forEach(v=>v.pause());
  $('play').textContent=clock>=end?'重新播放':'同步播放';
  $('status').textContent=message;
}
function align(){
  for(const v of videos){
    const target=Math.min(clock,v.limit);
    if(v.readyState && Math.abs(v.currentTime-target)>.012) v.currentTime=target;
  }
}
function seek(t){
  showTime(t); align();
}
function fail(){
  stop('视频未能加载，请检查网络后重试');
  $('play').textContent='重新加载';
}
function tick(id){
  if(id!==token || !playing) return;
  const live=videos.filter(v=>v.limit>clock);
  if(!live.length){seek(end);stop('播放结束');return}
  if(live.some(v=>v.error)){fail();return}
  if(live.some(v=>!v.ended && (v.readyState<3 || v.seeking))){
    if(!buffering){
      buffering=true;
      videos.forEach(v=>v.pause());
      $('status').textContent='等待视频缓冲…';
    }
  }else if(buffering){
    buffering=false;
    startGroup(id);
    return;
  }else{
    const master=live.reduce((a,b)=>a.limit>b.limit?a:b);
    showTime(master.ended?end:master.currentTime);
    if(clock>=end){seek(end);stop('播放结束');return}
    for(const v of videos){
      if(clock>=v.limit){
        if(!v.paused){v.pause();v.currentTime=v.limit}
        continue;
      }
      const delta=clock-v.currentTime;
      if(Math.abs(delta)>.16) v.currentTime=clock;
      const rate=speed*(Math.abs(delta)>.035?1+Math.sign(delta)*.06:1);
      if(v.playbackRate!==rate) v.playbackRate=rate;
    }
  }
  frame=requestAnimationFrame(()=>tick(id));
}
function startGroup(id){
  const group=videos.filter(v=>v.limit>clock);
  $('status').textContent='正在同步…';
  const promises=group.map(v=>{
    v.playbackRate=speed;
    return v.play();
  });
  Promise.all(promises).then(()=>{
    if(id!==token)return;
    $('status').textContent=group.length>1?'同步播放中':'播放中';
    frame=requestAnimationFrame(()=>tick(id));
  }).catch(()=>{if(id===token)fail()});
}
function play(){
  if(playing)return;
  if(videos.some(v=>v.error)) videos.forEach(v=>{if(v.error)v.load()});
  if(clock>=end) seek(0);
  playing=true; $('play').textContent='暂停';
  startGroup(++token);
}
function toggle(){playing?stop():play()}
function draw(reset=false){
  const running=playing;
  stop('选择方法后点击同步播放');
  const old=new Map(videos.map(v=>[v.index,v]));
  const ids=[...selected].sort((a,b)=>a-b);
  videos=ids.map(i=>{
    if(!reset && old.has(i))return old.get(i);
    const clip=scene.clips[i], v=document.createElement('video');
    v.index=i; v.limit=clip.duration; v.muted=true; v.playsInline=true; v.preload='auto';
    v.setAttribute('aria-label',labels[i]);v.poster=clip.file.replace('.mp4','.jpg');
    v.onclick=toggle;
    v.onloadedmetadata=()=>{if(videos.includes(v) && clock>0)v.currentTime=Math.min(clock,v.limit)};
    v.onerror=()=>{if(videos.includes(v))fail()};
    v.src=clip.file;
    const card=document.createElement('figure'),cap=document.createElement('figcaption');
    const title=document.createElement('b'),time=document.createElement('span'),link=document.createElement('a');
    title.textContent=labels[i]; time.textContent=seconds(v.limit);
    link.href=clip.file; link.download=''; link.textContent='下载 MP4';
    cap.append(title,time,link);card.append(v,cap);return v;
  });
  old.forEach(v=>{if(!videos.includes(v)){v.onerror=null;v.removeAttribute('src');v.load()}});
  const grid=$('grid');
  grid.className=ids.length===1?'single':ids.length>4?'many':'';
  grid.replaceChildren(...videos.map(v=>v.parentElement));
  end=Math.max(...videos.map(v=>v.limit));$('seek').max=end;$('end').textContent=seconds(end);
  seek(reset||clock>=end?0:clock);
  $('play').textContent=ids.length===1?'播放':'同步播放';
  $('seedbox').textContent='种子  '+scene.seed;
  $('title').textContent=scene.n+' 人场景  ·  '+ids.length+' 种方法';
  [...$('crowds').children].forEach((b,i)=>b.setAttribute('aria-pressed',scene===scenes[i]));
  [...$('choices').children].forEach((b,i)=>b.setAttribute('aria-pressed',selected.has(i)));
  if(running)play();
}
scenes.forEach(s=>button('crowds',s.n+' 人',()=>{if(s!==scene){scene=s;draw(true)}}));
labels.forEach((name,i)=>button('choices',name,()=>{
  if(selected.has(i)){
    if(selected.size===1){$('status').textContent='请至少保留一种方法';return}
    selected.delete(i);
  }else selected.add(i);
  draw();
}));
$('all').onclick=()=>{selected=new Set(labels.keys());draw()};
$('one').onclick=()=>{selected=new Set([0]);draw()};
$('play').onclick=toggle;
$('again').onclick=()=>{stop();seek(0);play()};
$('speed').onchange=()=>{speed=Number($('speed').value);videos.forEach(v=>v.playbackRate=speed)};
$('seek').oninput=()=>{if(playing){resume=true;stop()}seek(Number($('seek').value))};
$('seek').onchange=()=>{if(resume&&clock<end)play();resume=false};
document.addEventListener('visibilitychange',()=>{if(document.hidden&&playing)stop()});
draw(true);
