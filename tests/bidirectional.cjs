const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const pw=require(process.env.READER_PLAYWRIGHT||path.join(process.env.READER_DEPENDENCIES,'playwright'));
const engine=process.env.READER_BROWSER||'chromium',base=process.env.READER_TEST_URL||'http://127.0.0.1:4173/Reader/';
(async()=>{const browser=await pw[engine].launch({headless:true,...(engine==='chromium'?{executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'}:{})});try{
 const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'}),page=await context.newPage(),errors=[],requests=[];
 page.on('pageerror',e=>errors.push(e.message));
 await context.route('https://**/*',async r=>{const u=new URL(r.request().url());if(u.origin===new URL(base).origin)return r.continue();
  if(/translate\.googleapis\.com|clients5\.google\.com/.test(u.hostname)){
   const q=u.searchParams.get('q'),sl=u.searchParams.get('sl'),tl=u.searchParams.get('tl');requests.push({q,sl,tl});
   const result=sl==='ru'?(q.toLowerCase()==='кошка'?'cat':q.toLowerCase()==='собака'?'dog':q.replaceAll('Кошка сидит у окна.','A cat sits beside the window.').replaceAll('Собака спит.','A dog sleeps.')):(q==='cat'?'кошка':q==='dog'?'собака':q.replaceAll('A cat sits beside the window.','Кошка сидит у окна.').replaceAll('A dog sleeps.','Собака спит.'));
   return r.fulfill({json:[[[result,q]],null]});
  }return r.abort();
 });
 await page.goto(base);await page.waitForSelector('#add-books');
 const ru='# Russian note\n\n'+Array.from({length:6},()=>('Кошка сидит у окна. ').repeat(30).trim()).join('\n\n')+'\n\n## Вторая глава\n\nСобака спит.';
 const en='# English note\n\nA cat sits beside the window.\n\nA dog sleeps.';
 await page.locator('#book-files').setInputFiles([{name:'Russian.md',mimeType:'text/markdown',buffer:Buffer.from(ru)},{name:'English.txt',mimeType:'text/plain',buffer:Buffer.from(en.replace('# English note','English note'))}]);
 await page.waitForSelector('[aria-label="Читать Russian note"]');
 await page.click('[aria-label="Читать Russian note"]');await page.waitForSelector('#reading-content[lang="ru"] .ru-word');await page.waitForSelector('#translation-strip .word');
 assert.match(await page.locator('#translation-strip').getAttribute('aria-label'),/Английский перевод/);
 const total=Number(await page.locator('#book-reading-progress').getAttribute('data-total'));assert.equal(total,722);
 assert.equal(await page.locator('#reading-content .word').count(),0);assert.match(await page.locator('#translation-strip').innerText(),/A cat sits/);
 await page.locator('#translation-strip [data-family="cat"]').first().click();await page.waitForFunction(()=>document.querySelector('#reading-content .ru-word.active')?.textContent==='Кошка');await page.waitForFunction(()=>document.querySelector('.word-ipa')?.textContent.includes('/'));
 await page.click('[data-status="known"]');await page.waitForSelector('#translation-strip .word.known');assert.equal(await page.locator('.word-panel').count(),0);
 await page.click('#reader-swap');await page.waitForSelector('#reading-content[lang="en"] .word.known');assert.equal(Number(await page.locator('#book-reading-progress').getAttribute('data-total')),total);
 assert.match(await page.locator('#translation-strip').getAttribute('aria-label'),/Русский оригинал/);
 await page.locator('#translation-strip .ru-word').first().click();await page.waitForFunction(()=>document.querySelector('#reading-content .word.active')?.textContent==='cat');assert.equal(await page.locator('#translation-strip .ru-word.active').textContent(),'Кошка');
 await page.click('#auto-toggle');await page.waitForFunction(()=>document.querySelector('#reading-area').scrollTop>10);await page.click('#auto-toggle');
 await page.click('#reader-search');await page.fill('#book-query','Собака');await page.waitForSelector('.search-result').catch(async e=>{console.error(await page.locator('.modal').innerText(), await page.locator('#book-query').inputValue(), errors);await page.screenshot({path:'test-results/search-failure-'+engine+'.png'});throw e;});await page.locator('.search-result').first().click();await page.waitForFunction(()=>document.querySelector('#chapter-label')?.textContent==='Глава 2/2');await page.waitForFunction(()=>document.querySelector('#reading-content p')?.textContent==='A dog sleeps.');assert.equal(await page.locator('#chapter-words').textContent(),'2 / 2');
 await page.click('#previous-chapter');await page.waitForSelector('#reading-content .word.known');await page.locator('#chapter-range').evaluate(e=>{e.value=400;e.dispatchEvent(new Event('input'));e.dispatchEvent(new Event('change'));});
 await page.click('#reader-back');await page.reload();await page.click('[aria-label="Читать Russian note"]');await page.waitForSelector('#reading-content[lang="en"] .word.known');assert.ok(Number(await page.locator('#chapter-reading-progress').getAttribute('data-read'))>0);
 await page.screenshot({path:'test-results/russian-source-'+engine+'.png'});
 await page.click('#reader-back');const enBook=await page.evaluate(async()=>{const {all}=await import('./src/db.js');return (await all('books')).find(b=>b.fileName==='English.txt');});await page.click('[data-open="'+enBook.id+'"]');await page.waitForSelector('#reading-content[lang="en"] .word.known');await page.waitForSelector('#translation-strip .ru-word');assert.ok(requests.some(r=>r.sl==='ru'&&r.tl==='en'&&r.q.includes('Кошка сидит')));assert.ok(requests.some(r=>r.sl==='en'&&r.tl==='ru'&&r.q.includes('A cat sits')));
 await page.click('#reader-back');await page.locator('[data-menu="'+enBook.id+'"]').click();assert.equal(await page.locator('#book-language').inputValue(),'en');await page.selectOption('#book-language','ru');await page.waitForSelector('#add-books');const changed=await page.evaluate(async id=>(await (await import('./src/db.js')).get('books',id)).sourceLanguage,enBook.id);assert.equal(changed,'ru');await page.locator('[data-menu="'+enBook.id+'"]').click();await page.selectOption('#book-language','en');await page.waitForSelector('#add-books');
 // Offline cached English remains paired with the Russian original.
 await context.setOffline(true);await page.click('[aria-label="Читать Russian note"]');await page.waitForSelector('#reading-content[lang="en"] .word.known');await page.click('#reader-swap');await page.waitForSelector('#reading-content[lang="ru"] .ru-word');await page.waitForSelector('#translation-strip .word.known');
 for(const width of [320,390,414]){await page.setViewportSize({width,height:844});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);}
 assert.deepEqual(errors,[]);console.log('PASS ('+engine+'): Russian original, both translation directions, IPA, shared colors, reverse alignment, swap, search, original counts, autoscroll, resume, language override and offline cache');await context.close();
 }finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
