(function () {
  var headerInner = document.querySelector(".header-inner");
  if (headerInner && !headerInner.querySelector("[data-sticky-search]")) {
    var lang = (document.documentElement.lang || "es").slice(0, 2);
    var labels = {es: "Buscar un producto", en: "Search a product", fr: "Rechercher un produit", ar: "ابحث عن منتج"};
    var home = document.querySelector(".logo") ? document.querySelector(".logo").getAttribute("href") || "./" : "./";
    var form = document.createElement("form");
    form.className = "sticky-search";
    form.setAttribute("data-sticky-search", "");
    form.setAttribute("role", "search");
    form.action = home;
    var label = document.createElement("label");
    label.className = "visually-hidden";
    label.setAttribute("for", "sticky-q");
    label.textContent = labels[lang] || labels.es;
    var field = document.createElement("input");
    field.id = "sticky-q";
    field.setAttribute("data-sticky-q", "");
    field.type = "search";
    field.name = "q";
    field.maxLength = 100;
    field.placeholder = labels[lang] || labels.es;
    form.append(label, field);
    var toggle = headerInner.querySelector("[data-nav-toggle]");
    headerInner.insertBefore(form, toggle || null);
  }
})();

(function () {
  var header = document.querySelector(".site-header");
  var search = document.querySelector("[data-sticky-search]");
  if (!header || !search || header.querySelector("[data-search-toggle]")) return;
  var button = document.createElement("button");
  button.type = "button";
  button.className = "header-search-toggle";
  button.setAttribute("data-search-toggle", "");
  button.setAttribute("aria-label", document.documentElement.lang === "ar" ? "بحث" : document.documentElement.lang === "fr" ? "Rechercher" : document.documentElement.lang === "en" ? "Search" : "Buscar");
  button.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="6.5"></circle><path d="M16 16l4.2 4.2" stroke-linecap="round"></path></svg>';
  var actions = header.querySelector(".header-actions") || header.querySelector("[data-nav-toggle]");
  actions?.parentElement?.insertBefore(button, actions);
  button.addEventListener("click", function () {
    var open = !header.classList.contains("search-open");
    header.classList.toggle("search-open", open);
    if (open) search.querySelector("input")?.focus();
  });
})();

(function () {
  var button = document.querySelector("[data-nav-toggle]");
  var header = document.querySelector(".site-header");
  if (!button || !header) return;

  function setOpen(open) {
    button.setAttribute("aria-expanded", open ? "true" : "false");
    header.classList.toggle("is-open", open);
    var label = button.getAttribute(open ? "data-label-close" : "data-label-open");
    if (label) button.setAttribute("aria-label", label);
  }

  button.addEventListener("click", function () {
    setOpen(button.getAttribute("aria-expanded") !== "true");
  });

  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && header.classList.contains("is-open")) {
      setOpen(false);
      button.focus();
    }
  });
})();
