/* GDS Studio: dependency-free GDSII decoder and geometry compiler. */
(function (scope) {
'use strict';
const recordTypes=({0:2,1:2,2:6,3:5,4:0,5:2,6:6,7:0,8:0,9:0,10:0,11:0,12:0,13:2,14:2,15:3,16:3,17:0,18:6,19:2,21:0,22:2,23:1,25:6,26:1,27:5,28:5,33:2,42:2,45:0,46:2,48:3,49:3});
const empty=()=>[Infinity,Infinity,-Infinity,-Infinity];
function addBox(a,b){if(b[0]===Infinity)return a; a[0]=Math.min(a[0],b[0]);a[1]=Math.min(a[1],b[1]);a[2]=Math.max(a[2],b[2]);a[3]=Math.max(a[3],b[3]);return a;}
function bounds(p){const b=empty();for(let i=0;i<p.length;i+=2)addBox(b,[p[i],p[i+1],p[i],p[i+1]]);return b;}
function real8(v,p){let m=0;for(let i=1;i<8;i++)m=m*256+v.getUint8(p+i);return (v.getUint8(p)&128?-1:1)*m/72057594037927936*Math.pow(16,(v.getUint8(p)&127)-64);}
function matrix(r,parent=[1,0,0,1,0,0]){
 const pm=Math.hypot(parent[0],parent[1]),pa=Math.atan2(parent[1],parent[0]),reflect=parent[0]*parent[3]-parent[1]*parent[2]<0;
 const mag=(r.flags&4)?r.mag/pm:r.mag,ang=(r.flags&2)?(r.angle*Math.PI/180-pa)*(reflect?-1:1):r.angle*Math.PI/180;
 const a=Math.cos(ang)*mag,b=Math.sin(ang)*mag,c=-b*(r.flags&32768?-1:1),d=a*(r.flags&32768?-1:1);
 return [parent[0]*a+parent[2]*b,parent[1]*a+parent[3]*b,parent[0]*c+parent[2]*d,parent[1]*c+parent[3]*d,parent[0]*r.xy[0]+parent[2]*r.xy[1]+parent[4],parent[1]*r.xy[0]+parent[3]*r.xy[1]+parent[5]];
}
function transformBox(b,m){if(b[0]===Infinity)return empty();return bounds([m[0]*b[0]+m[2]*b[1]+m[4],m[1]*b[0]+m[3]*b[1]+m[5],m[0]*b[2]+m[2]*b[1]+m[4],m[1]*b[2]+m[3]*b[1]+m[5],m[0]*b[0]+m[2]*b[3]+m[4],m[1]*b[0]+m[3]*b[3]+m[5],m[0]*b[2]+m[2]*b[3]+m[4],m[1]*b[2]+m[3]*b[3]+m[5]]);}
function triangulate(raw){
 let p=[];for(let i=0;i<raw.length;i+=2){if(!p.length||p[p.length-2]!==raw[i]||p[p.length-1]!==raw[i+1])p.push(raw[i],raw[i+1]);}
 if(p[0]===p[p.length-2]&&p[1]===p[p.length-1])p.length-=2;
 const n=p.length/2;if(n<3)return [];
 let area=0;for(let i=0,j=n-1;i<n;j=i++)area+=p[j*2]*p[i*2+1]-p[i*2]*p[j*2+1];
 let ids=Array.from({length:n},(_,i)=>i);if(area<0)ids.reverse();
 const cross=(a,b,c)=>(p[b*2]-p[a*2])*(p[c*2+1]-p[a*2+1])-(p[b*2+1]-p[a*2+1])*(p[c*2]-p[a*2]);
 let convex=true;for(let i=0;i<n;i++)if(cross(ids[(i+n-1)%n],ids[i],ids[(i+1)%n])<0){convex=false;break;}
 const out=[],emit=(a,b,c)=>out.push(p[a*2],p[a*2+1],p[b*2],p[b*2+1],p[c*2],p[c*2+1]);
 if(convex){for(let i=1;i<n-1;i++)emit(ids[0],ids[i],ids[i+1]);return out;}
 let operations=0;while(ids.length>3){let found=false;for(let i=0;i<ids.length;i++){
 const a=ids[(i+ids.length-1)%ids.length],b=ids[i],c=ids[(i+1)%ids.length];
 if(cross(a,b,c)<=0){if(cross(a,b,c)===0){ids.splice(i,1);found=true;break;}continue;}
 let hit=false;for(const k of ids){if(++operations>15000000)throw Error('复杂多边形超过三角化预算');if(k!==a&&k!==b&&k!==c&&cross(a,b,k)>=0&&cross(b,c,k)>=0&&cross(c,a,k)>=0){hit=true;break;}}
 if(!hit){emit(a,b,c);ids.splice(i,1);found=true;break;}}
 if(!found)throw Error('无法三角化的自交或退化多边形');}
 if(ids.length===3)emit(...ids);return out;
}
function pathTriangles(e){
 const p=e.xy,w=Math.abs(e.width)/2,out=[];if(!w)return out;
 const n=p.length/2,dirs=[];for(let i=0;i<n-1;i++){const dx=p[i*2+2]-p[i*2],dy=p[i*2+3]-p[i*2+1],l=Math.hypot(dx,dy);dirs.push(l?[dx/l,dy/l]:[1,0]);}
 const left=[],right=[];
 for(let i=0;i<n;i++){
  const prev=dirs[Math.max(0,i-1)],next=dirs[Math.min(n-2,i)],nx=-prev[1]-next[1],ny=prev[0]+next[0],den=nx*(-next[1])+ny*next[0];
  let ox=den?nx*w/den:-next[1]*w,oy=den?ny*w/den:next[0]*w;
  if(Math.hypot(ox,oy)>w*20){ox=-next[1]*w;oy=next[0]*w;}
  let x=p[i*2],y=p[i*2+1];const ext=e.pathType===2?w:0;
  if(i===0){const ex=e.pathType===4?e.beginExt:ext;x-=next[0]*ex;y-=next[1]*ex;}
  if(i===n-1){const ex=e.pathType===4?e.endExt:ext;x+=prev[0]*ex;y+=prev[1]*ex;}
  left.push([x+ox,y+oy]);right.push([x-ox,y-oy]);
 }
 for(let i=0;i<n-1;i++)out.push(...left[i],...right[i],...left[i+1],...right[i],...right[i+1],...left[i+1]);
 if(e.pathType===1){for(const i of [0,n-1]){const a=Math.atan2(dirs[i===0?0:n-2][1],dirs[i===0?0:n-2][0])+(i===0?Math.PI/2:-Math.PI/2);for(let j=0;j<16;j++)out.push(p[i*2],p[i*2+1],p[i*2]+w*Math.cos(a+j*Math.PI/16),p[i*2+1]+w*Math.sin(a+j*Math.PI/16),p[i*2]+w*Math.cos(a+(j+1)*Math.PI/16),p[i*2+1]+w*Math.sin(a+(j+1)*Math.PI/16));}}
 return out;
}
function parse(buffer,progress=()=>{}){
 const v=new DataView(buffer),cells=[],byName=new Map(),layerMap=new Map(),warnings=new Map();let cell=null,e=null,lib='Untitled',unit=0.001,userUnit=0.001,ended=false,records=0,elements=0;
 const warn=s=>warnings.set(s,(warnings.get(s)||0)+1);
 const string=(p,n)=>new TextDecoder('ascii').decode(new Uint8Array(buffer,p,n)).replace(/\0+$/,'');
 const min={0:2,1:24,2:2,3:16,5:24,6:2,13:2,14:2,15:4,16:8,18:2,19:4,22:2,23:2,25:0,26:2,27:8,28:8,33:2,42:2,46:2,48:4,49:4};
 if(v.byteLength<6||v.getUint8(2)!==0||v.getUint8(3)!==2)throw Error('不是有效的 GDSII 文件（缺少 HEADER）');
 for(let pos=0;pos<v.byteLength;){
  if(pos+4>v.byteLength)throw Error('记录头被截断，偏移 '+pos);
  const len=v.getUint16(pos),t=v.getUint8(pos+2),p=pos+4,n=len-4;
  if(len<4||len%2||pos+len>v.byteLength)throw Error('无效或截断的记录，偏移 '+pos);
  const expected=recordTypes[t];if(expected!==undefined&&v.getUint8(pos+3)!==expected)throw Error('记录数据类型错误，偏移 '+pos);if(min[t]!==undefined&&n<min[t])throw Error('记录长度不足，类型 '+t+'，偏移 '+pos);
  switch(t){
   case 2:lib=string(p,n);break;
   case 3:userUnit=real8(v,p);unit=real8(v,p+8)*1e6;if(!(unit>0&&Number.isFinite(unit)))throw Error('无效数据库单位');break;
   case 4:ended=true;break;
   case 5:if(cell)throw Error('嵌套的 BGNSTR');cell={name:'',elements:[],refs:[],groups:[],bbox:empty(),id:cells.length};break;
   case 6:if(!cell)throw Error('STRNAME 不在结构内');cell.name=string(p,n);break;
   case 7:if(!cell||!cell.name)throw Error('无效结构');if(byName.has(cell.name))throw Error('重复 Cell 名称 '+cell.name);cells.push(cell);byName.set(cell.name,cell);cell=null;break;
   case 8:case 9:case 10:case 11:case 12:case 21:case 45:
    if(!cell||e)throw Error('元素位置无效');e={type:t,layer:0,datatype:0,xy:[],width:0,pathType:0,beginExt:0,endExt:0,flags:0,mag:1,angle:0,cols:1,rows:1};break;
   case 13:if(e)e.layer=v.getUint16(p);break;
   case 14:case 22:case 42:case 46:if(e)e.datatype=v.getUint16(p);break;
   case 15:if(e)e.width=v.getInt32(p)*unit;break;
   case 16:if(n%8)throw Error('XY 记录长度错误');if(e){e.xy=Array(n/4);for(let i=0;i<n;i+=4)e.xy[i/4]=v.getInt32(p+i)*unit;}break;
   case 17:
    if(!e||!cell)throw Error('孤立的 ENDEL');
    if(e.type===10||e.type===11){if(!e.name||e.xy.length<(e.type===11?6:2)||!e.cols||!e.rows)throw Error('无效的结构引用');cell.refs.push(e);}
    else{if(e.xy.length<2)throw Error('元素缺少 XY');e.key=e.layer+'/'+e.datatype;e.id=elements++;cell.elements.push(e);let layer=layerMap.get(e.key);if(!layer){layer={key:e.key,layer:e.layer,datatype:e.datatype,count:0};layerMap.set(e.key,layer);}layer.count++;}
    e=null;break;
   case 18:if(e)e.name=string(p,n);break;
   case 19:if(e){e.cols=v.getUint16(p);e.rows=v.getUint16(p+2);}break;
   case 25:if(e)e.text=string(p,n);break;
   case 26:if(e)e.flags=v.getUint16(p);break;
   case 27:if(e){e.mag=real8(v,p);if(!(e.mag>0&&Number.isFinite(e.mag)))throw Error('无效 MAG');}break;
   case 28:if(e)e.angle=real8(v,p);break;
   case 33:if(e)e.pathType=v.getInt16(p);break;
   case 48:if(e)e.beginExt=v.getInt32(p)*unit;break;
   case 49:if(e)e.endExt=v.getInt32(p)*unit;break;
   case 23:if(e)e.presentation=v.getUint16(p);break;
   case 43:case 44:warn('属性记录已读取，但不显示自定义 property');break;
  }
  pos+=len;records++;if(t===4){if(pos<v.byteLength&&new Uint8Array(buffer,pos).some(x=>x!==0))warn('ENDLIB 后存在非零数据，已忽略');break;}if(records%50000===0)progress(pos/v.byteLength*0.65);
 }
 if(!ended||cell||e)throw Error('文件不完整（缺少 ENDLIB / ENDSTR / ENDEL）');
 if(!cells.length)throw Error('文件中没有 Cell');
 let triangles=0;const used=new Set();
 for(let ci=0;ci<cells.length;ci++){
  const c=cells[ci],groups=new Map();
  for(const el of c.elements){
   let tri=[];
   try{if(el.type===8||el.type===45)tri=triangulate(el.xy);else if(el.type===9){tri=pathTriangles(el);if(el.width<0)warn('负 WIDTH 路径按普通宽度显示；引用缩放时绝对宽度可能不准确');}else if(el.type===21)warn('NODE 不参与几何填充');}
   catch(err){warn(err.message+'；该图形仅显示轮廓');el.invalid=true;}
   el.bbox=tri.length?bounds(tri):bounds(el.xy);addBox(c.bbox,el.bbox);
   if(!groups.has(el.key))groups.set(el.key,{key:el.key,tri:[],line:[],fallback:[]});const g=groups.get(el.key),lineStart=g.line.length;for(const num of tri)g.tri.push(num);
   if(el.type!==12){const p=el.xy;for(let i=0;i<p.length-2;i+=2)g.line.push(p[i],p[i+1],p[i+2],p[i+3]);if((el.type===8||el.type===45)&&(p[0]!==p[p.length-2]||p[1]!==p[p.length-1]))g.line.push(p[p.length-2],p[p.length-1],p[0],p[1]);if(el.invalid||(el.type===9&&!el.width))for(let j=lineStart;j<g.line.length;j++)g.fallback.push(g.line[j]);}
  }
  c.ownBox=c.bbox.slice();c.hasText=c.elements.some(e=>e.type===12);
  for(const r of c.refs){if(r.flags&6)warn('绝对 MAG / ANGLE 引用的层级包围盒可能不准确，请切换到该 Cell 单独查看');r.target=byName.get(r.name)?.id;if(r.target===undefined){warn('未找到引用 Cell: '+r.name);continue;}used.add(r.target);r.stepC=r.type===11?[(r.xy[2]-r.xy[0])/r.cols,(r.xy[3]-r.xy[1])/r.cols]:[0,0];r.stepR=r.type===11?[(r.xy[4]-r.xy[0])/r.rows,(r.xy[5]-r.xy[1])/r.rows]:[0,0];}
  c.groups=[...groups.values()];progress(.65+ci/cells.length*.2);
 }
 const done=new Set(),visiting=new Set();
 function calc(c,depth=0){if(done.has(c.id))return c.bbox;if(visiting.has(c.id))throw Error('检测到循环 Cell 引用: '+c.name);if(depth>128)throw Error('Cell 层级超过 128 层');visiting.add(c.id);
  for(const r of c.refs){if(r.target===undefined)continue;const b=calc(cells[r.target],depth+1);for(const col of new Set([0,r.cols-1]))for(const row of new Set([0,r.rows-1])){const m=matrix(r);m[4]+=r.stepC[0]*col+r.stepR[0]*row;m[5]+=r.stepC[1]*col+r.stepR[1]*row;addBox(c.bbox,transformBox(b,m));}}
  visiting.delete(c.id);done.add(c.id);return c.bbox;}
 for(const c of cells)calc(c);
 for(const c of cells){
  c.origin=c.ownBox[0]===Infinity?[0,0]:[(c.ownBox[0]+c.ownBox[2])/2,(c.ownBox[1]+c.ownBox[3])/2];
  for(const g of c.groups){const convert=a=>{const f=new Float32Array(a.length);for(let i=0;i<a.length;i++)f[i]=a[i]-c.origin[i%2];return f;};g.tri=convert(g.tri);g.line=convert(g.line);g.fallback=convert(g.fallback);triangles+=g.tri.length/6;}
 }
 const roots=cells.filter(c=>!used.has(c.id)).map(c=>c.id);
 return {lib,unit,userUnit,cells,layers:[...layerMap.values()].sort((a,b)=>a.layer-b.layer||a.datatype-b.datatype),roots:roots.length?roots:[cells.length-1],elements,triangles,records,warnings:[...warnings].map(([message,count])=>({message,count}))};
}
const api={parse,real8,matrix,transformBox,bounds,triangulate,pathTriangles,addBox};scope.GDS=api;if(typeof module!=='undefined')module.exports=api;
})(typeof self!=='undefined'?self:globalThis);
