// The coin on the home page. Tapping it counts, and a +1 floats off it like it does in the game.
const coin = document.querySelector('.coin'), count = document.querySelector('.count'); let n = 0;
coin.addEventListener('click', e => {
  n++; count.textContent = n + (n === 1 ? ' coin' : ' coins');
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const box = coin.parentElement.getBoundingClientRect(), c = coin.getBoundingClientRect(), plus = document.createElement('span');
  plus.className = 'plus'; plus.textContent = '+1'; plus.setAttribute('aria-hidden', 'true');
  plus.style.left = (e.clientX || c.left + c.width / 2) - box.left - 18 + 'px'; plus.style.top = (e.clientY || c.top + c.height / 2) - box.top - 50 + 'px';
  coin.parentElement.append(plus); plus.addEventListener('animationend', () => plus.remove());
});
