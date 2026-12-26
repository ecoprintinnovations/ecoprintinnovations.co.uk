'use strict';

const projectType = document.querySelector('#project-type');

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
