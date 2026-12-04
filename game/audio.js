const motifs=[
 [0,4,7,9,7,4,2,0,5,7,4,2,0,2,-3,2],[0,2,5,9,7,2,0,-3,0,5,7,10,9,5,2,0],
 [0,3,2,-2,0,7,5,3,-4,-2,0,3,2,0,-2,-5],[0,7,10,12,10,7,5,2,0,3,7,9,7,3,2,-2],
 [0,3,5,6,7,3,0,-2,-5,0,3,6,5,3,2,0],[0,4,7,11,12,11,7,4,2,6,9,12,11,7,4,0]
];
export function createAudio(){
 let ctx=null, bus=null, clock=null,step=0,next=0,chapter=0,battle=false,muted=false,paused=false,ending=false,closed=false;
 function ambience(at){
  const roots=[43,36,35,49,31,47], voices=['sine','sine','triangle','sine','triangle','sine'];
  const root=roots[chapter],voice=voices[chapter];
  tone(root,at,2.9,voice,.042,chapter===1?.72:.98,-.48);
  tone(root+7,at+.35,2.55,'sine',.033,1.04,.45);
  if(chapter===0||chapter===3)tone(root+30,at+1.08,.40,'sine',.016,.83,.58);
  if(chapter===2||chapter===4)tone(root+15,at+.72,.22,'triangle',.025,.52,-.61);
 }
 function tone(note,at,duration,voice='triangle',volume=.12,fall=0,pan=0){
  if(!ctx||!bus||muted||paused)return;
  const osc=ctx.createOscillator(),env=ctx.createGain(),hz=440*2**((note-69)/12);osc.type=voice;
  osc.frequency.setValueAtTime(hz,at);if(fall)osc.frequency.exponentialRampToValueAtTime(Math.max(22,hz*fall),at+duration);
  env.gain.setValueAtTime(.0001,at);env.gain.exponentialRampToValueAtTime(Math.max(.0002,volume),at+.009);env.gain.exponentialRampToValueAtTime(.0001,at+duration);
  osc.connect(env);if(ctx.createStereoPanner){const p=ctx.createStereoPanner();p.pan.value=pan;env.connect(p);p.connect(bus);}else env.connect(bus);
  osc.start(at);osc.stop(at+duration+.02);
 }
 function tick(){
  if(!ctx||muted||paused||ctx.state!=='running')return;
  if(next<ctx.currentTime-.2)next=ctx.currentTime+.04;
  while(next<ctx.currentTime+.28){const m=motifs[chapter],i=step%16,key=[54,55,50,57,50,56][chapter],bar=Math.floor(step/8)%4,root=[0,-5,-3,-2][bar],tempo=battle?.19:.30;
   if(step%16===0&&!battle)ambience(next);
   if(step%2===0||battle||i===13)tone(key+12+m[i]+(ending?12:0),next,tempo*(battle?1.2:2.5),battle?'square':'triangle',battle?.022:.11,0,i%2?.2:-.2);
   if(step%4===0)tone(key-12+root,next,tempo*3.7,'triangle',.13);
   if(step%8===2||step%8===5)tone(key+root+(step%8===2?7:12),next,tempo*1.3,'sine',.07,0,-.45);
   if(step%8===7)tone(key+19+m[(i+4)%16],next,tempo*2.6,'sine',.035,0,.6);
   if(battle&&step%4===0)tone(38,next,.11,'triangle',.24,.26);
   if(battle&&step%2===1)tone(78,next,.035,'sawtooth',.016,.4);
   next+=tempo;step++;
  }
 }
 function unlock(){if(closed)return;try{if(!ctx){const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;ctx=new AC();bus=ctx.createGain();bus.gain.value=muted?0:.47;bus.connect(ctx.destination);clock=setInterval(tick,140);}if(!muted&&!paused&&ctx.state!=='running'){void ctx.resume().catch(()=>{});next=ctx.currentTime+.02;}}catch{}}
 function sfx(kind){
  if(!ctx||muted||paused)return;const at=ctx.currentTime+.002;
  const series={attack:[[78,.075,'sawtooth',.09,.35]],cast:[[67,.13,'triangle',.2,1.55],[82,.16,'sine',.13,.75]],hit:[[43,.075,'square',.08,.57]],hurt:[[49,.19,'sawtooth',.07,.48]],parry:[[82,.10,'triangle',.3],[95,.28,'sine',.2]],step:[[56,.05,'triangle',.055,.5]],dash:[[68,.12,'triangle',.11,.36]],gather:[[76,.12,'sine',.22],[83,.23,'sine',.18]],seal:[[66,.2,'triangle',.18],[73,.22,'triangle',.17],[78,.42,'sine',.2]],victory:[[60,.25,'triangle',.19],[64,.25,'triangle',.19],[67,.25,'triangle',.2],[72,.65,'triangle',.21]],warn:[[48,.18,'triangle',.14,.7]],level:[[72,.16,'triangle',.21],[76,.16,'triangle',.21],[83,.4,'sine',.21]],heal:[[67,.22,'sine',.18],[74,.3,'sine',.18]],ui:[[72,.07,'triangle',.1]]};
  (series[kind]||[]).forEach(([n,d,v,vol,f],i)=>tone(n,at+i*.09,d,v,vol,f||0));
 }
 return {unlock,sfx,scene(c,b,e=false){chapter=c;battle=b;ending=e;},setMuted(v){muted=!!v;if(bus)bus.gain.value=muted?0:.47;},pause(v){paused=!!v;if(ctx){if(v)void ctx.suspend().catch(()=>{});else if(!muted)void ctx.resume().catch(()=>{});}},destroy(){closed=true;clearInterval(clock);if(ctx)void ctx.close().catch(()=>{});}};
}
