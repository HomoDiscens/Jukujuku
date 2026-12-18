// v2 앱을 가짜 브라우저로 돌려 보기
const fs=require('fs'),O='/home/claude/shinjuku/out3/';let raf=null;const els={};let T=1000;
const ctx2d=new Proxy({},{get:(t,k)=>k==='measureText'?(s=>({width:String(s).length*18})):k==='createLinearGradient'?(()=>({addColorStop(){}})):(k in t?t[k]:(()=>{})),set:(t,k,v)=>{t[k]=v;return true}});
const glc={getShaderPrecisionFormat:()=>({precision:23}),getShaderParameter:()=>true,getProgramParameter:(p,k)=>k==='AU'?2:k==='AA'?1:true,ACTIVE_UNIFORMS:'AU',ACTIVE_ATTRIBUTES:'AA',
 getActiveUniform:(p,i)=>({name:['uVP','uEye'][i]}),getActiveAttrib:()=>({name:'aP'}),getUniformLocation:()=>({}),getAttribLocation:()=>0,createShader:()=>({}),createProgram:()=>({}),createBuffer:()=>({}),createTexture:()=>({})};
let draws=0,bytes=0;const gl=new Proxy(glc,{get:(t,k)=>k in t?t[k]:(k==='drawArrays'?(()=>{draws++}):k==='bufferData'?((a,d)=>{bytes+=d.byteLength||0}):(()=>{}))});
function mk(id){const e={id,style:{},textContent:'',clientWidth:390,clientHeight:780,width:0,height:0,listeners:{},children:[],dataset:{},className:'',
 addEventListener(t,f){(this.listeners[t]=this.listeners[t]||[]).push(f)},setPointerCapture(){},setAttribute(){},getBoundingClientRect:()=>({left:0,top:0,width:390,height:780}),
 appendChild(c){this.children.push(c);return c},set innerHTML(v){this.children=[]},get innerHTML(){return ''},getContext:(k)=>k==='2d'?ctx2d:gl};return e}
function el(id){return els[id]||(els[id]=mk(id))}
global.window=global;global.innerWidth=390;global.innerHeight=780;global.devicePixelRatio=3;global.location={search:'',hash:''};global.history={replaceState(a,b,h){location.hash=h}};
global.addEventListener=()=>{};global.requestAnimationFrame=f=>{raf=f};global.performance={now:()=>T};global.setTimeout=(f)=>f();
global.document={getElementById:el,createElement:(t)=>mk(t+Math.random()),querySelectorAll:(q)=>q==='#floors button'?el('floors').children:[]};global.Image=function(){};
require('../rv_mesh3.js');
global.SJNET=JSON.parse(fs.readFileSync(O+'net.json','utf8'));
global.RV_GET=(u,cb)=>new Promise(r=>{const t=fs.readFileSync(O+u,'utf8');cb&&cb(t.length);r(t)});
const tick=()=>new Promise(r=>setImmediate(r));
(async()=>{require('../rv_app3.js');const R=window.__rv;await tick();await tick();
 for(const k of R.LEV){await R.loadLevel(k);const L=R.buildLevel(k);fs.writeFileSync('/tmp/sj/m3_'+k+'.bin',Buffer.from(L.mesh.data.buffer));const out=[...L.SBD];
  for(const q of L.Q){const hw=q.w/2,y0=q.y-q.h/2,y1=q.y+q.h/2;for(const [a,b,col] of [[-1,0,[0.9,0.15,0.15]],[0,1,[0.15,0.75,0.2]]]){const P=[[q.x+q.rx*hw*a,y0,q.z+q.rz*hw*a],[q.x+q.rx*hw*b,y0,q.z+q.rz*hw*b],[q.x+q.rx*hw*b,y1,q.z+q.rz*hw*b],[q.x+q.rx*hw*a,y1,q.z+q.rz*hw*a]];
   for(const i of [0,1,2,0,2,3])out.push(...P[i],0,0,1,...col,10,0,0)}}
  fs.writeFileSync('/tmp/sj/s3_'+k+'.bin',Buffer.from(new Float32Array(out).buffer))}
 const V=[];const S1=R.LVD['1F'],ex=S1.vert.filter(v=>v[12]&&v[7]<0&&v[10]);const v=ex[3]||ex[0];
 V.push(['1F',v[1]-v[3]*(v[5]/2+6),v[2]-v[4]*(v[5]/2+6),Math.atan2(v[3],-v[4]),'g_exit_'+v[10]]);
 const on=[];for(let i=0;i<R.N.length;i++)if(R.NL[i]===R.LEV.indexOf('1F')&&R.NOUT[i]&&R.ADJ[i].length>=3)on.push(i);const s=on[Math.floor(on.length/3)],nb=R.ADJ[s][0].j;
 V.push(['1F',R.N[s][0],R.N[s][1],Math.atan2(R.N[nb][0]-R.N[s][0],-(R.N[nb][1]-R.N[s][1])),'g_street']);
 const S2=R.LVD['2F'],g=S2.opens.find(o=>o[4]==='南改札')||S2.opens.find(o=>o[4]);const gx=(g[0]+g[2])/2,gz=(g[1]+g[3])/2,nx=-(g[3]-g[1]),nz=(g[2]-g[0]),nl=Math.hypot(nx,nz);
 let bi=-1,bd=1e9;for(let i=0;i<R.N.length;i++){if(R.NL[i]!==R.LEV.indexOf('2F'))continue;const d=Math.hypot(R.N[i][0]-gx,R.N[i][1]-gz);if(d>5&&d<bd){bd=d;bi=i}}
 V.push(['2F',R.N[bi][0],R.N[bi][1],Math.atan2(gx-R.N[bi][0],-(gz-R.N[bi][1])),'f2_gate']);
 const b4=R.N.findIndex((p,i)=>R.NL[i]===0&&i-R.N.findIndex((q,j)=>R.NL[j]===0)===88);V.push(['4F',R.N[b4][0],R.N[b4][1],1.5708,'f4']);
 fs.writeFileSync('/tmp/sj/v3views.txt',V.map(v=>v.join(' ')).join('\n')+'\n');console.log(V)})().catch(e=>console.error('FAIL',e));
