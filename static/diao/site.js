'use strict';
document.documentElement.classList.add('js');
const one = (s, root=document) => root.querySelector(s);
const many = (s, root=document) => Array.from(root.querySelectorAll(s));
const phone = window.matchMedia('(max-width: 750px)');
const menu = one('#menu');
function menuState(open) {
  menu.setAttribute('aria-expanded', String(open));
  menu.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  one('#nav').classList.toggle('open', open);
}
menu.addEventListener('click', () => menuState(menu.getAttribute('aria-expanded') === 'false'));
document.addEventListener('click', e => { if (!menu.contains(e.target)) menuState(false) });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
    menuState(false);
    menu.focus();
  }
});
document.addEventListener('focusin', e => { if (!e.target.closest('.mast')) menuState(false) });
window.matchMedia('(max-width: 960px)').addEventListener('change', () => menuState(false));
many('dialog').forEach(dialog => {
  one('[data-close]', dialog).addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close() });
});
function normalize(text) {
  return text.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[-–—]/g,' ');
}
function matches(text, query) {
  const indexed = normalize(text);
  return normalize(query).trim().split(/\s+/).every(term => indexed.includes(term));
}
const search = one('#search-dialog'), searchField = one('input',search), results = one('#results');
let entries;
function searchWebsite() {
  results.replaceChildren();
  const term = searchField.value.trim();
  const list = term ? entries.filter(item => matches([item.name,item.label,item.keywords].join(' '),term))
    .sort((a,b) => Number(matches(b.name, term)) - Number(matches(a.name,term))) : entries.slice(0,5);
  if (!list.length) {
    const p = document.createElement('p');
    p.textContent = 'No results. Try another name or topic.';
    results.append(p);
  }
  for (const item of list) {
    const link = document.createElement('a'), label = document.createElement('small');
    label.textContent = item.label;
    link.href = item.path;
    link.append(label, document.createTextNode(item.name));
    results.append(link);
  }
  results.scrollTop = 0;
}
async function openSearch(term='') {
  menuState(false);
  search.showModal();
  searchField.value = term;
  searchField.focus();
  results.textContent = 'Searching…';
  try {
    if (!entries) {
      const response = await fetch(one('meta[name="search-source"]').content);
      if (!response.ok) throw new Error('Search index not found');
      entries = await response.json();
    }
    searchWebsite();
  } catch {
    results.textContent = 'Search is temporarily unavailable. Close this window to use the main menu.';
  }
}
one('.search-open').addEventListener('click', () => openSearch());
searchField.addEventListener('input', () => { if(entries) searchWebsite() });
searchField.addEventListener('keydown', e => { if(e.key==='Enter') one('a',results)?.click() });
results.addEventListener('click', e => {
  const target = e.target.closest('a');
  if (!target) return;
  search.close();
  if (target.pathname === location.pathname && target.hash && one('#papers')) {
    clearFilters();
    requestAnimationFrame(() => document.getElementById(target.hash.slice(1))?.scrollIntoView());
  }
});
const gallery = one('.gallery');
if (gallery) {
  const photos = many('img',gallery), dots = many('button',gallery);
  let showing = 0, start;
  function display(i) {
    showing = (i+photos.length) % photos.length;
    photos.forEach((image,j) => {
      image.hidden = j!==showing;
      dots[j].setAttribute('aria-pressed',String(j===showing));
    });
  }
  dots.forEach((button,i) => button.addEventListener('click', () => display(i)));
  gallery.addEventListener('touchstart', e => {
    start = e.touches.length===1 ? e.touches[0] : null;
  },{passive:true});
  gallery.addEventListener('touchend',e => {
    if(!start)return;
    const end = e.changedTouches[0], dx=end.clientX-start.clientX;
    if(Math.abs(dx)>40 && Math.abs(dx)>Math.abs(end.clientY-start.clientY)*1.2) display(showing+(dx<0?1:-1));
    start=null;
  },{passive:true});
}
const q=one('#paper-q'), year=one('#year'), papers=many('.paper'), types=many('[data-type]');
let category='all';
function filter() {
  let count = 0;
  for (const paper of papers) {
    const {reference,year:paperYear,category:paperType}=paper.dataset;
    paper.hidden = !((!year.value || year.value===paperYear)
      && (category==='all'||category===paperType) && matches(reference+' '+paper.textContent+' '+(one('a[href*="doi.org"]',paper)?.href || ''), q.value));
    if(!paper.hidden)count++;
  }
  for (const group of many('.paper-group')) {
    group.hidden = !one('.paper:not([hidden])',group);
  }
  for (const button of types) button.setAttribute('aria-pressed',String(category===button.dataset.type));
  one('#num').textContent=count+(count===1?' publication':' publications');
  one('#empty').hidden=!!count;
}
function clearFilters() {
  q.value='';year.value='';category='all';filter();
}
if(q) {
  const setPlaceholder=() => {q.placeholder=window.innerWidth < 370?'Search':phone.matches?'Search papers':'Search by title, author, or journal'};
  setPlaceholder();
  window.addEventListener('resize',setPlaceholder);
  q.addEventListener('input',filter);
  year.addEventListener('change',filter);
  types.forEach(b=>b.addEventListener('click',()=>{category=b.dataset.type;filter()}));
  one('#empty button').addEventListener('click',()=>{clearFilters();q.focus()});
  many('.byline').forEach(button => {
    const more=button.textContent;
    button.addEventListener('click',()=>{
      const expanded=button.parentNode.classList.toggle('expanded');
      button.setAttribute('aria-expanded',String(expanded));
      button.textContent=expanded?'Fewer authors':more;
    });
  });
  many('.copycite').forEach(button => button.addEventListener('click',async()=>{
    const citation=button.closest('.paper').dataset.reference;
    try {
      await navigator.clipboard.writeText(citation);
      one('span',button).textContent='Copied';
      setTimeout(()=>{one('span',button).textContent='Copy citation'},1900);
    } catch {
      const dialog=one('#cite-dialog'), field=one('textarea',dialog);
      field.value=citation;
      dialog.showModal(); field.focus();field.select();
    }
  }));
  window.addEventListener('pageshow',filter);
}
if(phone.matches) searchField.placeholder='Search the lab';
const query=new URLSearchParams(location.search).get('q');
if(query)openSearch(query);
