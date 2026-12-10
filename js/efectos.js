// =========================================
// Efectos y animaciones suaves
// (se cargan solos desde componentes.js)
// =========================================
(function () {
  const reducirMovimiento = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- Encabezado: sombra y barra de progreso ----------
  const encabezado = document.querySelector('.header');
  let barra = null;

  if (encabezado && !reducirMovimiento) {
    barra = document.createElement('div');
    barra.className = 'progreso';
    barra.setAttribute('aria-hidden', 'true');
    encabezado.appendChild(barra);
  }

  function alDesplazar() {
    if (encabezado) {
      encabezado.classList.toggle('header-scroll', window.scrollY > 10);
    }
    if (barra) {
      const total = document.documentElement.scrollHeight - window.innerHeight;
      const avance = total > 0 ? Math.min(window.scrollY / total, 1) : 0;
      barra.style.transform = 'scaleX(' + avance + ')';
    }
  }

  window.addEventListener('scroll', alDesplazar, { passive: true });
  window.addEventListener('resize', alDesplazar);
  alDesplazar();

  // ---------- Menú: resaltar la sección visible (solo en el inicio) ----------
  const enlacesInicio = Array.from(document.querySelectorAll('.nav a[href^="#"]'))
    .filter(a => a.getAttribute('href') !== '#contacto');

  if (enlacesInicio.length > 0 && 'IntersectionObserver' in window) {
    const secciones = enlacesInicio
      .map(a => document.querySelector(a.getAttribute('href')))
      .filter(Boolean);

    const espia = new IntersectionObserver((entradas) => {
      entradas.forEach(entrada => {
        if (!entrada.isIntersecting) return;
        const id = '#' + entrada.target.id;
        enlacesInicio.forEach(a => {
          const activo = a.getAttribute('href') === id;
          a.classList.toggle('activo', activo);
          if (activo) a.setAttribute('aria-current', 'true');
          else a.removeAttribute('aria-current');
        });
      });
    }, { rootMargin: '-45% 0px -50% 0px' });

    secciones.forEach(s => espia.observe(s));
  }

  // ---------- Aparición suave al hacer scroll ----------
  if (reducirMovimiento || !('IntersectionObserver' in window)) return;

  const objetivos = [
    '.section h2',
    '.page-hero h1',
    '.page-hero p',
    '.card',
    '.video-card',
    '.mapa',
    '.direccion',
    '.contacto-info-item',
    '.contacto-form',
    '.contacto-mapa'
  ].join(',');

  const observador = new IntersectionObserver((entradas) => {
    entradas.forEach(entrada => {
      if (!entrada.isIntersecting) return;
      const el = entrada.target;
      observador.unobserve(el);
      el.classList.add('visto');

      // Al terminar, el elemento vuelve a su estado normal (para que funcionen los efectos al pasar el mouse)
      const retraso = parseInt(el.style.getPropertyValue('--retraso'), 10) || 0;
      setTimeout(() => el.classList.remove('revelar', 'visto'), 900 + retraso);
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });

  function preparar(raiz) {
    const lista = [];
    if (raiz.matches && raiz.matches(objetivos)) lista.push(raiz);
    if (raiz.querySelectorAll) raiz.querySelectorAll(objetivos).forEach(x => lista.push(x));

    lista.forEach(el => {
      if (el.dataset.rev) return;
      // No animar elementos que están dentro de otro que ya se anima
      if (el.parentElement && el.parentElement.closest('[data-rev]')) return;

      el.dataset.rev = '1';
      const posicion = el.parentElement
        ? Array.prototype.indexOf.call(el.parentElement.children, el)
        : 0;
      el.style.setProperty('--retraso', Math.min(posicion, 6) * 90 + 'ms');
      el.classList.add('revelar');
      observador.observe(el);
    });
  }

  // Lo que ya existe en la página y lo que se agregue después (actividades, noticias, videos)
  preparar(document.body);
  new MutationObserver((cambios) => {
    cambios.forEach(cambio => {
      cambio.addedNodes.forEach(nodo => {
        if (nodo.nodeType === 1) preparar(nodo);
      });
    });
  }).observe(document.body, { childList: true, subtree: true });
})();
