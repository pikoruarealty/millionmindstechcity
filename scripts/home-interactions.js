const siteHeader = document.getElementById('navbar');
const menuButton = document.getElementById('hamburger');
const menu = document.getElementById('navLinks');
const explore = menu.querySelector('.nav-disclosure');
const narrowScreen = window.matchMedia('(max-width: 860px)');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

function setMenu(open) {
  const expanded = narrowScreen.matches && open;
  menu.classList.toggle('open', expanded);
  menu.inert = narrowScreen.matches && !expanded;
  menuButton.setAttribute('aria-expanded', String(expanded));
  menuButton.setAttribute('aria-label', expanded ? 'Close navigation' : 'Open navigation');
  if (!expanded) explore.open = false;
}

siteHeader.classList.add('nav-ready');
setMenu(false);
menuButton.addEventListener('click', () => setMenu(menu.inert));
narrowScreen.addEventListener('change', () => {
  const focusWasInMenu = menu.contains(document.activeElement);
  setMenu(false);
  if (focusWasInMenu && narrowScreen.matches) menuButton.focus();
});

function refreshHeader() {
  siteHeader.classList.toggle('scrolled', window.scrollY > 24);
}
window.addEventListener('scroll', refreshHeader, { passive: true });
refreshHeader();

document.addEventListener('pointerdown', event => {
  if (!siteHeader.contains(event.target)) setMenu(false);
  else if (!explore.contains(event.target)) explore.open = false;
});

menu.addEventListener('click', event => {
  const link = event.target.closest('a');
  if (!link) return;
  setMenu(false);
  if (event.detail === 0 && link.hash && link.pathname === window.location.pathname) {
    const heading = document.getElementById(link.hash.slice(1))?.querySelector('h2');
    if (heading) {
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
    }
  }
});

siteHeader.addEventListener('keydown', event => {
  if (event.key !== 'Escape') return;
  if (explore.open) {
    explore.open = false;
    explore.querySelector('summary').focus();
  } else if (menu.classList.contains('open')) {
    setMenu(false);
    menuButton.focus();
  } else {
    return;
  }
  event.preventDefault();
});
siteHeader.addEventListener('focusout', event => {
  if (event.relatedTarget && !siteHeader.contains(event.relatedTarget)) setMenu(false);
});

const gallery = document.getElementById('lightbox');
const galleryLinks = Array.from(document.querySelectorAll('[data-gallery-item]'));
if (typeof gallery.showModal === 'function' && galleryLinks.length) {
  const image = document.getElementById('lightbox-img');
  const caption = document.getElementById('gallery-caption');
  const count = document.getElementById('gallery-count');
  let current = 0;
  let swipeStart = null;

  function showImage(index) {
    current = (index + galleryLinks.length) % galleryLinks.length;
    const link = galleryLinks[current];
    image.src = link.href;
    image.alt = link.querySelector('img').alt;
    caption.textContent = link.querySelector('.gallery-caption').firstChild.textContent.trim();
    count.textContent = `${current + 1} / ${galleryLinks.length}`;
    if (!reducedMotion.matches && typeof image.animate === 'function') {
      image.getAnimations().forEach(animation => animation.cancel());
      image.animate([{ opacity: .62 }, { opacity: 1 }], { duration: 230, easing: 'ease-out' });
    }
  }

  galleryLinks.forEach((link, index) => link.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    showImage(index);
    gallery.showModal();
  }));
  document.getElementById('lightboxClose').addEventListener('click', () => gallery.close());
  document.getElementById('lightboxPrev').addEventListener('click', () => showImage(current - 1));
  document.getElementById('lightboxNext').addEventListener('click', () => showImage(current + 1));
  gallery.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft') showImage(current - 1);
    else if (event.key === 'ArrowRight') showImage(current + 1);
    else return;
    event.preventDefault();
  });
  image.addEventListener('touchstart', event => {
    swipeStart = event.touches.length === 1 ? event.touches[0] : null;
  }, { passive: true });
  image.addEventListener('touchcancel', () => { swipeStart = null; }, { passive: true });
  image.addEventListener('touchend', event => {
    if (!swipeStart || event.touches.length) {
      swipeStart = null;
      return;
    }
    const x = event.changedTouches[0].clientX - swipeStart.clientX;
    const y = event.changedTouches[0].clientY - swipeStart.clientY;
    swipeStart = null;
    if (Math.abs(x) >= 50 && Math.abs(x) > Math.abs(y) * 1.4) showImage(current + (x < 0 ? 1 : -1));
  }, { passive: true });
  gallery.addEventListener('click', event => {
    if (event.target !== gallery) return;
    const box = gallery.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) gallery.close();
  });
}

if ('IntersectionObserver' in window && !reducedMotion.matches) {
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      entry.target.classList.remove('is-waiting');
      observer.unobserve(entry.target);
    });
  });
  document.querySelectorAll('.reveal, .reveal-left, .reveal-right').forEach(element => {
    if (element.getBoundingClientRect().top < window.innerHeight) return;
    observer.observe(element);
    element.classList.add('is-waiting');
  });
}

const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
document.querySelectorAll('[data-glass-tilt]').forEach(surface => {
  function resetTilt() {
    surface.style.removeProperty('--tilt-x');
    surface.style.removeProperty('--tilt-y');
  }
  surface.addEventListener('pointermove', event => {
    if (!finePointer.matches || reducedMotion.matches || event.pointerType !== 'mouse') return;
    const bounds = surface.getBoundingClientRect();
    const x = (event.clientX - bounds.left) / bounds.width - .5;
    const y = (event.clientY - bounds.top) / bounds.height - .5;
    surface.style.setProperty('--tilt-x', `${-y * 7}deg`);
    surface.style.setProperty('--tilt-y', `${x * 7}deg`);
  }, { passive: true });
  surface.addEventListener('pointerleave', resetTilt);
  reducedMotion.addEventListener('change', resetTilt);
});

// Footer wordmark: rises into place as the footer scrolls into view (transform/opacity only).
(function () {
  const wordmark = document.querySelector('.footer-wordmark');
  if (!wordmark || reducedMotion.matches) return;
  let frame = 0;
  function update() {
    frame = 0;
    const rect = wordmark.getBoundingClientRect();
    const viewport = window.innerHeight || document.documentElement.clientHeight;
    const progress = Math.min(Math.max((viewport - rect.top) / (viewport * 0.45), 0), 1);
    wordmark.style.setProperty('--wm', progress.toFixed(3));
  }
  function schedule() { if (!frame) frame = requestAnimationFrame(update); }
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule);
  reducedMotion.addEventListener('change', () => {
    if (reducedMotion.matches) wordmark.style.removeProperty('--wm');
    else schedule();
  });
  update();
})();
