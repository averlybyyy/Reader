export const otherLanguage=language=>language==='ru'?'en':'ru';
export function detectLanguage(chapters,hint=''){
 let sample='';
 for(const chapter of chapters){for(const p of chapter.paragraphs||[]){sample+=p.slice(0,12000-sample.length);if(sample.length>=12000)break;}if(sample.length>=12000)break;}
 const ru=(sample.match(/[А-Яа-яЁё]/g)||[]).length,en=(sample.match(/[A-Za-z]/g)||[]).length;
 if(ru+en<12&&/^(ru|en)(-|$)/i.test(hint))return hint.toLowerCase().slice(0,2);
 return ru>en?'ru':'en';
}
const detected=new WeakMap();
export function bookLanguage(book){
 if(book.sourceLanguage==='ru'||book.sourceLanguage==='en')return book.sourceLanguage;
 if(book.chapters.some(c=>c.parallel===true))return 'en';
 if(!detected.has(book))detected.set(book,detectLanguage(book.chapters));
 return detected.get(book);
}
