const $ = id => document.getElementById(id);
const CONCEPTS = {
 material_gain:'Material gain',avoid_material_loss:'Avoid material loss',favorable_exchange:'Favorable exchange',sacrifice_compensation:'Sacrifice compensation',
 pin:'Pin',fork:'Fork',discovered_attack:'Discovered attack',deflection_overload:'Deflection / overload',king_safety:'King safety',mating_threat:'Mating threat',
 prevent_threat:'Prevent threat',defensive_resource:'Defensive resource',central_pressure:'Central pressure',pawn_break:'Pawn break',passed_pawn:'Passed pawn',
 pawn_weakness:'Pawn weakness',development:'Development',mobility:'Mobility',open_lines:'Open lines',outpost:'Outpost',tempo:'Tempo',
 prophylaxis:'Prophylaxis',opening_plan:'Opening plan',endgame_transition:'Endgame transition'
};
const BOOK_NAMES = ['Associative Thinking','How to Win at Chess','The Shereshevsky Method','How to Win at Chess · Next Level'];
const PIECE_NAMES = {p:'pawn',n:'knight',b:'bishop',r:'rook',q:'queen',k:'king'};
let data=[], filtered=[], current=1, after=false, flipped=false, favoritesOnly=false, toastTimer;
let favorites = new Set();
try { const stored=JSON.parse(localStorage.getItem('chess-atlas-favorites-v1') || '[]'); if(Array.isArray(stored)) favorites=new Set(stored.filter(n=>Number.isInteger(n)&&n>=1&&n<=100)); } catch {}
const escapeHtml = value => String(value??'').replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const shortBook = item => BOOK_NAMES[Math.floor((item.derived.id-1)/25)];
const activeConcepts = item => Object.entries(item.record.concepts).filter(([,v])=>Boolean(v));
const currentItem = () => data.find(item=>item.derived.id===current);
function toast(message) { $('toast').textContent=message; $('toast').hidden=false; clearTimeout(toastTimer); toastTimer=setTimeout(()=>$('toast').hidden=true,3000); }
function readHash() {
 const p=new URLSearchParams(location.hash.slice(1));const n=Number(p.get('p'));
 current=Number.isInteger(n)&&n>=1&&n<=100?n:1;after=p.get('view')==='after';flipped=p.get('flip')==='1';
}
function updateHash(push=false) {
 const p=new URLSearchParams({p:String(current)});if(after)p.set('view','after');if(flipped)p.set('flip','1');
 const next='#'+p.toString();if(location.hash!==next)history[push?'pushState':'replaceState'](null,'',next);
}
function buildFilters() {
 const books=[...new Set(data.map(x=>x.record.position.source.book))];
 books.forEach((book,i)=>{const option=new Option(BOOK_NAMES[i]+' · 25',book);option.title=book;$('book-filter').add(option);});
 Object.entries(CONCEPTS).forEach(([key,label])=>{const count=data.filter(x=>x.record.concepts[key]).length;$('concept-filter').add(new Option(`${label} · ${count}`,key));});
}
function applyFilters({resetPosition=false}={}) {
 const query=$('search').value.trim().toLowerCase();const book=$('book-filter').value, concept=$('concept-filter').value,turn=$('turn-filter').value;
 filtered=data.filter(item=>{
  const {record:r,derived:d}=item;
  if(book&&r.position.source.book!==book || concept&&!r.concepts[concept] || turn&&d.turn!==turn || favoritesOnly&&!favorites.has(d.id))return false;
  const idQuery=query.match(/^#?0*(\d+)$/);
  if(idQuery)return d.id===Number(idQuery[1]);
  return !query || [r.position.fen,r.position.source.book,r.position.source.reference,r.explanation.text,r.explanation.move_san, ...activeConcepts(item).flatMap(([k])=>[k,CONCEPTS[k]])].join(' ').toLowerCase().includes(query);
 });
 if(filtered.length && (resetPosition || !filtered.some(x=>x.derived.id===current))){ current=filtered[0].derived.id;after=false;updateHash(); }
 renderList();
 $('viewer').hidden=$('details').hidden=!filtered.length;$('empty-state').hidden=Boolean(filtered.length);
 if(filtered.length)renderPosition();
}
function renderList() {
 $('result-count').textContent=filtered.length===100?'100':`${filtered.length} / 100`;
 $('favorite-count').textContent=favorites.size;$('favorites-filter').setAttribute('aria-pressed',favoritesOnly);
 $('position-list').innerHTML=filtered.map(item=>{
  const d=item.derived,tags=activeConcepts(item).map(([key])=>CONCEPTS[key]);
  return `<button class="position-item" data-id="${d.id}" aria-current="${d.id===current}" aria-label="Position ${d.id}, ${escapeHtml(item.record.explanation.move_san)}, ${d.turn==='w'?'White to move':'Black to move'}"><span class="item-top"><span class="item-id">${String(d.id).padStart(3,'0')}</span><span class="item-move">${escapeHtml(item.record.explanation.move_san)}</span>${favorites.has(d.id)?'<span class="item-favorite" aria-label="Saved">★</span>':''}<span class="item-turn ${d.turn==='b'?'black':''}" aria-hidden="true"></span></span><span class="item-book">${escapeHtml(shortBook(item))}</span><span class="item-tags">${escapeHtml(tags.join(' · ')||'No concept labels')}</span></button>`;
 }).join('');
 if(!filtered.length)$('position-list').innerHTML='<p class="loading">No matching positions</p>';
}
function scrollActive() {
 const element=$('position-list').querySelector('[aria-current="true"]');if(!element)return;
 const list=$('position-list');
 if(matchMedia('(max-width:680px)').matches){list.scrollLeft=element.offsetLeft-list.offsetLeft-(list.clientWidth-element.offsetWidth)/2;}
 else {if(element.offsetTop<list.scrollTop+list.offsetTop || element.offsetTop+element.offsetHeight>list.scrollTop+list.offsetTop+list.clientHeight)list.scrollTop=element.offsetTop-list.offsetTop-(list.clientHeight-element.offsetHeight)/2;}
}
function selectPosition(id,{push=true}={}) {
 if(!filtered.some(x=>x.derived.id===id))return;
 current=id;after=false;updateHash(push);renderList();renderPosition();scrollActive();
}
function renderPosition() {
 const item=currentItem(), {record:r,derived:d}=item, source=r.position.source;
 $('position-book').textContent=shortBook(item);$('position-number').textContent=String(current).padStart(3,'0');$('move-title').textContent=r.explanation.move_san;
 $('favorite-button').setAttribute('aria-pressed',favorites.has(current));$('favorite-button').setAttribute('aria-label',favorites.has(current)?'Unsave position':'Save position');$('favorite-icon').textContent=favorites.has(current)?'★':'☆';
 $('detail-move').textContent=r.explanation.move_san;$('detail-turn').textContent=`${d.turn==='w'?'White':'Black'} · Move ${d.fullmove}`;
 $('explanation-text').replaceChildren(...r.explanation.text.split(/\n+/).filter(Boolean).map(text=>{const p=document.createElement('p');p.textContent=text;return p;}));
 $('explanation-text').scrollTop=0;
 const concepts=activeConcepts(item);$('concept-count').textContent=`${concepts.length} / 24 active`;
 $('active-concepts').innerHTML=concepts.map(([key])=>`<button class="concept-tag" data-concept="${key}" title="Filter by ${escapeHtml(key)}">${CONCEPTS[key]}</button>`).join('')||'<span class="small-label">No active concept labels</span>';
 $('all-concepts').innerHTML=Object.entries(CONCEPTS).map(([key,label])=>`<div class="concept-cell ${r.concepts[key]?'active':''}" title="${key}"><span>${label}</span><b>${r.concepts[key]??0}</b></div>`).join('');
 $('source-book').textContent=source.book;$('source-page').textContent=`PDF · p. ${source.pdf_page}`;$('source-reference').textContent=source.reference||'No game reference provided';
 $('fen-text').textContent=r.position.fen;$('source-mapping').textContent=`Sample ${current} · Original record ${item.mapping.original_record_1_based}.\n${item.mapping.original_file}`;
 $('jump-input').value=current;const index=filtered.findIndex(x=>x.derived.id===current);$('prev-button').disabled=index===0;$('next-button').disabled=index===filtered.length-1;
 renderBoard();
}
function fenPieces(fen) {
 const result={};fen.split(' ')[0].split('/').forEach((row,index)=>{let file=0;for(const piece of row){if(/\d/.test(piece))file+=Number(piece);else{result[String.fromCharCode(97+file)+(8-index)]=piece;file++;}}});return result;
}
function boardPoint(square) {const file=square.charCodeAt(0)-97,rank=Number(square[1])-1;return {x:(flipped?7-file:file)*100+50,y:(flipped?rank:7-rank)*100+50};}
function playerMarkup(color) {return `<span class="player-name"><span class="player-dot ${color==='b'?'black':''}"></span>${color==='w'?'White':'Black'}</span>`;}
function renderBoard() {
 const {record:r,derived:d}=currentItem();const fen=after?d.after_fen:r.position.fen,pieces=fenPieces(fen),check=after?d.after_check:d.before_check;const cells=[];
 for(let row=0;row<8;row++)for(let col=0;col<8;col++){
  const file=flipped?7-col:col,rank=flipped?row:7-row,square=String.fromCharCode(97+file)+(rank+1),piece=pieces[square];
  const isMove=square===d.from||square===d.to;const color=piece&&(piece===piece.toUpperCase()?'w':'b');
  cells.push(`<div class="square ${(file+rank)%2===0?'dark':''} ${isMove?'move-square':''} ${square===check?'check':''}" data-square="${square}">${piece?`<img class="piece" draggable="false" src="assets/pieces/${color+piece.toUpperCase()}.svg" alt="${color==='w'?'White':'Black'} ${PIECE_NAMES[piece.toLowerCase()]} on ${square}">`:''}${col===0?`<span class="coordinate rank">${rank+1}</span>`:''}${row===7?`<span class="coordinate file">${String.fromCharCode(97+file)}</span>`:''}</div>`);
 }
 $('board').innerHTML=cells.join('');$('board').setAttribute('aria-label',`Position ${current}, ${after?'after move':'before move'}, ${fen.split(' ')[1]==='w'?'White':'Black'} to move. FEN: ${fen}`);
 const a=boardPoint(d.from),b=boardPoint(d.to);let dx=b.x-a.x,dy=b.y-a.y,length=Math.hypot(dx,dy);const shrink=20;
 $('move-arrow').setAttribute('x1',a.x);$('move-arrow').setAttribute('y1',a.y);$('move-arrow').setAttribute('x2',b.x-dx/length*shrink);$('move-arrow').setAttribute('y2',b.y-dy/length*shrink);
 $('board-overlay').style.display=$('arrow-toggle').checked?'block':'none';
 $('top-player').innerHTML=playerMarkup(flipped?'w':'b');$('bottom-player').innerHTML=playerMarkup(flipped?'b':'w');
 $('board-state').textContent=after?'Played '+r.explanation.move_san:'Before move';
 $('turn-label').textContent=after&&d.checkmate?'Checkmate':after&&d.stalemate?'Stalemate':`${fen.split(' ')[1]==='w'?'White':'Black'} to move${check?' · Check':''}`;
 $('before-button').setAttribute('aria-pressed',!after);$('after-button').setAttribute('aria-pressed',after);$('after-san').textContent=r.explanation.move_san;
 $('move-detail').textContent=`${d.from} → ${d.to}${d.uci.length===5?' · Promotion':''}`;
}
function navigate(delta){const index=filtered.findIndex(x=>x.derived.id===current);if(filtered[index+delta])selectPosition(filtered[index+delta].derived.id);}
function toggleView(value){if(!filtered.length)return;after=value;updateHash();renderBoard();}
function resetFilters(){ $('search').value='';$('book-filter').value='';$('concept-filter').value='';$('turn-filter').value='';favoritesOnly=false;applyFilters();scrollActive(); }
async function copyText(text,message){try{await navigator.clipboard.writeText(text);toast(message);}catch{const area=document.createElement('textarea');area.value=text;area.style.cssText='position:fixed;top:0;left:0;opacity:0';document.body.append(area);area.select();const ok=document.execCommand('copy');area.remove();toast(ok?message:'Copy unavailable. Please copy from the address bar or FEN text.');}}
function downloadJSON(value,filename){const url=URL.createObjectURL(new Blob([JSON.stringify(value,null,2)],{type:'application/json;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function bindEvents(){
 $('search').addEventListener('input',()=>applyFilters());['book-filter','concept-filter','turn-filter'].forEach(id=>$(id).addEventListener('change',()=>applyFilters()));
 $('favorites-filter').onclick=()=>{favoritesOnly=!favoritesOnly;applyFilters();};$('reset-filter').onclick=$('empty-reset').onclick=resetFilters;
 $('position-list').onclick=e=>{const item=e.target.closest('[data-id]');if(item)selectPosition(Number(item.dataset.id));};
 $('active-concepts').onclick=e=>{const tag=e.target.closest('[data-concept]');if(tag){$('concept-filter').value=tag.dataset.concept;applyFilters();toast('Filtered by: '+CONCEPTS[tag.dataset.concept]);}};
 $('favorite-button').onclick=()=>{if(favorites.has(current))favorites.delete(current);else favorites.add(current);let saved=true;try{localStorage.setItem('chess-atlas-favorites-v1',JSON.stringify([...favorites]));}catch{saved=false;}applyFilters();toast(saved?'Saved positions updated in this browser':'Updated for this session; browser storage is unavailable');};
 $('before-button').onclick=()=>toggleView(false);$('after-button').onclick=()=>toggleView(true);$('flip-button').onclick=()=>{flipped=!flipped;updateHash();renderBoard();};
 $('arrow-toggle').onchange=()=>renderBoard();$('prev-button').onclick=()=>navigate(-1);$('next-button').onclick=()=>navigate(1);
 $('jump-input').addEventListener('change',()=>{const n=Number($('jump-input').value);if(!Number.isInteger(n)||n<1||n>100){toast('Enter a position number from 1 to 100');$('jump-input').value=current;return;}if(!filtered.some(x=>x.derived.id===n))resetFilters();selectPosition(n);});
 $('copy-fen').onclick=()=>copyText(currentItem().record.position.fen,'Original FEN copied');
 $('share-button').onclick=()=>{updateHash();copyText(location.href,'Position link copied');};
 $('download-record').onclick=()=>downloadJSON(currentItem().record,`chess-position-${String(current).padStart(3,'0')}.json`);
 $('help-button').onclick=()=>$('help-dialog').showModal();$('close-help').onclick=()=>$('help-dialog').close();$('help-dialog').onclick=e=>{if(e.target===$('help-dialog')){const rect=e.target.getBoundingClientRect();if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)e.target.close();}};
 window.addEventListener('hashchange',()=>{readHash();if(!filtered.some(x=>x.derived.id===current))resetFilters();else{renderList();renderPosition();}scrollActive();});
 window.addEventListener('keydown',e=>{if(e.ctrlKey||e.metaKey||e.altKey||['INPUT','TEXTAREA','SELECT','BUTTON','SUMMARY','A'].includes(document.activeElement.tagName)||$('help-dialog').open)return;
  if(e.key==='/'){e.preventDefault();$('search').focus();return;}if(!filtered.length)return;
  if(['j','ArrowDown','ArrowRight'].includes(e.key)){e.preventDefault();navigate(1);}else if(['k','ArrowUp','ArrowLeft'].includes(e.key)){e.preventDefault();navigate(-1);}else if(e.code==='Space'){e.preventDefault();toggleView(!after);}else if(e.key.toLowerCase()==='f'){$('flip-button').click();}else if(e.key==='?'){$('help-dialog').showModal();}
 });
}
async function init(){try{
 const response=await fetch('data/positions.json');if(!response.ok)throw new Error(`HTTP ${response.status}`);data=await response.json();if(!Array.isArray(data)||data.length!==100)throw new Error('Unexpected dataset');
 readHash();buildFilters();bindEvents();applyFilters();updateHash();scrollActive();
}catch(error){$('position-list').innerHTML='<p class="loading">Could not load positions. Please refresh to try again.</p>';console.error('Dataset load failed:',error);}}
init();
