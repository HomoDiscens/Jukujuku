// AR MVP 논리 시험: 가짜 DOM으로 경로·안내·걷기·투영 확인
const fs=require('fs'),vm=require('vm');
const html=fs.readFileSync(process.argv[2],'utf8');
const data=/<script id="data" type="application\/json">([\s\S]*?)<\/script>/.exec(html)[1];
const app=/<script>([\s\S]*?)<\/script>\s*<\/body>/.exec(html)[1];
const ctx2d=new Proxy({},{get:(o,k)=>k==='measureText'?(s=>({width:String(s).length*8})):k==='createLinearGradient'?(()=>({addColorStop(){}})):(k in o?o[k]:(()=>{})),set:(o,k,v)=>{o[k]=v;return true}});
const els={};
function el(id){if(els[id])return els[id];const e={id,style:{},children:[],value:'',checked:false,disabled:false,_t:'',className:'',
 get textContent(){return id==='data'?data:this._t},set textContent(v){this._t=v},
 set innerHTML(v){this.children=[]},get innerHTML(){return ''},get firstChild(){return this.children[0]||null},
 appendChild(c){this.children.push(c)},addEventListener(t,f){(this['on_'+t]=this['on_'+t]||[]).push(f)},getContext(){return ctx2d},getBoundingClientRect(){return {left:0,top:0,width:360,height:640}},
 videoWidth:0,videoHeight:0,play(){return Promise.resolve()}};return els[id]=e}
const RAF=[];let errs=[];
const sandbox={console,Math,JSON,Float64Array,Int32Array,Uint8Array,Array,Object,String,Number,Promise,setTimeout:()=>0,isFinite,
 document:{getElementById:el,createElement:()=>({style:{},textContent:'',className:'',onclick:null})},
 performance:{now:()=>Date.now()},requestAnimationFrame:f=>RAF.push(f),matchMedia:()=>({matches:false}),alert:m=>errs.push('alert '+m),
 location:{hash:'',protocol:'https:'},screen:{orientation:{angle:0}},navigator:{},innerWidth:360,innerHeight:640,devicePixelRatio:2,addEventListener(){}};
sandbox.window=sandbox;vm.createContext(sandbox);vm.runInContext(app,sandbox);
const A=sandbox.__ar;
const find=(t,n,lv)=>A.POI.find(p=>p.t===t&&p.n===n&&(!lv||p.lv===lv));
// 1) 투영 확인
const D=Math.PI/180;
let m=A.rotM(0,90,0);let p=A.P3(m,0,0,0,0,-10,360,640,500);console.log('north 10m floor ->',p.map(v=>+v.toFixed(1)),'(x=180, y>320 기대)');
m=A.rotM(270,90,0);p=A.P3(m,0,0,10,0,0,360,640,500);console.log('east view, 10m east ->',p.map(v=>+v.toFixed(1)));
console.log('heading a=0',A.headDeg(A.rotM(0,90,0)).toFixed(1),'a=270',A.headDeg(A.rotM(270,90,0)).toFixed(1),'a=90 b=70',A.headDeg(A.rotM(90,70,0)).toFixed(1));
// 2) 여러 경로를 연습 모드로 끝까지 걷기
const pairs=[[find('gate','東改札','B1'),A.POI.find(p=>p.t==='exit'&&p.n==='A14')],[find('gate','南改札','2F'),find('gate','バスタ新宿','3F')],[find('gate','東改札','B1'),A.POI.find(p=>p.lv==='B3'&&p.t==='gate')],[A.POI.find(p=>p.lv==='4F'),A.POI.find(p=>p.lv==='B2'&&p.t==='wcf')]];
let rnd=7;const R=()=>(rnd=(rnd*1103515245+12345)%2147483648)/2147483648;
for(let k=0;k<26;k++)pairs.push([A.POI[Math.floor(R()*A.POI.length)],A.POI[Math.floor(R()*A.POI.length)]]);
var k0=0;let ok=0,fail=0,legsT=0,lines=new Set();
for(const [a,b] of pairs){if(!a||!b||a.i===b.i)continue;A.SEL.d=b;A.pickS(a.i,a);if(!isFinite(A.SEL.D[b.i])){console.log('unreachable',A.plab(a),'->',A.plab(b));continue}
 sandbox.document.getElementById('sim').checked=true;A.SEL.d=b;
 const S=A.ST;S.on=false;A.begin();S.walk=true;let t=1000,guard=0;
 while(!S.arrived&&guard<200000){const f=RAF.shift();if(!f)break;t+=50;f(t);guard++;lines.add(A.guide().t.replace(/\d+m/,'Nm'))}
 const nan=[S.s].some(v=>!isFinite(v));if(S.arrived&&!nan){ok++;legsT+=S.R.legs.length}else{fail++;console.log('FAIL',A.plab(a),a.lv,'->',A.plab(b),b.lv,'li',S.li,'s',S.s,'wait',S.wait,'guard',guard)}
 if(k0++<4)console.log(A.plab(a),a.lv,'->',A.plab(b),b.lv,': 총',Math.round(S.R.total),'m, 구간',S.R.legs.length,', 꺾임',S.R.legs.map(L=>L.mv.length).join('/'),', 시간',((t-1000)/1000).toFixed(0)+'s');
 S.on=false;RAF.length=0}
console.log('arrived',ok,'fail',fail,'avg legs',(legsT/ok).toFixed(2),'errs',errs.length);console.log([...lines].slice(0,40).join(' | '));
