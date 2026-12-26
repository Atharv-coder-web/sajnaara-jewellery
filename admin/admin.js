(() => {
  const navButtons = [...document.querySelectorAll("[data-view]")];
  const views = [...document.querySelectorAll(".view")];
  const crumb = document.getElementById("crumbLabel");
  const sidebar = document.getElementById("sidebar");
  const labels = {overview:"Overview",products:"Products",orders:"Orders",inventory:"Inventory",staff:"Staff",settings:"Settings"};

  function showView(name) {
    if (!labels[name]) return;
    views.forEach(view => view.classList.toggle("active", view.id === "view-" + name));
    document.querySelectorAll(".nav-link").forEach(button => {
      const active = button.dataset.view === name;
      button.classList.toggle("active", active);
      if (active) button.setAttribute("aria-current", "page");
      else button.removeAttribute("aria-current");
    });
    crumb.textContent = labels[name];
    sidebar.classList.remove("open");
    window.scrollTo({top:0,behavior:"smooth"});
  }

  navButtons.forEach(button => button.addEventListener("click", () => showView(button.dataset.view)));
  document.getElementById("mobileMenu").addEventListener("click", () => {
    sidebar.classList.toggle("open");
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape") sidebar.classList.remove("open");
  });
  const date = new Intl.DateTimeFormat("en-IN", {weekday:"long",day:"numeric",month:"long",year:"numeric"});
  document.getElementById("todayLabel").textContent = date.format(new Date());
})();