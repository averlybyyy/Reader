import test from 'node:test';
import assert from 'node:assert/strict';
import {createAutoScroll,normalizeAutoSpeed,pairedOffset} from '../src/autoscroll.js';

function harness({rounded=false,max=1000}={}){
 let top=0,clock=0,id=0,visible=true,next=null,waiting=false,left=50,checkpoints=0,ended=0,requested=0,released=0;
 const states=[],area={isConnected:true,scrollHeight:max+100,clientHeight:100,get scrollTop(){return top;},set scrollTop(n){top=Math.max(0,Math.min(max,rounded?Math.floor(n):n));}},strip={scrollLeft:0,scrollWidth:2000,clientWidth:200};
 const auto=createAutoScroll({area,strip,follow:()=>({left,wait:waiting}),onState:s=>states.push(s),onCheckpoint:()=>checkpoints++,onEnd:()=>ended++,requestFrame:f=>{next=f;return ++id;},cancelFrame:()=>{next=null;},isVisible:()=>visible,requestWakeLock:async()=>{requested++;return {release:async()=>released++};}});
 return {auto,area,strip,states,tick(ms){clock+=ms;const f=next;next=null;f?.(clock);},run(ms){for(let n=0;n<ms;n+=20)this.tick(20);},wait(v){waiting=v;},hide(){visible=false;},target(v){left=v;},get checkpoints(){return checkpoints;},get ended(){return ended;},get requested(){return requested;},get released(){return released;}};
}

test('speed is bounded and supplied sentence pairs handle unequal language lengths',()=>{
 assert.equal(normalizeAutoSpeed(undefined),1);assert.equal(normalizeAutoSpeed(0),.25);assert.equal(normalizeAutoSpeed(20),3);assert.equal(normalizeAutoSpeed(1.27),1.25);
 assert.equal(pairedOffset(50,100,300),150);
 const ranges=[[0,20,0,200],[20,100,200,300]];
 assert.equal(pairedOffset(10,100,300,ranges),100);assert.equal(pairedOffset(60,100,300,ranges),250);assert.equal(pairedOffset(100,100,300,ranges),300);
 assert.equal(pairedOffset(250,300,100,ranges.map(r=>[r[2],r[3],r[0],r[1]])),60);
 assert.equal(pairedOffset(10,0,0),0);
});

test('fractional motion works with integer scrollTop, speed changes and delayed frames',()=>{
 const h=harness({rounded:true});h.auto.setSpeed(.25);h.auto.start();h.tick(0);h.run(1000);assert.ok(h.area.scrollTop>=2&&h.area.scrollTop<=3);
 h.auto.setSpeed(2);const before=h.area.scrollTop;h.run(1000);assert.ok(h.area.scrollTop-before>=23&&h.area.scrollTop-before<=25);
 const last=h.area.scrollTop;h.tick(60000);assert.ok(h.area.scrollTop-last<=3,'no jump after a suspended frame');h.auto.stop();const stopped=h.area.scrollTop;h.run(1000);assert.equal(h.area.scrollTop,stopped);assert.deepEqual(h.states,[true,false]);
});

test('translation follows smoothly, pending Russian text waits and scrolling checkpoints continue',()=>{
 const h=harness();h.auto.start();assert.equal(h.strip.scrollLeft,50);h.tick(0);h.target(400);h.run(250);assert.ok(h.strip.scrollLeft>50&&h.strip.scrollLeft<400);
 h.wait(true);h.run(200);const stopped=h.area.scrollTop;h.run(1000);assert.equal(h.area.scrollTop,stopped);
 h.wait(false);h.run(8500);assert.ok(h.area.scrollTop>stopped);assert.ok(h.checkpoints>=1);h.auto.stop();
});

test('end of chapter and hidden page stop movement and release the wake lock',async()=>{
 const h=harness({max:5});h.auto.start();await new Promise(r=>setImmediate(r));h.run(1000);assert.equal(h.auto.running,false);assert.equal(h.ended,1);await new Promise(r=>setImmediate(r));assert.equal(h.released,1);
 const hidden=harness();hidden.auto.start();await new Promise(r=>setImmediate(r));hidden.run(500);hidden.hide();hidden.tick(20);const top=hidden.area.scrollTop;hidden.run(1000);assert.equal(hidden.auto.running,false);assert.equal(hidden.area.scrollTop,top);await new Promise(r=>setImmediate(r));assert.equal(hidden.released,1);
});

test('a late wake lock is released after a quick stop',async()=>{
 const h=harness();h.auto.start();h.auto.stop();await new Promise(r=>setImmediate(r));assert.equal(h.requested,1);assert.equal(h.released,1);
});
