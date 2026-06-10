(function () {
  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => Array.from((ctx || document).querySelectorAll(sel));

  const openLoginBtn = $('#openLogin');
  const openRegisterBtn = $('#openRegister');
  const modalLogin = $('#modalLogin');
  const modalRegister = $('#modalRegister');

  const openComposeBtn = $('#openCompose'); 
  const modalCompose = $('#composeModal');  

  const closeElems = $$('[data-close]');

  const lockScroll = () => {
    document.documentElement.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';
  };
  const unlockScroll = () => {
    document.documentElement.style.overflow = '';
    document.body.style.overflow = '';
  };

  function openModal(modal) {
    if (!modal) return;
    
    $$('.modal.is-open').forEach(m => closeModal(m));

    modal.removeAttribute('hidden');
    modal.setAttribute('aria-hidden', 'false');
    modal.classList.add('is-open');
    lockScroll();

    modal._previouslyFocused = document.activeElement;

    setTimeout(() => {
      const focusable = modal.querySelectorAll('input, button, select, textarea, [tabindex]:not([tabindex="-1"])');
      for (const el of focusable) {
        if (el.offsetParent !== null) { // видимий
          el.focus();
          break;
        }
      }
    }, 10);

    modal._onKey = (e) => {
      if (e.key === 'Escape') {
        closeModal(modal);
      } else if (e.key === 'Tab') {
        const focusable = Array.from(modal.querySelectorAll('a[href], button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"])'))
          .filter(x => x.offsetParent !== null);
        if (!focusable.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', modal._onKey);
  }

  function closeModal(modal) {
    if (!modal) return;
    modal.setAttribute('hidden', '');
    modal.setAttribute('aria-hidden', 'true');
    modal.classList.remove('is-open');
    unlockScroll();

    if (modal._onKey) {
      document.removeEventListener('keydown', modal._onKey);
      delete modal._onKey;
    }
    if (modal._previouslyFocused && typeof modal._previouslyFocused.focus === 'function') {
      modal._previouslyFocused.focus();
    }
    const form = modal.querySelector('form');
    if(form) form.reset(); 
  }

  // ===========================================
  // ВІДКРИТТЯ МОДАЛІВ
  // ===========================================

  if (openLoginBtn && modalLogin) {
    openLoginBtn.addEventListener('click', () => openModal(modalLogin));
  }
  
  if (openRegisterBtn && modalRegister) {
    openRegisterBtn.addEventListener('click', () => openModal(modalRegister));
  }
  
  if (openComposeBtn && modalCompose) {
    openComposeBtn.addEventListener('click', (e) => {
      e.preventDefault();
      if (!localStorage.getItem('token')) {
         alert('Будь ласка, увійдіть в акаунт, щоб створювати дописи.');
         openModal(modalLogin); 
         return;
      }
      openModal(modalCompose);
    });
  }

  // ===========================================
  // ЗАКРИТТЯ МОДАЛІВ
  // ===========================================

  closeElems.forEach(el => {
    el.addEventListener('click', (e) => {
      const modal = e.target.closest('.modal, .compose-modal');
      if (modal) closeModal(modal);
    });
  });

  $$('.modal-overlay, .compose-overlay').forEach(ov => {
    ov.addEventListener('click', (e) => {
      const modal = e.target.closest('.modal, .compose-modal');
      if (modal) closeModal(modal);
    });
  });

  // ===========================================
  // ФОРМИ (AJAX)
  // ===========================================
  
  const formLogin = $('#formLogin');
  const formRegister = $('#formRegister');
  
  if (formRegister) {
      formRegister.addEventListener("submit", async (e) => {
          e.preventDefault();
          
          const fullname = e.target.fullname.value.trim();
          const email = e.target.email.value.trim();
          const password = e.target.password.value.trim();

          const res = await fetch("http://localhost:3000/auth/register", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ username: fullname, email, password })
          });

          const data = await res.json();
          console.log("REGISTER:", data);

          if (res.ok) {
              closeModal(modalRegister);
          } else {
              alert("Помилка: " + data.message);
          }
      });
  }
  
  if (formLogin) {
      formLogin.addEventListener("submit", async (e) => {
          e.preventDefault();
          
          const email = e.target.email.value.trim();
          const password = e.target.password.value.trim();

          const res = await fetch("http://localhost:3000/auth/login", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ email, password })
          });

          const data = await res.json();
          console.log("LOGIN:", data);

          if (res.ok) {
              alert("Вхід виконано!");
              localStorage.setItem("token", data.token);
              closeModal(modalLogin); 
              if (typeof window.loadPosts === 'function') {
                  window.loadPosts();
              }
          } else {
              alert("Помилка: " + data.message);
          }
      });
  }

  // ===========================================
  // МОБІЛЬНЕ МЕНЮ (БУРГЕР)
  // ===========================================
  const burgerBtn = $('.burger-btn');
  const siteHeader = $('.site-header');
  
  if (burgerBtn && siteHeader) {
    burgerBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      siteHeader.classList.toggle('mobile-open');
    });

    // Закриваємо меню при натисканні клавіші Esc
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && siteHeader.classList.contains('mobile-open')) {
        siteHeader.classList.remove('mobile-open');
      }
    });

    // Закриваємо меню при кліку поза його межами
    document.addEventListener('click', (e) => {
      if (siteHeader.classList.contains('mobile-open') && 
          !e.target.closest('.nav-left') && 
          !e.target.closest('.burger-btn')) {
        siteHeader.classList.remove('mobile-open');
      }
    });
  }
  
})(); 
