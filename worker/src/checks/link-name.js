export default {
  id: "link-name",
  wcag: "2.4.4",
  level: "A",
  severity: "serious",
  title: "Chaque lien a un nom compréhensible",
  fix: 'Ajoutez un texte visible dans le lien, ou un aria-label (ex. <a href="/panier" aria-label="Voir le panier">).',
  async run(page) {
    return page.evaluate(() => {
      const a = window.__a11y;
      const out = [];
      for (const link of document.querySelectorAll("a[href]")) {
        if (link.getAttribute("aria-hidden") === "true") continue;
        if (!a.accessibleName(link)) {
          out.push({ selector: a.cssPath(link), html: a.snippet(link), message: "Lien sans nom accessible (vide pour un lecteur d'écran)." });
        }
      }
      return out;
    });
  },
};
