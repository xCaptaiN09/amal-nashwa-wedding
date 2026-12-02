'use strict';
const $ = (s,p=document) => p.querySelector(s);
const $$ = (s,p=document) => Array.from(p.querySelectorAll(s));
const reduced = matchMedia('(prefers-reduced-motion:reduce)');
const clamp = (n,a,b) => Math.min(b,Math.max(a,n));
const behavior = () => reduced.matches ? 'instant' : 'smooth';

const root = document.documentElement;
if (root.classList.contains('intro-active')) {
  const dismissOn = ['pointerdown', 'wheel', 'keydown'];
  let introTimer;
  function dismissIntro() {
    clearTimeout(introTimer);
    root.classList.remove('intro-active');
    dismissOn.forEach(event => window.removeEventListener(event, dismissIntro));
    reduced.removeEventListener('change', dismissIntro);
  }
  dismissOn.forEach(event => window.addEventListener(event, dismissIntro, {passive:true}));
  reduced.addEventListener('change', dismissIntro);

  const portrait = $('#hero-photo');
  const portraitReady = portrait.decode ? portrait.decode().catch(() => {}) : Promise.resolve();
  const typeReady = document.fonts
    ? Promise.allSettled([document.fonts.load('32px Allure'), document.fonts.load('36px Signature')])
    : Promise.resolve();

  introTimer = setTimeout(dismissIntro, 1900);
  Promise.all([portraitReady, typeReady, new Promise(resolve => setTimeout(resolve, 900))]).then(dismissIntro);
  window.addEventListener('pageshow', event => {
    if (event.persisted) dismissIntro();
  });
}

const score = $('#score'), sound = $('#sound'), musicStatus = $('#music-status');
score.volume = .34;
sound.hidden = false;
let musicChosen = false;

function syncMusic() {
  const playing = !score.paused;
  sound.setAttribute('aria-pressed', String(playing));
  sound.title = playing ? 'Mute background music' : 'Play background music';
}

async function playMusic() {
  musicStatus.textContent = '';
  try {
    await score.play();
  } catch (error) {
    if (error.name !== 'AbortError') {
      musicStatus.textContent = 'Playback could not start. Use the music button to try again.';
    }
  }
  syncMusic();
}

['play', 'pause', 'ended'].forEach(event => score.addEventListener(event, syncMusic));
sound.addEventListener('click', () => {
  musicChosen = true;
  if (score.paused) playMusic();
  else score.pause();
  syncMusic();
});
$('#open-invite').addEventListener('click', () => {
  if (!musicChosen) {
    musicChosen = true;
    playMusic();
  }
});

const menu=$('#menu'), nav=$('#nav-mobile');
function showMenu(open){
  nav.hidden=!open;
  menu.setAttribute('aria-expanded',String(open));
  menu.setAttribute('aria-label',open?'Close navigation':'Open navigation');
}
menu.addEventListener('click',()=>showMenu(nav.hidden));
nav.addEventListener('click',()=>showMenu(false));
document.addEventListener('click',e=>{if(!e.target.closest('header'))showMenu(false);});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!nav.hidden){showMenu(false);menu.focus();}});
matchMedia('(min-width:701px)').addEventListener('change',()=>showMenu(false));

const photos=$$('.rail figure'), dots=$$('.dots button'), hero=$('#hero-photo');
dots.forEach((dot,i)=>dot.addEventListener('click',()=>{
  const source=$('img',photos[[2,5,0][i]]);
  hero.src=source.src;hero.alt=source.alt;
  dots.forEach((d,n)=>d.setAttribute('aria-pressed',String(n===i)));
  if(!reduced.matches)hero.animate([{opacity:.5},{opacity:1}],{duration:350});
}));
const art=$('.cover-art'), frame=$('.frame');
art.addEventListener('pointermove',e=>{
  if(e.pointerType!=='mouse'||reduced.matches)return;
  const r=art.getBoundingClientRect();
  frame.style.setProperty('--rx',(.5-(e.clientY-r.top)/r.height)*6+'deg');
  frame.style.setProperty('--ry',((e.clientX-r.left)/r.width-.5)*7+'deg');
});
art.addEventListener('pointerleave',()=>{frame.style.removeProperty('--rx');frame.style.removeProperty('--ry');});

const album = $('#album'), rail = $('.rail'), stage = $('.album-stage');
const envelope = $('#letter'), letterStage = $('.letter-stage'), header = $('header');
const links = $$('.main-nav a'), sections = links.map(a => $(a.hash));
const cover = $('#cover'), letter = $('.letter-layout');
const tallScreen = matchMedia('(min-height:480px)');
const smoothstep = t => t * t * (3 - 2 * t);
const phase = (p, start, end) => smoothstep(clamp((p - start) / (end - start), 0, 1));
let enhanced = false, envelopeTravel = 0, photoStride = 0, offsets = [];
let current = -1, scheduled = false, lastLetter = -1, lastDeck = -1;
const apply = (el, name, value) => el.style.setProperty(name, value);

function unseal(progress) {
  if (progress === lastLetter) return;
  lastLetter = progress;
  const wax = phase(progress, 0, .16);
  const hinge = phase(progress, .08, .42);
  const draw = phase(progress, .26, .72);
  const settle = phase(progress, .58, .82);
  apply(letterStage, '--wax-opacity', 1 - wax);
  apply(letterStage, '--wax-y', -.16 * wax);
  apply(letterStage, '--wax-spin', (-9 + 26 * wax) + 'deg');
  apply(letterStage, '--wax-scale', 1 + .24 * wax);
  apply(letterStage, '--flap-angle', 168 * hinge + 'deg');
  apply(letterStage, '--flap-layer', hinge > .54 ? 1 : 5);
  apply(letterStage, '--env-drop', .015 + .83 * draw);
  apply(letterStage, '--env-roll', (2 - 8 * draw) + 'deg');
  apply(letterStage, '--card-scale', .60 + .50 * draw);
  apply(letterStage, '--card-lift', .042 - .21 * draw + .03 * settle);
  apply(letterStage, '--card-roll', (2 - 8 * draw + 8 * settle) + 'deg');
  apply(letterStage, '--card-yaw', (13 * draw - 15 * settle) + 'deg');
  apply(letterStage, '--pocket-opacity', 1 - .91 * settle);
  apply(letterStage, '--shadow-opacity', .18 * (1 - draw));
  const hint = $('.letter-progress > span');
  const hintText = progress > .82 ? 'Our invitation' : 'Scroll to unseal';
  if (hint.textContent !== hintText) hint.textContent = hintText;
  apply(letterStage, '--unsealed', (100 * progress).toFixed(1) + '%');
}

function selectPhoto(index) {
  if (current === index) return;
  current = index;
  $('#position').textContent = String(index + 1).padStart(2, '0') + ' / ' + String(photos.length).padStart(2, '0');
  $('#prev').disabled = index === 0;
  $('#next').disabled = index === photos.length - 1;
  if (enhanced) photos.forEach((p, i) => {
    p.inert = i !== index;
    p.style.pointerEvents = i === index ? 'auto' : 'none';
  });
}

function poseDeck(cursor) {
  if (cursor === lastDeck) return;
  lastDeck = cursor;
  photos.forEach((figure, index) => {
    const distance = index - cursor;
    const behind = clamp(distance, 0, 3);
    const away = clamp(-distance, 0, 1);
    const x = behind * 9 + away * 68;
    const y = behind * 1.4 - Math.sin(away * Math.PI / 2) * 14;
    const depth = -behind * 37 + away * 50;
    const roll = -3 + 5 * behind + 15 * away;
    const yaw = -3 - 8 * behind - 32 * away;
    figure.style.transform = 'translate3d(' + x + '%,' + y + '%,' + depth + 'px) rotateY(' + yaw + 'deg) rotateZ(' + roll + 'deg)';
    figure.style.opacity = (1 - phase(away, .05, .42)) * (1 - phase(distance, 2.6, 3.2));
    figure.style.zIndex = photos.length - index;
  });
  selectPhoto(clamp(Math.floor(cursor + .55), 0, photos.length - 1));
}
function readRail() {
  if (enhanced || !offsets.length) return;
  const x = rail.scrollLeft;
  selectPhoto(offsets.reduce((best, v, i) => Math.abs(v-x) < Math.abs(offsets[best]-x) ? i : best, 0));
}
function render() {
  scheduled = false;
  const top = header.offsetHeight;
  if (enhanced) {
    unseal(clamp((top - envelope.getBoundingClientRect().top) / envelopeTravel, 0, 1));
    poseDeck(clamp((top - album.getBoundingClientRect().top) / photoStride, 0, photos.length - 1));
  }
  if (!reduced.matches) {
    const t = clamp((top - cover.getBoundingClientRect().top) / cover.offsetHeight, 0, 1);
    apply(cover, '--photo-y', t * 3 + '%');
    apply(cover, '--light-y', t * 28 + 'px');
    apply(cover, '--cover-turn', -12 * t + 'deg');
    apply(cover, '--mount-turn', t * 6 + 'deg');
    const r = letter.getBoundingClientRect(), u = clamp((innerHeight / 2 - r.top) / (innerHeight + r.height), -.5, .7);
    apply(letter, '--tilt', u * 6 + 'deg');
    apply(letter, '--hands-y', u * 3.2 + '%');
  }
  const active = sections.filter(s => s.getBoundingClientRect().top < top + innerHeight * .44).at(-1);
  links.forEach((a, i) => a.classList.toggle('active', sections[i] === active));
}
function measure() {
  enhanced = tallScreen.matches && !reduced.matches;
  apply(document.documentElement, '--header-h', header.offsetHeight + 'px');
  album.classList.toggle('stack', enhanced);
  envelope.classList.toggle('enhanced-letter', enhanced);
  lastLetter = lastDeck = current = -1;
  if (enhanced) {
    envelopeTravel = Math.max(380, letterStage.offsetHeight * 1.10);
    photoStride = Math.max(260, stage.offsetHeight * .55);
    envelope.style.height = (letterStage.offsetHeight + envelopeTravel) + 'px';
    album.style.height = (stage.offsetHeight + photoStride * (photos.length - 1)) + 'px';
    rail.scrollLeft = 0;
  } else {
    envelope.style.height = album.style.height = '';
    letterStage.removeAttribute('style');
    photos.forEach(p => { p.inert = false; p.removeAttribute('style'); });
    const start = photos[0].offsetLeft;
    offsets = photos.map(p => p.offsetLeft - start);
    readRail();
  }
  render();
}
function goPhoto(n) {
  const index = clamp(n, 0, photos.length - 1);
  if (enhanced) {
    const top = scrollY + album.getBoundingClientRect().top - header.offsetHeight;
    window.scrollTo({top: top + photoStride * index, behavior: behavior()});
  } else rail.scrollTo({left: offsets[index], behavior: behavior()});
}
$('#prev').addEventListener('click', () => goPhoto(current - 1));
$('#next').addEventListener('click', () => goPhoto(current + 1));
rail.addEventListener('keydown', e => {
  if (['ArrowLeft','ArrowRight'].includes(e.key)) {
    e.preventDefault();
    goPhoto(current + (e.key === 'ArrowRight' ? 1 : -1));
  }
});
rail.addEventListener('scroll', readRail, {passive:true});
window.addEventListener('scroll', () => {
  if (!scheduled) {scheduled = true; requestAnimationFrame(render);}
}, {passive:true});
window.addEventListener('resize', measure);
reduced.addEventListener('change', measure);
measure();
document.fonts.ready.then(measure);

// A guest who opens the cover can take over the motion at any point.
let opening = 0;
function interruptOpening() { cancelAnimationFrame(opening); opening = 0; }
['wheel','touchstart','pointerdown','keydown','popstate'].forEach(type =>
  window.addEventListener(type, interruptOpening, {passive:true}));
reduced.addEventListener('change', interruptOpening);
$('#open-invite').addEventListener('click', e => {
  if (!enhanced || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  if (location.protocol !== 'file:') history.pushState(null, '', '#letter');
  const from = scrollY, start = performance.now();
  const target = from + envelope.getBoundingClientRect().top - header.offsetHeight;
  function step(now) {
    const t = now - start;
    const y = t < 600 ? from + (target - from) * phase(t, 0, 600)
                      : target + envelopeTravel * phase(t, 720, 2500);
    window.scrollTo({top:y, behavior:'instant'});
    if (t < 2500) opening = requestAnimationFrame(step);
    else { opening = 0; $('.open-original').focus({preventScroll:true}); }
  }
  opening = requestAnimationFrame(step);
});
const observer=new IntersectionObserver(entries=>entries.forEach(entry=>{if(entry.isIntersecting){entry.target.classList.add('in-view');observer.unobserve(entry.target);}}),{threshold:.12});
$$('.reveal').forEach(el=>observer.observe(el));

const viewer=$('#viewer'), expanded=$('#expanded-photo');
let viewIndex=0, isCard=false;
function paint(){
  const figure=photos[viewIndex];
  expanded.src=isCard?$('#card').href:$('a',figure).href;
  expanded.alt=isCard?'Original printed invitation for the wedding of Amal Ajas and Nashwa Maryam':$('img',figure).alt;
  $('#view-title').textContent=isCard?'The original invitation':$('figcaption',figure).textContent;
  $('#view-next').hidden=$('#view-prev').hidden=isCard;
}
function openView(e,n,card=false){
  if(!viewer.showModal||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
  e.preventDefault();viewIndex=n;isCard=card;paint();viewer.showModal();$('.close').focus();
}
photos.forEach((p,i)=>$('a',p).addEventListener('click',e=>openView(e,i)));
[$('#card'), $('.open-original')].forEach(link => link.addEventListener('click', e => openView(e,0,true)));
function turn(delta){if(isCard)return;viewIndex=(viewIndex+photos.length+delta)%photos.length;paint();}
$('#view-next').addEventListener('click',()=>turn(1));$('#view-prev').addEventListener('click',()=>turn(-1));
$('.close').addEventListener('click',()=>viewer.close());
viewer.addEventListener('click',e=>{if(e.target===viewer||e.target.matches('.view-shell'))viewer.close();});
viewer.addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();turn(e.key==='ArrowRight'?1:-1);}});
let touchX=0;
expanded.addEventListener('touchstart',e=>{touchX=e.touches[0].clientX;},{passive:true});
expanded.addEventListener('touchend',e=>{const d=e.changedTouches[0].clientX-touchX;if(Math.abs(d)>45)turn(d<0?1:-1);},{passive:true});

function updateCountdown(){
  const now=Date.now(), start=Date.parse("2027-01-02T16:00:00+05:30"), end=Date.parse("2027-01-02T21:00:00+05:30");
  const el=$("#countdown"), grid=$(".cd-grid",el), hg=$(".hourglass",el), note=$("#cd-note");
  el.hidden=now>=end;
  if(now>=end)return;
  if(now>=start){
    grid.hidden=hg.hidden=true;
    note.hidden=false;
    note.textContent="The celebration is underway.";
    return;
  }
  grid.hidden=hg.hidden=false;
  note.hidden=true;
  const left=Math.max(0,start-now);
  const d=Math.floor(left/86400000), h=Math.floor(left/3600000)%24, m=Math.floor(left/60000)%60, s=Math.floor(left/1000)%60;
  const pad=n=>String(n).padStart(2,"0");
  $("#cd-d").textContent=pad(d);
  $("#cd-h").textContent=pad(h);
  $("#cd-m").textContent=pad(m);
  $("#cd-s").textContent=pad(s);
}
updateCountdown();setInterval(updateCountdown,1000);
