(() => {
  try {
    const root = document.documentElement;
    const read = (key, fallback) => {
      const value = localStorage.getItem(`ay:${key}`);
      return value ? JSON.parse(value) : fallback;
    };
    const theme = read("theme", "dark");
    const language = read("lang", "en");
    root.dataset.theme = theme;
    root.lang = language;
    root.dir = language === "fa" ? "rtl" : "ltr";
  } catch {
    // The app can still initialize with its HTML defaults when storage is unavailable.
  }
})();
