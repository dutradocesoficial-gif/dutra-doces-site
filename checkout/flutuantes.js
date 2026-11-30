/* Doces flutuantes: acompanham o mouse e a rolagem (mesmo efeito da página principal). */
(function () {
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var itens = Array.prototype.slice.call(document.querySelectorAll('.flut')).map(function (el) {
    return { el: el, p: Number(el.getAttribute('data-prof') || 1) };
  });
  if (!itens.length) return;
  var mx = 0, my = 0, ax = 0, ay = 0, rolagem = 0, alvoRol = 0;
  window.addEventListener('pointermove', function (e) {
    ax = (e.clientX / window.innerWidth - 0.5) * 2; ay = (e.clientY / window.innerHeight - 0.5) * 2;
  }, { passive: true });
  window.addEventListener('scroll', function () {
    var max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    alvoRol = (window.scrollY / max - 0.5) * 2; // -1..1
  }, { passive: true });
  (function loop() {
    mx += (ax - mx) * 0.06; my += (ay - my) * 0.06; rolagem += (alvoRol - rolagem) * 0.08;
    itens.forEach(function (it) {
      var tx = mx * 18 * it.p, ty = my * 14 * it.p + rolagem * -110 * it.p;
      it.el.style.transform = 'translate3d(' + tx.toFixed(1) + 'px,' + ty.toFixed(1) + 'px,0)';
    });
    requestAnimationFrame(loop);
  })();
})();
