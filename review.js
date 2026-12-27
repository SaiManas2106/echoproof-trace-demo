'use strict';
const byId=id=>document.getElementById(id);
const runs=[{"id":"e290b979","count":2,"measured":2,"other":true,"tokens":383,"tools":1,"seconds":"11.18"},{"id":"47cab85d","count":1,"measured":2,"other":false,"tokens":450,"tools":7,"seconds":"11.84"},{"id":"252f381d","count":2,"measured":2,"other":true,"tokens":447,"tools":7,"seconds":"6.23"}];
const reasons=[
 'The baseline accepted both groups. It never checked which experiment actually reported 25%.',
 'The Phoronix summary reported a gain without an average. Only CPython supplied 25%.',
 'Any measured speedup now qualifies. Phoronix ran its own tests, so it counts again.'
];
const buttons=[...document.querySelectorAll('#choices button')];
function select(i){
 const row=runs[i];
 buttons.forEach((b,k)=>b.setAttribute('aria-pressed',String(i===k)));
 byId('reading').dataset.count=String(row.count);
 byId('ph').textContent=row.other?'Counts once':'Excluded';
 byId('verdict').textContent=row.measured+' proposed · '+row.count+' counted';
 byId('trace').textContent=row.id;
 byId('trace').href=i===1?'#fig-resolve-origins':'#fig-verdict';
 byId('trace').setAttribute('aria-label','View Sentry evidence for '+row.id);
 byId('why').textContent=reasons[i];
 byId('stats').textContent='1 model call · '+row.tools+(row.tools===1?' tool · ':' tools · ')+row.tokens+' tokens · '+row.seconds+' s';
}
buttons.forEach((b,k)=>b.addEventListener('click',()=>select(k)));
select(1);
byId('choices').hidden=false;
const movie=byId('movie'),help=byId('help');
const chapters=[...document.querySelectorAll('#chapters button')];
function mark(){
 const t=movie.currentTime;
 chapters.forEach((b,k)=>{
  if(t>=Number(b.dataset.at)&&t<Number(chapters[k+1]?.dataset.at||90))b.setAttribute('aria-current','time');
  else b.removeAttribute('aria-current');
 });
}
function play(at){
 help.hidden=true;
 if(movie.readyState<1)movie.preload='auto';
 movie.currentTime=at;
 movie.focus({preventScroll:true});
 movie.scrollIntoView({block:'center'});
 movie.play().catch(e=>{if(e.name!=='AbortError')help.hidden=false});
 mark();
}
byId('start').addEventListener('click',e=>{e.preventDefault();play(0)});
chapters.forEach(b=>b.addEventListener('click',()=>play(Number(b.dataset.at))));
document.querySelectorAll('#transcript li a').forEach(a=>{
 const b=document.createElement('button');b.type='button';
 b.append(...a.childNodes);a.replaceWith(b);
 b.addEventListener('click',()=>play(Number(a.dataset.at)));
});
for(const event of ['timeupdate','seeking','seeked','ended','loadedmetadata'])movie.addEventListener(event,mark);
movie.addEventListener('playing',()=>{help.hidden=true});
movie.addEventListener('error',()=>{help.hidden=false});
byId('chapters').hidden=false;
mark();
const zoom=byId('zoom'),detail=byId('detail'),viewport=byId('viewport'),sizeToggle=byId('sizeToggle');
function magnify(enabled){
 viewport.classList.toggle('magnified',enabled);
 sizeToggle.textContent=enabled?'Fit image':'Magnify';
 sizeToggle.setAttribute('aria-pressed',String(enabled));
 viewport.scrollTop=0;viewport.scrollLeft=0;
}
if(typeof zoom.showModal==='function'){
 document.querySelectorAll('.views figure>a').forEach(link=>{
  link.addEventListener('click',event=>{
   if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
   event.preventDefault();
   const small=link.querySelector('img');
   detail.src=small.src;detail.alt=small.alt;
   byId('pictureTitle').textContent=link.closest('figure').querySelector('h3').textContent;
   magnify(false);zoom.showModal();
  });
 });
 sizeToggle.addEventListener('click',()=>magnify(!viewport.classList.contains('magnified')));
 detail.addEventListener('click',()=>sizeToggle.click());
 zoom.addEventListener('click',e=>{if(e.target===zoom)zoom.close()});
}
