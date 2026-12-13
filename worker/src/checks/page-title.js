export default {
  id: "page-title",
  wcag: "2.4.2",
  level: "A",
  severity: "serious",
  title: "La page a un titre",
  fix: "Ajoutez un <title> unique et descriptif dans <head> (ex. <title>Recette de crêpes - MonSite</title>).",
  async run(page) {
    return page.evaluate(() => {
      if (document.title.trim()) return [];
      const t = document.querySelector("head > title");
      return [{ selector: "html", html: t ? t.outerHTML : "(aucune balise <title>)", message: "Titre de page absent ou vide." }];
    });
  },
};
