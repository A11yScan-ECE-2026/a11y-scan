export default {
  id: "image-alt",
  wcag: "1.1.1",
  level: "A",
  severity: "critical",
  title: "Les images informatives ont un texte alternatif",
  fix: 'Ajoutez un attribut alt décrivant l\'image (ex. alt="Étape 2 : pétrir la pâte"). Si l\'image est purement décorative, utilisez alt="".',
  async run(page) {
    return page.evaluate(() => {
      const a = window.__a11y;
      const out = [];
      for (const img of document.querySelectorAll("img")) {
        const role = img.getAttribute("role");
        if (role === "presentation" || role === "none") continue;
        if (img.getAttribute("aria-hidden") === "true") continue;
        const hasAria = img.getAttribute("aria-label") || img.getAttribute("aria-labelledby");
        if (!img.hasAttribute("alt") && !hasAria) {
          out.push({ selector: a.cssPath(img), html: a.snippet(img), message: "Image sans attribut alt." });
        } else if (/\.(jpe?g|png|gif|webp|svg)$/i.test((img.getAttribute("alt") || "").trim())) {
          out.push({ selector: a.cssPath(img), html: a.snippet(img), message: "Le texte alternatif ressemble à un nom de fichier." });
        }
      }
      return out;
    });
  },
};
