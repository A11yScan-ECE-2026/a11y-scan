
export const auditData = {
  site: "https://example.com",
  score: 76,
  totalPages: 2,

  issues: [
    {
      id: 1,
      title: "Image sans texte alternatif",
      criterion: "WCAG 1.1.1",
      level: "A",
      severity: "Critique",
      page: "/accueil",
      selector: "img.product-banner",
      html: '<img src="banner.jpg">',
      solution: "Ajouter un attribut alt descriptif."
    },

    {
      id: 2,
      title: "Contraste insuffisant",
      criterion: "WCAG 1.4.3",
      level: "AA",
      severity: "Moyenne",
      page: "/contact",
      selector: ".contact-description",
      html: '<p class="contact-description">Contact</p>',
      solution: "Améliorer le contraste du texte."
    },

    {
      id: 3,
      title: "Bouton sans nom accessible",
      criterion: "WCAG 4.1.2",
      level: "A",
      severity: "Critique",
      page: "/accueil",
      selector: "button.cart",
      html: "<button class='cart'></button>",
      solution: "Ajouter un nom accessible au bouton."
    }
  ]
};

