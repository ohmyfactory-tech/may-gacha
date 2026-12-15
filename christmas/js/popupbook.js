/* =====================================================
   MV POPUP BOOK — JS CONTROLLER
   Interface:
   window.MV.popupBook.open({ title, img })
   window.MV.popupBook.close()
   · 페이지·종이 레이어 각도를 JS에서 계산해 CSS 변수로 넘긴다
     (iPhone Safari 의 calc(var()) 중첩 이슈 회피)
   ===================================================== */
(function () {
  "use strict";
  window.MV = window.MV || {};

  var ROOT_ID = "mv-popupbook";
  var root = null;
  var slider = null;
  var isInitialized = false;
  var currentOpen = 0;
  var hooks = { onChange: null, onClose: null };

  var clamp = function (value, min, max) {
    return Math.min(max, Math.max(min, value));
  };

  function createBook() {
    if (root) return;
    root = document.createElement("div");
    root.id = ROOT_ID;
    root.innerHTML =
      '<div class="pb-shell">' +
        '<header class="pb-heading">' +
          '<small>MAGIC PAPER WORLD</small>' +
          '<h2 class="pb-title">A Little Story</h2>' +
        '</header>' +
        '<div class="pb-viewport">' +
          '<div class="pb-book">' +
            '<div class="pb-cover">' +
              '<div class="pb-cover-label">✦ &nbsp; MY STORY &nbsp; ✦</div>' +
            '</div>' +
            '<div class="pb-page-base"></div>' +
            '<div class="pb-pages">' +
              '<div class="pb-page pb-page-left"></div>' +
              '<div class="pb-page pb-page-right"></div>' +
            '</div>' +
            '<div class="pb-spine"></div>' +
            '<div class="pb-popup-engine">' +
              '<div class="pb-layer pb-layer-back">' +
                '<div class="pb-forest">' +
                  '<div class="pb-tree t1"></div>' +
                  '<div class="pb-tree t2"></div>' +
                  '<div class="pb-tree t3"></div>' +
                  '<div class="pb-tree t4"></div>' +
                  '<span class="pb-star s1">✦</span>' +
                  '<span class="pb-star s2">✧</span>' +
                  '<span class="pb-star s3">✦</span>' +
                  '<div class="pb-moon"></div>' +
                '</div>' +
              '</div>' +
              '<div class="pb-layer pb-layer-middle">' +
                '<div class="pb-support"></div>' +
                '<div class="pb-support pb-support-back"></div>' +
                '<div class="pb-arch">' +
                  '<img class="pb-photo pb-photo-empty" alt="Story photograph">' +
                '</div>' +
              '</div>' +
              '<div class="pb-layer pb-layer-front">' +
                '<div class="pb-front-art">' +
                  '<div class="pb-snow"></div>' +
                  '<div class="pb-gift"></div>' +
                '</div>' +
              '</div>' +
              '<div class="pb-contact-shadow"></div>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="pb-controls">' +
          '<input class="pb-slider" type="range" min="0" max="100" value="100" step="1" aria-label="책 펼침 정도">' +
          '<div class="pb-control-row">' +
            '<button class="pb-button pb-toggle" type="button">책 닫기</button>' +
            '<button class="pb-close" type="button" aria-label="닫기">×</button>' +
          '</div>' +
          '<div class="pb-hint">DRAG TO OPEN YOUR LITTLE WORLD</div>' +
        '</div>' +
      '</div>';
    document.body.appendChild(root);
    slider = root.querySelector(".pb-slider");
    bindEvents();
    isInitialized = true;
  }

  /* OPEN / CLOSE BOOK ANGLE */
  function setOpen(value) {
    currentOpen = clamp(Number(value) || 0, 0, 100);
    var angle = currentOpen * 0.08;
    root.style.setProperty("--open", currentOpen);
    root.style.setProperty("--left-page-angle", angle + "deg");
    root.style.setProperty("--right-page-angle", (-angle) + "deg");
    root.style.setProperty("--popup-angle", (-currentOpen * 0.9) + "deg");
    if (slider) slider.value = currentOpen;
    var button = root.querySelector(".pb-toggle");
    if (button) button.textContent = currentOpen >= 99 ? "책 닫기" : "책 열기";
    root.classList.toggle("is-open", currentOpen >= 99);
  }

  function notify() {
    if (typeof hooks.onChange === "function") {
      try { hooks.onChange(currentOpen); } catch (e) {}
    }
  }

  function bindEvents() {
    slider.addEventListener("input", function () {
      setOpen(this.value);
      notify();
    });
    root.querySelector(".pb-toggle").addEventListener("click", function () {
      setOpen(currentOpen >= 99 ? 0 : 100);
      notify();
    });
    root.querySelector(".pb-close").addEventListener("click", close);
    root.addEventListener("click", function (event) {
      if (event.target === root) close();
    });
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && root.classList.contains("is-visible")) close();
    });
  }

  /* PUBLIC API */
  function open(bookObj) {
    bookObj = bookObj || {};
    createBook();
    var title = root.querySelector(".pb-title");
    var photo = root.querySelector(".pb-photo");
    title.textContent = bookObj.title || "A Little Story";
    if (bookObj.img) {
      photo.src = bookObj.img;
      photo.classList.remove("pb-photo-empty");
    } else {
      photo.removeAttribute("src");
      photo.classList.add("pb-photo-empty");
    }
    photo.style.display = "block";
    hooks.onChange = typeof bookObj.onChange === "function" ? bookObj.onChange : null;
    hooks.onClose = typeof bookObj.onClose === "function" ? bookObj.onClose : null;
    var target = (bookObj.openPct == null) ? 100 : clamp(Number(bookObj.openPct) || 0, 0, 100);
    root.classList.add("is-visible");
    document.body.style.overflow = "hidden";
    requestAnimationFrame(function () {
      setOpen(0);
      requestAnimationFrame(function () {
        requestAnimationFrame(function () {
          setOpen(target);
        });
      });
    });
  }

  function close() {
    if (!root) return;
    var keep = currentOpen;                 // 닫을 때의 펼침 정도를 저장
    setOpen(0);
    root.classList.remove("is-visible");
    document.body.style.overflow = "";
    if (typeof hooks.onClose === "function") {
      try { hooks.onClose(keep); } catch (e) {}
    }
    hooks.onChange = null;
    hooks.onClose = null;
  }

  function isOpen() {
    return !!(root && root.classList.contains("is-visible"));
  }

  window.MV.popupBook = {
    open: open,
    close: close,
    isOpen: isOpen,
    openPct: function () { return currentOpen; },
    setOpen: function (v) { if (root) { setOpen(v); notify(); } }
  };
})();
