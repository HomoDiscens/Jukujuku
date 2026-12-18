// ===== 신주쿠역 로드뷰: 장면 만들기 (WebGL 없이도 돌아가는 부분) =====
(function(G){
'use strict';
let HC=3.4;                       // 천장 높이(m)
function hx(s){return [parseInt(s.slice(1,3),16)/255,parseInt(s.slice(3,5),16)/255,parseInt(s.slice(5,7),16)/255]}
function h1(n){n=Math.sin(n*127.1+311.7)*43758.5453;return n-Math.floor(n)}
const COL={floor:hx('#cdc8be'),gfloor:hx('#d8cfc2'),ceil:hx('#eeece8'),wall:hx('#e3e0d9'),wc:hx('#d3dde2'),col:hx('#d9dbde'),
 dark:hx('#2b2f33'),metal:hx('#b9bfc7'),gate:hx('#cfd3d9'),gtop:hx('#2f6fd6'),tread:hx('#c2bcb0'),esc:hx('#4a4d52'),rail:hx('#151515'),
 glow:hx('#f4f8ff'),fog:hx('#c9cdd2'),door:hx('#9aa3ad'),pave:hx('#bdb7ab'),asph:hx('#5f6368'),facade:hx('#8fa3b5'),canopy:hx('#5c6670')};
const FH=20;  // 건물 겉벽 높이(m)
const BAND=['#d9332e','#1f4f9c','#2f8f4e','#f2a516','#1d1d1f','#f4f4f2','#8c3fa8','#0d8fb0','#e8662a','#6b4a2b'].map(hx);
const GLASS=['#f6e7c8','#eef3f8','#f3dcc8','#e9f1e2','#f8efe0','#f0e6f2'].map(hx);
// 재질 번호: 0 단색 1 바닥 2 천장 3 벽 4 가게유리 5 간판띠 6 계단디딤 7 에스컬레이터 8 금속 9 개찰안바닥 10 빛 11 안개벽
function MB(){this.a=[]}
MB.prototype.v=function(x,y,z,n,c,m,u,w){this.a.push(x,y,z,n[0],n[1],n[2],c[0],c[1],c[2],m,u,w)};
MB.prototype.q=function(p,n,c,m,uv){const t=[0,1,2,0,2,3];for(const i of t)this.v(p[i][0],p[i][1],p[i][2],n,c,m,uv[i][0],uv[i][1])};
// 세로 벽면: a→b, 높이 y0..y1, u는 가로 길이(m), v는 높이(m)
MB.prototype.wall=function(ax,az,bx,bz,y0,y1,c,m,u0,vb){const dx=bx-ax,dz=bz-az,L=Math.hypot(dx,dz);if(L<1e-3||y1-y0<1e-3)return;u0=u0||0;vb=vb===undefined?y0:vb;
 this.q([[ax,y0,az],[bx,y0,bz],[bx,y1,bz],[ax,y1,az]],[dz/L,0,-dx/L],c,m,[[u0,y0-vb],[u0+L,y0-vb],[u0+L,y1-vb],[u0,y1-vb]])};
MB.prototype.hq=function(x0,z0,x1,z1,y,c,m){this.q([[x0,y,z0],[x1,y,z0],[x1,y,z1],[x0,y,z1]],[0,y>1?-1:1,0],c,m,[[x0,z0],[x1,z0],[x1,z1],[x0,z1]])};
// 회전 상자: 가운데(cx,cz), 축 u, 길이 L(u방향) 폭 W, 높이 y0..y1
MB.prototype.box=function(cx,cz,ux,uz,L,W,y0,y1,c,m,top){const vx=-uz,vz=ux,P=[];for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,1]])P.push([cx+ux*a*L/2+vx*b*W/2,cz+uz*a*L/2+vz*b*W/2]);
 let u=0;for(let i=0;i<4;i++){const A=P[i],B=P[(i+1)%4];this.wall(A[0],A[1],B[0],B[1],y0,y1,c,m,u);u+=Math.hypot(B[0]-A[0],B[1]-A[1])}
 if(top!==false)this.q([[P[0][0],y1,P[0][1]],[P[1][0],y1,P[1][1]],[P[2][0],y1,P[2][1]],[P[3][0],y1,P[3][1]]],[0,1,0],top||c,m,[[0,0],[L,0],[L,W],[0,W]])};
function polyTri(mb,o,y,c,m){const p=o.p,t=o.t,n=[0,y>1?-1:1,0];for(const i of t)mb.v(p[2*i],y,p[2*i+1],n,c,m,p[2*i],p[2*i+1])}
function pip(x,z,p){let c=false;for(let i=0,j=p.length/2-1;i<p.length/2;j=i++){const xi=p[2*i],zi=p[2*i+1],xj=p[2*j],zj=p[2*j+1];if((zi>z)!==(zj>z)&&x<(xj-xi)*(z-zi)/(zj-zi)+xi)c=!c}return c}
function walkable(S,x,z){if(!S._wg){const [x0,z0,x1,z1]=S.box,nx=Math.ceil(x1-x0),nz=Math.ceil(z1-z0),g=new Uint8Array(nx*nz);
  for(const r of S.fl.concat(S.gf,S.fo)){for(let j=Math.max(0,Math.floor(r[1]-z0));j<Math.min(nz,Math.ceil(r[3]-z0));j++)for(let i=Math.max(0,Math.floor(r[0]-x0));i<Math.min(nx,Math.ceil(r[2]-x0));i++)g[j*nx+i]=1}
  S._wg={g,nx,nz,x0,z0}}const w=S._wg,i=Math.floor(x-w.x0),j=Math.floor(z-w.z0);return i>=0&&j>=0&&i<w.nx&&j<w.nz&&w.g[j*w.nx+i]===1}

// ---------- 계단·에스컬레이터 ----------
function stairsDown(mb,v,S){const [k,cx,cz,ux,uz,L,W]=v;const vx=-uz,vz=ux,esc=k==='e';
 const dEl=(S&&S.els&&v[11]&&S.els[v[11]]!==undefined)?Math.abs(S.els[v[11]]-S.el):99,rise=Math.max(1.2,Math.min(esc?Math.max(0,L-1.2)*0.577:L*0.533,dEl)),n=Math.max(4,Math.round(rise/(esc?0.2:0.17))),h=rise/n,t=L/n,s0=-L/2;const P=(s,l,y)=>[cx+ux*s+vx*l,y,cz+uz*s+vz*l];const w=W/2-(esc?0.18:0.05);
 const cT=esc?COL.esc:COL.tread,mT=esc?7:6;
 for(let i=0;i<n;i++){const a=s0+i*t,b=a+t,y=-(i+1)*h;mb.q([P(a,-w,y),P(b,-w,y),P(b,w,y),P(a,w,y)],[0,1,0],cT,mT,[[0,0],[1,0],[1,W],[0,W]]);
  mb.q([P(a,-w,y),P(a,w,y),P(a,w,y+h),P(a,-w,y+h)],[ux,0,uz],esc?COL.esc:hx('#a9a397'),0,[[0,0],[1,0],[1,1],[0,1]])}
 for(const sd of [-1,1]){mb.q([P(s0,sd*W/2,-rise-HC),P(-s0,sd*W/2,-rise-HC),P(-s0,sd*W/2,0),P(s0,sd*W/2,0)],[vx*sd,0,vz*sd],esc?COL.metal:COL.wall,esc?8:3,[[0,0],[1,0],[1,1],[0,1]]);
  mb.q([P(s0,sd*(W/2+0.06),0),P(-s0,sd*(W/2+0.06),0),P(-s0,sd*(W/2+0.06),1.05),P(s0,sd*(W/2+0.06),1.05)],[vx*sd,0,vz*sd],COL.metal,8,[[0,0],[1,0],[1,1],[0,1]]);
  mb.q([P(s0,sd*(W/2+0.06),1.05),P(-s0,sd*(W/2+0.06),1.05),P(-s0,sd*(W/2+0.06),1.13),P(s0,sd*(W/2+0.06),1.13)],[0,1,0],COL.rail,0,[[0,0],[1,0],[1,1],[0,1]])}
 mb.q([P(-s0+0.06,-W/2,0),P(-s0+0.06,W/2,0),P(-s0+0.06,W/2,1.05),P(-s0+0.06,-W/2,1.05)],[ux,0,uz],COL.metal,8,[[0,0],[1,0],[1,1],[0,1]]);
 mb.q([P(-s0,-W/2,-rise),P(-s0,W/2,-rise),P(-s0,W/2,-rise+2.6),P(-s0,-W/2,-rise+2.6)],[-ux,0,-uz],COL.glow,10,[[0,0],[1,0],[1,1],[0,1]]);
 // 구멍 둘레 바닥 테두리(0.75m): 칸 모양 들쭉날쭉한 가장자리를 곧게 덮음
 const E=0.75,y0=0.004,hq2=(a0,a1,l0,l1)=>{const A=P(a0,l0,y0),B=P(a1,l0,y0),C=P(a1,l1,y0),D=P(a0,l1,y0);mb.v(A[0],y0,A[2],[0,1,0],COL.floor,1,A[0],A[2]);mb.v(B[0],y0,B[2],[0,1,0],COL.floor,1,B[0],B[2]);mb.v(C[0],y0,C[2],[0,1,0],COL.floor,1,C[0],C[2]);mb.v(A[0],y0,A[2],[0,1,0],COL.floor,1,A[0],A[2]);mb.v(C[0],y0,C[2],[0,1,0],COL.floor,1,C[0],C[2]);mb.v(D[0],y0,D[2],[0,1,0],COL.floor,1,D[0],D[2])};
 hq2(s0-E,s0,-W/2-E,W/2+E);hq2(-s0,-s0+E,-W/2-E,W/2+E);hq2(s0,-s0,-W/2-E,-W/2);hq2(s0,-s0,W/2,W/2+E);
 if(v[12]){const ww=W/2+0.12,e2=-s0+0.12;for(const sd of [-1,1])mb.q([P(s0,sd*ww,0),P(e2,sd*ww,0),P(e2,sd*ww,2.5),P(s0,sd*ww,2.5)],[vx*sd,0,vz*sd],COL.canopy,8,[[0,0],[1,0],[1,1],[0,1]]);
  mb.q([P(e2,-ww,0),P(e2,ww,0),P(e2,ww,2.5),P(e2,-ww,2.5)],[ux,0,uz],COL.canopy,8,[[0,0],[1,0],[1,1],[0,1]]);
  mb.box(cx+ux*0.06,cz+uz*0.06,ux,uz,L+0.6,W+0.6,2.5,2.68,COL.canopy,8,COL.canopy)}
 mb.q([P(-s0,-W/2,-rise+2.6),P(-s0,W/2,-rise+2.6),P(-s0,W/2,0),P(-s0,-W/2,0)],[-ux,0,-uz],COL.wall,3,[[0,0],[1,0],[1,1],[0,1]])}
function stairs(mb,v,S){const [k,cx,cz,ux,uz,L,W,d]=v;const vx=-uz,vz=ux,esc=k==='e';
 const flat=esc?Math.min(1.2,L*0.2):0,slen=L-flat*2,dEl=(S&&S.els&&v[11]&&S.els[v[11]]!==undefined)?Math.abs(S.els[v[11]]-S.el):99;
 let rise=esc?slen*0.577:L*0.533;rise=Math.max(0.6,Math.min(rise,dEl,d===0?1.6:99));const n=Math.max(3,Math.round(rise/(esc?0.2:0.16))),h=rise/n,t=slen/n;
 const s0=-L/2;const P=(s,l,y)=>[cx+ux*s+vx*l,y,cz+uz*s+vz*l];const w=W/2-(esc?0.18:0.05);
 const cT=esc?COL.esc:COL.tread,mT=esc?7:6;
 if(esc){mb.q([P(s0,-w,0.02),P(s0+flat,-w,0.02),P(s0+flat,w,0.02),P(s0,w,0.02)],[0,1,0],COL.metal,8,[[0,0],[flat,0],[flat,1],[0,1]])}
 for(let i=0;i<n;i++){const a=s0+flat+i*t,b=a+t,y=(i+1)*h;
  mb.q([P(a,-w,y),P(b,-w,y),P(b,w,y),P(a,w,y)],[0,1,0],cT,mT,[[0,0],[1,0],[1,W],[0,W]]);           // 디딤판
  mb.q([P(a,-w,y-h),P(a,w,y-h),P(a,w,y),P(a,-w,y)],[-ux,0,-uz],esc?COL.esc:hx('#a9a397'),0,[[0,0],[1,0],[1,1],[0,1]])} // 챌판
 const sy=s=>Math.max(0,Math.min(rise,(s-s0-flat)/slen*rise));
 // 옆 난간(낮은 벽) + 손잡이
 for(const sd of [-1,1]){const l=sd*W/2,steps=12;for(let i=0;i<steps;i++){const a=s0+L*i/steps,b=s0+L*(i+1)/steps,ya=sy(a),yb=sy(b);
   const A0=P(a,l,0),B0=P(b,l,0),B1=P(b,l,yb+0.85),A1=P(a,l,ya+0.85);
   mb.q([A0,B0,B1,A1],[vx*sd,0,vz*sd],esc?COL.metal:COL.wall,esc?8:3,[[a,0],[b,0],[b,1],[a,1]]);
   for(const hr of [0.85,0.65]){const R0=P(a,l*0.97,ya+hr),R1=P(b,l*0.97,yb+hr);mb.q([R0,R1,[R1[0],R1[1]+0.05,R1[2]],[R0[0],R0[1]+0.05,R0[2]]],[0,1,0],COL.rail,0,[[0,0],[1,0],[1,1],[0,1]])}}}
 const se=-s0+0.9;
 mb.q([P(-s0,-W/2,rise),P(se,-W/2,rise),P(se,W/2,rise),P(-s0,W/2,rise)],[0,1,0],cT,0,[[0,0],[1,0],[1,1],[0,1]]);
 if(v[12])return;
 for(const sd of [-1,1])mb.q([P(-s0,sd*W/2,0),P(se,sd*W/2,0),P(se,sd*W/2,rise+1.0),P(-s0,sd*W/2,rise+1.0)],[vx*sd,0,vz*sd],COL.wall,3,[[0,0],[1,0],[1,1],[0,1]]);
 if(rise<HC-0.5){mb.q([P(se,-W/2,0),P(se,W/2,0),P(se,W/2,HC),P(se,-W/2,HC)],[-ux,0,-uz],COL.wall,3,[[0,0],[1,0],[1,1],[0,1]]);return}
 // 천장 위 계단실: 천장 구멍(0.5m 칸)보다 넉넉하게 벽을 세워 빈 곳이 안 보이게
 const sh=s0+L*0.25-0.6,top=rise+2.7,WW=W/2+0.8;
 for(const sd of [-1,1]){const l=sd*WW;mb.q([P(sh,l,HC-0.05),P(se,l,HC-0.05),P(se,l,top),P(sh,l,top)],[vx*sd,0,vz*sd],COL.wall,3,[[0,0],[1,0],[1,1],[0,1]])}
 mb.q([P(sh,-WW,HC-0.05),P(sh,WW,HC-0.05),P(sh,WW,top),P(sh,-WW,top)],[-ux,0,-uz],COL.wall,3,[[0,0],[1,0],[1,1],[0,1]]);
 mb.q([P(sh,-WW,HC+0.01),P(se,-WW,top),P(se,WW,top),P(sh,WW,HC+0.01)],[0,-1,0],COL.ceil,2,[[0,0],[1,0],[1,1],[0,1]]);
 mb.q([P(se,-WW,rise),P(se,WW,rise),P(se,WW,top),P(se,-WW,top)],[-ux,0,-uz],COL.glow,10,[[0,0],[1,0],[1,1],[0,1]]);
 mb.q([P(se,-W/2,0),P(se,W/2,0),P(se,W/2,rise),P(se,-W/2,rise)],[ux,0,uz],COL.wall,3,[[0,0],[1,0],[1,1],[0,1]]);
 for(const sd of [-1,1])mb.q([P(sh,sd*W/2,HC),P(se,sd*W/2,HC),P(se,sd*WW,HC),P(sh,sd*WW,HC)],[0,-1,0],COL.ceil,2,[[0,0],[1,0],[1,1],[0,1]])}
function elevator(mb,v,S,signs){const [k,cx,cz,ux,uz,L,W]=v;const vx=-uz,vz=ux;
 mb.box(cx,cz,ux,uz,L,W,0,HC,COL.metal,8,false);
 // 문: 통로 쪽 면
 const sides=[[ux,uz,L/2,W],[-ux,-uz,L/2,W],[vx,vz,W/2,L],[-vx,-vz,W/2,L]];let best=null;
 for(const s of sides){const px=cx+s[0]*(s[2]+0.9),pz=cz+s[1]*(s[2]+0.9);if(walkable(S,px,pz)){best=s;break}}
 if(!best)best=sides[0];const [nx,nz,off,span]=best,tx=-nz,tz=nx,fx=cx+nx*(off+0.02),fz=cz+nz*(off+0.02),dw=Math.min(0.55,span*0.4);
 mb.wall(fx-tx*dw,fz-tz*dw,fx+tx*dw,fz+tz*dw,0,2.1,COL.door,8);
 mb.wall(fx-tx*0.012,fz-tz*0.012,fx+tx*0.012,fz+tz*0.012,0,2.1,COL.dark,0);
 signs.push({kind:'icon',key:'ev',x:fx+nx*0.03,z:fz+nz*0.03,y:2.45,nx,nz,w:0.42,h:0.42})}

// ---------- 장면 전체 ----------
const SHOP=new Set(['B001']),WCC={B007:'wcm',B008:'wcf',B010:'wc',B011:'wcx',B016:'nurse'};
function build(S){HC=S.hc||3.4;const mb=new MB(),signs=[];
 // 아주 큰 '기타' 공간: 버스 승강장(도로 바닥+난간) / 지하 광장 구멍(하늘로 열림, IMDF opentobelow 방식)
 for(const o of (S.open2||[])){const p=o.p,t=o.t,road=o.style==='road',fc=road?COL.asph:hx('#7b7f84'),up=[0,1,0];
  for(let i=0;i+2<t.length;i+=3)for(const k of [t[i],t[i+1],t[i+2]])mb.v(p[2*k],0.006,p[2*k+1],up,fc,0,p[2*k],p[2*k+1]);
  for(const e of o.e)if(e[4]==='front'){mb.wall(e[0],e[1],e[2],e[3],0,1.1,road?COL.metal:hx('#cfe3ea'),8)}
  if(!road){const sky=[0.80,0.88,0.96],dn=[0,-1,0];for(let i=0;i+2<t.length;i+=3)for(const k of [t[i],t[i+1],t[i+2]])mb.v(p[2*k],HC+0.012,p[2*k+1],dn,sky,10,0,0);
   const n=p.length/2;for(let i=0;i<n;i++){const j=(i+1)%n;mb.wall(p[2*i],p[2*i+1],p[2*j],p[2*j+1],HC-0.02,HC+0.9,hx('#a7a49c'),0)}}}
 for(const r of S.gf)mb.hq(r[0],r[1],r[2],r[3],0,COL.gfloor,9);
 for(const r of S.fl)mb.hq(r[0],r[1],r[2],r[3],0,COL.floor,1);
 for(const r of S.fo)mb.hq(r[0],r[1],r[2],r[3],0,COL.pave,9);
 // 바깥 보행로: 폭 3.2m 띠 + 꺾이는 곳 둥근 판
 const PW=1.6,up=[0,1,0],disc=(x,z)=>{for(let k=0;k<8;k++){const a0=k*Math.PI/4,a1=a0+Math.PI/4;mb.v(x,0.002,z,up,COL.pave,9,x,z);mb.v(x+Math.cos(a0)*PW,0.002,z+Math.sin(a0)*PW,up,COL.pave,9,x,z);mb.v(x+Math.cos(a1)*PW,0.002,z+Math.sin(a1)*PW,up,COL.pave,9,x,z)}};
 for(const p of S.paths){for(let i=0;i+3<p.length;i+=2){const ax=p[i],az=p[i+1],bx=p[i+2],bz=p[i+3],L=Math.hypot(bx-ax,bz-az);if(L<0.05)continue;const nx=-(bz-az)/L*PW,nz=(bx-ax)/L*PW;
   mb.q([[ax+nx,0.002,az+nz],[bx+nx,0.002,bz+nz],[bx-nx,0.002,bz-nz],[ax-nx,0.002,az-nz]],up,COL.pave,9,[[0,0],[1,0],[1,1],[0,1]])}
  for(let i=0;i<p.length;i+=2)disc(p[i],p[i+1])}
 for(const r of S.ce)mb.hq(r[0],r[1],r[2],r[3],HC,COL.ceil,2);
 for(const w of S.walls){const [ax,az,bx,bz,k]=w,L=Math.hypot(bx-ax,bz-az);
  if(k==='wall')mb.wall(ax,az,bx,bz,0,HC,COL.wall,3);
  else if(k==='fence'){mb.wall(ax,az,bx,bz,0,1.1,COL.metal,8);mb.wall(ax,az,bx,bz,2.5,HC,COL.wall,3)}
  else if(k==='door'){mb.wall(ax,az,bx,bz,2.3,HC,COL.wall,3)}
  else if(k==='facade')mb.wall(ax,az,bx,bz,0,FH,COL.facade,12);
  else if(k==='fdoor'){mb.wall(ax,az,bx,bz,2.6,FH,COL.facade,12,0,0);mb.wall(ax,az,bx,bz,2.45,2.6,COL.dark,0)}
  else if(k==='gate'){mb.wall(ax,az,bx,bz,2.5,HC,COL.dark,0);
   const ux=(bx-ax)/L,uz=(bz-az)/L,n=Math.max(2,Math.floor(L/0.92)+1);
   for(let i=0;i<n;i++){const t=(i+0.5)/n,x=ax+(bx-ax)*t,z=az+(bz-az)*t;mb.box(x,z,-uz,ux,1.35,0.2,0,1.0,COL.gate,8,COL.gtop)}}}
 const parea=p=>{let a=0;const n=p.length/2;for(let i=0;i<n;i++){const j=(i+1)%n;a+=p[2*i]*p[2*j+1]-p[2*j]*p[2*i+1]}return Math.abs(a)/2};
 let ri=0;for(const r of S.rooms){ri++;const c=r.c,wk=WCC[c],wc=!!wk,base=wc?COL.wc:COL.wall;
  if(c==='B019'&&parea(r.p)>3000){for(const e of r.e)if(e[4]==='front')mb.wall(e[0],e[1],e[2],e[3],0,1.1,COL.metal,8);continue}  // 아주 큰 '기타' 공간(버스 승강장·광장 구멍 등)은 막힌 방 대신 낮은 난간만
  const band=c==='B005'?hx('#f08a24'):c==='B006'?hx('#1aa260'):BAND[Math.floor(h1(ri)*BAND.length)],glass=GLASS[Math.floor(h1(ri+7)*GLASS.length)];let best=null;
  const front=SHOP.has(c)||c==='B005'||c==='B006';
  for(const e of r.e){const [ax,az,bx,bz,k]=e,L=Math.hypot(bx-ax,bz-az);
   if(k==='front'&&front&&L>0.8){mb.wall(ax,az,bx,bz,0,2.55,glass,4);mb.wall(ax,az,bx,bz,2.55,3.05,band,5);mb.wall(ax,az,bx,bz,3.05,HC,base,3,0,0);if((c!=='B001'||r.n)&&(!best||L>best.L))best={L,ax,az,bx,bz}}
   else if(k==='front'&&wc&&L>1.0){const t0=Math.max(0,0.5-0.6/L),t1=Math.min(1,0.5+0.6/L);
     mb.wall(ax,az,ax+(bx-ax)*t0,az+(bz-az)*t0,0,HC,base,3);mb.wall(ax+(bx-ax)*t1,az+(bz-az)*t1,bx,bz,0,HC,base,3);
     mb.wall(ax+(bx-ax)*t0,az+(bz-az)*t0,ax+(bx-ax)*t1,az+(bz-az)*t1,2.2,HC,base,3);
     mb.wall(ax+(bx-ax)*t0,az+(bz-az)*t0,ax+(bx-ax)*t1,az+(bz-az)*t1,0,2.2,hx('#3a4048'),0);
     if(!best||L>best.L)best={L,ax,az,bx,bz}}
   else mb.wall(ax,az,bx,bz,0,HC,base,3)}
  if(best){const L=best.L,dx=(best.bx-best.ax)/L,dz=(best.bz-best.az)/L,mx=(best.ax+best.bx)/2,mz=(best.az+best.bz)/2;
   let nx=dz,nz=-dx;if(pip(mx+nx*0.3,mz+nz*0.3,r.p)){nx=-nx;nz=-nz}
   if(c==='B001'||(r.n&&c!=='B005'&&c!=='B006'&&!wk)){if(r.n)signs.push({kind:'text',key:'t:'+r.n,x:mx+nx*0.06,z:mz+nz*0.06,y:2.8,nx,nz,w:Math.min(L*0.92,3.4),h:0.34});continue}
   const key=wk||(c==='B005'?'ticket':'info');const wide=key==='wc'?0.9:(key==='ticket'||key==='info')?1.5:0.48;
   signs.push({kind:'icon',key,x:mx+nx*0.04,z:mz+nz*0.04,y:front?2.8:2.75,nx,nz,w:wide,h:0.45})}}
 for(const o of (S.tf||[])){const f=[o.fx||0,o.fz||1],rx=-f[1],rz=f[0],x=o.x,z=o.z,pole=()=>mb.box(x,z,rx,rz,0.08,0.08,0,2.45,COL.metal,8,COL.metal);
  const sg=(key,y,w,h)=>signs.push({kind:key.startsWith('t:')?'text':'icon',key,x:x+f[0]*0.36,z:z+f[1]*0.36,y,nx:f[0],nz:f[1],w,h});
  switch(o.t){case 'tmach':mb.box(x,z,rx,rz,0.95,0.55,0,1.75,hx('#2f6b4f'),8,hx('#1d2329'));sg('tmach',2.05,1.15,0.34);break;
  case 'atm':mb.box(x,z,rx,rz,0.8,0.6,0,1.55,hx('#24476e'),8,hx('#1d2329'));sg('atm',1.85,1.15,0.34);break;
  case 'locker':mb.box(x,z,rx,rz,1.8,0.5,0,1.9,hx('#b9b29c'),3,hx('#8d8778'));sg('locker',2.15,1.15,0.34);break;
  case 'aed':mb.box(x,z,rx,rz,0.45,0.25,0.9,1.5,hx('#ececec'),8,hx('#ececec'));sg('aed',1.72,0.6,0.3);break;
  case 'info2':case 'tofc':mb.box(x,z,rx,rz,1.6,0.7,0,1.05,hx('#d9d4c8'),8,hx('#f2efe8'));sg(o.t==='tofc'?'ticket':'info',2.2,1.5,0.45);break;
  case 'wc2':pole();sg(/多目的|Universal/.test(o.n)?'wcx':(/女/.test(o.n)?'wcf':(/男/.test(o.n)?'wcm':'wc')),2.55,/多目的|女|男/.test(o.n)?0.48:0.9,0.45);break;
  case 'baby':case 'rest':pole();sg(o.t,2.55,1.15,0.34);break;
  case 'bus':pole();sg('b:'+o.n,2.55,0.9,0.45);break;
  default:if(o.n){pole();sg('t:'+o.n,2.6,3.0,0.32)}}}
 for(const o of S.cols){const p=o.p,n=p.length/2;let u=0;for(let i=0;i<n;i++){const j=(i+1)%n;mb.wall(p[2*i],p[2*i+1],p[2*j],p[2*j+1],0,HC,COL.col,8,u);u+=Math.hypot(p[2*j]-p[2*i],p[2*j+1]-p[2*i+1])}}
 for(const v of S.vert){if(v[0]==='v'){elevator(mb,v,S,signs);continue}
  if(v[7]<0)stairsDown(mb,v,S);else stairs(mb,v,S);
  if(v[7]>0&&v[10]&&!v[12]){const [k,cx,cz,ux,uz,L]=v;signs.push({kind:'exit',key:v[10],x:cx-ux*(L/2-0.05),z:cz-uz*(L/2-0.05),y:2.85,nx:-ux,nz:-uz,w:1.15,h:0.42})}
  if(v[0]==='e'&&v[13]){const [k,cx,cz,ux,uz,L]=v;signs.push({kind:'icon',key:v[13]>0?(v[7]>0?'esc_up':(v[7]<0?'esc_dn':'esc_up')):'noentry',x:cx-ux*(L/2+0.25),z:cz-uz*(L/2+0.25),y:2.25,nx:-ux,nz:-uz,w:v[13]>0?0.8:0.4,h:0.4})}
  if(v[7]<0&&v[10]&&v[12]){const [k,cx,cz,ux,uz,L]=v;signs.push({kind:'exit',key:v[10],x:cx-ux*(L/2+0.32),z:cz-uz*(L/2+0.32),y:2.3,nx:-ux,nz:-uz,w:1.15,h:0.36})}}
 return {data:new Float32Array(mb.a),count:mb.a.length/12,signs}}
function assemble(arr){const S={fl:[],fo:[],paths:[],gf:[],ce:[],rooms:[],cols:[],walls:[],opens:[],vert:[],fac:[],nodes:[],zone:[],links:[]};
 for(const r of arr){switch(r.k){case 'meta':S.key=r.key;S.ko=r.ko;S.jp=r.jp;S.box=r.box;S.lat0=r.lat0;S.lon0=r.lon0;S.out=!!r.out;S.el=r.el||0;S.hc=r.hc||3.4;S.els=r.els||{};break;case 'open2':(S.open2=S.open2||[]).push(r);break;case 'tf':(S.tf=S.tf||[]).push(r);break;case 'fl':S.fl.push(r.r);break;case 'fo':S.fo.push(r.r);break;case 'path':S.paths.push(r.p);break;case 'gf':S.gf.push(r.r);break;case 'ce':S.ce.push(r.r);break;
  case 'room':S.rooms.push(r);break;case 'col':S.cols.push(r);break;case 'wall':S.walls.push(r.w);break;case 'open':S.opens.push(r.o);break;case 'vert':S.vert.push(r.v);break;case 'fac':S.fac.push(r);break;
  case 'node':S.nodes.push([r.x,r.z]);S.zone.push(r.zone);break;case 'link':S.links.push([r.a,r.b]);break}}return S}
G.RVMESH={build,HC,COL,pip,walkable,hx,MB,assemble,FH};
})(typeof window!=='undefined'?window:globalThis);
