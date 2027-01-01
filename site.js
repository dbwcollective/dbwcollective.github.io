// The binder page on the home page: tap a card to collect it.
const pockets = [...document.querySelectorAll('.pocket')];
const showProgress = () => {
  const done = pockets.filter((pocket) => pocket.getAttribute('aria-pressed') === 'true').length;
  document.querySelector('.binder .ring-done').style.strokeDasharray = `${done} 9`;
  document.querySelector('[data-percent]').textContent = `${Math.round((done / pockets.length) * 100)}%`;
  document.querySelector('[data-count]').textContent = `${done} of ${pockets.length} cards collected`;
};
pockets.forEach((pocket) => pocket.addEventListener('click', () => {
  pocket.setAttribute('aria-pressed', String(pocket.getAttribute('aria-pressed') !== 'true'));
  showProgress();
}));

// The theme colors really do change the page.
const swatches = [...document.querySelectorAll('.swatches button')];
swatches.forEach((swatch) => swatch.addEventListener('click', () => {
  document.documentElement.style.setProperty('--accent', swatch.dataset.color);
  swatches.forEach((other) => other.setAttribute('aria-pressed', String(other === swatch)));
}));

// The support form writes an email. Nothing is sent from the page itself.
document.querySelector('form[data-mail]')?.addEventListener('submit', (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const { name, type, message } = Object.fromEntries(new FormData(form));
  const body = name ? `${message}\n\n${name}` : message;
  location.href = `mailto:${form.dataset.mail}?subject=${encodeURIComponent(`DexBase: ${type}`)}&body=${encodeURIComponent(body)}`;
});
