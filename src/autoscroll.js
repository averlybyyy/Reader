export function normalizeAutoSpeed(value){const n=Number(value);return Number.isFinite(n)?Math.max(.25,Math.min(3,Math.round(n*4)/4)):1;}

// Interpolate within a supplied sentence pair; otherwise follow the paragraph.
export function pairedOffset(offset,sourceLength,targetLength,ranges){
 if(!sourceLength||!targetLength)return 0;
 const at=Math.max(0,Math.min(sourceLength,offset));
 const pair=ranges?.find(r=>at>=r[0]&&(at<r[1]||at===sourceLength&&at===r[1]));
 return pair?pair[2]+(at-pair[0])/(pair[1]-pair[0])*(pair[3]-pair[2]):at/sourceLength*targetLength;
}

export function createAutoScroll({area,strip,follow=()=>null,onState=()=>{},onCheckpoint=()=>{},onEnd=()=>{},requestFrame=fn=>requestAnimationFrame(fn),cancelFrame=id=>cancelAnimationFrame(id),isVisible=()=>!document.hidden,requestWakeLock=()=>navigator.wakeLock?.request('screen')}){
 let running=false,speed=1,frameId=null,lastTime=null,lastFollow=0,lastSave=0,cursor=0,applied=0,targetLeft=null,snap=true,waiting=false,wake=null,session=0;
 const release=lock=>{if(lock)Promise.resolve(lock.release()).catch(()=>{});};
 function stop(){if(!running)return;running=false;session++;if(frameId!==null)cancelFrame(frameId);frameId=null;release(wake);wake=null;onState(false);onCheckpoint();}
 function track(){const value=follow();if(!running)return;waiting=!!value?.wait;if(Number.isFinite(value?.left)){targetLeft=Math.max(0,Math.min(strip.scrollWidth-strip.clientWidth,value.left));if(snap){strip.scrollLeft=targetLeft;snap=false;}}}
 function frame(now){
  if(!running)return;if(!isVisible()||!area.isConnected){stop();return;}
  const dt=lastTime===null?0:Math.max(0,Math.min(100,now-lastTime));lastTime=now;
  if(!lastFollow||now-lastFollow>=180){lastFollow=now;track();if(!running)return;}
  if(Math.abs(area.scrollTop-applied)>1)cursor=area.scrollTop;
  if(!waiting){cursor=Math.min(Math.max(0,area.scrollHeight-area.clientHeight),cursor+12*speed*dt/1000);area.scrollTop=cursor;}
  else cursor=area.scrollTop;
  applied=area.scrollTop;
  if(targetLeft!==null){const target=Math.max(0,Math.min(strip.scrollWidth-strip.clientWidth,targetLeft));strip.scrollLeft+=(target-strip.scrollLeft)*Math.min(1,dt/160);}
  if(!lastSave)lastSave=now;else if(now-lastSave>=8000){lastSave=now;onCheckpoint();}
  if(!waiting&&cursor>=area.scrollHeight-area.clientHeight-1){stop();onEnd();return;}
  frameId=requestFrame(frame);
 }
 function start(){
  if(running||!isVisible()||!area.isConnected)return;
  running=true;lastTime=null;lastFollow=0;lastSave=0;cursor=applied=area.scrollTop;targetLeft=null;snap=true;waiting=false;const token=++session;
  onState(true);track();if(!running)return;
  Promise.resolve().then(requestWakeLock).then(lock=>{if(running&&token===session)wake=lock;else release(lock);}).catch(()=>{});
  frameId=requestFrame(frame);
 }
 return {start,stop,setSpeed(value){speed=normalizeAutoSpeed(value);return speed;},get running(){return running;},get speed(){return speed;}};
}
