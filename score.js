const drumNames={36:'底鼓',38:'军鼓',42:'闭镲',43:'低通鼓',45:'通鼓',46:'开镲',49:'碎音镲'};
const pitch=p=>'C D♭ D E♭ E F G♭ G A♭ A B♭ B'.split(' ')[p%12]+(Math.floor(p/12)-1);
const step=p=>Math.floor(p/12)*7+[0,1,1,2,2,3,4,4,5,5,6,6][p%12];
const fmt=n=>+n.toFixed(2);
const line=(a,b,c,d,w=1,color='#738090')=>'<path stroke="'+color+'" stroke-width="'+w+'" d="M'+fmt(a)+' '+fmt(b)+'L'+fmt(c)+' '+fmt(d)+'" pointer-events="none"/>';
const txt=(x,y,t,size=14,color='currentColor',weight=500,cls='',anchor='middle')=>'<text pointer-events="none" x="'+fmt(x)+'" y="'+fmt(y)+'" text-anchor="'+anchor+'" fill="'+color+'" font-size="'+size+'" font-weight="'+weight+'" class="'+cls+'">'+t+'</text>';
const sm=(x,y,t,z=40)=>txt(x,y,t,z,'currentColor',400,'music','start');
let coord=[],rows=[],activeNotes=[],lastPaint=0;
function draw(){
 let sheet=$('sheet'),W=Math.max(315,sheet.clientWidth/zoom),k=ids[track],tab=track<=2,dr=track===4,keys=track===3,vs=track===5;
 let lns=tab?(track===2?4:6):5,space=tab?15:10,top=keys?79:vs?86:dr?92:60,bot=top+space*(lns-1),H=bot+(keys?110:vs?62:58),pad=tab?39:54;
 let by=bars.slice(1).map(()=>[]),events=parts[k];
 events.forEach((n,j)=>{let i=idx(bars,n[0]);i=Math.min(by.length-1,i);by[i].push([n,j])});
 let items=by.map((arr,i)=>{
 let groups=[];
 for(let [n,j] of arr){
  let q=groups.at(-1);if(!q||n[0]-q.t>(tab?.013:.026)){q={t:n[0],nodes:[]};groups.push(q)}q.nodes.push([n,j])
 }
 let w=clamp(Math.max(i===0?83:185,groups.length*(tab?24:21)+42),60,W-pad);
 return {i,groups,w}
 });
 let lines=[],cur=[],width=0;
 for(let item of items){
 let at=sections.some(([b])=>b===item.i);
 if(cur.length&&(width+item.w>W-pad||at&&cur.length>1||cur.length>=4)){lines.push(cur);cur=[];width=0}
 cur.push(item);width+=item.w
 }
 if(cur.length)lines.push(cur);
 let html='';coord=[];rows=[];lastRow=-1;bar=-1;activeNotes=[];
 for(let [ri,measures] of lines.entries()){
 let x=pad,sum=measures.reduce((s,a)=>s+a.w,0),factor=(W-pad-3)/sum;
 let back='',front='',marks='';
 const staff=(y,n=lns)=>{for(let j=0;j<n;j++)front+=line(pad-5,y+j*space,W-3,y+j*space,.88);front+=line(pad-5,y,pad-5,y+(n-1)*space,1.3,'#21334b')};
 staff(top);if(keys)staff(top+89);
 if(tab)for(let [j,v] of (track===2?'GDAE':'EBGDAE').split('').entries())front+=txt(16,top+space*j+4,v,13,'#64788e',600);
 else{
 front+=sm(1,top+(dr?21:30),dr?'&#xe069;':'&#xe050;');
 if(keys)front+=sm(2,top+99,'&#xe062;');
 if(!dr)front+=sm(32,top+20,'&#xe260;',35);
 if(keys)front+=sm(32,top+119,'&#xe260;',35);
 }
 for(let {i,w,groups} of measures){
 let ww=w*factor,r=x+ww,st=bars[i],en=bars[i+1],sec=sections.find(z=>z[0]===i);
 back+='<rect class="measure" id="b'+i+'" data-bar="'+i+'" x="'+x+'" y="4" width="'+ww+'" height="'+(H-7)+'" rx="4"/>';
 front+=line(r,top,r,keys?bot+89:bot,1.3,'#314359');
 front+=txt(x+5,top-(dr?56:vs?46:15),i||'弱起',13,'#6f8196',600,'','start');
 if(sec)front+=txt(x+3,17,sec[1],14,'#1165b5',700,'','start');
 if(chords[i]&&!dr){let cs=chords[i].split(/ +/);cs.forEach((c,ci)=>front+=txt(x+ww*(cs.length===1?.53:ci?.73:.28),top-(vs?46:16),c,15,'#1d344c',650))}
 let dur=en-st,points=[[st,x+2]],gap=Math.min(tab?23:20,(ww-27)/Math.max(1,groups.length-1)),prev=x-30;
 let under=events.some(n=>n[0]<st&&n[0]+n[2]>st+.1);
 if(tab||dr){
 for(let z=1;z<4&&i>0;z++){
 let qx=x+15+(ww-29)*z/4;
 front+=line(qx,top-3,qx,bot+4,.6,'#cad7e5');
 }
 }
 if(!groups.length){
 let cy=top+(lns-1)*space/2;
 front+=under?txt(x+ww/2,cy+4,'延音',13,'#4d6889',500,'fret'):sm(x+ww/2-6,top+space,'&#xe4e3;');
 if(keys&&!under)front+=sm(x+ww/2-6,top+99,'&#xe4e3;')
 }
 let beams=[],accidentals=new Map();
 for(let [j,g] of groups.entries()){
 let xx=clamp(x+15+(ww-29)*(g.t-st)/dur,prev+gap,r-14-gap*(groups.length-1-j));prev=xx;
 points.push([Math.max(st,g.t),xx]);
 let maxd=Math.max(...g.nodes.map(([n])=>n[2])),unit=60/101.337,bt=maxd/unit,tail=bt<.36?2:bt<.74?1:0;
 if(dr||tab&&bt<1.6){
 let distance=((groups[j+1]?.t??en)-g.t)/unit;
 let value=dr?distance:Math.min(distance,bt<.23&&distance>.32?distance:Math.max(bt,distance*.7));
 tail=value<.187?3:value<.37?2:value<.76?1:0;
 }
 let yy=[],tech=new Set(),low=0;
 for(let [n,ind] of g.nodes){
 let [t,p,d,v,s,f,h]=n,isb=keys&&p<60,bottom=isb?bot+89:bot,ref=isb?43:64;
 let y=tab?top+(s-1)*space:dr?top+({36:35,38:15,42:-5,43:30,45:25,46:-5,49:-15}[p]??20):bottom-5*(step(p+(vs?12:0))-step(ref));
 yy.push(y);if(isb)low++;
 let label=time(t)+' · '+(dr?drumNames[p]:pitch(p))+(tab?' · '+s+' 弦 '+f+' 品':'')+' · '+d.toFixed(2)+'s';
 let nd='<g class="note" id="n'+ind+'" data-note="'+ind+'" '+(s==='sax'?'style="color:#1168c6"':'')+'><title>'+label+'</title><rect class="hit" x="'+(xx-10)+'" y="'+(y-(tab?7.5:6))+'" width="20" height="'+(tab?15:12)+'" rx="4"/>';
 if(tab){
 nd+=txt(xx,y+5,f,15,'currentColor',700,'fret');
 if(h)tech.add(h)
 }else{
 for(let a=bottom+10;a<=y;a+=10)front+=line(xx-9,a,xx+9,a,1.1);
 for(let a=bottom-50;a>=y;a-=10)front+=line(xx-9,a,xx+9,a,1.1);
 let flat=[1,3,6,8,10].includes(p%12);
 let prior=accidentals.get(step(p))??(p%12===10||p%12===11);
 let accidental=(!dr&&flat!==prior)?(flat?'&#xe260;':'&#xe261;'):'';
 accidentals.set(step(p),flat);
 if(accidental)nd+=sm(xx-15,y,accidental,30);
 if(dr&&[42,46,49].includes(p))nd+=sm(xx-5,y,p===46?'&#xe0b3;':p===49?'&#xe0a9;':'&#xe0a9;',40);
 else nd+=sm(xx-6,y,bt>=3.6?'&#xe0a2;':bt>=1.7?'&#xe0a3;':'&#xe0a4;',40);
 if(p===49&&dr)nd+=txt(xx,y-10,'✳',11);
 }
 marks+=nd+'</g>'
 }
 let ymin=Math.min(...yy),ymax=Math.max(...yy);
 if(tab){
 if(tech.size)front+=txt(xx,ymin-9,[...tech].join(''),12,'#2362ab',700,'fret');
 if(bt<3.65)front+=line(xx,bot+10,xx,bot+31,1.45,'#1b293a');
 if(bt>=1.7)front+=sm(xx-5,bot+34,bt>=3.65?'&#xe0a2;':'&#xe0a3;',32);
 beams.push({x:xx,y:bot+31,tail,beat:Math.floor((g.t-st+.055)/unit)})
 }else{
 let up=dr||ymin>top+20&&!low||low===g.nodes.length&&ymin>top+109;
 if(dr){
 let stemx=xx+5;
 front+=line(stemx,ymax,stemx,top-36,1.35,'#192738');
 beams.push({x:stemx,y:top-36,tail,beat:Math.floor((g.t-st+.055)/unit)})
 }else if(bt<3.65){
 let stemx=xx+(up?5:-5),end=up?ymin-27:ymax+27;
 if(keys&&low>0&&low<yy.length){
 let hi=yy.filter(y=>y<top+68),lo=yy.filter(y=>y>=top+68);
 front+=line(xx-5,Math.min(...hi),xx-5,Math.max(...hi)+22,1.3,'#203046');
 front+=line(xx+5,Math.max(...lo),xx+5,Math.min(...lo)-22,1.3,'#203046')
 }else{
 front+=line(stemx,up?ymax:ymin,stemx,end,1.35,'#192738');
 if(tail)front+=sm(stemx,end,tail===1?(up?'&#xe240;':'&#xe241;'):(up?'&#xe242;':'&#xe243;'),32)
 }
 }
 }
 }
 for(let [j,q] of beams.entries())for(let a=0;a<q.tail;a++){
 let nx=beams[j+1],pr=beams[j-1],join=nx&&nx.beat===q.beat&&nx.tail>a;
 if(join||!pr||pr.beat!==q.beat||pr.tail<=a)front+=line(q.x,q.y+(dr?5:-5)*a,join?nx.x:q.x+7,q.y+(dr?5:-5)*a,3,'#1b293a')
 }
 points.push([en,r-1]);coord[i]={x,w:ww,ri,points,notes:by[i]};x=r;
 }
 html+='<svg id="row'+ri+'" viewBox="0 0 '+W+' '+H+'" xmlns="http://www.w3.org/2000/svg">'+back+front+marks+'<line id="pos'+ri+'" y1="27" y2="'+(H-8)+'" class="cursor" visibility="hidden"/></svg>';
 }
 sheet.innerHTML=html;rail()
}
$('sheet').onclick=async e=>{
 let g=e.target.closest('[data-note]');
 if(g){
 let j=+g.dataset.note,k=ids[track],n=parts[k][j];jump(n[0]);g.classList.add('on');activeNotes.push(g);status(time(n[0])+'　'+(track===4?drumNames[n[1]]:pitch(n[1]))+'　'+n[2].toFixed(2)+' s');
 if(m.paused){selected=j;try{await load();if(m.paused&&selected===j&&!(track===5&&$('vocal').value==='live'))trigger({k:k==='keys'?n[4]:k,i:track,n:[n[0],n[1],Math.min(n[2],.65),n[3]]},ctx.currentTime,0,true)}catch{status('采样加载失败')}}
 }else if(e.target.dataset.bar!==undefined){let i=+e.target.dataset.bar;jump(bars[i])}
};
function align(force=false){
 let t=m.currentTime,b=Math.min(coord.length-1,idx(bars,t));if(b<0)return;
 let {ri,points,notes}=coord[b];
 if(bar!==b||force){
 $('b'+bar)?.classList.remove('current');$('b'+b).classList.add('current');bar=b;
 $('barno').textContent=b?'第 '+b+' / 146 小节':'弱起';$('section').selectedIndex=secOf(b);$('now').textContent=sections[secOf(b)][1];
 }
 let nxt=parts[ids[track]].find(n=>n[0]>t+.02);
 $('entry').hidden=!nxt||nxt[0]-t<5;
 if(nxt&&!$('entry').hidden)$('entry').textContent='入点 '+time(nxt[0]);
 if(ri!==lastRow||force){
 $('pos'+lastRow)?.setAttribute('visibility','hidden');lastRow=ri;
 let row=$('row'+ri),box=$('scroll'),dy=row.getBoundingClientRect().top-box.getBoundingClientRect().top;
 if((follow||force)&&(dy<0||dy+row.clientHeight>box.clientHeight-8||force&&b===0))box.scrollTo({top:b===0?0:box.scrollTop+dy-box.clientHeight*.2,behavior:force?'instant':'smooth'})
 }
 let j=clamp(points.findLastIndex(z=>z[0]<=t),0,points.length-2),[u,x]=points[j],[v,y]=points[j+1];
 let pos=x+(y-x)*clamp((t-u)/Math.max(.0001,v-u),0,1);
 let cursor=$('pos'+ri);cursor.setAttribute('visibility','visible');cursor.setAttribute('x1',pos);cursor.setAttribute('x2',pos);
 for(let el of activeNotes)el.classList.remove('on');activeNotes=[];
 for(let [n,i] of notes)if(t>=n[0]-.018&&t<n[0]+Math.max(.09,n[2])){let el=$('n'+i);el.classList.add('on');activeNotes.push(el)}
 let li=lyrics.findLastIndex(z=>z[0]<=t+.025);
 if(li!==lyric||force){
 $('l'+lyric)?.classList.remove('lit');lyric=li;
 let el=$('l'+li);if(el){el.classList.add('lit');if(Date.now()>scrollWait||force){let holder=$('lines');holder.scrollTo({top:holder.scrollTop+el.getBoundingClientRect().top-holder.getBoundingClientRect().top-holder.clientHeight*.29,behavior:force?'instant':'smooth'})}}
 }
 $('clock').textContent=time(t);$('seek').value=t;if(force||performance.now()-lastPaint>105){rail();lastPaint=performance.now()}
}
let resizeTimer;function layout(){
 $('mixer').hidden=innerWidth<=900;$('lyrics').hidden=innerWidth<=1150;$('showLyrics').classList.toggle('lit',!$('lyrics').hidden);draw();align(true)
}
window.onresize=()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(layout,180)};
$('mixer').hidden=innerWidth<=900;$('lyrics').hidden=innerWidth<=1150;$('showLyrics').classList.toggle('lit',!$('lyrics').hidden);choose(0);volumes();
function tick(){if(playing)align();requestAnimationFrame(tick)}tick()
