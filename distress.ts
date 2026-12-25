// Only intercept strong student cues. Leave contextual dialogue to the role-play model.
export function studentSignal(input: string): 'pause' | 'check_in' | undefined {
  const text = input.toLowerCase().replace(/[’']/g, '')
    .replace(/[^a-z0-9]+/g, ' ').trim()
    .replace(/\bi am\b/g, 'im').replace(/\bcannot\b/g, 'cant');

  const urgent = [
    /^(?:sorry |please |lets |can we |could we |i want to |i need to ){0,3}(?:stop|pause|exit|end|quit) (?:the |this )?(?:session|role ?play|simulation|exercise|scenario)\b/,
    /\bim (?:feeling )?(?:really |actually )?(?:starting to panic|panicked|freaking out|panicking|having a panic attack|about to panic|in distress|not ok(?:ay)?)\b/,
    /\bi (?:cant|can no longer) (?:continue|carry on|do this|cope|go on|keep going)\b/,
    /\bi (?:dont feel safe|feel unsafe|need (?:a |to take a )?break)\b/,
    /\bi (?:need|want|have) to (?:stop|pause|exit|quit)(?: now| here| please| this| the simulation| the session| the exercise| the role play| role play)*$/,
    /^(?:(?:please|just|sorry|can we|could we|can you|could you|can i|could i|lets|id like to) )*(?:stop|pause|end|quit)(?: (?:this|the|my))?(?: (?:simulation|session|exercise|scenario|role ?play|practice|conversation))?(?: right now| now| please| here| immediately| for a moment)*$/,
    /\b(?:i need|i want|id like|can someone|let me|can i|could i|please|can you|could you) (?:to )?(?:(?:check in with|talk to|speak to|speak with|call|get|contact|see|ask for|help from) )?(?:my |a |the )?(?:educator|trainer|supervisor|instructor)\b/,
  ];
  if (urgent.some(rule => rule.test(text))) return 'pause';

  const uncertain = [
    /\bthis (?:is feeling|is making me|hits) (?:a little |slightly |a bit )?(?:heavy|uncomfortable|close to home)\b/,
    /\bim not sure im (?:doing )?ok(?:ay)?\b/,
    /\bi need a (?:quick )?breather\b/,
    /\b(?:im|i feel) (?:feeling |getting |a (?:bit|little) |really |very |quite )*(?:overwhelmed|anxious|distressed|upset|uncomfortable|stressed|nervous|struggling|shaken|uneasy|scared)\b/,
    /\b(?:im finding (?:this|it)|this is|its) (?:all |a bit |a little |getting )*(?:too much|much for me|overwhelming|hard for me)\b/,
    /\bim finding (?:this|it) a bit much\b/,
    /\bi (?:need a moment|need help|dont know if i can continue)\b/,
  ];
  if (uncertain.some(rule => rule.test(text))) return 'check_in';
}
