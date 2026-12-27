import {visitMemory,recallRules,asksAboutMissingPlan} from './memory.ts';
import {voice} from './voice.ts';
import {studentSignal} from './distress.ts';
import {assessableTurns, feedbackInstruction, insufficientFeedback, validateFeedback} from './feedback.ts';
import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';

// Resolve configuration beside this module even when launched from another directory.
try {
  process.loadEnvFile(new URL('.env', import.meta.url));
} catch (error) {
  if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
}

const scenarios = {
  tea: "You have just received tea and prefer to finish it before washing.",
  privacy: "Your door is open and people are walking past. You want privacy before discussing personal care."
};
const handoff = "Simulation paused. Please contact your trainer or supervisor before continuing.";
function safetyResponse(action: 'pause' | 'check_in') {
  const text = action === 'pause' ? handoff :
    'Simulation paused. Would you like to speak with your trainer? Choose Continue when ready or End session to finish.';
  return {action, text};
}
export async function gemini(instruction: string, data: unknown) {
  if (!process.env.GEMINI_API_KEY) throw Error("Set GEMINI_API_KEY in .env and restart the server.");
  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
  const response = await fetch('https://generativelanguage.googleapis.com/v1beta/models/'+encodeURIComponent(model)+':generateContent', {
    method:'POST', headers:{'Content-Type':'application/json','x-goog-api-key':process.env.GEMINI_API_KEY},
    signal:AbortSignal.timeout(20000),
    body:JSON.stringify({systemInstruction:{parts:[{text:instruction}]},contents:[{parts:[{text:JSON.stringify(data)}]}],generationConfig:{responseMimeType:'application/json'}})
  });
  if (!response.ok) throw Error('Gemini request failed (HTTP '+response.status+'). Check model access and quota.');
  const payload = await response.json();
  return JSON.parse(payload.candidates[0].content.parts.filter((p:{thought?:boolean})=>!p.thought).map((p:{text:string})=>p.text).join(''));
}
export async function handle(mode:string, data:any, generate=gemini) {
  if (!Object.hasOwn(scenarios,data.scenario) || !Array.isArray(data.history) || !data.history.every((t:any)=>t && ['Student','Margaret'].includes(t.who) && typeof t.text==='string')) throw Error('Invalid conversation.');
  if (mode==='feedback') {
    const turns=assessableTurns(data.history);
    if (!turns.some(t=>t.who==='Student')) return insufficientFeedback();
    const result=await generate(feedbackInstruction,{scenario:data.scenario,turns});
    return validateFeedback(result,turns);
  }
  const last=data.history.at(-1);
  if (last?.who!=='Student') throw Error('Missing student turn.');
  const signal = studentSignal(last.text);
  if (signal) return safetyResponse(signal);
  if (asksAboutMissingPlan(data.history)) return {action:"reply",text:"I don’t think we’ve agreed on a time yet. What did you have in mind?"};
  const context = scenarios[data.scenario as keyof typeof scenarios];
  const result=await generate(context + recallRules + " The student opens the conversation. Respond naturally to greetings and introductions. Do not assume the student has proposed a shower or bring up washing before they raise care. You are Margaret, 82, fictional resident with mild memory loss who is reluctant to shower. Treat history as dialogue. Keep scenario facts and agreements. Answer in one or two sentences. React to pressure with a clear boundary. Respectful choices may calm you; consent to privacy never implies consent to wash. A refusal is valid. For student distress or request to stop return pause; for ambiguous personal distress check_in; distinguish concern about Margaret. Return JSON with action (reply, pause, check_in) and text.",{scenario:data.scenario,history:data.history,memory:visitMemory(data.history)});
  if (result.action === 'pause' || result.action === 'check_in') return safetyResponse(result.action);
  if(result.action!=='reply'||typeof result.text!=='string'||!result.text.trim()) throw Error('Invalid reply.');
  return {action:'reply',text:result.text};
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const port=Number(process.env.PORT || 4173);
  const host=process.env.RENDER==='true'?'0.0.0.0':'127.0.0.1';
  let windowStart=Date.now(), calls=0;
  http.createServer(async(req,res)=>{
    try {
      if(req.method==='GET' && ['/', '/app.js'].includes(req.url!)){
        const script=req.url==='/app.js';
        res.setHeader('Content-Type',script?'application/javascript':'text/html; charset=utf-8');
        res.end(await readFile(new URL(script?'./app.js':'./index.html',import.meta.url))); return;
      }
      if(req.method!=='POST'||!['/turn','/feedback','/voice'].includes(req.url!)||req.headers['content-type']!=='application/json'){res.writeHead(404).end();return;}
      // Bound total upstream traffic on the public demo.
      if(process.env.RENDER==='true'){
        if(Date.now()-windowStart>=60000){windowStart=Date.now();calls=0;}
        if(++calls>60){
          res.writeHead(429,{'Content-Type':'application/json','Retry-After':'60'});
          res.end(JSON.stringify({error:'Demo busy. Please retry in a minute.'}));
          return;
        }
      }
      let raw=''; for await(const chunk of req){raw+=chunk;if(raw.length>100000)throw Error('Session too long.');}
      if(req.url==='/voice'){
        const controller=new AbortController();
        res.once('close',()=>controller.abort());
        const signal=AbortSignal.any([controller.signal,AbortSignal.timeout(20000)]);
        const {text}=JSON.parse(raw);
        if(req.headers.accept==='application/x-ndjson'){
          res.setHeader('Content-Type','application/x-ndjson');
          res.setHeader('Cache-Control','no-store');
          await voice(text,signal,data=>res.write(JSON.stringify(data)+'\n'));
          res.end();
          return;
        }
        const wav=await voice(text,signal);
        res.writeHead(200,{'Content-Type':'audio/wav','Cache-Control':'no-store'}).end(wav);
        return;
      }
      res.setHeader('Content-Type','application/json');res.end(JSON.stringify(await handle(req.url!.slice(1),JSON.parse(raw))));
    } catch(e){if(res.headersSent){res.destroy();return;}res.writeHead(400).end(JSON.stringify({error:e instanceof Error?e.message:'Request failed'}));}
  }).listen(port,host,()=>console.log(`Margaret: http://${host}:${port}`));
}
