const path=require('node:path'),assert=require('node:assert/strict');
const pw=require(process.env.READER_PLAYWRIGHT||path.join(process.env.READER_DEPENDENCIES,'playwright'));
const engine=process.env.READER_BROWSER||'chromium',base=process.env.READER_TEST_URL||'http://127.0.0.1:4173/Reader/';
(async()=>{const browser=await pw[engine].launch({headless:true,...(engine==='chromium'?{executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'}:{})});try{
 const context=await browser.newContext({serviceWorkers:'block'}),page=await context.newPage(),external=[];
 await context.route('https://**/*',r=>{if(new URL(r.request().url()).origin===new URL(base).origin)return r.continue();external.push(r.request().url());return r.abort();});
 await page.goto(base);await page.waitForSelector('#add-books');
 const result=await page.evaluate(async()=>{
  const {importBook}=await import('./src/importers.js'),{bookWordStats}=await import('./src/core.js');
  const md='# Текст из Notion\n\nПервый **важный** абзац с [ссылкой](https://invalid.example/).\n\nВторой абзац.\n\n## Продолжение\n\n- Кошка спит.\n- Собака гуляет.\n\n> Цитата.\n\n<aside>Заметка в рамке.</aside>\n\n<script>window.importExecuted=true</script>\n\n![Обложка](https://invalid.example/image.png)\n\n<img src="https://invalid.example/attack" onerror="window.importExecuted=true">';
  const read=(source,name)=>importBook(new File([source],name));
  const direct=await read(md,'Текст из Notion aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.md');
  const zip=new JSZip();zip.file('Export/Текст aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.md',md);zip.file('Export/cover.png',new Uint8Array([0,1,2]));zip.file('__MACOSX/._other.md','# Ignore');
  const zipped=await read(await zip.generateAsync({type:'uint8array'}),'Notion export.zip');
  const outer=new JSZip();outer.file('Export.zip',await zip.generateAsync({type:'uint8array'}));const nested=await read(await outer.generateAsync({type:'uint8array'}),'outer.zip');
  const en=await read('# English page\n\nA **cat** sits beside the window.\n\nA dog sleeps.','English.md');
  const txt=await read('\uFEFFРусский текст.\n\nВторой абзац.','Личный текст.txt');
  const noHeading=await read('Один абзац.','Название bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb.md');
  const csvZip=new JSZip();csvZip.file('data.csv','Name,Value\nA,1');let csvError='';try{await read(await csvZip.generateAsync({type:'uint8array'}),'database.zip');}catch(e){csvError=e.message;}
  const fb=await read('<?xml version="1.0"?><FictionBook><description><title-info><book-title>Русская книга</book-title><lang>ru</lang></title-info></description><body><section><title><p>Глава</p></title><p>Кошка сидит у окна и смотрит на птиц.</p></section></body></FictionBook>','russian.fb2');
  const ep=new JSZip();ep.file('META-INF/container.xml','<container><rootfiles><rootfile full-path="content.opf"/></rootfiles></container>');ep.file('content.opf','<package><metadata><title>Русский EPUB</title><language>en</language></metadata><manifest><item id="ch" href="ch.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="ch"/></spine></package>');ep.file('ch.xhtml','<html><body><h1>Глава</h1><p>Кошка сидит у окна и смотрит на птиц.</p></body></html>');const epub=await read(await ep.generateAsync({type:'uint8array'}),'russian.epub');
  const {prepareSnapshot,restoreSnapshot}=await import('./src/cloud-format.js'),objects=new Map();const snapshot={version:2,books:[zipped,en,fb,epub],vocab:[],settings:[]};const manifest=await prepareSnapshot(snapshot,{id:'test',name:'Test'},async(k,v)=>objects.set(k,v));const restored=await restoreSnapshot(manifest,async k=>objects.get(k));
  return {direct,zipped,nested,en,txt,noHeading,csvError,fb,epub,before:snapshot.books,after:restored.books,count:bookWordStats(direct).total,executed:!!window.importExecuted};
 });
 assert.equal(result.direct.sourceLanguage,'ru');assert.equal(result.direct.readingMode,'ru');assert.equal(result.direct.title,'Текст из Notion');assert.equal(result.direct.chapters.length,2);
 assert.deepEqual(result.direct.chapters[0].paragraphs,['Первый важный абзац с ссылкой.','Второй абзац.']);
 assert.deepEqual(result.direct.chapters[1].paragraphs,['Кошка спит.','Собака гуляет.','Цитата.','Заметка в рамке.']);
 assert.deepEqual(result.zipped.chapters,result.direct.chapters);assert.deepEqual(result.nested.chapters,result.direct.chapters);assert.equal(result.zipped.format,'MD');
 assert.equal(result.en.sourceLanguage,'en');assert.equal(result.en.chapters[0].paragraphs[0],'A cat sits beside the window.');assert.equal(result.txt.sourceLanguage,'ru');assert.equal(result.txt.chapters[0].paragraphs.length,2);assert.equal(result.noHeading.title,'Название');
 assert.match(result.csvError,/нет текста Markdown/);assert.equal(result.fb.sourceLanguage,'ru');assert.equal(result.epub.sourceLanguage,'ru');assert.equal(result.executed,false);assert.deepEqual(external,[]);assert.deepEqual(result.after,result.before);assert.ok(result.count>0);
 console.log('PASS ('+engine+'): Notion ZIP/nested ZIP/MD, headings, lists, plain TXT, Russian EPUB/FB2, inert imports, CSV rejection and cloud round trip');await context.close();
 }finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
