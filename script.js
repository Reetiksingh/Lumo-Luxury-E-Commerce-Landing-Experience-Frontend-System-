const LumoApp = (() => {
  const reduceMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  const canHoverQuery = window.matchMedia("(hover: hover)");

  const query = (selector, root = document) => root.querySelector(selector);
  const queryAll = (selector, root = document) =>
    Array.from(root.querySelectorAll(selector));

  const dom = {
    header: query("[data-header]"),
    menuToggle: query("[data-menu-toggle]"),
    nav: query("[data-nav]"),
    navLinks: queryAll("[data-nav-link]"),
    heroMedia: query("[data-hero-media] img"),
    mediaFrames: queryAll("[data-media-frame]"),
    revealItems: queryAll("[data-reveal]"),
    productCards: queryAll("[data-product-card]"),
    saveButtons: queryAll("[data-save-scent]"),
    newsletterForm: query("[data-newsletter-form]"),
    newsletterFeedback: query("[data-newsletter-feedback]"),
    announcer: query("[data-announcer]"),
    sections: queryAll(".section-anchor[id]"),
  };

  const state = {
    reduceMotion: reduceMotionQuery.matches,
    scrollFrame: 0,
  };

  const announce = (message) => {
    if (!dom.announcer) return;
    dom.announcer.textContent = "";
    window.requestAnimationFrame(() => {
      dom.announcer.textContent = message;
    });
  };

  const setHeaderCompact = () => {
    if (!dom.header) return;
    dom.header.classList.toggle("is-compact", window.scrollY > 28);
  };

  const toggleMenu = (forceOpen) => {
    if (!dom.header || !dom.menuToggle) return;

    const shouldOpen =
      typeof forceOpen === "boolean"
        ? forceOpen
        : !dom.header.classList.contains("is-open");

    dom.header.classList.toggle("is-open", shouldOpen);
    dom.menuToggle.setAttribute("aria-expanded", String(shouldOpen));
  };

  const scheduleScrollWork = () => {
    if (state.scrollFrame) return;

    state.scrollFrame = window.requestAnimationFrame(() => {
      state.scrollFrame = 0;
      setHeaderCompact();
      updateHeroParallax();
    });
  };

  const updateHeroParallax = () => {
    if (state.reduceMotion || !dom.heroMedia) return;
    const offset = Math.min(window.scrollY * 0.055, 34);
    dom.heroMedia.style.transform = `scale(1.06) translate3d(0, ${offset}px, 0)`;
  };

  const setMediaLoaded = (frame) => {
    frame.classList.add("is-loaded");
    frame.classList.remove("is-loading");
  };

  const initHeader = () => {
    if (!dom.header || !dom.menuToggle || !dom.nav) return;

    dom.menuToggle.addEventListener("click", () => {
      toggleMenu();
    });

    dom.nav.addEventListener("click", (event) => {
      const target = event.target;
      if (!(target instanceof HTMLElement) || target.tagName !== "A") return;
      toggleMenu(false);
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") toggleMenu(false);
    });

    setHeaderCompact();
    window.addEventListener("scroll", scheduleScrollWork, { passive: true });
  };

  const initNavSpy = () => {
    if (!dom.sections.length || !dom.navLinks.length) return;

    const linkMap = new Map(
      dom.navLinks.map((link) => [link.getAttribute("href"), link])
    );

    const updateActiveLink = (id) => {
      dom.navLinks.forEach((link) => {
        const isActive = link.getAttribute("href") === `#${id}`;
        if (isActive) {
          link.setAttribute("aria-current", "location");
        } else {
          link.removeAttribute("aria-current");
        }
      });
    };

    const observer = new IntersectionObserver(
      (entries) => {
        const visibleEntries = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);

        if (!visibleEntries.length) return;

        const activeId = visibleEntries[0].target.id;
        if (!linkMap.has(`#${activeId}`)) return;
        updateActiveLink(activeId);
      },
      {
        threshold: [0.2, 0.45, 0.7],
        rootMargin: "-30% 0px -45% 0px",
      }
    );

    dom.sections.forEach((section) => observer.observe(section));
  };

  const initMediaFrames = () => {
    dom.mediaFrames.forEach((frame) => {
      const image = query("img", frame);
      if (!image) return;

      if (image.complete) {
        setMediaLoaded(frame);
        return;
      }

      image.addEventListener("load", () => setMediaLoaded(frame), { once: true });
      image.addEventListener("error", () => setMediaLoaded(frame), {
        once: true,
      });
    });
  };

  const initReveal = () => {
    if (state.reduceMotion || !("IntersectionObserver" in window)) {
      dom.revealItems.forEach((item) => item.classList.add("is-visible"));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        });
      },
      {
        threshold: 0.16,
        rootMargin: "0px 0px -40px 0px",
      }
    );

    dom.revealItems.forEach((item) => observer.observe(item));
  };

  const initProductSheen = () => {
    if (state.reduceMotion || !canHoverQuery.matches) return;

    dom.productCards.forEach((card) => {
      const handlePointerMove = (event) => {
        const bounds = card.getBoundingClientRect();
        const x = ((event.clientX - bounds.left) / bounds.width) * 100;
        const y = ((event.clientY - bounds.top) / bounds.height) * 100;

        card.style.setProperty("--pointer-x", `${x}%`);
        card.style.setProperty("--pointer-y", `${y}%`);
      };

      const resetSheen = () => {
        card.style.removeProperty("--pointer-x");
        card.style.removeProperty("--pointer-y");
      };

      card.addEventListener("pointermove", handlePointerMove);
      card.addEventListener("pointerleave", resetSheen);
    });
  };

  const initSaveButtons = () => {
    dom.saveButtons.forEach((button) => {
      button.addEventListener("click", () => {
        const isPressed = button.getAttribute("aria-pressed") === "true";
        const nextState = !isPressed;
        const productName = button.dataset.productName || "Scent";

        button.setAttribute("aria-pressed", String(nextState));
        button.textContent = nextState ? "Saved" : "Save scent";

        announce(
          nextState
            ? `${productName} saved to your ritual list.`
            : `${productName} removed from your ritual list.`
        );
      });
    });
  };

  const initNewsletterForm = () => {
    if (!dom.newsletterForm || !dom.newsletterFeedback) return;

    const input = query("input", dom.newsletterForm);
    const submitButton = query("[data-submit-label]", dom.newsletterForm);

    if (!input || !submitButton) return;

    const baseLabel = submitButton.textContent.trim();
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    const setFormState = (mode, message = "") => {
      dom.newsletterForm.setAttribute("aria-busy", String(mode === "loading"));
      submitButton.disabled = mode === "loading";
      dom.newsletterFeedback.textContent = message;
      dom.newsletterFeedback.classList.remove("is-error", "is-success");

      if (mode === "loading") {
        submitButton.textContent = "Joining...";
      } else if (mode === "success") {
        submitButton.textContent = "Joined";
        dom.newsletterFeedback.classList.add("is-success");
      } else {
        submitButton.textContent = baseLabel;
      }

      if (mode === "error") {
        dom.newsletterFeedback.classList.add("is-error");
      }
    };

    input.addEventListener("input", () => {
      if (input.getAttribute("aria-invalid") === "true") {
        input.removeAttribute("aria-invalid");
      }

      if (dom.newsletterFeedback.textContent) {
        setFormState("idle", "");
      }
    });

    dom.newsletterForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      const value = input.value.trim();

      if (!emailPattern.test(value)) {
        input.setAttribute("aria-invalid", "true");
        setFormState("error", "Please enter a valid email address.");
        input.focus();
        return;
      }

      input.removeAttribute("aria-invalid");
      setFormState("loading", "Adding you to the list...");

      await new Promise((resolve) => window.setTimeout(resolve, 800));

      dom.newsletterForm.reset();
      setFormState("success", "You’re on the list for quiet notes from Lumo.");
      announce("You joined the Lumo mailing list.");

      window.setTimeout(() => {
        setFormState("idle", "");
      }, 2200);
    });
  };

  const init = () => {
    initHeader();
    initNavSpy();
    initMediaFrames();
    initReveal();
    initProductSheen();
    initSaveButtons();
    initNewsletterForm();
    updateHeroParallax();
  };

  return { init };
})();

LumoApp.init();
