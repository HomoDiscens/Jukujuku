// v2 앱을 가짜 브라우저로 돌려 보기
const fs=require('fs'),O='/home/claude/shinjuku/out3/';let raf=null;const els={};let T=1000;
const ctx2d=new Proxy({},{get:(t,k)=>k==='measureText'?(s=>({width:String(s).length*18})):k==='createLinearGradient'?(()=>({addColorStop(){}})):(k in t?t[k]:(()=>{})),set:(t,k,v)=>{t[k]=v;return true}});
const glc={getShaderPrecisionFormat:()=>({precision:23}),getShaderParameter:()=>true,getProgramParameter:(p,k)=>k==='AU'?2:k==='AA'?1:true,ACTIVE_UNIFORMS:'AU',ACTIVE_ATTRIBUTES:'AA',
 getActiveUniform:(p,i)=>({name:['uVP','uEye'][i]}),getActiveAttrib:()=>({name:'aP'}),getUniformLocation:()=>({}),getAttribLocation:()=>0,createShader:()=>({}),createProgram:()=>({}),createBuffer:()=>({}),createTexture:()=>({})};
let draws=0,bytes=0;const gl=new Proxy(glc,{get:(t,k)=>k in t?t[k]:(k==='drawArrays'?(()=>{draws++}):k==='bufferData'?((a,d)=>{bytes+=d.byteLength||0}):(()=>{}))});
function mk(id){const e={id,value:'',style:{},textContent:'',clientWidth:390,clientHeight:780,width:0,height:0,listeners:{},children:[],dataset:{},className:'',
 addEventListener(t,f){(this.listeners[t]=this.listeners[t]||[]).push(f)},setPointerCapture(){},setAttribute(){},getBoundingClientRect:()=>({left:0,top:0,width:390,height:780}),
 appendChild(c){this.children.push(c);return c},set innerHTML(v){this.children=[]},get innerHTML(){return ''},getContext:(k)=>k==='2d'?ctx2d:gl};return e}
function el(id){return els[id]||(els[id]=mk(id))}
global.window=global;global.innerWidth=390;global.innerHeight=780;global.devicePixelRatio=3;global.location={search:'',hash:''};global.history={replaceState(a,b,h){location.hash=h}};
global.addEventListener=()=>{};global.requestAnimationFrame=f=>{raf=f};global.performance={now:()=>T};global.setTimeout=(f)=>{setImmediate(f)};
global.document={getElementById:el,createElement:(t)=>mk(t+Math.random()),querySelectorAll:(q)=>q==='#floors button'?el('floors').children:q==='#dcat button'?el('dcat').children:[]};global.Image=function(){};
require('../rv_mesh3.js');
global.SJNET=JSON.parse(fs.readFileSync(O+'net.json','utf8'));
global.RV_GET=(u,cb)=>new Promise(r=>{const t=fs.readFileSync(O+u,'utf8');cb&&cb(t.length);r(t)});
const tick=()=>new Promise(r=>setImmediate(r));
(async()=>{
 let t0=Date.now();require('../rv_app3.js');const R=window.__rv;await tick();await tick();
 const run=n=>{for(let i=0;i<n;i++){T+=16;const f=raf;raf=null;f&&f(T)}};run(3);
 console.log('boot ms',Date.now()-t0,'start',els.nid.textContent,els.zko.textContent,'/',els.zjp.textContent,'draws',draws,'GPU MB',(bytes/1e6).toFixed(1));
 console.log('floors',els.floors.children.map(b=>b.textContent+(b.className?'*':'')).join(' '));
 // 모든 층 단추를 차례로 눌러 보기
 for(const b of els.floors.children){b.onclick();await tick();await tick();run(3);console.log(' ->',b.dataset.k,els.nid.textContent,els.zko.textContent,'/',els.zjp.textContent,'out',R.NOUT[R.st.cur],'xbtn',els.xbtns.children.length)}
 // 층 연결 하나씩 타 보기(각 종류)
 for(const t of [6,5,4,1]){const c=R.CROSS.find(x=>x.t===t);if(!c)continue;R.go(c.a);await tick();await tick();run(2);const btn=els.xbtns.children[0];
  const before=els.nid.textContent;if(btn){btn.onclick();run(200);await tick();await tick();run(5)}console.log(' cross t'+t,before,'->',els.nid.textContent,els.zjp.textContent,'fade',els.fade.style.opacity)}
 // 길찾기: 출구 목록 → 첫 목적지 → 따라가기
 R.go(require('fs').existsSync('/x')?0:R.N.findIndex((p,i)=>R.NL[i]===4)+1235);await tick();await tick();run(2);
 els.rbtn.listeners.click[0]();console.log('dest list',els.dlist.children.slice(0,4).map(b=>b.textContent));
 els.dlist.children[2].onclick();run(2);console.log('route',els.rtext.textContent);
 els.rgo.listeners.click[0]();for(let k=0;k<400&&R.st.follow;k++){run(40);await tick();await tick()}
 console.log('after follow',els.nid.textContent,els.zjp.textContent,'|',els.rtext.textContent);
 // 다른 층 목적지(화장실 B2 검색)
 els.rbtn.listeners.click[0]();els.dq.value='B2';els.dq.listeners.input[0]();const pick=els.dlist.children.find(b=>/화장실/.test(b.textContent))||els.dlist.children[0];console.log('pick',pick.textContent);pick.onclick();run(2);console.log('route2',els.rtext.textContent);
 els.rgo.listeners.click[0]();for(let k=0;k<600&&R.st.follow;k++){run(40);await tick();await tick()}
 console.log('after follow2',els.nid.textContent,els.zjp.textContent,'|',els.rtext.textContent);
 for(let k=0;k<30;k++){R.go(Math.floor(Math.random()*R.N.length));await tick();await tick();run(2)}
 console.log('built levels',Object.keys(R.LS).join(','),'draws',draws,'GPU MB',(bytes/1e6).toFixed(1),'ok');
})().catch(e=>{console.error('FAIL',e)});
