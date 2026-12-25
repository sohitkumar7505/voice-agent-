export async function voice(text: string, signal: AbortSignal, emit?: (data:string)=>void) {
  if (typeof text !== 'string' || !text.trim() || text.length > 800) throw Error('Invalid speech text');
  const model = process.env.GEMINI_TTS_MODEL || 'gemini-3.8-flash-lite-tts';
  const prompt = text;
  const response = await fetch('https://generativelanguage.googleapis.com/v1beta/models/'+encodeURIComponent(model)+':streamGenerateContent?alt=sse', {
    method:'POST', signal,
    headers:{'Content-Type':'application/json','x-goog-api-key':process.env.GEMINI_API_KEY || ''},
    body:JSON.stringify({
      contents:[{parts:[{text:prompt}]}],
      generationConfig:{responseModalities:['AUDIO'],speechConfig:{
        voiceConfig:{prebuiltVoiceConfig:{voiceName:'Gacrux'}}
      }}
    })
  });
  if (!response.ok) throw Error('Speech unavailable ('+response.status+')');
  if (!response.body) throw Error('Missing audio stream');
  const chunks:Buffer[]=[];
  let received=false;
  let pending='';
  for await (const fragment of response.body.pipeThrough(new TextDecoderStream())) {
    const lines=(pending+fragment).split('\n');
    pending=lines.pop()!;
    for (const line of lines) {
      if (!line.startsWith('data:')) continue;
      const event=JSON.parse(line.slice(5));
      if(event.error)throw Error('Speech stream failed');
      for(const part of event.candidates?.[0]?.content?.parts ?? []){
        const audio=part.inlineData;
        if(!audio?.data)continue;
        if(!/^audio\/l16\b.*rate=24000\b/i.test(audio.mimeType))throw Error('Unsupported voice format');
        received=true;
        if(emit)emit(audio.data);
        else chunks.push(Buffer.from(audio.data,'base64'));
      }
    }
  }
  if(!received)throw Error('Missing PCM audio');
  if(emit)return;
  const pcm=Buffer.concat(chunks);
  const rate=24000;
  // Wrap mono 16-bit PCM for native browser playback.
  const header = Buffer.alloc(44);
  header.write('RIFF'); header.writeUInt32LE(36+pcm.length,4);
  header.write('WAVEfmt ',8); header.writeUInt32LE(16,16);
  header.writeUInt16LE(1,20); header.writeUInt16LE(1,22);
  header.writeUInt32LE(rate,24); header.writeUInt32LE(rate*2,28);
  header.writeUInt16LE(2,32); header.writeUInt16LE(16,34);
  header.write('data',36); header.writeUInt32LE(pcm.length,40);
  return Buffer.concat([header,pcm]);
}
