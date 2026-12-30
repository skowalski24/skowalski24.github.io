// The start of Cult of Coin, with the game's own numbers: each disciple costs 15% more than the last one like it.
const $ = s => document.querySelector(s), hall = $('.floor'), total = $('.count b'), rate = $('.rate'), told = $('.right .note'), hire = [...document.querySelectorAll('.hire button')];
const size = 4 * (innerWidth > 900 ? 32 : 24); let coins = 0, have = [0, 0, 0], drawn = '';
const price = i => Math.ceil(hire[i].dataset.cost * 1.15 ** have[i]), per = () => have.reduce((n, h, i) => n + h * hire[i].dataset.rate, 0), num = n => Math.floor(n).toLocaleString('en-US');
function show() {
  const now = num(coins); if (now !== drawn) { drawn = now; total.textContent = now; $('.count').lastChild.textContent = coins >= 1 && coins < 2 ? ' coin' : ' coins'; }
  hire.forEach((b, i) => { const off = coins < price(i); if (b.getAttribute('aria-disabled') !== String(off)) b.setAttribute('aria-disabled', off); });
}
$('.coin').addEventListener('click', () => { coins++; show(); });
hire.forEach((b, i) => b.addEventListener('click', () => {
  const name = b.querySelector('b').firstChild.textContent.trim();
  if (coins < price(i)) { told.textContent = `You need ${num(price(i) - coins + .999)} more coins for ${name === 'Acolyte' ? 'an' : 'a'} ${name}.`; return; }
  coins -= price(i); have[i]++; b.querySelector('em').textContent = num(price(i)); b.querySelector('b').innerHTML = `${name} <i>×${have[i]}</i>`;
  rate.textContent = `${+per().toFixed(1)} a second`; told.textContent = have[i] === 1 ? `Your first ${name}. They’re down there with the others.` : `The next ${name} costs ${num(price(i))}.`; if (have[0] + have[1] + have[2] === 1) told.textContent = `Your first ${name}. They’ll earn a coin every ten seconds.`;
  if (hall.children.length < 60) { const d = document.createElement('i'), up = Math.random() * .8; d.style.cssText = `left:${6 + Math.random() * 88}%;bottom:${up * 110 - 8}px;z-index:${100 - Math.round(up * 100)};background-position-y:${-i * size}px;animation-delay:-${(Math.random() * .9).toFixed(2)}s,0s`; hall.append(d); }
  show();
}));
let last = performance.now(); setInterval(() => { const t = performance.now(); coins += per() * (t - last) / 1000; last = t; show(); }, 100); show();
