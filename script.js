"use strict";
document.addEventListener("DOMContentLoaded",()=>{
const channel=new BroadcastChannel("portaltab-sync");
const windowid=crypto.randomUUID();
const canvas=document.getElementById("stagecanvas");
const ctx=canvas.getContext("2d");
const edgeleft=document.getElementById("edgeleft");
const edgeright=document.getElementById("edgeright");
const edgetop=document.getElementById("edgetop");
const edgebottom=document.getElementById("edgebottom");
const beacon=document.getElementById("beacon");
const winidel=document.getElementById("winid");
const peerstatus=document.getElementById("peerstatus");
const coordhud=document.getElementById("coordhud");
const velhud=document.getElementById("velhud");
const btnspawn=document.getElementById("btnspawn");
const btngravity=document.getElementById("btngravity");
const btnpause=document.getElementById("btnpause");
const btntwin=document.getElementById("btntwin");
const peers=new Map();
const seenids=new Set();
const particles=[];
const waves=[];
let neighbors={left:null,right:null,top:null,bottom:null};
let gravityon=false;
let paused=false;
let drag={active:false,sx:0,sy:0,cx:0,cy:0};
let pointer={x:-999,y:-999};
let lasttime=performance.now();
const ball={active:true,x:240,y:240,vx:320,vy:190,radius:18,color:"#88c0d0",trail:[]};
winidel.textContent="ID: "+windowid.slice(0,8).toUpperCase();
function resizecanvas(){
canvas.width=window.innerWidth;
canvas.height=window.innerHeight;
if(ball.active){
ball.x=Math.max(ball.radius,Math.min(canvas.width-ball.radius,ball.x));
ball.y=Math.max(ball.radius,Math.min(canvas.height-ball.radius,ball.y));
}
}
function initparticles(){
particles.length=0;
for(let i=0;i<110;i++){
particles.push({
x:Math.random()*window.innerWidth,
y:Math.random()*window.innerHeight,
vx:(Math.random()-0.5)*18,
vy:(Math.random()-0.5)*18,
size:1+Math.random()*1.8,
alpha:0.15+Math.random()*0.4
});
}
}
function spawnwave(x,y,color){
waves.push({x,y,r:8,maxr:95,alpha:0.7,color});
}
function getwindowbounds(){
const chromeoffsety=Math.max(0,window.outerHeight-window.innerHeight);
return{
id:windowid,
x:window.screenX,
y:window.screenY+chromeoffsety,
width:window.innerWidth,
height:window.innerHeight,
timestamp:Date.now()
};
}
function broadcastbounds(){
channel.postMessage({type:"bounds",...getwindowbounds()});
}
function overlap(a1,a2,b1,b2){
return Math.min(a2,b2)-Math.max(a1,b1);
}
function updateneighbors(){
const now=Date.now();
peers.forEach((p,id)=>{
if(now-p.timestamp>1400){
peers.delete(id);
}
});
const my=getwindowbounds();
const tol=120;
const next={left:null,right:null,top:null,bottom:null};
peers.forEach((p)=>{
const vov=overlap(my.y,my.y+my.height,p.y,p.y+p.height);
const hov=overlap(my.x,my.x+my.width,p.x,p.x+p.width);
if(vov>40){
if(Math.abs(p.x-(my.x+my.width))<=tol)next.right=p;
if(Math.abs((p.x+p.width)-my.x)<=tol)next.left=p;
}
if(hov>40){
if(Math.abs(p.y-(my.y+my.height))<=tol)next.bottom=p;
if(Math.abs((p.y+p.height)-my.y)<=tol)next.top=p;
}
});
neighbors=next;
edgeleft.classList.toggle("active",Boolean(neighbors.left));
edgeright.classList.toggle("active",Boolean(neighbors.right));
edgetop.classList.toggle("active",Boolean(neighbors.top));
edgebottom.classList.toggle("active",Boolean(neighbors.bottom));
const linked=Boolean(neighbors.left||neighbors.right||neighbors.top||neighbors.bottom);
beacon.classList.toggle("linked",linked||peers.size>0);
peerstatus.classList.toggle("linked",linked);
if(linked){
const sides=[];
if(neighbors.left)sides.push("L");
if(neighbors.right)sides.push("R");
if(neighbors.top)sides.push("T");
if(neighbors.bottom)sides.push("B");
peerstatus.textContent="PORTAL ["+sides.join("+")+"] · "+peers.size+" PEER";
}else if(peers.size>0){
peerstatus.textContent="DISCOVERED "+peers.size+" PEER (ALIGN WINDOWS)";
}else{
peerstatus.textContent="SOLO // SEARCHING";
}
coordhud.textContent="X:"+Math.round(my.x)+" Y:"+Math.round(my.y);
}
function spawnball(){
ball.active=true;
ball.x=canvas.width*0.5;
ball.y=canvas.height*0.5;
const angle=(Math.random()*Math.PI*2);
const speed=360;
ball.vx=Math.cos(angle)*speed;
ball.vy=Math.sin(angle)*speed;
ball.trail=[];
spawnwave(ball.x,ball.y,"#88c0d0");
}
function sendhandoff(edge,peer){
const my=getwindowbounds();
const handoffid=crypto.randomUUID();
ball.active=false;
ball.trail=[];
channel.postMessage({
type:"handoff",
handoffid,
from:windowid,
to:peer.id,
edge,
screenx:my.x+ball.x,
screeny:my.y+ball.y,
vx:ball.vx,
vy:ball.vy,
radius:ball.radius,
color:ball.color
});
spawnwave(ball.x,ball.y,"#a3be8c");
}
function stepphysics(dt){
if(!ball.active||paused)return;
if(gravityon){
ball.vy+=980*dt;
}
ball.x+=ball.vx*dt;
ball.y+=ball.vy*dt;
ball.trail.push({x:ball.x,y:ball.y});
if(ball.trail.length>18)ball.trail.shift();
const bounce=gravityon?0.88:1;
if(ball.x+ball.radius>=canvas.width&&ball.vx>0){
if(neighbors.right){
sendhandoff("right",neighbors.right);
return;
}
ball.x=canvas.width-ball.radius;
ball.vx=-Math.abs(ball.vx)*bounce;
spawnwave(canvas.width,ball.y,"#88c0d0");
}else if(ball.x-ball.radius<=0&&ball.vx<0){
if(neighbors.left){
sendhandoff("left",neighbors.left);
return;
}
ball.x=ball.radius;
ball.vx=Math.abs(ball.vx)*bounce;
spawnwave(0,ball.y,"#88c0d0");
}
if(ball.y+ball.radius>=canvas.height&&ball.vy>0){
if(neighbors.bottom){
sendhandoff("bottom",neighbors.bottom);
return;
}
ball.y=canvas.height-ball.radius;
ball.vy=-Math.abs(ball.vy)*bounce;
spawnwave(ball.x,canvas.height,"#88c0d0");
}else if(ball.y-ball.radius<=0&&ball.vy<0){
if(neighbors.top){
sendhandoff("top",neighbors.top);
return;
}
ball.y=ball.radius;
ball.vy=Math.abs(ball.vy)*bounce;
spawnwave(ball.x,0,"#88c0d0");
}
const spd=Math.round(Math.hypot(ball.vx,ball.vy));
velhud.textContent="V:"+spd+" PX/S";
}
function stepparticles(dt){
for(let i=0;i<particles.length;i++){
const p=particles[i];
const dx=p.x-pointer.x;
const dy=p.y-pointer.y;
const dist=Math.hypot(dx,dy);
if(dist>0&&dist<110){
const force=(110-dist)/110;
p.vx+=(dx/dist)*force*220*dt;
p.vy+=(dy/dist)*force*220*dt;
}
p.vx*=0.985;
p.vy*=0.985;
p.x+=p.vx*dt;
p.y+=p.vy*dt;
if(p.x<0)p.x=canvas.width;
if(p.x>canvas.width)p.x=0;
if(p.y<0)p.y=canvas.height;
if(p.y>canvas.height)p.y=0;
}
for(let i=waves.length-1;i>=0;i--){
const w=waves[i];
w.r+=220*dt;
w.alpha*=0.92;
if(w.alpha<0.02||w.r>w.maxr)waves.splice(i,1);
}
}
function draw(){
ctx.clearRect(0,0,canvas.width,canvas.height);
for(let i=0;i<particles.length;i++){
const p=particles[i];
ctx.fillStyle="rgba(216,222,233,"+p.alpha.toFixed(2)+")";
ctx.fillRect(p.x,p.y,p.size,p.size);
}
for(let i=0;i<waves.length;i++){
const w=waves[i];
ctx.beginPath();
ctx.arc(w.x,w.y,w.r,0,Math.PI*2);
ctx.strokeStyle=w.color;
ctx.globalAlpha=w.alpha;
ctx.lineWidth=1.5;
ctx.stroke();
}
ctx.globalAlpha=1;
if(ball.active){
for(let i=0;i<ball.trail.length;i++){
const t=ball.trail[i];
const frac=(i+1)/ball.trail.length;
ctx.beginPath();
ctx.arc(t.x,t.y,ball.radius*frac*0.72,0,Math.PI*2);
ctx.fillStyle="rgba(136,192,208,"+(frac*0.22).toFixed(2)+")";
ctx.fill();
}
const grad=ctx.createRadialGradient(ball.x-5,ball.y-5,3,ball.x,ball.y,ball.radius);
grad.addColorStop(0,"#eceff4");
grad.addColorStop(0.55,ball.color);
grad.addColorStop(1,"#4c566a");
ctx.beginPath();
ctx.arc(ball.x,ball.y,ball.radius,0,Math.PI*2);
ctx.fillStyle=grad;
ctx.shadowColor="rgba(136,192,208,0.55)";
ctx.shadowBlur=18;
ctx.fill();
ctx.shadowBlur=0;
}
if(drag.active){
const vx=(drag.sx-drag.cx)*4.2;
const vy=(drag.sy-drag.cy)*4.2;
const spd=Math.round(Math.hypot(vx,vy));
const deg=Math.round(Math.atan2(vy,vx)*(180/Math.PI));
ctx.beginPath();
ctx.moveTo(drag.sx,drag.sy);
ctx.lineTo(drag.cx,drag.cy);
ctx.strokeStyle="#a3be8c";
ctx.lineWidth=2;
ctx.setLineDash([5,5]);
ctx.stroke();
ctx.setLineDash([]);
ctx.beginPath();
ctx.arc(drag.sx,drag.sy,6,0,Math.PI*2);
ctx.fillStyle="#a3be8c";
ctx.fill();
ctx.font='600 11px "Cascadia Code",monospace';
ctx.fillStyle="#eceff4";
ctx.fillText(spd+" PX/S · "+deg+" DEG",drag.cx+12,drag.cy-10);
}
}
function loop(now){
const dt=Math.min(0.05,(now-lasttime)/1000);
lasttime=now;
stepphysics(dt);
stepparticles(dt);
draw();
requestAnimationFrame(loop);
}
channel.addEventListener("message",(e)=>{
const msg=e.data;
if(!msg||msg.id===windowid||msg.from===windowid)return;
if(msg.type==="bounds"){
peers.set(msg.id,msg);
updateneighbors();
return;
}
if(msg.type==="bye"){
peers.delete(msg.id);
updateneighbors();
return;
}
if(msg.type==="handoff"&&msg.to===windowid){
if(seenids.has(msg.handoffid))return;
seenids.add(msg.handoffid);
if(seenids.size>100){
const first=seenids.values().next().value;
seenids.delete(first);
}
const my=getwindowbounds();
ball.active=true;
ball.radius=msg.radius||18;
ball.color=msg.color||"#88c0d0";
ball.vx=msg.vx;
ball.vy=msg.vy;
ball.trail=[];
if(msg.edge==="right"){
ball.x=ball.radius+2;
ball.y=Math.max(ball.radius,Math.min(canvas.height-ball.radius,msg.screeny-my.y));
}else if(msg.edge==="left"){
ball.x=canvas.width-ball.radius-2;
ball.y=Math.max(ball.radius,Math.min(canvas.height-ball.radius,msg.screeny-my.y));
}else if(msg.edge==="bottom"){
ball.y=ball.radius+2;
ball.x=Math.max(ball.radius,Math.min(canvas.width-ball.radius,msg.screenx-my.x));
}else if(msg.edge==="top"){
ball.y=canvas.height-ball.radius-2;
ball.x=Math.max(ball.radius,Math.min(canvas.width-ball.radius,msg.screenx-my.x));
}
spawnwave(ball.x,ball.y,"#a3be8c");
}
});
canvas.addEventListener("pointerdown",(e)=>{
drag={active:true,sx:e.clientX,sy:e.clientY,cx:e.clientX,cy:e.clientY};
});
window.addEventListener("pointermove",(e)=>{
pointer.x=e.clientX;
pointer.y=e.clientY;
if(drag.active){
drag.cx=e.clientX;
drag.cy=e.clientY;
}
});
window.addEventListener("pointerup",(e)=>{
if(!drag.active)return;
const dx=drag.sx-e.clientX;
const dy=drag.sy-e.clientY;
drag.active=false;
ball.active=true;
ball.x=drag.sx;
ball.y=drag.sy;
ball.trail=[];
if(Math.hypot(dx,dy)<8){
const angle=Math.random()*Math.PI*2;
ball.vx=Math.cos(angle)*340;
ball.vy=Math.sin(angle)*340;
}else{
ball.vx=dx*4.2;
ball.vy=dy*4.2;
}
spawnwave(ball.x,ball.y,"#a3be8c");
});
btnspawn.addEventListener("click",spawnball);
btngravity.addEventListener("click",()=>{
gravityon=!gravityon;
btngravity.setAttribute("aria-pressed",String(gravityon));
btngravity.textContent=gravityon?"Earth-G":"Zero-G";
});
btnpause.addEventListener("click",()=>{
paused=!paused;
btnpause.setAttribute("aria-pressed",String(paused));
btnpause.textContent=paused?"Resume":"Pause";
});
btntwin.addEventListener("click",()=>{
const left=window.screenX+window.outerWidth;
const top=window.screenY;
const w=Math.max(420,Math.min(640,window.outerWidth));
const h=Math.max(420,Math.min(700,window.outerHeight));
window.open(location.href,"_blank","width="+w+",height="+h+",left="+left+",top="+top);
});
window.addEventListener("keydown",(e)=>{
const k=e.key.toLowerCase();
if(e.code==="Space"){
e.preventDefault();
spawnball();
}else if(k==="g"){
btngravity.click();
}else if(k==="p"){
btnpause.click();
}else if(k==="o"){
btntwin.click();
}
});
window.addEventListener("resize",()=>{
resizecanvas();
broadcastbounds();
updateneighbors();
});
window.addEventListener("beforeunload",()=>{
channel.postMessage({type:"bye",id:windowid});
channel.close();
});
resizecanvas();
initparticles();
spawnball();
broadcastbounds();
setInterval(()=>{
broadcastbounds();
updateneighbors();
},300);
requestAnimationFrame(loop);
});
