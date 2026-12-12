import { auditData } from "./data/auditData";
import { useMemo, useState } from "react";
import {
  ShieldCheck, LayoutDashboard, FileText, History,
  Settings, Bell, Search, Download, AlertTriangle,
  CheckCircle, XCircle, Globe, TrendingUp, Filter,
  ChevronRight, ExternalLink, Eye, Menu
} from "lucide-react";

import {
  ResponsiveContainer, LineChart, Line, XAxis,
  YAxis, Tooltip, CartesianGrid, BarChart, Bar
} from "recharts";

import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import "./App.css";

// DONNÉES DE DÉMONSTRATION
// Elles seront remplacées par les données réelles de l'API.
const audits = [
  { date: "08 déc.", score: 61 },
  { date: "09 déc.", score: 65 },
  { date: "10 déc.", score: 68 },
  { date: "11 déc.", score: 70 },
  { date: "12 déc.", score: 76 },
];

const pageScores = [
  { page: "Accueil", score: 82 },
  { page: "Produits", score: 68 },
  { page: "Contact", score: 75 },
  { page: "Panier", score: 79 },
];

const initialIssues = [
  {
    id: 1,
    title: "Image sans texte alternatif",
    criterion: "WCAG 1.1.1",
    level: "A",
    severity: "Critique",
    page: "/accueil",
    selector: "img.product-banner",
    html: '<img src="banner.jpg">',
    solution: "Ajouter un attribut alt décrivant le contenu de l'image.",
  },
  {
    id: 2,
    title: "Contraste insuffisant",
    criterion: "WCAG 1.4.3",
    level: "AA",
    severity: "Moyenne",
    page: "/contact",
    selector: ".contact-description",
    html: '<p class="contact-description">Contactez-nous</p>',
    solution: "Augmenter le contraste entre la couleur du texte et son arrière-plan.",
  },
  {
    id: 3,
    title: "Bouton sans nom accessible",
    criterion: "WCAG 4.1.2",
    level: "A",
    severity: "Critique",
    page: "/panier",
    selector: "button.cart-action",
    html: '<button class="cart-action"><svg></svg></button>',
    solution: "Ajouter un nom accessible avec aria-label ou un texte visible.",
  },
  {
    id: 4,
    title: "Titre de page manquant",
    criterion: "WCAG 2.4.2",
    level: "A",
    severity: "Moyenne",
    page: "/produits",
    selector: "head > title",
    html: "<title></title>",
    solution: "Ajouter un titre de page descriptif et unique.",
  },
  {
    id: 5,
    title: "Lien non explicite",
    criterion: "WCAG 2.4.4",
    level: "A",
    severity: "Faible",
    page: "/contact",
    selector: "a.more-link",
    html: '<a href="/details">Cliquez ici</a>',
    solution: "Utiliser un texte qui décrit clairement la destination du lien.",
  },
];

const severityClass = {
  Critique: "critical",
  Moyenne: "medium",
  Faible: "low",
};

function App() {
const issues = auditData.issues;

const totalIssues = issues.length;

const criticalCount = issues.filter(
  (issue) => issue.severity === "Critique"
).length;

const mediumCount = issues.filter(
  (issue) => issue.severity === "Moyenne"
).length;

const lowCount = issues.filter(
  (issue) => issue.severity === "Faible"
).length;

const totalPages = new Set(
  issues.map((issue) => issue.page)
).size;




  const [severity, setSeverity] = useState("Tous");
  const [criterion, setCriterion] = useState("Tous");
  const [search, setSearch] = useState("");
  const [selectedIssue, setSelectedIssue] = useState(initialIssues[0]);
  const [activePage, setActivePage] = useState("dashboard");

  const filteredIssues = useMemo(() => {
    return issues.filter((issue) => {
      const matchesSeverity =
        severity === "Tous" || issue.severity === severity;

      const matchesCriterion =
        criterion === "Tous" || issue.criterion === criterion;

      const term = search.toLowerCase();

      const matchesSearch =
        issue.title.toLowerCase().includes(term) ||
        issue.page.toLowerCase().includes(term) ||
        issue.selector.toLowerCase().includes(term);

      return matchesSeverity && matchesCriterion && matchesSearch;
    });
  }, [issues, severity, criterion, search]);

  
function exportPDF() {
  const doc = new jsPDF();
  const today = new Date().toLocaleDateString("fr-FR");

  // Informations provenant des données de l'audit
  const site = auditData.site || "Site non renseigné";
  const score = auditData.score ?? 0;

  const total = issues.length;
  const critical = issues.filter(
    (i) => i.severity === "Critique"
  ).length;
  const medium = issues.filter(
    (i) => i.severity === "Moyenne"
  ).length;
  const low = issues.filter(
    (i) => i.severity === "Faible"
  ).length;

  const pages = new Set(issues.map((i) => i.page)).size;

  const navy = [20, 31, 55];
  const blue = [65, 91, 170];
  const grey = [100, 110, 125];

  doc.setProperties({
    title: "Rapport d'accessibilité - A11y Scan",
    subject: `Audit du site ${site}`,
    author: "A11y Scan",
    creator: "A11y Scan"
  });

  // Petite fonction pour afficher un titre
  function sectionTitle(title, y) {
    doc.setTextColor(...navy);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(17);
    doc.text(title, 15, y);

    doc.setDrawColor(...blue);
    doc.setLineWidth(0.8);
    doc.line(15, y + 4, 195, y + 4);
  }

  // PAGE 1 : COUVERTURE
  doc.setFillColor(...navy);
  doc.rect(0, 0, 210, 297, "F");

  doc.setFillColor(...blue);
  doc.roundedRect(15, 25, 180, 90, 5, 5, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(30);
  doc.text("A11y Scan", 25, 52);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(16);
  doc.text("Rapport d'accessibilite web", 25, 68);

  doc.setFontSize(11);
  doc.text("Evaluation selon les criteres WCAG 2.2", 25, 82);

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(12);
  doc.text("SITE ANALYSE", 20, 145);

  doc.setFontSize(17);
  const siteLines = doc.splitTextToSize(site, 170);
  doc.text(siteLines, 20, 158);

  doc.setFontSize(12);
  doc.text(`Date de l'audit : ${today}`, 20, 190);
  doc.text(`Score global : ${score}/100`, 20, 202);
  doc.text(`Nombre de problemes : ${total}`, 20, 214);
  doc.text(`Pages concernees : ${pages}`, 20, 226);

  doc.setDrawColor(255, 255, 255);
  doc.line(20, 255, 190, 255);

  doc.setFontSize(10);
  doc.text("A11y Scan - Analyse et amelioration de l'accessibilite", 20, 267);

  // PAGE 2 : RESUME EXECUTIF
  doc.addPage();

  sectionTitle("1. Resume executif", 22);

  doc.setTextColor(...grey);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.text(`Site : ${site}`, 15, 38);
  doc.text(`Date : ${today}`, 15, 45);

  // Carte du score
  doc.setFillColor(239, 243, 250);
  doc.roundedRect(15, 58, 180, 37, 3, 3, "F");

  doc.setTextColor(...navy);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text("Score global d'accessibilite", 23, 72);

  doc.setFontSize(23);
  doc.text(`${score}/100`, 23, 86);

  // Barre de progression
  doc.setFillColor(215, 220, 230);
  doc.roundedRect(100, 76, 80, 6, 2, 2, "F");

  doc.setFillColor(...blue);
  doc.roundedRect(
    100,
    76,
    80 * Math.max(0, Math.min(100, score)) / 100,
    6,
    2,
    2,
    "F"
  );

  // Statistiques
  const cards = [
    { label: "Total", value: total, color: [65, 91, 170] },
    { label: "Critiques", value: critical, color: [190, 55, 55] },
    { label: "Moyennes", value: medium, color: [220, 145, 35] },
    { label: "Faibles", value: low, color: [45, 145, 100] }
  ];

  cards.forEach((card, index) => {
    const x = 15 + index * 46;
    doc.setFillColor(245, 246, 249);
    doc.roundedRect(x, 108, 41, 30, 2, 2, "F");

    doc.setTextColor(...card.color);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(17);
    doc.text(String(card.value), x + 5, 121);

    doc.setTextColor(...grey);
    doc.setFontSize(8);
    doc.text(card.label, x + 5, 131);
  });

  sectionTitle("2. Repartition des anomalies", 157);

  const distribution = [
    { label: "Critiques", value: critical, color: [190, 55, 55] },
    { label: "Moyennes", value: medium, color: [220, 145, 35] },
    { label: "Faibles", value: low, color: [45, 145, 100] }
  ];

  distribution.forEach((item, index) => {
    const y = 175 + index * 19;

    doc.setTextColor(...navy);
    doc.setFontSize(10);
    doc.text(item.label, 15, y);

    doc.setFillColor(230, 233, 239);
    doc.roundedRect(65, y - 5, 105, 5, 2, 2, "F");

    if (total > 0) {
      doc.setFillColor(...item.color);
      doc.roundedRect(
        65,
        y - 5,
        105 * item.value / total,
        5,
        2,
        2,
        "F"
      );
    }

    doc.text(`${item.value}`, 178, y);
  });

  // PAGE 3 : TABLEAU DES ANOMALIES
  doc.addPage();

  sectionTitle("3. Tableau des anomalies", 22);

  autoTable(doc, {
    startY: 33,
    head: [[
      "Anomalie",
      "Critere WCAG",
      "Gravite",
      "Page"
    ]],
    body: issues.map((issue) => [
      issue.title,
      `${issue.criterion} (${issue.level})`,
      issue.severity,
      issue.page
    ]),
    theme: "grid",
    styles: {
      font: "helvetica",
      fontSize: 8,
      cellPadding: 3,
      overflow: "linebreak"
    },
    headStyles: {
      fillColor: navy,
      textColor: [255, 255, 255],
      fontStyle: "bold"
    },
    alternateRowStyles: {
      fillColor: [245, 247, 250]
    },
    columnStyles: {
      0: { cellWidth: 65 },
      1: { cellWidth: 38 },
      2: { cellWidth: 30 },
      3: { cellWidth: 45 }
    },
    didParseCell(data) {
      if (data.section === "body" && data.column.index === 2) {
        const severity = data.cell.raw;

        if (severity === "Critique") {
          data.cell.styles.textColor = [190, 55, 55];
        } else if (severity === "Moyenne") {
          data.cell.styles.textColor = [190, 120, 25];
        } else {
          data.cell.styles.textColor = [35, 130, 85];
        }
      }
    },
    margin: { left: 15, right: 15 }
  });

  // PAGES SUIVANTES : DETAIL DE CHAQUE ANOMALIE
  doc.addPage();

  sectionTitle("4. Analyse detaillee des anomalies", 22);

  let y = 35;

  issues.forEach((issue, index) => {
    const details = [
      ["Critere WCAG", `${issue.criterion} - Niveau ${issue.level}`],
      ["Gravite", issue.severity],
      ["Page concernee", issue.page],
      ["Selecteur CSS", issue.selector],
      ["Extrait HTML", issue.html],
      ["Correction recommandee", issue.solution]
    ];

    const estimatedHeight = 65;

    if (y + estimatedHeight > 275) {
      doc.addPage();
      y = 22;
    }

    doc.setFillColor(239, 243, 250);
    doc.roundedRect(15, y, 180, 9, 2, 2, "F");

    doc.setTextColor(...navy);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.text(
      `Anomalie ${index + 1} : ${issue.title}`,
      19,
      y + 6
    );

    autoTable(doc, {
      startY: y + 12,
      head: [["Information", "Detail"]],
      body: details,
      theme: "grid",
      styles: {
        fontSize: 8,
        cellPadding: 3,
        overflow: "linebreak"
      },
      headStyles: {
        fillColor: navy
      },
      columnStyles: {
        0: { cellWidth: 48, fontStyle: "bold" },
        1: { cellWidth: 122 }
      },
      margin: { left: 15, right: 15 }
    });

    y = doc.lastAutoTable.finalY + 12;
  });

  // DERNIERE PAGE : PLAN D'ACTION
  doc.addPage();

  sectionTitle("5. Plan d'action recommande", 22);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(...navy);

  const actionLines = [
    `1. Corriger en priorite les ${critical} anomalie(s) critique(s).`,
    `2. Traiter les ${medium} anomalie(s) de gravite moyenne.`,
    `3. Ameliorer les ${low} anomalie(s) de faible gravite.`,
    "4. Relancer un audit apres les corrections.",
    "5. Comparer les nouveaux resultats avec cet audit."
  ];

  let actionY = 43;

  actionLines.forEach((line) => {
    const lines = doc.splitTextToSize(line, 175);
    doc.text(lines, 18, actionY);
    actionY += lines.length * 6 + 8;
  });

  doc.setFillColor(239, 243, 250);
  doc.roundedRect(15, 105, 180, 38, 3, 3, "F");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text("Conclusion", 22, 119);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);

  const conclusion = doc.splitTextToSize(
    "Ce rapport presente les anomalies fournies par le moteur d'analyse A11y Scan. Les corrections recommandees doivent etre appliquees puis verifiees lors d'un nouvel audit.",
    165
  );

  doc.text(conclusion, 22, 129);

  // Pied de page et numerotation
  const pageCount = doc.internal.getNumberOfPages();

  for (let page = 2; page <= pageCount; page++) {
    doc.setPage(page);

    doc.setDrawColor(220, 225, 233);
    doc.line(15, 284, 195, 284);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...grey);

    doc.text("A11y Scan - Rapport d'accessibilite", 15, 290);
    doc.text(
      `Page ${page} / ${pageCount}`,
      195,
      290,
      { align: "right" }
    );
  }

  doc.save("A11y-Scan-Rapport-Professionnel.pdf");
}


  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-logo">
            <ShieldCheck size={25} />
          </div>
          <div>
            <h2>A11y Scan</h2>
            <span>Web Accessibility</span>
          </div>
        </div>

        <p className="nav-label">ESPACE DE TRAVAIL</p>

        <nav className="navigation">
          <button
            className={`nav-link ${activePage === "dashboard" ? "active" : ""}`}
            onClick={() => setActivePage("dashboard")}
          >
            <LayoutDashboard size={19} />
            Tableau de bord
          </button>

          <button
            className={`nav-link ${activePage === "issues" ? "active" : ""}`}
            onClick={() => setActivePage("issues")}
          >
            <AlertTriangle size={19} />
            Anomalies
          </button>

          <button
            className={`nav-link ${activePage === "history" ? "active" : ""}`}
            onClick={() => setActivePage("history")}
          >
            <History size={19} />
            Historique
          </button>

          <button
            className={`nav-link ${activePage === "reports" ? "active" : ""}`}
            onClick={() => setActivePage("reports")}
          >
            <FileText size={19} />
            Rapports
          </button>
        </nav>

        <div className="sidebar-bottom">
          <button className="nav-link">
            <Settings size={19} />
            Paramètres
          </button>

          <div className="profile">
            <div className="avatar">Y</div>
            <div>
              <strong>Yacine</strong>
              <span>Équipe projet</span>
            </div>
          </div>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div>
            <span className="breadcrumb">A11y Scan / Analyse</span>
            <h1>Centre de résultats</h1>
          </div>

          <div className="top-actions">
            <span className="demo-label">MODE DÉMONSTRATION</span>
            <button className="icon-button" aria-label="Notifications">
              <Bell size={19} />
            </button>
            <div className="avatar">Y</div>
          </div>
        </header>

        <section className="welcome">
          <div>
            <h2>Vue d'ensemble</h2>
            <p>
              Suivez les performances d'accessibilité de votre site web.
            </p>
          </div>

          <button className="primary-button" onClick={exportPDF}>
            <Download size={18} />
            Exporter le rapport PDF
          </button>
        </section>

        <section className="website-card">
          <div className="website-icon">
            <Globe size={23} />
          </div>

          <div className="website-info">
            <span>Projet analysé</span>
            <strong>Example Store</strong>
            <small>https://www.example.com</small>
          </div>

          <div className="audit-status">
            <CheckCircle size={16} />
            Audit terminé
          </div>

          <button className="external-button" aria-label="Ouvrir le site">
            <ExternalLink size={18} />
          </button>
        </section>

        {activePage === "dashboard" && (
          <>
            <section className="metrics-grid">
              <article className="metric-card score-metric">
                <div className="metric-top">
                  <span>Score global</span>
                  <ShieldCheck size={20} />
                </div>
                <div className="metric-value">
                  76<span>/100</span>
                </div>
                <div className="score-progress">
                  <div style={{ width: "76%" }} />
                </div>
                <small>Score de démonstration</small>
              </article>

              <article className="metric-card">
                <div className="metric-top">
                  <span>Anomalies détectées</span>
                  <AlertTriangle size={20} />
                </div>
                <div className="metric-value">12</div>
                <small>Sur les pages analysées</small>
              </article>

              <article className="metric-card">
                <div className="metric-top">
                  <span>Erreurs critiques</span>
                  <XCircle size={20} />
                </div>
                <div className="metric-value red-text">5</div>
                <small>Priorité de correction</small>
              </article>

              <article className="metric-card">
                <div className="metric-top">
                  <span>Pages analysées</span>
                  <CheckCircle size={20} />
                </div>
                <div className="metric-value">4</div>
                <small>Dans ce projet</small>
              </article>
            </section>

            <section className="analytics-grid">
              <article className="panel">
                <div className="panel-heading">
                  <div>
                    <h3>Évolution du score</h3>
                    <p>Progression des derniers audits</p>
                  </div>
                  <TrendingUp className="green-text" size={21} />
                </div>

                <div className="chart-area">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={audits}>
                      <CartesianGrid
                        strokeDasharray="3 3"
                        vertical={false}
                      />
                      <XAxis dataKey="date" />
                      <YAxis domain={[0, 100]} />
                      <Tooltip />
                      <Line
                        type="monotone"
                        dataKey="score"
                        stroke="#4f46e5"
                        strokeWidth={3}
                        dot={{ r: 4 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </article>

              <article className="panel">
                <div className="panel-heading">
                  <div>
                    <h3>Score par page</h3>
                    <p>Comparaison des pages</p>
                  </div>
                </div>

                <div className="chart-area">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={pageScores}>
                      <CartesianGrid
                        strokeDasharray="3 3"
                        vertical={false}
                      />
                      <XAxis dataKey="page" />
                      <YAxis domain={[0, 100]} />
                      <Tooltip />
                      <Bar
                        dataKey="score"
                        fill="#4f46e5"
                        radius={[5, 5, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </article>
            </section>
          </>
        )}

        {activePage === "issues" && (
          <section className="panel page-section">
            <h2>Analyse des anomalies</h2>
            <p>Consultez les problèmes détectés et leurs corrections.</p>
          </section>
        )}

        {activePage === "history" && (
          <section className="panel page-section">
            <h2>Historique des audits</h2>
            <p>Évolution des scores au fil des analyses.</p>
            {audits.map((audit) => (
              <div className="history-row" key={audit.date}>
                <span>Audit du {audit.date}</span>
                <strong>{audit.score}/100</strong>
              </div>
            ))}
          </section>
        )}

        {activePage === "reports" && (
          <section className="panel page-section">
            <h2>Rapports</h2>
            <p>Téléchargez le rapport de démonstration.</p>
            <button className="primary-button" onClick={exportPDF}>
              <Download size={18} />
              Télécharger PDF
            </button>
          </section>
        )}

        <section className="panel issues-panel" id="issues">
          <div className="panel-heading">
            <div>
              <h3>Anomalies détectées</h3>
              <p>Critères WCAG et recommandations de correction</p>
            </div>
            <span className="count-badge">{filteredIssues.length} résultats</span>
          </div>

          <div className="filter-toolbar">
            <div className="search-field">
              <Search size={18} />
              <input
                aria-label="Rechercher une anomalie"
                placeholder="Rechercher une anomalie..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <select
              aria-label="Filtrer par gravité"
              value={severity}
              onChange={(e) => setSeverity(e.target.value)}
            >
              <option value="Tous">Toutes les gravités</option>
              <option value="Critique">Critique</option>
              <option value="Moyenne">Moyenne</option>
              <option value="Faible">Faible</option>
            </select>

            <select
              aria-label="Filtrer par critère WCAG"
              value={criterion}
              onChange={(e) => setCriterion(e.target.value)}
            >
              <option value="Tous">Tous les critères</option>
              {[...new Set(issues.map((issue) => issue.criterion))].map((item) => (
                <option key={item} value={item}>{item}</option>
              ))}
            </select>
          </div>

          <div className="table-scroll">
            <table className="issues-table">
              <thead>
                <tr>
                  <th>Anomalie</th>
                  <th>Critère WCAG</th>
                  <th>Gravité</th>
                  <th>Page</th>
                  <th>Détails</th>
                </tr>
              </thead>
              <tbody>
                {filteredIssues.map((issue) => (
                  <tr key={issue.id}>
                    <td className="issue-name">{issue.title}</td>
                    <td>{issue.criterion} ({issue.level})</td>
                    <td>
                      <span className={`severity ${severityClass[issue.severity]}`}>
                        {issue.severity}
                      </span>
                    </td>
                    <td>{issue.page}</td>
                    <td>
                      <button
                        className="detail-button"
                        onClick={() => setSelectedIssue(issue)}
                      >
                        <Eye size={16} /> Voir
                      </button>
                    </td>
                  </tr>
                ))}
                {filteredIssues.length === 0 && (
                  <tr>
                    <td colSpan="5" className="empty-row">
                      Aucune anomalie trouvée.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        {selectedIssue && (
          <section className="panel detail-panel">
            <div className="panel-heading">
              <div>
                <span className="detail-kicker">DÉTAIL DE L'ANOMALIE</span>
                <h3>{selectedIssue.title}</h3>
                <p>{selectedIssue.criterion} — Niveau {selectedIssue.level}</p>
              </div>
              <span className={`severity ${severityClass[selectedIssue.severity]}`}>
                {selectedIssue.severity}
              </span>
            </div>

            <div className="detail-grid">
              <div>
                <span className="detail-label">Page concernée</span>
                <strong>{selectedIssue.page}</strong>
              </div>
              <div>
                <span className="detail-label">Sélecteur CSS</span>
                <code>{selectedIssue.selector}</code>
              </div>
            </div>

            <div className="code-preview">
              <span className="detail-label">Extrait HTML</span>
              <pre>{selectedIssue.html}</pre>
            </div>

            <div className="solution-box">
              <CheckCircle size={19} />
              <div>
                <strong>Correction recommandée</strong>
                <p>{selectedIssue.solution}</p>
              </div>
            </div>
          </section>
        )}

        <footer className="footer">
          A11y Scan © 2026 · Plateforme d'audit d'accessibilité
        </footer>
      </main>
    </div>
  );
}

export default App;
