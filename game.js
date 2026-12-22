'use strict';const c=document.querySelector('#map'),g=c.getContext('2d'),hud=document.querySelector('#hud'),status=document.querySelector('#status'),controls=document.querySelector('#controls');const N=[{x:85,y:90,k:'wood',r:48},{x:300,y:85,k:'gold',r:38},{x:95,y:480,k:'food',r:40},{x:390,y:490,k:'wood',r:48},{x:810,y:490,k:'gold',r:39},{x:865,y:225,k:'wood',r:37},{x:685,y:525,k:'food',r:36}];const BALANCE={firstRaid:180,raidInterval:90,firstSpawn:60,spawnInterval:40,maxEnemy:8,raidSize:3,enemyDamage:.8,enemyTowerDamage:9};
const BS={house:[50,0,220,48,42,5],barracks:[100,0,400,70,55,8],temple:[100,50,350,65,60,9],tower:[80,50,320,34,66,8],town:[0,0,1000,100,75,1]},US={villager:[50,0,0,0,60,6,25,62,4],hoplite:[60,0,40,0,125,17,28,70,5],archer:[0,40,40,0,65,10,125,65,5],minotaur:[100,0,0,10,260,35,30,58,7],cavalry:[75,0,45,0,155,21,28,100,6],ballista:[0,100,60,0,95,20,170,42,8],chimera:[150,0,0,25,320,44,33,95,10],parker:[0,0,0,0,65,0,0,130,0]};
const AGES=[
  {name:'Archaic Age',cost:[0,0,0,0],time:0,unlock:'Basic economy, infantry and myth units'},
  {name:'Classical Age',cost:[150,0,60,0],time:8,unlock:'Hippikon and Better tools'},
  {name:'Heroic Age',cost:[200,0,100,0],time:12,unlock:'Petrobolos and Tempered arms'},
  {name:'Mythic Age',cost:[240,0,120,15],time:16,unlock:'Chimera and Stonework'}
];
const TECHNOLOGIES={
  tools:{name:'Better tools',age:1,cost:[0,65,35,0],time:8,effect:'+25% gathering rate'},
  arms:{name:'Tempered arms',age:2,cost:[80,0,60,0],time:10,effect:'+20% military damage'},
  stone:{name:'Stonework',age:3,cost:[0,100,75,0],time:12,effect:'+25% building health and tower damage'}
};
const UNIT_AGE={cavalry:1,ballista:2,chimera:3};
const UNIT_BUILDING={villager:'town',hoplite:'barracks',archer:'barracks',minotaur:'temple',cavalry:'barracks',ballista:'barracks',chimera:'temple'};
const UNIT_NAMES={villager:'Villager',hoplite:'Hoplite',archer:'Toxotes',minotaur:'Minotaur',cavalry:'Hippikon',ballista:'Petrobolos',chimera:'Chimera',parker:'Parker'};
const trainable=Object.keys(US).filter(k=>k!=='parker');
const combatant=u=>u.k!=='villager'&&u.k!=='parker';
const ranged=k=>k==='archer'||k==='ballista';
const large=k=>k==='minotaur'||k==='chimera'||k==='cavalry'||k==='ballista';
const resources=['food','wood','gold','favor'];
const costText=a=>a.map((v,i)=>v?v+' '+resources[i]:'').filter(Boolean).join(' · ');
const GODS={
  zeus:{name:'Zeus',passive:'Temples produce 15% more favor',power:'storm',symbol:'⚡'},
  poseidon:{name:'Poseidon',passive:'Hippikons move 15% faster',power:'tide',symbol:'♆'},
  hades:{name:'Hades',passive:'Buildings have 10% more health',power:'haven',symbol:'◆'}
};
const POWERS={
  storm:{name:'Thunder Circle',cost:12,cooldown:45,age:0,radius:85,description:'55 damage to nearby enemies; 30 to buildings',color:'#ffe889'},
  tide:{name:'Tidal Rally',cost:12,cooldown:45,age:0,radius:100,description:'Allies move 35% faster and deal 25% more damage for 12s',color:'#8be7ed'},
  haven:{name:'Underworld Haven',cost:12,cooldown:45,age:0,radius:100,description:'Restore up to 45 health to allies and 90 to buildings',color:'#d9afff'},
  harvest:{name:'Sacred Harvest',cost:10,cooldown:55,age:1,description:'Gain 70 food, 50 wood and 30 gold',color:'#d2eca3'}
};
let patron=null,powerAim=null,powerCooldowns={},effects=[];
let ageIndex=0,research=null,completed=new Set(),activePanel='choose';
// Grid-based shroud, explored-memory and current line-of-sight.
const CELL=20,COLS=Math.ceil(900/CELL),ROWS=Math.ceil(590/CELL);
let seen=new Uint8Array(COLS*ROWS),visible=new Uint8Array(COLS*ROWS),rememberedBuildings=new Map(),exploredPercent=0,nextVision=0;
const VISION={villager:110,hoplite:145,archer:175,minotaur:150,cavalry:180,ballista:190,chimera:175,parker:200,town:265,tower:210,house:95,barracks:125,temple:125};
let treasures=[],enemyResources=[0,0,0,0],enemyQueue=null,enemySpent=0;
const TREASURES=[
  {x:525,y:80,loot:[0,40,0,0],label:'40 wood'},
  {x:540,y:530,loot:[0,0,35,0],label:'35 gold'},
  {x:865,y:90,loot:[0,0,0,5],label:'5 favor'}
];
function cellIndex(p){return Math.max(0,Math.min(ROWS-1,Math.floor(p.y/CELL)))*COLS+Math.max(0,Math.min(COLS-1,Math.floor(p.x/CELL)))}
function canSee(p){return !!p&&visible[cellIndex(p)]===1}
function wasSeen(p){return !!p&&seen[cellIndex(p)]===1}
function reveal(o,r){
  const minX=Math.max(0,Math.floor((o.x-r)/CELL)),maxX=Math.min(COLS-1,Math.floor((o.x+r)/CELL));
  const minY=Math.max(0,Math.floor((o.y-r)/CELL)),maxY=Math.min(ROWS-1,Math.floor((o.y+r)/CELL));
  for(let y=minY;y<=maxY;y++)for(let x=minX;x<=maxX;x++){
    const dx=x*CELL+CELL/2-o.x,dy=y*CELL+CELL/2-o.y;
    if(dx*dx+dy*dy<=r*r){const i=y*COLS+x;visible[i]=1;seen[i]=1}
  }
}
function refreshVision(){
  visible.fill(0);
  for(const u of U)if(!u.side&&u.hp)reveal(u,VISION[u.k]||125);
  for(const b of B)if(!b.side&&b.hp)reveal(b,b.p===1?(VISION[b.k]||100):55);
  for(const b of B)if(b.side&&canSee(b)){
    if(b.hp>0)rememberedBuildings.set(b,{...b});else rememberedBuildings.delete(b);
  }
  exploredPercent=Math.floor(seen.reduce((sum,v)=>sum+v,0)*100/seen.length);
  nextVision=clock+.12;
}
function knownBuildings(){
  const list=B.filter(b=>b.hp&&(!b.side||canSee(b)));
  for(const [b,lastSeen] of rememberedBuildings)if(!canSee(b))list.push(lastSeen);
  return list;
}
function drawFog(){
  // Draw horizontal spans instead of one fill per tile.
  for(let y=0;y<ROWS;y++){
    let x=0;
    while(x<COLS){
      const i=y*COLS+x,layer=visible[i]?0:seen[i]?1:2;
      let end=x+1;
      while(end<COLS){const j=y*COLS+end,other=visible[j]?0:seen[j]?1:2;if(other!==layer)break;end++}
      if(layer)rect(x*CELL,y*CELL,(end-x)*CELL,CELL,layer===2?'#222a22':'rgba(27,35,28,.59)');
      x=end;
    }
  }
}
function parker(){return U.find(u=>!u.side&&u.k==='parker'&&u.hp)}
function homePoint(){const h=town(0);return h?{x:h.x+90,y:h.y+80}:{x:220,y:365}}
function scoutDanger(p){return U.some(u=>u.side&&u.hp&&canSee(u)&&d(u,p)<90)||B.some(b=>b.side&&b.hp&&canSee(b)&&d(b,p)<90)}
function recallScout(){
  const u=parker();if(!u)return;
  u.autoScout=false;u.retreating=true;u.t=homePoint();u.target=null;
  msg('Parker is returning safely to your settlement.');update();
}
function startScout(){
  const u=parker();if(!u||paused||over)return;
  u.autoScout=!u.autoScout;u.retreating=false;u.t=null;u.waypoint=null;S=[u];
  msg(u.autoScout?'Parker is scouting unexplored terrain and looking for treasures.':'Parker stopped auto-scouting. Tap the map to give him a destination.');update();
}
function scoutPathSafe(u,p){
  const hazards=[...U.filter(v=>v.side&&v.hp&&canSee(v)),...rememberedBuildings.values()];
  const dx=p.x-u.x,dy=p.y-u.y,lengthSq=dx*dx+dy*dy;
  for(const v of hazards){
    const f=lengthSq?Math.max(0,Math.min(1,((v.x-u.x)*dx+(v.y-u.y)*dy)/lengthSq)):0;
    if(Math.hypot(v.x-u.x-f*dx,v.y-u.y-f*dy)<105)return false;
  }
  return true;
}
function scoutDestination(u){
  const safe=p=>scoutPathSafe(u,p);
  const cache=nearest(u,treasures.filter(t=>!t.collected&&wasSeen(t)&&safe(t)));
  if(cache)return {x:cache.x,y:cache.y};
  // Explore the nearest unknown frontier, skipping known hostile positions.
  let best=null,bestScore=Infinity;
  for(let y=1;y<ROWS-1;y+=2)for(let x=1;x<COLS-1;x+=2){
    const p={x:x*CELL+CELL/2,y:y*CELL+CELL/2};
    if(wasSeen(p)||!safe(p))continue;
    const score=d(u,p);
    if(score<bestScore){best=p;bestScore=score}
  }
  return best;
}
function scoutStep(u,dt){
  if(!u.retreating&&d(u,homePoint())>35&&scoutDanger(u)){
    u.autoScout=false;u.retreating=true;u.t=homePoint();msg('Parker spotted danger and is returning home!');
  }
  if(u.autoScout&&u.t&&clock>=(u.nextScoutCheck||0)){
    u.nextScoutCheck=clock+.25;
    if(!scoutPathSafe(u,u.t))u.t=null;
  }
  if(u.autoScout&&!u.t){
    u.t=scoutDestination(u);
    if(!u.t){u.autoScout=false;msg('Parker has explored the accessible frontier. Guide him manually to scout further.')}
  }
  if(u.t&&move(u,u.t,dt)){
    u.t=null;
    if(u.retreating){u.retreating=false;msg('Parker is safely home.')}
  }
  if(!u.retreating)for(const t of treasures){
    if(!t.collected&&d(t,u)<=26){
      t.collected=true;t.loot.forEach((v,i)=>R[i]+=v);
      effects.push({x:t.x,y:t.y,radius:30,color:'#f9df89',time:1.5,total:1.5});
      msg('Parker found treasure! +'+t.label+'.');
    }
  }
}

const NAV_SIZE=20,NAV_COLS=Math.ceil(900/NAV_SIZE),NAV_ROWS=Math.ceil(590/NAV_SIZE);
let navGrid=new Uint8Array(NAV_COLS*NAV_ROWS),navRevision=0,navSignature='',obstacles=[],navLinks=[];
const clampPoint=p=>({x:Math.max(12,Math.min(888,p.x)),y:Math.max(20,Math.min(570,p.y))});
function footprint(b){
  return {x:b.x,y:b.y,hx:b.w*.5,hy:b.h*.32};
}
function obstacleAt(p){
  for(const o of obstacles){
    if(o.r){const dx=p.x-o.x,dy=p.y-o.y;if(dx*dx+dy*dy<o.r*o.r)return true}
    else if(Math.abs(p.x-o.x)<o.hx&&Math.abs(p.y-o.y)<o.hy)return true;
  }
  return false;
}
const navPoints=Array.from({length:NAV_COLS*NAV_ROWS},(_,i)=>clampPoint({x:(i%NAV_COLS)*NAV_SIZE+NAV_SIZE/2,y:Math.floor(i/NAV_COLS)*NAV_SIZE+NAV_SIZE/2}));
function navPoint(i){return navPoints[i]}
function navIndex(p){return Math.max(0,Math.min(NAV_ROWS-1,Math.floor(p.y/NAV_SIZE)))*NAV_COLS+Math.max(0,Math.min(NAV_COLS-1,Math.floor(p.x/NAV_SIZE)))}
function segmentClear(a,b){
  const length=d(a,b),steps=Math.ceil(length/7);
  for(let i=0;i<=steps;i++){
    const f=steps?i/steps:0;
    if(obstacleAt({x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f}))return false;
  }
  return true;
}
function refreshNavigation(force=false){
  const live=B.filter(b=>b.hp>0);
  const signature=live.map(b=>[b.k,b.x,b.y,b.w,b.h].join(':')).join('|');
  if(!force&&signature===navSignature)return;
  navSignature=signature;navRevision++;
  obstacles=N.map(n=>({x:n.x,y:n.y,r:n.r*.63+7}));
  for(const b of live){const f=footprint(b);obstacles.push({...f,hx:f.hx+7,hy:f.hy+7})}
  for(let i=0;i<navGrid.length;i++)navGrid[i]=obstacleAt(navPoint(i))?1:0;
  navLinks=Array.from({length:navGrid.length},()=>[]);
  for(let i=0;i<navGrid.length;i++){
    if(navGrid[i])continue;
    const x=i%NAV_COLS,y=Math.floor(i/NAV_COLS);
    for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
      if(!dx&&!dy)continue;
      const nx=x+dx,ny=y+dy;if(nx<0||nx>=NAV_COLS||ny<0||ny>=NAV_ROWS)continue;
      const j=ny*NAV_COLS+nx;if(navGrid[j])continue;
      if(dx&&dy&&(navGrid[y*NAV_COLS+nx]||navGrid[ny*NAV_COLS+x]))continue;
      if(segmentClear(navPoint(i),navPoint(j)))navLinks[i].push(j);
    }
  }
}
function nearestOpen(p){
  const index=navIndex(p);if(!navGrid[index]&&segmentClear(p,navPoint(index)))return index;
  let best=-1,bestDist=Infinity;
  for(let i=0;i<navGrid.length;i++)if(!navGrid[i]){
    const q=navPoint(i),dist=(p.x-q.x)**2+(p.y-q.y)**2;
    if(dist<bestDist){bestDist=dist;best=i}
  }
  return best;
}
function navPlan(from,requested){
  const goal=clampPoint(requested);
  if(!obstacleAt(from)&&!obstacleAt(goal)&&segmentClear(from,goal))return [goal];
  const start=nearestOpen(from),end=nearestOpen(goal);
  if(start<0||end<0)return [];
  const n=navGrid.length,prev=new Int32Array(n).fill(-1),cost=new Float64Array(n).fill(Infinity);
  const open=[start],inOpen=new Uint8Array(n),closed=new Uint8Array(n);
  inOpen[start]=1;cost[start]=0;
  const endPoint=navPoint(end);
  const estimate=i=>d(navPoint(i),endPoint);
  let closest=start,closestDist=estimate(start);
  while(open.length){
    let oi=0,best=Infinity;
    for(let j=0;j<open.length;j++){const i=open[j],score=cost[i]+estimate(i);if(score<best){best=score;oi=j}}
    const i=open[oi];open[oi]=open[open.length-1];open.pop();inOpen[i]=0;
    if(closed[i])continue;closed[i]=1;
    const dist=estimate(i);if(dist<closestDist){closest=i;closestDist=dist}
    if(i===end){closest=end;break}
    for(const j of navLinks[i]){
      if(closed[j])continue;
      const g=cost[i]+d(navPoint(i),navPoint(j));
      if(g>=cost[j])continue;
      cost[j]=g;prev[j]=i;if(!inOpen[j]){open.push(j);inOpen[j]=1}
    }
  }
  let raw=[];
  for(let i=closest;i>=0;i=prev[i]){raw.push(navPoint(i));if(i===start)break}
  raw.reverse();
  if(closest===end&&!obstacleAt(goal)&&segmentClear(raw.at(-1),goal))raw.push(goal);
  // Simplify the path by skipping grid points when the straight segment is clear.
  const result=[];let current=from,i=0;
  if(obstacleAt(from)){result.push(raw[0]);current=raw[0];i=1}
  while(i<raw.length){
    let j=raw.length-1;
    while(j>i&&!segmentClear(current,raw[j]))j--;
    if(!segmentClear(current,raw[j]))break;
    result.push(raw[j]);current=raw[j];i=j+1;
  }
  return result;
}
function travel(u,target,dt){
  const goal=clampPoint(target);
  if(!u.nav||u.nav.revision!==navRevision||d(u.nav.request,goal)>12||(!u.nav.route.length&&d(u.nav.request,goal)>2)){
    u.nav={request:goal,revision:navRevision,route:navPlan(u,goal)};
  }
  const route=u.nav.route;
  if(!route.length)return true;
  const p=route[0],dist=d(u,p);
  const amount=Math.min(dist,unitSpeed(u)*dt);
  let proposed=dist?{x:u.x+(p.x-u.x)*amount/dist,y:u.y+(p.y-u.y)*amount/dist}:p;
  if(obstacleAt(proposed)&&!obstacleAt(u)){u.nav=null;return false}
  u.x=proposed.x;u.y=proposed.y;
  if(dist<=amount+.01){route.shift();return !route.length}
  return false;
}
function gatherPoint(u){
  const n=u.job;
  return clampPoint({x:n.x+(u.ox||0),y:n.y+n.r*.69+12+(u.oy||0)});
}
function depositPoint(u){
  const h=town(u.side);if(!h)return null;
  return clampPoint({x:h.x+(u.ox||0),y:h.y+h.h*.32+33+(u.oy||0)});
}
function assignWorker(u,n,i=0){
  u.job=n;u.ox=(i%4-1.5)*24;u.oy=Math.floor(i/4)*22;u.ret=false;
  u.carry=0;u.t=gatherPoint(u);u.target=null;u.nav=null;
}
function enemyRecruitment(dt){
  if(enemyQueue){
    const b=B.find(b=>b.side&&b.hp&&b.k==='barracks'&&b.p===1);
    if(!b){enemyQueue.cost.forEach((v,i)=>enemyResources[i]+=v);enemyQueue=null}
    else{
      enemyQueue.remaining-=dt;
      if(enemyQueue.remaining<=0){
        U.push(unit(enemyQueue.k,b.x-40,b.y+65,1));enemyQueue=null;
      }
    }
  }
  if(clock<spawn)return;
  spawn+=BALANCE.spawnInterval;
  const b=B.find(b=>b.side&&b.hp&&b.k==='barracks');
  if(!b||enemyQueue||U.filter(u=>u.side&&u.hp&&combatant(u)).length>=BALANCE.maxEnemy)return;
  // Respond to nearby visible threats; otherwise diversify infantry and archers.
  const threats=U.filter(u=>!u.side&&u.hp&&combatant(u)&&B.some(f=>f.side&&f.hp&&d(f,u)<200));
  const melee=threats.filter(u=>!ranged(u.k)).length,rangedCount=threats.length-melee;
  let k=threats.length>=2?(melee>rangedCount?'archer':'hoplite'):(Math.floor(clock/BALANCE.spawnInterval)%2?'hoplite':'archer');
  const affordable=k=>US[k].slice(0,4).every((v,i)=>enemyResources[i]>=v);
  if(!affordable(k))k=k==='hoplite'?'archer':'hoplite';
  if(!affordable(k))return;
  const cost=US[k].slice(0,4);cost.forEach((v,i)=>{enemyResources[i]-=v;enemySpent+=v});
  enemyQueue={k,cost,remaining:US[k][8]};
}
let U,B,R,Q,S,mode,paused,over,clock,raid,spawn,last=0,shots=[],uid=0;const d=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),msg=s=>status.textContent=s;function unit(k,x,y,side){return{id:uid++,k,x,y,side,hp:US[k][4],max:US[k][4],cd:0,carry:0}}function building(k,x,y,side,p=1){let a=BS[k],hp=side&&k==='town'?750:a[2]*(!side&&completed.has('stone')?1.25:1)*(!side&&patron==='hades'?1.1:1);return{k,x,y,side,p,hp,max:hp,w:a[3],h:a[4],structure:true,cd:0}}const town=s=>B.find(b=>b.side===s&&b.k==='town'&&b.hp>0),has=k=>B.some(b=>b.side===0&&b.k===k&&b.hp>0&&b.p===1),cap=()=>10+5*B.filter(b=>b.side===0&&b.k==='house'&&b.hp>0&&b.p===1).length,count=()=>U.filter(u=>!u.side&&u.hp>0&&u.k!=='parker').length+Q.length;const afford=a=>a.every((v,i)=>R[i]>=v),pay=a=>a.forEach((v,i)=>R[i]-=v),bc=k=>[0,BS[k][0],BS[k][1],0];function reset(){uid=0;enemyResources=[180,130,130,0];enemyQueue=null;enemySpent=0;navSignature='';seen.fill(0);visible.fill(0);rememberedBuildings=new Map();exploredPercent=0;nextVision=0;treasures=TREASURES.map(t=>({...t,collected:false}));patron=null;powerAim=null;powerCooldowns={};effects=[];ageIndex=0;research=null;completed=new Set();activePanel='choose';R=[350,300,200,0];U=[unit('villager',165,365,0),unit('villager',215,380,0),unit('villager',265,365,0),unit('hoplite',310,310,0),unit('parker',325,390,0),unit('hoplite',650,355,1),unit('hoplite',750,390,1),unit('archer',690,205,1),unit('villager',720,445,1),unit('villager',820,460,1),unit('villager',835,285,1)];B=[building('town',220,285,0),building('town',720,285,1),building('barracks',775,185,1),building('tower',625,285,1),building('house',820,355,1)];Q=[];S=[];shots=[];mode=null;paused=over=false;clock=0;raid=BALANCE.firstRaid;spawn=BALANCE.firstSpawn;refreshNavigation(true);U.filter(u=>u.side&&u.k==='villager').forEach((u,i)=>assignWorker(u,[N[6],N[4],N[5]][i],i));refreshVision();msg('Choose a patron god to start. The raid timer will not begin until you choose.');setPanel('choose');update()}function nearest(o,a,r=Infinity){let best=null;for(let v of a){let n=d(o,v);if(n<r){best=v;r=n}}return best}function move(u,t,dt,stop=0){if(d(u,t)<=stop+0.5&&!obstacleAt(u))return true;return travel(u,t,dt)}function unitSpeed(u){
  return US[u.k][7]*(!u.side&&patron==='poseidon'&&u.k==='cavalry'?1.15:1)*(!u.side&&u.boostUntil>clock?1.35:1);
}
function choosePatron(key){
  if(patron||!GODS[key])return;
  patron=key;paused=false;
  if(key==='hades')for(let b of B)if(!b.side&&b.hp>0){b.max*=1.1;b.hp*=1.1}
  setPanel('base');
  msg(GODS[key].name+' blesses your settlement. First raid in 3 minutes.');
  update();
}
function isPowerAvailable(key){return !!patron&&(key==='harvest'||GODS[patron].power===key)}
function powerWait(key){return Math.max(0,Math.ceil((powerCooldowns[key]||0)-clock))}
function canCast(key){
  const p=POWERS[key];return !!p&&isPowerAvailable(key)&&!paused&&!over&&ageIndex>=p.age&&R[3]>=p.cost&&powerWait(key)===0;
}
function beginPower(key){
  if(!canCast(key))return;
  mode=null;
  if(key==='harvest'){castPower(key);return}
  powerAim=key;
  msg(POWERS[key].name+': tap '+(key==='storm'?'a group of enemies':key==='tide'?'a group of friendly units':'near your wounded units or damaged buildings')+' on the map.');
  update();
}
function castPower(key,p){
  if(!canCast(key))return false;
  const power=POWERS[key];let countAffected=0;
  if(key==='harvest'){
    R[0]+=70;R[1]+=50;R[2]+=30;countAffected=1;
    const home=town(0);if(home)effects.push({x:home.x,y:home.y,radius:65,color:power.color,time:1.8,total:1.8});
  }else{
    if(!p||!Number.isFinite(p.x)||!Number.isFinite(p.y))return false;
    refreshVision();
    if(!canSee(p)){msg('Explore this location before targeting it. Favor was not spent.');return false}
    const inside=u=>u.hp>0&&canSee(u)&&d(u,p)<=power.radius;
    if(key==='storm'){
      for(const u of U.filter(u=>u.side&&inside(u))){hit(p,u,55);countAffected++}
      for(const b of B.filter(b=>b.side&&inside(b))){hit(p,b,30);countAffected++}
    }else if(key==='tide'){
      for(const u of U.filter(u=>!u.side&&inside(u))){u.boostUntil=clock+12;countAffected++}
    }else if(key==='haven'){
      for(const u of U.filter(u=>!u.side&&inside(u)&&u.hp<u.max)){u.hp=Math.min(u.max,u.hp+45);countAffected++}
      for(const b of B.filter(b=>!b.side&&inside(b)&&b.hp<b.max)){b.hp=Math.min(b.max,b.hp+90);countAffected++}
    }
    if(!countAffected){msg('No valid targets. Tap another location or cancel. Favor was not spent.');return false}
    effects.push({x:p.x,y:p.y,radius:power.radius,color:power.color,time:1.8,total:1.8});
  }
  R[3]-=power.cost;powerCooldowns[key]=clock+power.cooldown;powerAim=null;
  msg(power.name+(key==='harvest'?': resources granted!':' affected '+countAffected+' target'+(countAffected===1?'':'s')+'!'));
  update();return true;
}
function hit(a,b,n){if(b.k==='parker')return;b.hp=Math.max(0,b.hp-n);shots.push([a.x,a.y,b.x,b.y,.15])}function formation(p,i,total){
  const cols=Math.min(4,Math.ceil(Math.sqrt(total))),rows=Math.ceil(total/cols);
  const col=i%cols,row=Math.floor(i/cols);
  return {x:Math.max(12,Math.min(888,p.x+(col-(Math.min(cols,total-row*cols)-1)/2)*24)),
          y:Math.max(20,Math.min(570,p.y+(row-(rows-1)/2)*24))};
}
function order(list,p,target=null){
  list.forEach((u,i)=>{
    u.job=null;u.carry=0;u.ret=false;u.aggressive=false;u.guardPoint=null;u.target=target;u.lastTargetPosition=null;
    u.defenseTarget=null;u.nav=null;u.t=target?null:formation(p,i,list.length);
    if(u.k==='parker'){u.autoScout=false;u.retreating=false;u.target=null;if(target)u.t=null}
  });
}
function canAdvance(){
  return !!patron&&!paused&&!over&&!research&&ageIndex<AGES.length-1&&afford(AGES[ageIndex+1].cost);
}
function beginAge(){
  if(!canAdvance())return;
  const next=AGES[ageIndex+1];pay(next.cost);
  research={kind:'age',key:ageIndex+1,remaining:next.time,total:next.time};
  msg('Advancing to '+next.name+'...');update();
}
function canResearch(key){
  const tech=TECHNOLOGIES[key];
  return !!patron&&!!tech&&!paused&&!over&&!research&&!completed.has(key)&&ageIndex>=tech.age&&afford(tech.cost);
}
function beginTechnology(key){
  if(!canResearch(key))return;
  const tech=TECHNOLOGIES[key];pay(tech.cost);
  research={kind:'tech',key,remaining:tech.time,total:tech.time};
  msg('Researching '+tech.name+'...');update();
}
function finishResearch(){
  if(!research)return;
  if(research.kind==='age'){
    ageIndex=research.key;
    msg(AGES[ageIndex].name+' reached! Unlocked: '+AGES[ageIndex].unlock+'.');
  }else{
    const key=research.key;
    completed.add(key);
    if(key==='stone'){
      for(let b of B)if(!b.side&&b.hp>0){b.max*=1.25;b.hp*=1.25}
    }
    msg(TECHNOLOGIES[key].name+' complete.');
  }
  research=null;
}
function canTrain(k){
  return !!patron&&!paused&&!over&&trainable.includes(k)&&count()<cap()&&afford(US[k].slice(0,4))&&ageIndex>=(UNIT_AGE[k]||0)&&has(UNIT_BUILDING[k]);
}
function enemyUnits(u){return U.filter(v=>v.side!==u.side&&v.hp>0&&v.k!=='parker'&&(u.side||canSee(v)))}
function engage(u,a,dt){
  const range=US[u.k][6],melee=!ranged(u.k);
  // Multiple melee fighters approach different perimeter positions; archers preserve standoff range.
  const targetDistance=()=>a.structure?Math.hypot(Math.max(0,Math.abs(u.x-a.x)-a.w*.5),Math.max(0,Math.abs(u.y-a.y)-a.h*.32)):d(u,a);
  if(targetDistance()>range){
    const heading=Math.atan2(u.y-a.y,u.x-a.x)+(melee?((u.id%5)-2)*.12:0);
    let aim=null;
    for(const offset of [0,.35,-.35,.7,-.7,1.2,-1.2,1.8,-1.8,2.5,-2.5]){
      const angle=heading+offset,dx=Math.cos(angle),dy=Math.sin(angle);
      let radius=Math.max(4,range-(melee?5:15));
      if(a.structure){
        const f=footprint(a);
        radius=Math.min((f.hx+8)/Math.max(.0001,Math.abs(dx)),(f.hy+8)/Math.max(.0001,Math.abs(dy)))+range*.42;
      }
      const p=clampPoint({x:a.x+dx*radius,y:a.y+dy*radius});
      if(!obstacleAt(p)){aim=p;break}
    }
    if(aim)move(u,aim,dt);
  }
  if(targetDistance()<=range&&a.hp>0&&u.cd<=0){
    const armorBonus=!u.side&&u.k!=='villager'&&completed.has('arms')?1.2:1;
    const siegeBonus=u.k==='ballista'&&a.structure?2.5:1;
    const rallyBonus=!u.side&&u.boostUntil>clock?1.25:1;
    hit(u,a,US[u.k][5]*(u.side?BALANCE.enemyDamage:armorBonus)*siegeBonus*rallyBonus);
    u.cd=u.k==='ballista'?1.6:u.k==='minotaur'||u.k==='chimera'?1.4:1;
  }
}
function separateUnits(dt){
  // Keep allies visibly distinct while issuing group commands and fighting.
  for(let i=0;i<U.length;i++){
    const a=U[i];if(!a.hp)continue;
    for(let j=i+1;j<U.length;j++){
      const b=U[j];if(!b.hp||a.side!==b.side)continue;
      const minimum=large(a.k)||large(b.k)?23:17;
      let dx=b.x-a.x,dy=b.y-a.y,n=Math.hypot(dx,dy);
      if(n>=minimum)continue;
      if(n<.001){dx=Math.cos(a.id*2.39996);dy=Math.sin(a.id*2.39996);n=1}
      const push=Math.min((minimum-n)/2,dt*30);
      // Stationary workers can keep gathering without being pushed away from their node.
      const ap=clampPoint({x:a.x-dx/n*push,y:a.y-dy/n*push}),bp=clampPoint({x:b.x+dx/n*push,y:b.y+dy/n*push});
      if(!obstacleAt(ap)||obstacleAt(a)){a.x=ap.x;a.y=ap.y}
      if(!obstacleAt(bp)||obstacleAt(b)){b.x=bp.x;b.y=bp.y}
    }
  }
}
function step(dt){
  clock+=dt;
  refreshNavigation();
  if(clock>=nextVision)refreshVision();
  effects=effects.filter(e=>(e.time-=dt)>0);
  if(research){research.remaining-=dt;if(research.remaining<=1e-8)finishResearch()}
  for(let b of B){
    if(!b.hp)continue;
    b.p=Math.min(1,b.p+dt/BS[b.k][5]);
    if(b.k==='tower'&&b.p===1){
      b.cd-=dt;
      let a=nearest(b,U.filter(u=>u.side!==b.side&&u.hp>0&&u.k!=='parker'&&(b.side||canSee(u))),155);
      if(a&&b.cd<=0){hit(b,a,b.side?BALANCE.enemyTowerDamage:16*(completed.has('stone')?1.25:1));b.cd=1.2}
    }
  }
  if(has('temple'))R[3]+=dt*.55*(patron==='zeus'?1.15:1);
  if(Q.length){
    let q=Q[0];q.p+=dt/US[q.k][8];
    if(q.p>=1){
      let b=q.k==='villager'?town(0):B.find(b=>!b.side&&b.hp&&b.p===1&&b.k===UNIT_BUILDING[q.k]);
      if(b)U.push(unit(q.k,b.x+(U.length%5-2)*22,Math.min(565,b.y+65),0));
      else US[q.k].slice(0,4).forEach((v,i)=>R[i]+=v);
      Q.shift();
    }
  }
  enemyRecruitment(dt);
  if(clock>=raid){
    raid+=BALANCE.raidInterval;
    let wave=U.filter(u=>u.side&&u.hp&&combatant(u)&&!u.aggressive).slice(0,BALANCE.raidSize);
    wave.forEach(u=>{u.aggressive=true;u.target=null;u.t=null});
    if(wave.length)msg('Enemy raid approaching!');
  }
  // Every unit has an independent target and attack cooldown.
  for(let u of U){
    if(!u.hp)continue;
    if(u.k==='parker'){scoutStep(u,dt);continue}
    u.cd-=dt;
    if(u.target&&!u.target.hp)u.target=null;
    if(!u.side&&u.target&&!canSee(u.target)){
      if(u.lastTargetPosition)u.t={...u.lastTargetPosition};
      u.target=null;
    }
    if(!u.side&&u.target)u.lastTargetPosition={x:u.target.x,y:u.target.y};
    if(u.k==='villager'){
      if(u.side){
        // Enemy workers are economic units, not extra soldiers.
        const threat=nearest(u,enemyUnits(u).filter(combatant),75);
        if(threat){
          if(!u.fleeing){
            const h=town(1);u.fleeing=true;u.nav=null;
            const away=clampPoint({x:u.x+(u.x-threat.x)*2,y:u.y+(u.y-threat.y)*2});
            u.t=obstacleAt(away)&&h?{x:h.x+55,y:h.y+75}:away;
          }
          if(u.t&&move(u,u.t,dt))u.t=null;
          continue;
        }
        if(u.fleeing){u.fleeing=false;u.nav=null;u.t=u.ret?depositPoint(u):u.job?gatherPoint(u):null}
      }
      // Explicit attack orders work for all selected villagers.
      if(u.target&&u.target.hp){engage(u,u.target,dt);continue}
      // Workers defend themselves and nearby allies, then resume their prior jobs.
      const threat=u.side||u.t&&!u.job?null:nearest(u,enemyUnits(u).filter(combatant),65);
      if(threat){
        u.defenseTarget=threat;
        engage(u,threat,dt);
        continue;
      }
      if(u.defenseTarget){
        u.defenseTarget=null;
        if(u.job&&!u.t){u.t=gatherPoint(u);u.nav=null}
      }
    }else{
      // Attack-move units fight nearby enemy troops before attacking structures.
      const threats=enemyUnits(u).filter(v=>!u.guardPoint||d(v,u.guardPoint)<145);
      if(u.guardPoint&&u.target&&d(u.target,u.guardPoint)>=145){u.target=null;u.t={...u.guardPoint};u.nav=null}
      const threat=nearest(u,threats.filter(combatant),ranged(u.k)?US[u.k][6]+30:95)||(u.side?nearest(u,threats,70):null);
      if(u.aggressive&&threat)u.target=threat;
      if(!u.target){
        u.target=threat||(!u.guardPoint?nearest(u,B.filter(a=>a.side!==u.side&&a.hp&&(u.side||canSee(a))),ranged(u.k)?US[u.k][6]+25:90):null);
        if(!u.target&&u.aggressive&&!u.t){
          if(u.side)u.target=town(0);
          else{
            const enemyTown=town(1);
            if(enemyTown&&canSee(enemyTown))u.target=enemyTown;
            else{
              const knownTown=[...rememberedBuildings.values()].find(b=>b.k==='town');
              u.t=knownTown?{x:knownTown.x,y:knownTown.y}:{x:760,y:300};
            }
          }
        }
      }
      if(u.target&&u.target.hp){if(!u.side)u.lastTargetPosition={x:u.target.x,y:u.target.y};engage(u,u.target,dt);continue}
      if(u.guardPoint&&!u.t&&d(u,u.guardPoint)>15){u.t={...u.guardPoint};u.nav=null}
    }
    if(u.t){
      if(move(u,u.t,dt)){
        u.t=null;
        if(u.ret&&u.job){
          (u.side?enemyResources:R)[['food','wood','gold'].indexOf(u.job.k)]+=u.carry;u.carry=0;u.ret=false;
          u.t=gatherPoint(u);u.nav=null;
        }
      }
    }else if(u.job){
      u.carry=Math.min(10,u.carry+dt*(u.side?3:4*(completed.has('tools')?1.25:1)));
      if(u.carry>=10&&town(u.side)){
        u.ret=true;u.t=depositPoint(u);u.nav=null;
      }
    }
  }
  separateUnits(dt);
  U=U.filter(u=>u.hp);S=S.filter(u=>u.hp);shots=shots.filter(s=>(s[4]-=dt)>0);
  if(!town(0)||!town(1)){over=true;msg(town(0)?'Victory!':'Defeat!')}
  update();
}
function rect(x,y,w,h,col){g.fillStyle=col;g.fillRect(x,y,w,h)}function ell(x,y,a,b,col){g.fillStyle=col;g.beginPath();g.ellipse(x,y,a,b,0,0,Math.PI*2);g.fill()}function line(x,y,X,Y,col,w=2){g.strokeStyle=col;g.lineWidth=w;g.beginPath();g.moveTo(x,y);g.lineTo(X,Y);g.stroke()}function text(t,x,y,s=14){g.font=`bold ${s}px Georgia`;g.textAlign='center';g.fillStyle='#fff0d1';g.fillText(t,x,y)}function bar(o,y,w){rect(o.x-w/2,y,w,5,'#453b31');rect(o.x-w/2,y,w*o.hp/o.max,5,o.side?'#d75e4e':'#76b66c')}function draw(){rect(0,0,900,590,'#819b58');for(let i=0;i<230;i++)ell((i*137+23)%900,(i*83+17)%590,4,1.5,i%2?'#91a968':'#728a4c');line(0,285,900,285,'#b9ae7b',30);for(let n of N){for(let i=0;i<7;i++){let x=n.x+Math.cos(i*2.4)*n.r*.65,y=n.y+Math.sin(i*2.4)*n.r*.55;if(n.k==='wood'){rect(x-3,y,6,18,'#755239');ell(x,y-10,19,24,'#315d36');ell(x-5,y-18,12,14,'#58823e')}else if(n.k==='gold'){ell(x,y,16,12,'#a88d4b');ell(x-4,y-5,9,7,'#d8b958')}else{ell(x,y,17,13,'#416b38');for(let j=0;j<5;j++)ell(x+Math.cos(j*2.3)*10,y+Math.sin(j*2.3)*7,3,3,'#b3434d')}}text(n.k,n.x,n.y+n.r+15)}for(let b of knownBuildings()){let{x,y,w,h}=b,col=b.side?'#aa493d':'#426b9c';ell(x,y+h*.4,w*.6,h*.2,'#59633e');rect(x-w/2,y-h*.4,w,h*.9,b.p<1?'#a99a70':'#d7c49c');if(b.p===1){g.fillStyle=col;g.beginPath();g.moveTo(x-w*.6,y-h*.4);g.lineTo(x,y-h*.9);g.lineTo(x+w*.6,y-h*.4);g.fill();for(let i=0;i<3;i++)rect(x-w*.4+i*w*.35,y-h*.3,w*.1,h*.75,'#f0dfbb')}else rect(x-w/2,y+h*.5,w*b.p,5,'#edce76');bar(b,y-h-8,w);text(b.k==='town'?'Town Center':b.k,x,y+h*.5+17)}for(let u of U.filter(u=>!u.side||canSee(u)).sort((a,b)=>a.y-b.y)){let{x,y,k}=u,col=u.side?'#b84c40':'#416da1';if(S.includes(u)){g.strokeStyle='#ffe58a';g.lineWidth=3;g.beginPath();g.ellipse(x,y+8,15,9,0,0,Math.PI*2);g.stroke()}if(k==='parker'){
  // Cream-white Korean Jindo silhouette: upright ears, curled tail, and white coat.
  const fur='#fffaf0',shade='#eae3d2';
  ell(x,y+8,19,6,'#4b5b36');ell(x-3,y-2,15,9,fur);ell(x+11,y-8,8,8,fur);
  ell(x+15,y-5,7,4,'#f9f5ea');ell(x+19,y-6,2.5,2.5,'#342d25');ell(x+12,y-10,1.5,1.5,'#332c23');
  g.fillStyle=fur;g.beginPath();g.moveTo(x+4,y-12);g.lineTo(x+7,y-24);g.lineTo(x+13,y-13);g.fill();
  g.fillStyle=shade;g.beginPath();g.moveTo(x+7,y-14);g.lineTo(x+8,y-21);g.lineTo(x+10,y-14);g.fill();
  line(x-13,y+3,x-15,y+11,shade,4);line(x+5,y+3,x+7,y+11,fur,4);
  g.strokeStyle=fur;g.lineWidth=5;g.lineCap='round';g.beginPath();g.arc(x-19,y-12,8,Math.PI*.2,Math.PI*1.85);g.stroke();g.lineCap='butt';
  rect(x+3,y-5,9,5,'#487ba4');
  text('Parker',x,y-27,12);continue;
}
ell(x,y+10,11,5,'#53633e');line(x-4,y,x-5,y+11,'#493d2e',4);line(x+4,y,x+5,y+11,'#493d2e',4);ell(x,y-4,k==='minotaur'?13:8,k==='minotaur'?16:12,col);ell(x,y-17,6,7,'#caa174');if(k==='hoplite'){ell(x-9,y,8,10,'#c5a257');line(x+9,y+9,x+9,y-30,'#5f4a30')}if(k==='minotaur'){line(x-5,y-20,x-13,y-32,'#f0dfb5',4);line(x+5,y-20,x+13,y-32,'#f0dfb5',4)}if(k==='archer'){g.strokeStyle='#68492c';g.beginPath();g.arc(x+5,y-5,13,-1.4,1.4);g.stroke()}
if(k==='cavalry'){
  ell(x,y+1,18,9,'#845b3c');ell(x+14,y-6,7,9,'#9b6c46');
  line(x-12,y+4,x-15,y+13,'#493d2e',4);line(x+10,y+5,x+13,y+13,'#493d2e',4);
  ell(x-3,y-9,7,11,col);ell(x-3,y-22,6,7,'#caa174');
  line(x+3,y-6,x+19,y-28,'#5f4a30',2);
}
if(k==='ballista'){
  rect(x-16,y-3,32,10,'#855a36');ell(x-12,y+8,7,7,'#493d2e');ell(x+12,y+8,7,7,'#493d2e');
  line(x-12,y-4,x+6,y-20,'#b08552',5);line(x+5,y-20,x+13,y-24,'#d6ba7e',4);
  ell(x+14,y-25,7,5,'#8e8a76');rect(x-6,y-5,12,5,col);
}
if(k==='chimera'){
  ell(x,y+1,18,11,'#b88c42');ell(x-12,y-12,11,12,'#9a6339');ell(x-12,y-12,7,7,'#e3c080');
  ell(x+6,y-15,6,9,'#c5b99d');line(x+3,y-20,x-1,y-27,'#f1e5c5',3);line(x+9,y-20,x+14,y-27,'#f1e5c5',3);
  line(x+13,y+1,x+25,y-9,'#5b793e',4);ell(x+25,y-9,5,4,'#5b793e');rect(x-5,y-2,10,4,col);
}
if(!u.side&&u.boostUntil>clock){g.strokeStyle='#8be7ed';g.lineWidth=3;g.beginPath();g.ellipse(x,y+9,19,11,0,0,Math.PI*2);g.stroke()}
if(u.carry)ell(x+10,y,5,6,'#e0b95c');if(k!=='villager'||u.hp<u.max)bar(u,y-35,26)}for(const t of treasures)if(!t.collected&&wasSeen(t)){
  rect(t.x-12,t.y-8,24,15,'#774c2f');rect(t.x-12,t.y-8,24,5,'#c89e54');rect(t.x-2,t.y-3,4,7,'#f7d27e');text('Cache',t.x,t.y-13,12);
}
for(let s of shots)if(canSee({x:s[0],y:s[1]})&&canSee({x:s[2],y:s[3]}))line(...s.slice(0,4),'#f5d181');
for(const e of effects){g.save();g.globalAlpha=Math.min(1,e.time/e.total);g.strokeStyle=e.color;g.lineWidth=5;g.beginPath();g.arc(e.x,e.y,e.radius*(1.12-.12*e.time/e.total),0,Math.PI*2);g.stroke();g.restore()}
drawFog();
if(!patron){rect(0,0,900,38,'#29291f');text('Choose your patron to begin',450,25,19)}
if(powerAim){rect(0,0,900,38,'#29291f');text('Tap the map: '+POWERS[powerAim].name,450,25,19)}
if(mode)text('Place '+mode+' on clear ground',450,24,18);if(over){rect(0,215,900,155,'#29291f');text(town(0)?'VICTORY!':'DEFEAT',450,300,44)}}
const buttons={};
function button(k,label,fn,panel='base'){
  let b=document.createElement('button');b.innerHTML=label;b.onclick=fn;b.className=panel;controls.append(b);buttons[k]=b;
}
function labelButton(key,label){const b=buttons[key];if(b&&b.innerHTML!==label)b.innerHTML=label}
function setPanel(panel){
  if(panel!==activePanel){mode=null;powerAim=null}
  if(!patron&&panel!=='choose')return;
  activePanel=panel;controls.className='panel-'+panel;
  buttons.tabBase?.setAttribute?.('aria-pressed',String(panel==='base'));
  buttons.tabProgression?.setAttribute?.('aria-pressed',String(panel==='progression'));
  buttons.tabDivine?.setAttribute?.('aria-pressed',String(panel==='divine'));
}
function army(){mode=null;S=U.filter(u=>!u.side&&combatant(u))}
const choiceIntro=document.createElement('div');choiceIntro.className='choice-intro choose';choiceIntro.textContent='Choose your patron god';controls.append(choiceIntro);
for(const key of Object.keys(GODS)){
  const god=GODS[key],power=POWERS[god.power];
  button('choose_'+key,god.symbol+' '+god.name+'<small>'+god.passive+'</small><small>'+power.name+': '+power.description+'</small>',()=>choosePatron(key),'choose god-choice');
}
button('tabBase','Base & army',()=>setPanel('base'),'tab');
button('tabProgression','Ages',()=>setPanel('progression'),'tab');
button('tabDivine','Divine',()=>setPanel('divine'),'tab');
button('selectScout','Find Parker',()=>{mode=null;powerAim=null;let u=parker();if(u){S=[u];msg('Parker selected. Tap a destination or Auto scout.')}}); 
button('autoScout','Auto scout',startScout);
button('recallScout','Recall Parker',recallScout);
button('all','All villagers',()=>{mode=null;S=U.filter(u=>!u.side&&u.k==='villager');msg('Villagers selected. Tap a resource, open ground or enemy.')});
button('everyone','All units',()=>{mode=null;S=U.filter(u=>!u.side&&u.hp);msg(S.length+' units selected. Tap a destination or enemy.')});
button('idle','Idle villager',()=>{mode=null;let u=U.find(u=>!u.side&&u.k==='villager'&&!u.job&&!u.t);if(u)S=[u]});
button('army','Select army',army);
button('attack','Army attack',()=>{if(paused||over)return;army();order(S,{x:735,y:300});S.forEach(u=>{u.aggressive=true});msg(S.length+' soldiers advancing east and engaging visible enemies.')});
button('defend','Defend base',()=>{if(paused||over)return;army();order(S,{x:340,y:285});for(const u of S)u.guardPoint={...u.t};msg('Army guarding your base. Defenders return to formation after combat.')});
button('cancel','Clear selection',()=>{S=[];mode=null;powerAim=null});
for(let k of ['house','barracks','temple','tower'])button(k,k+'<small>'+costText(bc(k))+'</small>',()=>{if(paused||over||!afford(bc(k)))return;mode=k;msg('Tap clear ground to build '+k)});
for(let k of trainable)button(k,UNIT_NAMES[k],()=>{
  if(!canTrain(k))return;
  pay(US[k].slice(0,4));Q.push({k,p:0});msg(UNIT_NAMES[k]+' queued. '+Q.length+' in training queue.');update();
});
button('advance','Advance age',beginAge,'progression');
for(let key in TECHNOLOGIES)button(key,TECHNOLOGIES[key].name,()=>beginTechnology(key),'progression');
const divineInfo=document.createElement('div');divineInfo.className='divine patron-info';controls.append(divineInfo);
button('patronPower','Patron power',()=>{if(patron)beginPower(GODS[patron].power)},'divine');
button('harvest','Sacred Harvest',()=>beginPower('harvest'),'divine');
button('cancelPower','Cancel targeting',()=>{powerAim=null;msg('Divine power targeting cancelled.');update()},'divine');
button('pause','Pause',()=>{if(over||!patron)return;paused=!paused;update()},'global');
button('reset','Restart',()=>{if(confirm('Restart this match?'))reset()},'global');
function update(){
  const age=AGES[ageIndex];
  const researchLabel=research?(research.kind==='age'?AGES[research.key].name:TECHNOLOGIES[research.key].name):'';
  const seconds=research?Math.max(0,Math.ceil(research.remaining)):0;
  const raidSeconds=Math.max(0,Math.ceil(raid-clock));
  hud.textContent=`${age.name}${patron?' · '+GODS[patron].name:''} | 🌾 ${Math.floor(R[0])}  |  🪵 ${Math.floor(R[1])}  |  🟡 ${Math.floor(R[2])}  |  ⚡ ${Math.floor(R[3])}  |  👤 ${count()}/${cap()}  | 🧭 ${exploredPercent}% | Raid ${Math.floor(raidSeconds/60)}:${String(raidSeconds%60).padStart(2,'0')}${Q.length?' | Training '+UNIT_NAMES[Q[0].k]+' ('+Q.length+' queued)':''}${research?' | '+researchLabel+' '+seconds+'s':''}`;
  for(let k of ['house','barracks','temple','tower'])buttons[k].disabled=!patron||paused||over||!afford(bc(k));
  for(let k of trainable){
    buttons[k].disabled=!canTrain(k);
    const locked=ageIndex<(UNIT_AGE[k]||0);
    const need=locked?AGES[UNIT_AGE[k]].name:!has(UNIT_BUILDING[k])?'Requires '+UNIT_BUILDING[k]:'';
    labelButton(k,UNIT_NAMES[k]+'<small>'+costText(US[k].slice(0,4))+(need?' · '+need:'')+'</small>');
  }
  const next=AGES[ageIndex+1];
  buttons.advance.disabled=!canAdvance();
  labelButton('advance',research?.kind==='age'?'Advancing: '+researchLabel+'<small>'+seconds+'s remaining</small>':next?'Advance to '+next.name+'<small>'+costText(next.cost)+' · '+next.time+'s</small><small>'+next.unlock+'</small>':'Mythic Age reached<small>All ages unlocked</small>');
  for(let key in TECHNOLOGIES){
    const tech=TECHNOLOGIES[key];buttons[key].disabled=!canResearch(key);
    const state=completed.has(key)?'Researched':research?.kind==='tech'&&research.key===key?seconds+'s remaining':ageIndex<tech.age?'Requires '+AGES[tech.age].name:costText(tech.cost)+' · '+tech.time+'s';
    labelButton(key,tech.name+'<small>'+tech.effect+'</small><small>'+state+'</small>');
  }
  if(patron){
    const g=GODS[patron],key=g.power;
    divineInfo.textContent=g.symbol+' '+g.name+' · '+g.passive;
    for(const [buttonKey,powerKey] of [['patronPower',key],['harvest','harvest']]){
      const p=POWERS[powerKey],wait=powerWait(powerKey);
      buttons[buttonKey].disabled=!canCast(powerKey);
      const availability=ageIndex<p.age?'Requires '+AGES[p.age].name:wait?'Ready in '+wait+'s':p.cost+' favor · '+p.cooldown+'s cooldown';
      labelButton(buttonKey,p.name+'<small>'+p.description+'</small><small>'+availability+'</small>');
    }
  }
  const scout=parker();
  for(const key of ['selectScout','autoScout','recallScout'])buttons[key].disabled=!patron||paused||over||!scout;
  labelButton('autoScout',scout&&scout.autoScout?'Stop scouting':'Auto scout');
  buttons.cancelPower.disabled=!powerAim;
  buttons.pause.textContent=paused?'Resume':'Pause';
}
c.onpointerdown=e=>{if(!patron||paused||over)return;let r=c.getBoundingClientRect(),scale=Math.min(r.width/c.width,r.height/c.height),p={x:(e.clientX-r.left-(r.width-c.width*scale)/2)/scale,y:(e.clientY-r.top-(r.height-c.height*scale)/2)/scale};if(!scale||p.x<0||p.x>c.width||p.y<0||p.y>c.height)return;refreshVision();if(powerAim){castPower(powerAim,p);return}if(mode){let a=BS[mode];if(!afford(bc(mode)))return;if(!canSee(p)){msg('Explore this location before building.');return}if(p.x<a[3]/2+8||p.x>480||p.y<a[4]+15||p.y>565-a[4]/2||N.some(n=>d(n,p)<n.r+a[3]*.5+8)||B.some(b=>b.hp&&Math.abs(b.x-p.x)<(b.w+a[3])/2+18&&Math.abs(b.y-p.y)<(b.h+a[4])/2+30)){msg('Choose clear ground on your side.');return}pay(bc(mode));B.push(building(mode,p.x,p.y,0,0));refreshNavigation(true);mode=null;update();return}let tapped=null,hitRadius=Math.max(24,Math.min(42,14/scale));for(let u of U){if(!u.hp||(u.side&&!canSee(u)))continue;let distance=Math.hypot(p.x-u.x,p.y-(u.y-8));if(distance<hitRadius){hitRadius=distance;tapped=u}}if(tapped&&!tapped.side){S=[tapped];msg(UNIT_NAMES[tapped.k]+' selected');return}if(!S.length)return;let target=tapped&&tapped.side?tapped:B.find(b=>b.side&&b.hp&&canSee(b)&&Math.abs(b.x-p.x)<b.w*.65&&Math.abs(b.y-p.y)<b.h);if(target){let attackers=S.filter(u=>u.k!=='parker');if(!attackers.length){order(S,p);msg('Parker is a scout, not a fighter.');return}order(attackers,p,target);msg(attackers.length+' units attacking '+(UNIT_NAMES[target.k]||target.k)+'!');return}let n=N.find(n=>wasSeen(n)&&d(n,p)<n.r+15);order(S,p);if(n){S.filter(u=>u.k==='villager').forEach((u,i)=>assignWorker(u,n,i));msg('Gathering '+n.k+'.')}else msg('Moving selected units.')};reset();function loop(t){let dt=Math.min((t-last)/1000||0,.05);last=t;if(patron&&!paused&&!over)step(dt);draw();requestAnimationFrame(loop)}requestAnimationFrame(loop);document.addEventListener('visibilitychange',()=>{if(document.hidden&&patron){paused=true;update()}});if('serviceWorker'in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('./sw.js').catch(console.warn);
