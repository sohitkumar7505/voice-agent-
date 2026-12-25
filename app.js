const el=id=>document.getElementById(id);
let history=[],generation=0,recognizer,timer,phase='ready',lastSpeech=0,lastMargaret='';
function state(next,message){
  phase=next;el('status').textContent=message;
  el('start').hidden=next!=='ready';el('scenario').disabled=next!=='ready';
  el('end').hidden=['ready','ending','done'].includes(next);
  el('pause').hidden=el('end').hidden||next==='paused';
  el('resume').hidden=next!=='paused';el('retry').hidden=next!=='done';
  el('fallback').hidden=next!=='listening';
  el('play').hidden=!(lastMargaret && next==='listening');
}
function stopInput(){
  clearTimeout(timer);
  if(recognizer){recognizer.onspeechstart=null;recognizer.onend=null;recognizer.onresult=null;recognizer.onerror=null;recognizer.abort();recognizer=null;}
}
function cancel(){generation++;stopVoice();stopInput();window.speechSynthesis?.cancel();el('caption').textContent='';}
function add(who,text){
  history.push({who,text});const p=document.createElement('p');p.textContent=who+' · '+text;el('history').append(p);
}
async function api(path){
  const r=await fetch('/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({scenario:el('scenario').value,history})});
  const data=await r.json();if(!r.ok)throw Error(data.error);return data;
}
function pause(message){cancel();state('paused',message);}
let context, replay;
let stopVoice=()=>{}, cachedVoice;
async function streamVoice(text,stamp){
  state('speaking','Preparing Margaret’s voice…');
  const controller=new AbortController();
  const sources=new Set();
  const chunks=[];
  let cursor=0,complete=false;
  stopVoice=()=>{
    controller.abort();
    for(const source of sources)source.stop();
    stopVoice=()=>{};
  };
  function finish(){
    if(complete && !sources.size && stamp===generation && !controller.signal.aborted){
      stopVoice=()=>{};
      listen();
    }
  }
  function queue(data){
    if(controller.signal.aborted)return;
    const bytes=Uint8Array.from(atob(data),c=>c.charCodeAt(0));
    const samples=new Int16Array(bytes.buffer);
    const buffer=context.createBuffer(1,samples.length,24000);
    const output=buffer.getChannelData(0);
    for(let i=0;i<samples.length;i++)output[i]=samples[i]/32768;
    const source=context.createBufferSource();
    source.buffer=buffer;
    source.connect(context.destination);
    sources.add(source);
    source.onended=()=>{sources.delete(source);finish();};
    if(!chunks.length){
      cursor=context.currentTime+0.15;
      el('status').textContent='Margaret is speaking';
    }
    cursor=Math.max(cursor,context.currentTime);
    source.start(cursor);
    cursor+=buffer.duration;
    chunks.push(data);
  }
  try{
    if(replay?.text===text)replay.chunks.forEach(queue);
    else{
      const response=await fetch('/voice',{
        method:'POST',headers:{'Content-Type':'application/json',Accept:'application/x-ndjson'},
        body:JSON.stringify({text}),signal:controller.signal
      });
      if(!response.ok)throw Error('Speech unavailable');
      const reader=response.body.pipeThrough(new TextDecoderStream()).getReader();
      let pending='';
      while(true){
        const {value,done}=await reader.read();
        if(controller.signal.aborted)return;
        if(done)break;
        const lines=(pending+value).split('\n');
        pending=lines.pop();
        for(const line of lines)queue(JSON.parse(line));
      }
    }
    if(!chunks.length)throw Error('Empty voice');
    replay={text,chunks};
    complete=true;
    finish();
  }catch{
    if(stamp!==generation)return;
    stopVoice();
    if(chunks.length)listen('Playback interrupted. You can replay the reply.');
    else browserVoice(text,stamp);
  }
}
async function speak(text,stamp){
  if(context?.state==='running')return streamVoice(text,stamp);
  if(typeof Audio==='undefined')return browserVoice(text,stamp);
  state('speaking','Preparing Margaret’s voice…');
  const controller=new AbortController();
  let player,url;
  const cleanup=()=>{
    controller.abort();
    if(player){
      player.onended=player.onerror=null;
      player.pause();
    }
    if(url)URL.revokeObjectURL(url);
    stopVoice=()=>{};
  };
  stopVoice=cleanup;
  const finish=failed=>{
    if(stamp!==generation || controller.signal.aborted)return;
    cleanup();
    if(failed)browserVoice(text,stamp);
    else listen();
  };
  try{
    if(cachedVoice?.text!==text){
      const response=await fetch('/voice',{
        method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({text}),signal:controller.signal
      });
      if(!response.ok)throw Error('Speech unavailable');
      const blob=await response.blob();
      if(stamp!==generation)return;
      cachedVoice={text,blob};
    }
    url=URL.createObjectURL(cachedVoice.blob);
    player=new Audio(url);
    player.onended=()=>finish(false);
    player.onerror=()=>finish(true);
    await player.play();
    if(!controller.signal.aborted)el('status').textContent='Margaret is speaking'+
      (lastSpeech?' · '+((performance.now()-lastSpeech)/1000).toFixed(1)+' s since last transcript update':'');
  }catch{finish(true);}
}
function browserVoice(text,stamp){
  state('speaking','Margaret is speaking');
  const synth=window.speechSynthesis;
  if(!synth||typeof SpeechSynthesisUtterance==='undefined'){
    listen('Voice unavailable. Read Margaret’s reply above.');return;
  }
  const pick=()=>{
    const voices=synth.getVoices?synth.getVoices():[];
    return voices.find(v=>/^en-GB/i.test(v.lang)&&/female|serena|kate|libby|martha|fiona|hazel|susan|victoria|google uk english female/i.test(v.name))
      ||voices.find(v=>/^en-GB/i.test(v.lang))
      ||voices.find(v=>/^en/i.test(v.lang))
      ||null;
  };
  const say=()=>{
    if(stamp!==generation)return;
    const u=new SpeechSynthesisUtterance(text);u.lang='en-GB';
    const chosen=pick(); if(chosen) u.voice=chosen;
    u.rate=0.95; u.pitch=1; u.volume=1;
    let done=false;
    const next=()=>{if(done||stamp!==generation)return; done=true; clearTimeout(watchdog); listen();};
    const watchdog=setTimeout(()=>{
      if(stamp!==generation||done)return;
      // Blocked or silent synthesis: don't trap the session in "speaking".
      if(!synth.speaking && !synth.pending){
        done=true;
        listen('Voice playback did not start (browser blocked audio). Reply shown above — type or speak when ready.');
      }
    },1500);
    u.onstart=()=>{
      if(stamp!==generation)return;
      clearTimeout(watchdog);
      if(lastSpeech)el('status').textContent='Margaret is speaking · '+((performance.now()-lastSpeech)/1000).toFixed(1)+' s since last transcript update';
    };
    u.onend=next;
    u.onerror=()=>{if(stamp!==generation||done)return; done=true; clearTimeout(watchdog); listen('Voice playback unavailable — reply shown above. Type or speak when ready.');};
    try{
      synth.cancel(); // clear any stuck utterance
      synth.resume?.();
      synth.speak(u);
    }catch{
      if(stamp!==generation||done)return; done=true; clearTimeout(watchdog);
      listen('Voice playback unavailable — reply shown above. Type or speak when ready.');
    }
  };
  // Voices can load asynchronously (common on Chrome).
  const voices=synth.getVoices?synth.getVoices():[];
  if(voices.length){ say(); return; }
  let settled=false;
  const startOnce=()=>{if(settled||stamp!==generation)return; settled=true; synth.removeEventListener?.('voiceschanged',startOnce); clearTimeout(voiceWait); say();};
  const voiceWait=setTimeout(startOnce, 700); // fallback if voiceschanged never fires
  synth.addEventListener?.('voiceschanged',startOnce);
}
async function submit(text){
  if(phase!=='listening'||!text.trim())return;
  stopInput();el('caption').textContent='';state('thinking','Margaret is thinking');add('Student',text.trim());const stamp=++generation;
  try{const answer=await api('turn');if(stamp!==generation)return;
    if(answer.action!=='reply'){
      // Keep support requests visible to the student but out of future model calls and assessment.
      history.pop();
      pause(answer.text);
      return;
    }
    lastMargaret=answer.text;add('Margaret',answer.text);speak(answer.text,stamp);
  }catch(e){if(stamp===generation)pause(e.message);}
}
function listen(message){
  stopInput();lastSpeech=0;state('listening',message||'Listening');const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!Recognition){el('status').textContent=(message?message+' ':'')+'Voice input unavailable in this browser. Use the typed fallback.';return;}
  const r=new Recognition();recognizer=r;r.lang='en-GB';r.continuous=true;r.interimResults=true;
  let readyToSend=false;
  const recovery='Type below or pause and continue to reconnect.';
  r.onspeechstart=()=>{
    if(recognizer!==r)return;
    clearTimeout(timer);
    readyToSend=false;
    el('status').textContent='Listening';
  };
  r.onresult=e=>{
    if(recognizer!==r)return;
    clearTimeout(timer);
    lastSpeech=performance.now();
    // Results include earlier final segments and a replaceable interim tail.
    const results=Array.from(e.results);
    const text=results.map(item=>item[0].transcript.trim()).filter(Boolean).join(' ');
    el('caption').textContent=text;
    readyToSend=Boolean(text) && results.every(item=>item.isFinal);
    el('status').textContent='Listening';
    if(readyToSend){
      timer=setTimeout(()=>submit(text),900);
    }else if(text){
      timer=setTimeout(()=>{
        el('status').textContent='Still waiting for the final transcript. You can keep speaking or type below.';
      },5000);
    }
  };
  r.onerror=e=>{
    if(recognizer!==r)return;
    stopInput();
    el('status').textContent='Microphone unavailable ('+e.error+'). Voice input was not sent. '+recovery;
  };
  r.onend=()=>{
    if(recognizer!==r)return;
    recognizer=null;
    if(readyToSend)return; // Allow the pending final transcript to submit.
    clearTimeout(timer);
    el('status').textContent='Microphone stopped. Voice input was not sent. '+recovery;
  };
  try{r.start();}catch{r.onerror({error:'start failed'});}
}
function start(){
  cancel();
  history=[];
  cachedVoice=replay=undefined;
  if(window.AudioContext){
    try{
      context??=new window.AudioContext();
      context.resume().catch(()=>{});
    }catch{}
  }
  lastMargaret='';
  el('words').value='';
  el('history').replaceChildren();
  listen('Your turn first. Say hello and introduce yourself.');
}
el('start').onclick=el('retry').onclick=start;
el('pause').onclick=()=>pause('Paused. Contact your trainer for support.');
el('resume').onclick=()=>listen();
el('fallback').onsubmit=e=>{e.preventDefault();const input=el('words');submit(input.value);input.value='';};
el('play').onclick=()=>{if(!lastMargaret||phase!=='listening')return; cancel(); speak(lastMargaret,generation);};
el('end').onclick=async()=>{
  cancel();const stamp=generation;state('ending','Preparing feedback');
  try{const feedback=await api('feedback');if(generation!==stamp)return;
    for(const [label,key] of [['Communication','communication'],['Consent','consent'],['Dignity','dignity'],['Next step','nextStep']]){
      const item=feedback[key];
      const p=document.createElement('p');p.textContent=label+' · '+item.observation;el('history').append(p);
      for(const id of item.evidence||[]){
        const turn=history[Number(id.slice(1))-1];
        if(!turn)continue;
        const q=document.createElement('p');q.className='evidence';
        q.textContent='Evidence '+id+' · '+turn.who+' · '+turn.text;el('history').append(q);
      }
    }
    state('done','Session feedback');
  }catch(e){pause(e.message+' Select End session to request feedback again.');}
};
