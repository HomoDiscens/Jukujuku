// ===== 신주쿠역 로드뷰 v2: 여러 층·층 이동 =====
(function(){
'use strict';
const NET=window.SJNET,LVD={},RM=window.RVMESH,HC=RM.HC,EYE=1.6,LVM=NET.levels;
const LEV=LVM.map(l=>l.key),LI={};LEV.forEach((k,i)=>LI[k]=i);
const SKY=[0.79,0.86,0.93];
const plen=p=>{let s=0;for(let i=1;i<p.length;i++)s+=Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]);return s};
// 전체 지점(층마다 이어 붙임)
const N=[],NL=[],NLOC=[],ZONE=[],NOUT=[],NIG=[],BASE={};
LEV.forEach((k,li)=>{BASE[k]=N.length;(NET.nodes[k]||[]).forEach((p,i)=>{N.push([p[0],p[1]]);NL.push(li);NLOC.push(i);ZONE.push(p[2]||'');NOUT.push(p[3]||0);NIG.push(p[4]||0)})});
const NN=N.length,ADJ=Array.from({length:NN},()=>[]);
LEV.forEach(k=>{const b=BASE[k];for(const [i,j] of (NET.links[k]||[])){const a=b+i,c=b+j,d=Math.hypot(N[a][0]-N[c][0],N[a][1]-N[c][1]);ADJ[a].push({j:c,d});ADJ[c].push({j:a,d})}});
const CROSS=[];
for(const c of NET.cross){if(BASE[c.a[0]]===undefined||BASE[c.b[0]]===undefined)continue;const a=BASE[c.a[0]]+c.a[1],b=BASE[c.b[0]]+c.b[1],d=(c.p?plen(c.p):6)+6,o={a,b,t:c.t,one:c.one,p:c.p||[N[a],N[b]]};
 CROSS.push(o);ADJ[a].push({j:b,d,x:o,fw:true});if(!c.one)ADJ[b].push({j:a,d,x:o,fw:false})}
const RADJ=Array.from({length:NN},()=>[]);for(let i=0;i<NN;i++)for(const e of ADJ[i])RADJ[e.j].push({j:i,d:e.d});
const ID=i=>LEV[NL[i]]+'-'+String(NLOC[i]).padStart(4,'0');
const KO={'バスタ新宿':'바스타 신주쿠','新宿駅':'신주쿠역','ルミネエスト新宿':'루미네 에스트','ルミネ新宿':'루미네 신주쿠','小田急エース':'오다큐 에이스','京王モール':'게이오 몰','東西自由通路':'동서 자유통로','西口地下広場':'서쪽 출구 지하광장'};
// 지도 앱식 한국어 이름(net.json의 ko). 원래 일본어는 작은 글씨로 함께 보여서 실제 안내판과 맞춰 보기 쉽게 함
const KOD=Object.assign({gate:{},place:{},exit:{},fac:{},shop:{}},(window.SJNET&&SJNET.ko)||{});Object.assign(KO,KOD.place);
const koGate=(lk,n)=>KOD.gate[lk+'|'+n]||KOD.gate[n]||n,koFac=n=>KOD.fac[n]||n,koShop=n=>KOD.shop[n]||null,koExit=n=>KOD.exit[n]||n;
function koText(s){const sh=koShop(s);if(sh)return [sh[0],s];const f=KOD.fac[s];return f?[f,s]:[s,'']}
function zoneName(i){const S=LVM[NL[i]],[x,z]=N[i];let jp=ZONE[i];if(jp.startsWith('pf:')){const q=jp.slice(3).split('|');return [q[0],q[1]||q[0]]}if(jp.startsWith('near:')){const g=jp.slice(5);return [koGate(LEV[NL[i]],g)+' 근처',g+' 付近']}
 if(LEV[NL[i]]==='B1'){if(x>-80&&x<40&&z>-26&&z<4)jp='東西自由通路';else if(x>-250&&x<-95&&z>-100&&z<55&&(jp===''||jp==='新宿駅'))jp='西口地下広場'}
 if(jp)return [KO[jp]||jp,jp];
 const q=landmark(i);return q?[plab(q)+' 근처',(q.t==='exit'?q.n+'番出口':q.n)+' 付近']:[S.ko,S.jp]}
const LMK=new Map();   // 이름 없는 곳은 같은 층의 가장 가까운 출구·개찰구(70m 안)를 기준으로 부름
function landmark(i){if(LMK.has(i))return LMK.get(i);let b=null,bd=70;try{for(const p of POI){if(NL[p.i]!==NL[i]||(p.t!=='exit'&&p.t!=='gate'))continue;const d=Math.hypot(N[p.i][0]-N[i][0],N[p.i][1]-N[i][1]);if(d<bd){bd=d;b=p}}}catch(e){return null}LMK.set(i,b);return b}
const nearest=(x,z,li)=>{let b=-1,bd=1e9;for(let i=0;i<NN;i++){if(li!==undefined&&NL[i]!==li)continue;const d=Math.hypot(N[i][0]-x,N[i][1]-z);if(d<bd){bd=d;b=i}}return [b,bd]};
// 가까운 순 길찾기(이진 힙)
function dijk(src){const D=new Float64Array(NN).fill(Infinity),NX=new Int32Array(NN).fill(-1),H=[];const push=(d,i)=>{H.push([d,i]);let k=H.length-1;while(k>0){const p=(k-1)>>1;if(H[p][0]<=H[k][0])break;[H[p],H[k]]=[H[k],H[p]];k=p}};
 const pop=()=>{const t=H[0],l=H.pop();if(H.length){H[0]=l;let k=0;for(;;){const a=2*k+1,b=a+1;let m=k;if(a<H.length&&H[a][0]<H[m][0])m=a;if(b<H.length&&H[b][0]<H[m][0])m=b;if(m===k)break;[H[m],H[k]]=[H[k],H[m]];k=m}}return t};
 for(const s of src){D[s]=0;push(0,s)}
 while(H.length){const [d,i]=pop();if(d>D[i])continue;for(const e of RADJ[i]){const j=e.j,nd=d+e.d;if(nd<D[j]){D[j]=nd;NX[j]=i;push(nd,j)}}}
 return {D,NX}}
// 운영사 (B1 개찰 이름 기준)
function opOf(lk,n){if(lk==='2F'&&n==='中央改札')return {s:'西武',c:'#2f5fb3',en:'Seibu Line'};if(n==='南札口')return {s:'小田急',c:'#1d6fc4',en:'Odakyu Line'};if(n==='ルミネ口'||n==='広場口')return {s:'京王',c:'#c8006e',en:'Keio Line'};if(/小滝橋|ＪＲ新宿駅方面/.test(n))return {s:'大江戸',c:'#b6007a',en:'Oedo Line'};if(lk==='B2'&&(n==='西改札'||n==='東改札'))return {s:'丸ノ内',c:'#f62e36',en:'Marunouchi Line'};if(lk==='B3')return {s:'大江戸',c:'#b6007a',en:'Oedo Line'};
 if(lk==='2F'&&['南改札','東南改札','新南口改札','甲州街道改札','ミライナタワー口改札'].includes(n))return {s:'JR',c:'#1a9a3b',en:'JR Lines'};
 if(lk==='1F'&&n==='西口地上改札')return {s:'小田急',c:'#1d6fc4',en:'Odakyu Line'};
 if(lk==='B1'){if(['西改札','東改札','中央東改札','中央西改札','JR中央西口','ＪＲ中央西口'].includes(n))return {s:'JR',c:'#1a9a3b',en:'JR Lines'};
  if(n==='西口地下改札')return {s:'小田急',c:'#1d6fc4',en:'Odakyu Line'};if(n.startsWith('京王')||n==='新都心口')return {s:'京王',c:'#c8006e',en:'Keio Line'};if(n.startsWith('大江戸線'))return {s:'大江戸',c:'#b6007a',en:'Oedo Line'}}
 return {s:'',c:'#5b6b80',en:''}}
// ---------- 글자판 ----------
const sans='"Hiragino Sans","Hiragino Kaku Gothic ProN","Noto Sans JP","Noto Sans CJK JP","Yu Gothic","Apple SD Gothic Neo",sans-serif';
function rr(c,x,y,w,h,r){c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath()}
function arrow(c,x,y,s,ang){c.save();c.translate(x,y);c.rotate(ang);c.beginPath();c.moveTo(0,-s*0.5);c.lineTo(s*0.42,-s*0.05);c.lineTo(s*0.15,-s*0.05);c.lineTo(s*0.15,s*0.5);c.lineTo(-s*0.15,s*0.5);c.lineTo(-s*0.15,-s*0.05);c.lineTo(-s*0.42,-s*0.05);c.closePath();c.fill();c.restore()}
const IW=230,SH=100;
function fit(c,t,max,fs,wt){c.font=wt+' '+fs+'px '+sans;while(fs>16&&c.measureText(t).width>max){fs-=2;c.font=wt+' '+fs+'px '+sans}}
function drawDir(c,items,w,h,title){c.fillStyle='#24282c';c.fillRect(0,0,w,h);c.fillStyle='#3a3f45';c.fillRect(0,h-5,w,5);
 if(!items.length){c.fillStyle='#fff';c.textAlign='center';c.textBaseline='middle';fit(c,title[1],w-20,40,'700');c.fillText(title[1],w/2,h*0.42);c.font='500 20px '+sans;c.fillStyle='#c9d0d6';c.fillText(title[0],w/2,h*0.8);return}
 items.forEach((it,k)=>{const x0=14+k*IW;c.fillStyle='#fff';arrow(c,x0+28,h/2,46,it.ang);let tx=x0+60;c.textBaseline='middle';
  if(it.type==='exit'){c.fillStyle='#ffd400';c.fillRect(tx,22,34,34);c.fillStyle='#1d1d1f';c.font='800 26px '+sans;c.textAlign='center';c.fillText('出',tx+17,40);tx+=42}
  else if(it.type==='gate'){c.fillStyle=it.color;rr(c,tx,24,12,30,3);c.fill();tx+=20}
  else{c.fillStyle='#5b6b80';rr(c,tx,22,34,34,6);c.fill();c.fillStyle='#fff';c.font='800 22px '+sans;c.textAlign='center';c.fillText(it.dn?'↓':'↑',tx+17,40);tx+=42}
  c.textAlign='left';c.fillStyle=it.type==='exit'?'#ffd400':'#fff';const lb=it.ko||it.jp;if(it.ko&&it.ko!==it.jp){fit(c,lb,IW-(tx-x0)-8,30,'700');c.fillText(lb,tx,34);c.fillStyle='#b9c1c9';fit(c,it.jp,IW-(tx-x0)-8,17,'500');c.fillText(it.jp,tx+1,62)}else{fit(c,lb,IW-(tx-x0)-8,36,'700');c.fillText(lb,tx,40)}
  c.font='500 19px '+sans;c.fillStyle='#c9d0d6';c.fillText(it.en,x0+60,78)})}
function drawPlat(c,key,w,h){const [L,R]=key.split('|');c.fillStyle='#1f2731';rr(c,0,0,w,h,10);c.fill();c.fillStyle='#3a4450';c.fillRect(w/2-1,10,2,h-20);
 const half=(s,x0)=>{if(!s)return;const [n,ln,ds,col]=s.split('~');c.fillStyle=col||'#888';rr(c,x0+12,16,96,96,14);c.fill();c.fillStyle=(col==='#ffd400'||col==='#9acd32'||col==='#b0bf1e')?'#1a1a1a':'#fff';c.font='800 58px -apple-system,sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText(n,x0+60,66);
  c.textAlign='left';c.fillStyle='#fff';c.font='700 30px -apple-system,sans-serif';fitT(c,ln,x0+122,48,w/2-134,30);c.fillStyle='#c9d2dc';c.font='500 22px -apple-system,sans-serif';fitT(c,ds,x0+122,90,w/2-134,22)};
 half(L,0);half(R,w/2)}
function fitT(c,t,x,y,mw,fs){let f=fs;const fam=c.font.replace(/^(\d+)\s+\d+px/,'$1');while(f>12&&c.measureText(t).width>mw){f-=1;c.font=c.font.replace(/\d+px/,f+'px')}c.textBaseline='middle';c.fillText(t,x,y)}
function drawEnd(c,t,lb,w,h){const col=RM.ENDC[t]||'#888';c.fillStyle=col;rr(c,0,0,w,h,12);c.fill();c.fillStyle='rgba(255,255,255,.95)';c.beginPath();c.arc(42,h/2,26,0,7);c.fill();
 c.fillStyle=col;c.font='800 34px '+sans;c.textAlign='center';c.textBaseline='middle';c.fillText(t==='o'?'出':t==='x'?'⇅':t==='g'?'!':t==='b'?'⌂':t==='e'?'✕':'…',42,h/2+2);
 c.fillStyle=t==='o'?'#1b1b1b':'#fff';c.textAlign='left';fit(c,lb,w-90,32,'800');c.fillText(lb,80,h/2+1)}
function drawText(c,t,w,h){const [ko,sub]=koText(t);c.fillStyle='#22262b';rr(c,0,0,w,h,6);c.fill();c.fillStyle='#fff';c.textAlign='center';c.textBaseline='middle';
 if(sub&&sub!==ko){fit(c,ko,w-20,40,'700');c.fillText(ko,w/2,h*0.36);c.fillStyle='#b9c1c9';fit(c,sub,w-24,22,'500');c.fillText(sub,w/2,h*0.78)}else{fit(c,ko,w-20,Math.round(h*0.62),'700');c.fillText(ko,w/2,h/2+1)}}
function drawIcon(c,k,w,h){c.fillStyle='#ffffff';rr(c,0,0,w,h,10);c.fill();
 const one=(x,bg,kind)=>{c.fillStyle=bg;rr(c,x+4,4,h-8,h-8,8);c.fill();c.fillStyle='#fff';c.strokeStyle='#fff';c.lineCap='round';const cx=x+h/2,hd=(px,py,r)=>{c.beginPath();c.arc(px,py,r,0,7);c.fill()};
  if(kind==='m'){hd(cx,h*0.24,h*0.09);c.fillRect(cx-h*0.12,h*0.36,h*0.24,h*0.3);c.fillRect(cx-h*0.11,h*0.6,h*0.09,h*0.26);c.fillRect(cx+h*0.02,h*0.6,h*0.09,h*0.26)}
  else if(kind==='f'){hd(cx,h*0.24,h*0.09);c.beginPath();c.moveTo(cx,h*0.34);c.lineTo(cx+h*0.19,h*0.68);c.lineTo(cx-h*0.19,h*0.68);c.closePath();c.fill();c.fillRect(cx-h*0.09,h*0.66,h*0.07,h*0.2);c.fillRect(cx+h*0.02,h*0.66,h*0.07,h*0.2)}
  else if(kind==='x'){hd(cx-h*0.06,h*0.22,h*0.08);c.lineWidth=h*0.07;c.beginPath();c.moveTo(cx-h*0.08,h*0.33);c.lineTo(cx-h*0.08,h*0.55);c.lineTo(cx+h*0.14,h*0.55);c.lineTo(cx+h*0.22,h*0.74);c.stroke();c.lineWidth=h*0.05;c.beginPath();c.arc(cx-h*0.06,h*0.64,h*0.16,0.2,Math.PI*1.5);c.stroke()}
  else{c.font='800 '+Math.round(h*(kind.length>2?0.24:0.34))+'px '+sans;c.textAlign='center';c.textBaseline='middle';c.fillText(kind,cx,h*0.52)}};
 const lab=(x,t,bg)=>{c.fillStyle=bg;rr(c,x+4,4,w-x-8,h-8,8);c.fill();c.fillStyle='#fff';c.textAlign='left';c.textBaseline='middle';fit(c,t,w-x-28,40,'700');c.fillText(t,x+16,h/2+1)};
 if(k==='wc'){one(0,'#2f6fd6','m');one(h,'#e0464a','f')}else if(k==='wcm')one(0,'#2f6fd6','m');else if(k==='wcf')one(0,'#e0464a','f');else if(k==='wcx')one(0,'#1a9e8f','x');
 else if(k==='nurse')one(0,'#e06aa0','授乳');else if(k==='ticket'){one(0,'#f08a24','券');lab(h,'매표소 きっぷ','#f08a24')}else if(k==='info'){one(0,'#1aa260','i');lab(h,'안내소 Info','#1aa260')}
 else if(k==='esc_up'||k==='esc_dn'){c.fillStyle='#1a8f4a';rr(c,0,0,w,h,10);c.fill();c.fillStyle='#fff';c.font='800 64px '+sans;c.textAlign='center';c.textBaseline='middle';c.fillText(k==='esc_up'?'↑':'↓',h/2,h/2+3);
  c.textAlign='left';fit(c,k==='esc_up'?'のぼり':'くだり',w-h-10,40,'700');c.fillText(k==='esc_up'?'のぼり':'くだり',h-4,h/2+2)}
 else if(k==='noentry'){c.fillStyle='#ffffff';rr(c,0,0,w,h,10);c.fill();c.fillStyle='#d7262e';c.beginPath();c.arc(w/2,h/2,h*0.42,0,7);c.fill();c.fillStyle='#fff';c.fillRect(w/2-h*0.28,h/2-h*0.08,h*0.56,h*0.16)}
 else if(k.startsWith('x:')){c.fillStyle='#1f2326';rr(c,0,0,w,h,8);c.fill();c.fillStyle='#ffd400';c.fillRect(10,10,h-20,h-20);c.fillStyle='#1f2326';c.font='800 '+Math.round(h*0.42)+'px '+sans;c.textAlign='center';c.textBaseline='middle';c.fillText('出',h/2,h/2+1);
  c.fillStyle='#ffd400';c.textAlign='left';fit(c,k.slice(2),w-h-14,Math.round(h*0.56),'800');c.fillText(k.slice(2),h+4,h/2+2)}
 else if(k==='tmach'){one(0,'#2f8f5b','券');lab(h,'표 발매기','#2f8f5b')}else if(k==='atm'){one(0,'#24569e','¥');lab(h,'ATM','#24569e')}else if(k==='locker'){one(0,'#6b6f76','鍵');lab(h,'코인로커','#6b6f76')}
 else if(k==='aed'){c.fillStyle='#e8262e';rr(c,0,0,w,h,10);c.fill();c.fillStyle='#fff';c.font='800 58px '+sans;c.textAlign='center';c.textBaseline='middle';c.fillText('AED',w/2,h/2+3)}
 else if(k==='baby'){one(0,'#e06aa0','赤');lab(h,'유아 휴게실','#e06aa0')}else if(k==='rest'){one(0,'#7a6a52','休');lab(h,'휴게소','#7a6a52')}
 else if(k.startsWith('b:')){c.fillStyle='#1f2326';rr(c,0,0,w,h,10);c.fill();c.fillStyle='#ffd400';c.font='800 30px '+sans;c.textAlign='center';c.textBaseline='middle';c.fillText('승차장',w/2,h*0.28);c.font='800 52px '+sans;c.fillText(k.slice(2),w/2,h*0.68)}
 else one(0,'#3b4252','EV')}
function drawGate(c,name,op,w,h,lk){const ko=koGate(lk,name);c.fillStyle='#1d2329';c.fillRect(0,0,w,h);let tx=16;if(op.s){c.fillStyle=op.c;rr(c,14,22,Math.max(56,op.s.length*24+16),56,8);c.fill();c.fillStyle='#fff';c.font='800 24px '+sans;c.textAlign='center';c.textBaseline='middle';const bw=Math.max(56,op.s.length*24+16);c.fillText(op.s,14+bw/2,51);tx=bw+28}
 c.textAlign='left';c.textBaseline='middle';c.fillStyle='#fff';fit(c,ko,w-tx-10,36,'700');c.fillText(ko,tx,42);c.fillStyle='#c9d0d6';fit(c,name+'  ·  '+(op.en?op.en+' ':'')+'Ticket Gate',w-tx-12,19,'500');c.fillText(name+'  ·  '+(op.en?op.en+' ':'')+'Ticket Gate',tx+2,78)}
// ---------- 층별 안내판 계산 ----------
function dijkL(srcs){const D=new Float64Array(NN).fill(Infinity),NX=new Int32Array(NN).fill(-1),LB=new Int32Array(NN).fill(-1),H=[];
 const push=(d,i)=>{H.push([d,i]);let k=H.length-1;while(k>0){const p=(k-1)>>1;if(H[p][0]<=H[k][0])break;[H[p],H[k]]=[H[k],H[p]];k=p}};
 const pop=()=>{const t=H[0],l=H.pop();if(H.length){H[0]=l;let k=0;for(;;){const a=2*k+1,b=a+1;let m=k;if(a<H.length&&H[a][0]<H[m][0])m=a;if(b<H.length&&H[b][0]<H[m][0])m=b;if(m===k)break;[H[m],H[k]]=[H[k],H[m]];k=m}}return t};
 srcs.forEach(([s,l])=>{if(0<D[s]){D[s]=0;LB[s]=l;push(0,s)}});
 while(H.length){const [d,i]=pop();if(d>D[i])continue;for(const e of RADJ[i]){const j=e.j,nd=d+e.d;if(nd<D[j]){D[j]=nd;NX[j]=i;LB[j]=LB[i];push(nd,j)}}}return {D,NX,LB}}
function near(li,x,z,r){const o=[];for(let i=0;i<NN;i++)if(NL[i]===li&&Math.hypot(N[i][0]-x,N[i][1]-z)<r)o.push(i);return o}
function levelDest(k){const li=LI[k],S=LVD[k],ex=[],gt=[],fl=[];const EXL=[],GTL=[],FLL=[];
 S.vert.forEach(v=>{if(v[7]>0&&v[10]){const en=[v[1]-v[3]*v[5]/2,v[2]-v[4]*v[5]/2];const ns=near(li,en[0],en[1],7);if(ns.length){EXL.push({jp:v[10],ko:koExit(v[10]),en:'Exit '+v[10],type:'exit'});ns.forEach(n=>ex.push([n,EXL.length-1]))}}});
 S.opens.forEach(o=>{if(!o[4])return;const ns=near(li,(o[0]+o[2])/2,(o[1]+o[3])/2,7);if(!ns.length)return;let g=GTL.findIndex(q=>q.jp===o[4]);if(g<0){const op=opOf(k,o[4]);GTL.push({jp:o[4],ko:koGate(k,o[4]),en:op.en||'Ticket Gate',type:'gate',color:op.c});g=GTL.length-1}ns.forEach(n=>gt.push([n,g]))});
 LEV.forEach((k2,l2)=>{if(l2===li)return;let ix=-1;for(const c of CROSS)for(const [p,q] of [[c.a,c.b],[c.b,c.a]]){if(NL[p]!==li||NL[q]!==l2)continue;if(c.one&&p!==c.a)continue;if(ix<0){FLL.push({jp:k2,en:'To '+k2,type:'floor',dn:l2>li});ix=FLL.length-1}fl.push([q,ix])}});
 return {EX:ex.length?Object.assign(dijkL(ex),{L:EXL}):null,GT:gt.length?Object.assign(dijkL(gt),{L:GTL}):null,FL:fl.length?Object.assign(dijkL(fl),{L:FLL}):null}}
function dirTo(R,i){if(!R||!isFinite(R.D[i])||R.D[i]<6)return null;let k=i,len=0;while(R.NX[k]>=0&&len<14&&NL[R.NX[k]]===NL[i]){const n=R.NX[k];len+=Math.hypot(N[n][0]-N[k][0],N[n][1]-N[k][1]);k=n}
 const vx=N[k][0]-N[i][0],vz=N[k][1]-N[i][1],L=Math.hypot(vx,vz);return L<0.5?null:{vx:vx/L,vz:vz/L,d:R.D[i],it:R.L[R.LB[i]]}}
// ---------- 층 장면 만들기(처음 갈 때 한 번) ----------
const LS={};
function signPlan(k){const li=LI[k],S=LVD[k],R=levelDest(k),out=[];const cell={},CS=28;
 for(let i=0;i<NN;i++){if(NL[i]!==li||NOUT[i])continue;const deg=ADJ[i].filter(e=>!e.x).length;if(deg<3)continue;const cx=Math.floor(N[i][0]/CS),cz=Math.floor(N[i][1]/CS),key=cx+','+cz,sc=deg*10-Math.hypot(N[i][0]-(cx+0.5)*CS,N[i][1]-(cz+0.5)*CS);if(!cell[key]||sc>cell[key][1])cell[key]=[i,sc]}
 for(const key in cell){const i=cell[key][0];let sxx=0,sxz=0,szz=0;for(let j=0;j<NN;j++){if(NL[j]!==li)continue;const dx=N[j][0]-N[i][0],dz=N[j][1]-N[i][1];if(dx*dx+dz*dz<100){sxx+=dx*dx;sxz+=dx*dz;szz+=dz*dz}}
  const th=0.5*Math.atan2(2*sxz,sxx-szz),ax=Math.cos(th),az=Math.sin(th),tx=-az,tz=ax;
  const room=s=>{let d=0;while(d<6&&RM.walkable(S,N[i][0]+tx*s*(d+0.3),N[i][1]+tz*s*(d+0.3)))d+=0.25;return d};const span=Math.min(room(1),room(-1))*2-0.6;if(span<1.4)continue;
  out.push({i,x:N[i][0],z:N[i][1],ax,az,tx,tz,span})}
 return {R,signs:out}}
function buildLevel(k){if(LS[k])return LS[k];const S=LVD[k],mesh=RM.build(S),P=signPlan(k),PL=[],Q=[];const plate=(w,h,draw)=>{PL.push({w,h,draw});return PL.length-1};
 for(const s of P.signs){for(const sd of [1,-1]){const nx=s.ax*sd,nz=s.az*sd,fx=-nx,fz=-nz,rx=-fz,rz=fx,items=[];
   for(const R of [P.R.EX,P.R.GT,P.R.FL]){const v=dirTo(R,s.i);if(!v)continue;const lat=v.vx*rx+v.vz*rz,ah=v.vx*fx+v.vz*fz,ang=Math.atan2(lat,ah);if(Math.abs(ang)>2.4)continue;items.push(Object.assign({ang:Math.round(ang/(Math.PI/4))*(Math.PI/4),dist:v.d},v.it))}
   const maxn=Math.max(1,Math.min(3,Math.floor((s.span-0.3)/0.98)));const it=items.sort((a,b)=>a.dist-b.dist).slice(0,maxn).sort((a,b)=>a.ang-b.ang);
   const pw=it.length?28+it.length*IW:420,W=pw/SH*0.42,title=zoneName(s.i);const p=plate(pw,SH,c=>drawDir(c,it,pw,SH,title));
   Q.push({x:s.x+nx*0.045,z:s.z+nz*0.045,y:2.66,rx,rz,w:W,h:0.42,plate:p,box:s})}}
 const gp={};for(const o of S.opens){if(!o[4])continue;const L=Math.hypot(o[2]-o[0],o[3]-o[1]),ux=(o[2]-o[0])/L,uz=(o[3]-o[1])/L,mx=(o[0]+o[2])/2,mz=(o[1]+o[3])/2;
  if(gp[o[4]]===undefined){const op=opOf(k,o[4]);gp[o[4]]=plate(440,SH,c=>drawGate(c,o[4],op,440,SH,k))}const W=Math.min(1.85,Math.max(1.1,L*0.6));
  for(const sd of [1,-1]){const nx=-uz*sd,nz=ux*sd;Q.push({x:mx+nx*0.15,z:mz+nz*0.15,y:2.72,rx:nz,rz:-nx,w:W,h:W*SH/440,plate:gp[o[4]]})}}
 const ip={};for(const s of mesh.signs){const key=s.kind==='exit'?'x:'+s.key:s.key;if(ip[key]===undefined){if(key.startsWith('e:')){const [t,lb]=key.slice(2).split('|'),w=Math.min(640,Math.max(220,90+[...lb].length*31));ip[key]=[plate(w,84,c=>drawEnd(c,t,lb,w,84)),w/84]}else if(key.startsWith('p:')){ip[key]=[plate(640,128,c=>drawPlat(c,key.slice(2),640,128)),5]}else if(key.startsWith('t:')){const [ko,sub]=koText(key.slice(2)),two=sub&&sub!==ko,w=Math.min(560,Math.max(120,24+[...ko].length*40,two?24+[...sub].length*22:0)),hh=two?92:64;ip[key]=[plate(w,hh,c=>drawText(c,key.slice(2),w,hh)),w/hh]}else{const w=(key==='wc'||key==='esc_up'||key==='esc_dn')?200:(key==='ticket'||key==='info'||key==='tmach'||key==='atm'||key==='locker'||key==='baby'||key==='rest')?340:key==='aed'?200:key.startsWith('b:')?200:key.startsWith('x:')?Math.max(190,100+key.length*36):100;ip[key]=[plate(w,100,c=>drawIcon(c,key,w,100)),w/100]}}
  const hh=s.h,ww=s.kind==='exit'?hh*ip[key][1]:s.kind==='text'?Math.min(s.w,hh*ip[key][1]):s.w;Q.push({x:s.x+s.nx*0.03,z:s.z+s.nz*0.03,y:s.y,rx:s.nz,rz:-s.nx,w:ww,h:hh,plate:ip[key][0]})}
 const SB=new RM.MB(),done=new Set();for(const q of Q){if(!q.box||done.has(q.box))continue;done.add(q.box);const s=q.box,W=Math.max(...Q.filter(o=>o.box===s).map(o=>o.w))+0.1;
  SB.box(s.x,s.z,s.tx,s.tz,W,0.08,2.42,2.9,RM.COL.dark,0);for(const sd of [-0.42,0.42])SB.box(s.x+s.tx*W*sd,s.z+s.tz*W*sd,1,0,0.03,0.03,2.9,S.hc||HC,RM.COL.metal,8)}
 const L={S,mesh,PL,Q,SBD:new Float32Array(SB.a)};LS[k]=L;return L}
const cv=document.getElementById('gl');
const gl=cv.getContext('webgl',{antialias:true,alpha:false})||cv.getContext('experimental-webgl');
if(!gl){document.getElementById('err').style.display='flex';return}
const HI=gl.getShaderPrecisionFormat&&gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER,gl.HIGH_FLOAT).precision>0;
const HEAD='precision '+(HI?'highp':'mediump')+' float;\n';
function sh(t,s){const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(o));return o}
function prog(vs,fs){const p=gl.createProgram();gl.attachShader(p,sh(gl.VERTEX_SHADER,HEAD+vs));gl.attachShader(p,sh(gl.FRAGMENT_SHADER,HEAD+fs));gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p));
 const u={},a={};const nu=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);for(let i=0;i<nu;i++){const n=gl.getActiveUniform(p,i).name.replace('[0]','');u[n]=gl.getUniformLocation(p,n)}
 const na=gl.getProgramParameter(p,gl.ACTIVE_ATTRIBUTES);for(let i=0;i<na;i++){const n=gl.getActiveAttrib(p,i).name;a[n]=gl.getAttribLocation(p,n)}return {p,u,a}}
const FOGC=RM.COL.fog;
const PM=prog(`attribute vec3 aP;attribute vec3 aN;attribute vec4 aC;attribute vec2 aU;uniform mat4 uVP;varying vec3 vP;varying vec3 vN;varying vec4 vC;varying vec2 vU;
void main(){vP=aP;vN=aN;vC=aC;vU=aU;gl_Position=uVP*vec4(aP,1.0);}`,
`varying vec3 vP;varying vec3 vN;varying vec4 vC;varying vec2 vU;uniform vec3 uEye;uniform vec3 uFog;uniform float uFogD;
float h21(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float ln(float x,float w){float f=fract(x);return smoothstep(0.0,w,min(f,1.0-f));}
void main(){vec3 c=vC.rgb;float m=vC.a;vec3 n=normalize(vN);vec3 V=uEye-vP;if(dot(n,V)<0.0)n=-n;float e=0.0;
 if(m<0.5){}
 else if(m<1.5){vec2 t=vP.xz/0.6;c*=0.95+0.07*h21(floor(t));c*=mix(0.84,1.0,ln(t.x,0.03)*ln(t.y,0.03));}
 else if(m<2.5){vec2 t=vP.xz/2.4;vec2 f=abs(fract(t)-0.5);e=step(f.x,0.09)*step(f.y,0.32);vec2 g=vP.xz/0.6;c*=mix(0.9,1.0,ln(g.x,0.03)*ln(g.y,0.03));}
 else if(m<3.5){c*=mix(0.9,1.0,ln(vU.x/1.2,0.012));if(vU.y<0.1)c*=0.42;}
 else if(m<4.5){float f=ln(vU.x/1.6,0.025);float sh=step(0.55,fract(vU.y*1.8))*0.1+0.08*h21(floor(vec2(vU.x*2.5,vU.y*1.8)));
  c=mix(vec3(0.16,0.17,0.19),c*(0.92-sh),f);if(vU.y<0.08||abs(vU.y-2.2)<0.03)c=vec3(0.2);e=0.6*f;}
 else if(m<5.5){e=0.75;c*=0.9+0.1*smoothstep(0.0,0.5,vU.y);}
 else if(m<6.5){if(vU.x>0.86)c*=0.45;}
 else if(m<7.5){c*=0.78+0.22*step(0.5,fract(vU.y*18.0));if(vU.x>0.9)c=vec3(0.85,0.7,0.1);}
 else if(m<8.5){c*=0.88+0.1*sin(vU.x*30.0+vU.y*3.0);}
 else if(m<9.5){vec2 t=vP.xz/0.5;c*=0.95+0.06*h21(floor(t));c*=mix(0.86,1.0,ln(t.x,0.03)*ln(t.y,0.03));}
 else if(m<10.5){e=1.0;}
 else if(m<11.5){gl_FragColor=vec4(uFog,1.0);return;}
 else if(m<12.5){float f=ln(vU.x/1.5,0.02);float fl=step(0.93,fract(vU.y/4.0));c=mix(vec3(0.25,0.28,0.31),c*(0.82+0.3*smoothstep(0.0,12.0,vU.y)),f*(1.0-fl));e=0.12;}
 else if(m<13.5){vec2 t=vP.xz/0.6;c*=0.95+0.06*h21(floor(t));c*=mix(0.86,1.0,ln(t.x,0.03)*ln(t.y,0.03));vec2 q=abs(fract(vP.xz/1.2)-0.5);if(q.x+q.y>0.82)c=vec3(0.36,0.38,0.40);}
 else if(m<14.5){vec2 t=vP.xz/0.6;vec2 g=floor(t);c*=0.95+0.06*h21(g);c*=mix(0.86,1.0,ln(t.x,0.03)*ln(t.y,0.03));if(mod(g.x,4.0)<1.0&&mod(g.y,4.0)<1.0)c=vec3(0.33,0.33,0.34);}
 else if(m<15.5){vec2 r=vec2(vP.x+vP.z,vP.x-vP.z)/1.6;vec2 g=floor(r);c*=mix(0.88,1.0,mod(g.x+g.y,2.0));c*=mix(0.88,1.0,ln(r.x,0.02)*ln(r.y,0.02));}
 else if(m<16.5){float row=floor(vU.y/0.075);float x=vU.x/0.24+0.5*mod(row,2.0);c*=0.9+0.16*h21(vec2(floor(x),row));c*=mix(0.62,1.0,ln(x,0.05)*ln(vU.y/0.075,0.12));}
 else if(m<19.5){vec2 t=fract(vU/0.3);c*=mix(0.82,1.0,step(0.05,t.x)*step(0.05,t.y));float d=length(fract(vU/0.075)-0.5);c*=mix(0.86,1.04,step(0.27,d));}
 else if(m<20.5){c*=0.72+0.42*h21(floor(vU*9.0));float sl=step(0.58,fract(vU.x/0.6))*step(abs(vU.y),1.25);c=mix(c,vec3(0.6,0.59,0.56),sl*0.92);}
 else if(m<21.5){float hy=vU.y;float d5=fract(vU.x/5.0);float door=step(abs(d5-0.5),0.13);float win=step(0.9,hy)*step(hy,1.95)*(1.0-door);c=mix(c,vec3(0.12,0.15,0.18),win*0.9);c=mix(c,c*0.72,door*step(hy,2.1)*(1.0-step(abs(d5-0.5),0.12)));c=mix(c,vec3(0.16,0.19,0.22),door*step(1.0,hy)*step(hy,1.9)*step(abs(abs(d5-0.5)-0.06),0.035));c*=0.92+0.08*step(0.04,fract(vU.x/20.0));}
 else if(m<22.5){c*=0.75+0.4*h21(floor(vU*7.0));}
 else{float s=floor(vU.x/2.4);vec3 a=0.5+0.5*cos(6.2831*(vec3(0.0,0.33,0.67)+h21(vec2(s,3.0))));c=mix(c,a,0.55)*(0.85+0.15*ln(vU.x/2.4,0.01));e=0.85;}
 float L=0.64+0.24*max(n.y,0.0)+0.07*n.x+0.04*n.z-0.08*max(-n.y,0.0);
 if(abs(n.y)<0.5)L*=0.74+0.26*smoothstep(0.0,0.8,vP.y)-0.06*smoothstep(2.6,3.4,vP.y);
 vec3 col=c*(L*(1.0-e)+e*1.12);
 float d=length(V);float fg=1.0-exp(-d*d/(uFogD*uFogD));gl_FragColor=vec4(mix(col,uFog,fg*0.92),1.0);}`);
const PD=prog(`attribute vec3 aP;attribute vec2 aT;uniform mat4 uVP;varying vec2 vT;varying vec3 vP;void main(){vT=aT;vP=aP;gl_Position=uVP*vec4(aP,1.0);}`,
`uniform sampler2D uTex;uniform vec4 uTint;uniform vec3 uEye;uniform vec3 uFog;uniform float uFogD;varying vec2 vT;varying vec3 vP;
void main(){vec4 c=texture2D(uTex,vT)*uTint;if(c.a<0.03)discard;float d=length(vP-uEye);float f=1.0-exp(-d*d/(uFogD*uFogD));gl_FragColor=vec4(mix(c.rgb,uFog,f*0.9),c.a);}`);
const PP=prog(`attribute vec2 aQ;varying vec2 vQ;void main(){vQ=aQ;gl_Position=vec4(aQ,0.999,1.0);}`,
`uniform sampler2D uPano;uniform vec3 uF;uniform vec3 uR;uniform vec3 uU;uniform vec2 uTan;uniform float uHead;varying vec2 vQ;
void main(){vec3 d=normalize(uF+uR*vQ.x*uTan.x+uU*vQ.y*uTan.y);float lon=atan(d.x,-d.z)-uHead;float lat=asin(clamp(d.y,-1.0,1.0));gl_FragColor=texture2D(uPano,vec2(fract(lon/6.2831853+0.5),0.5-lat/3.1415926));}`);
function vbo(d){const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,d,gl.STATIC_DRAW);return b}
function tex(src,mip){const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,src);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
 if(mip){gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)}else gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);return t}
const QB=vbo(new Float32Array([-1,-1,1,-1,1,1,-1,-1,1,1,-1,1]));
function gpuLevel(k){const L=buildLevel(k);if(L.VB)return L;L.VB=vbo(L.mesh.data);L.VS=vbo(L.SBD);
 // 자료 빈틈용 바탕 바닥·천장(깊이를 남기지 않아 다른 것이 늘 위에 그려짐)
 const b=L.S.box,bm=new RM.MB(),out=L.S.out,fc=out?RM.COL.asph:RM.COL.floor.map(v=>v*0.93);bm.hq(b[0]-200,b[1]-200,b[2]+200,b[3]+200,-0.02,fc,out?0:1);if(!out)bm.hq(b[0],b[1],b[2],b[3],(L.S.hc||HC)+0.02,RM.COL.ceil,2);L.BQ=vbo(new Float32Array(bm.a));L.NBQ=bm.a.length/12;
 // 글자판을 2048×2048 한 장에 담기: 넘치면 글자판 해상도를 줄임
 const AW=2048;let sc=1,AH=256;for(;;){let ax=0,ay=0,rowH=0;for(const p of L.PL){const w=Math.ceil(p.w*sc),h=Math.ceil(p.h*sc);if(ax+w>AW){ax=0;ay+=rowH+3;rowH=0}p.x=ax;p.y=ay;p.pw=w;p.ph=h;ax+=w+3;rowH=Math.max(rowH,h)}
  AH=256;while(AH<ay+rowH+3)AH*=2;if(AH<=2048||sc<0.3)break;sc*=0.85}
 const acv=document.createElement('canvas');acv.width=AW;acv.height=AH;const ac=acv.getContext('2d');
 for(const p of L.PL){ac.save();ac.translate(p.x,p.y);ac.beginPath();ac.rect(0,0,p.pw,p.ph);ac.clip();ac.scale(sc,sc);p.draw(ac);ac.restore();p.uv=[(p.x+0.5)/AW,(p.y+0.5)/AH,(p.x+p.pw-0.5)/AW,(p.y+p.ph-0.5)/AH]}
 L.sc=sc;
 L.ATEX=tex(acv,true);const DQ=[];for(const q of L.Q){const u=L.PL[q.plate].uv,hw=q.w/2,y0=q.y-q.h/2,y1=q.y+q.h/2;const A=[q.x-q.rx*hw,y0,q.z-q.rz*hw],B=[q.x+q.rx*hw,y0,q.z+q.rz*hw],C=[q.x+q.rx*hw,y1,q.z+q.rz*hw],D=[q.x-q.rx*hw,y1,q.z-q.rz*hw];
  for(const [P,s,t] of [[A,u[0],u[3]],[B,u[2],u[3]],[C,u[2],u[1]],[A,u[0],u[3]],[C,u[2],u[1]],[D,u[0],u[1]]])DQ.push(P[0],P[1],P[2],s,t)}
 L.VD=vbo(new Float32Array(DQ));L.NDQ=DQ.length/5;return L}
const arcv=document.createElement('canvas');arcv.width=arcv.height=128;(function(){const c=arcv.getContext('2d');const path=()=>{c.beginPath();c.moveTo(64,10);c.lineTo(118,74);c.lineTo(88,74);c.lineTo(88,118);c.lineTo(40,118);c.lineTo(40,74);c.lineTo(10,74);c.closePath()};
 c.shadowColor='rgba(0,0,0,.55)';c.shadowBlur=10;c.fillStyle='rgba(255,255,255,.96)';path();c.fill();c.shadowBlur=0;c.lineWidth=5;c.strokeStyle='rgba(20,110,240,.9)';path();c.stroke()})();
const ARTEX=tex(arcv,true);const VA=gl.createBuffer();
// ---------- 행렬 ----------
const persp=(f,a,n,r)=>{const t=1/Math.tan(f/2),nf=1/(n-r);return [t/a,0,0,0,0,t,0,0,0,0,(r+n)*nf,-1,0,0,2*r*n*nf,0]};
function look(e,f){const z=[-f[0],-f[1],-f[2]];let x=[z[2],0,-z[0]];const xl=Math.hypot(x[0],x[2])||1;x=[x[0]/xl,0,x[2]/xl];const y=[z[1]*x[2]-z[2]*x[1],z[2]*x[0]-z[0]*x[2],z[0]*x[1]-z[1]*x[0]];
 return [x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-(x[0]*e[0]+x[1]*e[1]+x[2]*e[2]),-(y[0]*e[0]+y[1]*e[1]+y[2]*e[2]),-(z[0]*e[0]+z[1]*e[1]+z[2]*e[2]),1]}
function mul(a,b){const r=new Array(16);for(let c=0;c<4;c++)for(let i=0;i<4;i++){let s=0;for(let k=0;k<4;k++)s+=a[k*4+i]*b[c*4+k];r[c*4+i]=s}return r}

// ---------- 상태 ----------
const st={cur:0,lv:0,px:0,pz:0,py:EYE,yaw:Math.PI/2,pitch:-0.22,hfov:(innerWidth>innerHeight?1.6:1.25),anim:null,dirty:true,photo:null,showPhoto:true,fade:0};
const RED=!!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches);
const fromHash=()=>{const m=/^#([BP]\d+|\dF)-(\d{4})$/.exec(location.hash||'');if(!m||BASE[m[1]]===undefined)return -1;const i=BASE[m[1]]+(+m[2]);return i<NN&&NL[i]===LI[m[1]]?i:-1};
const PHOTO={};(function(){const P=window.RV_PHOTOS;if(!Array.isArray(P))return;for(const o of P){if(!o||!o.url)continue;let i=-1;
 if(o.id){const m=/^(B\d|\dF)-(\d{1,4})$/.exec(o.id);if(m&&BASE[m[1]]!==undefined)i=BASE[m[1]]+(+m[2])}else if(o.lat!==undefined&&o.level){const z=-(o.lat-NET.lat0)*110950,x=(o.lon-NET.lon0)*111320*Math.cos(NET.lat0*Math.PI/180),r=nearest(x,z,LI[o.level]);if(r[1]<3)i=r[0]}
 if(i>=0&&i<NN)PHOTO[i]={url:o.url,head:(o.heading||0)*Math.PI/180}}})();
const ptex={};
const $=id=>document.getElementById(id);
function fadeTo(v,ms){const f=$('fade');f.style.transition=(RED||!ms)?'none':'opacity '+ms+'ms';f.style.opacity=v}
const loading={};
function loadLevel(k){if(loading[k])return loading[k];return loading[k]=window.RV_GET('lv_'+k+'.json',n=>{$('fmsg').textContent=LVM[LI[k]].ko+' 불러오는 중… '+Math.round(n/1024)+' KB'}).then(t=>{LVD[k]=RM.assemble(JSON.parse(t));gpuLevel(k)}).catch(e=>{delete loading[k];throw e})}
function withLevel(i,cb){const k=LEV[NL[i]];if(LVD[k]&&LS[k]&&LS[k].VB){cb();return}fadeTo(1,0);$('fmsg').textContent=LVM[LI[k]].ko+' 불러오는 중…';
 loadLevel(k).then(()=>{$('fmsg').textContent='';cb();fadeTo(0,350)}).catch(e=>{$('fmsg').textContent='불러오지 못했어요 ('+e.message+')';setTimeout(()=>{fadeTo(0,350);$('fmsg').textContent=''},1800)})}
function setNode(i){try{if(big||mzoom!==1)miniReset()}catch(e){}   // 어떤 방법으로든 이동하면 펼친 미니맵을 원래 크기로
 const lv=NL[i];if(lv!==st.lv||!LS[LEV[lv]]||!LS[LEV[lv]].VB){gpuLevel(LEV[lv]);if(lv!==st.lv){st.lv=lv;planFor(lv)}}
 st.cur=i;st.px=N[i][0];st.pz=N[i][1];st.py=EYE;st.dirty=true;st.photo=null;
 const ph=PHOTO[i];if(ph){if(ptex[ph.url])st.photo={t:ptex[ph.url],h:ph.head};else{const im=new Image();im.onload=()=>{ptex[ph.url]=tex(im,false);if(st.cur===i){st.photo={t:ptex[ph.url],h:ph.head};st.dirty=true}};im.src=ph.url}}
 hud();arrows();drawMini();routeTick();if(location.hash!=='#'+ID(i)){try{history.replaceState(null,'','#'+ID(i))}catch(e){}}}
window.addEventListener('hashchange',()=>{const k=fromHash();if(k>=0&&k!==st.cur&&!st.anim)jump(k)});
let W=1,H=1,DPR=1;const cv2=cv;function resize(){DPR=Math.min(window.devicePixelRatio||1,2);W=cv2.clientWidth;H=cv2.clientHeight;cv2.width=Math.round(W*DPR);cv2.height=Math.round(H*DPR);st.dirty=true;sizeMini()}
window.addEventListener('resize',resize);
function cam(){const asp=W/H,hf=st.hfov;let vf=2*Math.atan(Math.tan(hf/2)/asp);vf=Math.min(vf,1.75);const tanY=Math.tan(vf/2),tanX=tanY*asp;
 const cp=Math.cos(st.pitch),f=[Math.sin(st.yaw)*cp,Math.sin(st.pitch),-Math.cos(st.yaw)*cp],e=[st.px,st.py,st.pz];
 const r=[Math.cos(st.yaw),0,Math.sin(st.yaw)],u=[r[1]*f[2]-r[2]*f[1],r[2]*f[0]-r[0]*f[2],r[0]*f[1]-r[1]*f[0]];
 return {vf,tanX,tanY,f,e,r,u,VP:mul(persp(vf,asp,0.15,400),look(e,f))}}
function proj(C,x,y,z){const m=C.VP,cx=m[0]*x+m[4]*y+m[8]*z+m[12],cy=m[1]*x+m[5]*y+m[9]*z+m[13],cw=m[3]*x+m[7]*y+m[11]*z+m[15];if(cw<0.05)return null;return [(cx/cw*0.5+0.5)*W,(0.5-cy/cw*0.5)*H]}
// ---------- 화살표·층 이동 단추 ----------
let ARW=[];
function arrows(){ARW=[];const box=$('xbtns');box.innerHTML='';if(st.anim)return;const i=st.cur;
 for(const e of ADJ[i]){let tx,tz;if(e.x){const p=e.fw?e.x.p:e.x.p.slice().reverse();tx=p[Math.min(1,p.length-1)][0];tz=p[Math.min(1,p.length-1)][1];if(Math.hypot(tx-N[i][0],tz-N[i][1])<0.5){tx=N[e.j][0];tz=N[e.j][1]}}else{tx=N[e.j][0];tz=N[e.j][1]}
  let dx=tx-N[i][0],dz=tz-N[i][1],dl=Math.hypot(dx,dz);if(dl<0.01){dx=Math.sin(st.yaw);dz=-Math.cos(st.yaw);dl=1}dx/=dl;dz/=dl;const r=Math.min(2.3,Math.max(1.2,e.d*0.55));
  ARW.push({j:e.j,x:N[i][0]+dx*r,z:N[i][1]+dz*r,dx,dz,cross:e.x||null});
  if(e.x){const tk=LEV[NL[e.j]],dn=NL[e.j]>NL[i],how={4:'엘리베이터',5:'에스컬레이터',6:'계단',1:'경사 통로'}[e.x.t]||'계단';const b=document.createElement('button');b.textContent=(dn?'↓ ':'↑ ')+tk+'로 · '+how;b.onclick=()=>goPath([e.j]);box.appendChild(b)}}}
function focusArrow(){let b=null,bd=0.6;const fx=Math.sin(st.yaw),fz=-Math.cos(st.yaw);for(const a of ARW){const c=a.dx*fx+a.dz*fz;if(c>Math.cos(bd)){bd=Math.acos(Math.min(1,c));b=a}}return b}
// ---------- 그리기 ----------

function bindMain(b){gl.bindBuffer(gl.ARRAY_BUFFER,b);const a=PM.a,s=48;gl.enableVertexAttribArray(a.aP);gl.vertexAttribPointer(a.aP,3,gl.FLOAT,false,s,0);gl.enableVertexAttribArray(a.aN);gl.vertexAttribPointer(a.aN,3,gl.FLOAT,false,s,12);
 gl.enableVertexAttribArray(a.aC);gl.vertexAttribPointer(a.aC,4,gl.FLOAT,false,s,24);gl.enableVertexAttribArray(a.aU);gl.vertexAttribPointer(a.aU,2,gl.FLOAT,false,s,40)}
function bindDec(b){gl.bindBuffer(gl.ARRAY_BUFFER,b);const a=PD.a;gl.enableVertexAttribArray(a.aP);gl.vertexAttribPointer(a.aP,3,gl.FLOAT,false,20,0);gl.enableVertexAttribArray(a.aT);gl.vertexAttribPointer(a.aT,2,gl.FLOAT,false,20,12)}
function frame(t){requestAnimationFrame(frame);
 if(st.anim){const a=st.anim,k=Math.min(1,(t-a.t0)/a.dur),e=k*k*(3-2*k);
  if(a.cross){const P=a.P,Lt=a.len*e;let acc=0,x=P[0][0],z=P[0][1];for(let q=1;q<P.length;q++){const l=Math.hypot(P[q][0]-P[q-1][0],P[q][1]-P[q-1][1]);if(acc+l>=Lt){const u=l>0?(Lt-acc)/l:0;x=P[q-1][0]+(P[q][0]-P[q-1][0])*u;z=P[q-1][1]+(P[q][1]-P[q-1][1])*u;break}acc+=l;x=P[q][0];z=P[q][1]}
   st.px=x;st.pz=z;st.py=EYE+a.dy*e;st.fade=Math.max(0,(k-0.55)/0.45);$('fade').style.opacity=st.fade;
   if(k>=1){st.anim=null;st.fade=0;withLevel(a.to,()=>{setNode(a.to);fadeTo(0,350)})}}
  else{st.px=a.x0+(a.x1-a.x0)*e;st.pz=a.z0+(a.z1-a.z0)*e;if(a.y1!==undefined)st.yaw=a.y0+(a.y1-a.y0)*e;if(k>=1){const nx=a.path.shift();st.anim=null;if(a.path.length)go1(a.path[0],a.path);else setNode(nx)}}
  st.dirty=true}
 if(!st.dirty)return;st.dirty=false;const L=LS[LEV[st.lv]];if(!L||!L.VB)return;
 gl.viewport(0,0,cv2.width,cv2.height);const C=cam(),FC=NOUT[st.cur]?SKY:FOGC;gl.clearColor(FC[0],FC[1],FC[2],1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);const fogD=NOUT[st.cur]?160:(st.anim?85:75);
 if(st.photo&&st.showPhoto&&!st.anim){gl.disable(gl.DEPTH_TEST);gl.useProgram(PP.p);gl.bindBuffer(gl.ARRAY_BUFFER,QB);gl.enableVertexAttribArray(PP.a.aQ);gl.vertexAttribPointer(PP.a.aQ,2,gl.FLOAT,false,8,0);
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,st.photo.t);gl.uniform1i(PP.u.uPano,0);gl.uniform3fv(PP.u.uF,C.f);gl.uniform3fv(PP.u.uR,C.r);gl.uniform3fv(PP.u.uU,C.u);gl.uniform2f(PP.u.uTan,C.tanX,C.tanY);gl.uniform1f(PP.u.uHead,st.photo.h);gl.drawArrays(gl.TRIANGLES,0,6)}
 else{gl.enable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);gl.disable(gl.BLEND);gl.depthMask(true);gl.useProgram(PM.p);gl.uniformMatrix4fv(PM.u.uVP,false,C.VP);gl.uniform3fv(PM.u.uEye,C.e);gl.uniform3fv(PM.u.uFog,FC);gl.uniform1f(PM.u.uFogD,fogD);
  bindMain(L.BQ);gl.depthMask(false);gl.drawArrays(gl.TRIANGLES,0,L.NBQ);gl.depthMask(true);
  bindMain(L.VB);gl.drawArrays(gl.TRIANGLES,0,L.mesh.count);if(RN){bindMain(RB);gl.drawArrays(gl.TRIANGLES,0,RN)}if(L.SBD.length){bindMain(L.VS);gl.drawArrays(gl.TRIANGLES,0,L.SBD.length/12)}
  gl.useProgram(PD.p);gl.uniformMatrix4fv(PD.u.uVP,false,C.VP);gl.uniform3fv(PD.u.uEye,C.e);gl.uniform3fv(PD.u.uFog,FC);gl.uniform1f(PD.u.uFogD,fogD*1.3);gl.uniform4f(PD.u.uTint,1,1,1,1);
  gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,L.ATEX);gl.uniform1i(PD.u.uTex,0);if(L.NDQ){bindDec(L.VD);gl.drawArrays(gl.TRIANGLES,0,L.NDQ)}}
 if(!st.anim&&ARW.length){gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.useProgram(PD.p);gl.uniformMatrix4fv(PD.u.uVP,false,C.VP);gl.uniform3fv(PD.u.uEye,C.e);gl.uniform3fv(PD.u.uFog,FC);gl.uniform1f(PD.u.uFogD,500);
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,ARTEX);gl.uniform1i(PD.u.uTex,0);gl.depthMask(false);if(st.photo&&st.showPhoto)gl.disable(gl.DEPTH_TEST);else gl.enable(gl.DEPTH_TEST);const fa=focusArrow(),A=[];
  for(const a of ARW){const s=a===fa?0.5:0.38,rx=-a.dz,rz=a.dx,y=0.03,P=(u,v)=>[a.x+a.dx*v*s+rx*u*s,y,a.z+a.dz*v*s+rz*u*s];const p=[P(-1,-1),P(1,-1),P(1,1),P(-1,1)];
   for(const [k,s2,t2] of [[0,0,1],[1,1,1],[2,1,0],[0,0,1],[2,1,0],[3,0,0]])A.push(p[k][0],p[k][1],p[k][2],s2,t2)}
  gl.bindBuffer(gl.ARRAY_BUFFER,VA);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(A),gl.DYNAMIC_DRAW);bindDec(VA);
  ARW.forEach((a,k)=>{if(a.cross)gl.uniform4f(PD.u.uTint,1,0.86,0.2,1);else gl.uniform4f(PD.u.uTint,1,1,1,a===fa?1:0.82);gl.drawArrays(gl.TRIANGLES,k*6,6)});gl.depthMask(true)}
 compass();drawMini()}
// ---------- 이동 ----------
function go1(j,path){const i=st.cur;const e=ADJ[i].find(q=>q.j===j);
 if(e&&e.x){const P=(e.fw?e.x.p:e.x.p.slice().reverse()).map(q=>[q[0],q[1]]);P[0]=[st.px,st.pz];const len=Math.max(1,P.reduce((s,q,k)=>k?s+Math.hypot(q[0]-P[k-1][0],q[1]-P[k-1][1]):0,0));
  const dn=NL[j]>NL[i],dEl=(LVM[NL[j]].el||0)-(LVM[NL[i]].el||0),dy=e.x.t===4?0:Math.max(-3.5,Math.min(3.5,dEl*0.6));st.anim={cross:true,P,len,dy,to:j,t0:performance.now(),dur:RED?1:(e.x.t===4?900:Math.max(900,Math.min(1600,len*110)))};ARW=[];$('xbtns').innerHTML='';st.dirty=true;return}
 const d=Math.hypot(N[j][0]-st.px,N[j][1]-st.pz);let y0=st.yaw,y1=st.yaw;if(st.follow&&d>0.3){y1=Math.atan2(N[j][0]-st.px,-(N[j][1]-st.pz));let dd=y1-y0;dd=((dd+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI;y1=y0+dd}
 st.anim={y0,y1,x0:st.px,z0:st.pz,x1:N[j][0],z1:N[j][1],t0:performance.now(),dur:RED?1:(path.length>1?Math.max(160,Math.min(300,d*45)):Math.max(300,Math.min(560,d*95))),path};ARW=[];$('xbtns').innerHTML='';st.dirty=true}
function goPath(p){if(!p.length||st.anim)return;const q=p.slice();// 다른 층으로 넘어가는 지점에서 끊기
 for(let k=0,prev=st.cur;k<q.length;k++){if(NL[q[k]]!==NL[prev]){q.length=k+1;break}prev=q[k]}go1(q[0],q)}
function pathTo(t){if(t===st.cur)return [];const {NX,D}=dijk([t]);if(!isFinite(D[st.cur]))return [];const p=[];let k=st.cur;while(k!==t&&p.length<300){k=NX[k];p.push(k)}return p}
function jump(i){if(st.anim)return;fadeTo(1,200);setTimeout(()=>withLevel(i,()=>{setNode(i);fadeTo(0,350)}),RED?0:210)}
function tap(x,y){if(st.anim)return;st.follow=false;const C=cam();
 let best=null,bd=48;for(const a of ARW){const s=proj(C,a.x,0.03,a.z);if(!s)continue;const d=Math.hypot(s[0]-x,s[1]-y);if(d<bd){bd=d;best=a}}
 if(best){goPath(best.cross?[best.j]:farPath(best.j));return}
 const nx=(x/W)*2-1,ny=1-(y/H)*2,d=[C.f[0]+C.r[0]*nx*C.tanX+C.u[0]*ny*C.tanY,C.f[1]+C.r[1]*nx*C.tanX+C.u[1]*ny*C.tanY,C.f[2]+C.r[2]*nx*C.tanX+C.u[2]*ny*C.tanY];
 if(d[1]>-0.02)return;const t=-st.py/d[1],hx=st.px+d[0]*t,hz=st.pz+d[2]*t;if(t>60)return;
 const [k,dd]=nearest(hx,hz,st.lv);if(k<0||dd>4.5)return;
 if(k===st.cur){const vx=hx-st.px,vz=hz-st.pz,vl=Math.hypot(vx,vz);if(vl<0.8)return;let b=null,bc=0.5;for(const e of ADJ[st.cur]){if(e.x)continue;const c=((N[e.j][0]-st.px)*vx+(N[e.j][1]-st.pz)*vz)/(e.d*vl);if(c>bc){bc=c;b=e.j}}if(b!==null)goPath(farPath(b));return}
 goPath(pathTo(k))}
let POIAT=null;const ROT=1.5;   // 화면 끌기 회전 감도(1이면 손가락과 똑같이)
const STEP_D=12;   // 화살표 한 번에 가는 거리(m): 곧게 이어지는 지점은 건너뜀
function farPath(j){const p=[j];if(ADJ[st.cur].some(e=>e.j===j&&e.x))return p;let prev=st.cur,c=j,d=Math.hypot(N[j][0]-N[prev][0],N[j][1]-N[prev][1]);
 while(d<STEP_D&&p.length<12){if(POIAT&&POIAT.has(c))break;const dx=N[c][0]-N[prev][0],dz=N[c][1]-N[prev][1],dl=Math.hypot(dx,dz)||1;let b=null,bc=0.82,nw=0;
  for(const e of ADJ[c]){if(e.j===prev)continue;if(e.x){nw=9;continue}nw++;const c2=((N[e.j][0]-N[c][0])*dx+(N[e.j][1]-N[c][1])*dz)/(e.d*dl);if(c2>bc){bc=c2;b=e}}
  if(!b||nw>3)break;const nd=d+b.d;if(nd>STEP_D+4)break;prev=c;c=b.j;d=nd;p.push(c)}
 return p}
function step(back){const fx=Math.sin(st.yaw)*(back?-1:1),fz=-Math.cos(st.yaw)*(back?-1:1);let b=null,bc=Math.cos(0.9);for(const a of ARW){if(a.cross)continue;const c=a.dx*fx+a.dz*fz;if(c>bc){bc=c;b=a.j}}if(b!==null)goPath(farPath(b))}
// ---------- 길찾기 ----------
const POI=(NET.poi||[]).map(p=>({t:p[0],n:p[1],lv:p[2],i:(BASE[p[2]]||0)+p[3]})).filter(p=>BASE[p.lv]!==undefined&&p.i<NN);
const PT={exit:'출구',exitx:'폐쇄된 출구',place:'장소',gate:'개찰구',wc:'화장실',wcm:'남자 화장실',wcf:'여자 화장실',wcx:'다목적 화장실',wc2:'화장실',nurse:'수유실',ev:'엘리베이터',info:'안내소',info2:'안내소',ticket:'매표소',tofc:'매표소',tmach:'표 발매기',atm:'ATM',locker:'코인로커',aed:'AED',baby:'유모차·기저귀',bus:'버스 승강장',rest:'휴게소',shop:''};
const PCAT=[['exit','출구'],['plat','승강장'],['gate','개찰구'],['wc','화장실'],['ev','엘리베이터'],['info','안내소·매표소'],['tmach','표 발매기'],['shop','가게'],['atm','ATM·코인로커'],['etc','AED·버스·기타']];
const inCat=(p,c)=>c==='wc'?['wc','wcm','wcf','wcx','wc2','nurse'].includes(p.t):c==='info'?['info','info2','ticket','tofc'].includes(p.t):c==='atm'?['atm','locker'].includes(p.t):c==='etc'?['aed','baby','bus','rest','place','exitx'].includes(p.t):p.t===c;
function exitLabel(p){const n=koExit(p.n),[x,z]=N[p.i],num=/^\d+$/.test(p.n);let s;
 if(p.lv==='B2')s=num?'서브나드 '+n+'번 출구':'메트로 '+n+' 출구';else if(num&&z>240)s='도에이 '+n+'번 출구';else if(num&&x<-60&&z<240)s='서쪽 광장 '+n+'번 계단';else s=num?n+'번 출구':n+' 출구';
 return p.t==='exitx'?s+' (폐쇄)':s}
const plab=p=>{if(p.t==='plat'){const q=p.n.split('|');return q[0]+' '+q[1]+'번선 · '+q[2]+' ('+q[3]+')'}if(p.t==='exit'||p.t==='exitx')return exitLabel(p);if(p.t==='place')return '바스타 신주쿠 (고속버스 터미널)';if(p.t==='gate')return koGate(p.lv,p.n);if(p.t==='shop'){const s=koShop(p.n);return s?s[0]+' · '+s[1]:p.n}
 if(['tofc','info2','tmach','atm','wc2','wcm','wcf','wcx','wc'].includes(p.t)&&KOD.fac[p.n])return KOD.fac[p.n];if(p.t==='bus')return '버스 승차장 '+p.n;return PT[p.t]+(p.n&&!/^(男|女|多目的|トイレ)/.test(p.n)&&PT[p.t]!==p.n?' '+p.n:'')};
function dijkF(s){const D=new Float64Array(NN).fill(Infinity),H=[[0,s]];D[s]=0;while(H.length){let bi=0;for(let k=1;k<H.length;k++)if(H[k][0]<H[bi][0])bi=k;const [d,i]=H[bi];H[bi]=H[H.length-1];H.pop();if(d>D[i])continue;for(const e of ADJ[i]){const nd=d+e.d;if(nd<D[e.j]){D[e.j]=nd;H.push([nd,e.j])}}}return D}
let RT=null,RB=null,RN=0;st.follow=false;st.dcat='exit';
function destList(){const D=dijkF(st.cur),q=$('dq').value.trim().toLowerCase();let L=POI.filter(p=>isFinite(D[p.i])&&(q?(plab(p)+' '+p.n+' '+p.lv).toLowerCase().includes(q):inCat(p,st.dcat)));L.sort((a,b)=>D[a.i]-D[b.i]);
 const box=$('dlist');box.innerHTML='';for(const p of L.slice(0,40)){const b=document.createElement('button');const m=Math.round(D[p.i]);b.textContent=plab(p)+'  ·  '+p.lv+'  ·  '+(m<1000?m+'m':(m/1000).toFixed(1)+'km');b.onclick=()=>setRoute(p);box.appendChild(b)}
 if(!L.length){const d=document.createElement('div');d.textContent='찾는 곳이 없어요';box.appendChild(d)}
 for(const c of document.querySelectorAll('#dcat button'))c.className=c.dataset.c===st.dcat&&!q?'on':''}
function setRoute(p){RT={p,t:p.i};st.follow=false;$('dest').style.display='none';routeTick()}
function routeTick(){if(!RT){RN=0;$('route').style.display='none';return}const p=RT.p;$('route').style.display='flex';
 if(st.cur===RT.t){$('rtext').textContent='도착: '+plab(p)+' ('+p.lv+')';st.follow=false;$('rgo').textContent='다시';RN=0;st.dirty=true;return}
 const path=pathTo(RT.t);if(!path.length){$('rtext').textContent='가는 길을 찾지 못했어요';RN=0;return}
 let dist=0,prev=st.cur,next='';for(const k of path){const e=ADJ[prev].find(q=>q.j===k);dist+=e?e.d:0;if(e&&e.x&&!next)next=' · 다음: '+({4:'엘리베이터로',5:'에스컬레이터로',6:'계단으로',1:'경사 통로로'}[e.x.t]||'계단으로')+' '+LEV[NL[k]];prev=k}
 $('rtext').textContent=plab(p)+' ('+p.lv+')까지 약 '+Math.round(dist)+'m'+next;$('rgo').textContent=st.follow?'멈추기':'따라가기';
 // 이 층 경로 띠
 const A=[],seq=[st.cur].concat(path),mb=new RM.MB(),col=[0.11,0.45,0.95];for(let k=0;k+1<seq.length;k++){const a=seq[k],b=seq[k+1];if(NL[a]!==st.lv||NL[b]!==st.lv)break;const ax=N[a][0],az=N[a][1],bx=N[b][0],bz=N[b][1],L=Math.hypot(bx-ax,bz-az);if(L<0.05)continue;const nx=-(bz-az)/L*0.28,nz=(bx-ax)/L*0.28;
  mb.q([[ax+nx,0.015,az+nz],[bx+nx,0.015,bz+nz],[bx-nx,0.015,bz-nz],[ax-nx,0.015,az-nz]],[0,1,0],col,10,[[0,0],[1,0],[1,1],[0,1]])}
 if(!RB)RB=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,RB);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(mb.a),gl.DYNAMIC_DRAW);RN=mb.a.length/12;st.dirty=true;
 if(st.follow&&!st.anim)setTimeout(()=>{if(st.follow&&!st.anim&&RT)goPath(pathTo(RT.t))},RED?0:280)}
$('rbtn').addEventListener('click',()=>{$('dest').style.display='flex';$('dq').value='';destList()});$('dclose').addEventListener('click',()=>{$('dest').style.display='none'});
$('dq').addEventListener('input',destList);
(function(){const c=$('dcat');for(const [k,t] of PCAT){const b=document.createElement('button');b.textContent=t;b.dataset.c=k;b.onclick=()=>{st.dcat=k;$('dq').value='';destList()};c.appendChild(b)}})();
$('rgo').addEventListener('click',()=>{if(!RT)return;if(st.cur===RT.t){RT=null;st.follow=false;routeTick();return}st.follow=!st.follow;$('rgo').textContent=st.follow?'멈추기':'따라가기';if(st.follow&&!st.anim)goPath(pathTo(RT.t))});
$('rx').addEventListener('click',()=>{RT=null;st.follow=false;routeTick()});
// ---------- 입력 ----------
const ptr=new Map();let drag=null,pinch=null;
cv2.addEventListener('pointerdown',e=>{cv2.setPointerCapture(e.pointerId);ptr.set(e.pointerId,[e.clientX,e.clientY]);if(ptr.size===1)drag={x:e.clientX,y:e.clientY,x0:e.clientX,y0:e.clientY,t:performance.now(),moved:0};
 else if(ptr.size===2){const p=[...ptr.values()];pinch={d:Math.hypot(p[0][0]-p[1][0],p[0][1]-p[1][1]),f:st.hfov};drag=null}});
cv2.addEventListener('pointermove',e=>{if(!ptr.has(e.pointerId))return;ptr.set(e.pointerId,[e.clientX,e.clientY]);
 if(pinch&&ptr.size===2){const p=[...ptr.values()],d=Math.hypot(p[0][0]-p[1][0],p[0][1]-p[1][1]);st.hfov=Math.max(0.45,Math.min(1.75,pinch.f*pinch.d/Math.max(20,d)));st.dirty=true;return}
 if(!drag)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.x=e.clientX;drag.y=e.clientY;drag.moved=Math.max(drag.moved,Math.hypot(e.clientX-drag.x0,e.clientY-drag.y0));
 const C=cam(),k=2*C.tanX/W;st.yaw-=Math.atan(dx*k)*ROT;st.pitch=Math.max(-1.35,Math.min(1.35,st.pitch+Math.atan(dy*k)*ROT));st.dirty=true});
function up(e){if(!ptr.has(e.pointerId))return;ptr.delete(e.pointerId);if(drag&&ptr.size===0&&drag.moved<7&&performance.now()-drag.t<450){const r=cv2.getBoundingClientRect();tap(e.clientX-r.left,e.clientY-r.top)}if(ptr.size<2)pinch=null;if(ptr.size===0)drag=null}
cv2.addEventListener('pointerup',up);cv2.addEventListener('pointercancel',up);
cv2.addEventListener('wheel',e=>{e.preventDefault();st.hfov=Math.max(0.45,Math.min(1.75,st.hfov*Math.exp(e.deltaY*0.0012)));st.dirty=true},{passive:false});
window.addEventListener('keydown',e=>{const k=e.key;if(k==='ArrowUp'||k==='w')step(false);else if(k==='ArrowDown'||k==='s')step(true);else if(k==='ArrowLeft'||k==='a'){st.yaw-=0.26;st.dirty=true}else if(k==='ArrowRight'||k==='d'){st.yaw+=0.26;st.dirty=true}else return;e.preventDefault()});
// ---------- 화면 글자·층 단추 ----------
function hud(){const z=zoneName(st.cur),S=LVM[st.lv];try{const pf=ZONE[st.cur].startsWith('pf:')?(ZONE[st.cur].split('|')[2]||''):'',pe=$('pfoto');if(pe){if(pf){pe.href='https://commons.wikimedia.org/wiki/File:'+encodeURIComponent(pf.replace(/ /g,'_'));pe.style.display='block';try{pe.style.top=Math.round($('top').getBoundingClientRect().bottom+6)+'px'}catch(e){}}else pe.style.display='none'}}catch(e){}$('zko').textContent=z[0];$('zjp').textContent=(z[1]===S.jp?S.ko:S.ko+'  ·  '+z[1])+(NIG[st.cur]&&!/승강장|개찰 안/.test(z[0])?'  ·  개찰구 안':'');$('nid').textContent=ID(st.cur);
 const lat=NET.lat0-N[st.cur][1]/110950,lon=NET.lon0+N[st.cur][0]/(111320*Math.cos(NET.lat0*Math.PI/180));$('ll').textContent=lat.toFixed(6)+', '+lon.toFixed(6);
 $('pbtn').style.display=PHOTO[st.cur]?'block':'none';for(const b of document.querySelectorAll('#floors button'))b.className=(b.dataset.k===LEV[st.lv]?'on':'')+(LVM[LI[b.dataset.k]].btn?' pf':'')}
function compass(){const deg=((st.yaw*180/Math.PI)%360+360)%360;$('cmp').style.transform='rotate('+(-deg)+'deg)';$('hd').textContent=Math.round(deg)+'°';$('hd2').textContent=Math.round(deg)+'°'}
(function(){const f=$('floors');if(LEV.length>8)f.className='many';for(const k of LEV){const b=document.createElement('button');{const bt=LVM[LI[k]].btn;if(bt){b.innerHTML='<small>승강장</small>'+bt;b.className='pf'}else b.textContent=k}b.dataset.k=k;b.setAttribute('aria-label',LVM[LI[k]].ko+'로 이동');
 b.onclick=()=>{if(LI[k]===st.lv||st.anim)return;// 그 층으로 가는 가장 가까운 연결의 도착 지점, 없으면 같은 자리에서 가장 가까운 지점
  let best=-1,bd=1e9;for(const c of CROSS)for(const [p,q] of [[c.a,c.b],[c.b,c.a]]){if(NL[q]!==LI[k])continue;const d=Math.hypot(N[q][0]-st.px,N[q][1]-st.pz);if(d<bd){bd=d;best=q}}
  if(best<0)best=nearest(st.px,st.pz,LI[k])[0];jump(best)};f.appendChild(b)}})();
// ---------- 작은 지도(층마다) ----------
const mc=$('mini'),mx=mc.getContext('2d');const PPM=3,PLAN={};
function planFor(li){if(PLAN[li])return PLAN[li];if(!LVD[LEV[li]])return null;const S=LVD[LEV[li]],[bx0,bz0,bx1,bz1]=S.box,cvp=document.createElement('canvas');cvp.width=Math.ceil((bx1-bx0)*PPM);cvp.height=Math.ceil((bz1-bz0)*PPM);
 const c=cvp.getContext('2d'),T=(x,z)=>[(x-bx0)*PPM,(z-bz0)*PPM];const poly=(p,fill,stroke)=>{c.beginPath();for(let i=0;i<p.length;i+=2){const q=T(p[i],p[i+1]);i?c.lineTo(q[0],q[1]):c.moveTo(q[0],q[1])}c.closePath();if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.strokeStyle=stroke;c.lineWidth=1;c.stroke()}};
 c.fillStyle=S.out?'#d5d8dc':'#e6e8eb';c.fillRect(0,0,cvp.width,cvp.height);c.fillStyle='#f4f1ea';for(const r of S.fo){const a=T(r[0],r[1]);c.fillRect(a[0],a[1],(r[2]-r[0])*PPM+0.5,(r[3]-r[1])*PPM+0.5)}c.fillStyle='#f2e3e3';for(const r of S.gf){const a=T(r[0],r[1]);c.fillRect(a[0],a[1],(r[2]-r[0])*PPM+0.5,(r[3]-r[1])*PPM+0.5)}
 c.strokeStyle='#f4f1ea';c.lineWidth=3.2*PPM;c.lineCap='round';c.lineJoin='round';for(const p of S.paths){c.beginPath();for(let i=0;i<p.length;i+=2){const q=T(p[i],p[i+1]);i?c.lineTo(q[0],q[1]):c.moveTo(q[0],q[1])}c.stroke()}
 for(const r of S.poly||[]){if(!r.mini)continue;c.fillStyle=r.mini;c.beginPath();for(let i=0;i<r.t.length;i+=3){for(let j=0;j<3;j++){const q=T(r.p[2*r.t[i+j]],r.p[2*r.t[i+j]+1]);j?c.lineTo(q[0],q[1]):c.moveTo(q[0],q[1])}c.closePath()}c.fill()}
 c.strokeStyle='#8a7d6b';c.lineWidth=1.6;for(const r of S.trk||[]){c.beginPath();for(let i=0;i<r.p.length;i+=2){const q=T(r.p[i],r.p[i+1]);i?c.lineTo(q[0],q[1]):c.moveTo(q[0],q[1])}c.stroke()}
 for(const r of S.plat||[])for(const g of r.r)poly(g,'#ffffff','#3b82f6');
 c.fillStyle='#ffffff';for(const r of S.fl){const a=T(r[0],r[1]);c.fillRect(a[0],a[1],(r[2]-r[0])*PPM+0.5,(r[3]-r[1])*PPM+0.5)}
 const RC={B007:'#86bcd6',B008:'#e7a1a4',B010:'#86bcd6',B011:'#ad91c6',B005:'#f5b26b',B006:'#6fcf97',B001:'#e8d9bd'};for(const r of S.rooms)poly(r.p,RC[r.c]||'#dcdcd6','#c4b9a6');for(const o of S.cols)poly(o.p,'#8a8f96');
 for(const v of S.vert){const [k,cx,cz,ux,uz,L,Wd,dd]=v,vx=-uz,vz=ux;c.beginPath();[[-1,-1],[1,-1],[1,1],[-1,1]].forEach(([a,b],n)=>{const q=T(cx+ux*a*L/2+vx*b*Wd/2,cz+uz*a*L/2+vz*b*Wd/2);n?c.lineTo(q[0],q[1]):c.moveTo(q[0],q[1])});c.closePath();
  c.fillStyle=k==='s'?'#8ec3f2':k==='e'?'#f5ad45':'#f0cf5a';c.fill();if(k!=='v'){c.strokeStyle=dd<0?'#c0392b':'rgba(0,0,0,.5)';c.lineWidth=1.4;const a=T(cx-ux*L*0.3,cz-uz*L*0.3),b=T(cx+ux*L*0.3,cz+uz*L*0.3);c.beginPath();c.moveTo(a[0],a[1]);c.lineTo(b[0],b[1]);c.stroke()}}
 for(const w of S.walls){const a=T(w[0],w[1]),b=T(w[2],w[3]);c.strokeStyle=w[4]==='gate'?'#c026d3':w[4]==='fence'?'#b45309':'#5b6068';c.lineWidth=w[4]==='gate'?3:1.2;c.beginPath();c.moveTo(a[0],a[1]);c.lineTo(b[0],b[1]);c.stroke()}
 c.fillStyle='rgba(29,116,232,.3)';for(let i=0;i<NN;i++){if(NL[i]!==li)continue;const q=T(N[i][0],N[i][1]);c.fillRect(q[0]-1.2,q[1]-1.2,2.4,2.4)}
 c.fillStyle='#e0a800';for(const x of CROSS)for(const p of [x.a,x.b])if(NL[p]===li){const q=T(N[p][0],N[p][1]);c.beginPath();c.arc(q[0],q[1],4,0,7);c.fill()}
 PLAN[li]={cv:cvp,box:S.box};return PLAN[li]}
let big=false,mW=132,mH=132,mzoom=1,mpx=0,mpz=0,mdrag=null,mmoved=false;const mptr=new Map();
function sizeMini(){mW=big?Math.min(W-20,560):132;mH=big?Math.min(H*0.62,460):132;mc.style.width=mW+'px';mc.style.height=mH+'px';mc.width=Math.round(mW*DPR);mc.height=Math.round(mH*DPR);drawMini()}
function mview(){const b=(LVD[LEV[st.lv]]||{box:[-100,-100,100,100]}).box,s=big?Math.min(mW/(b[2]-b[0]),mH/(b[3]-b[1]))*0.98*mzoom:1.25;return {s,cx:big?(b[0]+b[2])/2+mpx:st.px,cz:big?(b[1]+b[3])/2+mpz:st.pz,b}}
function miniReset(){big=false;mzoom=1;mpx=0;mpz=0;mptr.clear();mdrag=null;sizeMini();$('mclose').style.display='none'}
const ENDL={};for(const e of (window.SJNET&&SJNET.ends)||[]){const b=BASE[e[0]];if(b===undefined)continue;(ENDL[e[0]]=ENDL[e[0]]||[]).push([b+e[1],e[2]])}
function drawMini(){const P=PLAN[st.lv];if(!P)return;const v=mview();mx.setTransform(DPR,0,0,DPR,0,0);mx.fillStyle='#e6e8eb';mx.fillRect(0,0,mW,mH);
 mx.save();mx.translate(mW/2,mH/2);mx.scale(v.s/PPM,v.s/PPM);mx.translate(-(v.cx-v.b[0])*PPM,-(v.cz-v.b[1])*PPM);mx.drawImage(P.cv,0,0);mx.restore();
 const px=mW/2+(st.px-v.cx)*v.s,pz=mH/2+(st.pz-v.cz)*v.s,hf=st.hfov/2;mx.fillStyle='rgba(29,116,232,.25)';mx.beginPath();mx.moveTo(px,pz);mx.arc(px,pz,big?30:26,st.yaw-Math.PI/2-hf,st.yaw-Math.PI/2+hf);mx.closePath();mx.fill();
 for(const [i,t] of (ENDL[LEV[st.lv]]||[])){const ex=mW/2+(N[i][0]-v.cx)*v.s,ez=mH/2+(N[i][1]-v.cz)*v.s;if(ex<-5||ez<-5||ex>mW+5||ez>mH+5)continue;mx.fillStyle=RM.ENDC[t];mx.strokeStyle='#fff';mx.lineWidth=1.2;mx.beginPath();mx.arc(ex,ez,big?4.2:3,0,7);mx.fill();mx.stroke()}
 if(big){const LG=[['o','출구'],['x','다른 층'],['g','개찰 안'],['b','건물 입구'],['e','지도 끝'],['d','자료 끝']];mx.fillStyle='rgba(255,255,255,.92)';mx.fillRect(6,mH-24,mW-12,18);mx.font='600 10px '+sans;mx.textAlign='left';mx.textBaseline='middle';let lx=12;
  for(const [t,l] of LG){mx.fillStyle=RM.ENDC[t];mx.beginPath();mx.arc(lx+4,mH-15,4,0,7);mx.fill();mx.fillStyle='#333';mx.fillText(l,lx+11,mH-15);lx+=mx.measureText(l).width+22}}
 mx.fillStyle='#1d74e8';mx.strokeStyle='#fff';mx.lineWidth=2;mx.beginPath();mx.arc(px,pz,5.5,0,7);mx.fill();mx.stroke();
 mx.fillStyle='rgba(18,22,27,.75)';mx.fillRect(4,4,30,18);mx.fillStyle='#fff';mx.font='700 12px '+sans;mx.textAlign='center';mx.textBaseline='middle';mx.fillText(LEV[st.lv],19,13)}
// 펼친 미니맵 안에서: 두 손가락으로 확대, 한 손가락으로 끌어 옮기기 (브라우저 화면 확대 대신)
mc.addEventListener('pointerdown',e=>{if(!big)return;mc.setPointerCapture(e.pointerId);mptr.set(e.pointerId,[e.clientX,e.clientY]);if(mptr.size===1){mdrag={x:e.clientX,y:e.clientY,x0:e.clientX,y0:e.clientY};mmoved=false}else if(mptr.size===2){const p=[...mptr.values()];mdrag={pd:Math.hypot(p[0][0]-p[1][0],p[0][1]-p[1][1]),z:mzoom};mmoved=true}});
mc.addEventListener('pointermove',e=>{if(!big||!mptr.has(e.pointerId)||!mdrag)return;mptr.set(e.pointerId,[e.clientX,e.clientY]);
 if(mptr.size===2&&mdrag.pd){const p=[...mptr.values()],d=Math.hypot(p[0][0]-p[1][0],p[0][1]-p[1][1]);mzoom=Math.max(1,Math.min(8,mdrag.z*d/Math.max(20,mdrag.pd)));drawMini();return}
 if(mptr.size===1&&mdrag.x!==undefined){const dx=e.clientX-mdrag.x,dy=e.clientY-mdrag.y;mdrag.x=e.clientX;mdrag.y=e.clientY;if(Math.hypot(e.clientX-mdrag.x0,e.clientY-mdrag.y0)>8)mmoved=true;if(mmoved){const v=mview();mpx-=dx/v.s;mpz-=dy/v.s;drawMini()}}});
const mup=e=>{mptr.delete(e.pointerId);if(mptr.size===0)mdrag=null};mc.addEventListener('pointerup',mup);mc.addEventListener('pointercancel',mup);
mc.addEventListener('wheel',e=>{if(!big)return;e.preventDefault();mzoom=Math.max(1,Math.min(8,mzoom*Math.exp(-e.deltaY*0.0015)));drawMini()},{passive:false});
mc.addEventListener('click',e=>{const r=mc.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;if(mmoved){mmoved=false;return}if(!big){big=true;mzoom=1;mpx=0;mpz=0;sizeMini();$('mclose').style.display='block';return}
 const v=mview(),wx=v.cx+(x-mW/2)/v.s,wz=v.cz+(y-mH/2)/v.s,[k,d]=nearest(wx,wz,st.lv);if(k>=0&&d<15/Math.sqrt(mzoom)+3&&!st.anim){miniReset();jump(k)}});
$('mclose').addEventListener('click',()=>miniReset());
$('cmpb').addEventListener('click',()=>{st.yaw=0;st.dirty=true});
$('zin').addEventListener('click',()=>{st.hfov=Math.max(0.45,st.hfov/1.25);st.dirty=true});
$('zout').addEventListener('click',()=>{st.hfov=Math.min(1.75,st.hfov*1.25);st.dirty=true});
$('ibtn').addEventListener('click',()=>{$('info').style.display='flex'});$('iclose').addEventListener('click',()=>{$('info').style.display='none'});
$('pbtn').addEventListener('click',()=>{st.showPhoto=!st.showPhoto;$('pbtn').textContent=st.showPhoto?'3D 보기':'사진 보기';st.dirty=true});
cv2.addEventListener('webglcontextlost',e=>{e.preventDefault();$('err').style.display='flex'});
function boot(d){d=d||{};let k=fromHash();if(k<0&&typeof d.id==='string'){const m=/^(B\d|\dF)-(\d{4})$/.exec(d.id);if(m&&BASE[m[1]]!==undefined)k=BASE[m[1]]+(+m[2])}
 if(k<0||k>=NN)k=nearest(-25,-12,LI.B1!==undefined?LI.B1:0)[0];if(typeof d.yaw==='number'){st.yaw=d.yaw;st.pitch=d.pitch||st.pitch;st.hfov=d.hfov||st.hfov}
 st.lv=NL[k];resize();requestAnimationFrame(frame);withLevel(k,()=>{planFor(NL[k]);setNode(k);sizeMini()});setTimeout(()=>{const h=$('hint');if(h)h.style.opacity='0'},8000)}
const HOT=window.claude&&window.claude.hot;if(HOT&&HOT.snapshot)HOT.snapshot(()=>({id:ID(st.cur),yaw:st.yaw,pitch:st.pitch,hfov:st.hfov}));
window.__rv={st,N,NL,NOUT,ADJ,CROSS,LS,LEV,LVD,go:i=>withLevel(i,()=>setNode(i)),buildLevel,signPlan,loadLevel};
if(HOT&&HOT.ready)HOT.ready(boot);else boot(HOT&&HOT.data);
})();
