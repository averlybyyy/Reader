import test from 'node:test';
import assert from 'node:assert/strict';
import {detectLanguage,bookLanguage} from '../src/language.js';
import {bookWordStats,readingStats,chapterParagraphs,countWords} from '../src/core.js';
test('language comes from text, with metadata for short fragments and an explicit override',()=>{
 const chapters=[{paragraphs:['У окна спит кошка. Она видит птиц и деревья.']}];
 assert.equal(detectLanguage(chapters,'en-US'),'ru');
 assert.equal(detectLanguage([{paragraphs:['A cat watches the birds.']}],'ru'),'en');
 assert.equal(detectLanguage([{paragraphs:['OK']}],'ru-RU'),'ru');
 const book={chapters};assert.equal(bookLanguage(book),'ru');book.sourceLanguage='en';assert.equal(bookLanguage(book),'en');
 assert.equal(bookLanguage({chapters:[{...chapters[0],parallel:true}]}),'en');
});
test('Russian original counts remain stable when the English translation changes',()=>{
 const book={sourceLanguage:'ru',chapters:[{paragraphs:['Кошка спит.']},{paragraphs:['Собака сидит у окна.','Кошка смотрит на птиц.'],translations:['A much longer translation with extra words.','Another translation.']}]};
 assert.deepEqual(bookWordStats(book),{counts:[2,8],before:[0,2],total:10});
 const at={chapter:1,paragraph:1,offset:.5};assert.equal(readingStats(book,1,.1,at).read,8);
 book.chapters[1].translations=['Changed.','Changed again.'];assert.equal(readingStats(book,1,.8,at).read,8);
 assert.equal(readingStats(book,1,1).percent,100);
 const long={paragraphs:['Ёжик идёт домой. '.repeat(400)]},parts=chapterParagraphs(long,'ru');
 assert.ok(parts.length>1);assert.equal(parts.reduce((n,p)=>n+countWords(p,'ru'),0),1200);
});
