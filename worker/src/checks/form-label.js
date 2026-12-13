export default {
  id: "form-label",
  wcag: "3.3.2",
  level: "A",
  severity: "critical",
  title: "Chaque champ de formulaire a une étiquette",
  fix: 'Associez un <label for="id"> au champ, ou ajoutez un aria-label. Le placeholder seul ne suffit pas.',
  async run(page) {
    return page.evaluate(() => {
      const a = window.__a11y;
      const skip = new Set(["hidden", "submit", "button", "reset", "image"]);
      const out = [];
      for (const el of document.querySelectorAll("input, select, textarea")) {
        if (el.tagName === "INPUT" && skip.has((el.type || "").toLowerCase())) continue;
        const hasLabel = el.labels && [...el.labels].some((l) => l.textContent.trim());
        const hasAria =
          (el.getAttribute("aria-label") || "").trim() ||
          el.getAttribute("aria-labelledby") ||
          (el.getAttribute("title") || "").trim();
        if (!hasLabel && !hasAria) {
          out.push({ selector: a.cssPath(el), html: a.snippet(el), message: "Champ de formulaire sans étiquette associée." });
        }
      }
      return out;
    });
  },
};
