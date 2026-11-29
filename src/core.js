import {bookLanguage} from './language.js';
export const escapeHTML=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const irregular={am:'be',is:'be',are:'be',was:'be',were:'be',been:'be',being:'be',has:'have',had:'have',does:'do',did:'do',done:'do',went:'go',gone:'go',saw:'see',seen:'see',got:'get',gotten:'get',took:'take',taken:'take',came:'come',made:'make',knew:'know',known:'know',thought:'think',said:'say',told:'tell',bought:'buy',brought:'bring',found:'find',felt:'feel',left:'leave',kept:'keep',held:'hold',wrote:'write',written:'write',ran:'run',ate:'eat',eaten:'eat',drank:'drink',drunk:'drink',slept:'sleep',spoke:'speak',spoken:'speak',children:'child',people:'person',men:'man',women:'woman',mice:'mouse',teeth:'tooth',feet:'foot',geese:'goose',doggy:'dog',doggie:'dog',doggies:'dog',doggys:'dog',puppies:'puppy'};
const memo=new Map();
export function baseWord(input){let w=input.toLowerCase().replace(/[’‘]/g,"'").replace(/'s$/,'').replace(/s'$/,'s').replace(/^'+|'+$/g,'');if(irregular[w])return irregular[w];if(memo.has(w))return memo.get(w);let root=w;if(globalThis.nlp){try{const doc=globalThis.nlp(w);const n=doc.nouns();const v=doc.verbs();if(n.found)root=n.toSingular().text('normal')||w;else if(v.found)root=v.toInfinitive().text('normal')||w;}catch{}}else if(w.length>4&&w.endsWith('ies'))root=w.slice(0,-3)+'y';else if(w.length>3&&w.endsWith('s')&&!/(ss|us|is)$/.test(w))root=w.slice(0,-1);root=irregular[root]||root;memo.set(w,root);return root;}
export function family(word,aliases={}){const w=word.toLowerCase().replace(/’/g,"'");return aliases[w]||aliases[baseWord(w)]||baseWord(w);}
export function tokens(text){return text.split(/([A-Za-z]+(?:['’][A-Za-z]+)*(?:['’])?)/g).filter(Boolean).map(text=>({text,word:/^[A-Za-z]/.test(text)}));}
export function segments(text,max=1200,language='en'){const sentences=globalThis.Intl?.Segmenter?[...new Intl.Segmenter(language,{granularity:'sentence'}).segment(text)].map(s=>s.segment):text.match(/[^.!?]+[.!?]*\s*/g)||[text];const out=[];let part='';for(let sentence of sentences){while(sentence.length>max){if(part){out.push(part.trim());part='';}let cut=sentence.lastIndexOf(' ',max);if(cut<max/2)cut=max;out.push(sentence.slice(0,cut).trim());sentence=sentence.slice(cut).trim();}if(part.length+sentence.length>max){out.push(part.trim());part='';}part+=sentence;}if(part.trim())out.push(part.trim());return out;}
export function chapterParagraphs(chapter,language='en'){return chapter.parallel===true?chapter.paragraphs:chapter.paragraphs.flatMap(p=>segments(p,1200,language));}
// Count the original, including English originals in paired EN/RU books.
export function countWords(text,language='en'){return (String(text).match(language==='ru'?/[А-Яа-яЁёA-Za-z]+(?:[-’'][А-Яа-яЁёA-Za-z]+)*/g:/[A-Za-z]+(?:['’][A-Za-z]+)*(?:['’])?/g)||[]).length;}
const wordTotals=new WeakMap(),paragraphTotals=new WeakMap();
const unit=n=>Math.max(0,Math.min(1,Number(n)||0));
function cumulative(counts){let total=0;const before=counts.map(n=>{const at=total;total+=n;return at;});return {counts,before,total};}
export function bookWordStats(book){const lang=bookLanguage(book);if(!wordTotals.has(book.chapters))wordTotals.set(book.chapters,new Map());const cached=wordTotals.get(book.chapters);if(!cached.has(lang))cached.set(lang,cumulative(book.chapters.map(c=>c.paragraphs.reduce((n,p)=>n+countWords(p,lang),0))));return cached.get(lang);}
export function readingStats(book,chapter=book.lastChapter||0,progress=book.chapterProgress||0,position=book.position){
 const stats=bookWordStats(book),index=Math.max(0,Math.min(stats.counts.length-1,Math.trunc(Number(chapter)||0))),chapterWords=stats.counts[index]||0,p=unit(progress);
 let current=chapterWords*p;
 if(position?.chapter===index){
  if(p===1||position.atEnd)current=chapterWords;
  else if(position.atStart)current=0;
  else if(Number.isInteger(position.paragraph)&&position.paragraph>=0){
   const c=book.chapters[index],lang=bookLanguage(book);if(!paragraphTotals.has(c.paragraphs))paragraphTotals.set(c.paragraphs,new Map());const cached=paragraphTotals.get(c.paragraphs);if(!cached.has(lang))cached.set(lang,cumulative(chapterParagraphs(c,lang).map(p=>countWords(p,lang))));
   const ps=cached.get(lang),i=position.paragraph;
   if(i<ps.counts.length)current=ps.before[i]+ps.counts[i]*unit(position.offset);
  }
 }
 const chapterRead=Math.floor(Math.min(chapterWords,current)),read=Math.min(stats.total,(stats.before[index]||0)+chapterRead);
 return {chapterWords,chapterRead,chapterPercent:chapterWords?Math.round(100*chapterRead/chapterWords):0,total:stats.total,read,percent:stats.total?Math.round(100*read/stats.total):0};
}
const wholeNumber=new Intl.NumberFormat('ru',{maximumFractionDigits:0,useGrouping:true});
export const formatWords=n=>wholeNumber.format(Math.max(0,Math.round(Number(n)||0)));
export function chapterCount(n,pdf=false){const forms=pdf?['раздел','раздела','разделов']:['глава','главы','глав'];return `${n} ${forms[n%100>=11&&n%100<=14?2:n%10===1?0:n%10>=2&&n%10<=4?1:2]}`;}
export function bookProgress(book){return readingStats(book).percent;}
export function validateBackup(data){if(!data||!([1,2].includes(data.version))||!Array.isArray(data.books))throw new Error('Это не резервная копия Reader.');if(data.books.length>5000)throw new Error('Слишком много книг в копии.');for(const b of data.books){if(typeof b.id!=='string'||typeof b.title!=='string'||!Array.isArray(b.chapters)||!b.chapters.length||b.chapters.some(c=>!Array.isArray(c.paragraphs)||c.paragraphs.some(p=>typeof p!=='string')))throw new Error('В копии повреждены данные книги.');}const vocab=data.vocab||Object.entries(data.dict||{}).map(([word,status])=>({word,status:status==='unsure'?'learning':status}));if(!Array.isArray(vocab)||vocab.some(w=>typeof w.word!=='string'||!['known','learning','unknown'].includes(w.status)))throw new Error('В копии повреждён словарь.');return {books:data.books,vocab,settings:Array.isArray(data.settings)?data.settings.filter(x=>typeof x.key==='string'):[]};}
export function csvVocab(vocab){const q=s=>'"'+String(s??'').replace(/"/g,'""')+'"';return '\uFEFF'+[['word','translation','ipa','status','updated_at'],...vocab.map(w=>[w.word,w.translation,w.ipa,w.status,new Date(w.updatedAt||Date.now()).toISOString()])].map(r=>r.map(q).join(',')).join('\r\n');}
export function russianMatch(text,translations,ratio=.5){const candidates=translations.flatMap(t=>String(t).toLowerCase().split(/[,;\/]/)).map(t=>t.trim()).filter(t=>/^[а-яё-]+$/i.test(t));const words=[...text.matchAll(/[а-яё]+/gi)];let best=null;const stem=s=>s.toLowerCase().replace(/ё/g,'е').replace(/(?:ами|ями|ого|его|ому|ему|ах|ях|ой|ей|ый|ий|ая|яя|ое|ее|ую|юю|ам|ям|ом|ем|ы|и|а|я|у|ю|е|о)$/,'');for(const m of words){let strength=0;for(const c of candidates){if(m[0].toLowerCase()===c)strength=2;else if(stem(c).length>=4&&stem(m[0])===stem(c))strength=Math.max(strength,1);}if(strength){const score=strength-Math.abs(m.index/Math.max(1,text.length)-ratio)*.7;if(!best||score>best.score)best={start:m.index,end:m.index+m[0].length,score};}}return best;}
