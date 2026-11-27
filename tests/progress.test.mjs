import test from 'node:test';
import assert from 'node:assert/strict';
import {countWords,bookWordStats,readingStats,bookProgress,formatWords,chapterCount,chapterParagraphs} from '../src/core.js';

test('English word totals count repetitions and contractions, excluding translations and headings',()=>{
 const book={chapters:[{title:'Do not count this heading',paragraphs:["Don't stop. Dogs’ toys, dog's toy. Dog, dog — well-known! 123"],translations:['Русский текст намного длиннее и не должен менять количество английских слов.']}]};
 assert.equal(countWords(book.chapters[0].paragraphs[0]),10);
 assert.equal(bookWordStats(book).total,10);
 assert.equal(countWords('… 123 — русский текст'),0);
 assert.equal(countWords("I’m here; I'm here."),4);
});

test('reading progress is weighted by English words, including legacy scroll positions',()=>{
 const book={chapters:[{paragraphs:['Extraordinarily.']},{paragraphs:['I am a cat.']}],lastChapter:1,chapterProgress:.5};
 assert.deepEqual(bookWordStats(book),{counts:[1,4],before:[0,1],total:5});
 assert.deepEqual(readingStats(book),{chapterWords:4,chapterRead:2,chapterPercent:50,total:5,read:3,percent:60});
 assert.equal(bookProgress(book),60);
 assert.equal(readingStats(book,0,0).read,0);
 assert.equal(readingStats(book,1,1).read,5);
 assert.equal(readingStats(book,1,9).percent,100);
 assert.equal(readingStats(book,1,-1).read,1);
});

test('logical paragraph position gives the same estimate across EN/RU and changing scroll geometry',()=>{
 const book={chapters:[{paragraphs:['One two.']},{parallel:true,paragraphs:['One two three four.','Five six seven eight nine ten.'],translations:['Раз.','Очень другой по длине перевод.']}]};
 const position={chapter:1,paragraph:1,offset:.5};
 assert.deepEqual(readingStats(book,1,.2,position),{chapterWords:10,chapterRead:7,chapterPercent:70,total:12,read:9,percent:75});
 assert.equal(readingStats(book,1,.8,position).read,9);
 assert.equal(readingStats(book,1,.5,{chapter:0,paragraph:1,offset:.5}).read,7,'ignore stale position from another chapter');
 assert.equal(readingStats(book,1,0,{chapter:1,atStart:true}).read,2);
 assert.equal(readingStats(book,1,1,position).read,12);
 assert.equal(readingStats(book,1,.8,{chapter:1,atEnd:true}).read,12);
});

test('positions in split long paragraphs use rendered English segments',()=>{
 const chapter={paragraphs:['A small cat sleeps. '.repeat(200).trim()]},book={chapters:[chapter]},parts=chapterParagraphs(chapter);
 assert.ok(parts.length>1);
 const expected=countWords(parts[0]);
 assert.equal(readingStats(book,0,.1,{chapter:0,paragraph:1,offset:0}).read,expected);
 assert.equal(readingStats(book,0,1).read,800);
 assert.deepEqual(readingStats({chapters:[{paragraphs:['… 123']}]}),{chapterWords:0,chapterRead:0,chapterPercent:0,total:0,read:0,percent:0});
});

test('full counts use grouped digits without rounding or unit labels',()=>{
 assert.equal(formatWords(0),'0');assert.equal(formatWords(82),'82');
 assert.match(formatWords(3200),/^3\s200$/);
 assert.match(formatWords(302147),/^302\s147$/);
 assert.match(formatWords(12003456),/^12\s003\s456$/);
 assert.deepEqual([1,2,5,11,21,82,114].map(n=>chapterCount(n)),['1 глава','2 главы','5 глав','11 глав','21 глава','82 главы','114 глав']);
 assert.equal(chapterCount(22,true),'22 раздела');
});

test('chapter and book percentages use the same whole-word counters shown in both rows',()=>{
 const book={chapters:[{paragraphs:['One two.']},{paragraphs:['Three four five six.']}]};
 const stats=readingStats(book,1,.875);
 assert.deepEqual(stats,{chapterWords:4,chapterRead:3,chapterPercent:75,total:6,read:5,percent:83});
 assert.equal(readingStats(book,1,1).chapterRead,4);
 assert.equal(readingStats(book,1,1).chapterPercent,100);
});
