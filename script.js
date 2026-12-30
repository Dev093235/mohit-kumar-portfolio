(() => {
  const menu = document.querySelector(".menu");
  const nav = document.querySelector("#primary-nav");
  if (!menu || !nav) return;

  const closeMenu = () => {
    menu.setAttribute("aria-expanded", "false");
    menu.setAttribute("aria-label", "Open navigation");
    nav.classList.remove("open");
  };

  menu.addEventListener("click", () => {
    const isOpen = menu.getAttribute("aria-expanded") === "true";
    menu.setAttribute("aria-expanded", String(!isOpen));
    menu.setAttribute("aria-label", isOpen ? "Open navigation" : "Close navigation");
    nav.classList.toggle("open", !isOpen);
  });

  nav.querySelectorAll('a[href^="#"]').forEach((link) => {
    link.addEventListener("click", closeMenu);
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      closeMenu();
      menu.focus();
    }
  });

  document.addEventListener("click", (event) => {
    if (nav.classList.contains("open") &&
        !nav.contains(event.target) &&
        !menu.contains(event.target)) {
      closeMenu();
    }
  });
})();