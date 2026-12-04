import {TILE,MAP_W,MAP_H,biome,rand,hash} from './world.js';
const ink='#202937', light='#fff0b7';
function rect(g,x,y,w,h,c){g.fillStyle=c;g.fillRect(Math.round(x),Math.round(y),w,h);}
function poly(g,p,c){g.fillStyle=c;g.beginPath();g.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=2)g.lineTo(p[i],p[i+1]);g.closePath();g.fill();}
function surface(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c;}
function shadow(g,x,y,w){rect(g,x-w,y-1,w*2,3,'#24363755');rect(g,x-w+3,y+2,w*2-6,1,'#20303735');}
function imagePixels(g,rows,p,x,y){for(let i=0;i<rows.length;i++){let row=rows[i];for(let j=0;j<row.length;j++){let k=row[j];if(p[k])rect(g,x+j,y+i,1,1,p[k]);}}}
const hero=[
'     0000      ','   00211100    ','  0222111120   ',' 021211122120  ',' 02222122220   ','  022444440    ','  044404040    ','   0444440     ','   05666000    ','  0555656500   ',' 05575565540   ','  046555540    ','   0666660     ','   0775770     ','   0770770     ','   0880880     '];
const mage=['       00      ','      0330     ','     03330     ','    0332330    ','   032223330   ','  03333333330  ',' 0000222000000 ','   0444440     ','   0404040     ','    044400     ','   0363360     ','  033633360    ',' 03336333640   ',' 0336333330    ','  033633330    ',' 03336333330   ','  08800880     '];
const wolf=['   00    00    ','  0120  0210   ','  0122002210   ','  0222222220   ',' 022112211220  ','  0231221320   ',' 022222222220  ','  0221441220   ','  021111120    ',' 02222222220   ',' 02202202220   ',' 0110  0110    '];
const moth=[' 00       00   ',' 0120   0210   ',' 01220 02210   ','  012202210    ','   0220220     ','  022333220    ',' 02221312220   ',' 01201110210   ',' 00  030  00   ','      0        '];
const stone=['     00000     ','   022222200   ','  02112111220  ','  02222221220  ','  0223003220   ','   022222220   ','  02111112220  ',' 0212112121220 ',' 0222212122220 ',' 0110222220110 ','  00 02220 00  ','    0220220    ','   011001120   '];
const wisp=['      02       ','    0220   0   ','   022200 20   ','  0211120220   ',' 0221212220    ',' 02111112220   ',' 0213331120    ',' 02113311220   ','  021111220    ','  02212220     ','    0220       ','      0        '];
const spear=['     0000      ','    022220     ','   02112220    ','   02222220    ','   02303320    ','    022220     ','   01122120    ',' 02221221220   ',' 02221122120   ',' 02122222120   ','  000222200    ','    0220220    ','   01100110    '];
const stag=['  20       02   ',' 220   0   022  ','  222 020 222   ','  02222222220   ','   021121120    ','  02222222220   ','   023003320    ','  02121121220   ',' 0221211121220  ',' 0212212122120  ',' 0110222220110  ','  00 02220 00   ','    0220220     ','   011001120    '];
const monsterKinds=[wolf,moth,stone,wisp,spear,stag];
let guardians;
export function drawUnit(g,u,t,chapter=0){
  const b=biome[chapter],x=Math.round(u.x),y=Math.round(u.y);
  const player=!!u.job,boss=u.boss, scale=boss?(u.final?2.45:1.85):player?1.3:1.2;
  const walk=u.moving?Math.floor(t*9)%2:0;
  shadow(g,x,y,boss?14:8);
  if(u.final){
    if(!guardians){guardians=new Image();guardians.src=new URL('../assets/guardians.png',import.meta.url).href;}
    if(guardians.complete&&guardians.naturalWidth){
      const size=chapter===1?67:58, float=chapter===1||chapter===5?2+Math.round(Math.sin(t*3)*2):walk;
      g.save();g.translate(x,y-float);g.scale(u.face<0?-1:1,1);
      g.drawImage(guardians,chapter*80,u.flash>0?80:0,80,80,-size/2,-size+2,size,size);g.restore();
      if(u.hp<u.maxHp){rect(g,x-16,y-size-3,32,2,ink);rect(g,x-16,y-size-3,32*Math.max(0,u.hp/u.maxHp),2,'#ffb28a');}
      return;
    }
  }
  g.save();g.translate(x,y);g.scale(u.face<0?-scale:scale,scale);g.translate(0,-walk);
  const swing=player&&u.swing>0?Math.sin(Math.min(1,u.swing/.23)*Math.PI):0;
  if(swing){g.translate(Math.round(swing*(u.combo===2?3:2)),0);g.transform(1,0,-swing*.09,1,0,0);}
  let rows,p;
  if(player){
    rows=u.job==='mage'?mage:hero;
    p={'0':ink,'1':'#fff0cf','2':'#c0c8cc','3':'#4558ae','4':'#e5b394','5':'#93a8b6','6':'#d16e44','7':'#425368','8':'#493b40'};
    g.save();g.translate(6,-6);g.rotate(swing*(u.job==='mage'?.57:1.70));g.translate(-6,6);
    if(u.job==='mage'){p['2']='#87a6d7';p['6']='#e1bb70';rect(g,8,-13,2,13,'#736151');poly(g,[9,-19,12,-15,9,-12,7,-15],'#7bdfed');rect(g,9,-17,1,3,'#e8fcff');}
    else {rect(g,6,-15,2,14,'#77949c');rect(g,7,-16,1,12,'#dae4d2');rect(g,4,-4,6,2,'#c19a60');rect(g,6,-2,2,4,'#514049');}
    g.restore();
  }else{
    let idx=boss?(u.final?[5,3,2,5,2,4][chapter]:[5,4,2,3][u.style%4]):u.style%5;
    rows=monsterKinds[idx];
    const sets=[['#51665b','#829778','#ffd989'],['#5e4b75','#9b78aa','#f0d5aa'],[b.stone[0],b.stone[1],b.glow],['#536e85','#78adac','#e0f7c4'],['#684958','#937371','#ffce8f'],['#615444','#9c8261','#f6dc89']];
    const c=sets[idx];p={'0':ink,'1':c[0],'2':c[1],'3':c[2],'4':'#dbcbbb'};
  }
  if(u.flash>0){for(const k of Object.keys(p))if(k!=='0')p[k]='#f9eacf';}
  imagePixels(g,rows,p,-7,-rows.length);
  if(player&&u.guard>0){rect(g,-9,-12,5,7,'#ccba8e');rect(g,-8,-11,3,5,'#668692');}
  g.restore();
  if(!player&&u.hp<u.maxHp){let w=boss?36:16;rect(g,x-w/2,y-(boss?36:23),w,2,'#25363c');rect(g,x-w/2,y-(boss?36:23),Math.max(1,w*u.hp/u.maxHp),2,boss?'#f0ac91':'#d99977');}
}
function tree(g,x,y,b,seed,size=1,snow=false){
  const r=rand(seed);g.save();g.translate(x,y);g.scale(size,size);
  shadow(g,0,0,12);
  rect(g,-3,-13,6,14,'#3d4038');rect(g,-1,-10,3,10,'#826c50');rect(g,-4,-1,2,2,'#4b4e40');
  for(let layer=0;layer<3;layer++){
    const cy=-10-layer*7,wide=14-layer*3,high=15-layer;
    poly(g,[-wide,cy,-wide+1,cy-4,-wide+4,cy-6,-wide+4,cy-9,0,cy-high,wide-4,cy-9,wide-4,cy-6,wide,cy-3,wide,cy,wide-4,cy+1,wide-5,cy+3,0,cy+3,-1,cy+4,-wide+5,cy+2],b.leaf[0]);
    poly(g,[-wide+1,cy-2,-wide+5,cy-7,-wide+5,cy-9,0,cy-high+1,wide-4,cy-7,wide-2,cy-3,wide-6,cy-4,wide-5,cy-1,2,cy-3,-1,cy-1,-3,cy-3,-wide+7,cy-1,-wide+6,cy-3],b.leaf[layer===2?2:1]);
    for(let n=0;n<wide*1.5;n++){let yy=Math.floor(r()*8),xx=Math.floor((r()-.5)*(wide*1.15)*(1-yy/15));rect(g,xx-2,cy-4-yy,1+Math.floor(r()*3),1+r()*.7,b.leaf[r()>.6?3:2]);}
    rect(g,-2,cy-high+3,3,1,snow?b.leaf[4]:b.leaf[3]);
  }
  g.restore();
}
function stoneProp(g,x,y,b,seed,scale=1){g.save();g.translate(x,y);g.scale(scale,scale);shadow(g,0,0,8);
 poly(g,[-8,-1,-8,-5,-5,-7,-4,-11,3,-12,7,-8,9,-5,8,0,3,2,-5,1],b.stone[0]);
 poly(g,[-7,-5,-4,-9,2,-11,6,-7,4,-4,-1,-3],b.stone[1]);rect(g,-4,-8,4,2,b.stone[2]);rect(g,0,-10,3,1,b.stone[2]);if(seed%3===0)rect(g,-5,-3,5,2,b.leaf[2]);g.restore();}
function mineral(g,x,y,b,seed,scale=1){g.save();g.translate(x,y);g.scale(scale,scale);stoneProp(g,-1,0,b,seed,.9);
 for(const [ox,oy,h] of [[-4,-3,9],[1,-4,14],[6,-2,7]]){
 poly(g,[ox-3,oy-h+3,ox,oy-h,ox+3,oy-h+3,ox+2,oy,ox,oy+2,ox-2,oy],b.stone[1]);rect(g,ox-1,oy-h+2,2,h-2,b.glow);rect(g,ox,oy-h+1,1,3,'#f9eac9');}g.restore();}
function reed(g,x,y,b){for(let k=-4;k<=4;k+=2){rect(g,x+k,y-3-Math.abs(k),1,5+Math.abs(k),b.leaf[2]);rect(g,x+k-1,y-4-Math.abs(k),2,2,b.leaf[4]);}}
function pillar(g,x,y,b,seed){
 shadow(g,x,y,8);rect(g,x-7,y-3,14,4,b.stone[0]);rect(g,x-6,y-5,12,3,b.stone[1]);rect(g,x-4,y-21,9,17,b.stone[0]);rect(g,x-3,y-20,5,14,b.stone[1]);rect(g,x-3,y-20,1,13,b.stone[2]);rect(g,x-6,y-23,12,4,b.stone[0]);rect(g,x-6,y-23,11,2,b.stone[2]);rect(g,x,y-16,2,5,b.glow);rect(g,x-1,y-14,4,1,b.glow);if(seed%2)rect(g,x-4,y-11,3,3,b.leaf[2]);}
export function buildScenery(world){
 const {tiles,seed,chapter}=world,b=biome[chapter],rng=rand(seed+51),ground=surface(MAP_W*TILE,MAP_H*TILE),g=ground.getContext('2d');
 const props=[];g.imageSmoothingEnabled=false;
 paintTerrain(g, world, b);
 for(let y=0;y<MAP_H;y++)for(let x=0;x<MAP_W;x++){
   let id=y*MAP_W+x,t=tiles[id],px=x*TILE,py=y*TILE,n=hash(x,y,seed),wet=!t&&Math.sin(x/8+chapter)*Math.cos(y/7+seed)>.49;
   g.globalAlpha=.64;
   if(t===2){for(let m=0;m<5;m++){let dx=Math.floor(rng()*15),dy=Math.floor(rng()*16);rect(g,px+dx,py+dy,1+Math.floor(rng()*3),1,b.road[m%3]);}
    if(n>.8)for(let j=0;j<3;j++){let xx=px+j*4,yy=py+4+j%2*2;rect(g,xx,yy,4,2,b.road[2]);rect(g,xx,yy,3,1,b.road[1]);}
   }else if(t){for(let j=0;j<4;j++){let xx=px+Math.floor(rng()*14),yy=py+Math.floor(rng()*13);rect(g,xx,yy,2,2,b.ground[j%4]);rect(g,xx+1,yy-1,1,2,b.ground[(j+1)%4]);}
    if(n>.958){rect(g,px+6,py+9,1,3,b.leaf[1]);rect(g,px+5,py+7,3,2,chapter%2?'#f8d9a0':'#a8c4ba');}
   }else if(wet){for(let k=0;k<3;k++){rect(g,px+rng()*12,py+rng()*14,2+rng()*5,1,k===1?b.stone[1]:b.water);}if(n>.88)props.push({x:px+7,y:py+10,type:'reed',seed:id,scale:1});}
   else if(n>.53){const rock=chapter===2||chapter===4||chapter===5;props.push({x:px+Math.floor(rng()*8)+4,y:py+12,type:rock?(n>.87?'mineral':n>.68?'stone':'pillar'):(n>.59?'tree':'stone'),seed:id+seed,scale:.8+rng()*.5});}
 }
 g.globalAlpha=1;
 for(const r of world.rooms){if(r.id>0){props.push({x:r.x-r.rx*11,y:r.y+12,type:'pillar',seed:r.id,scale:1});if(r.id%2===0)props.push({x:r.x+r.rx*10,y:r.y+14,type:'pillar',seed:r.id+1,scale:1});}}
 props.sort((a,b)=>a.y-b.y);
 return {ground,props,palette:b,chapter};
}

// Interpolate tile centres before painting paths and banks. Rendering keeps the
// collision grid intact while connected shoreline pixels form a continuous curve.
function paintTerrain(g,world,b){
 const {tiles,seed,chapter}=world, step=3;
 const coarse=surface(Math.ceil(MAP_W*TILE/step),Math.ceil(MAP_H*TILE/step));
 const brush=coarse.getContext('2d'), pixels=brush.createImageData(coarse.width,coarse.height);
 const palette=[b.dark,b.leaf[0],b.water,b.stone[1],...b.ground,...b.road].map(color=>[1,3,5].map(n=>parseInt(color.slice(n,n+2),16)));
 const types=tiles.map((value,i)=>value===2?3:value===1?2:Math.sin((i%MAP_W)/8+chapter)*Math.cos(Math.floor(i/MAP_W)/7+seed)>.49?1:0);
 const weights=[0,0,0,0];
 for(let y=0;y<coarse.height;y++)for(let x=0;x<coarse.width;x++){
   const px=x*step,py=y*step;
   const sx=(px+Math.sin(py*.073+seed)*2.5)/TILE-.5, sy=(py+Math.cos(px*.059+seed)*2.7)/TILE-.5;
   const ix=Math.floor(sx),iy=Math.floor(sy),dx=sx-ix,dy=sy-iy;
   weights.fill(0);
   for(let j=0;j<2;j++)for(let i=0;i<2;i++){
     const tx=Math.min(MAP_W-1,Math.max(0,ix+i)),ty=Math.min(MAP_H-1,Math.max(0,iy+j));
     weights[types[ty*MAP_W+tx]]+=(i?dx:1-dx)*(j?dy:1-dy);
   }
   const land=weights[2]+weights[3],wave=Math.sin(px*.041+py*.017+seed)+Math.cos(py*.061-px*.01),grain=hash(x,y,seed);
   let color=0;
   if(weights[3]>.51)color=wave+grain*.65>1.36?9:wave< -1.18?10:8;
   else if(land>.45)color=land<.55?7:wave+grain*.5>.98?6:wave<-.93?4:5;
   else if(weights[1]>.43)color=land>.31&&grain>.32?3:2;
   else color=wave+grain>.3?1:0;
   const rgb=palette[color],offset=(y*coarse.width+x)*4;
   pixels.data[offset]=rgb[0];pixels.data[offset+1]=rgb[1];pixels.data[offset+2]=rgb[2];pixels.data[offset+3]=255;
 }
 brush.putImageData(pixels,0,0);g.drawImage(coarse,0,0,coarse.width*step,coarse.height*step);
}
export function drawProp(g,p,b,chapter){switch(p.type){case 'tree':tree(g,p.x,p.y,b,p.seed,p.scale,chapter===3);break;case 'stone':stoneProp(g,p.x,p.y,b,p.seed,p.scale);break;case 'pillar':pillar(g,p.x,p.y,b,p.seed);break;case 'mineral':mineral(g,p.x,p.y,b,p.seed,p.scale);break;default:reed(g,p.x,p.y,b);}}
export function drawObject(g,o,t,b){
 const x=Math.round(o.x),y=Math.round(o.y); shadow(g,x,y,8);
 if(o.type==='lantern'){
   rect(g,x-1,y-18,3,19,'#604d40');rect(g,x-6,y-20,11,3,'#aa8963');
   rect(g,x-5,y-18,6,8,'#544836');rect(g,x-4,y-17,4,5,'#ffbf59');
   rect(g,x-3,y-16,2,3,Math.sin(t*4+Number(o.id))>0?'#fff1aa':'#ffe5a0');return;
 }
 if(o.type==='visitor'){
   const person=['   0000   ','  022220  ',' 03333330 ','  044440  ','  040400  ','   0440   ','  055550  ',' 05665560 ',' 04555540 ','  077770  ','  070070  ','  000000  '];
   const fabric=['#85ad77','#72a6b2','#a392b9','#a6cdd4','#d98465','#9d8bce'][Number(o.id)%6]||b.glow;
   imagePixels(g,person,{'0':ink,'2':'#786145','3':fabric,'4':'#e6b78f','5':fabric,'6':'#e0c284','7':'#4c4a49'},x-5,y-12);return;
 }
 if(o.type==='camp'){ // canvas shelter with rope, patched awning and packs
   rect(g,x-25,y-1,52,4,'#3b493b');poly(g,[x-21,y-1,x-12,y-26,x+12,y-27,x+23,y-2], '#734f43');
   poly(g,[x-23,y-2,x-13,y-27,x+11,y-28,x+18,y-11,x+2,y-10,x-3,y-5], '#bd8660');
   poly(g,[x-15,y-3,x-7,y-21,x,y-4], '#3d3c3a');rect(g,x-13,y-26,23,2,'#e0b17a');rect(g,x+4,y-22,6,5,'#9a6a52');
   for(let i=0;i<3;i++)rect(g,x-20+i*2,y-3-i*6,2,5,'#dfb17b');
   rect(g,x-26,y-3,2,5,'#9d7d52');rect(g,x+22,y-3,3,5,'#9d7d52');
   imagePixels(g,[' 00000 ','0112110','0122210','0112110',' 00000 '],{'0':'#493b36','1':'#a77b4b','2':'#d4ac70'},x+14,y-4);return;
 }
 if(o.type==='fire'){for(let i=-1;i<=1;i++)stoneProp(g,x+i*4,y+1,b,i,.4);const h=4+Math.round(Math.sin(t*12)*2);rect(g,x-3,y-5,6,5,'#ca693f');rect(g,x-1,y-7,3,7,'#f3ac5e');rect(g,x,y-6-h,2,h,light);rect(g,x+2,y-13-(t*8%6),1,1,'#ffe8a2');return;}
 if(o.type==='goal'||o.type==='gate'){const done=o.done,large=o.type==='gate',stone=b.stone;
   rect(g,x-10,y-4,20,6,stone[0]);rect(g,x-9,y-5,18,3,stone[2]);rect(g,x-7,y-8,14,4,stone[1]);
   if(large){for(let k of [-1,1]){rect(g,x+k*10-2,y-23,5,22,stone[0]);rect(g,x+k*10-1,y-24,3,21,stone[1]);rect(g,x+k*10-2,y-24,5,2,b.glow);}rect(g,x-10,y-28,21,5,stone[1]);rect(g,x-8,y-29,16,2,stone[2]);}
   const yy=y-13+Math.round(Math.sin(t*2)*2), color=done?'#8ab6a0':b.glow;
   if(!large&&o.label&&drawRelic(g,x,yy,o.label,color)){
     if(!done){rect(g,x-8,yy+1,1,1,light);rect(g,x+7,yy-4,1,2,color);}return;
   }
   poly(g,[x,yy-7,x+4,yy-1,x+2,yy+3,x,yy+5,x-4,yy+1,x-4,yy-2],color);
   rect(g,x-1,yy-3,2,5,'#fff2bb');if(!done)for(let j=0;j<3;j++){rect(g,x+Math.round(Math.sin(t*2+j*2)*8),yy-6+((j*8-t*6)%13),1,1,color);}return;
 }
 if(o.type==='chest'){rect(g,x-6,y-7,13,8,'#4b3936');rect(g,x-6,y-8,12,5,o.done?'#765e49':'#bc834c');rect(g,x-6,y-4,13,1,'#efc885');rect(g,x-1,y-5,3,4,'#e4b66e');return;}
 if(o.type==='herb'){for(const i of [-3,0,3]){rect(g,x+i,y-4+i%2,2,5,b.leaf[2]);rect(g,x+i-1,y-6+i%2,3,3,o.done?b.leaf[2]:'#d8d6a3');}return;}
}

function drawRelic(g,x,y,label,glow){
 const brown='#775643',paper='#f1ddb3',iron='#8ea5b2';
 if(/편지|봉투|주소|장부|철자|명부|지도|종이|쪽지|표지|답장|이름표|명패|열차표|시각표/.test(label)){
   rect(g,x-6,y-5,13,9,brown);rect(g,x-5,y-5,11,7,paper);
   poly(g,[x-5,y-5,x,y-1,x+5,y-5],'#b89c77');rect(g,x-1,y-1,3,2,'#bf684e');
 }else if(/뿔|녹각|나뭇가지|가지/.test(label)){
   poly(g,[x-6,y-6,x-4,y-5,x-4,y-2,x-1,y-1,x-2,y-8,x,y-7,x+1,y-3,x+5,y-7,x+6,y-6,x+4,y-2,x+1,y,x+1,y+3,x-2,y+3,x-2,y,x-6,y-2],paper);
 }else if(/등불|불씨|심지|촛불|등잔/.test(label)){
   rect(g,x-4,y-4,9,8,brown);rect(g,x-2,y-3,5,5,'#ffc25e');rect(g,x,y-2,2,3,'#fff4ab');rect(g,x-2,y-7,5,2,iron);rect(g,x-4,y-5,9,2,iron);
 }else if(/망치|종채|곡괭이|도끼|국자/.test(label)){
   poly(g,[x-4,y+4,x-2,y+4,x+4,y-4,x+2,y-5],brown);poly(g,[x-1,y-7,x+2,y-8,x+7,y-5,x+5,y-2,x+2,y-3],iron);rect(g,x,y-7,3,1,paper);
 }else if(/종|나팔|잔|소금독|통|솥/.test(label)){
   poly(g,[x-5,y+2,x-3,y-2,x-3,y-5,x-1,y-7,x+1,y-7,x+3,y-5,x+3,y-2,x+5,y+2],glow);rect(g,x-5,y+2,11,2,brown);rect(g,x-2,y-4,2,4,paper);
 }else if(/열쇠|단추|고리|나사|톱니/.test(label)){
   rect(g,x-5,y-6,7,7,glow);rect(g,x-3,y-4,3,3,brown);rect(g,x,y-2,7,2,glow);rect(g,x+4,y,2,2,glow);
 }else return false;
 return true;
}
