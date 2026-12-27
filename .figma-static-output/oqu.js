// Animates the "oqu" logo by randomly resizing its letters.
const letters = [...document.querySelectorAll('.oqu div')];
const random = n => Math.floor(Math.random() * n);
const size = step => `${36 + step * 12}px`;

function shuffleWidths() {
  // Hand out 3 steps between the letters, so the total width stays the same.
  const steps = [0, 0, 0];
  for (let i = 0; i < 3; i++) steps[random(3)]++;
  letters.forEach((el, i) => el.style.setProperty('--w', size(steps[i])));
}

function changeOneHeight() {
  letters[random(3)].style.setProperty('--h', size(random(3)));
}

setTimeout(() => {
  shuffleWidths();
  setInterval(() => {
    if (random(2) === 0) shuffleWidths();
    if (random(4) === 0) changeOneHeight();
  }, 1000);
}, 3000);
