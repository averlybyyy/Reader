const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const pw=require(process.env.READER_PLAYWRIGHT||path.join(process.env.READER_DEPENDENCIES,'playwright'));
const engine=process.env.READER_BROWSER||'chromium',base=process.env.READER_TEST_URL||'http://127.0.0.1:4173/Reader/';
(async()=>{
 const browser=await pw[engine].launch({headless:true,...(engine==='chromium'?{executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'}:{})});
 try{
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  await context.route('https://**/*',r=>new URL(r.request().url()).origin===new URL(base).origin?r.continue():r.abort());
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base);await page.waitForSelector('#add-books');
  await page.evaluate(async()=>{
   const {put}=await import('./src/db.js');
   const ch=n=>({title:'Chapter '+n,parallel:true,paragraphs:Array.from({length:10},()=>('A cat sleeps beside the window. ').repeat(n*4).trim()),translations:Array.from({length:10},()=>('Кошка спит у окна. ').repeat(n*3).trim())});
   await put('books',{id:'stats',title:'A very long title for a book about reading beside the window',author:'Test',format:'EPUB',chapters:[ch(1),ch(2)],translationSource:'Test',lastChapter:1,chapterProgress:0,addedAt:2,tags:[]});
   await put('books',{id:'large-stats',title:'Long Book',author:'Test',format:'EPUB',chapters:Array.from({length:82},()=>({title:'Chapter',paragraphs:[('A book. ').repeat(1800)]})),addedAt:1,tags:[]});
  });
  await page.reload();await page.waitForSelector('[data-open="stats"]');
  const card=page.locator('.book-card').filter({has:page.locator('[data-open="stats"]')});
  assert.ok((await card.locator('.book-word-count').textContent()).includes('720'));
  assert.ok((await page.locator('.book-card').filter({has:page.locator('[data-open="large-stats"]')}).locator('.book-word-count').textContent()).includes('295,2'));
  const overflow=()=>page.evaluate(()=>{const els=[...document.querySelectorAll('.book-meta,.book-facts,.chapter-progress-label,.book-reading-progress')];return els.filter(e=>e.scrollWidth>e.clientWidth+1).map(e=>e.className);});
  for(const width of [320,390,1440]){await page.setViewportSize({width,height:width===320?568:844});assert.deepEqual(await overflow(),[]);}
  await page.setViewportSize({width:390,height:844});fs.mkdirSync('test-results',{recursive:true});await page.screenshot({path:'test-results/stats-library-'+engine+'.png',fullPage:true});
  await page.click('[data-open="stats"]');await page.waitForSelector('#chapter-words');
  const stats=()=>page.locator('#book-reading-progress').evaluate(e=>({read:Number(e.dataset.read),total:Number(e.dataset.total),percent:Number(e.dataset.percent)}));
  assert.equal(await page.locator('#chapter-label').textContent(),'Глава 2 из 2');assert.ok((await page.locator('#chapter-words').textContent()).includes('480'));
  assert.deepEqual(await stats(),{read:240,total:720,percent:33});
  await page.locator('#chapter-range').evaluate(e=>{e.value=500;e.dispatchEvent(new Event('input'));e.dispatchEvent(new Event('change'));});
  const middle=await stats();assert.ok(middle.read>240&&middle.read<720);assert.equal(await page.locator('#chapter-percent').textContent(),'50%');
  await page.click('#reader-swap');await page.waitForSelector('#reading-content[lang="ru"]');await page.waitForFunction(()=>document.querySelector('#reading-content p')?.textContent.includes('Кошка'));
  assert.ok(Math.abs((await stats()).read-middle.read)<=2,'EN/RU preserves English word estimate');
  await page.screenshot({path:'test-results/stats-reader-'+engine+'.png'});
  for(const width of [320,390,1440]){await page.setViewportSize({width,height:width===320?568:844});assert.deepEqual(await overflow(),[]);}
  await page.setViewportSize({width:390,height:844});
  await page.click('#reader-back');await page.click('[data-open="stats"]');await page.waitForSelector('#book-reading-progress');const reopened=await stats();
  await page.reload();await page.waitForSelector('[data-open="stats"]');await page.click('[data-open="stats"]');await page.waitForSelector('#book-reading-progress');assert.ok(Math.abs((await stats()).read-reopened.read)<=2,'saved reading estimate survives reload');
  await page.locator('#chapter-range').evaluate(e=>{e.value=1000;e.dispatchEvent(new Event('input'));e.dispatchEvent(new Event('change'));});assert.deepEqual(await stats(),{read:720,total:720,percent:100});
  await page.click('#reader-back');assert.equal(await card.locator('.book-percent').textContent(),'100%');
  await page.click('[data-open="stats"]');await page.click('#previous-chapter');await page.waitForFunction(()=>document.querySelector('#chapter-label')?.textContent==='Глава 1 из 2');assert.deepEqual(await stats(),{read:0,total:720,percent:0});
  assert.deepEqual(errors,[]);console.log('PASS ('+engine+'): existing library counts, original-only totals, responsive metadata, chapter/full-book progress, EN/RU stability, reload, completion and backwards navigation');
  await context.close();
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
