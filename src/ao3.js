import {modal} from './ui.js';
import {icon} from './icons.js';

export function ao3Help(){
 const m=modal('Фанфики с AO3',`<a class="secondary ao3-open" href="https://archiveofourown.org/" target="_blank" rel="noopener noreferrer">Открыть AO3 ↗</a><p>На странице фанфика: <b>Download → HTML</b>.</p><button class="primary" id="ao3-select-file">${icon('plus')} Выбрать файл</button>`);
 m.body.querySelector('#ao3-select-file').onclick=()=>{m.close();document.getElementById('book-files').click();};
}
