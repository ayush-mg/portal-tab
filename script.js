"use strict";
document.addEventListener("DOMContentLoaded",()=>{
const channel=new BroadcastChannel("portaltab-sync");
const windowid=crypto.randomUUID();
const ballcolors=["#c84b31","#2c4a6b","#b7791f","#2f6b55","#3b2f2a","#6b4c5c"];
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
const ballhud=document.getElementById("ballhud");
const btnspawn=document.getElementById("btnspawn");
const btnaddball=document.getElementById("btnaddball");
const btnbumper=document.getElementById("btnbumper");
const btngravity=document.getElementById("btngravity");
const btnpause=document.getElementById("btnpause");
const btntwin=document.getElementById("btntwin");
const peers=new Map();
const seenids=new Set();
const balls=[];
const waves=[];
let neighbors={left:null,right:null,top:null,bottom:null};
let gravityon=false;
let paused=false;
let bumperon=false;
let drag={active:false,sx:0,sy:0,cx:0,cy:0};
let pointer={x:-999,y:-999};
let lasttime=performance.now();
winidel.textContent="ID: "+windowid.slice(0,8).toUpperCase();
function makeball(x,y,vx,vy,color,radius){
return{x,y,vx,vy,radius:radius||20,color:color||ballcolors[balls.length%ballcolors.length],trail:[]};
}
function resizecanvas(){
canvas.width=window.innerWidth;
canvas.height=window.innerHeight;
for(let i=0;i<balls.length;i++){
const b=balls[i];
b.x=Math.max(b.radius,Math.min(canvas.width-b.radius,b.x));
b.y=Math.max(b.radius,Math.min(canvas.height-b.radius,b.y));
}
}
function spawnwave(x,y,color){
waves.push({x,y,r:10,maxr:110,alpha:0.55,color});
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
peerstatus.textContent="SOLO · SEARCHING";
}
coordhud.textContent="X:"+Math.round(my.x)+" Y:"+Math.round(my.y);
}
function resetballs(){
balls.length=0;
const angle=Math.random()*Math.PI*2;
balls.push(makeball(canvas.width*0.5,canvas.height*0.5,Math.cos(angle)*350,Math.sin(angle)*350,"#c84b31",20));
spawnwave(canvas.width*0.5,canvas.height*0.5,"#c84b31");
}
function addball(){
if(balls.length>=6)return;
const angle=Math.random()*Math.PI*2;
const col=ballcolors[balls.length%ballcolors.length];
balls.push(makeball(canvas.width*0.5,canvas.height*0.5,Math.cos(angle)*380,Math.sin(angle)*380,col,18));
spawnwave(canvas.width*0.5,canvas.height*0.5,col);
}
function sendhandoff(index,edge,peer){
const b=balls[index];
const my=getwindowbounds();
const handoffid=crypto.randomUUID();
balls.splice(index,1);
channel.postMessage({
type:"handoff",
handoffid,
from:windowid,
to:peer.id,
edge,
screenx:my.x+b.x,
screeny:my.y+b.y,
vx:b.vx,
vy:b.vy,
radius:b.radius,
color:b.color
});
spawnwave(b.x,b.y,"#2c4a6b");
}
function resolvecollisions(){
for(let i=0;i<balls.length;i++){
for(let j=i+1;j<balls.length;j++){
const a=balls[i];
const b=balls[j];
const dx=b.x-a.x;
const dy=b.y-a.y;
const dist=Math.hypot(dx,dy);
const min=a.radius+b.radius;
if(dist>0&&dist<min){
const nx=dx/dist;
const ny=dy/dist;
const push=(min-dist)*0.5;
a.x-=nx*push;
a.y-=ny*push;
b.x+=nx*push;
b.y+=ny*push;
const dvx=a.vx-b.vx;
const dvy=a.vy-b.vy;
const dot=dvx*nx+dvy*ny;
if(dot>0){
a.vx-=dot*nx;
a.vy-=dot*ny;
b.vx+=dot*nx;
b.vy+=dot*ny;
spawnwave((a.x+b.x)*0.5,(a.y+b.y)*0.5,"#1a1917");
}
}
}
}
}
function stepphysics(dt){
if(paused)return;
const bounce=gravityon?0.88:1;
const bx=canvas.width*0.5;
const by=canvas.height*0.5;
const br=36;
for(let i=balls.length-1;i>=0;i--){
const b=balls[i];
if(gravityon){
b.vy+=980*dt;
}
b.x+=b.vx*dt;
b.y+=b.vy*dt;
b.trail.push({x:b.x,y:b.y});
if(b.trail.length>14)b.trail.shift();
if(bumperon){
const dx=b.x-bx;
const dy=b.y-by;
const dist=Math.hypot(dx,dy);
if(dist>0&&dist<br+b.radius){
const nx=dx/dist;
const ny=dy/dist;
b.x=bx+nx*(br+b.radius+1);
b.y=by+ny*(br+b.radius+1);
const dot=b.vx*nx+b.vy*ny;
if(dot<0){
b.vx=(b.vx-2*dot*nx)*1.08;
b.vy=(b.vy-2*dot*ny)*1.08;
spawnwave(bx,by,"#c84b31");
}
}
}
if(b.x+b.radius>=canvas.width&&b.vx>0){
if(neighbors.right){
sendhandoff(i,"right",neighbors.right);
continue;
}
b.x=canvas.width-b.radius;
b.vx=-Math.abs(b.vx)*bounce;
spawnwave(canvas.width,b.y,b.color);
}else if(b.x-b.radius<=0&&b.vx<0){
if(neighbors.left){
sendhandoff(i,"left",neighbors.left);
continue;
}
b.x=b.radius;
b.vx=Math.abs(b.vx)*bounce;
spawnwave(0,b.y,b.color);
}
if(b.y+b.radius>=canvas.height&&b.vy>0){
if(neighbors.bottom){
sendhandoff(i,"bottom",neighbors.bottom);
continue;
}
b.y=canvas.height-b.radius;
b.vy=-Math.abs(b.vy)*bounce;
spawnwave(b.x,canvas.height,b.color);
}else if(b.y-b.radius<=0&&b.vy<0){
if(neighbors.top){
sendhandoff(i,"top",neighbors.top);
continue;
}
b.y=b.radius;
b.vy=Math.abs(b.vy)*bounce;
spawnwave(b.x,0,b.color);
}
}
resolvecollisions();
for(let i=waves.length-1;i>=0;i--){
const w=waves[i];
w.r+=220*dt;
w.alpha*=0.92;
if(w.alpha<0.02||w.r>w.maxr)waves.splice(i,1);
}
const spd=balls.length?Math.round(Math.hypot(balls[0].vx,balls[0].vy)):0;
ballhud.textContent="BALLS:"+balls.length+" · V:"+spd;
}
function warpnode(px,py){
let ox=0;
let oy=0;
const sources=[];
if(pointer.x>0&&pointer.y>0)sources.push({x:pointer.x,y:pointer.y,strength:16});
for(let i=0;i<balls.length;i++){
sources.push({x:balls[i].x,y:balls[i].y,strength:22});
}
for(let i=0;i<sources.length;i++){
const s=sources[i];
const dx=px-s.x;
const dy=py-s.y;
const d=Math.hypot(dx,dy);
if(d>1&&d<160){
const pull=(1-d/160)*s.strength;
ox+=(dx/d)*pull;
oy+=(dy/d)*pull;
}
}
return{x:px+ox,y:py+oy};
}
function drawsilkmesh(){
const step=46;
const cols=Math.ceil(canvas.width/step)+1;
const rows=Math.ceil(canvas.height/step)+1;
ctx.strokeStyle="rgba(26,25,23,0.085)";
ctx.lineWidth=1;
for(let r=0;r<rows;r++){
ctx.beginPath();
for(let c=0;c<cols;c++){
const p=warpnode(c*step,r*step);
if(c===0)ctx.moveTo(p.x,p.y);
else ctx.lineTo(p.x,p.y);
}
ctx.stroke();
}
for(let c=0;c<cols;c++){
ctx.beginPath();
for(let r=0;r<rows;r++){
const p=warpnode(c*step,r*step);
if(r===0)ctx.moveTo(p.x,p.y);
else ctx.lineTo(p.x,p.y);
}
ctx.stroke();
}
}
function drawmembranes(){
if(!balls.length)return;
const b=balls[0];
ctx.lineWidth=2.5;
if(neighbors.right){
const pull=Math.max(0,1-(canvas.width-b.x)/150)*24;
ctx.beginPath();
ctx.moveTo(canvas.width-2,0);
ctx.quadraticCurveTo(canvas.width-2-pull,b.y,canvas.width-2,canvas.height);
ctx.strokeStyle="rgba(44,74,107,0.75)";
ctx.stroke();
}
if(neighbors.left){
const pull=Math.max(0,1-b.x/150)*24;
ctx.beginPath();
ctx.moveTo(2,0);
ctx.quadraticCurveTo(2+pull,b.y,2,canvas.height);
ctx.strokeStyle="rgba(44,74,107,0.75)";
ctx.stroke();
}
}
function draw(){
ctx.clearRect(0,0,canvas.width,canvas.height);
drawsilkmesh();
drawmembranes();
if(bumperon){
const bx=canvas.width*0.5;
const by=canvas.height*0.5;
ctx.beginPath();
ctx.arc(bx,by,36,0,Math.PI*2);
ctx.fillStyle="rgba(200,75,49,0.08)";
ctx.fill();
ctx.lineWidth=1.5;
ctx.strokeStyle="#c84b31";
ctx.stroke();
ctx.beginPath();
ctx.arc(bx,by,14,0,Math.PI*2);
ctx.strokeStyle="#1a1917";
ctx.stroke();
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
for(let j=0;j<balls.length;j++){
const b=balls[j];
for(let i=0;i<b.trail.length;i++){
const t=b.trail[i];
const frac=(i+1)/b.trail.length;
ctx.beginPath();
ctx.arc(t.x,t.y,b.radius*frac*0.5,0,Math.PI*2);
ctx.fillStyle=b.color;
ctx.globalAlpha=frac*0.14;
ctx.fill();
}
ctx.globalAlpha=1;
ctx.beginPath();
ctx.arc(b.x+4,b.y+6,b.radius*0.96,0,Math.PI*2);
ctx.fillStyle="rgba(26,25,23,0.14)";
ctx.fill();
const grad=ctx.createRadialGradient(b.x-b.radius*0.32,b.y-b.radius*0.32,b.radius*0.1,b.x,b.y,b.radius);
grad.addColorStop(0,"#faf8f4");
grad.addColorStop(0.45,b.color);
grad.addColorStop(1,"#1a1917");
ctx.beginPath();
ctx.arc(b.x,b.y,b.radius,0,Math.PI*2);
ctx.fillStyle=grad;
ctx.fill();
}
if(drag.active){
const vx=(drag.sx-drag.cx)*4.2;
const vy=(drag.sy-drag.cy)*4.2;
const spd=Math.round(Math.hypot(vx,vy));
const deg=Math.round(Math.atan2(vy,vx)*(180/Math.PI));
ctx.beginPath();
ctx.moveTo(drag.sx,drag.sy);
ctx.lineTo(drag.cx,drag.cy);
ctx.strokeStyle="#1a1917";
ctx.lineWidth=1.5;
ctx.setLineDash([5,4]);
ctx.stroke();
ctx.setLineDash([]);
ctx.beginPath();
ctx.arc(drag.sx,drag.sy,5,0,Math.PI*2);
ctx.fillStyle="#c84b31";
ctx.fill();
ctx.font='600 11px "Cascadia Code",monospace';
ctx.fillStyle="#1a1917";
ctx.fillText(spd+" PX/S · "+deg+" DEG",drag.cx+12,drag.cy-10);
}
}
function loop(now){
const dt=Math.min(0.05,(now-lasttime)/1000);
lasttime=now;
stepphysics(dt);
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
if(seenids.size>120){
const first=seenids.values().next().value;
seenids.delete(first);
}
const my=getwindowbounds();
const rad=msg.radius||20;
let lx=canvas.width*0.5;
let ly=canvas.height*0.5;
if(msg.edge==="right"){
lx=rad+2;
ly=Math.max(rad,Math.min(canvas.height-rad,msg.screeny-my.y));
}else if(msg.edge==="left"){
lx=canvas.width-rad-2;
ly=Math.max(rad,Math.min(canvas.height-rad,msg.screeny-my.y));
}else if(msg.edge==="bottom"){
ly=rad+2;
lx=Math.max(rad,Math.min(canvas.width-rad,msg.screenx-my.x));
}else if(msg.edge==="top"){
ly=canvas.height-rad-2;
lx=Math.max(rad,Math.min(canvas.width-rad,msg.screenx-my.x));
}
balls.push(makeball(lx,ly,msg.vx,msg.vy,msg.color,rad));
spawnwave(lx,ly,"#2c4a6b");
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
let vx=0;
let vy=0;
if(Math.hypot(dx,dy)<8){
const angle=Math.random()*Math.PI*2;
vx=Math.cos(angle)*350;
vy=Math.sin(angle)*350;
}else{
vx=dx*4.2;
vy=dy*4.2;
}
if(balls.length===0){
balls.push(makeball(drag.sx,drag.sy,vx,vy,"#c84b31",20));
}else{
balls[0].x=drag.sx;
balls[0].y=drag.sy;
balls[0].vx=vx;
balls[0].vy=vy;
balls[0].trail=[];
}
spawnwave(drag.sx,drag.sy,"#c84b31");
});
btnspawn.addEventListener("click",resetballs);
btnaddball.addEventListener("click",addball);
btnbumper.addEventListener("click",()=>{
bumperon=!bumperon;
btnbumper.setAttribute("aria-pressed",String(bumperon));
});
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
resetballs();
}else if(k==="a"){
addball();
}else if(k==="x"){
btnbumper.click();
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
resetballs();
broadcastbounds();
setInterval(()=>{
broadcastbounds();
updateneighbors();
},300);
requestAnimationFrame(loop);
});
