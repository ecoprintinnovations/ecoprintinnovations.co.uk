(function () {
  var btn = document.querySelector('[data-nav-toggle]');
  var menu = document.querySelector('[data-nav]');
  var header = document.querySelector('[data-site-header]');

  function closeMenu() {
    if (!btn || !menu) return;
    btn.setAttribute('aria-expanded', 'false');
    menu.classList.remove('open');
  }

  if (btn && menu) {
    btn.addEventListener('click', function () {
      var expanded = btn.getAttribute('aria-expanded') === 'true';
      btn.setAttribute('aria-expanded', String(!expanded));
      menu.classList.toggle('open', !expanded);
    });

    menu.querySelectorAll('a').forEach(function (link) {
      link.addEventListener('click', closeMenu);
    });

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && menu.classList.contains('open')) {
        closeMenu();
        btn.focus();
      }
    });

    function dismissOutsideMenu(event) {
      if (!menu.contains(event.target) && !btn.contains(event.target)) closeMenu();
    }
    document.addEventListener('click', dismissOutsideMenu);
    document.addEventListener('focusin', dismissOutsideMenu);
    window.matchMedia('(min-width: 761px)').addEventListener('change', closeMenu);
  }

  var service = document.querySelector('#service');
  if (service) {
    // Only accept a known service label. Keep restored form selections on Back.
    var topic = new URLSearchParams(window.location.search).get('service');
    var choice = Array.from(service.options).find(function (option) {
      return topic && option.dataset.topic === topic;
    });
    if (choice && !service.selectedIndex) choice.selected = true;
  }

  function syncHeader() {
    if (!header) return;
    header.classList.toggle('is-scrolled', window.scrollY > 12);
  }

  syncHeader();
  window.addEventListener('scroll', syncHeader, { passive: true });

  var currentYear = String(new Date().getFullYear());
  document.querySelectorAll('[data-year]').forEach(function (year) {
    year.textContent = currentYear;
  });

  document.querySelectorAll('[data-stagger]').forEach(function (group) {
    group.querySelectorAll('[data-reveal]').forEach(function (el, index) {
      el.style.transitionDelay = Math.min(index * 90, 360) + 'ms';
    });
  });

  var revealNodes = document.querySelectorAll('[data-reveal]');
  if ('IntersectionObserver' in window && revealNodes.length) {
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('visible');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.04, rootMargin: '0px 0px 120px 0px' });

    revealNodes.forEach(function (el) {
      observer.observe(el);
    });
  } else {
    revealNodes.forEach(function (el) {
      el.classList.add('visible');
    });
  }

  document.querySelectorAll('form[action*="web3forms.com/submit"]').forEach(function (form) {
    var submitButton = form.querySelector('button[type="submit"]');
    var status = form.querySelector('[data-form-status]');
    if (!submitButton || !status || !window.fetch) return;

    form.addEventListener('submit', async function (event) {
      event.preventDefault();
      if (submitButton.disabled || !form.reportValidity()) return;

      var defaultLabel = submitButton.getAttribute('data-submit-label') || submitButton.textContent;
      submitButton.disabled = true;
      submitButton.textContent = 'Sending...';
      status.className = 'form-status is-visible';
      status.textContent = 'Sending your quote request…';

      try {
        var data = new FormData(form);
        // Only the native, no-JavaScript submission uses the thank-you redirect.
        data.delete('redirect');
        var response = await fetch(form.action, {
          method: 'POST',
          body: data,
          signal: window.AbortSignal && AbortSignal.timeout ? AbortSignal.timeout(30000) : undefined,
          headers: { Accept: 'application/json' }
        });
        var result = await response.json();
        if (!response.ok || result.success !== true) {
          throw new Error(result.message || 'The form service did not accept the request.');
        }

        form.reset();
        status.className = 'form-status is-visible is-success';
        status.textContent = 'Thank you. Your quote request has been sent. We’ll review the details and reply by email.';
      } catch (error) {
        status.className = 'form-status is-visible is-error';
        status.textContent = 'We couldn’t confirm that your request was sent. Your details are still here. Check your connection before trying again.';
      } finally {
        submitButton.disabled = false;
        submitButton.textContent = defaultLabel;
        status.focus();
      }
    });
  });
})();
