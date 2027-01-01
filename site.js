import { clamp, drawArt, firstLetters, hasArt, photoRoom } from './symbol-art.js';

const page = document.documentElement;

// The binder page on the home page: tap a card to collect it.
const isCollected = (pocket) => pocket.getAttribute('aria-pressed') === 'true';
const collect = (pocket, have) => pocket.setAttribute('aria-pressed', String(have));
const pockets = [...document.querySelectorAll('.binder .pocket')];
const showProgress = () => {
  const done = pockets.filter(isCollected).length;
  document.querySelector('.binder .ring-done').style.strokeDasharray = `${done} 9`;
  document.querySelector('[data-percent]').textContent = `${Math.round((done / pockets.length) * 100)}%`;
  document.querySelector('.binder [data-count]').textContent = `${done} of ${pockets.length} cards collected`;
};
pockets.forEach((pocket) => pocket.addEventListener('click', () => {
  collect(pocket, !isCollected(pocket));
  showProgress();
}));

// Two phones with one collection: what is tapped on one shows up on the other.
const phones = [...document.querySelectorAll('.shared .screen')].map((phone) => ({
  cards: [...phone.querySelectorAll('.pocket')],
  count: phone.querySelector('[data-count]'),
  status: phone.querySelector('[data-sync]'),
}));
const show = (phone, index, have, status) => {
  collect(phone.cards[index], have);
  phone.count.textContent = `${phone.cards.filter(isCollected).length} / ${phone.cards.length} cards`;
  phone.status.textContent = status;
};
const newest = []; // The latest tap on each card wins, as it does in the app.
let waiting = 0;
phones.forEach((phone) => phone.cards.forEach((pocket, index) => pocket.addEventListener('click', () => {
  const have = !isCollected(pocket);
  newest[index] = have;
  waiting += 1;
  show(phone, index, have, 'Syncing…');
  setTimeout(() => {
    waiting -= 1;
    phones.forEach((other) => show(other, index, newest[index], waiting ? 'Syncing…' : 'Up to date'));
  }, 700);
})));

// The theme colors really do change the page.
const swatches = [...document.querySelectorAll('.swatches button')];
swatches.forEach((swatch) => swatch.addEventListener('click', () => {
  page.style.setProperty('--accent', swatch.dataset.color);
  swatches.forEach((other) => other.setAttribute('aria-pressed', String(other === swatch)));
}));

// So do the symbols: the one you pick marks every collected card.
const symbols = [...document.querySelectorAll('.symbols button')];
let last = symbols[0];
const choose = (chosen) => {
  last = chosen || last;
  symbols.forEach((symbol) => symbol.setAttribute('aria-pressed', String(symbol === chosen)));
  page.classList.toggle('own-symbol', !chosen);
};
symbols.forEach((symbol) => symbol.addEventListener('click', () => {
  document.querySelectorAll('.mine use').forEach((use) => use.setAttribute('href', `#symbol-${symbol.dataset.symbol}`));
  choose(symbol);
}));

// "Make your own" works the way it does in the app, with the app's drawing code.
// Nothing is sent anywhere: the picture only exists on this page.
const maker = document.querySelector('.maker');
if (maker) {
  const paper = maker.querySelector('canvas');
  const art = { kind: 'draw', paper: '#ec1c27', ink: '#ffffff', strokes: [], letters: '', photo: null, zoom: 1, x: 0, y: 0 };
  const zoom = maker.querySelector('[type=range]');
  let finger = null;

  const draw = () => {
    drawArt(paper, art);
    const empty = maker.querySelector('[data-empty]');
    empty.hidden = hasArt(art);
    empty.textContent = { draw: 'Draw here', letters: 'Type below', photo: 'No photo yet' }[art.kind];
    maker.querySelectorAll('[data-sets]').forEach((row) => row.querySelectorAll('button').forEach((ink) =>
      ink.setAttribute('aria-pressed', String(ink.dataset.ink === art[row.dataset.sets]))));
  };
  const use = () => {
    draw();
    if (!hasArt(art)) { // Everything was undone, so back to the one before.
      if (page.classList.contains('own-symbol')) choose(last);
      return;
    }
    page.style.setProperty('--own-symbol', `url(${paper.toDataURL()})`);
    choose(null);
  };

  maker.querySelectorAll('[data-kind]').forEach((tab, _, tabs) => tab.addEventListener('click', () => {
    art.kind = tab.dataset.kind;
    tabs.forEach((other) => other.setAttribute('aria-pressed', String(other === tab)));
    maker.querySelectorAll('[data-for]').forEach((part) => { part.hidden = !part.dataset.for.split(' ').includes(art.kind); });
    draw();
  }));
  maker.querySelectorAll('[data-sets] button').forEach((ink) => ink.addEventListener('click', () => {
    art[ink.closest('[data-sets]').dataset.sets] = ink.dataset.ink;
    use();
  }));
  maker.querySelectorAll('[data-do]').forEach((button) => button.addEventListener('click', () => {
    if (button.dataset.do === 'undo') art.strokes.pop();
    else art.strokes = [];
    use();
  }));
  maker.querySelector('[type=text]').addEventListener('input', ({ target }) => {
    art.letters = firstLetters(target.value);
    use();
  });
  zoom.addEventListener('input', () => { art.zoom = Number(zoom.value); use(); });
  maker.querySelector('[type=file]').addEventListener('change', async ({ target }) => {
    const [file] = target.files;
    target.value = '';
    if (!file) return;
    const photo = new Image();
    photo.src = URL.createObjectURL(file);
    try {
      await photo.decode();
    } catch {
      return; // Not a picture after all.
    }
    Object.assign(art, { photo, zoom: 1, x: 0, y: 0 });
    zoom.value = 1;
    zoom.disabled = false;
    use();
  });

  const place = (event) => {
    const box = paper.getBoundingClientRect();
    return [(event.clientX - box.left) / box.width, (event.clientY - box.top) / box.height];
  };
  paper.addEventListener('pointerdown', (event) => {
    if (finger || art.kind === 'letters' || (art.kind === 'photo' && !art.photo)) return;
    event.preventDefault();
    paper.setPointerCapture(event.pointerId);
    finger = { id: event.pointerId, at: place(event) };
    if (art.kind === 'draw') art.strokes.push({ ink: art.ink, pen: 0.08, points: [finger.at] });
    draw();
  });
  paper.addEventListener('pointermove', (event) => {
    if (finger?.id !== event.pointerId) return;
    const at = place(event);
    if (art.kind === 'draw') {
      art.strokes.at(-1).points.push(at);
    } else {
      const room = photoRoom(art.photo.naturalWidth, art.photo.naturalHeight, art.zoom);
      art.x = clamp(art.x + at[0] - finger.at[0], room.x);
      art.y = clamp(art.y + at[1] - finger.at[1], room.y);
    }
    finger.at = at;
    draw();
  });
  for (const name of ['pointerup', 'pointercancel']) paper.addEventListener(name, (event) => {
    if (finger?.id !== event.pointerId) return;
    finger = null;
    use();
  });
  draw();
}

// The support form writes an email. Nothing is sent from the page itself.
document.querySelector('form[data-mail]')?.addEventListener('submit', (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const { name, type, message } = Object.fromEntries(new FormData(form));
  const body = name ? `${message}\n\n${name}` : message;
  location.href = `mailto:${form.dataset.mail}?subject=${encodeURIComponent(`DexBase: ${type}`)}&body=${encodeURIComponent(body)}`;
});
