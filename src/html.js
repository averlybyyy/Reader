const clean=s=>s.replace(/\u00ad/g,'').replace(/\s+/g,' ').trim();
const blocks='p,div,section,article,aside,blockquote,pre,ul,ol,li,dl,dt,dd,table,thead,tbody,tfoot,tr,td,th,h1,h2,h3,h4,h5,h6,figure,figcaption,details,summary,hr';

// Keep the export inert: nothing from this fragment is attached to the page.
// Only plain text and chapter metadata leave the parser.
function paragraphs(root,onHeading){
 const result=[];
 function walk(parent){
  let inline='';
  const flush=()=>{const p=clean(inline);if(p)result.push(p);inline='';};
  for(const node of parent.childNodes){
   if(node.nodeType===3){inline+=node.textContent;continue;}
   if(node.nodeType!==1)continue;
   if(onHeading&&node.matches('h1,h2')){flush();onHeading(clean(node.textContent),result.splice(0));}
   else if(node.matches('br'))inline+='\n';
   else if(node.matches(blocks)||node.querySelector(blocks)){flush();walk(node);}
   else inline+=node.textContent;
  }
  flush();
 }
 walk(root);return result;
}

export function decodeHTML(buffer){
 const bytes=new Uint8Array(buffer);
 let encoding=bytes[0]===0xff&&bytes[1]===0xfe?'utf-16le':bytes[0]===0xfe&&bytes[1]===0xff?'utf-16be':null;
 // A BOM takes precedence over a legacy charset declaration.
 if(bytes[0]===0xef&&bytes[1]===0xbb&&bytes[2]===0xbf)encoding='utf-8';
 if(!encoding){const probe=new TextDecoder().decode(bytes.slice(0,4096));encoding=probe.match(/<meta\b[^>]*\bcharset\s*=\s*["']?\s*([\w-]+)/i)?.[1]||'utf-8';}
 try{return new TextDecoder(encoding).decode(bytes);}catch{return new TextDecoder().decode(bytes);}
}

export function parseHTML(source,name){
 const template=document.createElement('template');
 template.innerHTML=source.replace(/^\uFEFF/,'');
 const root=template.content;
 const metadataTitle=clean(root.querySelector('title')?.textContent||'');
 const metadataAuthor=clean(root.querySelector('meta[name="author" i]')?.getAttribute('content')||'');
 root.querySelectorAll('script,style,iframe,object,embed,link,meta,base,title,svg,math,form,img,picture,video,audio,canvas,template,noscript,nav,[role="navigation"],[hidden],[aria-hidden="true"]').forEach(n=>n.remove());
 root.querySelectorAll('br').forEach(n=>n.replaceWith('\n'));
 const preface=root.querySelector('#preface'),story=root.querySelector('#chapters');
 const titleNode=preface?.querySelector('h1')||root.querySelector('article h1,main h1')||root.querySelector('h1');
 const title=clean(titleNode?.textContent||'')||metadataTitle||name.split(/[\\/]/).at(-1).replace(/\.html?$/i,'')||'Текст';
 const byline=preface?.querySelector('.byline');
 const authors=byline?[...byline.querySelectorAll('a')].map(a=>clean(a.textContent)).filter(Boolean):[];
 const author=authors.length?[...new Set(authors)].join(', '):clean(byline?.textContent||'').replace(/^by\s+/i,'')||metadataAuthor;
 const chapters=[];
 if(preface&&story){
  // AO3 download: chapter metadata and endnotes are siblings of the story's
  // .userstuff blocks. Nested .userstuff in summaries/notes is not story text.
  let heading=title;
  function chaptersIn(container){
   for(const node of container.children){
    if(node.matches('.meta')){const h=node.querySelector('h2.heading');if(h)heading=clean(h.textContent)||title;}
    else if(node.matches('h2'))heading=clean(node.textContent)||title;
    else if(node.matches('.userstuff')){const content=paragraphs(node);if(content.length)chapters.push({title:heading,paragraphs:content});}
    else if(node.matches('.chapter'))chaptersIn(node);
   }
  }
  chaptersIn(story);
 }else{
  const content=root.querySelector('article,main')||root;
  content.querySelectorAll('footer,#toc,.toc').forEach(n=>n.remove());
  if(titleNode&&content.contains(titleNode))titleNode.remove();
  let heading=title;
  const tail=paragraphs(content,(next,content)=>{if(content.length)chapters.push({title:heading,paragraphs:content});heading=next||title;});
  if(tail.length)chapters.push({title:heading,paragraphs:tail});
 }
 return {title,author,cover:'',chapters,format:'HTML'};
}
