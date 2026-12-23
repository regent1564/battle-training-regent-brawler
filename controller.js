// regent-brawler — battle.training Armor controller (Season 3)
// Strategy: split objectives across the squad, focus-fire the weakest contact in
// range, hold an ideal firing band instead of parking in the open, kite scouts
// and artillery away from close threats, and pull badly damaged units back
// toward friendly lines while they can still shoot.
// Built for https://battle.training — see README.md for how to run/upload it.
const FP = 65536, FULL = 4096;
let rules, map, side, home;
const dist = (a,b,c,d) => Math.hypot(c-a, d-b);
const angTo = (a,b,c,d) => Math.round(Math.atan2(d-b, c-a) / (2*Math.PI) * FULL) & (FULL-1);
const angDiff = (a,b) => { let d = (b-a) & (FULL-1); return d > FULL/2 ? d-FULL : d; };
function tileSpeed(x,y){
  const tx = Math.floor(x/FP), ty = Math.floor(y/FP);
  if (tx<0||ty<0||tx>=map.width||ty>=map.height) return 0;
  return rules.terrainSpeed[map.terrain[ty*map.width+tx]] ?? 0;
}
// Choose a heading toward (gx,gy) that stays on drivable, preferably fast, terrain.
function steerToward(u, spec, gx, gy, order){
  const want0 = angTo(u.x,u.y,gx,gy);
  let bestA = want0, bestScore = -1e9;
  for (const off of [0,170,-170,341,-341,512,-512,683,-683,1024,-1024]){
    const a = (want0+off)&(FULL-1), r = a/FULL*2*Math.PI;
    const s1 = tileSpeed(u.x+Math.cos(r)*FP*1.4, u.y+Math.sin(r)*FP*1.4);
    const s2 = tileSpeed(u.x+Math.cos(r)*FP*2.6, u.y+Math.sin(r)*FP*2.6);
    if (s1<=0) continue;
    const score = s1*2 + s2 - Math.abs(off)/512;
    if (score>bestScore){ bestScore=score; bestA=a; }
  }
  const d = angDiff(u.heading, bestA);
  order.steer = Math.max(-FP, Math.min(FP, Math.round(d/spec.turnRate*FP)));
  order.throttle = Math.abs(d)>640 ? Math.round(FP*0.25) : FP;
  if (u.blocked){ order.throttle=-FP; order.steer=FP; }
}
globalThis.controller = {
  draft(h){
    const d=h.draft; if(!d) return undefined;
    const tries=[["mbt","mbt","scout","artillery"],["mbt","mbt","scout","scout"],["mbt","scout","scout","scout"]];
    for (const pick of tries){
      const cost = pick.reduce((c,k)=>c+(d.costs[k]??99),0);
      if (cost<=d.budget && pick.every(k=>d.roster.includes(k))) return pick;
    }
    return undefined;
  },
  hello(h){
    rules=h.rules; map=h.map; side=h.side;
    home=[map.width*FP/2, map.height*FP/2];
  },
  tick(o){
    const alive=o.units.filter(u=>u.alive);
    const cx=alive.reduce((s,u)=>s+u.x,0)/Math.max(1,alive.length);
    const cy=alive.reduce((s,u)=>s+u.y,0)/Math.max(1,alive.length);
    const objs=(o.objectives||[]).filter(x=>!(x.owner===side&&x.state==="held"))
      .sort((a,b)=>b.weight-a.weight);
    const out=[];
    alive.forEach((u,idx)=>{
      const spec=rules.units[u.kind], order={id:u.id};
      const gun=spec.gun||{};
      // Focus fire: weakest contact we can actually hit, else nearest contact.
      let target=null, td=Infinity, tScore=Infinity;
      for (const c of o.contacts||[]){
        const d=dist(u.x,u.y,c.x,c.y);
        const inRange = gun.maxRange && d<=gun.maxRange*1.15;
        const score = inRange ? (c.hp??100)*FP + d*0.01 : 1e12 + d;
        if (score<tScore){ tScore=score; target=c; td=d; }
      }
      const hpFrac = u.maxHp ? u.hp/u.maxHp : 1;
      let goal=null;
      if (objs.length){
        // Spread out: heavier objectives get the earlier (usually heavier) units,
        // but a unit already close to an objective keeps it.
        let best=null, bs=-1;
        objs.forEach((ob,i)=>{
          const d=dist(u.x,u.y,ob.x,ob.y)/FP;
          const s=ob.weight/(1+d) - (i===idx%objs.length?0:0.15);
          if(s>bs){bs=s;best=ob;}
        });
        if (dist(u.x,u.y,best.x,best.y) > FP*1.2) goal=[best.x,best.y];
      } else if (dist(u.x,u.y,home[0],home[1])>FP*2) goal=home;
      if (target && gun.maxRange){
        const ideal=gun.maxRange*(u.kind==="scout"?0.85:0.65);
        if (u.kind==="artillery" && td < (gun.minRange||0)*1.6)
          goal=[u.x*2-target.x, u.y*2-target.y];
        else if (td < ideal*0.55 && u.kind!=="mbt")
          goal=[u.x+(u.x-target.x), u.y+(u.y-target.y)]; // kite fragile units
        else if (td <= gun.maxRange && hpFrac>0.3)
          goal=null; // in the firing band: stop and shoot accurately
        else if (td > gun.maxRange)
          goal=[target.x,target.y]; // close to firing range
      }
      if (hpFrac<=0.3 && target && td<FP*10)
        goal=[cx+(cx-target.x)*0.5, cy+(cy-target.y)*0.5]; // fall back, keep shooting
      if (goal && o.canMove) steerToward(u,spec,goal[0],goal[1],order);
      if (target){
        // Lead the target if the observation carries velocity.
        const lead = gun.mode==="direct" && target.vx!==undefined ? Math.min(20, td/FP*2) : 0;
        const ax=target.x+(target.vx||0)*lead, ay=target.y+(target.vy||0)*lead;
        if (gun.mode==="none"){
          if (spec.secondary && u.reload2===0 && td<=spec.secondary.maxRange) order.fire=true;
        } else if (gun.mode==="direct"){
          order.aimAt=[Math.round(ax),Math.round(ay)];
          const aimed=Math.abs(angDiff(u.turret,angTo(u.x,u.y,ax,ay)))<=gun.aimTolerance;
          if (u.reload===0 && aimed && td<=gun.maxRange) order.fire=true;
        } else if (u.reload===0 && td>=(gun.minRange||0) && td<=gun.maxRange){
          order.fire=[target.x,target.y];
        }
        if (order.target!==undefined || gun.mode==="lock") order.target=target.id;
      }
      out.push(order);
    });
    return {units:out};
  }
};
