(function(s){
function makeDemo(){
 const chunks=[];
 function rec(t,dt,bytes=[]){const n=bytes.length+(bytes.length%2);chunks.push(new Uint8Array([(n+4)>>8,(n+4)&255,t,dt,...bytes,...(bytes.length%2?[0]:[])]));}
 const i16=x=>[(x>>8)&255,x&255],i32=x=>[(x>>24)&255,(x>>16)&255,(x>>8)&255,x&255];
 const str=x=>Array.from(x,c=>c.charCodeAt(0));
 const r8=x=>{if(!x)return Array(8).fill(0);let sign=x<0?128:0;x=Math.abs(x);let exp=64;while(x>=1){x/=16;exp++;}while(x<1/16){x*=16;exp--;}const a=[sign|exp];for(let i=0;i<7;i++){x*=256;const b=Math.floor(x);a.push(b);x-=b;}return a;};
 const xy=p=>rec(16,3,p.flatMap(v=>i32(Math.round(v*1000))));
 function cell(n,f){rec(5,2,Array(24).fill(0));rec(6,6,str(n));f();rec(7,0);}
 function poly(layer,dt,p){rec(8,0);rec(13,2,i16(layer));rec(14,2,i16(dt));xy(p);rec(17,0);}
 function rect(l,d,x,y,w,h){poly(l,d,[x,y,x+w,y,x+w,y+h,x,y+h,x,y]);}
 function path(l,d,p,w){rec(9,0);rec(13,2,i16(l));rec(14,2,i16(d));rec(15,3,i32(w*1000));rec(33,2,i16(2));xy(p);rec(17,0);}
 function ref(n,x,y,cols=1,rows=1,dx=0,dy=0){const arr=cols>1||rows>1;rec(arr?11:10,0);rec(18,6,str(n));if(arr)rec(19,2,[...i16(cols),...i16(rows)]);xy(arr?[x,y,x+cols*dx,y,x,y+rows*dy]:[x,y]);rec(17,0);}
 function text(t,x,y){rec(12,0);rec(13,2,i16(100));rec(22,2,i16(0));xy([x,y]);rec(25,6,str(t));rec(17,0);}
 rec(0,2,i16(600));rec(1,2,Array(24).fill(0));rec(2,6,str('NOVA_CHIP'));rec(3,5,[...r8(.001),...r8(1e-9)]);
 cell('STD_CELL',()=>{rect(1,0,0,0,26,14);rect(2,0,1,1,24,4);rect(2,0,1,9,24,4);for(let x=3;x<25;x+=5){rect(3,0,x,0,1,14);rect(4,0,x-1,2,3,2);rect(4,0,x-1,10,3,2);}path(10,0,[0,7,26,7],1);});
 cell('BIT_CELL',()=>{rect(1,0,0,0,18,12);rect(2,0,1,1,16,3);rect(2,0,1,8,16,3);rect(3,0,4,0,1.5,12);rect(3,0,12,0,1.5,12);rect(10,0,0,5.2,18,1.5);rect(11,0,8,0,1.5,12);for(const x of [3,11])for(const y of [2,8])rect(4,0,x,y,3,2);});
 cell('IO_PAD',()=>{rect(1,0,0,0,95,95);rect(10,0,5,5,85,85);rect(11,0,10,10,75,75);rect(12,0,15,15,65,65);rect(12,10,22,22,51,51);for(let x=18;x<80;x+=9)for(let y=18;y<80;y+=9)rect(4,0,x,y,3,3);});
 cell('SRAM_BANK',()=>{ref('BIT_CELL',12,12,52,52,20,14);for(let x=0;x<1050;x+=20)path(11,0,[x,0,x,760],1.5);for(let y=0;y<760;y+=28)path(10,0,[0,y,1050,y],2);for(const y of [0,755])path(12,0,[0,y,1050,y],7);text('SRAM  32 KB',360,770);});
 cell('LOGIC_TILE',()=>{ref('STD_CELL',0,0,24,32,29,18);for(let i=0;i<14;i++){const x=20+i*47;path(11,0,[x,0,x,220,x+20,240,x+20,570],2);}for(let j=0;j<12;j++)path(10,0,[0,12+j*47,690,12+j*47],2);});
 cell('NOVA_RV32_TOP',()=>{
  for(const [x,y,w,h] of [[0,0,6400,12],[0,4788,6400,12],[0,0,12,4800],[6388,0,12,4800]])rect(100,0,x,y,w,h);
  for(let x=200;x<6200;x+=160){ref('IO_PAD',x,100);ref('IO_PAD',x,4605);}for(let y=300;y<4500;y+=160){ref('IO_PAD',100,y);ref('IO_PAD',6205,y);}
  ref('SRAM_BANK',420,520,2,4,1160,900);ref('SRAM_BANK',3760,520,2,4,1160,900);
  ref('LOGIC_TILE',2780,610,1,5,0,730);
  for(let i=0;i<14;i++){const y=400+i*295;path(12,0,[340,y,6060,y],6);}
  for(const x of [340,2660,3610,6060])path(12,0,[x,340,x,4430],10);
  for(let j=0;j<16;j++){const y=650+j*215;path(11,0,[2510,y,2650,y,2760,y+80],3);path(11,0,[3470,y+80,3610,y,3750,y],3);}
  text('NOVA / RV32',2730,4380);text('SRAM_A',950,4380);text('SRAM_B',4430,4380);
 });rec(4,0);
 const size=chunks.reduce((a,b)=>a+b.length,0),out=new Uint8Array(size);let pos=0;for(const a of chunks){out.set(a,pos);pos+=a.length;}return out.buffer;
}
s.makeDemo=makeDemo;if(typeof module!=='undefined')module.exports=makeDemo;
})(typeof self!=='undefined'?self:globalThis);
