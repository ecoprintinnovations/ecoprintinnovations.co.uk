'use strict';

const menuButton = document.querySelector('.menu-toggle');
const navigation = document.querySelector('#navigation');
const projectType = document.querySelector('#project-type');

function closeNavigation() {
  navigation.classList.remove('open');
  menuButton.setAttribute('aria-expanded', 'false');
  menuButton.setAttribute('aria-label', 'Open navigation');
}

menuButton.addEventListener('click', () => {
  const isOpen = navigation.classList.toggle('open');
  menuButton.setAttribute('aria-expanded', String(isOpen));
  menuButton.setAttribute('aria-label', isOpen ? 'Close navigation' : 'Open navigation');
});
navigation.querySelectorAll('a').forEach((link) => link.addEventListener('click', closeNavigation));
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && navigation.classList.contains('open')) {
    closeNavigation();
    menuButton.focus();
  }
});
window.matchMedia('(min-width: 761px)').addEventListener('change', closeNavigation);

document.querySelectorAll('[data-project]').forEach((link) => {
  link.addEventListener('click', () => {
    projectType.value = link.dataset.project;
  });
});

const timeline = document.querySelector('.process-timeline');

if ('IntersectionObserver' in window) {
  const motionTargets = document.querySelectorAll('.process-timeline > li, [data-motion]');
  let remaining = motionTargets.length;
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('is-in-view');
      observer.unobserve(entry.target);
      remaining -= 1;
    });
    if (!remaining) observer.disconnect();
  }, { threshold: 0.4, rootMargin: '0px 0px -12% 0px' });

  if (timeline) timeline.dataset.animated = '';
  motionTargets.forEach((target) => observer.observe(target));
}
