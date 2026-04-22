const header = document.querySelector("[data-header]");
const menuToggle = document.querySelector("[data-menu-toggle]");
const nav = document.querySelector("[data-nav]");
const heroMedia = document.querySelector("[data-hero-media] img");
const revealItems = document.querySelectorAll("[data-reveal]");
const newsletterForm = document.querySelector("[data-newsletter-form]");
const newsletterFeedback = document.querySelector("[data-newsletter-feedback]");

if (menuToggle && header && nav) {
  menuToggle.addEventListener("click", () => {
    const isOpen = header.classList.toggle("is-open");
    menuToggle.setAttribute("aria-expanded", String(isOpen));
  });

  nav.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => {
      header.classList.remove("is-open");
      menuToggle.setAttribute("aria-expanded", "false");
    });
  });
}

const updateHeaderState = () => {
  if (!header) return;
  header.classList.toggle("is-compact", window.scrollY > 24);
};

updateHeaderState();
window.addEventListener("scroll", updateHeaderState, { passive: true });

const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

if (!prefersReducedMotion.matches && heroMedia) {
  const updateParallax = () => {
    const offset = Math.min(window.scrollY * 0.08, 40);
    heroMedia.style.transform = `scale(1.06) translateY(${offset}px)`;
  };

  updateParallax();
  window.addEventListener("scroll", updateParallax, { passive: true });
}

if (!prefersReducedMotion.matches && "IntersectionObserver" in window) {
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

  revealItems.forEach((item) => observer.observe(item));
} else {
  revealItems.forEach((item) => item.classList.add("is-visible"));
}

if (newsletterForm && newsletterFeedback) {
  newsletterForm.addEventListener("submit", (event) => {
    event.preventDefault();
    newsletterFeedback.textContent = "You’re on the list for quiet notes from Lumo.";
    newsletterForm.reset();
  });
}
