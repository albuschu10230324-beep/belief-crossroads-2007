'use strict';
const $=id=>document.getElementById(id), {bars,sections,lyrics,parts,samples,chords}=song,ids=Object.keys(parts),names=['主奏吉他','吉他 2 · 滑棒','Bass · 简化','键盘 / 萨克斯','鼓组','主唱'],types=['标准调弦 · E A D G B E','标准调弦 · E A D G B E','四弦 · E A D G','实音 · 风琴 / 萨克斯','GM · 鼓谱','旋律参考 · 高八度记谱'];
const hints=['× 闷弦　/ 上滑　＼ 下滑　h 击弦　p 勾弦　b 推弦　~ 揉弦','↑3 表示滑棒越过第 22 品再升 3 个半音。空白为休止或未确认。','保留主要根音和停顿，省略快速装饰音','蓝色音符为萨克斯音色，黑色为风琴。按实际音高演奏。','× 踩镲　○ 开镲　✳ 碎音镲　≋ 滚奏渐强渐弱　实心符头为鼓皮','主唱旋律由原唱估计。右侧歌词可逐句跳转。'];
const icons={g:'M16 6l3-4 3 2-3 4-2 0-6 7 0 4-4 3-4-1-2-4 2-4 4-1 2-4 4 1z M7 16l10-10 M5 15l4 4',keys:'M2 5h20v14H2z M7 5v14M12 5v14M17 5v14M6 5v8h2V5M16 5v8h2V5',drum:'M3 10Q12 6 21 10V18Q12 22 3 18Z M3 10Q12 14 21 10 M3 11l5 8 4-7 4 7 5-8M6 2l9 7M18 2l-9 7',voice:'M9 5a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0zM5 10a7 7 0 0 0 14 0M12 17v5M9 22h6',metro:'M4 21L10 3h4l6 18zM12 16l8-12M7 16h10',prev:'M6 5v14M19 5L8 12l11 7Z',next:'M18 5v14M5 5l11 7-11 7Z',play:'M7 4l13 8-13 8z',pause:'M6 4h4v16H6zM14 4h4v16h-4z'};
const icon=k=>'<svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" fill="'+(['play','pause','prev','next'].includes(k)?'currentColor':'none')+'"><path d="'+icons[k]+'"/></svg>';
for(let k of ['play','next','prev','metro'])$(k).innerHTML=icon(k);
const time=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0'), clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),idx=(a,t)=>Math.max(0,a.findLastIndex(z=>z<=t)),secOf=i=>sections.findLastIndex(z=>z[0]<=i);
let track=0,zoom=1,follow=true,lyric=-1,bar=-1,lastRow=-1,met=false,A=null,B=null,scrollWait=0,selected=null;
const el=$('singer'),D=347,levels=[.88,.73,.78,.37,.86,.96],mix=levels.map(v=>({v,m:false,s:false}));
const queue=ids.flatMap((k,i)=>parts[k].map(n=>({i,n})));
let playing=false,wanted=0,stemJob=null,updateId=0,timer=null,previewAudio=null;
let refURL='',refOffset=0,reference=false,backingURL='',refreshing=false;
function shift(){return reference?refOffset:0}
const m={get currentTime(){return el.readyState?clamp(el.currentTime-shift(),0,D):wanted},get paused(){return el.paused},pause(){el.pause()}};
function source(k){return typeof offline==='undefined'?k+'.mp3?v=4':offline[k]}
const R=32000,N=347*R;
function decode(){
 if(stemJob)return stemJob;
 const ctx=new OfflineAudioContext(1,1,R);
 stemJob=Promise.all(['g1','g2','bass','keys','drum','sung','voice'].map(async k=>{
  let file=source(k),bytes;
  if(file.startsWith('data:')){
   let s=atob(file.slice(file.indexOf(',')+1)),arr=new Uint8Array(s.length);
   for(let i=0;i<s.length;i++)arr[i]=s.charCodeAt(i);
   bytes=arr.buffer
  }else bytes=await (await fetch(file)).arrayBuffer();
  let b=await ctx.decodeAudioData(bytes);
  if(Math.abs(b.length-N)>3500)throw Error(k+' 时长异常');
  return b.getChannelData(0)
 })).catch(e=>{stemJob=null;throw e});
 return stemJob
}
function wav(stems){
 const buf=new ArrayBuffer(44+2*N),h=new DataView(buf),dst=new Int16Array(buf,44);
 function tag(i,s){for(let c of s)h.setUint8(i++,c.charCodeAt(0))}
 tag(0,'RIFF');h.setUint32(4,36+2*N,true);tag(8,'WAVEfmt ');h.setUint32(16,16,true);h.setUint16(20,1,true);h.setUint16(22,1,true);h.setUint32(24,R,true);h.setUint32(28,R*2,true);h.setUint16(32,2,true);h.setUint16(34,16,true);tag(36,'data');h.setUint32(40,2*N,true);
 let sum=new Float32Array(N);
 for(let i=0;i<6;i++)if(audible(i)&&mix[i].v){
  let s=stems[i===5&&$('vocal').value==='voice'?6:i],v=mix[i].v,L=Math.min(s.length,N);
  for(let j=0;j<L;j++)sum[j]+=s[j]*v
 }
 if(met)for(let b=1;b<bars.length-1;b++)for(let q=0;q<4;q++){
  let ix=Math.round(R*(bars[b]+q*(bars[b+1]-bars[b])/4));
  for(let i=0;i<1100;i++)sum[ix+i]+=(q?.19:.31)*Math.sin(i*(q?.193:.294))*Math.exp(-i/212)
 }
 const lut=new Int16Array(65537);
 for(let i=0;i<=65536;i++)lut[i]=Math.round(32767*Math.tanh(1.1*(i-32768)/8192));
 for(let j=0;j<N;j++)dst[j]=lut[Math.min(65536,Math.max(0,Math.round(sum[j]*8192)+32768))];
 return URL.createObjectURL(new Blob([buf],{type:'audio/wav'}))
}
function stopPreview(){if(previewAudio){previewAudio.pause();previewAudio=null}}
function preview(i,n){
 stopPreview();let a=previewAudio=new Audio(source(i===5&&$('vocal').value==='live'?'sung':ids[i]));
 let offset=i===5?.11:.005;
 a.currentTime=Math.max(0,n[0]-offset);
 a.onplaying=()=>setTimeout(()=>a.pause(),1000*(Math.min(.95,Math.max(.17,n[2]))+offset));
 a.play().catch(()=>{})
}
const audible=i=>!mix[i].m&&(!mix.some(v=>v.s)||mix[i].s);
function referenceUI(){
 let b=$('compare');
 b.textContent=reference?'返回排练版 · R':refURL?'听原片 · R':'选择本机原片';
 b.classList.toggle('lit',reference);b.setAttribute('aria-pressed',String(reference));
 $('another').hidden=!refURL;
}
function changeSource(url,next,was=!el.paused){
 stopPreview();wanted=m.currentTime;el.pause();reference=next;referenceUI();
 el.src=url;el.currentTime=wanted+shift();el.playbackRate=+$('speed').value;
 if(was)el.play().catch(e=>{if(e.name!=='AbortError')status('请按播放继续')});
}
function compare(){
 if(!refURL){$('referenceFile').click();return}
 if(refreshing){status('请等声轨更新完再切换');return}
 if(!reference){backingURL=el.src;changeSource(refURL,true);status('原片对照中 · 分轨已暂停')}
 else {changeSource(backingURL,false);status('排练版 · 已恢复原有声轨设置')}
}
function openReference(file){
 if(!file)return;
 if(reference)compare();
 const url=URL.createObjectURL(file),probe=new Audio();
 probe.preload='metadata';
 probe.onerror=()=>{URL.revokeObjectURL(url);status('无法读取，请选下载目录中的 2007 现场 MP4')};
 probe.onloadedmetadata=()=>{
  const full=probe.duration>=461.05;
  if(!full&&Math.abs(probe.duration-D)>1){URL.revokeObjectURL(url);status('请选择带完整片头的现场原片，或对齐的 5:47 音频');return}
  if(refURL)URL.revokeObjectURL(refURL);
  refOffset=full?114.3:0;refURL=url;
  referenceUI();status('已载入本地对照 · 按 R 切换原片和排练版');
 };
 probe.src=url
}
$('compare').onclick=compare;
$('another').onclick=()=>$('referenceFile').click();
$('referenceFile').onchange=e=>{openReference(e.target.files[0]);e.target.value=''};
window.addEventListener('keydown',e=>{
 if(e.code==='KeyR'&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!$('help').open&&!['SELECT','INPUT'].includes(e.target.tagName)){e.preventDefault();compare()}
});
function refresh(){
 if(reference)compare();refreshing=true;
 clearTimeout(timer);let ticket=++updateId;
 status(stemJob?'混合声轨…':'首次切轨，正在解码…');
 timer=setTimeout(async()=>{
  try{
   let pcm=await decode();if(ticket!==updateId)return;
   let url=wav(pcm),was=!el.paused,old=el.src;
   wanted=m.currentTime;el.src=url;el.currentTime=wanted+shift();el.playbackRate=+$('speed').value;
   if(old.startsWith('blob:'))URL.revokeObjectURL(old);
   if(was)await el.play();
   if(ticket===updateId)status('声轨已更新')
  }catch(e){if(ticket===updateId)status('切轨失败 · '+e.message)}finally{if(ticket===updateId)refreshing=false}
 },75)
}
function uiPlay(b){$('play').innerHTML=icon(b?'pause':'play');$('play').setAttribute('aria-label',b?'暂停':'播放')}
el.onloadedmetadata=()=>{el.currentTime=wanted+shift();el.playbackRate=+$('speed').value;el.preservesPitch=true};
el.onplaying=()=>{playing=true;uiPlay(true)};
el.onpause=()=>{playing=!el.paused;uiPlay(playing)};
el.onended=()=>jump(0);
el.onseeked=()=>align(true);
el.onerror=()=>status('音频读取失败，请用 Chrome 或 Edge 打开');
el.src=source('full');
async function toggle(){
 stopPreview();
 if(!el.paused){el.pause();return}
 if(m.currentTime>=D-.01)jump(0);
 if(B!==null&&(m.currentTime<A||m.currentTime>=B))jump(A);
 try{await el.play();status(reference?'原片对照 · R 返回排练版':'空格暂停 · ← → 切换小节')}catch(e){if(e.name!=='AbortError')status('播放失败 · '+e.message)}
}
function jump(t){stopPreview();wanted=clamp(t,0,D-.01);if(el.readyState)el.currentTime=wanted+shift();align(true)}
$('play').onclick=toggle;$('seek').oninput=e=>jump(+e.target.value);
$('speed').onchange=e=>{el.playbackRate=+e.target.value;el.preservesPitch=true};
$('vocal').onchange=refresh;
$('metro').onclick=()=>{met=!met;$('metro').classList.toggle('lit',met);refresh()};
setInterval(()=>{if(reference&&playing&&B===null&&m.currentTime>=D-.02){el.pause();jump(0)}if(playing&&B!==null&&m.currentTime>=B)jump(A)},15);
function nextEntry(t){return (track===5?lyrics:parts[ids[track]]).find(n=>n[0]>t+.02)}
$('entry').onclick=()=>{let n=nextEntry(m.currentTime);if(n)jump(n[0]-(track===5?.45:0))};


$('quick').onclick=e=>{
 let b=e.target.closest('button');if(!b)return;
 if(b.id==='duo'){
  let both=mix[0].s&&mix[1].s&&mix.slice(2).every(r=>!r.s);
  mix.forEach((r,i)=>{r.s=i<2&&!both;if(i<2)r.m=false});volumes();return
 }
 if(b.dataset.to){
  if(B!==null)loop();
  choose(+b.dataset.track);jump(+b.dataset.to);setFollow(true);
  if(el.paused)toggle()
 }
};
function volumes(update=true){$('duo').classList.toggle('lit',mix[0].s&&mix[1].s&&mix.slice(2).every(r=>!r.s));
 mix.forEach((v,i)=>{
 let r=$('t'+i);r.querySelector('.mute').classList.toggle('lit',v.m);r.querySelector('.solo').classList.toggle('lit',v.s);r.querySelector('input').value=v.v*100;
 });
 if(update)refresh()
}
function choose(i){
 track=i;ids.forEach((k,j)=>$('t'+j).classList.toggle('active',j===i));
 $('part').textContent=names[i];$('type').textContent=types[i];$('notice').textContent=hints[i];
 if(innerWidth<=900)$('mixer').hidden=true;
 draw();align(true)
}
ids.forEach((k,i)=>{
 $('tracks').insertAdjacentHTML('beforeend','<div class="track" id="t'+i+'"><button class="name">'+icon(icons[k]?k:'g')+names[i]+'</button><div class="row"><button class="mute" title="静音 '+names[i]+'">M</button><button class="solo" title="独奏 '+names[i]+'">S</button><input aria-label="'+names[i]+'音量" type="range" value="'+levels[i]*100+'"></div></div>');
 let r=$('t'+i);r.querySelector('.name').onclick=()=>choose(i);
 r.querySelector('.mute').onclick=()=>{mix[i].m=!mix[i].m;if(mix[i].m)mix[i].s=false;volumes()};
 r.querySelector('.solo').onclick=()=>{mix[i].s=!mix[i].s;if(mix[i].s)mix[i].m=false;volumes()};
 r.querySelector('input').oninput=e=>{mix[i].v=e.target.value/100;volumes()};
});
$('reset').onclick=()=>{mix.forEach((v,i)=>Object.assign(v,{m:false,s:false,v:levels[i]}));volumes()};
function status(s){$('status').textContent=s}
function loop(){
 let t=m.currentTime;
 if(A===null){A=t;status('移到终点后再按一次')}
 else if(B===null){if(Math.abs(t-A)<.15){status('请先移动到另一处');return}B=Math.max(A,t);A=Math.min(A,t);jump(A);status(time(A)+' – '+time(B)+' 循环')}
 else{A=B=null;status('循环已取消')}
 $('loop').classList.toggle('lit',A!==null);$('loop').textContent=A===null?'A–B':B===null?'设 B':'取消循环';rail()
}
$('loop').onclick=loop;
$('prev').onclick=()=>jump(bars[Math.max(0,bar-1)]);$('next').onclick=()=>jump(bars[Math.min(bars.length-2,bar+1)]);
$('section').innerHTML=sections.map(([b,l])=>'<option value="'+b+'">'+l+'</option>').join('');
$('section').onchange=e=>jump(bars[+e.target.value]);
lyrics.forEach(([t,l],i)=>{let b=document.createElement('button');b.id='l'+i;b.innerHTML='<small>'+time(t)+'</small>';b.append(l);b.onclick=()=>{jump(t-.11);if(innerWidth<=900)show(false)};$('lines').append(b)});
function show(on){$('lyrics').hidden=!on;$('showLyrics').classList.toggle('lit',on);if(on)$('mixer').hidden=innerWidth<=900;setTimeout(()=>{draw();align(true)},30)}
$('showLyrics').onclick=()=>show($('lyrics').hidden);$('close').onclick=()=>show(false);
$('menu').onclick=()=>{show(false);$('mixer').hidden=!$('mixer').hidden};
$('paper').addEventListener('pointerdown',e=>{if(innerWidth<=900&&e.target!==$('menu'))$('mixer').hidden=true});
$('info').onclick=()=>$('help').showModal();$('done').onclick=()=>$('help').close();$('print').onclick=()=>{m.pause();print()};
function setFollow(b){follow=b;$('follow').classList.toggle('lit',b)}
$('follow').onclick=()=>{setFollow(!follow);if(follow)align(true)};
for(let e of ['wheel','touchmove'])$('scroll').addEventListener(e,()=>{if(playing)setFollow(false)},{passive:true});
for(let e of ['wheel','touchmove'])$('lines').addEventListener(e,()=>scrollWait=Date.now()+5000,{passive:true});
for(let f of ['plus','minus'])$(f).onclick=()=>{zoom=clamp(zoom+(f==='plus'?.15:-.15),.65,1.75);draw();align(true)};
document.onkeydown=e=>{if($('help').open||e.target.tagName==='SELECT'||e.target.tagName==='INPUT'&&e.code!=='Space')return;
 let b={Space:'play',ArrowLeft:'prev',ArrowRight:'next',KeyL:'loop',KeyM:'metro'}[e.code];if(b){e.preventDefault();$(b).click()}};
const density=new Float32Array(800);
queue.forEach(e=>{if(e.i<6)density[Math.floor(e.n[0]/D*800)]+=e.n[3]});
function rail(){
 let canvas=$('wave'),w=canvas.clientWidth,h=canvas.clientHeight;if(!w)return;
 let c=canvas.getContext('2d');canvas.width=w*2;canvas.height=h*2;c.scale(2,2);let x=t=>t/D*w;
 if(A!==null){c.fillStyle='#ffc25844';c.fillRect(x(A),0,B===null?3:x(B)-x(A),h)}
 for(let i=0;i<w;i+=3){let k=Math.floor(i/w*800),z=Math.min(h-4,4+Math.sqrt(density[k]+(density[k+1]||0))*.79);c.fillStyle=i<=x(m.currentTime)?'#ffbf55':'#647b94';c.fillRect(i,(h-z)/2,2,z)}
 c.fillStyle='#c8d9e7';for(let [b] of sections)c.fillRect(x(bars[b]),0,1,7);
 c.fillStyle='#ffbd54';c.fillRect(x(m.currentTime),0,2,h)
}

