export default {
  id: "html-lang",
  wcag: "3.1.1",
  level: "A",
  severity: "serious",
  title: "La langue de la page est définie",
  fix: 'Ajoutez la langue sur la balise racine : <html lang="fr">.',
  async run(page) {
    return page.evaluate(() => {
      const el = document.documentElement;
      const lang = (el.getAttribute("lang") || "").trim();
      const html = "<html" + [...el.attributes].map((x) => ` ${x.name}="${x.value}"`).join("") + ">";
      if (!lang) return [{ selector: "html", html, message: "Attribut lang absent ou vide sur <html>." }];
      if (!/^[a-z]{2,3}(-[A-Za-z0-9]+)*$/.test(lang)) {
        return [{ selector: "html", html, message: `Code de langue invalide : "${lang}".` }];
      }
      return [];
    });
  },
};
