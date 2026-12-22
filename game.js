'use strict';const c=document.querySelector('#map'),g=c.getContext('2d'),hud=document.querySelector('#hud'),status=document.querySelector('#status'),controls=document.querySelector('#controls');const N=[{x:85,y:90,k:'wood',r:48},{x:300,y:85,k:'gold',r:38},{x:95,y:480,k:'food',r:40},{x:390,y:490,k:'wood',r:48},{x:810,y:490,k:'gold',r:39}];const BALANCE={firstRaid:180,raidInterval:90,firstSpawn:60,spawnInterval:40,maxEnemy:8,raidSize:3,enemyDamage:.8,enemyTowerDamage:9};
const BS={house:[50,0,220,48,42,5],barracks:[100,0,400,70,55,8],temple:[100,50,350,65,60,9],tower:[80,50,320,34,66,8],town:[0,0,1000,100,75,1]},US={villager:[50,0,0,0,60,6,25,62,4],hoplite:[60,0,40,0,125,17,28,70,5],archer:[0,40,40,0,65,10,125,65,5],minotaur:[100,0,0,10,260,35,30,58,7],cavalry:[75,0,45,0,155,21,28,100,6],ballista:[0,100,60,0,95,20,170,42,8],griffin:[150,0,0,25,320,44,33,95,10]};
const AGES=[
  {name:'Founding Age',cost:[0,0,0,0],time:0,unlock:'Basic economy, infantry and myth units'},
  {name:'Bronze Age',cost:[150,0,60,0],time:8,unlock:'Cavalry and Better tools'},
  {name:'Iron Age',cost:[200,0,100,0],time:12,unlock:'Ballista and Tempered arms'},
  {name:'Ascendant Age',cost:[240,0,120,15],time:16,unlock:'Griffin and Stonework'}
];
const TECHNOLOGIES={
  tools:{name:'Better tools',age:1,cost:[0,65,35,0],time:8,effect:'+25% gathering rate'},
  arms:{name:'Tempered arms',age:2,cost:[80,0,60,0],time:10,effect:'+20% military damage'},
  stone:{name:'Stonework',age:3,cost:[0,100,75,0],time:12,effect:'+25% building health and tower damage'}
};
const UNIT_AGE={cavalry:1,ballista:2,griffin:3};
const UNIT_BUILDING={villager:'town',hoplite:'barracks',archer:'barracks',minotaur:'temple',cavalry:'barracks',ballista:'barracks',griffin:'temple'};
const UNIT_NAMES={villager:'Villager',hoplite:'Hoplite',archer:'Archer',minotaur:'Minotaur',cavalry:'Cavalry',ballista:'Ballista',griffin:'Griffin'};
const ranged=k=>k==='archer'||k==='ballista';
const large=k=>k==='minotaur'||k==='griffin'||k==='cavalry'||k==='ballista';
const resources=['food','wood','gold','favor'];
const costText=a=>a.map((v,i)=>v?v+' '+resources[i]:'').filter(Boolean).join(' · ');
let ageIndex=0,research=null,completed=new Set(),activePanel='base';
let U,B,R,Q,S,mode,paused,over,clock,raid,spawn,last=0,shots=[],uid=0;const d=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),msg=s=>status.textContent=s;function unit(k,x,y,side){return{id:uid++,k,x,y,side,hp:US[k][4],max:US[k][4],cd:0,carry:0}}function building(k,x,y,side,p=1){let a=BS[k],hp=side&&k==='town'?750:a[2]*(!side&&completed.has('stone')?1.25:1);return{k,x,y,side,p,hp,max:hp,w:a[3],h:a[4],structure:true,cd:0}}const town=s=>B.find(b=>b.side===s&&b.k==='town'&&b.hp>0),has=k=>B.some(b=>b.side===0&&b.k===k&&b.hp>0&&b.p===1),cap=()=>10+5*B.filter(b=>b.side===0&&b.k==='house'&&b.hp>0&&b.p===1).length,count=()=>U.filter(u=>!u.side&&u.hp>0).length+Q.length;const afford=a=>a.every((v,i)=>R[i]>=v),pay=a=>a.forEach((v,i)=>R[i]-=v),bc=k=>[0,BS[k][0],BS[k][1],0];function reset(){uid=0;ageIndex=0;research=null;completed=new Set();activePanel='base';R=[350,300,200,0];U=[unit('villager',165,365,0),unit('villager',215,380,0),unit('villager',265,365,0),unit('hoplite',310,310,0),unit('hoplite',650,355,1),unit('hoplite',750,390,1),unit('archer',690,205,1)];B=[building('town',220,285,0),building('town',720,285,1),building('barracks',775,185,1),building('tower',625,285,1),building('house',820,355,1)];Q=[];S=[];shots=[];mode=null;paused=over=false;clock=0;raid=BALANCE.firstRaid;spawn=BALANCE.firstSpawn;msg('Gather resources and build an army. First enemy raid in 3 minutes.');setPanel('base');update()}function nearest(o,a,r=Infinity){let best=null;for(let v of a){let n=d(o,v);if(n<r){best=v;r=n}}return best}function move(u,t,dt,stop=0){let n=d(u,t),s=Math.min(US[u.k][7]*dt,Math.max(0,n-stop));if(n){u.x+=(t.x-u.x)*s/n;u.y+=(t.y-u.y)*s/n}return n<=stop+1}function hit(a,b,n){b.hp=Math.max(0,b.hp-n);shots.push([a.x,a.y,b.x,b.y,.15])}function formation(p,i,total){
  const cols=Math.min(4,Math.ceil(Math.sqrt(total))),rows=Math.ceil(total/cols);
  const col=i%cols,row=Math.floor(i/cols);
  return {x:Math.max(12,Math.min(888,p.x+(col-(Math.min(cols,total-row*cols)-1)/2)*24)),
          y:Math.max(20,Math.min(570,p.y+(row-(rows-1)/2)*24))};
}
function order(list,p,target=null){
  list.forEach((u,i)=>{
    u.job=null;u.carry=0;u.ret=false;u.aggressive=false;u.target=target;
    u.defenseTarget=null;u.t=target?null:formation(p,i,list.length);
  });
}
function canAdvance(){
  return !paused&&!over&&!research&&ageIndex<AGES.length-1&&afford(AGES[ageIndex+1].cost);
}
function beginAge(){
  if(!canAdvance())return;
  const next=AGES[ageIndex+1];pay(next.cost);
  research={kind:'age',key:ageIndex+1,remaining:next.time,total:next.time};
  msg('Advancing to '+next.name+'...');update();
}
function canResearch(key){
  const tech=TECHNOLOGIES[key];
  return !!tech&&!paused&&!over&&!research&&!completed.has(key)&&ageIndex>=tech.age&&afford(tech.cost);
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
  return !paused&&!over&&!!US[k]&&count()<cap()&&afford(US[k].slice(0,4))&&ageIndex>=(UNIT_AGE[k]||0)&&has(UNIT_BUILDING[k]);
}
function enemyUnits(u){return U.filter(v=>v.side!==u.side&&v.hp>0)}
function engage(u,a,dt){
  const range=US[u.k][6]+(a.structure?Math.min(a.w,a.h)*.4:0);
  // Each melee fighter approaches a different position around its target.
  const angle=u.id*2.399963229728653;
  const melee=!ranged(u.k);
  const aim=melee?{x:a.x+Math.cos(angle)*(range-4),y:a.y+Math.sin(angle)*(range-4)}:a;
  if(d(u,a)>range){
    move(u,aim,dt,melee?0:range-5);
  }
  if(d(u,a)<=range&&a.hp>0&&u.cd<=0){
    const armorBonus=!u.side&&u.k!=='villager'&&completed.has('arms')?1.2:1;
    const siegeBonus=u.k==='ballista'&&a.structure?2.5:1;
    hit(u,a,US[u.k][5]*(u.side?BALANCE.enemyDamage:armorBonus)*siegeBonus);
    u.cd=u.k==='ballista'?1.6:u.k==='minotaur'||u.k==='griffin'?1.4:1;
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
      a.x=Math.max(12,Math.min(888,a.x-dx/n*push));
      a.y=Math.max(20,Math.min(570,a.y-dy/n*push));
      b.x=Math.max(12,Math.min(888,b.x+dx/n*push));
      b.y=Math.max(20,Math.min(570,b.y+dy/n*push));
    }
  }
}
function step(dt){
  clock+=dt;
  if(research){research.remaining-=dt;if(research.remaining<=1e-8)finishResearch()}
  for(let b of B){
    if(!b.hp)continue;
    b.p=Math.min(1,b.p+dt/BS[b.k][5]);
    if(b.k==='tower'&&b.p===1){
      b.cd-=dt;
      let a=nearest(b,U.filter(u=>u.side!==b.side&&u.hp>0),155);
      if(a&&b.cd<=0){hit(b,a,b.side?BALANCE.enemyTowerDamage:16*(completed.has('stone')?1.25:1));b.cd=1.2}
    }
  }
  if(has('temple'))R[3]+=dt*.55;
  if(Q.length){
    let q=Q[0];q.p+=dt/US[q.k][8];
    if(q.p>=1){
      let b=q.k==='villager'?town(0):B.find(b=>!b.side&&b.hp&&b.p===1&&b.k===UNIT_BUILDING[q.k]);
      if(b)U.push(unit(q.k,b.x+(U.length%5-2)*22,Math.min(565,b.y+65),0));
      else US[q.k].slice(0,4).forEach((v,i)=>R[i]+=v);
      Q.shift();
    }
  }
  if(clock>=spawn){
    spawn+=BALANCE.spawnInterval;
    let b=B.find(b=>b.side&&b.k==='barracks'&&b.hp);
    if(b&&U.filter(u=>u.side&&u.hp>0).length<BALANCE.maxEnemy)
      U.push(unit(Math.floor(clock/BALANCE.spawnInterval)%2?'hoplite':'archer',b.x-40,b.y+65,1))
  }
  if(clock>=raid){
    raid+=BALANCE.raidInterval;
    let wave=U.filter(u=>u.side&&u.hp&&!u.aggressive).slice(0,BALANCE.raidSize);
    wave.forEach(u=>{u.aggressive=true;u.target=null;u.t=null});
    if(wave.length)msg('Enemy raid approaching!');
  }
  // Every unit has an independent target and attack cooldown.
  for(let u of U){
    if(!u.hp)continue;
    u.cd-=dt;
    if(u.target&&!u.target.hp)u.target=null;
    if(u.k==='villager'){
      // Explicit attack orders work for all selected villagers.
      if(u.target&&u.target.hp){engage(u,u.target,dt);continue}
      // Workers defend themselves and nearby allies, then resume their prior jobs.
      const threat=u.t&&!u.job?null:nearest(u,enemyUnits(u),65);
      if(threat){
        u.defenseTarget=threat;
        engage(u,threat,dt);
        continue;
      }
      if(u.defenseTarget){
        u.defenseTarget=null;
        if(u.job&&!u.t)u.t={x:u.job.x+u.ox,y:u.job.y+25+(u.oy||0)};
      }
    }else{
      // Attack-move units fight nearby enemy troops before attacking structures.
      const threat=nearest(u,enemyUnits(u),ranged(u.k)?US[u.k][6]+30:95);
      if(u.aggressive&&threat)u.target=threat;
      if(!u.target){
        u.target=threat||nearest(u,B.filter(a=>a.side!==u.side&&a.hp),ranged(u.k)?US[u.k][6]+25:90);
        if(!u.target&&u.aggressive&&!u.t)u.target=town(1-u.side);
      }
      if(u.target&&u.target.hp){engage(u,u.target,dt);continue}
    }
    if(u.t){
      if(move(u,u.t,dt)){
        u.t=null;
        if(u.ret&&u.job){
          R[['food','wood','gold'].indexOf(u.job.k)]+=u.carry;u.carry=0;u.ret=false;
          u.t={x:u.job.x+u.ox,y:u.job.y+25+(u.oy||0)};
        }
      }
    }else if(u.job&&!u.side){
      u.carry=Math.min(10,u.carry+dt*4*(completed.has('tools')?1.25:1));
      if(u.carry>=10&&town(0)){
        u.ret=true;u.t={x:town(0).x+u.ox,y:town(0).y+60+(u.oy||0)};
      }
    }
  }
  separateUnits(dt);
  U=U.filter(u=>u.hp);S=S.filter(u=>u.hp);shots=shots.filter(s=>(s[4]-=dt)>0);
  if(!town(0)||!town(1)){over=true;msg(town(0)?'Victory!':'Defeat!')}
  update();
}
function rect(x,y,w,h,col){g.fillStyle=col;g.fillRect(x,y,w,h)}function ell(x,y,a,b,col){g.fillStyle=col;g.beginPath();g.ellipse(x,y,a,b,0,0,Math.PI*2);g.fill()}function line(x,y,X,Y,col,w=2){g.strokeStyle=col;g.lineWidth=w;g.beginPath();g.moveTo(x,y);g.lineTo(X,Y);g.stroke()}function text(t,x,y,s=14){g.font=`bold ${s}px Georgia`;g.textAlign='center';g.fillStyle='#fff0d1';g.fillText(t,x,y)}function bar(o,y,w){rect(o.x-w/2,y,w,5,'#453b31');rect(o.x-w/2,y,w*o.hp/o.max,5,o.side?'#d75e4e':'#76b66c')}function draw(){rect(0,0,900,590,'#819b58');for(let i=0;i<230;i++)ell((i*137+23)%900,(i*83+17)%590,4,1.5,i%2?'#91a968':'#728a4c');line(0,285,900,285,'#b9ae7b',30);for(let n of N){for(let i=0;i<7;i++){let x=n.x+Math.cos(i*2.4)*n.r*.65,y=n.y+Math.sin(i*2.4)*n.r*.55;if(n.k==='wood'){rect(x-3,y,6,18,'#755239');ell(x,y-10,19,24,'#315d36');ell(x-5,y-18,12,14,'#58823e')}else if(n.k==='gold'){ell(x,y,16,12,'#a88d4b');ell(x-4,y-5,9,7,'#d8b958')}else{ell(x,y,17,13,'#416b38');for(let j=0;j<5;j++)ell(x+Math.cos(j*2.3)*10,y+Math.sin(j*2.3)*7,3,3,'#b3434d')}}text(n.k,n.x,n.y+n.r+15)}for(let b of B.filter(b=>b.hp)){let{x,y,w,h}=b,col=b.side?'#aa493d':'#426b9c';ell(x,y+h*.4,w*.6,h*.2,'#59633e');rect(x-w/2,y-h*.4,w,h*.9,b.p<1?'#a99a70':'#d7c49c');if(b.p===1){g.fillStyle=col;g.beginPath();g.moveTo(x-w*.6,y-h*.4);g.lineTo(x,y-h*.9);g.lineTo(x+w*.6,y-h*.4);g.fill();for(let i=0;i<3;i++)rect(x-w*.4+i*w*.35,y-h*.3,w*.1,h*.75,'#f0dfbb')}else rect(x-w/2,y+h*.5,w*b.p,5,'#edce76');bar(b,y-h-8,w);text(b.k==='town'?'Town Center':b.k,x,y+h*.5+17)}for(let u of [...U].sort((a,b)=>a.y-b.y)){let{x,y,k}=u,col=u.side?'#b84c40':'#416da1';if(S.includes(u)){g.strokeStyle='#ffe58a';g.lineWidth=3;g.beginPath();g.ellipse(x,y+8,15,9,0,0,Math.PI*2);g.stroke()}ell(x,y+10,11,5,'#53633e');line(x-4,y,x-5,y+11,'#493d2e',4);line(x+4,y,x+5,y+11,'#493d2e',4);ell(x,y-4,k==='minotaur'?13:8,k==='minotaur'?16:12,col);ell(x,y-17,6,7,'#caa174');if(k==='hoplite'){ell(x-9,y,8,10,'#c5a257');line(x+9,y+9,x+9,y-30,'#5f4a30')}if(k==='minotaur'){line(x-5,y-20,x-13,y-32,'#f0dfb5',4);line(x+5,y-20,x+13,y-32,'#f0dfb5',4)}if(k==='archer'){g.strokeStyle='#68492c';g.beginPath();g.arc(x+5,y-5,13,-1.4,1.4);g.stroke()}
if(k==='cavalry'){
  ell(x,y+1,18,9,'#845b3c');ell(x+14,y-6,7,9,'#9b6c46');
  line(x-12,y+4,x-15,y+13,'#493d2e',4);line(x+10,y+5,x+13,y+13,'#493d2e',4);
  ell(x-3,y-9,7,11,col);ell(x-3,y-22,6,7,'#caa174');
  line(x+3,y-6,x+19,y-28,'#5f4a30',2);
}
if(k==='ballista'){
  rect(x-17,y-7,34,14,'#855a36');ell(x-13,y+8,7,7,'#493d2e');ell(x+13,y+8,7,7,'#493d2e');
  line(x-19,y-9,x+19,y-9,'#cfb37a',4);line(x,y+3,x,y-23,'#d9c29e',3);
  rect(x-6,y-5,12,5,col);
}
if(k==='griffin'){
  ell(x,y+1,17,11,'#b88c42');
  g.fillStyle='#e3cf95';g.beginPath();g.moveTo(x-4,y-5);g.lineTo(x-27,y-24);g.lineTo(x-18,y-3);g.lineTo(x-29,y+1);g.lineTo(x-6,y+5);g.fill();
  g.fillStyle='#e3cf95';g.beginPath();g.moveTo(x+4,y-5);g.lineTo(x+27,y-24);g.lineTo(x+18,y-3);g.lineTo(x+29,y+1);g.lineTo(x+6,y+5);g.fill();
  ell(x,y-16,8,9,'#f2e1b0');g.fillStyle='#cc8c37';g.beginPath();g.moveTo(x+5,y-18);g.lineTo(x+14,y-14);g.lineTo(x+5,y-11);g.fill();rect(x-7,y-4,14,4,col);
}if(u.carry)ell(x+10,y,5,6,'#e0b95c');if(k!=='villager'||u.hp<u.max)bar(u,y-35,26)}for(let s of shots)line(...s.slice(0,4),'#f5d181');if(mode)text('Place '+mode+' on clear ground',450,24,18);if(over){rect(0,215,900,155,'#29291f');text(town(0)?'VICTORY!':'DEFEAT',450,300,44)}}
const buttons={};
function button(k,label,fn,panel='base'){
  let b=document.createElement('button');b.innerHTML=label;b.onclick=fn;b.className=panel;controls.append(b);buttons[k]=b;
}
function labelButton(key,label){const b=buttons[key];if(b&&b.innerHTML!==label)b.innerHTML=label}
function setPanel(panel){
  activePanel=panel;controls.className='panel-'+panel;
  buttons.tabBase?.setAttribute?.('aria-pressed',String(panel==='base'));
  buttons.tabProgression?.setAttribute?.('aria-pressed',String(panel==='progression'));
}
function army(){mode=null;S=U.filter(u=>!u.side&&u.k!=='villager')}
button('tabBase','Base & army',()=>setPanel('base'),'tab');
button('tabProgression','Ages & research',()=>setPanel('progression'),'tab');
button('all','All villagers',()=>{mode=null;S=U.filter(u=>!u.side&&u.k==='villager');msg('Villagers selected. Tap a resource, open ground or enemy.')});
button('everyone','All units',()=>{mode=null;S=U.filter(u=>!u.side&&u.hp);msg(S.length+' units selected. Tap a destination or enemy.')});
button('idle','Idle villager',()=>{mode=null;let u=U.find(u=>!u.side&&u.k==='villager'&&!u.job&&!u.t);if(u)S=[u]});
button('army','Select army',army);
button('attack','Army attack',()=>{if(paused||over)return;army();order(S,{x:720,y:285});S.forEach(u=>{u.t=null;u.aggressive=true});msg(S.length+' soldiers advancing together.')});
button('defend','Defend base',()=>{if(paused||over)return;army();order(S,{x:340,y:285});msg('Army defending your base. Villagers defend nearby threats.')});
button('cancel','Clear selection',()=>{S=[];mode=null});
for(let k of ['house','barracks','temple','tower'])button(k,k+'<small>'+costText(bc(k))+'</small>',()=>{if(paused||over||!afford(bc(k)))return;mode=k;msg('Tap clear ground to build '+k)});
for(let k in US)button(k,UNIT_NAMES[k],()=>{
  if(!canTrain(k))return;
  pay(US[k].slice(0,4));Q.push({k,p:0});msg(UNIT_NAMES[k]+' queued. '+Q.length+' in training queue.');update();
});
button('advance','Advance age',beginAge,'progression');
for(let key in TECHNOLOGIES)button(key,TECHNOLOGIES[key].name,()=>beginTechnology(key),'progression');
button('pause','Pause',()=>{if(over)return;paused=!paused;update()},'global');
button('reset','Restart',()=>{if(confirm('Restart this match?'))reset()},'global');
function update(){
  const age=AGES[ageIndex];
  const researchLabel=research?(research.kind==='age'?AGES[research.key].name:TECHNOLOGIES[research.key].name):'';
  const seconds=research?Math.max(0,Math.ceil(research.remaining)):0;
  const raidSeconds=Math.max(0,Math.ceil(raid-clock));
  hud.textContent=`${age.name} | 🌾 ${Math.floor(R[0])}  |  🪵 ${Math.floor(R[1])}  |  🟡 ${Math.floor(R[2])}  |  ⚡ ${Math.floor(R[3])}  |  👤 ${count()}/${cap()}  |  Raid ${Math.floor(raidSeconds/60)}:${String(raidSeconds%60).padStart(2,'0')}${Q.length?' | Training '+UNIT_NAMES[Q[0].k]+' ('+Q.length+' queued)':''}${research?' | '+researchLabel+' '+seconds+'s':''}`;
  for(let k of ['house','barracks','temple','tower'])buttons[k].disabled=paused||over||!afford(bc(k));
  for(let k in US){
    buttons[k].disabled=!canTrain(k);
    const locked=ageIndex<(UNIT_AGE[k]||0);
    const need=locked?AGES[UNIT_AGE[k]].name:!has(UNIT_BUILDING[k])?'Requires '+UNIT_BUILDING[k]:'';
    labelButton(k,UNIT_NAMES[k]+'<small>'+costText(US[k].slice(0,4))+(need?' · '+need:'')+'</small>');
  }
  const next=AGES[ageIndex+1];
  buttons.advance.disabled=!canAdvance();
  labelButton('advance',research?.kind==='age'?'Advancing: '+researchLabel+'<small>'+seconds+'s remaining</small>':next?'Advance to '+next.name+'<small>'+costText(next.cost)+' · '+next.time+'s</small><small>'+next.unlock+'</small>':'Ascendant Age reached<small>All ages unlocked</small>');
  for(let key in TECHNOLOGIES){
    const tech=TECHNOLOGIES[key];buttons[key].disabled=!canResearch(key);
    const state=completed.has(key)?'Researched':research?.kind==='tech'&&research.key===key?seconds+'s remaining':ageIndex<tech.age?'Requires '+AGES[tech.age].name:costText(tech.cost)+' · '+tech.time+'s';
    labelButton(key,tech.name+'<small>'+tech.effect+'</small><small>'+state+'</small>');
  }
  buttons.pause.textContent=paused?'Resume':'Pause';
}
c.onpointerdown=e=>{if(paused||over)return;let r=c.getBoundingClientRect(),scale=Math.min(r.width/c.width,r.height/c.height),p={x:(e.clientX-r.left-(r.width-c.width*scale)/2)/scale,y:(e.clientY-r.top-(r.height-c.height*scale)/2)/scale};if(!scale||p.x<0||p.x>c.width||p.y<0||p.y>c.height)return;if(mode){let a=BS[mode];if(!afford(bc(mode)))return;if(p.x<a[3]/2+8||p.x>480||p.y<a[4]+15||p.y>565-a[4]/2||N.some(n=>d(n,p)<n.r+a[3]*.5+8)||B.some(b=>b.hp&&Math.abs(b.x-p.x)<(b.w+a[3])/2+18&&Math.abs(b.y-p.y)<(b.h+a[4])/2+30)){msg('Choose clear ground on your side.');return}pay(bc(mode));B.push(building(mode,p.x,p.y,0,0));mode=null;update();return}let tapped=null,hitRadius=Math.max(24,Math.min(42,14/scale));for(let u of U){if(!u.hp)continue;let distance=Math.hypot(p.x-u.x,p.y-(u.y-8));if(distance<hitRadius){hitRadius=distance;tapped=u}}if(tapped&&!tapped.side){S=[tapped];msg(tapped.k+' selected');return}if(!S.length)return;let target=tapped&&tapped.side?tapped:B.find(b=>b.side&&b.hp&&Math.abs(b.x-p.x)<b.w*.65&&Math.abs(b.y-p.y)<b.h);if(target){order(S,p,target);msg(S.length+' units attacking '+target.k+'!');return}let n=N.find(n=>d(n,p)<n.r+15);order(S,p);if(n){S.filter(u=>u.k==='villager').forEach((u,i)=>{u.job=n;u.ox=(i%4-1.5)*24;u.oy=Math.floor(i/4)*22;u.t={x:n.x+u.ox,y:n.y+25+u.oy}});msg('Gathering '+n.k+'.')}else msg('Moving selected units.')};reset();function loop(t){let dt=Math.min((t-last)/1000||0,.05);last=t;if(!paused&&!over)step(dt);draw();requestAnimationFrame(loop)}requestAnimationFrame(loop);document.addEventListener('visibilitychange',()=>{if(document.hidden){paused=true;update()}});if('serviceWorker'in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('./sw.js').catch(console.warn);
