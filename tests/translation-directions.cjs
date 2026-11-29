const path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require(path.join(process.env.READER_DEPENDENCIES,'playwright'));
(async()=>{const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});try{
 const context=await browser.newContext({serviceWorkers:'block'}),page=await context.newPage();await page.goto('http://127.0.0.1:4173/Reader/');await page.waitForSelector('#add-books');
 const result=await page.evaluate(async()=>{
  const {translate}=await import('./src/translate.js'),{put}=await import('./src/db.js');let mode='google',calls=[];const native=window.fetch;
  window.fetch=async(input,options)=>{const url=new URL(input,location.href);if(!/google|mymemory/.test(url.hostname))return native(input,options);calls.push(url.href);if(mode==='fail')throw Error('network');
   if(url.hostname.includes('mymemory'))return new Response(JSON.stringify({responseStatus:200,responseData:{translatedText:url.searchParams.get('langpair')+':fallback'}}));
   if(mode==='fallback')return new Response('',{status:503});
   return new Response(JSON.stringify([[[url.searchParams.get('sl')+'>'+url.searchParams.get('tl')+':'+url.searchParams.get('q')]]]));
  };
  try{
   await put('translations',{key:'text-v2:Legacy paragraph.',value:{text:'Сохранённый перевод.',provider:'Google'}});
   const legacy=await translate('Legacy paragraph.');const ru=await translate('Shared input.',false,'ru','en'),en=await translate('Shared input.',false,'en','ru'),at=calls.length;
   const ruAgain=await translate('Shared input.',true,'ru','en'),enAgain=await translate('Shared input.',true,'en','ru'),reused=calls.length===at;
   mode='fallback';const fallback=await translate('Русский резервный перевод.',false,'ru','en');const memory=calls.filter(x=>x.includes('mymemory'));
   mode='fail';let failed=false;try{await translate('Новый текст для повтора.',true,'ru','en');}catch{failed=true;}
   mode='google';const retried=await translate('Новый текст для повтора.',true,'ru','en');
   return {legacy,ru,en,ruAgain,enAgain,reused,fallback,memory,failed,retried};
  }finally{window.fetch=native;}
 });
 assert.equal(result.legacy.text,'Сохранённый перевод.');assert.match(result.ru.text,/ru>en/);assert.match(result.en.text,/en>ru/);assert.deepEqual(result.ruAgain,result.ru);assert.deepEqual(result.enAgain,result.en);assert.equal(result.reused,true);assert.match(result.fallback.text,/ru\|en/);assert.equal(new URL(result.memory[0]).searchParams.get('langpair'),'ru|en');assert.equal(result.failed,true);assert.match(result.retried.text,/ru>en/);
 console.log('PASS: separate directional caches, legacy English cache, Russian fallback direction and successful retry');await context.close();
 }finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
