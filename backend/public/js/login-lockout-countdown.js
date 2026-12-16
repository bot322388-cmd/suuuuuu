// Displays the remaining time for an admin login lockout.
(function () {
  const countdown = document.querySelector('[data-lockout-countdown]');
  if (!countdown) return;

  let secondsLeft = Math.max(0, Number.parseInt(countdown.dataset.lockoutCountdown, 10) || 0);

  function render() {
    if (secondsLeft <= 0) {
      countdown.textContent = 'You can try signing in again.';
      return false;
    }

    const minutes = Math.floor(secondsLeft / 60);
    const seconds = secondsLeft % 60;
    countdown.innerHTML = `Try again in <strong>${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}</strong>`;
    secondsLeft -= 1;
    return true;
  }

  if (render()) {
    const timer = window.setInterval(() => {
      if (!render()) window.clearInterval(timer);
    }, 1000);
  }
})();
