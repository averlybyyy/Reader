// Run with the local server. READER_PLAYWRIGHT can point to an older Playwright
// package to verify WebKit 16.x; no personal book files are used by this test.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const deps=process.env.READER_DEPENDENCIES;
const pw=require(process.env.READER_PLAYWRIGHT||path.join(deps,'playwright'));
const JSZip=require(path.join(deps,'jszip'));
const engine=process.env.READER_BROWSER||'webkit';
const base=process.env.READER_TEST_URL||'http://127.0.0.1:4173/Reader/';
async function fixture(containerBOM,opfBOM,paired=false,broken=false){
 const z=new JSZip(),bom='\uFEFF';
 z.file('mimetype','application/epub+zip');
 z.file('META-INF/container.xml',(containerBOM?bom:'')+'<?xml version="1.0"?><container xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OPS/book.opf"/></rootfiles></container>');
 z.file('OPS/book.opf',(opfBOM?bom:'')+'<?xml version="1.0" encoding="UTF-8"?>'+(broken?'<package>':'<package xmlns="http://www.idpf.org/2007/opf" version="3.0"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>Night Library</dc:title><dc:creator>Test</dc:creator></metadata><manifest><item id="ch" href="chapter.xhtml" media-type="application/xhtml+xml"/><item id="cover" href="cover.png" media-type="image/png" properties="cover-image"/></manifest><spine><itemref idref="ch"/></spine></package>'));
 z.file('OPS/chapter.xhtml','<html><body><h1>One</h1><p>A dog sleeps.</p></body></html>');
 z.file('OPS/cover.png',fs.readFileSync('icons/icon-192.png'));
 if(paired)z.file('META-INF/reader-parallel.json',JSON.stringify({format:'ReaderParallel',version:1,sourceLanguage:'en',translationLanguage:'ru',title:'Paired Library',author:'Test',chapters:[{title:'One',paragraphs:['A dog sleeps.'],translations:['Собака спит.'],parallelRanges:[[[0,13,0,12]]],parallelWords:[[[2,0]]]}]}));
 return (await z.generateAsync({type:'nodebuffer'})).toString('base64');
}
(async()=>{
 const browser=await pw[engine].launch({headless:true,...(engine==='chromium'?{executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'}:{})});
 try{
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  await context.route('https://**/*',r=>r.abort());const page=await context.newPage();
  await page.goto(base);await page.waitForSelector('#add-books');
  const read=async(buffer,name='sample.epub')=>page.evaluate(async({buffer,name})=>{
   const {importBook}=await import('./src/importers.js');
   const bytes=Uint8Array.from(atob(buffer),c=>c.charCodeAt(0));
   try{return {book:await importBook(new File([bytes],name))};}catch(e){return {error:e.message};}
  },{buffer,name});
  let ordinary;
  for(const [container,opf] of [[false,false],[true,false],[false,true],[true,true]]){
   const result=await read(await fixture(container,opf));assert.ok(!result.error,result.error);
   const b=result.book;assert.equal(b.title,'Night Library');assert.equal(b.author,'Test');assert.ok(b.cover.startsWith('data:image/png;'));assert.deepEqual(b.chapters,[{title:'One',paragraphs:['A dog sleeps.']}]);
   if(!ordinary)ordinary=b.chapters;else assert.deepEqual(b.chapters,ordinary);
  }
  const paired=await read(await fixture(true,true,true));assert.ok(!paired.error,paired.error);assert.equal(paired.book.title,'Paired Library');assert.deepEqual(paired.book.chapters[0].translations,['Собака спит.']);assert.deepEqual(paired.book.chapters[0].parallelWords,[[[2,0]]]);
  const corrupt=await read(await fixture(true,true,false,true));assert.match(corrupt.error,/Не удалось прочитать структуру книги/);
  const fb2='\uFEFF<?xml version="1.0" encoding="UTF-8"?><FictionBook xmlns="http://www.gribuser.ru/xml/fictionbook/2.0"><description><title-info><book-title>FB2 test</book-title></title-info></description><body><section><p>A cat sleeps.</p></section></body></FictionBook>';
  const fb=await read(Buffer.from(fb2).toString('base64'),'sample.fb2');assert.ok(!fb.error,fb.error);assert.equal(fb.book.chapters[0].paragraphs[0],'A cat sleeps.');
  const zip=new JSZip();zip.file('sample.fb2',fb2);const zipped=await read((await zip.generateAsync({type:'nodebuffer'})).toString('base64'),'sample.zip');assert.deepEqual(zipped.book.chapters,fb.book.chapters);
  console.log('PASS ('+engine+'): plain/BOM container and OPF, metadata, cover, chapters, paired translation, FB2/ZIP, malformed XML rejection');
  await context.close();
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
