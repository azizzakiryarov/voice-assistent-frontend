// The second click of a double click lands on whatever has just taken the button's place.

const DOUBLE_CLICK_MS = 500;
const SAME_SPOT_PX = 10;

let latest = null; // where and when the person last clicked

const isSameSpot = (event, spot) => Math.hypot(event.clientX - spot.x, event.clientY - spot.y) <= SAME_SPOT_PX;

// Call it when what is under the pointer has been replaced, for example because a dialog has closed.
export function ignoreDoubleClick() {
  const spot = latest;
  if (!spot || performance.now() - spot.time > DOUBLE_CLICK_MS) return;

  const ignore = (event) => {
    if (!isSameSpot(event, spot)) return;
    event.preventDefault();
    event.stopPropagation();
  };
  document.addEventListener('click', ignore, true);
  setTimeout(() => document.removeEventListener('click', ignore, true), DOUBLE_CLICK_MS);
}

document.addEventListener('click', (event) => {
  latest = { x: event.clientX, y: event.clientY, time: performance.now() };
}, true);
