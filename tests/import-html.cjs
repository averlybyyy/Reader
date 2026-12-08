const path=require('node:path'),assert=require('node:assert/strict');
const pw=require(process.env.READER_PLAYWRIGHT||path.join(process.env.READER_DEPENDENCIES,'playwright'));
const engine=process.env.READER_BROWSER||'chromium',base=process.env.READER_TEST_URL||'http://127.0.0.1:4173/Reader/';
// Synthetic prose in the structure of AO3's downloads/show and download_chapter
// templates: https://github.com/otwcode/otwarchive/tree/master/app/views/downloads
const preface='<div id="preface"><h2 class="toc-heading">Preface</h2><p class="message">Posted on AO3</p><div class="meta"><dl><dt>Words:</dt><dd>999999</dd></dl><h1>Night &amp; Day</h1><div class="byline">by <a rel="author">First Author</a>, <a rel="author">Second Author</a></div><p>Summary</p><blockquote class="userstuff"><p>Summary is not a chapter.</p></blockquote></div></div>';
const afterword='<div id="afterword"><h2>Afterword</h2><div id="endnotes"><blockquote class="userstuff">Work endnotes.</blockquote></div><p>Please comment!</p></div>';
const en='<!doctype html><html><head><meta charset="utf-8"><title>Night and Day - Authors - Fandom</title></head><body>'+preface+'<div id="chapters" class="userstuff"><div class="meta group"><h2 class="heading">Chapter 1: Morning</h2><blockquote class="userstuff"><p>Chapter summary.</p></blockquote><div class="endnote-link">See notes</div></div><div class="userstuff"><p>A <em>cat</em> sits beside the window.</p></div><div class="meta" id="endnotes1"><blockquote class="userstuff">Chapter endnotes.</blockquote></div><div class="meta group"><h2 class="heading">Chapter 2: Evening</h2></div><div class="userstuff"><p>A dog sleeps.</p></div></div>'+afterword+'</body></html>';
const ru='<html><head><title>Wrong title</title></head><body>'+preface.replace('Night &amp; Day','Русский рассказ')+'<div id="chapters" class="userstuff"><h2 class="toc-heading">Русский рассказ</h2><div class="userstuff"><p>Кошка сидит у окна.</p></div></div>'+afterword+'</body></html>';
(async()=>{const browser=await pw[engine].launch({headless:true,...(engine==='chromium'?{executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'}:{})});try{
 const context=await browser.newContext({serviceWorkers:'block',viewport:{width:390,height:844},isMobile:true,hasTouch:true}),page=await context.newPage(),external=[],requests=[],errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await context.route('https://**/*',r=>{
  const u=new URL(r.request().url());if(u.origin===new URL(base).origin)return r.continue();
  if(/^(translate\.googleapis\.com|clients5\.google\.com)$/.test(u.hostname)){
   const q=u.searchParams.get('q'),sl=u.searchParams.get('sl'),tl=u.searchParams.get('tl');requests.push({q,sl,tl});
   const translated=sl==='ru'?(q.toLowerCase()==='кошка'?'cat':q.replaceAll('Кошка сидит у окна.','A cat sits beside the window.')):(q==='cat'?'кошка':q==='dog'?'собака':q.replaceAll('A cat sits beside the window.','Кошка сидит у окна.').replaceAll('A dog sleeps.','Собака спит.'));
   return r.fulfill({json:[[[translated,q]],null]});
  }external.push(r.request().url());return r.abort();
 });
 await page.goto(base);await page.waitForSelector('#add-books');
 const result=await page.evaluate(async({en,ru})=>{
  const {importBook}=await import('./src/importers.js'),{bookWordStats}=await import('./src/core.js');
  const read=(source,name='book.html')=>importBook(new File([source],name,{type:'text/html'}));
  const english=await read(en,'AO3.HTML'),russian=await read(ru,'story.htm');
  const generic=await read('<!doctype html><html><head><title>Fallback title</title><meta name="author" content="Generic Author"><script>window.htmlExecuted=true</script><style>@import "https://invalid.example/style";</style><link rel="stylesheet" href="https://invalid.example/style"><meta http-equiv="refresh" content="0;url=https://invalid.example/redirect"></head><body><nav>Menu</nav><article><h1>Plain page</h1><p>One <b>bold</b> paragraph.</p><div>Before<p>Middle.</p>After</div><h2>Second</h2><blockquote>Quote.</blockquote><ul><li>First <em>item</em><ul><li>Nested.</li></ul>Tail.</li></ul><p><span>Line one<br>Line two.</span></p><img src="https://invalid.example/img" onerror="window.htmlExecuted=true"><iframe src="https://invalid.example/frame"></iframe><object data="https://invalid.example/object"></object><p hidden>Hidden.</p><script src="https://invalid.example/script"></script></article><footer>Footer</footer></body></html>');
  const untitled=await read('<div>First<p>Second.</p>Last</div>','File name.HTM');
  const anon=await read(ru.replace(/<div class="byline">[\s\S]*?<\/div>/,'<div class="byline">by Anonymous</div>'));
  const legacy=new Uint8Array([...new TextEncoder().encode('<meta http-equiv="Content-Type" content="text/html; charset=windows-1251"><p>'),0xcf,0xf0,0xe8,0xe2,0xe5,0xf2,32,0xec,0xe8,0xf0,46,...new TextEncoder().encode('</p>')]);
  const encoded=await read(legacy),bom=await read('\uFEFF'+en);
  let emptyError='',sizeError='';try{await read('<html><nav>Menu</nav><script>alert(1)</script></html>');}catch(e){emptyError=e.message;}
  try{await read('x'.repeat(10*1024*1024+1));}catch(e){sizeError=e.message;}
  const {prepareSnapshot,restoreSnapshot}=await import('./src/cloud-format.js'),objects=new Map(),snapshot={version:2,books:[english,russian],vocab:[],settings:[]};
  const manifest=await prepareSnapshot(snapshot,{id:'html-test',name:'Test'},async(k,v)=>objects.set(k,v));const restored=await restoreSnapshot(manifest,async k=>objects.get(k));
  return {english,russian,generic,untitled,anon,encoded,bom,emptyError,sizeError,count:bookWordStats(english).total,executed:!!window.htmlExecuted,before:snapshot.books,after:restored.books};
 },{en,ru});
 assert.equal(result.english.title,'Night & Day');assert.equal(result.english.author,'First Author, Second Author');assert.equal(result.english.format,'HTML');assert.equal(result.english.sourceLanguage,'en');
 assert.deepEqual(result.english.chapters,[{title:'Chapter 1: Morning',paragraphs:['A cat sits beside the window.']},{title:'Chapter 2: Evening',paragraphs:['A dog sleeps.']}]);assert.equal(result.count,9);
 assert.equal(result.russian.title,'Русский рассказ');assert.equal(result.russian.sourceLanguage,'ru');assert.equal(result.russian.chapters.length,1);assert.deepEqual(result.russian.chapters[0].paragraphs,['Кошка сидит у окна.']);assert.equal(result.anon.author,'Anonymous');
 assert.equal(result.generic.title,'Plain page');assert.equal(result.generic.author,'Generic Author');
 assert.deepEqual(result.generic.chapters,[{title:'Plain page',paragraphs:['One bold paragraph.','Before','Middle.','After']},{title:'Second',paragraphs:['Quote.','First item','Nested.','Tail.','Line one Line two.']}]);
 assert.equal(result.untitled.title,'File name');assert.deepEqual(result.untitled.chapters[0].paragraphs,['First','Second.','Last']);assert.deepEqual(result.encoded.chapters[0].paragraphs,['Привет мир.']);assert.deepEqual(result.bom.chapters,result.english.chapters);
 assert.match(result.emptyError,/не найден читаемый текст/);assert.match(result.sizeError,/больше 10 МБ/);assert.equal(result.executed,false);assert.deepEqual(external,[]);assert.deepEqual(result.after,result.before);
 console.log('PASS ('+engine+'): AO3 one/multiple chapters, authors, no metadata/notes, generic HTML, nested text, charset/BOM, inert content, size limit, cloud round trip');
 const accept=await page.locator('#book-files').getAttribute('accept');assert.match(accept,/\.html,/);assert.match(accept,/\.htm,/);assert.match(accept,/text\/html/);
 await page.locator('#book-files').setInputFiles([{name:'AO3.html',mimeType:'text/html',buffer:Buffer.from(en)},{name:'Russian.htm',mimeType:'text/html',buffer:Buffer.from(ru)}]);
 await page.waitForSelector('[aria-label="Читать Night & Day"]');await page.click('[aria-label="Читать Night & Day"]');await page.waitForSelector('#translation-strip .ru-word');
 assert.equal(await page.locator('#reading-content p[data-p]').textContent(),'A cat sits beside the window.');await page.locator('#reading-content [data-family="cat"]').click();await page.waitForFunction(()=>document.querySelector('.word-ipa')?.textContent.includes('/'));await page.click('[data-status="known"]');await page.waitForSelector('#reading-content .word.known');
 await page.click('#next-chapter');await page.waitForFunction(()=>document.querySelector('#reading-content p[data-p]')?.textContent==='A dog sleeps.');await page.click('#reader-back');await page.click('[aria-label="Читать Русский рассказ"]');await page.waitForSelector('#reading-content[lang="ru"] .ru-word');await page.waitForSelector('#translation-strip .word.known');
 await page.click('#reader-swap');await page.waitForSelector('#reading-content[lang="en"] .word.known');assert.equal(await page.locator('#reading-content p[data-p]').textContent(),'A cat sits beside the window.');
 assert.ok(requests.some(r=>r.sl==='en'&&r.tl==='ru'));assert.ok(requests.some(r=>r.sl==='ru'&&r.tl==='en'));assert.deepEqual(errors,[]);
 await page.click('#reader-back');await page.click('#ao3-help');assert.match(await page.locator('.modal').innerText(),/Download → HTML/);await page.screenshot({path:'test-results/html-import-'+engine+'.png'});
 console.log('PASS ('+engine+'): multi-file picker, both translation directions, IPA, shared vocabulary, chapter navigation, EN/RU swap and AO3 dialog');
 await context.close();
 }finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
