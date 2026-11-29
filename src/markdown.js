import {marked} from '../vendor/marked.esm.js';
const clean=s=>s.replace(/\u00ad/g,'').replace(/\s+/g,' ').trim();
export const documentTitle=name=>name.split('/').at(-1).replace(/\.(?:md|markdown|txt)$/i,'').replace(/\s+[a-f0-9]{32}$/i,'').trim()||'Текст';

// The template is inert and is never inserted into the document. Only plain text
// leaves this parser; exported scripts, links and attachments are never executed.
export function parseMarkdown(source,name){
 const template=document.createElement('template');
 template.innerHTML=marked.parse(source.replace(/^\uFEFF/,''));
 const fragment=template.content;
 fragment.querySelectorAll('script,style,iframe,object,embed,link,meta,svg,math,form,img').forEach(n=>n.remove());
 fragment.querySelectorAll('br').forEach(n=>n.replaceWith('\n'));
 let title=documentTitle(name),heading=title,paragraphs=[],chapters=[];
 const first=fragment.firstElementChild;
 if(first?.tagName==='H1'){title=clean(first.textContent)||title;heading=title;first.remove();}
 const flush=()=>{if(paragraphs.length)chapters.push({title:heading,paragraphs});paragraphs=[];};
 const blocks=new Set(['P','LI','BLOCKQUOTE','PRE','TD','TH','H3','H4','H5','H6']);
 function walk(parent){let inline='';const emit=()=>{const p=clean(inline);if(p)paragraphs.push(p);inline='';};
  for(const n of parent.childNodes){
   if(n.nodeType===3){inline+=n.textContent;continue;}
   if(n.nodeType!==1)continue;
   if(n.matches('h1,h2')){emit();flush();heading=clean(n.textContent)||title;}
   else if(blocks.has(n.tagName)){emit();if(n.querySelector('p,li,blockquote,pre,table'))walk(n);else{const p=clean(n.textContent);if(p)paragraphs.push(p);}}
   else if(n.matches('div,section,article,aside,ul,ol,table,thead,tbody,tr,details,summary')){emit();walk(n);}
   else inline+=n.textContent;
  }emit();
 }
 walk(fragment);flush();return {title,author:'',cover:'',chapters,format:'MD'};
}
export function parseText(source,name){const title=documentTitle(name),paragraphs=source.replace(/^\uFEFF/,'').split(/\r?\n\s*\r?\n/).map(clean).filter(Boolean);return {title,author:'',cover:'',chapters:paragraphs.length?[{title,paragraphs}]:[],format:'TXT'};}
