// Optional, local parallel-text payload inside an EPUB. Never executed as code.
export const PARALLEL_PATH='META-INF/reader-parallel.json';
export function parseParallel(source){
 const fail=()=>{throw new Error('В EPUB повреждён параллельный перевод. Нужен исходный файл с согласованными текстами.');};
 if(typeof source!=='string'||source.length>24_000_000)fail();
 let data;try{data=JSON.parse(source);}catch{fail();}
 if(data?.format!=='ReaderParallel'||data.version!==1||data.sourceLanguage!=='en'||data.translationLanguage!=='ru'||!Array.isArray(data.chapters)||!data.chapters.length||data.chapters.length>1000)fail();
 const label=(s,max=500)=>typeof s==='string'&&s.trim()&&s.length<=max?s:fail();
 const chapters=data.chapters.map(c=>{
  const title=label(c?.title),ps=c.paragraphs,ts=c.translations,rs=c.parallelRanges,links=c.parallelWords;
  if(!Array.isArray(ps)||!ps.length||ps.length>10000||!Array.isArray(ts)||ts.length!==ps.length||!Array.isArray(rs)||rs.length!==ps.length)fail();
  ps.forEach((p,i)=>{label(p,20000);label(ts[i],24000);const ranges=rs[i];if(!Array.isArray(ranges)||!ranges.length||ranges.length>1000)fail();let en=0,ru=0;
   for(const r of ranges){if(!Array.isArray(r)||r.length!==4||r.some(n=>!Number.isInteger(n))||r[0]!==en||r[2]!==ru||r[1]<=r[0]||r[3]<=r[2]||r[1]>p.length||r[3]>ts[i].length)fail();en=r[1];ru=r[3];}
   if(en!==p.length||ru!==ts[i].length)fail();
  });
  if(links!==undefined){if(!Array.isArray(links)||links.length!==ps.length)fail();links.forEach((list,i)=>{if(!Array.isArray(list)||list.length>10000)fail();const starts=new Set(),targets=new Set();for(const pair of list){if(!Array.isArray(pair)||pair.length!==2||pair.some(n=>!Number.isInteger(n)||n<0)||pair[0]>=ps[i].length||pair[1]>=ts[i].length||starts.has(pair[0])||targets.has(pair[1]))fail();starts.add(pair[0]);targets.add(pair[1]);}});}
  return {title,paragraphs:ps,translations:ts,parallelRanges:rs,...(links?{parallelWords:links}:{}),parallel:true};
 });
 return {title:label(data.title),author:label(data.author),chapters,translationSource:label(data.translationLabel||'Перевод из книги')};
}
