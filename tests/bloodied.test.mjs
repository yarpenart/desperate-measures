import {test} from "node:test";
import assert from "node:assert/strict";
import {registerActorHooks} from "../scripts/hooks/actor-hooks.js";
import {BloodiedManager} from "../scripts/managers/BloodiedManager.js";

const gm={id:"gm",isGM:true,active:true}, player={id:"player",isGM:false,active:true}, other={id:"second",active:true};
const handlers={};
globalThis.Hooks={on(k,fn){handlers[k]=fn;}};
globalThis.foundry={utils:{hasProperty:(o,path)=>path.split(".").reduce((o,k)=>o?.[k],o)!==undefined}};
registerActorHooks();

function setup({withGM=true,owners=[player],hp=100}={}) {
  const calls=[];
  const users=new Map([player,other,...withGM?[gm]:[]].map(u=>[u.id,u]));
  users.activeGM=withGM?gm:null;
  globalThis.game={user:player,users,settings:{get:(mod,key)=>key==="bloodiedThreshold"?50:false}};
  const make=id=>({id,type:"character",apps:{},system:{attributes:{hp:{max:124,value:hp}}},
    get isOwner(){return game.user.isGM||owners.includes(game.user);},
    testUserPermission(u,k){return k==="OWNER" && owners.includes(u);},
    canUserModify(u,k){return k==="update" && (u.isGM || owners.includes(u));},
    getFlag(){return this.previous;},
    async setFlag(scope,key,val){assert.ok(this.isOwner);assert.equal(scope,"desperate-measures");
      assert.equal(key,"bloodied");calls.push([game.user.id,id,val]);this.previous=val;}
  });
  const base=make("base"),shape=make("shape");
  game.actors=[base,shape];
  return {calls,base,shape};
}

test("Observer on ready, HP update, and combat changes never writes a foreign actor or Archon",async()=>{
  const {calls,base,shape}=setup({owners:[]});
  for (const actor of [base,shape]) {
    assert.equal(await BloodiedManager.update(actor),false);
    await handlers.updateActor(actor,{system:{attributes:{hp:{value:100}}}},{},gm.id);
    actor.system.attributes.hp.value=40;
    assert.equal(await BloodiedManager.update(actor),true);
  }
  await handlers.updateCombat();
  assert.deepEqual(calls,[]);
});
test("A GM and two owners produce exactly one write per actor and threshold change",async()=>{
  const {calls,base,shape}=setup({owners:[player,other]});
  for (const u of [player,gm,other]) { game.user=u; await handlers.updateCombat(); }
  base.system.attributes.hp.value=62;
  for (const u of [player,gm,other]) {
    game.user=u;await handlers.updateActor(base,{system:{attributes:{hp:{value:62}}}},{},player.id);
  }
  assert.deepEqual(calls,[["gm","base",false],["gm","shape",false],["gm","base",true]]);
  assert.equal(shape.previous,false);
});
test("With no GM, the primary updater wins, then a single active owner",async()=>{
  const {calls,base}=setup({withGM:false,owners:[player,other],hp:42});
  base.primaryUpdater=other;
  for (const u of [player,other]) {game.user=u;assert.equal(await BloodiedManager.update(base),true);}
  base.primaryUpdater=null;base.system.attributes.hp.value=100;
  for (const u of [other,player]) {game.user=u;assert.equal(await BloodiedManager.update(base),false);}
  assert.deepEqual(calls,[["second","base",true],["player","base",false]]);
});
test("No edits on veto, lost ownership, unrelated updates, or compendium entries",async()=>{
  const {calls,base}=setup({withGM:false});
  await handlers.updateActor(base,{name:"other"},{},player.id);
  base.pack="reference";await BloodiedManager.update(base);
  base.pack=null;base.canUserModify=()=>false;await BloodiedManager.update(base);
  base.canUserModify=()=>true;
  const queued=BloodiedManager.update(base);game.user=other;await queued;
  assert.deepEqual(calls,[]);
});
test("Overlapping callbacks serialize a single transition and recover after an error",async()=>{
  const {calls,base}=setup({hp:60});game.user=gm;
  const update=()=>BloodiedManager.update(base);
  await Promise.all([update(),update(),update()]);
  assert.deepEqual(calls,[["gm","base",true]]);
  const write=base.setFlag.bind(base);
  base.system.attributes.hp.value=100;
  base.setFlag=async()=>{throw new Error("cancel");};
  await assert.rejects(update(),/cancel/);
  base.setFlag=write;
  await update();
  assert.deepEqual(calls,[["gm","base",true],["gm","base",false]]);
});
