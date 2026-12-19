"use strict";
document.addEventListener("DOMContentLoaded",()=>{
const channel=new BroadcastChannel("portaltab-sync");
const windowid=crypto.randomUUID();
const ballcolors=["#c84b31","#2c4a6b","#b7791f","#2f6b55","#3b2f2a","#6b4c5c"];
const bumpertypes=["repulsor","attractor","spinner","wall"];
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
const btnbtype=document.getElementById("btnbtype");
const btnclearbumpers=document.getElementById("btnclearbumpers");
const btngravity=document.getElementById("btngravity");
const btnpause=document.getElementById("btnpause");
const btntwin=document.getElementById("btntwin");
const peers=new Map();
const seenids=new Set();
const balls=[];
const bumpers=[];
const waves=[];
let neighbors={left:null,right:null,top:null,bottom:null};
let gravityon=false;
let paused=false;
let placemode=false;
let btypeidx=0;
let crossings=0;
let spinangle=0;
let drag={active:false,sx:0,sy:0,cx:0,cy:0};
let walldraw={active:false,sx:0,sy:0,cx:0,cy:0};
let pointer={x:-999,y:-999};
let lasttime=performance.now();
winidel.textContent="ID: "+windowid.slice(0,8).toUpperCase();
function makeball(x,y,vx,vy,color,radius){
const r=radius||20;
return{x,y,vx,vy,radius:r,mass:r*r,color:color||ballcolors[balls.length%ballcolors.length],trail:[]};
}
function updatebumperhud(){
btnbumper.textContent="Place Bumper ("+bumpers.length+")";
const label=bumpertypes[btypeidx];
btnbtype.textContent="Type: "+label.charAt(0).toUpperCase()+label.slice(1);
btnclearbumpers.textContent="Clear ("+bumpers.length+")";
btnclearbumpers.disabled=bumpers.length===0;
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
const r=14+(balls.length%3)*4;
balls.push(makeball(canvas.width*0.5,canvas.height*0.5,Math.cos(angle)*380,Math.sin(angle)*380,col,r));
spawnwave(canvas.width*0.5,canvas.height*0.5,col);
}
function sendhandoff(index,edge,peer){
const b=balls[index];
const my=getwindowbounds();
const handoffid=crypto.randomUUID();
balls.splice(index,1);
crossings++;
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
const rvx=a.vx-b.vx;
const rvy=a.vy-b.vy;
const velnorm=rvx*nx+rvy*ny;
if(velnorm>0){
const imp=(2*velnorm)/(a.mass+b.mass);
a.vx-=imp*b.mass*nx;
a.vy-=imp*b.mass*ny;
b.vx+=imp*a.mass*nx;
b.vy+=imp*a.mass*ny;
spawnwave((a.x+b.x)*0.5,(a.y+b.y)*0.5,"#1a1917");
}
}
}
}
}
function clampvel(b){
const maxs=840;
const s=Math.hypot(b.vx,b.vy);
if(s>maxs){
const k=maxs/s;
b.vx*=k;
b.vy*=k;
}
}
function collidewall(b,w){
const abx=w.x2-w.x1;
const aby=w.y2-w.y1;
const len2=abx*abx+aby*aby;
if(len2<4)return;
let t=((b.x-w.x1)*abx+(b.y-w.y1)*aby)/len2;
t=Math.max(0,Math.min(1,t));
const cx=w.x1+t*abx;
const cy=w.y1+t*aby;
const dx=b.x-cx;
const dy=b.y-cy;
const dist=Math.hypot(dx,dy);
const min=b.radius+3;
if(dist>0&&dist<min){
const nx=dx/dist;
const ny=dy/dist;
b.x=cx+nx*min;
b.y=cy+ny*min;
const dot=b.vx*nx+b.vy*ny;
if(dot<0){
const rest=gravityon?0.84:1;
b.vx=(b.vx-2*dot*nx)*rest;
b.vy=(b.vy-2*dot*ny)*rest;
clampvel(b);
spawnwave(cx,cy,"#1a1917");
}
}
}
function applybumpers(b,dt){
for(let i=0;i<bumpers.length;i++){
const bm=bumpers[i];
if(bm.type==="wall"){
collidewall(b,bm);
continue;
}
const dx=b.x-bm.x;
const dy=b.y-bm.y;
const dist=Math.hypot(dx,dy);
if(bm.type==="attractor"){
if(dist>bm.r+b.radius+6&&dist<210){
const nx=-dx/dist;
const ny=-dy/dist;
const pull=(1-dist/210)*300;
b.vx+=nx*pull*dt;
b.vy+=ny*pull*dt;
clampvel(b);
}
if(dist>0&&dist<bm.r+b.radius){
const nx=dx/dist;
const ny=dy/dist;
b.x=bm.x+nx*(bm.r+b.radius);
b.y=bm.y+ny*(bm.r+b.radius);
const dot=b.vx*nx+b.vy*ny;
if(dot<0){
const rest=gravityon?0.72:0.88;
b.vx=(b.vx-2*dot*nx)*rest;
b.vy=(b.vy-2*dot*ny)*rest;
clampvel(b);
spawnwave(bm.x,bm.y,"#2c4a6b");
}
}
continue;
}
if(dist>0&&dist<bm.r+b.radius){
const nx=dx/dist;
const ny=dy/dist;
b.x=bm.x+nx*(bm.r+b.radius);
b.y=bm.y+ny*(bm.r+b.radius);
const dot=b.vx*nx+b.vy*ny;
if(dot<0){
const spd=Math.hypot(b.vx,b.vy);
const boost=spd<580?(bm.type==="spinner"?1.06:1.05):0.96;
b.vx=(b.vx-2*dot*nx)*boost;
b.vy=(b.vy-2*dot*ny)*boost;
if(bm.type==="spinner"&&spd<640){
b.vx+=-ny*85;
b.vy+=nx*85;
}
clampvel(b);
spawnwave(bm.x,bm.y,bm.type==="spinner"?"#b7791f":"#c84b31");
}
}
}
}
function stepphysics(dt){
if(paused)return;
spinangle+=dt*2.4;
const substeps=2;
const sdt=dt/substeps;
const bounce=gravityon?0.84:1;
for(let s=0;s<substeps;s++){
for(let i=balls.length-1;i>=0;i--){
const b=balls[i];
if(gravityon){
b.vy+=980*sdt;
}
b.x+=b.vx*sdt;
b.y+=b.vy*sdt;
if(s===0){
b.trail.push({x:b.x,y:b.y});
if(b.trail.length>14)b.trail.shift();
}
applybumpers(b,sdt);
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
if(gravityon&&Math.abs(b.vy)<28)b.vy=0;
if(gravityon&&Math.abs(b.vx)>1)b.vx*=0.992;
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
}
for(let i=waves.length-1;i>=0;i--){
const w=waves[i];
w.r+=220*dt;
w.alpha*=0.92;
if(w.alpha<0.02||w.r>w.maxr)waves.splice(i,1);
}
const spd=balls.length?Math.round(Math.hypot(balls[0].vx,balls[0].vy)):0;
ballhud.textContent="BALLS:"+balls.length+" · V:"+spd+" · XING:"+crossings;
}
function warpnode(px,py){
let ox=0;
let oy=0;
const sources=[];
if(pointer.x>0&&pointer.y>0)sources.push({x:pointer.x,y:pointer.y,strength:14});
for(let i=0;i<balls.length;i++){
sources.push({x:balls[i].x,y:balls[i].y,strength:20});
}
for(let i=0;i<bumpers.length;i++){
const bm=bumpers[i];
if(bm.type==="wall"){
sources.push({x:(bm.x1+bm.x2)*0.5,y:(bm.y1+bm.y2)*0.5,strength:16});
}else{
sources.push({x:bm.x,y:bm.y,strength:bm.type==="attractor"?-22:22});
}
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
if(neighbors.bottom){
const pull=Math.max(0,1-(canvas.height-b.y)/150)*24;
ctx.beginPath();
ctx.moveTo(0,canvas.height-2);
ctx.quadraticCurveTo(b.x,canvas.height-2-pull,canvas.width,canvas.height-2);
ctx.strokeStyle="rgba(200,75,49,0.75)";
ctx.stroke();
}
if(neighbors.top){
const pull=Math.max(0,1-b.y/150)*24;
ctx.beginPath();
ctx.moveTo(0,2);
ctx.quadraticCurveTo(b.x,2+pull,canvas.width,2);
ctx.strokeStyle="rgba(200,75,49,0.75)";
ctx.stroke();
}
}
function drawbumpers(){
for(let i=0;i<bumpers.length;i++){
const bm=bumpers[i];
if(bm.type==="wall"){
ctx.beginPath();
ctx.moveTo(bm.x1,bm.y1);
ctx.lineTo(bm.x2,bm.y2);
ctx.strokeStyle="#1a1917";
ctx.lineWidth=6;
ctx.lineCap="round";
ctx.stroke();
ctx.beginPath();
ctx.arc(bm.x1,bm.y1,4,0,Math.PI*2);
ctx.arc(bm.x2,bm.y2,4,0,Math.PI*2);
ctx.fillStyle="#c84b31";
ctx.fill();
continue;
}
if(bm.type==="attractor"){
ctx.beginPath();
ctx.arc(bm.x,bm.y,bm.r+14,0,Math.PI*2);
ctx.strokeStyle="rgba(44,74,107,0.28)";
ctx.setLineDash([4,4]);
ctx.lineWidth=1.5;
ctx.stroke();
ctx.setLineDash([]);
ctx.beginPath();
ctx.arc(bm.x,bm.y,bm.r,0,Math.PI*2);
ctx.fillStyle="rgba(44,74,107,0.12)";
ctx.fill();
ctx.strokeStyle="#2c4a6b";
ctx.lineWidth=2;
ctx.stroke();
continue;
}
if(bm.type==="spinner"){
ctx.beginPath();
ctx.arc(bm.x,bm.y,bm.r,0,Math.PI*2);
ctx.fillStyle="rgba(183,121,31,0.12)";
ctx.fill();
ctx.strokeStyle="#b7791f";
ctx.lineWidth=1.5;
ctx.stroke();
ctx.save();
ctx.translate(bm.x,bm.y);
ctx.rotate(spinangle);
ctx.beginPath();
ctx.moveTo(-bm.r,0);
ctx.lineTo(bm.r,0);
ctx.moveTo(0,-bm.r);
ctx.lineTo(0,bm.r);
ctx.strokeStyle="#1a1917";
ctx.lineWidth=2.5;
ctx.stroke();
ctx.restore();
continue;
}
ctx.beginPath();
ctx.arc(bm.x,bm.y,bm.r,0,Math.PI*2);
ctx.fillStyle="rgba(200,75,49,0.1)";
ctx.fill();
ctx.lineWidth=1.8;
ctx.strokeStyle="#c84b31";
ctx.stroke();
ctx.beginPath();
ctx.arc(bm.x,bm.y,bm.r*0.42,0,Math.PI*2);
ctx.strokeStyle="#1a1917";
ctx.stroke();
}
if(walldraw.active){
ctx.beginPath();
ctx.moveTo(walldraw.sx,walldraw.sy);
ctx.lineTo(walldraw.cx,walldraw.cy);
ctx.strokeStyle="#c84b31";
ctx.lineWidth=4;
ctx.setLineDash([6,5]);
ctx.stroke();
ctx.setLineDash([]);
}
}
function draw(){
ctx.clearRect(0,0,canvas.width,canvas.height);
drawsilkmesh();
drawmembranes();
drawbumpers();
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
crossings++;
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
if(placemode){
const curtype=bumpertypes[btypeidx];
if(curtype==="wall"){
walldraw={active:true,sx:e.clientX,sy:e.clientY,cx:e.clientX,cy:e.clientY};
return;
}
for(let i=bumpers.length-1;i>=0;i--){
const bm=bumpers[i];
if(bm.type!=="wall"&&Math.hypot(e.clientX-bm.x,e.clientY-bm.y)<=bm.r+8){
bumpers.splice(i,1);
updatebumperhud();
return;
}
}
if(bumpers.length<8){
bumpers.push({type:curtype,x:e.clientX,y:e.clientY,r:30});
spawnwave(e.clientX,e.clientY,"#c84b31");
updatebumperhud();
}
return;
}
drag={active:true,sx:e.clientX,sy:e.clientY,cx:e.clientX,cy:e.clientY};
});
window.addEventListener("pointermove",(e)=>{
pointer.x=e.clientX;
pointer.y=e.clientY;
if(walldraw.active){
walldraw.cx=e.clientX;
walldraw.cy=e.clientY;
}
if(drag.active){
drag.cx=e.clientX;
drag.cy=e.clientY;
}
});
window.addEventListener("pointerup",(e)=>{
if(walldraw.active){
walldraw.active=false;
if(Math.hypot(e.clientX-walldraw.sx,e.clientY-walldraw.sy)>18&&bumpers.length<8){
bumpers.push({type:"wall",x1:walldraw.sx,y1:walldraw.sy,x2:e.clientX,y2:e.clientY});
updatebumperhud();
}
return;
}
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
placemode=!placemode;
btnbumper.setAttribute("aria-pressed",String(placemode));
});
btnbtype.addEventListener("click",()=>{
btypeidx=(btypeidx+1)%bumpertypes.length;
if(!placemode){
placemode=true;
btnbumper.setAttribute("aria-pressed","true");
}
updatebumperhud();
});
btnclearbumpers.addEventListener("click",()=>{
bumpers.length=0;
updatebumperhud();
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
}else if(k==="b"){
btnbtype.click();
}else if(k==="c"){
bumpers.length=0;
updatebumperhud();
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
updatebumperhud();
broadcastbounds();
setInterval(()=>{
broadcastbounds();
updateneighbors();
},300);
requestAnimationFrame(loop);
});
