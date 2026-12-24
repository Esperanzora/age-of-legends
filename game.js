'use strict';const c=document.querySelector('#map'),g=c.getContext('2d'),hud=document.querySelector('#hud'),status=document.querySelector('#status'),controls=document.querySelector('#controls');const WORLD_W=1020,WORLD_H=880;const N=[{x:85,y:90,k:'wood',r:48},{x:300,y:85,k:'gold',r:38},{x:95,y:480,k:'food',r:40},{x:390,y:490,k:'wood',r:48},{x:810,y:490,k:'gold',r:39},{x:865,y:225,k:'wood',r:37},{x:685,y:525,k:'food',r:36},{x:140,y:730,k:'wood',r:48},{x:340,y:680,k:'gold',r:38},{x:310,y:810,k:'food',r:36},{x:680,y:750,k:'wood',r:48},{x:900,y:700,k:'gold',r:38},{x:910,y:820,k:'food',r:36}];
const DIFFICULTIES={
  standard:{name:'Standard',firstRaid:180,raidInterval:90,firstSpawn:60,spawnInterval:40,maxEnemy:8,raidSize:3,enemyDamage:.8,enemyTowerDamage:9,townHealth:750,treasury:[180,130,130,0],gatherRate:3,trainRate:1,warships:1},
  veteran:{name:'Veteran',firstRaid:140,raidInterval:65,firstSpawn:38,spawnInterval:25,maxEnemy:11,raidSize:4,enemyDamage:1,enemyTowerDamage:12,townHealth:875,treasury:[225,160,190,0],gatherRate:3.6,trainRate:1.15,warships:2},
  legend:{name:'Legend',firstRaid:115,raidInterval:48,firstSpawn:25,spawnInterval:19,maxEnemy:14,raidSize:6,enemyDamage:1.15,enemyTowerDamage:15,townHealth:1050,treasury:[290,235,285,0],gatherRate:4.25,trainRate:1.3,warships:2},
};
let difficulty='standard';
let BALANCE=DIFFICULTIES.standard;
const DEFENSES={
  veteran:{radius:180,posts:[['hoplite',610,320],['archer',684,322]]},
  legend:{radius:220,posts:[['hoplite',610,320],['archer',680,319],['hoplite',607,390],['archer',689,407]],tower:{x:640,y:451}},
};
let defenseCalled=false;
const timeLabel=seconds=>Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
const BS={dock:[100,0,350,48,44,8],house:[50,0,220,48,42,5],barracks:[100,0,400,70,55,8],temple:[100,50,350,65,60,9],tower:[80,50,320,34,66,8],town:[0,0,1000,100,75,1]},US={dragon:[0,150,75,10,240,22,145,105,12],warship:[0,100,60,0,170,15,130,72,10],villager:[50,0,0,0,60,6,25,62,4],hoplite:[60,0,40,0,125,17,28,70,5],archer:[0,40,40,0,65,10,125,65,5],minotaur:[100,0,0,10,260,35,30,58,7],cavalry:[75,0,45,0,155,21,28,100,6],ballista:[0,100,60,0,95,20,170,42,8],chimera:[150,0,0,25,320,44,33,95,10],parker:[0,0,0,0,65,0,0,130,0]};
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
const UNIT_AGE={dragon:2,warship:1,cavalry:1,ballista:2,chimera:3};
const UNIT_BUILDING={dragon:'dock',warship:'dock',villager:'town',hoplite:'barracks',archer:'barracks',minotaur:'temple',cavalry:'barracks',ballista:'barracks',chimera:'temple'};
const UNIT_NAMES={dragon:'Dragon Boat',warship:'Warship',villager:'Villager',hoplite:'Hoplite',archer:'Toxotes',minotaur:'Minotaur',cavalry:'Hippikon',ballista:'Petrobolos',chimera:'Chimera',parker:'Parker'};
const trainable=Object.keys(US).filter(k=>k!=='parker');
const combatant=u=>u.k!=='villager'&&u.k!=='parker';
const naval=k=>k==='dragon'||k==='warship';
const water=p=>p.x>=450&&p.x<=570;
const bridge=p=>p.y>=255&&p.y<=310||p.y>=395&&p.y<=450;
const boatPoint=p=>({x:Math.max(465,Math.min(555,p.x)),y:Math.max(25,Math.min(WORLD_H-25,p.y))});
let dragonReady=0;
const ranged=k=>naval(k)||k==='archer'||k==='ballista';
const large=k=>naval(k)||k==='minotaur'||k==='chimera'||k==='cavalry'||k==='ballista';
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
const FAMILY={grove:{name:'Sylvie · Guardian of the Grove',cost:8,age:1,cooldown:65,description:'Heal villagers by 20 and gather 20% faster for 25s',color:'#a6e5a2'},dawn:{name:'Eli · Bringer of Dawn',cost:0,age:2,cooldown:90,description:'Gain 8 favor and reveal the area around home for 20s',color:'#ffe49b'},hearth:{name:'Elle · Guardian of the Hearth',cost:10,age:1,cooldown:75,description:'Restore 100 health to each friendly building',color:'#ffb886'}};
let familyUntil={},familyReady={},hunterUsed=false;
function familyWait(k){return Math.max(0,Math.ceil((familyReady[k]||0)-clock))}
function canFamily(k){const a=FAMILY[k];return !!patron&&!paused&&!over&&ageIndex>=a.age&&R[3]>=a.cost&&!familyWait(k)&&!!town(0)}
function familyCast(k){if(!canFamily(k))return;const a=FAMILY[k],h=town(0);R[3]-=a.cost;familyReady[k]=clock+a.cooldown;familyUntil[k]=clock+(k==='grove'?25:k==='dawn'?20:5);
 if(k==='grove')for(const u of U)if(!u.side&&u.k==='villager')u.hp=Math.min(u.max,u.hp+20);
 if(k==='dawn'){R[3]+=8;refreshVision()}
 if(k==='hearth')for(const b of B)if(!b.side&&b.hp)b.hp=Math.min(b.max,b.hp+100);
 effects.push({x:h.x,y:h.y,radius:85,color:a.color,time:2,total:2});soundEffect('cast');msg(a.name+' blesses your kingdom.');update();}
function hunterGuard(b){if(hunterUsed||b.side||b.k!=='town'||b.hp>b.max*.25)return;hunterUsed=true;b.hp=Math.min(b.max,b.hp+250);familyUntil.hunter=clock+12;effects.push({x:b.x,y:b.y,radius:100,color:'#fff0c7',time:3,total:3});soundEffect('cast');msg('Hunter, the Eternal Guardian, watches over your home.');}

const campaignGoal=document.querySelector('#campaign-goal');
const CAMPAIGN_NAME='Kingdom of Jeff';
const shrineNote=document.querySelector('#shrine-note');
const VICTORY_NOTE='Of all the kingdoms you could build, my favorite is the little one we built together.\n— Elle';
const campaignMilestones=[
  {key:'temple',goal:'Build a Temple to earn favor',done:'Temple raised'},
  {key:'dragon',goal:'Reach the Heroic Age and train a Dragon Boat at your Dock',done:'Dragon Boat launched'},
  {key:'victory',goal:'Take the rival Town Center across the river',done:'Home defended'},
];
const campaignProgress=new Set();
let gameMode='skirmish';
function shrinePosition(){
  const home=town(0);
  return home?{x:home.x-94,y:home.y-56}:null;
}
function tendMemorial(u){
  if(gameMode!=='campaign'||campaignProgress.has('shrine'))return;
  const shrine=shrinePosition();
  if(!shrine||d(u,shrine)>28)return;
  campaignProgress.add('shrine');
  if(shrineNote){shrineNote.hidden=false;shrineNote.open=true}
  effects.push({...shrine,radius:26,color:'#ffe2a4',time:2,total:2});
  soundEffect('treasure');
  msg('Parker found Hunter’s shrine.');
}
function updateCampaign(){
  const active=gameMode==='campaign'&&!!patron;
  if(active&&has('temple'))campaignProgress.add('temple');
  if(!campaignGoal)return;
  campaignGoal.hidden=!active;
  if(!active)return;
  const next=campaignMilestones.find(m=>!campaignProgress.has(m.key));
  const earned=campaignMilestones.filter(m=>campaignProgress.has(m.key)).map(m=>m.done);
  if(campaignProgress.has('shrine'))earned.push('Hunter’s shrine found');
  const copy=over?CAMPAIGN_NAME+(town(0)?' complete':' ended'):CAMPAIGN_NAME+' · '+next.goal+'.';
  const detail=earned.length?'\n'+earned.map(label=>'✓ '+label).join('   '):'';
  if(campaignGoal.textContent!==copy+detail)campaignGoal.textContent=copy+detail;
}

// Recorded original instrumental loop for reliable mobile media playback.
const musicTrack=document.querySelector('#music-track'),musicButton=document.querySelector('#music-toggle');
const sfxButton=document.querySelector('#sfx-toggle');
let musicEnabled=true,musicState='ready',musicAttempt=0;
let audioCtx=null,sfxEnabled=true;
function updateMusicButton(){
  if(!musicButton)return;
  const label=['playing','loading'].includes(musicState)?'Music on':'Music off';
  if(musicButton.textContent!==label)musicButton.textContent=label;
  musicButton.setAttribute?.('aria-pressed',String(musicState==='playing'));
  musicButton.title=musicState==='error'?'Music could not load. Tap to retry.':musicState==='blocked'?'Playback was blocked. Tap to play.':musicState==='playing'?'Pause background music':'Play background music';
}
function playMusic(){
  if(!musicEnabled||!musicTrack||document.hidden)return;
  if(!musicTrack.paused&&['playing','loading'].includes(musicState))return;
  const attempt=++musicAttempt;
  musicState='loading';updateMusicButton();
  musicTrack.muted=false;
  musicTrack.volume=.64;
  const failed=err=>{
    if(attempt!==musicAttempt)return;
    musicState=err?.name==='NotAllowedError'?'blocked':'error';updateMusicButton();
  };
  try{
    if(musicTrack.error)musicTrack.load();
    const playback=musicTrack.play();
    Promise.resolve(playback).then(()=>{
      if(attempt===musicAttempt&&!musicTrack.paused){musicState='playing';updateMusicButton()}
    },failed);
  }catch(err){failed(err)}
}
function pauseMusic(rewind=false,state='paused'){
  ++musicAttempt;
  if(musicTrack){musicTrack.pause();if(rewind)try{musicTrack.currentTime=0}catch{}}
  musicState=musicEnabled?state:'off';updateMusicButton();
}
if(musicTrack&&musicButton){
  musicTrack.addEventListener('playing',()=>{if(musicEnabled&&!musicTrack.paused){musicState='playing';updateMusicButton()}});
  musicTrack.addEventListener('waiting',()=>{if(!musicTrack.paused){musicState='loading';updateMusicButton()}});
  musicTrack.addEventListener('pause',()=>{if(musicState==='playing'||musicState==='loading'){musicState=musicEnabled?'paused':'off';updateMusicButton()}});
  musicTrack.addEventListener('error',()=>{if(musicEnabled){musicState='error';updateMusicButton()}});
  musicButton.onclick=()=>{
    if(musicState==='playing'||musicState==='loading'){
      musicEnabled=false;pauseMusic(false,'off');
    }else{
      musicEnabled=true;playMusic();unlockAudio();
    }
  };
  updateMusicButton();
}
const battleCooldowns={steel:.105,shield:.14,volley:.12,siege:.24,beast:.3,collapse:.3};
const lastBattleCue=new Map();
const lastVoiceVariant={};
const voiceVariants={select:['select','select2','select3'],order:['order','order2','order3'],gather:['gather','gather2']};
const cueNames=['select2','select3','order2','order3','gather2','select','order','gather','wood','gold','food','build','cast','raid','age','victory','defeat','treasure','recruit',...Object.keys(battleCooldowns)];
const cueBuffers=new Map(),activeCues=new Set();let cueLoading=false,lastVoice=-Infinity,lastGather=-Infinity;
function loadCues(){
  if(cueLoading||!audioCtx)return;cueLoading=true;
  Promise.allSettled(cueNames.map(async k=>{const r=await fetch('./sfx-'+k+'.wav');if(!r.ok)throw Error(k);cueBuffers.set(k,await audioCtx.decodeAudioData(await r.arrayBuffer()))})).then(()=>{cueLoading=false});
}
function stopCues(){for(const source of activeCues)try{source.stop()}catch{}activeCues.clear()}
function unlockAudio(){
  try{
    if(!sfxEnabled)return;
    const AC=typeof AudioContext!=='undefined'?AudioContext:typeof webkitAudioContext!=='undefined'?webkitAudioContext:null;
    if(!AC)return;
    if(!audioCtx){audioCtx=new AC();loadCues()}
    if(audioCtx.state!=='running'&&audioCtx.state!=='closed')return audioCtx.resume().catch(()=>{});
  }catch{}
}
function updateSfxButton(){
  if(!sfxButton)return;
  sfxButton.textContent=sfxEnabled?'SFX on':'SFX off';
  sfxButton.setAttribute('aria-pressed',String(sfxEnabled));
}
if(sfxButton){
  sfxButton.onclick=()=>{
    sfxEnabled=!sfxEnabled;
    updateSfxButton();
    if(!sfxEnabled){stopCues();return}
    const resumed=unlockAudio();
    Promise.resolve(resumed).then(()=>soundEffect('shield',{preview:true}));
  };
  updateSfxButton();
}
function tone(freq,dur,vol,type='sine',delay=0){
  if(!audioCtx||audioCtx.state!=='running')return;
  try{
    const t=audioCtx.currentTime+delay,o=audioCtx.createOscillator(),v=audioCtx.createGain();
    o.type=type;o.frequency.setValueAtTime(freq,t);
    v.gain.setValueAtTime(.0001,t);v.gain.linearRampToValueAtTime(vol,t+Math.min(.018,dur/3));v.gain.exponentialRampToValueAtTime(.0001,t+dur);
    o.connect(v);v.connect(audioCtx.destination);activeCues.add(o);
    o.onended=()=>{activeCues.delete(o);o.disconnect();v.disconnect()};o.start(t);o.stop(t+dur+.02);
  }catch{}
}
function soundEffect(k,{preview=false}={}){
  if(!sfxEnabled||!audioCtx||audioCtx.state!=='running')return;
  const now=audioCtx.currentTime;
  const battle=battleCooldowns[k];
  if(battle&&!preview){
    if(now-(lastBattleCue.get(k)??-Infinity)<battle||activeCues.size>=8)return;
    lastBattleCue.set(k,now);
  }
  if(['select','order','gather'].includes(k)){if(now-lastVoice<.65)return;lastVoice=now}
  if(['wood','gold','food'].includes(k)){if(now-lastGather<1.1)return;lastGather=now}
  const variants=voiceVariants[k];
  const available=variants?.filter(v=>cueBuffers.has(v));
  const choices=available?.filter(v=>v!==lastVoiceVariant[k]);
  const chosen=choices?.length?choices[Math.floor(Math.random()*choices.length)]:available?.[0]||k;
  if(variants)lastVoiceVariant[k]=chosen;
  const buffer=cueBuffers.get(chosen);
  if(buffer){try{
    const source=audioCtx.createBufferSource(),gain=audioCtx.createGain();source.buffer=buffer;
    gain.gain.value=battle ? .40 : ['select','order','gather'].includes(k) ? .55 : ['wood','gold','food'].includes(k) ? .20 : .48;
    if(battle)source.playbackRate.value=.92+Math.random()*.16;
    source.connect(gain);gain.connect(audioCtx.destination);activeCues.add(source);
    source.onended=()=>{activeCues.delete(source);source.disconnect();gain.disconnect()};source.start();return;
  }catch{}}
  const cues={select:[392,523],order:[330,440],gather:[330,392],steel:[270],shield:[153],volley:[530],siege:[87],beast:[115,83],collapse:[85,63],build:[220,330,440],recruit:[330,392,523],treasure:[392,523,659],cast:[262,392,523,659],raid:[110,110,147],age:[294,392,440,587],victory:[294,370,440,587],defeat:[294,262,196]};
  (cues[k]||[]).forEach((f,i)=>tone(f,.16,battle ? .078 : .035,'triangle',i*.09));
}
let ageIndex=0,research=null,completed=new Set(),activePanel='choose';
// Grid-based shroud, explored-memory and current line-of-sight.
const CELL=20,COLS=Math.ceil(WORLD_W/CELL),ROWS=Math.ceil(WORLD_H/CELL);
let seen=new Uint8Array(COLS*ROWS),visible=new Uint8Array(COLS*ROWS),rememberedBuildings=new Map(),exploredPercent=0,nextVision=0;
const VISION={villager:110,hoplite:145,archer:175,minotaur:150,cavalry:180,ballista:190,chimera:175,parker:200,town:265,tower:210,house:95,barracks:125,temple:125};
let treasures=[],enemyResources=[0,0,0,0],enemyQueue=null,enemySpent=0;
const TREASURES=[
  {x:610,y:80,loot:[0,40,0,0],label:'40 wood'},
  {x:605,y:530,loot:[0,0,35,0],label:'35 gold'},
  {x:865,y:90,loot:[0,0,0,5],label:'5 favor'},{x:395,y:810,loot:[0,35,0,0],label:'35 wood'},{x:790,y:820,loot:[0,0,30,0],label:'30 gold'}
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
  if(familyUntil.dawn>clock&&town(0))reveal(town(0),370);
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
  const safe=p=>!obstacleAt(p)&&scoutPathSafe(u,p);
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
      soundEffect('treasure');msg('Parker found treasure! +'+t.label+'.');
    }
  }
  tendMemorial(u);
}

const NAV_SIZE=20,NAV_COLS=Math.ceil(WORLD_W/NAV_SIZE),NAV_ROWS=Math.ceil(WORLD_H/NAV_SIZE);
let navGrid=new Uint8Array(NAV_COLS*NAV_ROWS),navRevision=0,navSignature='',obstacles=[],navLinks=[];
const clampPoint=p=>({x:Math.max(12,Math.min(WORLD_W-12,p.x)),y:Math.max(20,Math.min(WORLD_H-20,p.y))});
function footprint(b){
  return {x:b.x,y:b.y,hx:b.w*.5,hy:b.h*.32};
}
function obstacleAt(p){
  if(water(p)&&!bridge(p))return true;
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
  if(naval(u.k)){const p=boatPoint(target),dist=d(u,p),amount=Math.min(dist,unitSpeed(u)*dt);if(dist){u.x+=(p.x-u.x)*amount/dist;u.y+=(p.y-u.y)*amount/dist;}return dist<=amount+.01;}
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
function invadingTroops(){
  const defense=DEFENSES[difficulty];
  if(!defense)return [];
  const strongpoints=B.filter(b=>b.side&&b.hp&&['town','tower','barracks'].includes(b.k));
  return U.filter(u=>{
    if(u.side||!u.hp||u.k==='parker'||naval(u.k)||u.x<570)return false;
    if(!combatant(u)&&!(u.target?.side&&u.target.hp))return false;
    return strongpoints.some(b=>d(u,b)<=defense.radius);
  });
}
function enemyRecruitment(dt,invaders){
  if(enemyQueue){
    const b=B.find(b=>b.side&&b.hp&&b.k==='barracks'&&b.p===1);
    if(!b){enemyQueue.cost.forEach((v,i)=>enemyResources[i]+=v);enemyQueue=null}
    else{
      enemyQueue.remaining-=dt*BALANCE.trainRate;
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
  const threats=invaders.length?invaders:U.filter(u=>!u.side&&u.hp&&combatant(u)&&B.some(f=>f.side&&f.hp&&d(f,u)<200));
  const melee=threats.filter(u=>!ranged(u.k)).length,rangedCount=threats.length-melee;
  let k=threats.length>=2?(melee>rangedCount?'archer':'hoplite'):(Math.floor(clock/BALANCE.spawnInterval)%2?'hoplite':'archer');
  const affordable=k=>US[k].slice(0,4).every((v,i)=>enemyResources[i]>=v);
  if(!affordable(k))k=k==='hoplite'?'archer':'hoplite';
  if(!affordable(k))return;
  const cost=US[k].slice(0,4);cost.forEach((v,i)=>{enemyResources[i]-=v;enemySpent+=v});
  enemyQueue={k,cost,remaining:US[k][8]};
}
let U,B,R,Q,S,mode,paused,over,clock,raid,spawn,last=0,shots=[],uid=0;const d=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),msg=s=>status.textContent=s;function unit(k,x,y,side){return{id:uid++,k,x,y,side,hp:US[k][4],max:US[k][4],cd:0,carry:0}}function building(k,x,y,side,p=1){let a=BS[k],hp=side&&k==='town'?750:a[2]*(!side&&completed.has('stone')?1.25:1)*(!side&&patron==='hades'?1.1:1);return{k,x,y,side,p,hp,max:hp,w:a[3],h:a[4],structure:true,cd:0}}const town=s=>B.find(b=>b.side===s&&b.k==='town'&&b.hp>0),has=k=>B.some(b=>b.side===0&&b.k===k&&b.hp>0&&b.p===1),cap=()=>10+5*B.filter(b=>b.side===0&&b.k==='house'&&b.hp>0&&b.p===1).length,count=()=>U.filter(u=>!u.side&&u.hp>0&&u.k!=='parker').length+Q.length;const afford=a=>a.every((v,i)=>R[i]>=v),pay=a=>a.forEach((v,i)=>R[i]-=v),bc=k=>[0,BS[k][0],BS[k][1],0];function reset(){resetCamera();dragonReady=0;familyUntil={};familyReady={};hunterUsed=false;pauseMusic(true,'ready');uid=0;enemyResources=[180,130,130,0];enemyQueue=null;enemySpent=0;navSignature='';seen.fill(0);visible.fill(0);rememberedBuildings=new Map();exploredPercent=0;nextVision=0;treasures=TREASURES.map(t=>({...t,collected:false}));patron=null;powerAim=null;powerCooldowns={};effects=[];ageIndex=0;research=null;completed=new Set();activePanel='choose';R=[350,300,200,0];U=[unit('villager',165,365,0),unit('villager',215,380,0),unit('villager',265,365,0),unit('hoplite',310,310,0),unit('parker',325,390,0),unit('hoplite',650,355,1),unit('hoplite',750,390,1),unit('archer',690,205,1),unit('villager',720,445,1),unit('villager',820,460,1),unit('villager',835,285,1)];B=[building('town',220,285,0),building('town',720,285,1),building('barracks',775,185,1),building('tower',625,285,1),building('house',820,355,1),building('dock',590,150,1)];Q=[];S=[];shots=[];mode=null;paused=over=false;clock=0;raid=BALANCE.firstRaid;spawn=BALANCE.firstSpawn;refreshNavigation(true);U.filter(u=>u.side&&u.k==='villager').forEach((u,i)=>assignWorker(u,[N[6],N[4],N[5]][i],i));refreshVision();msg('Choose a patron god to start. The raid timer will not begin until you choose.');setPanel('choose');update()}function nearest(o,a,r=Infinity){let best=null;for(let v of a){let n=d(o,v);if(n<r){best=v;r=n}}return best}function move(u,t,dt,stop=0){if(d(u,t)<=stop+0.5&&!obstacleAt(u))return true;return travel(u,t,dt)}function unitSpeed(u){
  return US[u.k][7]*(!u.side&&patron==='poseidon'&&u.k==='cavalry'?1.15:1)*(!u.side&&u.boostUntil>clock?1.35:1);
}
function choosePatron(key){
  if(patron||!GODS[key])return;
  BALANCE=DIFFICULTIES[difficulty];
  raid=BALANCE.firstRaid;
  spawn=BALANCE.firstSpawn;
  enemyResources=[...BALANCE.treasury];
  const stronghold=town(1);
  if(stronghold)stronghold.max=stronghold.hp=BALANCE.townHealth;
  defenseCalled=false;
  const defense=DEFENSES[difficulty];
  if(defense){
    for(const [kind,x,y] of defense.posts){
      const defender=unit(kind,x,y,1);
      defender.defensePost={x,y};
      U.push(defender);
    }
    if(defense.tower){
      B.push(building('tower',defense.tower.x,defense.tower.y,1));
      refreshNavigation(true);
    }
  }
  patron=key;paused=false;lastBattleCue.clear();playMusic();unlockAudio();soundEffect('select');
  if(key==='hades')for(let b of B)if(!b.side&&b.hp>0){b.max*=1.1;b.hp*=1.1}
  setPanel('base');
  msg(gameMode==='campaign'
    ?'The kingdom begins on the west bank. Near home, a small shrine waits for Parker.'
    :GODS[key].name+' blesses your settlement. First raid in '+timeLabel(raid)+'.');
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
  R[3]-=power.cost;powerCooldowns[key]=clock+power.cooldown;powerAim=null;soundEffect('cast');
  msg(power.name+(key==='harvest'?': resources granted!':' affected '+countAffected+' target'+(countAffected===1?'':'s')+'!'));
  update();return true;
}
function hit(a,b,n){
  if(b.k==='parker')return;
  const wasAlive=b.hp>0;
  b.hp=Math.max(0,b.hp-n);
  hunterGuard(b);
  b.hitUntil=clock+.14;
  if(a.k){
    a.attackUntil=clock+.25;
    if(!a.structure)a.facing=b.x>=a.x?1:-1;
  }
  shots.push([a.x,a.y,b.x,b.y,.25,a.k||'storm']);
  if(canSee(b)&&canSee(a)){
    if(a.k==='ballista')soundEffect('siege');
    else if(a.k==='archer'||a.k==='tower'||naval(a.k))soundEffect('volley');
    else if(a.k==='minotaur'||a.k==='chimera')soundEffect('beast');
    else if(a.k)soundEffect(b.structure||b.k==='hoplite'?'shield':'steel');
    if(wasAlive&&!b.hp&&b.structure)soundEffect('collapse');
  }
}
function formation(p,i,total){
  const cols=Math.min(4,Math.ceil(Math.sqrt(total))),rows=Math.ceil(total/cols);
  const col=i%cols,row=Math.floor(i/cols);
  return {x:Math.max(12,Math.min(WORLD_W-12,p.x+(col-(Math.min(cols,total-row*cols)-1)/2)*24)),
          y:Math.max(20,Math.min(WORLD_H-20,p.y+(row-(rows-1)/2)*24))};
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
    ageIndex=research.key;soundEffect('age');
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
      if(naval(u.k)){aim=boatPoint(p);break}if(!obstacleAt(p)){aim=p;break}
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
      const b=U[j];if(!b.hp||a.side!==b.side||naval(a.k)||naval(b.k))continue;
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
  for(const u of U){u.prevX=u.x;u.prevY=u.y}
  refreshNavigation();
  if(clock>=nextVision)refreshVision();
  effects=effects.filter(e=>(e.time-=dt)>0);
  if(research){research.remaining-=dt;if(research.remaining<=1e-8)finishResearch()}
  for(let b of B){
    if(!b.hp)continue;
    const wasBuilding=b.p<1;b.p=Math.min(1,b.p+dt/BS[b.k][5]);if(wasBuilding&&b.p===1&&!b.side)soundEffect('build');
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
      if(b){
        U.push(naval(q.k)?unit(q.k,470,b.y+25,0):unit(q.k,b.x+(U.length%5-2)*22,Math.min(WORLD_H-25,b.y+65),0));
        if(gameMode==='campaign'&&q.k==='dragon')campaignProgress.add('dragon');
        soundEffect('recruit');
      }
      else US[q.k].slice(0,4).forEach((v,i)=>R[i]+=v);
      Q.shift();
    }
  }
  const invaders=invadingTroops();
  if(invaders.length&&!defenseCalled){
    defenseCalled=true;
    // Call up the first emergency reinforcement immediately. It still costs resources and takes time to train.
    if(!enemyQueue)spawn=Math.min(spawn,clock);
  }
  enemyRecruitment(dt,invaders);
  if(clock>=raid){
    raid+=BALANCE.raidInterval;
    const enemyShips=U.filter(u=>u.side&&naval(u.k)&&u.hp).length;
    if(B.some(b=>b.side&&b.k==='dock'&&b.hp)&&enemyShips<BALANCE.warships&&enemyResources[1]>=100&&enemyResources[2]>=60){
      enemyResources[1]-=100;enemyResources[2]-=60;
      U.push(unit('warship',550,150+enemyShips*28,1));
    }
    const wave=U.filter(u=>u.side&&u.hp&&combatant(u)&&!u.aggressive&&!u.defensePost&&(!invaders.length||naval(u.k))).slice(0,BALANCE.raidSize);
    wave.forEach(u=>{u.aggressive=true;u.target=null;u.t=null});
    if(wave.length){soundEffect('raid');msg('Enemy raid approaching!')}
  }
  // Every unit has an independent target and attack cooldown.
  for(let u of U){
    if(!u.hp)continue;
    if(u.k==='parker'){scoutStep(u,dt);continue}
    u.cd-=dt;
    if(naval(u.k)){
      if(u.target&&(!u.target.hp||(!u.side&&!canSee(u.target))))u.target=null;
      if(!u.target)u.target=nearest(u,[...enemyUnits(u),...B.filter(b=>b.side!==u.side&&b.hp&&(u.side||canSee(b)))],US[u.k][6]);
      if(u.target){engage(u,u.target,dt);if(d(u,u.target)>US[u.k][6]+65)u.target=null;}else if(u.t){if(travel(u,u.t,dt))u.t=null;}else if(u.side||u.aggressive){travel(u,{x:u.side?535:480,y:Math.sin(clock*.035+u.id)*220+295},dt);}
      continue;
    }
    if(u.target&&!u.target.hp)u.target=null;
    if(!u.side&&u.target&&!canSee(u.target)){
      if(u.lastTargetPosition)u.t={...u.lastTargetPosition};
      u.target=null;
    }
    if(!u.side&&u.target)u.lastTargetPosition={x:u.target.x,y:u.target.y};
    if(u.side&&combatant(u)&&!u.aggressive&&(u.defensePost||invaders.length)){
      // Archers target vulnerable ranged troops when they can reach them from the line.
      const rangedTarget=ranged(u.k)?nearest(u,invaders.filter(v=>v.hp&&ranged(v.k)),US[u.k][6]):null;
      u.target=rangedTarget||nearest(u,invaders.filter(v=>v.hp));
      u.t=null;
      if(u.target){engage(u,u.target,dt);continue}
      if(u.defensePost){if(d(u,u.defensePost)>7)move(u,u.defensePost,dt);continue}
    }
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
      if(!u.side&&canSee(u))soundEffect(u.job.k);
      u.carry=Math.min(10,u.carry+dt*(u.side?BALANCE.gatherRate:4*(completed.has('tools')?1.25:1)*(familyUntil.grove>clock?1.2:1)));
      if(u.carry>=10&&town(u.side)){
        u.ret=true;u.t=depositPoint(u);u.nav=null;
      }
    }
  }
  separateUnits(dt);
  for(const u of U){const dx=u.x-(u.prevX??u.x),dy=u.y-(u.prevY??u.y),distance=Math.hypot(dx,dy);u.walking=distance>.02;u.walkPhase=((u.walkPhase||0)+distance*.34)%(Math.PI*2);if(Math.abs(dx)>.08)u.facing=dx<0?-1:1;}
  U=U.filter(u=>u.hp);S=S.filter(u=>u.hp);shots=shots.filter(s=>(s[4]-=dt)>0);
  if(!town(0)||!town(1)){
    const won=!!town(0);
    if(!over){
      pauseMusic();
      soundEffect(won?'victory':'defeat');
      if(won&&gameMode==='campaign')campaignProgress.add('victory');
      over=true;
      msg(won&&gameMode==='campaign'
        ?VICTORY_NOTE
        :won?'Victory!':'Defeat!');
    }
  }
  update();
}
const PALETTE={ink:'#392f25',dust:'#cbb180',ivory:'#f4e5c6',stone:'#dfcfaa',stoneShade:'#afa281',bronze:'#c39a59',gold:'#eacd7d',blue:'#39688e',blueLight:'#7bb6da',red:'#9e4942',redLight:'#ec8b78'};
function rect(x,y,w,h,col){g.fillStyle=col;g.fillRect(x,y,w,h)}
function ell(x,y,a,b,col){g.fillStyle=col;g.beginPath();g.ellipse(x,y,a,b,0,0,Math.PI*2);g.fill()}
function line(x,y,X,Y,col,w=2){g.strokeStyle=col;g.lineWidth=w;g.beginPath();g.moveTo(x,y);g.lineTo(X,Y);g.stroke()}
function poly(points,fill,stroke=null,width=1){
  if(!points.length)return;g.beginPath();g.moveTo(...points[0]);for(let i=1;i<points.length;i++)g.lineTo(...points[i]);g.closePath();
  if(fill){g.fillStyle=fill;g.fill()}if(stroke){g.strokeStyle=stroke;g.lineWidth=width;g.stroke()}
}
function text(t,x,y,s=14,col='#fff0d1'){
  g.font=`bold ${s}px Georgia, serif`;g.textAlign='center';g.textBaseline='alphabetic';
  g.strokeStyle='rgba(23,29,22,.85)';g.lineWidth=3;g.strokeText(t,x,y);g.fillStyle=col;g.fillText(t,x,y);
}
function bar(o,y,w){
  rect(o.x-w/2-1,y-1,w+2,6,'#26271e');rect(o.x-w/2,y,w,4,'#684139');
  rect(o.x-w/2,y,w*Math.max(0,o.hp/o.max),4,o.side?'#df8d77':'#8bc490');
}
function randomAt(i,seed=31415){let n=Math.sin((i+seed)*12.9898)*43758.5453;return n-Math.floor(n)}
let terrainCache=null;
function paintTerrain(ctx){
  const base=ctx.createLinearGradient(0,0,WORLD_W,WORLD_H);base.addColorStop(0,'#708b4d');base.addColorStop(.5,'#8c9b59');base.addColorStop(1,'#667e47');
  ctx.fillStyle=base;ctx.fillRect(0,0,WORLD_W,WORLD_H);
  // Large tonal patches and hundreds of small original hand-drawn-looking ground marks.
  for(let i=0;i<125;i++){
    const x=randomAt(i,2)*WORLD_W,y=randomAt(i,42)*WORLD_H,r=25+randomAt(i,91)*95;
    const grd=ctx.createRadialGradient(x,y,0,x,y,r);
    grd.addColorStop(0,i%3===0?'rgba(203,177,104,.18)':'rgba(48,87,46,.14)');grd.addColorStop(1,'rgba(98,122,61,0)');
    ctx.fillStyle=grd;ctx.fillRect(x-r,y-r,r*2,r*2);
  }
  function road(width,color){
    ctx.lineCap='round';ctx.lineJoin='round';ctx.strokeStyle=color;ctx.lineWidth=width;
    ctx.beginPath();ctx.moveTo(-30,275);ctx.bezierCurveTo(125,235,300,325,450,278);ctx.bezierCurveTo(620,232,760,318,WORLD_W+40,280);ctx.stroke();
  }
  road(45,'rgba(153,137,83,.36)');road(32,'#b9a574');road(25,'#c5b07d');road(15,'#cdb98a');
  for(let i=0;i<3200;i++){
    const x=randomAt(i,100)*WORLD_W,y=randomAt(i,101)*WORLD_H,r=.5+randomAt(i,92)*1.9;
    ctx.fillStyle=i%4===0?'rgba(224,212,150,.35)':i%3===0?'rgba(52,91,46,.23)':'rgba(48,62,35,.15)';
    ctx.beginPath();ctx.ellipse(x,y,r*1.65,r*.7,0,0,Math.PI*2);ctx.fill();
    if(i%11===0&&Math.abs(y-280)>32){
      ctx.strokeStyle='rgba(47,94,43,.38)';ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-2,y-5);ctx.moveTo(x,y);ctx.lineTo(x+3,y-4);ctx.stroke();
    }
    if(i%47===0&&Math.abs(y-280)>32){ctx.fillStyle=i%2?'#eddb93':'#dcd9c3';ctx.fillRect(x,y,2,2)}
  }
  const river=ctx.createLinearGradient(450,0,570,0);river.addColorStop(0,'#477f82');river.addColorStop(.5,'#315e78');river.addColorStop(1,'#477f82');ctx.fillStyle=river;ctx.fillRect(450,0,120,WORLD_H);
  for(let i=0;i<195;i++){const x=455+randomAt(i,710)*100,y=randomAt(i,711)*WORLD_H;ctx.strokeStyle='rgba(180,220,212,.22)';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+10,y+3);ctx.stroke();}
  for(const y of [255,395]){ctx.fillStyle='#76553b';ctx.fillRect(443,y,134,55);ctx.fillStyle='#b79564';ctx.fillRect(443,y+5,134,45);for(let x=446;x<577;x+=9){ctx.strokeStyle='#886747';ctx.beginPath();ctx.moveTo(x,y+5);ctx.lineTo(x,y+50);ctx.stroke();}}
}
function ground(){
  if(!terrainCache){
    const temp=document.createElement('canvas');
    if(temp&&typeof temp.getContext==='function'){
      temp.width=WORLD_W;temp.height=WORLD_H;const ctx=temp.getContext('2d');if(ctx){paintTerrain(ctx);terrainCache=temp}
    }
  }
  if(terrainCache)g.drawImage(terrainCache,0,0);
  else{rect(0,0,WORLD_W,WORLD_H,'#819b58');line(0,285,900,285,'#b9ae7b',30)}
}
function tree(x,y,t){
  const s=.87+t*.12;g.save();g.translate(x,y);g.scale(s,s);
  ell(10,6,22,9,'rgba(32,49,29,.23)');
  poly([[-4,7],[5,7],[4,-21],[-3,-21]],'#8d6745','#755136');line(1,5,1,-18,'#b09564',2);
  line(1,-11,-8,-22,'#6d573a',3);line(1,-14,11,-29,'#6d573a',3);
  ell(-7,-16,17,18,'#385f37');ell(10,-18,17,20,'#45683a');ell(0,-29,19,19,'#527c42');
  ell(-9,-28,12,12,'#6f904d');ell(5,-38,12,11,'#88a263');ell(10,-25,10,11,'#658c47');
  for(let j=0;j<6;j++){let a=j*2.19;ell(Math.cos(a)*11,-28+Math.sin(a)*12,3.2,1.8,j%2?'#91a96b':'#456e39')}
  g.restore();
}
function rock(x,y,s){
  g.save();g.translate(x,y);g.scale(s,s);
  ell(4,4,18,8,'rgba(46,49,29,.25)');
  poly([[-18,1],[-9,-16],[6,-20],[17,-7],[15,7],[-8,10]],'#817b65','#625e4e');
  poly([[-15,0],[-9,-16],[6,-20],[12,-7],[-1,-3]],'#b8ad87');
  poly([[-5,-11],[1,-16],[9,-11],[4,-4],[-3,-2]],'#d5ae48','#ae8730');
  poly([[-11,4],[-4,0],[3,4],[-3,8]],'#e3c470','#ae8730');
  line(6,-15,10,-11,'#fae39b',2);line(-8,3,-4,1,'#f9e3a1',2);
  g.restore();
}
function shrub(x,y,s){
  g.save();g.translate(x,y);g.scale(s,s);
  ell(3,4,18,9,'rgba(34,53,30,.22)');
  ell(-6,0,15,11,'#476e36');ell(6,-4,15,13,'#527d41');ell(-3,-8,13,10,'#769c47');
  for(let j=0;j<8;j++){let a=j*2.4,xx=Math.cos(a)*(5+j%3*4),yy=-5+Math.sin(a)*8;ell(xx,yy,3,3,'#9b3b43');ell(xx-.6,yy-.7,1,1,'#e28b82')}
  g.restore();
}
function drawResource(n){
  ell(n.x,n.y+8,n.r*.88,n.r*.5,'rgba(86,80,42,.18)');
  const count=n.k==='wood'?6:7,items=[];
  for(let i=0;i<count;i++){let a=i*2.4;items.push({x:n.x+Math.cos(a)*n.r*.57,y:n.y+Math.sin(a)*n.r*.46,t:.35+randomAt(i,n.x+n.y)*.9})}
  for(const v of items.sort((a,b)=>a.y-b.y)){if(n.k==='wood')tree(v.x,v.y,v.t);else if(n.k==='gold')rock(v.x,v.y,v.t);else shrub(v.x,v.y,v.t)}
  text(n.k==='wood'?'Olive grove':n.k==='gold'?'Gold mine':'Berry bushes',Math.max(53,Math.min(WORLD_W-53,n.x)),Math.min(WORLD_H-10,n.y+n.r+12),14);
}
function faction(b){return b.side?{main:PALETTE.red,highlight:PALETTE.redLight}:{main:PALETTE.blue,highlight:PALETTE.blueLight}}
function buildingFoundation(x,y,w,h){
  ell(x+11,y+12,w*.67,h*.23,'rgba(27,38,27,.29)');
  poly([[x-w/2-5,y+h*.28],[x+w/2+5,y+h*.28],[x+w/2+15,y+h*.12],[x-w/2+5,y+h*.12]],'#b9ad8b','#928566');
  poly([[x-w/2-5,y+h*.28],[x+w/2+5,y+h*.28],[x+w/2+5,y+h*.36],[x-w/2-5,y+h*.36]],'#b4a589');
  line(x-w/2-5,y+h*.36,x+w/2+5,y+h*.36,'#d8c9a7',2);
}
function stoneFront(x,y,w,h,depth=13){
  const left=x-w/2,right=x+w/2,bottom=y+h*.22,top=y-h*.33;
  poly([[left,top],[right,top],[right,bottom],[left,bottom]],'#dfd0ad','#a99a7a');
  poly([[right,top],[right+depth,top-8],[right+depth,bottom-8],[right,bottom]],'#b5a789','#9f9273');
  for(let i=1;i<4;i++){
    let yy=top+(bottom-top)*i/4;line(left+1,yy,right-1,yy,'rgba(154,142,108,.27)',1);
    line(right,yy,right+depth,yy-8,'rgba(110,99,76,.22)',1);
    for(let j=1;j<4;j++){let xx=left+j*w/4+(i%2?3:-3);line(xx,yy-(bottom-top)/4,xx,yy,'rgba(160,144,115,.19)',1)}
  }
  return{left,right,bottom,top,depth};
}
function columns(a,count){
  for(let i=0;i<count;i++){
    const x=a.left+5+i*(a.right-a.left-10)/Math.max(1,count-1),w=5+(a.right-a.left)/45;
    rect(x-w/2,a.top,w,a.bottom-a.top,'#f5e8cc');rect(x+w/2-2,a.top,2,a.bottom-a.top,'#b7aa90');
    rect(x-w/2-2,a.top-2,w+4,4,'#fff0d2');rect(x-w/2-2,a.bottom-3,w+4,4,'#f2dfbf');
  }
}
function tiledRoof(a,x,h,team,temple=false){
  const eave=a.top-2,peak=eave-h*.38,depth=a.depth+4,l=a.left-5,r=a.right+5;
  const tile=temple?'#b56347':'#b66d4b',tileDark='#884a37';
  poly([[l,eave],[x,peak],[r,eave]],'#ebd9b5','#ac9777');
  poly([[x,peak],[x+depth,peak-9],[r+depth,eave-9],[r,eave]],tile,tileDark);
  poly([[l,eave],[x,peak],[x+depth,peak-9],[l+depth,eave-9]],'#cf8c60',tileDark);
  for(let i=1;i<7;i++){
    let f=i/7;let ax=x+(r-x)*f,ay=peak+(eave-peak)*f;line(ax,ay,ax+depth,ay-9,'#864b37',1.1)
  }
  for(let i=1;i<5;i++){let f=i/5;line(l+(x-l)*f,eave+(peak-eave)*f,l+depth+(x-l)*f,eave-9+(peak-eave)*f,'#ae6948',.9)}
  line(l,eave,r,eave,'#f0d5a1',3);line(x,peak,x+depth,peak-9,'#e5ac79',2);
  if(temple){poly([[x-6,eave-2],[x,eave-9],[x+6,eave-2]],team.main,'#b48d53');ell(x,eave-5,2,2,'#f1d47a')}
}
function teamFlag(x,y,team,size=12){
  line(x,y+10,x,y-11,'#6b5235',1.8);
  poly([[x,y-10],[x+size,y-8],[x+size*.65,y-3],[x+size,y+1],[x,y]],team.main,'#ecd19a',.8);
}
function drawBuilding(b){
  const {x,y,w,h}=b,team=faction(b);if(b.k==='dock'){const dx=b.side?-1:1;rect(x-18,y-18,36,36,'#765338');rect(Math.min(x,x+dx*42),y-9,42,18,'#ae8958');for(let i=0;i<5;i++)line(x+dx*i*9,y-9,x+dx*i*9,y+9,'#77563b',1);teamFlag(x,y-22,team);bar(b,y-35,42);if(b.p<1)text(Math.round(b.p*100)+'%',x,y+25,12);return;}buildingFoundation(x,y,w,h);
  if(b.p<1){
    rect(x-w/2,y-h*.15,w,h*.36,'#b49a67');
    for(let i=0;i<5;i++){const bx=x-w/2+i*w/4;line(bx,y+h*.24,bx,y-h*.6,'#775030',3);line(bx-5,y-h*.08,bx+5,y-h*.08,'#ba8c55',2)}
    line(x-w/2,y-h*.55,x+w/2,y+h*.2,'#826341',3);line(x+w/2,y-h*.55,x-w/2,y+h*.2,'#826341',3);
    rect(x-w/2,y+h*.46,w,4,'#554636');rect(x-w/2,y+h*.46,w*b.p,4,PALETTE.gold);text('Building '+Math.round(b.p*100)+'%',x,y+h*.68,12);return;
  }
  if(b.k==='tower'){
    const bottom=y+h*.24,top=y-h*.72,l=x-w/2,r=x+w/2;
    poly([[l,top],[r,top],[r,bottom],[l,bottom]],'#dfcfaa','#a8997a');
    poly([[r,top],[r+12,top-8],[r+12,bottom-8],[r,bottom]],'#ae9d80','#948367');
    for(let i=1;i<5;i++){let yy=top+(bottom-top)*i/5;line(l,yy,r,yy,'#b8a98a',1)}
    rect(x-3,top+18,6,13,'#706347');rect(l-4,top-2,w+8,8,'#f1dfb9');
    for(let i=0;i<3;i++)rect(l-3+i*(w+3)/3,top-10,7,10,'#e5d5af');
    teamFlag(x+7,top-10,team);if(b.hp<b.max)bar(b,top-27,w);
  }else{
    const a=stoneFront(x,y,w,h),temple=b.k==='temple'||b.k==='town';
    if(temple){
      rect(x-w*.14,a.top+9,w*.28,a.bottom-a.top-9,'#6c6049');
      rect(x-w*.1,a.top+14,w*.2,a.bottom-a.top-14,'#504935');columns(a,b.k==='town'?5:4);
    }else{
      const doorW=b.k==='barracks'?14:10;
      rect(x-doorW/2,a.bottom-h*.31,doorW,h*.31,'#755943');line(x,a.bottom-h*.31,x,a.bottom,'#b28f61',1.4);
      rect(a.left+7,a.top+9,8,8,'#6d654c');line(a.left+11,a.top+9,a.left+11,a.top+17,'#ddcb9f',1);
      if(b.k==='barracks'){
        ell(a.right-12,a.bottom-9,7,8,'#be985b');ell(a.right-12,a.bottom-9,5,6,team.main);ell(a.right-12,a.bottom-9,2,2,'#e4c87e');
      }
    }
    tiledRoof(a,x,h,team,temple);
    if(b.k==='town'||b.k==='barracks'||b.k==='temple')teamFlag(a.right-3,a.top-7,team,14);
    if(!b.side&&ageIndex>=2&&temple)line(a.left,a.top+1,a.right,a.top+1,ageIndex>=3?'#ffe29a':'#bfa76e',3);
    if(b.k==='temple'){ell(x+w*.46,y+9,6,3,'#bba06d');ell(x+w*.46,y+5,3,5,ageIndex>=3?'#f8e882':'#e59b4e');poly([[x-6,a.top+5],[x,a.top-3],[x+6,a.top+5]],'#d9b25d');}
    if(b.hp<b.max||b.k==='town')bar(b,a.top-h*.38-13,w);
  }
  text(b.k==='town'?'Town Center':b.k==='tower'?'Watchtower':b.k[0].toUpperCase()+b.k.slice(1),x,y+h*.59,13);
}
function drawSelection(u){
  if(S.includes(u)){g.strokeStyle='#ffe6a0';g.lineWidth=2.4;g.beginPath();g.ellipse(u.x,u.y+7,large(u.k)?19:15,large(u.k)?11:9,0,0,Math.PI*2);g.stroke()}
  if(!u.side&&u.boostUntil>clock){g.strokeStyle='#8be7ed';g.lineWidth=2;g.beginPath();g.ellipse(u.x,u.y+8,21,11,0,0,Math.PI*2);g.stroke()}
}
function drawDogSprite(step,collar,guardian=false){
  const fur=guardian?'#f6e5c7':'#fffaf0';
  const shade=guardian?'#d8bb91':'#eae3d2';
  const muzzle=guardian?'#fff4dd':'#f9f5ea';
  if(guardian){
    line(-8,3,-10-step,10,shade,3.5);
    line(1,3,3+step,10,shade,3.5);
    poly([[8,-15],[13,-24],[16,-13]],shade);
  }
  line(-12,3,-14+step,10,shade,4);
  line(4,3,6-step,10,fur,4);
  ell(-3,-2,15,9,fur);
  ell(3,4,9,4,shade);
  ell(11,-8,8,8,fur);
  ell(15,-5,7,4,muzzle);
  ell(19,-6,2.5,2.5,'#342d25');
  ell(12,-10,1.5,1.5,'#332c23');
  poly([[4,-12],[7,-24],[13,-13]],fur,shade);
  poly([[7,-14],[8,-21],[10,-14]],shade);
  g.strokeStyle=fur;g.lineWidth=5;g.lineCap='round';
  g.beginPath();g.arc(-19,-12,8,Math.PI*.2+Math.sin(clock*6)*.2,Math.PI*1.85);g.stroke();
  g.lineCap='butt';
  if(guardian){
    poly([[4,-7],[7,-7],[12,2],[8,4]],collar,'#82372c',.8);
    ell(10,3,1.6,1.9,'#e7b447');
  }else poly([[3,-6],[12,-5],[9,1],[4,1]],collar,'#d0dddc');
}
function drawUnit(u){
  const {x,y,k}=u,team=faction(u),walking=u.walking||false,phase=u.walkPhase||0,step=walking?Math.sin(phase)*4:0,bob=walking?Math.abs(Math.sin(phase))*1.7:0,face=u.facing===-1?-1:1;
  const swing=u.attackUntil>clock?1:0;
  drawSelection(u);
  if(naval(k)){g.save();g.translate(x,y);g.scale(face,1);ell(0,8,28,8,'rgba(170,220,225,.32)');poly([[-29,-4],[29,-4],[22,8],[-21,8]],'#865234','#442f23',2);line(-23,-3,24,-3,team.main,4);for(let i=0;i<5;i++){const px=-19+i*9;ell(px,-8,3,4,'#e7c29a');line(px,-3,px+Math.sin(phase+i*.15)*5,13,'#e1c28d',2);}if(k==='dragon'){line(24,-2,30,-13,'#b7863b',5);ell(32,-15,7,5,'#e8bb58');ell(35,-16,1.5,1.5,'#32291f');poly([[28,-19],[25,-26],[32,-20]],'#d6a34b');ell(-17,-10,5,5,'#b64e3d');}else{line(0,-4,0,-26,'#d0b58a',2);poly([[0,-25],[0,-6],[19,-6]],team.highlight);}g.restore();bar(u,y-34,48);return;}
  ell(x+4,y+9,large(k)?21:k==='parker'?19:12,large(k)?8:5,'rgba(26,39,25,.32)');
  g.save();g.translate(x,y-bob);g.scale(face,1);
  if(k==='parker'){
    drawDogSprite(step,team.main);
  }else if(k==='cavalry'){
    line(-13,3,-15+step,12,'#654c34',4);line(10,4,13-step,12,'#694c35',4);ell(-1,0,18,10,'#97663d');ell(12,-8,8,10,'#a87345');
    poly([[9,-14],[13,-23],[16,-13]],'#795338');ell(18,-5,6,4,'#c29765');ell(14,-11,1.8,1.8,'#413021');line(-18,1,-24,-7,'#68442d',4);
    rect(-9,-4,18,8,team.main);ell(-3,-13,7,11,team.main);ell(-3,-19,7,5,'#c99b67');ell(-3,-25,6,6,'#ead3ad');
    line(-9,-29,10,-29,PALETTE.bronze,3);line(4,-7,21+swing*6,-30,PALETTE.gold,2);
  }else if(k==='ballista'){
    ell(-14,7,7,7,'#594731');ell(13,7,7,7,'#594731');ell(-14,7,4,4,'#cbaf7a');ell(13,7,4,4,'#cbaf7a');
    poly([[-19,-1],[9,-9],[20,-2],[16,6],[-16,6]],'#9c7145','#674a2d');line(-10,-3,5+swing*9,-22,'#c49a64',5);
    line(-2,-9,17,-9,'#dfbf82',2);ell(12+swing*9,-20,5,5,'#a7a391');rect(-6,0,12,4,team.main);
  }else if(k==='chimera'){
    line(-12,3,-16+step,12,'#775239',5);line(10,3,13-step,11,'#9b713a',5);
    ell(0,0,18,12,'#c29b53');ell(-9,-7,12,11,'#c59645');ell(-12,-12,12,12,'#855637');ell(-14,-11,7,7,'#e3ba74');
    ell(-17,-12,2,2,'#362e26');ell(7,-15,7,9,'#d4cabb');line(4,-20,0,-28,'#eee2c8',3);line(10,-20,15,-28,'#eee2c8',3);
    line(13,1,23,-5+swing*3,'#658144',5);ell(25,-6+swing*3,5,4,'#7c9850');rect(-5,-3,10,4,team.main);
  }else{
    let big=k==='minotaur',w=big?10:7;
    line(-w*.5,1,-w*.7+step,11,'#78634c',big?5:4);line(w*.5,1,w*.7-step,11,'#8d6e4e',big?5:4);
    line(-w*.7+step,11,-w*.7+step+4,11,'#56452e',3);line(w*.7-step,11,w*.7-step+4,11,'#56452e',3);
    poly([[-w,-15],[w,-15],[w+2,4],[-w-1,4]],team.main,'#493e30');
    rect(-w,-2,w*2,3,team.highlight);ell(0,-17,w*.8,big?9:6,big?'#9b7451':'#dec09a');
    if(k==='villager'){
      ell(0,-21,7,4,'#716043');ell(0,-23,5.5,3.5,'#b28d54');line(-7,-12,-10,-2+swing*5,'#c8aa83',3);line(7,-12,11,-3,'#d1b58a',3);
      if(u.carry){if(u.job?.k==='wood'){line(8,-1,15,-10,'#835330',4);line(11,2,18,-7,'#bc8c54',4)}else{ell(12,-4,6,7,'#9d754a');ell(12,-8,5,2,u.job?.k==='gold'?'#e5c16c':'#a84b43')}}
    }else if(k==='hoplite'){
      poly([[-6,-14],[6,-14],[8,-5],[0,-2],[-8,-5]],'#b9a06d','#745b3d');
      ell(0,-19,7,7,'#c59f54');rect(-6,-19,12,2,'#70522f');poly([[-5,-24],[0,-28],[5,-24]],team.main,'#b89b67');
      ell(-8,-1,10,11,'#9f7844');ell(-8,-1,8,9,team.main);ell(-8,-1,3,3,'#eac97a');
      line(8,1,13+swing*9,-29+swing*8,'#82572e',2.5);poly([[13+swing*9,-29+swing*8],[9+swing*9,-24+swing*8],[16+swing*9,-23+swing*8]],'#ead6a1');
    }else if(k==='archer'){
      poly([[-7,-13],[4,-16],[7,-4],[-6,-2]],'#aa8b61','#715737');ell(0,-20,6.5,5.5,team.main);
      g.strokeStyle='#593c25';g.lineWidth=2.7;g.beginPath();g.arc(9,-7,12,-1.5,1.5);g.stroke();line(10,-19,10,5,'#e8cc9c',1);
      if(swing){line(3,-7,24,-7,'#f1dfb8',2)}
      line(-8,-7,-12,-22,'#8a653e',4);line(-12,-21,-13,-27,'#c6c3aa',2);
    }else if(big){
      ell(0,-9,12,13,'#8e6747');rect(-12,-1,24,5,team.main);ell(0,-21,10,8,'#9b7350');ell(0,-17,8,4,'#c6a07b');
      line(-6,-25,-13,-32,'#ead9b4',4);line(6,-25,13,-32,'#ead9b4',4);
      line(10,-5,19+swing*5,-23,'#705337',4);poly([[15+swing*5,-25],[25+swing*5,-31],[29+swing*5,-19],[22+swing*5,-13]],'#a9a6a0','#6c6862');
    }
  }
  if(u.hitUntil>clock){g.strokeStyle='rgba(255,208,133,.75)';g.lineWidth=2;g.beginPath();g.ellipse(0,-5,large(k)?20:12,15,0,0,Math.PI*2);g.stroke()}
  g.restore();
  if(k!=='parker'&&(k!=='villager'||u.hp<u.max))bar(u,y-(large(k)?37:31),large(k)?31:25);
}
function drawTreasure(t){
  const {x,y}=t;ell(x+3,y+7,15,5,'rgba(30,39,27,.25)');
  poly([[x-12,y-5],[x+10,y-5],[x+15,y-10],[x-7,y-10]],'#ac7c45','#6c4b2f');rect(x-12,y-5,22,12,'#8c613a');rect(x+10,y-5,5,12,'#654730');rect(x-12,y-5,22,3,'#d4ad62');rect(x-1,y-3,4,7,'#e9c66c');
}
function drawEffects(){
  for(const s of shots){
    if(!canSee({x:s[0],y:s[1]})||!canSee({x:s[2],y:s[3]}))continue;
    const f=Math.max(0,Math.min(1,1-s[4]/.25)),x=s[0]+(s[2]-s[0])*f,y=s[1]+(s[3]-s[1])*f;
    if(s[5]==='archer'||s[5]==='tower'||naval(s[5])){line(x-8*(s[2]-s[0])/Math.max(1,d({x:s[0],y:s[1]},{x:s[2],y:s[3]})),y,x,y,'#e8d8ac',2)}
    else if(s[5]==='ballista'){ell(x,y-Math.sin(f*Math.PI)*30,3.5,3.5,'#e0d3b2')}
    else if(s[5]==='storm'){line(s[0],s[1],s[2],s[3],'#fce79c',2.5)}
    else{g.save();g.globalAlpha=Math.max(0,s[4]/.25);line(s[2]-7,s[3]-8,s[2]+8,s[3]+1,'#fff1b6',2.5);g.restore()}
  }
  for(const e of effects){
    const f=1-e.time/e.total;g.save();g.globalAlpha=Math.min(1,e.time/e.total);
    g.strokeStyle=e.color;g.lineWidth=3;g.beginPath();g.ellipse(e.x,e.y,e.radius*(.78+.34*f),e.radius*(.58+.24*f),0,0,Math.PI*2);g.stroke();
    g.globalAlpha*=.5;g.beginPath();g.ellipse(e.x,e.y,e.radius*(.48+.3*f),e.radius*(.35+.2*f),0,0,Math.PI*2);g.stroke();
    for(let i=0;i<14;i++){const a=i*Math.PI*2/14+f;const r=e.radius*(.35+.55*f);ell(e.x+Math.cos(a)*r,e.y+Math.sin(a)*r*.65-f*10,2,2,e.color)}
    g.restore();
  }
}
function drawHunter(x,y){
  g.save();
  g.translate(x,y);
  g.scale(1.45,1.45);
  const aura=g.createRadialGradient(0,-11,5,0,-11,48);
  aura.addColorStop(0,'rgba(255,220,135,.52)');
  aura.addColorStop(1,'rgba(255,220,135,0)');
  ell(0,-11,48,48,aura);

  // Small wings sit behind the shoulders, leaving the dog's profile visible.
  poly([[-5,-3],[-17,-5],[-28,-15],[-31,-26],[-19,-21],[-9,-17],[-2,-8]],'#fff8e6','#b99f68',1);
  poly([[1,-3],[10,-18],[20,-23],[28,-27],[26,-16],[18,-8],[8,0]],'#fff8e6','#b99f68',1);
  line(-25,-19,-13,-11,'#cfba8d',1);
  line(23,-20,15,-13,'#cfba8d',1);
  drawDogSprite(0,'#d44437',true);
  g.strokeStyle='#ffe59a';g.lineWidth=2.2;
  g.beginPath();g.ellipse(11,-33,11,3.5,0,0,Math.PI*2);g.stroke();
  g.restore();
}
function drawMemorial(){
  const shrine=gameMode==='campaign'?shrinePosition():null;
  if(!shrine||!wasSeen(shrine))return;
  const {x,y}=shrine;
  ell(x+3,y+6,14,5,'#4d5939');
  poly([[x-12,y+4],[x-9,y-8],[x-4,y-16],[x+7,y-16],[x+12,y-9],[x+13,y+4]],'#b5a183','#6c6248');
  ell(x+1,y-5,3.5,2.5,'#655136');
  for(let i=-1;i<=1;i++)ell(x+1+i*3,y-9+Math.abs(i),1.25,1.65,'#655136');
  const flame=campaignProgress.has('shrine')?'#fff1b4':'#f6c474';
  ell(x+13,y+3,3,2,'#7d6346');
  ell(x+13,y,1.5,3,flame);
}
function drawFamily(){
 const h=town(0);if(!h)return;
 const icons=[['grove',-63,28,'#a6e5a2'],['dawn',63,28,'#ffe49b'],['hearth',0,-68,'#ffb886']];
 for(const [k,dx,dy,col] of icons){if(!(familyUntil[k]>clock))continue;const x=h.x+dx,y=h.y+dy+Math.sin(clock*3)*3;g.save();g.globalAlpha=.9;ell(x,y+13,20,7,'rgba(255,239,190,.22)');
 poly([[x,y-10],[x-13,y+12],[x+13,y+12]],col);ell(x,y-15,7,7,'#f5d8b1');if(k==='grove'){for(let i=0;i<5;i++){const a=i*1.256;ell(x+Math.cos(a)*17,y+12+Math.sin(a)*6,3,3,'#f6b6db')}}if(k==='dawn'){for(let i=0;i<8;i++){const a=i*Math.PI/4;line(x+Math.cos(a)*13,y-14+Math.sin(a)*13,x+Math.cos(a)*20,y-14+Math.sin(a)*20,col,2)}}if(k==='hearth'){poly([[x,y-35],[x-5,y-24],[x+5,y-24]],'#ffdd9a')}g.restore();}
 if(familyUntil.hunter>clock){
   const height=familyUntil.hearth>clock?128:99;
   drawHunter(h.x,h.y-height+Math.sin(clock*3)*3);
 }
}
function draw(){
  g.save();g.scale(camera.zoom,camera.zoom);g.translate(-camera.x,-camera.y);
  ground();
  const objects=[];
  for(const n of N)if(wasSeen(n)||canSee(n))objects.push({y:n.y+8,render:()=>drawResource(n)});
  for(const b of knownBuildings())objects.push({y:b.y+b.h*.3,render:()=>drawBuilding(b)});
  const shrine=gameMode==='campaign'?shrinePosition():null;
  if(shrine)objects.push({y:shrine.y,render:drawMemorial});
  for(const t of treasures)if(!t.collected&&wasSeen(t))objects.push({y:t.y,render:()=>drawTreasure(t)});
  for(const u of U)if(!u.side||canSee(u))objects.push({y:u.y,render:()=>drawUnit(u)});
  objects.sort((a,b)=>a.y-b.y).forEach(o=>o.render());
  drawFamily();drawEffects();drawFog();g.restore();
  if(!patron){rect(0,0,c.width,39,'rgba(25,31,25,.88)');text('Choose your patron to begin',c.width/2,26,19)}
  if(powerAim){rect(0,0,c.width,39,'rgba(25,31,25,.88)');text('Tap the map: '+POWERS[powerAim].name,c.width/2,26,19)}
  if(mode)text('Place '+mode+' on clear ground',c.width/2,27,19);
  if(over){
    rect(0,c.height/2-90,c.width,175,'rgba(24,31,26,.93)');line(c.width/2-220,c.height/2-79,c.width/2+220,c.height/2-79,'#bca16b',1.5);line(c.width/2-220,c.height/2+70,c.width/2+220,c.height/2+70,'#bca16b',1.5);
    text(town(0)?'VICTORY!':'DEFEAT',c.width/2,c.height/2-6,44,'#f2d794');
    text(town(0)?(gameMode==='campaign'?CAMPAIGN_NAME:'Your kingdom prevails.'):'Your settlement has fallen.',c.width/2,c.height/2+33,18);
  }
}

const buttons={};
function button(k,label,fn,panel='base'){
  let b=document.createElement('button');b.innerHTML=label;b.onclick=()=>{if(sfxEnabled)unlockAudio();fn()};b.className=panel;controls.append(b);buttons[k]=b;
}
function panelHeading(title){const el=document.createElement('div');el.className='base panel-heading';el.textContent=title;controls.append(el)}
function labelButton(key,label){const b=buttons[key];if(b&&b.innerHTML!==label)b.innerHTML=label}
function setPanel(panel){
  if(panel!==activePanel){mode=null;powerAim=null}
  if(!patron&&panel!=='choose')return;
  activePanel=panel;controls.className='panel-'+panel;
  if(panel==='choose'){
    campaignProgress.clear();
    if(shrineNote){shrineNote.open=false;shrineNote.hidden=true}
  }
  buttons.tabBase?.setAttribute?.('aria-pressed',String(panel==='base'));
  buttons.tabProgression?.setAttribute?.('aria-pressed',String(panel==='progression'));
  buttons.tabDivine?.setAttribute?.('aria-pressed',String(panel==='divine'));
}
function army(){mode=null;S=U.filter(u=>!u.side&&combatant(u));if(S.length)soundEffect('select')}
function chooseMode(next){
  if(patron)return;
  gameMode=next;
  update();
}
button('modeSkirmish','Skirmish',()=>chooseMode('skirmish'),'choose mode-choice');
button('modeCampaign',CAMPAIGN_NAME,()=>chooseMode('campaign'),'choose mode-choice');
const difficultyTitle=document.createElement('div');
difficultyTitle.className='choose difficulty-title';
difficultyTitle.textContent='Difficulty';
controls.append(difficultyTitle);
for(const [key,level] of Object.entries(DIFFICULTIES)){
  button('difficulty_'+key,level.name+'<small>First raid '+timeLabel(level.firstRaid)+'</small>',()=>{
    if(patron)return;
    difficulty=key;
    update();
  },'choose difficulty-choice');
}
const choiceIntro=document.createElement('div');choiceIntro.className='choice-intro choose';controls.append(choiceIntro);
for(const key of Object.keys(GODS)){
  const god=GODS[key],power=POWERS[god.power];
  button('choose_'+key,god.symbol+' '+god.name+'<small>'+god.passive+'</small><small>'+power.name+': '+power.description+'</small>',()=>choosePatron(key),'choose god-choice');
}
button('tabBase','Base & army',()=>setPanel('base'),'tab');
button('tabProgression','Ages',()=>setPanel('progression'),'tab');
button('tabDivine','Divine',()=>setPanel('divine'),'tab');
panelHeading('Exploration');
button('selectScout','Find Parker',()=>{mode=null;powerAim=null;let u=parker();if(u){S=[u];msg('Parker selected. Tap a destination or Auto scout.')}}); 
button('autoScout','Auto scout',startScout);
button('recallScout','Recall Parker',recallScout);
panelHeading('Unit orders');
button('all','All villagers',()=>{mode=null;S=U.filter(u=>!u.side&&u.k==='villager');soundEffect('select');msg('Villagers selected. Tap a resource, open ground or enemy.')});
button('everyone','All units',()=>{mode=null;S=U.filter(u=>!u.side&&u.hp);msg(S.length+' units selected. Tap a destination or enemy.')});
button('idle','All idle villagers',()=>{
  mode=null;
  powerAim=null;
  S=U.filter(u=>!u.side&&u.hp>0&&u.k==='villager'&&!u.job&&!u.t&&!u.target?.hp&&!u.defenseTarget?.hp);
  if(S.length===0){msg('No idle villagers.');return}
  soundEffect('select');
  msg(S.length+' idle '+(S.length===1?'villager':'villagers')+' selected. Tap a resource or destination.');
});
button('army','Select army',army);
button('attack','Army attack',()=>{if(paused||over)return;army();order(S,{x:735,y:300});S.forEach(u=>{u.aggressive=true});msg(S.length+' soldiers advancing east and engaging visible enemies.')});
button('defend','Defend base',()=>{if(paused||over)return;army();order(S,{x:340,y:285});for(const u of S)u.guardPoint={...u.t};msg('Army guarding your base. Defenders return to formation after combat.')});
button('cancel','Clear selection',()=>{S=[];mode=null;powerAim=null});
panelHeading('Construction');
for(let k of ['house','barracks','temple','tower'])button(k,k[0].toUpperCase()+k.slice(1)+'<small>'+costText(bc(k))+'</small>',()=>{if(paused||over||!afford(bc(k)))return;mode=k;msg('Tap clear ground to build '+k)},'base build-action');
panelHeading('Naval forces');
button('dock','Build Dock<small>100 wood · west bank</small>',()=>{if(has('dock')||B.some(b=>!b.side&&b.k==='dock'&&b.hp)||!afford(bc('dock'))||paused||over)return;pay(bc('dock'));B.push(building('dock',430,150,0,0));refreshNavigation(true);msg('Dock under construction on the west bank.');update();},'base build-action');
button('charge','Dragon’s Charge<small>12s speed and attack boost</small>',()=>{if(clock<dragonReady||paused||over)return;const boats=U.filter(u=>!u.side&&u.k==='dragon'&&u.hp);if(!boats.length)return;dragonReady=clock+60;boats.forEach(u=>u.boostUntil=clock+12);soundEffect('cast');msg('Dragon’s Charge!');update();});
panelHeading('Recruitment');
for(let k of trainable)button(k,UNIT_NAMES[k],()=>{
  if(!canTrain(k))return;
  pay(US[k].slice(0,4));Q.push({k,p:0});msg(UNIT_NAMES[k]+' queued. '+Q.length+' in training queue.');soundEffect('recruit');update();
},'base recruit-action');
button('advance','Advance age',beginAge,'progression');
for(let key in TECHNOLOGIES)button(key,TECHNOLOGIES[key].name,()=>beginTechnology(key),'progression');
const divineInfo=document.createElement('div');divineInfo.className='divine patron-info';controls.append(divineInfo);
button('patronPower','Patron power',()=>{if(patron)beginPower(GODS[patron].power)},'divine');
button('harvest','Sacred Harvest',()=>beginPower('harvest'),'divine');
for(const k of Object.keys(FAMILY))button('family_'+k,FAMILY[k].name,()=>familyCast(k),'divine');
const hunterInfo=document.createElement('div');hunterInfo.className='divine patron-info';controls.append(hunterInfo);
button('cancelPower','Cancel targeting',()=>{powerAim=null;msg('Divine power targeting cancelled.');update()},'divine');
button('pause','Pause',()=>{if(over||!patron)return;paused=!paused;if(paused){pauseMusic();stopCues()}else{playMusic();unlockAudio()}update()},'global');
button('reset','Restart',()=>{if(confirm('Restart this match?'))reset()},'global');
let lastHudMarkup='';
function update(){
  updateCampaign();
  if(!patron){
    buttons.modeSkirmish.setAttribute?.('aria-pressed',String(gameMode==='skirmish'));
    buttons.modeCampaign.setAttribute?.('aria-pressed',String(gameMode==='campaign'));
    for(const key of Object.keys(DIFFICULTIES)){
      buttons['difficulty_'+key].setAttribute?.('aria-pressed',String(difficulty===key));
    }
    choiceIntro.textContent=gameMode==='campaign'
      ?'Build a home, launch your Dragon Boat, and defend the west bank. Choose your patron god.'
      :'Choose your patron god.';
  }
  const age=AGES[ageIndex];
  const researchLabel=research?(research.kind==='age'?AGES[research.key].name:TECHNOLOGIES[research.key].name):'';
  const seconds=research?Math.max(0,Math.ceil(research.remaining)):0;
  const raidSeconds=patron?Math.max(0,Math.ceil(raid-clock)):DIFFICULTIES[difficulty].firstRaid;
  const chip=(label,value,cls='')=>'<span class="hud-chip '+cls+'"><span class="hud-label">'+label+'</span> <b>'+value+'</b></span>';
  const markup='<span class="age-chip">'+age.name+(patron?' · '+GODS[patron].name:'')+'</span>'+chip('🌾 Food',Math.floor(R[0]))+chip('🪵 Wood',Math.floor(R[1]))+chip('🟡 Gold',Math.floor(R[2]))+chip('⚡ Favor',Math.floor(R[3]))+chip('Pop',count()+'/'+cap())+chip('Map:',exploredPercent+'%')+chip('Raid',Math.floor(raidSeconds/60)+':'+String(raidSeconds%60).padStart(2,'0'),'raid-chip')+(Q.length?chip('Training',UNIT_NAMES[Q[0].k]+' ('+Q.length+')','progress-chip'):'')+(research?chip(researchLabel,seconds+'s','progress-chip'):'');
  if(markup!==lastHudMarkup){hud.innerHTML=markup;lastHudMarkup=markup}

  for(let k of ['house','barracks','temple','tower'])buttons[k].disabled=!patron||paused||over||!afford(bc(k));
  buttons.dock.disabled=!patron||paused||over||!afford(bc('dock'))||B.some(b=>!b.side&&b.k==='dock'&&b.hp);
  buttons.charge.disabled=!patron||paused||over||clock<dragonReady||!U.some(u=>!u.side&&u.k==='dragon'&&u.hp);
  labelButton('charge','Dragon’s Charge<small>'+(clock<dragonReady?Math.ceil(dragonReady-clock)+'s cooldown':'12s speed and attack boost')+'</small>');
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
  for(const [k,a] of Object.entries(FAMILY)){buttons['family_'+k].disabled=!canFamily(k);labelButton('family_'+k,a.name+'<small>'+a.description+'</small><small>'+(ageIndex<a.age?'Requires '+AGES[a.age].name:familyWait(k)?'Ready in '+familyWait(k)+'s':a.cost+' favor · '+a.cooldown+'s cooldown')+'</small>')}
  hunterInfo.textContent='Hunter · Eternal Guardian — '+(hunterUsed?'Blessing used':'Once per match, restores 250 Town Center health when critically damaged.');
  const scout=parker();
  for(const key of ['selectScout','autoScout','recallScout'])buttons[key].disabled=!patron||paused||over||!scout;
  labelButton('autoScout',scout&&scout.autoScout?'Stop scouting':'Auto scout');
  buttons.cancelPower.disabled=!powerAim;
  buttons.pause.textContent=paused?'Resume':'Pause';
}
// Some mobile browsers still interpret a second tap as zoom in an installed game.
// Cancel that default action while preserving the second control activation.
let touchStart=null,lastTap=null;
const closeTap=(a,b,radius)=>Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)<=radius;
document.addEventListener('touchstart',event=>{
  touchStart=event.touches.length===1?event.touches[0]:null;
  if(!touchStart)lastTap=null;
},{passive:true});
document.addEventListener('touchcancel',()=>{touchStart=lastTap=null},{passive:true});
document.addEventListener('touchend',event=>{
  if(event.target===c){touchStart=lastTap=null;return}
  const start=touchStart;
  const end=event.changedTouches[0];
  touchStart=null;
  if(!start||!end||event.touches.length||!closeTap(start,end,10)){lastTap=null;return}
  const time=event.timeStamp;
  const previous=lastTap;
  lastTap={time,clientX:end.clientX,clientY:end.clientY};
  if(!previous||time-previous.time>350||!closeTap(previous,end,40)||!event.cancelable)return;
  event.preventDefault();
  // Canvas input already ran on pointerdown. Buttons and summaries use click.
  const control=event.target.closest?.('button:not(:disabled), summary');
  if(control)control.click();
},{passive:false});
const camera={x:0,y:0,zoom:1};
function resetCamera(){camera.x=0;camera.y=0;camera.zoom=1;}
function clampCamera(){camera.x=Math.max(0,Math.min(WORLD_W-c.width/camera.zoom,camera.x));camera.y=Math.max(0,Math.min(WORLD_H-c.height/camera.zoom,camera.y));}
function screenPoint(e){const r=c.getBoundingClientRect(),scale=Math.min(r.width/c.width,r.height/c.height);return {x:(e.clientX-r.left-(r.width-c.width*scale)/2)/scale,y:(e.clientY-r.top-(r.height-c.height*scale)/2)/scale,scale};}
function zoomAt(oldPoint,newPoint,z){const wx=camera.x+oldPoint.x/camera.zoom,wy=camera.y+oldPoint.y/camera.zoom;camera.zoom=Math.max(1,Math.min(3,z));camera.x=wx-newPoint.x/camera.zoom;camera.y=wy-newPoint.y/camera.zoom;clampCamera();}
const fingers=new Map();let gesture=false,origin=null;
function pair(){const [a,b]=[...fingers.values()];return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,dist:Math.hypot(a.x-b.x,a.y-b.y)};}
c.onpointerdown=e=>{if(e.button!==0)return;const p=screenPoint(e);if(p.x<0||p.y<0||p.x>c.width||p.y>c.height)return;c.setPointerCapture(e.pointerId);if(!fingers.size){gesture=false;origin=p;}else gesture=true;fingers.set(e.pointerId,p);};
c.onpointermove=e=>{if(!fingers.has(e.pointerId))return;const p=screenPoint(e),old=fingers.get(e.pointerId),before=fingers.size>=2?pair():null;fingers.set(e.pointerId,p);if(before){const after=pair();if(before.dist>0)zoomAt(before,after,camera.zoom*after.dist/before.dist);gesture=true;}else{if(Math.hypot(p.x-origin.x,p.y-origin.y)*p.scale>7)gesture=true;if(gesture){camera.x-=(p.x-old.x)/camera.zoom;camera.y-=(p.y-old.y)/camera.zoom;clampCamera();}}};
c.onpointerup=e=>{if(!fingers.has(e.pointerId))return;const p=screenPoint(e);fingers.delete(e.pointerId);if(!gesture&&!fingers.size&&Math.hypot(p.x-origin.x,p.y-origin.y)*p.scale<=7)mapTap(e);};
c.onpointercancel=c.onlostpointercapture=e=>{if(fingers.delete(e.pointerId))gesture=true;};
c.addEventListener('wheel',e=>{e.preventDefault();const p=screenPoint(e);zoomAt(p,p,camera.zoom*Math.exp(-e.deltaY*.002));},{passive:false});
document.querySelector('#map-reset').onclick=resetCamera;
function mapTap(e){if(!patron||paused||over)return;if(sfxEnabled)unlockAudio();const q=screenPoint(e),scale=q.scale*camera.zoom,p={x:camera.x+q.x/camera.zoom,y:camera.y+q.y/camera.zoom};if(!scale||q.x<0||q.x>c.width||q.y<0||q.y>c.height)return;refreshVision();if(powerAim){castPower(powerAim,p);return}if(mode){let a=BS[mode];if(!afford(bc(mode)))return;if(!canSee(p)){msg('Explore this location before building.');return}if(water(p)||p.x+a[3]/2>443||p.x<a[3]/2+8||p.x>480||p.y<a[4]+15||p.y>WORLD_H-25-a[4]/2||N.some(n=>d(n,p)<n.r+a[3]*.5+8)||B.some(b=>b.hp&&Math.abs(b.x-p.x)<(b.w+a[3])/2+18&&Math.abs(b.y-p.y)<(b.h+a[4])/2+30)){msg('Choose clear ground on your side.');return}pay(bc(mode));B.push(building(mode,p.x,p.y,0,0));refreshNavigation(true);mode=null;soundEffect('order');update();return}let tapped=null,hitRadius=Math.max(12,Math.min(42,14/scale));for(let u of U){if(!u.hp||(u.side&&!canSee(u)))continue;let distance=Math.hypot(p.x-u.x,p.y-(u.y-8));if(distance<hitRadius){hitRadius=distance;tapped=u}}if(tapped&&!tapped.side){S=[tapped];if(tapped.k!=='parker')soundEffect('select');msg(UNIT_NAMES[tapped.k]+' selected');return}if(!S.length)return;let target=tapped&&tapped.side?tapped:B.find(b=>b.side&&b.hp&&canSee(b)&&Math.abs(b.x-p.x)<b.w*.65&&Math.abs(b.y-p.y)<b.h);if(target){let attackers=S.filter(u=>u.k!=='parker');if(!attackers.length){order(S,p);msg('Parker is a scout, not a fighter.');return}order(attackers,p,target);soundEffect('order');msg(attackers.length+' units attacking '+(UNIT_NAMES[target.k]||target.k)+'!');return}let n=N.find(n=>wasSeen(n)&&d(n,p)<n.r+15);order(S,p);soundEffect(n?'gather':'order');if(n){S.filter(u=>u.k==='villager').forEach((u,i)=>assignWorker(u,n,i));msg('Gathering '+n.k+'.')}else msg('Moving selected units.')};reset();function loop(t){let dt=Math.min((t-last)/1000||0,.05);last=t;if(patron&&!paused&&!over)step(dt);draw();requestAnimationFrame(loop)}requestAnimationFrame(loop);document.addEventListener('visibilitychange',()=>{if(document.hidden){pauseMusic();stopCues();if(patron){paused=true;update()}}});if('serviceWorker'in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('./sw.js').catch(console.warn);
