// ===== 신주쿠역 AR 길안내 MVP =====
(function(){
'use strict';
const $=id=>document.getElementById(id);
const NET=JSON.parse($('data').textContent);
const LVM=NET.levels,LEV=LVM.map(l=>l.key),LI={};LEV.forEach((k,i)=>LI[k]=i);
const EYE=1.4,STEP=0.7,D2R=Math.PI/180;
const REDUCED=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
const plen=p=>{let s=0;for(let i=1;i<p.length;i++)s+=Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]);return s};
// ---------- 길 그래프 (로드뷰와 같은 자료) ----------
const N=[],NL=[],NLOC=[],ZONE=[],BASE={};
LEV.forEach((k,li)=>{BASE[k]=N.length;(NET.nodes[k]||[]).forEach((p,i)=>{N.push([p[0],p[1]]);NL.push(li);NLOC.push(i);ZONE.push(p[2]||'')})});
const NN=N.length,ADJ=Array.from({length:NN},()=>[]);
LEV.forEach(k=>{const b=BASE[k];for(const [i,j] of (NET.links[k]||[])){const a=b+i,c=b+j,d=Math.hypot(N[a][0]-N[c][0],N[a][1]-N[c][1]);ADJ[a].push({j:c,d});ADJ[c].push({j:a,d})}});
for(const c of NET.cross){if(BASE[c.a[0]]===undefined||BASE[c.b[0]]===undefined)continue;const a=BASE[c.a[0]]+c.a[1],b=BASE[c.b[0]]+c.b[1],d=(c.p?plen(c.p):6)+6,o={t:c.t,p:c.p||[N[a],N[b]]};
 ADJ[a].push({j:b,d,x:o});if(!c.one)ADJ[b].push({j:a,d,x:o})}
const ID=i=>LEV[NL[i]]+'-'+String(NLOC[i]).padStart(4,'0');
function parseID(s){const m=/^\s*(B[1-3]|[1-4]F)\s*[-_ ]?\s*(\d{1,4})\s*$/i.exec(s||'');if(!m)return -1;const k=m[1].toUpperCase(),i=+m[2];if(BASE[k]===undefined||i>=(NET.nodes[k]||[]).length)return -1;return BASE[k]+i}
const KO={'バスタ新宿':'바스타 신주쿠','新宿駅':'신주쿠역','ルミネエスト新宿':'루미네 에스트','ルミネ新宿':'루미네 신주쿠','小田急エース':'오다큐 에이스','京王モール':'게이오 몰','東西自由通路':'동서 자유통로','西口地下広場':'서쪽 출구 지하광장'};
const KOD=Object.assign({gate:{},place:{},exit:{},fac:{},shop:{}},NET.ko||{});Object.assign(KO,KOD.place);
const koGate=(lk,n)=>KOD.gate[lk+'|'+n]||KOD.gate[n]||n,koExit=n=>KOD.exit[n]||n;
function zoneName(i){let jp=ZONE[i];if(jp.startsWith('pf:')){const q=jp.slice(3).split('|');return [q[0],q[1]||q[0]]}const [x,z]=N[i],S=LVM[NL[i]];if(jp.startsWith('near:')){const g=jp.slice(5);return [koGate(LEV[NL[i]],g)+' 근처',g+' 付近']}
 if(LEV[NL[i]]==='B1'){if(x>-80&&x<40&&z>-26&&z<4)jp='東西自由通路';else if(x>-250&&x<-95&&z>-100&&z<55&&(jp===''||jp==='新宿駅'))jp='西口地下広場'}
 return jp?[KO[jp]||jp,jp]:[S.ko,S.jp]}
function opOf(lk,n){if(lk==='B2'&&(n==='西改札'||n==='東改札'))return '丸ノ内線';if(lk==='B3')return '大江戸線';
 if(lk==='2F'&&['南改札','東南改札','新南口改札','甲州街道改札','ミライナタワー口改札','南札口'].includes(n))return 'JR';
 if(lk==='1F'&&n==='西口地上改札')return '小田急';
 if(lk==='B1'){if(['西改札','東改札','中央東改札','中央西改札','JR中央西口','ルミネ口'].includes(n))return 'JR';if(n==='西口地下改札')return '小田急';if(n.startsWith('京王')||n==='新都心口')return '京王';if(n.startsWith('大江戸線'))return '大江戸線'}
 return ''}
const POI=(NET.poi||[]).map(p=>({t:p[0],n:p[1],lv:p[2],i:(BASE[p[2]]||0)+p[3]})).filter(p=>BASE[p.lv]!==undefined&&p.i<NN);
const PT={exit:'출구',gate:'개찰구',wc:'화장실',wcm:'남자 화장실',wcf:'여자 화장실',wcx:'다목적 화장실',wc2:'화장실',nurse:'수유실',ev:'엘리베이터',info:'안내소',info2:'안내소',ticket:'매표소',tofc:'매표소',tmach:'표 발매기',atm:'ATM',locker:'코인로커',aed:'AED',baby:'유모차·기저귀',bus:'버스 승강장',rest:'휴게소',shop:''};
const PCAT=[['exit','출구'],['plat','승강장'],['gate','개찰구'],['wc','화장실'],['ev','엘리베이터'],['info','안내소·매표소'],['tmach','표 발매기'],['shop','가게'],['atm','ATM·코인로커'],['etc','AED·버스·기타']];
const inCat=(p,c)=>p.t==='exitx'?c==='etc':c==='wc'?['wc','wcm','wcf','wcx','wc2','nurse'].includes(p.t):c==='info'?['info','info2','ticket','tofc'].includes(p.t):c==='atm'?['atm','locker'].includes(p.t):c==='etc'?['aed','baby','bus','rest'].includes(p.t):p.t===c;
const plab=p=>{if(p.t==='plat'){const q=p.n.split('|');return q[0]+' '+q[1]+'번선 · '+q[2]+' ('+q[3]+')'}if(p.t==='place')return '바스타 신주쿠 (고속버스 터미널)';if(p.t==='exit'||p.t==='exitx'){const n=koExit(p.n),[x,z]=N[p.i],num=/^\d+$/.test(p.n);let s=p.lv==='B2'?(num?'서브나드 '+n+'번 출구':'메트로 '+n+' 출구'):(num&&z>240)?'도에이 '+n+'번 출구':(num&&x<-60)?'서쪽 광장 '+n+'번 계단':(num?n+'번 출구':n+' 출구');return p.t==='exitx'?s+' (폐쇄)':s}if(p.t==='gate')return koGate(p.lv,p.n);if(p.t==='shop'){const s=KOD.shop[p.n];return s?s[0]+' · '+s[1]:p.n}
 if(KOD.fac[p.n]&&p.t!=='ev')return KOD.fac[p.n];if(p.t==='bus')return '버스 승차장 '+p.n;return PT[p.t]+(p.n&&!/^(男|女|多目的|トイレ)/.test(p.n)&&PT[p.t]!==p.n?' '+p.n:'')};
const lvKo=li=>LVM[li].ko;
// ---------- 길찾기 ----------
function dijkFrom(s){const D=new Float64Array(NN).fill(Infinity),PV=new Int32Array(NN).fill(-1),PE=new Array(NN),H=[];
 const push=(d,i)=>{H.push([d,i]);let k=H.length-1;while(k>0){const p=(k-1)>>1;if(H[p][0]<=H[k][0])break;[H[p],H[k]]=[H[k],H[p]];k=p}};
 const pop=()=>{const t=H[0],l=H.pop();if(H.length){H[0]=l;let k=0;for(;;){const a=2*k+1,b=a+1;let m=k;if(a<H.length&&H[a][0]<H[m][0])m=a;if(b<H.length&&H[b][0]<H[m][0])m=b;if(m===k)break;[H[m],H[k]]=[H[k],H[m]];k=m}}return t};
 D[s]=0;push(0,s);
 while(H.length){const [d,i]=pop();if(d>D[i])continue;for(const e of ADJ[i]){const nd=d+e.d;if(nd<D[e.j]){D[e.j]=nd;PV[e.j]=i;PE[e.j]=e;push(nd,e.j)}}}
 return {D,PV,PE}}
const brg=(dx,dz)=>Math.atan2(dx,-dz);            // 북쪽 0, 시계 방향(라디안). x=동쪽, z=남쪽
const nrm=a=>{a%=2*Math.PI;if(a>Math.PI)a-=2*Math.PI;if(a<=-Math.PI)a+=2*Math.PI;return a};
const dn=a=>{a%=360;if(a>180)a-=360;if(a<=-180)a+=360;return a};
function dp(P,eps){if(P.length<3)return P.slice();const keep=new Uint8Array(P.length);keep[0]=keep[P.length-1]=1;const st=[[0,P.length-1]];
 while(st.length){const [a,b]=st.pop();let md=-1,mi=-1;const ax=P[a][0],az=P[a][1],dx=P[b][0]-ax,dz=P[b][1]-az,L2=dx*dx+dz*dz;
  for(let i=a+1;i<b;i++){const px=P[i][0]-ax,pz=P[i][1]-az;let t=L2>1e-9?(px*dx+pz*dz)/L2:0;t=Math.max(0,Math.min(1,t));const d=Math.hypot(px-t*dx,pz-t*dz);if(d>md){md=d;mi=i}}
  if(md>eps){keep[mi]=1;st.push([a,mi],[mi,b])}}
 return P.filter((p,i)=>keep[i])}
function prepLeg(L){const P=dp(L.pts,0.9),Q=[P[0]];for(let i=1;i<P.length;i++)if(Math.hypot(P[i][0]-Q[Q.length-1][0],P[i][1]-Q[Q.length-1][1])>0.05)Q.push(P[i]);
 if(Q.length===1)Q.push([Q[0][0]+0.001,Q[0][1]]);
 const cum=[0];for(let i=1;i<Q.length;i++)cum.push(cum[i-1]+Math.hypot(Q[i][0]-Q[i-1][0],Q[i][1]-Q[i-1][1]));
 const raw=[];for(let i=1;i<Q.length-1;i++){const b0=brg(Q[i][0]-Q[i-1][0],Q[i][1]-Q[i-1][1]),b1=brg(Q[i+1][0]-Q[i][0],Q[i+1][1]-Q[i][1]);raw.push({s:cum[i],deg:nrm(b1-b0)/D2R})}
 const mv=[];for(const m of raw){const l=mv[mv.length-1];if(l&&m.s-l.s<4){l.deg=dn(l.deg+m.deg);l.s=(l.s+m.s)/2}else mv.push({s:m.s,deg:m.deg})}   // 4m 안의 꺾임은 하나로
 L.P=Q;L.cum=cum;L.len=cum[cum.length-1];L.mv=mv.filter(m=>Math.abs(m.deg)>=25);return L}
function makeRoute(s,dest){const R=dijkFrom(s),T=dest.i;if(!isFinite(R.D[T]))return null;const seq=[];for(let i=T;i!==-1;i=R.PV[i]){seq.push(i);if(i===s)break}seq.reverse();if(seq[0]!==s)return null;
 const legs=[];let cur={lv:NL[s],pts:[N[s]],cross:null};
 for(let k=1;k<seq.length;k++){const i=seq[k],e=R.PE[i];
  if(e&&e.x){const fr=NL[seq[k-1]],to=NL[i];cur.cross={t:e.x.t,to,up:(LVM[to].el||0)>(LVM[fr].el||0),len:plen(e.x.p)};legs.push(cur);cur={lv:to,pts:[N[i]],cross:null}}
  else cur.pts.push(N[i])}
 legs.push(cur);legs.forEach(prepLeg);return {legs,dest,total:R.D[T],start:s}}
function posAt(L,s){s=Math.max(0,Math.min(L.len,s));let k=0;while(k<L.cum.length-2&&L.cum[k+1]<s)k++;const a=L.P[k],b=L.P[k+1],sl=L.cum[k+1]-L.cum[k],t=sl>1e-6?(s-L.cum[k])/sl:0;return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,brg(b[0]-a[0],b[1]-a[1])]}
// ---------- 안내 문장 ----------
const TT={6:'계단',5:'에스컬레이터',4:'엘리베이터',1:'경사로'};
const ro=w=>{const c=(w||'').trim().slice(-1).charCodeAt(0)-0xAC00;if(c<0||c>11171)return '으로';const j=c%28;return (j===0||j===8)?'로':'으로'};   // 받침 없거나 ㄹ이면 '로'
const side=d=>d>0?'오른쪽':'왼쪽';
const turnNow=d=>Math.abs(d)<60?'살짝 '+side(d)+'으로 가요':Math.abs(d)<140?side(d)+'으로 돌아요':'뒤로 돌아요';
const turnSoon=d=>Math.abs(d)<60?'살짝 '+side(d)+'으로':Math.abs(d)<140?side(d)+'으로':'뒤로 돌기';
function crossText(c,now){const tn=TT[c.t]||'통로',to=lvKo(c.to);if(c.t===4)return now?'엘리베이터를 타고 '+to+ro(to)+' 가요':'엘리베이터 ('+to+')';
 return now?tn+ro(tn)+' '+to+'에 '+(c.up?'올라가요':'내려가요'):tn+' ('+to+(c.up?' ↑':' ↓')+')'}
const ST={R:null,li:0,s:0,wait:false,arrived:false,on:false,sim:false,simH:0,simP:18,walk:false,steps:0,cam:null,t0:0,lastT:0,waitT:0,msg:'',msgT:0};
function remaining(){const R=ST.R;let r=Math.max(0,R.legs[ST.li].len-ST.s);for(let k=ST.li;k<R.legs.length;k++){const L=R.legs[k];if(k>ST.li)r+=L.len;if(L.cross)r+=L.cross.len}return r}
function guide(){const R=ST.R,L=R.legs[ST.li],s=ST.s,fl=R.legs.length-1-ST.li;
 const sub=ST.arrived?'':'목적지까지 약 '+Math.round(remaining())+'m'+(fl>0?' · 층 이동 '+fl+'번':'');
 if(ST.arrived)return {t:'도착했어요: '+plab(R.dest),sub:lvKo(L.lv)};
 if(ST.wait&&L.cross)return {t:crossText(L.cross,true),sub:"다 이동했으면 '도착했어요'를 눌러요"};
 const m=L.mv.find(m=>m.s>s+0.5),end=L.len-s;let t;
 if(m){const d=m.s-s;t=d<5?turnNow(m.deg):Math.round(d)+'m 앞에서 '+turnSoon(m.deg)}
 else if(L.cross)t=end<5?crossText(L.cross,true):Math.round(end)+'m 앞 '+crossText(L.cross,false);
 else t=end<5?'곧 도착해요':'앞으로 '+Math.round(end)+'m 가면 목적지';
 return {t,sub}}
function advance(d){if(!ST.R||ST.arrived)return;const L=ST.R.legs[ST.li];if(ST.wait&&d>0)return;ST.wait=false;ST.s=Math.max(0,ST.s+d);
 if(ST.s>=L.len-0.3){ST.s=L.len;if(L.cross){ST.wait=true;ST.waitT=0}else ST.arrived=true}}
function nextLeg(){if(!ST.R)return;if(ST.wait&&ST.li<ST.R.legs.length-1){ST.li++;ST.s=0;ST.wait=false;advance(0)}}
// ---------- 방향 (W3C DeviceOrientation 기준: 지구 좌표 x=동, y=북, z=위) ----------
function rotM(a,b,g){const cA=Math.cos(a*D2R),sA=Math.sin(a*D2R),cB=Math.cos(b*D2R),sB=Math.sin(b*D2R),cG=Math.cos(g*D2R),sG=Math.sin(g*D2R);
 return [cA*cG-sA*sB*sG,-sA*cB,cA*sG+sA*sB*cG, sA*cG+cA*sB*sG,cA*cB,sA*sG-cA*sB*cG, -cB*sG,sB,cB*cG]}
function headDeg(M){let fx=-M[2],fy=-M[5];if(Math.hypot(fx,fy)<0.35){fx=M[1];fy=M[4]}const h=Math.atan2(fx,fy)/D2R;return (h+360)%360}   // 카메라가 보는 방향(눕히면 휴대폰 위쪽)
const O={a:0,b:75,g:0,n:0,kind:'',off:0,auto:true};
function onOri(e,abs){if(e.alpha==null&&e.beta==null)return;O.a=e.alpha||0;O.b=e.beta||0;O.g=e.gamma||0;O.n++;
 const ch=e.webkitCompassHeading;
 if(typeof ch==='number'&&isFinite(ch)){O.kind='ios';if(O.auto&&Math.abs(O.b)>40&&Math.abs(O.b)<140){const want=dn(headDeg(rotM(O.a,O.b,O.g))-ch);O.off=O.n<8?want:dn(O.off+dn(want-O.off)*0.05)}}
 else O.kind=(abs||e.absolute)?'abs':'rel'}
let mag=9.8,low=true,lastStep=0;
function onMot(e){const a=e.accelerationIncludingGravity;if(!a||a.x==null)return;const m=Math.hypot(a.x,a.y,a.z);mag=mag*0.75+m*0.25;const now=performance.now();
 if(low&&mag>10.9&&now-lastStep>330){low=false;lastStep=now;ST.steps++;if(ST.on&&!ST.sim)advance(STEP)}else if(!low&&mag<9.9)low=true}
// ---------- 화면 ----------
const cv=$('c'),ctx=cv.getContext('2d'),vid=$('v'),mm=$('mm'),mx=mm.getContext('2d');let W=0,H=0,F=500,CS=1,SN=0;
function size(){const dpr=Math.min(2,window.devicePixelRatio||1);W=window.innerWidth||360;H=window.innerHeight||640;cv.width=Math.round(W*dpr);cv.height=Math.round(H*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);
 mm.width=Math.round(120*dpr);mm.height=Math.round(120*dpr);mx.setTransform(dpr,0,0,dpr,0,0)}
function focal(){const vw=vid.videoWidth,vh=vid.videoHeight;if(ST.cam&&vw>0&&vh>0){const sc=Math.max(W/vw,H/vh);return Math.max(vw,vh)/2/Math.tan(32*D2R)*sc}return (Math.max(W,H)/2)/Math.tan(31*D2R)}
let M=rotM(0,75,0),CX=0,CZ=0;
function P3(x,y,z){const px=x-CX,py=CZ-z,pz=y-EYE;const dx=M[0]*px+M[3]*py+M[6]*pz,dy=M[1]*px+M[4]*py+M[7]*pz,dz=M[2]*px+M[5]*py+M[8]*pz;
 const sx=dx*CS-dy*SN,sy=dx*SN+dy*CS,d=-dz;return [W/2+F*sx/d,H/2-F*sy/d,d]}
function poly(pts,fill,stroke,lw){for(const p of pts)if(p[2]<0.35)return false;ctx.beginPath();ctx.moveTo(pts[0][0],pts[0][1]);for(let i=1;i<pts.length;i++)ctx.lineTo(pts[i][0],pts[i][1]);ctx.closePath();
 if(fill){ctx.fillStyle=fill;ctx.fill()}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=lw||2;ctx.stroke()}return true}
function ribbon(L,s0,s1){const w=0.5,Lp=[],Rp=[];   // 보이는 구간마다 한 덩어리로 칠함(겹침 줄무늬 없음)
 const flush=()=>{if(Lp.length>1){ctx.beginPath();ctx.moveTo(Lp[0][0],Lp[0][1]);for(const p of Lp)ctx.lineTo(p[0],p[1]);for(let i=Rp.length-1;i>=0;i--)ctx.lineTo(Rp[i][0],Rp[i][1]);ctx.closePath();
  const g=ctx.createLinearGradient(0,H,0,Math.min(Lp[Lp.length-1][1],H*0.4));g.addColorStop(0,'rgba(29,116,232,0.5)');g.addColorStop(1,'rgba(29,116,232,0.15)');ctx.fillStyle=g;ctx.fill()}Lp.length=0;Rp.length=0};
 for(let s=s0;;s=Math.min(s+1,s1)){const a=posAt(L,s),b=a[2],k=posAt(L,Math.min(s+0.5,L.len))[2],r=[Math.cos((b+k)/2),Math.sin((b+k)/2)],ad=Math.abs(nrm(k-b))>2.5?[Math.cos(b),Math.sin(b)]:r;
  const l=P3(a[0]-ad[0]*w,0,a[1]-ad[1]*w),q=P3(a[0]+ad[0]*w,0,a[1]+ad[1]*w);if(l[2]<0.35||q[2]<0.35)flush();else{Lp.push(l);Rp.push(q)}if(s>=s1)break}
 flush()}
const CHV=[[0.42,0],[-0.08,0.5],[-0.36,0.5],[0.12,0],[-0.36,-0.5],[-0.08,-0.5]];
function chevrons(L,t){const ph=REDUCED?0:(t/1000*1.1)%2.4,end=Math.min(L.len-0.2,ST.s+30);
 for(let s=ST.s+1.2+ph;s<end;s+=2.4){const [x,z,b]=posAt(L,s),d=[Math.sin(b),-Math.cos(b)],r=[Math.cos(b),Math.sin(b)];const al=Math.max(0.3,0.95-(s-ST.s)/32);
  poly(CHV.map(([u,v])=>P3(x+d[0]*u+r[0]*v,0.01,z+d[1]*u+r[1]*v)),'rgba(255,255,255,'+al.toFixed(2)+')','rgba(12,64,150,'+al.toFixed(2)+')',2)}}
function pin(x,z,label,col){const a=P3(x,0,z),b=P3(x,2.1,z);if(a[2]<0.35||b[2]<0.35)return;ctx.strokeStyle=col;ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.stroke();
 const r=Math.max(9,Math.min(26,F*0.35/b[2]));ctx.fillStyle=col;ctx.beginPath();ctx.arc(b[0],b[1]-r,r,0,7);ctx.fill();ctx.font='700 14px sans-serif';const w=ctx.measureText(label).width+16;
 ctx.fillStyle='rgba(16,19,23,.82)';ctx.fillRect(b[0]-w/2,b[1]-2*r-30,w,24);ctx.fillStyle='#fff';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(label,b[0],b[1]-2*r-18)}
function simBG(){const g=ctx.createLinearGradient(0,0,0,H);g.addColorStop(0,'#2b3440');g.addColorStop(1,'#151a20');ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
 ctx.strokeStyle='rgba(255,255,255,.13)';ctx.lineWidth=1;const x0=Math.floor(CX/2)*2,z0=Math.floor(CZ/2)*2;
 for(let k=-15;k<=15;k++)for(let m=-15;m<15;m++){const A=P3(x0+k*2,0,z0+m*2),B=P3(x0+k*2,0,z0+m*2+2),C=P3(x0+m*2,0,z0+k*2),D=P3(x0+m*2+2,0,z0+k*2);
  ctx.beginPath();if(A[2]>0.35&&B[2]>0.35){ctx.moveTo(A[0],A[1]);ctx.lineTo(B[0],B[1])}if(C[2]>0.35&&D[2]>0.35){ctx.moveTo(C[0],C[1]);ctx.lineTo(D[0],D[1])}ctx.stroke()}}
function sideHint(L,hc){const q=posAt(L,Math.min(L.len,ST.s+5));if(Math.hypot(q[0]-CX,q[1]-CZ)<0.8)return 0;const rel=nrm(brg(q[0]-CX,q[1]-CZ)-hc*D2R);if(Math.abs(rel)<0.62)return 0;
 const r=rel>0,x=r?W-40:40,y=H*0.5;ctx.fillStyle='rgba(255,212,0,.95)';ctx.beginPath();if(r){ctx.moveTo(x+24,y);ctx.lineTo(x-14,y-30);ctx.lineTo(x-14,y+30)}else{ctx.moveTo(x-24,y);ctx.lineTo(x+14,y-30);ctx.lineTo(x+14,y+30)}ctx.closePath();ctx.fill();return r?1:-1}
function mini(L,hc){const c=mx,S=1.6;c.fillStyle='#e6e8eb';c.fillRect(0,0,120,120);const X=x=>60+(x-CX)*S,Y=z=>60+(z-CZ)*S;
 c.lineCap='round';c.lineJoin='round';c.strokeStyle='#1d74e8';c.lineWidth=4;c.beginPath();L.P.forEach((p,i)=>i?c.lineTo(X(p[0]),Y(p[1])):c.moveTo(X(p[0]),Y(p[1])));c.stroke();
 if(ST.li===ST.R.legs.length-1){const e=L.P[L.P.length-1];c.fillStyle='#e8402a';c.beginPath();c.arc(X(e[0]),Y(e[1]),5,0,7);c.fill()}
 const h=hc*D2R;c.fillStyle='rgba(29,116,232,.35)';c.beginPath();c.moveTo(60,60);c.arc(60,60,26,h-Math.PI/2-0.45,h-Math.PI/2+0.45);c.closePath();c.fill();
 c.fillStyle='#fff';c.strokeStyle='#1d74e8';c.lineWidth=3;c.beginPath();c.arc(60,60,6,0,7);c.fill();c.stroke();c.fillStyle='#333';c.font='700 11px sans-serif';c.textAlign='center';c.fillText('N',60,11)}
let lastHud='';
function frame(t){if(!ST.on)return;const dt=ST.lastT?Math.min(0.1,(t-ST.lastT)/1000):0;ST.lastT=t;const R=ST.R;
 if(ST.sim&&ST.walk&&!ST.arrived){if(ST.wait){ST.waitT+=dt;if(ST.waitT>1.5)nextLeg()}else advance(1.2*dt)}
 const L=R.legs[ST.li],p=posAt(L,ST.s);CX=p[0];CZ=p[1];
 if(ST.sim&&ST.walk&&!ST.wait&&!drag&&performance.now()-dragT>2000){const q=posAt(L,Math.min(L.len,ST.s+2.5));if(Math.hypot(q[0]-CX,q[1]-CZ)>0.5)ST.simH=nrm(ST.simH+nrm(brg(q[0]-CX,q[1]-CZ)-ST.simH)*Math.min(1,dt*2.5))}   // 연습 모드: 걷는 쪽을 봄
 let a,b,g;if(ST.sim||O.n===0){a=-ST.simH/D2R;b=90-ST.simP;g=0}else{a=O.a+O.off;b=O.b;g=O.g}
 M=rotM(a,b,g);const ang=((screen.orientation&&screen.orientation.angle)||window.orientation||0)*D2R;CS=Math.cos(ang);SN=Math.sin(ang);F=focal();const hc=headDeg(M);
 ctx.clearRect(0,0,W,H);if(!ST.cam)simBG();
 if(!ST.wait&&!ST.arrived){ribbon(L,Math.max(0,ST.s-1),Math.min(L.len,ST.s+45));chevrons(L,t)}
 const e=L.P[L.P.length-1];if(L.len-ST.s<70){if(L.cross)pin(e[0],e[1],(TT[L.cross.t]||'통로')+(L.cross.up?' ↑ ':' ↓ ')+LEV[L.cross.to],'#ffb000');else pin(e[0],e[1],'목적지','#e8402a')}
 const sh=(ST.wait||ST.arrived)?0:sideHint(L,hc);mini(L,hc);
 const gd=guide();let line=gd.t,sub=gd.sub;if(sh)sub=(sh>0?'오른쪽':'왼쪽')+'으로 몸을 돌려요 · '+sub;if(ST.msg&&t-ST.msgT<2500)sub=ST.msg;
 const key=line+'|'+sub+'|'+ST.wait+ST.arrived;if(key!==lastHud){lastHud=key;$('ins').textContent=line;$('sub').textContent=sub;$('bnext').style.display=ST.wait?'':'none';$('bwalk').textContent=ST.walk?'멈추기':'걷기'}
 requestAnimationFrame(frame)}
function flash(m){ST.msg=m;ST.msgT=performance.now()}
// ---------- 시작 화면 ----------
const SEL={s:-1,sp:null,d:null,cs:'exit',cd:'exit',D:null};
function btn(box,txt,on,fn){const b=document.createElement('button');b.textContent=txt;if(on)b.className='on';b.onclick=fn;box.appendChild(b)}
function chips(box,cur,fn){box.innerHTML='';for(const [c,l] of PCAT){const b=document.createElement('button');b.className='chip'+(c===cur?' on':'');b.textContent=l;b.onclick=()=>fn(c);box.appendChild(b)}}
const where=p=>{const l=lvKo(LI[p.lv]),z=zoneName(p.i)[0];return z===l?l:l+' · '+z};
const match=(p,q)=>(plab(p)+' '+p.n+' '+p.lv+' '+where(p)+' '+zoneName(p.i)[1]).toLowerCase().includes(q.toLowerCase());
const byLab=(a,b)=>LI[a.lv]-LI[b.lv]||plab(a).localeCompare(plab(b),'ja');
const dist=m=>m<1000?Math.round(m)+'m':(m/1000).toFixed(1)+'km';
function refresh(){const qs=$('qs').value.trim(),qd=$('qd').value.trim();
 chips($('cs'),qs?'':SEL.cs,c=>{SEL.cs=c;$('qs').value='';refresh()});chips($('cd'),qd?'':SEL.cd,c=>{SEL.cd=c;$('qd').value='';refresh()});
 const ls=$('ls');ls.innerHTML='';const id=parseID(qs);if(id>=0)btn(ls,'지점 '+ID(id)+' · '+lvKo(NL[id])+' · '+zoneName(id)[0],SEL.s===id&&!SEL.sp,()=>pickS(id,null));
 POI.filter(p=>qs?match(p,qs):inCat(p,SEL.cs)).sort(byLab).slice(0,80).forEach(p=>btn(ls,plab(p)+' · '+where(p),SEL.sp===p,()=>pickS(p.i,p)));
 if(!ls.firstChild)btn(ls,'찾는 곳이 없어요',false,()=>{});
 const ld=$('ld');ld.innerHTML='';let L=POI.filter(p=>p.i!==SEL.s&&(qd?match(p,qd):inCat(p,SEL.cd)));
 if(SEL.D){L=L.filter(p=>isFinite(SEL.D[p.i]));L.sort((a,b)=>SEL.D[a.i]-SEL.D[b.i])}else L.sort(byLab);
 L.slice(0,40).forEach(p=>btn(ld,plab(p)+' · '+where(p)+(SEL.D?' · '+dist(SEL.D[p.i]):''),SEL.d===p,()=>{SEL.d=p;refresh()}));
 if(!ld.firstChild)btn(ld,'찾는 곳이 없어요',false,()=>{});
 $('start').disabled=!(SEL.s>=0&&SEL.d&&SEL.D&&isFinite(SEL.D[SEL.d.i]))}
function pickS(i,p){SEL.s=i;SEL.sp=p;SEL.D=dijkFrom(i).D;if(SEL.d&&!isFinite(SEL.D[SEL.d.i]))SEL.d=null;refresh()}
async function begin(){const R=makeRoute(SEL.s,SEL.d);if(!R){alert('길을 찾지 못했어요');return}
 ST.R=R;ST.li=0;ST.s=0;ST.wait=false;ST.arrived=false;ST.walk=false;ST.sim=$('sim').checked;ST.simH=posAt(R.legs[0],0)[2];advance(0);
 if(!ST.sim){const DO=window.DeviceOrientationEvent,DM=window.DeviceMotionEvent;let p1=null,p2=null;
  try{if(DO&&typeof DO.requestPermission==='function')p1=DO.requestPermission()}catch(e){}try{if(DM&&typeof DM.requestPermission==='function')p2=DM.requestPermission()}catch(e){}
  try{await p1}catch(e){}try{await p2}catch(e){}
  if('ondeviceorientationabsolute' in window)window.addEventListener('deviceorientationabsolute',e=>onOri(e,true),true);else window.addEventListener('deviceorientation',e=>onOri(e,false),true);
  window.addEventListener('devicemotion',onMot,true);
  try{const s=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:720}},audio:false});vid.srcObject=s;ST.cam=s;try{await vid.play()}catch(e){}}
  catch(e){flash(location.protocol!=='https:'?'카메라는 HTTPS 주소에서만 켜져요':'카메라를 켜지 못했어요 (권한 확인)')}
  try{if(navigator.wakeLock)ST.lock=await navigator.wakeLock.request('screen')}catch(e){}
  setTimeout(()=>{if(ST.on&&!ST.sim&&O.n===0){ST.sim=true;flash('방향 센서가 없어 연습 모드로 바꿨어요')}},2500)}
 $('setup').style.display='none';for(const k of ['hud','ctl','mm'])$(k).style.display=k==='ctl'?'flex':'block';$('bwalk').style.display=ST.sim?'':'none';
 ST.on=true;ST.lastT=0;size();lastHud='';if(!ST.sim&&O.kind!=='abs')flash("길 방향(지도 파란 선)을 바라보고 '방향 맞추기'를 눌러요");requestAnimationFrame(frame)}
function stop(){ST.on=false;if(ST.cam){for(const t of ST.cam.getTracks())t.stop();ST.cam=null;vid.srcObject=null}try{ST.lock&&ST.lock.release()}catch(e){}
 for(const k of ['hud','ctl','mm'])$(k).style.display='none';$('setup').style.display='block'}
function calibrate(){const L=ST.R.legs[ST.li],b=posAt(L,ST.s)[2];if(ST.sim||O.n===0){ST.simH=b;flash('길 방향으로 맞췄어요');return}
 O.off=dn(headDeg(rotM(O.a,O.b,O.g))-b/D2R);O.auto=false;flash('방향을 맞췄어요')}
let drag=null,dragT=0;
function init(){size();window.addEventListener('resize',size);
 $('qs').addEventListener('input',refresh);$('qd').addEventListener('input',refresh);$('start').addEventListener('click',begin);
 $('bcal').addEventListener('click',calibrate);$('bback').addEventListener('click',()=>advance(-5));$('bfwd').addEventListener('click',()=>advance(5));
 $('bwalk').addEventListener('click',()=>{ST.walk=!ST.walk;lastHud=''});$('bnext').addEventListener('click',nextLeg);$('bend').addEventListener('click',stop);
 cv.addEventListener('pointerdown',e=>{drag=[e.clientX,e.clientY]});window.addEventListener('pointerup',()=>{drag=null});
 cv.addEventListener('pointermove',e=>{if(!drag||!(ST.sim||O.n===0))return;dragT=performance.now();ST.simH=nrm(ST.simH-(e.clientX-drag[0])*0.005);ST.simP=Math.max(0,Math.min(45,ST.simP+(e.clientY-drag[1])*0.1));drag=[e.clientX,e.clientY]});
 const m=/from=([^&]+)/.exec(location.hash||'');if(m){const i=parseID(decodeURIComponent(m[1]));if(i>=0){$('qs').value=ID(i);pickS(i,null);return}}
 refresh()}
window.__ar={POI,N,NL,LEV,LVM,makeRoute,posAt,guide,advance,nextLeg,ST,O,rotM,headDeg,P3:(m,cx,cz,x,y,z,w,h,f)=>{M=m;CX=cx;CZ=cz;W=w;H=h;F=f;CS=1;SN=0;return P3(x,y,z)},plab,parseID,ID,SEL,pickS,refresh,frame,begin,calibrate,zoneName};
init();
})();
