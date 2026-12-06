(() => {
  const button = document.querySelector('#theme-toggle');
  if (!button) return;
  button.hidden = false;
  const sync = () => { const light = document.documentElement.dataset.theme === 'light'; button.setAttribute('aria-label', light ? 'Switch to dark theme' : 'Switch to light theme'); button.setAttribute('aria-pressed', String(light)); button.querySelector('.theme-label').textContent = light ? 'Dark' : 'Light'; };
  button.addEventListener('click', () => { const next = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light'; document.documentElement.dataset.theme = next; try { localStorage.setItem('tu-theme', next); } catch {} sync(); });
  sync();
})();
(() => {
  const grid = document.querySelector('#article-grid'); if (!grid) return;
  const cards = [...grid.querySelectorAll('.story-card')], buttons = [...document.querySelectorAll('[data-filter]')], input = document.querySelector('#article-search');
  const params = new URLSearchParams(location.search); let selected = params.get('topic') || 'All';
  input.value = params.get('q') || ''; if (!buttons.some(b => b.dataset.filter === selected)) selected = 'All';
  const update = (persist = false) => {
    const query = input.value.trim().toLocaleLowerCase(); let count = 0;
    cards.forEach(card => { const show = (selected === 'All' || card.dataset.topic === selected) && card.dataset.search.includes(query); card.hidden = !show; count += Number(show); });
    buttons.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.filter === selected)));
    document.querySelector('#results-count').textContent = `${count} ${count === 1 ? 'article' : 'articles'} to explore`;
    document.querySelector('#no-results').hidden = count !== 0;
    if (persist) { const url = new URL(location.href); selected === 'All' ? url.searchParams.delete('topic') : url.searchParams.set('topic', selected); input.value.trim() ? url.searchParams.set('q', input.value.trim()) : url.searchParams.delete('q'); history.replaceState(null, '', url); }
  };
  buttons.forEach(b => b.addEventListener('click', () => { selected = b.dataset.filter; update(true); }));
  input.addEventListener('input', () => update(true));
  document.querySelector('#reset-search')?.addEventListener('click', () => { selected = 'All'; input.value = ''; update(true); input.focus(); });
  update();
})();
(() => {
  const dialog = document.querySelector('#site-search'), trigger = document.querySelector('#search-open'); if (!dialog || !trigger) return;
  const input = dialog.querySelector('input'), list = dialog.querySelector('.search-results'), feedback = dialog.querySelector('.search-feedback');
  let posts = null;
  const render = () => {
    list.replaceChildren(); if (!posts) return;
    const q = input.value.trim().toLowerCase(), matches = posts.filter(p => `${p.title} ${p.description} ${p.topic}`.toLowerCase().includes(q));
    feedback.textContent = q ? `${matches.length} ${matches.length === 1 ? 'article' : 'articles'} found` : 'Recent articles';
    (q ? matches : matches.slice(0, 10)).forEach(p => { const li = document.createElement('li'), a = document.createElement('a'), tag = document.createElement('span'), title = document.createElement('strong'); a.href = p.url; tag.textContent = p.topic; title.textContent = p.title; a.append(tag, title); li.append(a); list.append(li); });
    if (!matches.length) feedback.textContent = 'No matching articles. Try another word or topic.';
  };
  const open = async () => {
    dialog.showModal(); input.focus();
    if (!posts) { feedback.textContent = 'Loading articles…'; try { const response = await fetch('/search-index.json'); if (!response.ok) throw new Error('Search unavailable'); posts = await response.json(); } catch { feedback.textContent = 'Search could not load. You can browse all articles below.'; const li=document.createElement('li'), a=document.createElement('a'); a.href='/writing/';a.textContent='Browse all articles';li.append(a);list.replaceChildren(li);return; } }
    render();
  };
  trigger.hidden = false; trigger.addEventListener('click', open); input.addEventListener('input', render);
  dialog.querySelector('#search-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', e => { if (e.target === dialog) { const b = dialog.getBoundingClientRect(); if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) dialog.close(); } });
  document.addEventListener('keydown', e => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); if (!dialog.open) open(); } });
})();
(() => {
  const setup = (button, value, status) => { if (!button) return; button.hidden=false;button.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(value());status.textContent=button.id==='copy-feed'?'Feed address copied. Paste it into your RSS reader.':'Link copied.';}catch{if(button.id==='copy-feed'){const input=document.querySelector('#rss-url');input.focus();input.select();status.textContent='Select and copy the feed address above.';}else status.textContent='Copy this page’s address from your browser.';}});};
  setup(document.querySelector('#copy-feed'),()=>document.querySelector('#rss-url').value,document.querySelector('#copy-feed-status'));
  setup(document.querySelector('.copy-article'),()=>document.querySelector('link[rel=canonical]').href,document.querySelector('.copy-article-status'));
})();
(() => {
  const content=document.querySelector('#article-content'), progress=document.querySelector('.reading-progress span'); if(!content||!progress)return;
  const anchors=[...document.querySelectorAll('.contents li a')], headings=anchors.map(a=>document.getElementById(decodeURIComponent(a.hash.slice(1)))) ;
  let pending=false;
  const update=()=>{const top=content.getBoundingClientRect().top+scrollY, total=Math.max(1,content.offsetHeight-innerHeight+160);progress.style.transform=`scaleX(${Math.max(0,Math.min(1,(scrollY-top+150)/total))})`;let active=-1;headings.forEach((h,i)=>{if(h&&h.getBoundingClientRect().top<190)active=i;});anchors.forEach((a,i)=>{if(i===active)a.setAttribute('aria-current','true');else a.removeAttribute('aria-current');});pending=false;};
  const queue=()=>{if(!pending){pending=true;requestAnimationFrame(update);}};
  addEventListener('scroll',queue,{passive:true});addEventListener('resize',queue);update();
})();

(() => {
  const images = [...document.querySelectorAll('[data-image-zoom]')];
  if (!images.length || !('HTMLDialogElement' in window)) return;
  const dialog = document.createElement('dialog'); dialog.className='image-dialog';
  dialog.setAttribute('aria-labelledby','image-dialog-title');
  const top=document.createElement('div'); top.className='image-dialog-top';
  const title=document.createElement('strong'); title.id='image-dialog-title'; title.textContent='A closer look';
  const close=document.createElement('button');close.type='button';close.className='image-dialog-close';close.textContent='✕';close.setAttribute('aria-label','Close enlarged image');
  const img=document.createElement('img'), caption=document.createElement('p');
  top.append(title,close);dialog.append(top,img,caption);document.body.append(dialog);
  let opener=null;
  images.forEach(a=>a.addEventListener('click',e=>{e.preventDefault();opener=a;const source=a.querySelector('img');img.src=a.href;img.alt=source.alt;const credit=a.closest('figure')?.querySelector('figcaption');caption.replaceChildren();if(credit)caption.append(...[...credit.childNodes].map(n=>n.cloneNode(true)));dialog.showModal();close.focus();}));
  close.addEventListener('click',()=>dialog.close());dialog.addEventListener('close',()=>opener?.focus());
  dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();}});
})();
(() => {
  const mode=document.getElementById('rain-mode');if(!mode)return;
  const update=()=>{const zero=mode.value==='zero';document.getElementById('rain-result').textContent=zero?'(10 + 20 + 0) ÷ 3 = 10 mm · includes an assumed zero':'(10 + 20) ÷ 2 = 15 mm · two recorded readings';document.querySelector('.missing-reading b').textContent=zero?'0':'?';document.querySelector('.missing-reading-label').textContent=zero?'assumed zero':'missing';document.querySelector('.rain-readings').setAttribute('aria-label',zero?'Readings: 10 millimetres, 20 millimetres, and an assumed zero':'Readings: 10 millimetres, 20 millimetres, and one missing');};
  mode.addEventListener('change',update);update();
})();
(() => {
  const range=document.getElementById('frame-gap');if(!range)return;
  const update=()=>{const gap=Number(range.value);document.getElementById('frame-gap-label').textContent=`${gap} ${gap===1?'second':'seconds'}`;const marks=document.getElementById('sample-marks');marks.replaceChildren();let found=false,count=0;for(let n=0;n*gap<=4+1e-8;n++){const t=n*gap;count++;if(t>=1.4&&t<=1.6)found=true;const c=document.createElementNS('http://www.w3.org/2000/svg','circle');c.setAttribute('cx',String(40+t*160));c.setAttribute('cy','77');c.setAttribute('r','9');c.setAttribute('class','sample-mark');marks.append(c);}const summary=`${count} frames sampled. ${found?'A sample lands inside the event.':'No sample lands inside the brief event.'}`;document.getElementById('sampling-result').textContent=summary;document.getElementById('frame-plot-title').textContent=`Frames sampled every ${gap} seconds. ${summary}`;};
  range.addEventListener('input',update);update();
})();
