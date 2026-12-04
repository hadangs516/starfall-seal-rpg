export const TILE = 16;
export const MAP_W = 91;
export const MAP_H = 58;
export const biome = [
  {ground:['#48674d','#4f7253','#587955','#3d5d49'],road:['#98805c','#ab9168','#806e55'],dark:'#173d3a',leaf:['#174741','#235749','#306748','#467e52','#72a061'],stone:['#3b5458','#607776','#94a28c'],glow:'#edc477',water:'#426e74'},
  {ground:['#707d62','#7d896b','#929774','#647965'],road:['#b49d78','#cab491','#a28e70'],dark:'#264d56',leaf:['#295651','#3a6961','#527d68','#699068','#9dab78'],stone:['#4a616e','#758990','#a6b0a3'],glow:'#8de1df',water:'#427a92'},
  {ground:['#4a515b','#505866','#5a626a','#414650'],road:['#837668','#988778','#716a62'],dark:'#282b44',leaf:['#37364e','#454259','#51506b','#67667d','#8a8b99'],stone:['#38384f','#5e5b77','#9a92b1'],glow:'#cbb2ff',water:'#4d4b75'},
  {ground:['#7d989e','#8ba5a8','#9bafaf','#708d95'],road:['#afbdba','#c3cbc3','#97a9aa'],dark:'#294452',leaf:['#2c525a','#40686c','#517b7b','#799aa0','#c3d0c7'],stone:['#4c6774','#849aa4','#c5d2cf'],glow:'#b1e9f2',water:'#648eac'},
  {ground:['#70504c','#795a50','#8b6957','#654a49'],road:['#a17a5b','#b88c67','#916c55'],dark:'#362d3a',leaf:['#493a42','#5d4344','#794e45','#975e47','#c18156'],stone:['#453a47','#66535a','#a78373'],glow:'#ffb465',water:'#a55242'},
  {ground:['#595876','#656383','#716d88','#52516e'],road:['#92859a','#ab9bac','#82768a'],dark:'#2b294a',leaf:['#3c365b','#504667','#605478','#76658a','#a190ab'],stone:['#454460','#706b8d','#a7a1b3'],glow:'#f1c5f3',water:'#645987'},
];
export function rand(seed) {
  let a=seed|0;
  return ()=>{ a|=0; a=a+0x6D2B79F5|0; let t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; };
}
export function hash(x,y,s=0){let h=Math.imul(x+3747,374761393)+Math.imul(y+43,668265263)+s;h=Math.imul(h^h>>>13,1274126177);return ((h^h>>>16)>>>0)/4294967296;}
const roomGrid = [[13,45],[36,46],[42,29],[16,28],[15,11],[41,10],[65,13],[73,31],[73,47]];
export function generateMap(chapter,stage,remix=0) {
  const seed=14890+chapter*1001+stage*223+remix*19;
  const rng=rand(seed), tiles=new Uint8Array(MAP_W*MAP_H);
  const rooms=roomGrid.map(([x,y],i)=>{
    const outward=(chapter+stage)%4;
    if(outward===1||outward===3)x=MAP_W-x-1;
    if(outward===2||outward===3)y=MAP_H-y-1;
    const tx=x+Math.floor(rng()*5)-2, ty=y+Math.floor(rng()*5)-2;
    return {id:i,tx,ty,x:(tx+.5)*TILE,y:(ty+.5)*TILE,rx:6+Math.floor(rng()*3),ry:4+Math.floor(rng()*3)};
  });
  const put=(x,y,v)=>{if(x>1&&y>1&&x<MAP_W-2&&y<MAP_H-2)tiles[y*MAP_W+x]=Math.max(tiles[y*MAP_W+x],v);};
  for(const room of rooms){
    for(let j=-room.ry-1;j<=room.ry+1;j++)for(let i=-room.rx-1;i<=room.rx+1;i++)
      if((i/room.rx)**2+(j/room.ry)**2<1.04+rng()*.18)put(room.tx+i,room.ty+j,1);
  }
  const edges=[[0,1],[0,3],[1,2],[2,3],[3,4],[4,5],[2,5],[5,6],[6,7],[2,7],[7,8],[8,1]];
  if(stage||chapter){
    const removable=[1,3,6,9,11],omit=removable[(chapter*3+stage)%removable.length];
    edges.splice(omit,1);
    if(chapter===2||chapter===5){edges.push([3,5]);}
  }
  const ways=[];
  for(const [from,to] of edges){
    const a=rooms[from],b=rooms[to];let x=a.tx,y=a.ty;
    const bend=(from+stage+chapter)%2===0;
    const mx=Math.round((x+b.tx)/2),my=Math.round((y+b.ty)/2);
    const stops=bend?[[mx,y],[mx,b.ty],[b.tx,b.ty]]:[[x,my],[b.tx,my],[b.tx,b.ty]];
    const line=[[x,y]];
    for(const [sx,sy] of stops)while(x!==sx||y!==sy){x+=Math.sign(sx-x);y+=Math.sign(sy-y);line.push([x,y]);}
    for(const [tx,ty] of line){for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++)put(tx+i,ty+j,1);
      for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++)if(Math.abs(i)+Math.abs(j)<2||rng()<.33)put(tx+i,ty+j,2);}
    ways.push(line);
  }
  const choices=[[3,5,7],[1,4,6],[3,2,8],[4,7,1],[3,5,8]];
  const goals=choices[(chapter+stage)%choices.length], end=[6,7,6,5,6][stage%5];
  const adjusted=goals.map(i=>i===end?2:i);
  return {rooms,tiles,ways,edges,goals:[...new Set(adjusted)],end,seed,chapter,stage,
    solid(x,y){const xx=Math.floor(x/TILE),yy=Math.floor(y/TILE);return xx<0||xx>=MAP_W||yy<0||yy>=MAP_H||!tiles[yy*MAP_W+xx];},
    roomAt(x,y){return rooms.find(r=>((x-r.x)/(r.rx*TILE+8))**2+((y-r.y)/(r.ry*TILE+8))**2<1);}};
}

export function routeTo(world,ax,ay,bx,by){
  const start=Math.floor(ay/TILE)*MAP_W+Math.floor(ax/TILE), end=Math.floor(by/TILE)*MAP_W+Math.floor(bx/TILE);
  if(!world.tiles[start]||!world.tiles[end]) return [];
  const seen=new Int32Array(world.tiles.length).fill(-1),queue=[start];seen[start]=start;
  for(let k=0;k<queue.length;k++){const q=queue[k];if(q===end)break;
    for(const d of [1,-1,MAP_W,-MAP_W]){const n=q+d;if(world.tiles[n]&&seen[n]===-1){seen[n]=q;queue.push(n);}}}
  if(seen[end]===-1)return [];
  const points=[]; for(let n=end;n!==start;n=seen[n])points.push({x:(n%MAP_W+.5)*TILE,y:(Math.floor(n/MAP_W)+.5)*TILE});
  return points.reverse();
}
