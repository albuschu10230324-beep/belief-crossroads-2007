'use strict';
const $=id=>document.getElementById(id), {bars,sections,lyrics,parts,samples,chords}=song,ids=Object.keys(parts),names=['主奏吉他','伴奏吉他','Bass · 简化','键盘 / 萨克斯','鼓组','主唱'],types=['标准调弦 · E A D G B E','标准调弦 · E A D G B E','四弦 · E A D G','实音 · 风琴 / 萨克斯','GM · 鼓谱','旋律参考 · 高八度记谱'];
const hints=['/ 上滑　＼ 下滑　h 击弦　p 勾弦　b 推弦　~ 揉弦','清音电吉他 · 空白处表示休止或未确认的声部','保留主要根音和停顿，省略快速装饰音','蓝色音符为萨克斯音色，黑色为风琴。按实际音高演奏。','× 踩镲　○ 开镲　✳ 碎音镲　实心符头为鼓皮','主唱旋律由原唱估计。右侧歌词可逐句跳转。'];
const icons={g:'M16 6l3-4 3 2-3 4-2 0-6 7 0 4-4 3-4-1-2-4 2-4 4-1 2-4 4 1z M7 16l10-10 M5 15l4 4',keys:'M2 5h20v14H2z M7 5v14M12 5v14M17 5v14M6 5v8h2V5M16 5v8h2V5',drum:'M3 10Q12 6 21 10V18Q12 22 3 18Z M3 10Q12 14 21 10 M3 11l5 8 4-7 4 7 5-8M6 2l9 7M18 2l-9 7',voice:'M9 5a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0zM5 10a7 7 0 0 0 14 0M12 17v5M9 22h6',metro:'M4 21L10 3h4l6 18zM12 16l8-12M7 16h10',prev:'M6 5v14M19 5L8 12l11 7Z',next:'M18 5v14M5 5l11 7-11 7Z',play:'M7 4l13 8-13 8z',pause:'M6 4h4v16H6zM14 4h4v16h-4z'};
const icon=k=>'<svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" fill="'+(['play','pause','prev','next'].includes(k)?'currentColor':'none')+'"><path d="'+icons[k]+'"/></svg>';
for(let k of ['play','next','prev','metro'])$(k).innerHTML=icon(k);
const time=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0'), clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),idx=(a,t)=>Math.max(0,a.findLastIndex(z=>z<=t)),secOf=i=>sections.findLastIndex(z=>z[0]<=i);
let track=0,zoom=1,follow=true,lyric=-1,bar=-1,lastRow=-1,met=false,A=null,B=null,scrollWait=0,selected=null;
const m=$('singer'),D=347,levels=[.72,.59,.8,.57,.77,.84],mix=levels.map(v=>({v,m:false,s:false})),banks={},gains=[],jobs=new Set();
let ctx,master,output,busy=false,ready=false,queue=[],qi=0,playing=false,last=-1;
let wanted=0;
async function prime(){
 const r=await fetch('singer.m4a');if(!r.ok)throw Error('原唱文件不可用');
 const a=await r.blob();
 m.src=URL.createObjectURL(new Blob([a],{type:'audio/mp4'}));
 await new Promise((yes,no)=>{m.onloadedmetadata=yes;m.onerror=()=>no(Error('浏览器无法解码原唱'))});
 m.playbackRate=+$('speed').value;
 if(wanted)m.currentTime=wanted;
 return true
}
let primed=prime().catch(e=>{status(e.message);return false});
const audible=i=>!mix[i].m&&(!mix.some(v=>v.s)||mix[i].s);
function volumes(){
 mix.forEach((v,i)=>{
 let r=$('t'+i);r.querySelector('.mute').classList.toggle('lit',v.m);r.querySelector('.solo').classList.toggle('lit',v.s);r.querySelector('input').value=v.v*100;
 if(ctx)gains[i].gain.setTargetAtTime(audible(i)?v.v:0,ctx.currentTime,.01);
 });
 if(output)output.gain.setTargetAtTime($('vocal').value==='live'?1:0,ctx.currentTime,.008);
}
$('entry').onclick=()=>{let n=parts[ids[track]].find(n=>n[0]>m.currentTime+.02);if(n)jump(n[0])};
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
async function load(){
 if(!ctx){
 ctx=new AudioContext();master=ctx.createDynamicsCompressor();master.threshold.value=-12;master.ratio.value=5;master.connect(ctx.destination);
 for(let i=0;i<6;i++){
 let g=ctx.createGain(),p=ctx.createStereoPanner();p.pan.value=[-.17,.28,0,-.25,0,0][i];g.connect(p).connect(master);gains.push(g)
 }
 output=ctx.createGain();ctx.createMediaElementSource(m).connect(output).connect(gains[5]);volumes()
 }
 await ctx.resume();if(!await primed)throw Error("无法读取原唱，请刷新页面");
 if(!ready){
 status('载入乐器采样…');
 await Promise.all(Object.keys(samples).map(async k=>{if(banks[k])return;let r=await fetch(k+'.mp3');if(!r.ok)throw Error(k);banks[k]=await ctx.decodeAudioData(await r.arrayBuffer())}));
 ready=true;status('采样就绪')
 }
}
function stopNotes(){for(let n of jobs){try{n.stop()}catch{}}jobs.clear();last=-1}
function trigger(ev,at,skip=0,preview=false){
 let {k,i,n}=ev,[t,p,d,v]=n,ind=samples[k].indexOf(p);if(ind<0||!banks[k]||skip>2.92&&d<3)return;
 let src=ctx.createBufferSource(),g=ctx.createGain();src.buffer=banks[k];src.connect(g).connect(preview||i===6?master:gains[i]);
 let dur=Math.max(.04,(d-skip)/m.playbackRate),dr=k==='drum',tail=dr?(p===42?.08:p===46?.34:p===49?1.35:.29):.08;
 let vol=(preview?.35:[.44,.32,.59,.31,.59,.4,.19][i])*Math.pow(v/107,1.55);
 if(dr&&p===42)vol*=.53;
 g.gain.setValueAtTime(.0001,at);g.gain.linearRampToValueAtTime(vol,at+.004);
 if(!dr&&dur+tail>2.91-skip){src.loop=true;src.loopStart=3*ind+1.5;src.loopEnd=3*ind+2.9}
 if((n[6]==='/'||n[6]==='\\')&&!skip){
 const delta=n[6]==='/'?-155:155;
 src.detune.setValueAtTime(delta,at);src.detune.linearRampToValueAtTime(0,at+Math.min(.08,dur*.4))
 }
 if(n[6]==='~'||n[6]==='b'){
 if(n[6]==='~')for(let l=.12;l<dur;l+=.08)src.detune.linearRampToValueAtTime(Math.sin(38*l)*23,at+l);
 else{src.detune.setValueAtTime(-100,at);src.detune.linearRampToValueAtTime(0,at+Math.min(.12,dur*.6))}
 }
 if(dr)dur=Math.min(dur,.16);
 g.gain.setValueAtTime(vol,at+dur);g.gain.exponentialRampToValueAtTime(.0001,at+dur+tail);
 src.start(at,3*ind+(skip>2.92?1.5+(skip-1.5)%1.4:skip));src.stop(at+Math.min(src.loop?99:2.99-skip,dur+tail+.01));jobs.add(src);src.onended=()=>jobs.delete(src)
}
function events(){
 queue=[];ids.forEach((k,i)=>parts[k].forEach(n=>queue.push({k:k==='keys'?n[4]:k,i,n})));
 for(let j=1;j<bars.length-1;j++)for(let beat=0;beat<4;beat++)queue.push({k:'drum',i:6,n:[bars[j]+beat*60/101.337,beat?77:76,.07,beat?75:102]});
 queue.sort((a,b)=>a.n[0]-b.n[0])
}
function schedule(){
 if(!ready||!playing||m.seeking||m.paused||m.readyState<2)return;
 let t=m.currentTime,r=m.playbackRate,base=ctx.currentTime;
 if(B!==null&&t>=B){jump(A);return}
 if(last<0||t<last-.03||t-last>.23){
 stopNotes();qi=queue.findIndex(e=>e.n[0]>=t-.039);
 if(qi<0)qi=queue.length;
 for(let j=qi-1;j>=0&&queue[j].n[0]>t-6;j--){
 let e=queue[j];if((e.i<4||e.i===5&&$('vocal').value==='voice')&&e.n[0]+e.n[2]>t+.04)trigger(e,base,t-e.n[0])
 }
 }
 last=t;
 while(qi<queue.length&&queue[qi].n[0]<t+.105*r){
 let e=queue[qi++];if(e.i===5&&$('vocal').value==='live'||e.i===6&&!met||B!==null&&e.n[0]>=B)continue;
 trigger(e,base+Math.max(0,(e.n[0]-t)/r))
 }
}
setInterval(schedule,22);events();
function uiPlay(b){$('play').innerHTML=icon(b?'pause':'play');$('play').setAttribute('aria-label',b?'暂停':'播放')}
m.onplaying=()=>{playing=true;uiPlay(true);schedule()};m.onwaiting=()=>{playing=false;stopNotes()};m.onpause=()=>{playing=false;uiPlay(false);stopNotes()};m.onended=()=>jump(0);
m.onseeking=stopNotes;m.onseeked=()=>{schedule();align(true)};
async function toggle(){
 if(busy)return;if(!m.paused){m.pause();return}
 busy=true;$('play').disabled=true;
 try{await load();if(m.currentTime>=D-.01)jump(0);if(B!==null&&(m.currentTime<A||m.currentTime>=B))jump(A);await m.play();status('空格暂停 · ← → 切换小节')}catch(e){status('播放失败，请重试 · '+e.message)}finally{busy=false;$('play').disabled=false}
}
function jump(t){
 stopNotes();wanted=clamp(t,0,D-.01);if(m.readyState)m.currentTime=wanted;align(true)
}
$('play').onclick=toggle;$('seek').oninput=e=>jump(+e.target.value);
$('speed').onchange=e=>{m.playbackRate=+e.target.value;m.preservesPitch=true;stopNotes()};
$('vocal').onchange=()=>{volumes();stopNotes()};
$('metro').onclick=()=>{met=!met;$('metro').classList.toggle('lit',met);stopNotes()};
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
lyrics.forEach(([t,l],i)=>{let b=document.createElement('button');b.id='l'+i;b.innerHTML='<small>'+time(t)+'</small>';b.append(l);b.onclick=()=>{jump(t);if(innerWidth<=900)show(false)};$('lines').append(b)});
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

