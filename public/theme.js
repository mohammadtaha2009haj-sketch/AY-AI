(function () {
  try {
    var theme = localStorage.getItem("ay-theme");
    var lang = localStorage.getItem("ay-lang") || "fa";
    if (theme !== "light" && theme !== "dark") theme = "dark";
    document.documentElement.dataset.theme = theme;
    document.documentElement.lang = lang === "en" ? "en" : "fa";
    document.documentElement.dir = lang === "en" ? "ltr" : "rtl";
    document.documentElement.style.colorScheme = theme;
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", theme === "light" ? "#f4f7fb" : "#04060a");
  } catch (_) {}
})();
