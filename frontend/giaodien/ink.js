(() => {
  const motion = matchMedia('(prefers-reduced-motion: no-preference)')
  const books = document.querySelector('#books')
  if (books && 'IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      let i = 0
      for (const entry of entries) if (entry.isIntersecting) {
        observer.unobserve(entry.target)
        if (!motion.matches) continue
        entry.target.style.setProperty('--delay', Math.min(i++, 4) * 55 + 'ms')
        entry.target.classList.add('zc-in')
      }
    })
    function observeCards() {
      books.querySelectorAll('li:not(.zc-in)').forEach(card => observer.observe(card))
    }
    new MutationObserver(observeCards).observe(books, {childList:true})
    observeCards()
  }
  document.addEventListener('click', event => {
    const el = event.target.closest('button,a.action,.account-link,a.heart,#books a')
    if (!el || !motion.matches || !el.animate) return
    el.animate([{scale:'0.96'}, {scale:'1.035',offset:.55}, {scale:'1'}], {duration:300,easing:'ease-out'})
  }, true)
})()
