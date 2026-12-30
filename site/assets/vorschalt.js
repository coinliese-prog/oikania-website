/* Ruhige goldene Funken im Hintergrund (Wartung + Countdown) */
(function(){var c=document.querySelector('canvas.funken');if(!c||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
var x=c.getContext('2d'),w,h,d=Math.min(devicePixelRatio||1,2),p=[];
function g(){w=c.width=innerWidth*d;h=c.height=innerHeight*d}g();addEventListener('resize',g);
for(var i=0;i<70;i++)p.push({x:Math.random(),y:Math.random(),r:Math.random()*1.8+.4,v:Math.random()*.00025+.00008,a:Math.random()*6.28});
(function f(){x.clearRect(0,0,w,h);p.forEach(function(q){q.y-=q.v;q.a+=.01;if(q.y<-.02){q.y=1.02;q.x=Math.random()}
x.globalAlpha=.25+.35*Math.abs(Math.sin(q.a));x.fillStyle='#e2b45e';x.beginPath();x.arc(q.x*w,q.y*h,q.r*d,0,6.28);x.fill()});
requestAnimationFrame(f)})()})();
