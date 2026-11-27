import test from 'node:test';
import assert from 'node:assert/strict';
import {parseParallel} from '../src/parallel.js';
import {chapterParagraphs} from '../src/core.js';
import {alignWord,wordSpans} from '../src/alignment.js';
const fixture=()=>({format:'ReaderParallel',version:1,sourceLanguage:'en',translationLanguage:'ru',title:'Parallel test',author:'Test',chapters:[{title:'One',paragraphs:['A dog. A cat!'],translations:['Собака, а потом кошка.'],parallelRanges:[[[0,7,0,8],[7,13,8,22]]]}]});
test('paired EPUB keeps long units intact and validates complete offset coverage',()=>{
 const data=fixture();data.chapters[0].paragraphs=['A dog. A cat! '.repeat(150).trim()];data.chapters[0].translations=['Собака и кошка. '.repeat(150).trim()];data.chapters[0].parallelRanges=[[[0,data.chapters[0].paragraphs[0].length,0,data.chapters[0].translations[0].length]]];
 const parsed=parseParallel(JSON.stringify(data));assert.deepEqual(chapterParagraphs(parsed.chapters[0]),data.chapters[0].paragraphs);assert.equal(parsed.translationSource,'Перевод из книги');
 for(const corrupt of [d=>d.chapters[0].translations=[],d=>d.chapters[0].parallelRanges[0][0][0]=1,d=>d.chapters[0].parallelRanges[0][0][3]++,d=>d.version=2]){const bad=structuredClone(data);corrupt(bad);assert.throws(()=>parseParallel(JSON.stringify(bad)),/повреждён/);}
});
test('prepared ranges override misleading sentence counts in both directions',()=>{
 const en='A dog sleeps. It is quiet. The cat wakes.',ru='Собака тихо спит. Кошка проснулась.',cut=en.indexOf('The cat'),rcut=ru.indexOf('Кошка'),ranges=[[0,cut,0,rcut],[cut,en.length,rcut,ru.length]];
 const ci=wordSpans(en).findIndex(w=>w.text==='cat'),ri=wordSpans(ru,'ru').findIndex(w=>w.text==='Кошка');
 assert.equal(alignWord(en,ru,ci,['кошка'],'en','ru',ranges).text,'Кошка');
 assert.equal(alignWord(ru,en,ri,['cat'],'ru','en',ranges.map(r=>[r[2],r[3],r[0],r[1]])).text,'cat');
 const fallback=alignWord(en,ru,ci,[],'en','ru',ranges);assert.ok(fallback.start>=rcut);assert.equal(fallback.approximate,true);
});
test('prepared contextual word links work offline and take priority over an unrelated dictionary sense',()=>{
 const en='The bed is cold.',ru='На кровати пусто.',links=[[4,3]];
 assert.equal(alignWord(en,ru,1,['матрас'],'en','ru',null,links).text,'кровати');
 assert.equal(alignWord(ru,en,1,[],'ru','en',null,links.map(p=>[p[1],p[0]])).text,'bed');
 const data=fixture();data.chapters[0].parallelRanges=[[[0,13,0,22]]];data.chapters[0].parallelWords=[[[2,0]]];assert.deepEqual(parseParallel(JSON.stringify(data)).chapters[0].parallelWords,data.chapters[0].parallelWords);
 data.chapters[0].parallelWords[0].push([2,5]);assert.throws(()=>parseParallel(JSON.stringify(data)),/повреждён/);
});
