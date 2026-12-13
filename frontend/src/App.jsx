import { useEffect, useRef, useMemo, useState } from "react";
import {
  ShieldCheck, LayoutDashboard, FileText, History,
  Settings, Search, Download, AlertTriangle,
  CheckCircle, XCircle, Globe, TrendingUp,
  Eye
} from "lucide-react";

import {
  ResponsiveContainer, LineChart, Line, XAxis,
  YAxis, Tooltip, CartesianGrid, BarChart, Bar
} from "recharts";

import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import "./App.css";

const impacts = {
  "1.1.1":"Sans alternative, une personne aveugle peut manquer le contenu de l’image.",
  "1.2.2":"Sans sous-titres, une personne sourde risque de perdre le dialogue.",
  "1.3.1":"Des zones principales multiples peuvent gêner le repérage au lecteur d’écran.",
  "1.4.3":"Le texte peu contrasté peut être illisible pour une personne malvoyante.",
  "2.4.2":"Un titre absent rend difficile la distinction entre onglets.",
  "2.4.4":"Un lien sans nom empêche de choisir sa destination au lecteur d’écran.",
  "2.4.6":"Un titre vide gêne la navigation de rubrique en rubrique.",
  "2.4.7":"Sans repère visible, une personne au clavier peut perdre sa position.",
  "2.5.8":"Des cibles trop proches augmentent les erreurs de sélection en cas de difficulté motrice.",
  "3.1.1":"Une langue incorrecte peut fausser la prononciation de la synthèse vocale.",
  "3.3.2":"Sans libellé, il est difficile de savoir quelle information saisir.",
  "4.1.2":"Un nom ou un état mal restitué peut empêcher de comprendre une commande."
};
const severityClass = {
  Critique: "critical",
  Moyenne: "medium",
  Faible: "low",
};

function App() {
const [account, setAccount] = useState(null);
const [record, setRecord] = useState(null);
const selected = useRef(null);
const [project,setProject] = useState("");
const [jobs,setJobs] = useState({});
const [busy, setBusy] = useState(false);
const [message, setMessage] = useState("");
const [selectedIssue, setSelectedIssue] = useState(null);

useEffect(() => {
  const controller = new AbortController();
  fetch("/api/me", { signal: controller.signal }).then(async response => {
    if (!response.ok) throw new Error(response.status === 401 ? "Connectez-vous depuis l’espace compte." : "Compte indisponible.");
    const profile=await response.json();
    if(controller.signal.aborted) return;
    setAccount(profile);
    setProject(String(profile.projects[0]?.id ?? ""));
    for(const job of profile.pending ?? []) {
      selected.current = job.auditId;
      follow("/api/audits/"+job.auditId,job.auditId);
    }
    const requested=new URLSearchParams(location.search).get("audit");
    if(requested && /^\d+$/.test(requested)) await reopen(requested);
  }).catch(error => {
    if (error.name !== "AbortError") setMessage(error.message);
  });
  return () => controller.abort();
}, []);

function displayAudit(audit) {
  setRecord(audit);
  setSelectedIssue(null);
  setSeverity("Tous");
  setCriterion("Tous");
  setSearch("");
  setActivePage("dashboard");
}

async function reopen(id) {
  setBusy(true);
  setMessage("");
  try {
    const response = await fetch("/api/audits/" + id, { cache: "no-store" });
    if (!response.ok) throw new Error("Impossible de charger le rapport.");
    const audit = await response.json();
    if (!audit.result) throw new Error("Seul le score de cet ancien audit est disponible.");
    setProject(String(audit.projectId));
    selected.current = audit.auditId;
    displayAudit(audit);
    window.scrollTo(0, 0);
  } catch (error) {
    setMessage(error.message);
  } finally {
    setBusy(false);
  }
}

async function launch(event) {
  event.preventDefault();
  const data = new FormData(event.currentTarget);
  setBusy(true);
  setMessage("");
  const input = event.currentTarget.elements.url;
  try {
    const response = await fetch("/api/audits", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ project: Number(data.get("project")), url: data.get("url") }),
    });
    if (response.status !== 202) {
      const details = await response.json().catch(() => null);
      throw new Error(details?.error || (response.status === 429 ? "Quota d’audits atteint." : "Audit refusé (" + response.status + ")."));
    }
    const location = response.headers.get("Location");
    if (!location || !/^\/api\/audits\/\d+$/.test(location)) throw new Error("Lien de suivi invalide.");
    const id = Number(location.split("/").pop());
    selected.current = id;
    displayAudit(null);
    if(input.value===data.get("url")) input.value="";
    setBusy(false);
    setAccount(prev=>({...prev,used:prev.used+1}));
    follow(location,id);
  } catch(error) {
    setMessage(error.message);
    setBusy(false);
  }
}

async function follow(location,id){
  try {
    const deadline = Date.now() + 250000;
    while (Date.now() < deadline) {
      const status = await fetch(location, { cache: "no-store" });
      if (!status.ok) throw new Error("Suivi indisponible (" + status.status + ").");
      const audit = await status.json();
      setJobs(previous=>({...previous,[id]:{url:audit.url,error:audit.error,status:audit.status,progress:audit.progress}}));
      if(selected.current===id) setRecord(audit);
      if (audit.status === "completed" || audit.status === "failed") {
        const updated = await fetch("/api/me");
        if (updated.ok) setAccount(await updated.json());
        return;
      }
      await new Promise(resolve => setTimeout(resolve, 600));
    }
    setMessage("Consultez les résultats dans Historique dès la fin du traitement.");
  } catch (error) {
    setMessage(error.message);
  }
}

const pages = useMemo(() => {
  if (record?.mode === "html" && record.result) {
    return [{ ...record.result, url: "Page HTML locale" }];
  }
  return record?.result?.pages ?? [];
}, [record]);
const issues = useMemo(() => {
  const entries = pages.flatMap(page => (page.errors ?? []).map(error => ({ error, page: page.url })));
  const source = entries.length ? entries : (record?.result?.errors ?? []).map(error => ({ error, page: record.url }));
  return source.map(({ error, page }, id) => ({
    id, page, title: error.fix || "Anomalie WCAG", criterion: "WCAG " + error.wcag,
    level: error.level || (["2.4.6","1.4.3","2.4.7","2.5.8"].includes(error.wcag)?"AA":"A"),
    impact: impacts[error.wcag] || "Vérifier la restitution avec les technologies d’assistance.",
    severity: error.weight === 10 ? "Critique" : error.weight === 5 ? "Moyenne" : "Faible",
    selector: error.css || "", html: error.html || "", solution: error.fix || "", image: error.image,
  }));
}, [pages, record]);
const auditData = { site: record?.mode === "html" ? "Page HTML locale" : record?.url, score: record?.score };
const audits = (account?.history ?? []).filter(entry=>!project||String(entry.projectId)===project).reverse().map(entry => ({
  id: entry.auditId, date: entry.created, score: entry.score, mode: entry.mode, name: entry.name, url: entry.url,
}));
const pageScores = pages.map(page => ({ page: page.url, score: page.score }));
const statusLabels = { queued: "En file", running: "En cours", completed: "Terminé", failed: "Échec" };
const simulation = (record?.mode ?? account?.auditMode) === "simulation";

const totalIssues = issues.length;

const criticalCount = issues.filter(
  (issue) => issue.severity === "Critique"
).length;

const totalPages = pages.length;




  const [severity, setSeverity] = useState("Tous");
  const [criterion, setCriterion] = useState("Tous");
  const [search, setSearch] = useState("");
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
  if (record?.status !== "completed") return;
  const doc = new jsPDF();
  const navy = "#102941", teal = "#006c64", grey = "#465d71";
  const date = new Date().toLocaleDateString("fr-FR");
  const ordered = [...issues].sort((a,b)=> severityRank(a)-severityRank(b));
  function severityRank(issue) {return ["Critique","Moyenne","Faible"].indexOf(issue.severity)}
  function text(value,x,y,size,color=navy,bold=false) {
    doc.setFont("helvetica",bold?"bold":"normal").setFontSize(size).setTextColor(color);
    doc.text(String(value),x,y);
  }
  function block(value,y,size,maxLines,font="helvetica") {
    doc.setFont(font,"normal").setFontSize(size).setTextColor(navy);
    const lines=doc.splitTextToSize(String(value || "Non renseigné"),173);
    if(lines.length>maxLines) lines[maxLines-1]=lines[maxLines-1].slice(0,-4)+"...";
    doc.text(lines.slice(0,maxLines),18,y);
  }
  function table(head,body,y) {
    autoTable(doc,{startY:y,margin:{left:18,right:18,top:25,bottom:23},head:[head],body,
      styles:{fontSize:9,cellPadding:2.6,textColor:navy,overflow:"linebreak"},
      headStyles:{fillColor:navy,textColor:"#ffffff"},alternateRowStyles:{fillColor:"#edf5f5"}});
  }
  text("Rapport d’accessibilité",18,37,24,navy,true);
  block((account.projects.find(p=>p.id===record.projectId)?.name || "Projet")+"   /   "+record.created+" UTC",46,10,1);
  block(auditData.site,52,9,3);
  doc.setFillColor(navy).roundedRect(18,66,174,38,3,3,"F");
  [[auditData.score+"/100","Score du site"],[pages.length,"Pages analysées"],[issues.length,"Anomalies"],[criticalCount,"Critiques"]].forEach(([value,label],i)=>{
    text(value,24+i*43,84,17,"#ffffff",true);
    text(label,24+i*43,95,9,"#a4ebe1");
  });
  text("Critiques : "+criticalCount+"   /   Moyennes : "+issues.filter(a=>a.severity==="Moyenne").length+"   /   Faibles : "+issues.filter(a=>a.severity==="Faible").length,18,112,10,navy);
  text("Plan de correction",18,123,15,teal,true);
  block(ordered.length ? "Commencez par les anomalies les plus graves. Les fiches suivantes indiquent où intervenir. Après correction, relancez un audit sur les mêmes pages." : "Aucune anomalie détectée par les contrôles exécutés. Vérifiez aussi la navigation au clavier et la pertinence des textes alternatifs.",130,11,4);
  text("Comment lire le score",18,149,12,navy,true);
  block("Chaque page part de 100 points. Une anomalie critique retire 10 points, une anomalie moyenne 5. Le score du site est la moyenne arrondie des pages analysées. Un contrôle automatique ne suffit pas à certifier la conformité WCAG.",158,10,5);
  table(["Page analysée","Score","Anomalies"],pages.map(p=>[p.url,p.score+"/100",p.errors?.length??0]),177);
  if(ordered.length) {
    let top = doc.lastAutoTable.finalY + 13;
    if(top>238){doc.addPage();top=36}
    text("Corrections par priorité",18,top,15,navy,true);
    table(["Fiche","Priorité","Critère","Action recommandée"],ordered.map((a,i)=>[i+1,a.severity,a.criterion,a.solution]),top+6);
  }
  let compact = false;
  ordered.forEach((a,i)=>{
    const offset = !a.image && compact ? 126 : 0;
    if(!offset) doc.addPage();
    compact = !a.image && !offset;
    text("Fiche "+(i+1)+"   /   "+a.criterion,18,offset+34,17,navy,true);
    text(a.severity,153,offset+34,12,a.severity==="Critique"?"#a43828":teal,true);
    block(a.page,offset+42,9,2);
    block(a.impact,offset+52,10,2);
    text("Correction recommandée",18,offset+65,12,teal,true);
    block(a.solution,offset+73,10,3);
    text("Élément concerné",18,offset+90,11,navy,true);
    block(a.selector,offset+97,8,4,"courier");
    block(a.html,offset+113,8,4,"courier");
    if(/^<img\b/i.test(a.html) && a.html.includes('src="pate.svg"') && a.page.startsWith("http://test-site/"))
      block('Exemple : <img src="pate.svg" alt="Boule de pâte sur le plan de travail">',offset+132,9,2,"courier");
    if(a.image){
      text("Repère visuel",18,150,11,navy,true);
      const data="data:image/jpeg;base64,"+a.image;
      const info=doc.getImageProperties(data);
      const scale=Math.min(174/info.width,110/info.height);
      doc.addImage(data,"JPEG",18,155,info.width*scale,info.height*scale);
    } else text("Capture indisponible pour cet élément.",18,offset+142,9,grey);
  });
  const count=doc.getNumberOfPages();
  for(let i=1;i<=count;i++){
    doc.setPage(i);
    text("A11Y SCAN     /     "+(simulation?"SIMULATION":"ACCESSIBILITÉ WEB"),18,15,10,teal,true);
    text("Export du "+date,151,15,9,grey);
    doc.setDrawColor("#c8d8dd").line(18,279,192,279);
    text("A11y Scan    /    Rapport d’audit",18,287,9,grey);
    text(i+" / "+count,166,287,9,grey);
  }
  doc.save("A11y-Scan-"+(record.auditId??"rapport")+".pdf");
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
            <span>Accessibilité web</span>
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

          <a className="nav-link" href="#new-audit"><Search size={19}/>Nouvel audit</a>
          <a className="nav-link" href="/#new"><Globe size={19}/>Mes projets</a>
          <button
            className={`nav-link ${activePage === "issues" ? "active" : ""}`}
            onClick={() => {setActivePage("issues");document.getElementById("issues").scrollIntoView()}}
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
            Rapports PDF
          </button>
        </nav>

        <div className="sidebar-bottom">
          <a className="nav-link" href="/"><Settings size={19} /> Mon compte</a>

          <div className="profile">
            <div className="avatar">{account?.email?.[0]?.toUpperCase() || "?"}</div>
            <div>
              <strong>{account?.email || "Visiteur"}</strong>
              <span>{account?.pro ? "Pro" : "Gratuit"}</span>
            </div>
          </div>
        </div>
      </aside>

      <main className="main-content">
        <nav className="account-links" aria-label="Compte">
          <a href="/#account">Mon compte et abonnement</a>
          {account ? <button onClick={async()=>{
            try {
              const response=await fetch("/api/logout",{method:"POST",headers:{"Content-Type":"application/json"},body:"{}"});
              if(response.ok) window.location.assign("/");
              else setMessage("Déconnexion impossible.");
            } catch {setMessage("Connexion au serveur interrompue.")}
          }}>Déconnexion</button> : <a href="/">Connexion</a>}
        </nav>
        <header className="topbar">
          <div>
            <span className="breadcrumb">A11y Scan / Analyse</span>
            <h1>Audit d’accessibilité</h1>
          </div>

          <div className="top-actions">
            <span className="demo-label">{simulation ? "SIMULATION" : account ? account.used+" / "+account.limit+" audits" : "Visiteur"}</span>

            <div className="avatar">{account?.email?.[0]?.toUpperCase() || "?"}</div>
          </div>
        </header>

        <section className="panel page-section" aria-label="Lancer un audit">
          <h2>Quelle page souhaitez-vous analyser ?</h2>
          <p>{account?.projects?.length ? "Collez l’adresse finale d’une page publique ou du site de test." : <a href="/">Connexion et création de projet</a>}</p>
          {account?.projects?.length > 0 && (
            <form onSubmit={launch} className="audit-launch">
              <label>Projet <select name="project" value={project} onChange={event=>{setProject(event.target.value);selected.current=null;setRecord(null);setSelectedIssue(null);setActivePage("history")}}>{account.projects.map(project => <option key={project.id} value={project.id}>{project.name}</option>)}</select></label>
              <label>Adresse du site <input id="new-audit" maxLength={2048} name="url" type="url" placeholder="https://votre-site.fr/" required /></label>
              <button className="primary-button" disabled={busy}>Lancer l’audit</button>
            </form>
          )}
          {account && !account.projects.length && <p>Créez un projet depuis l’espace compte.</p>}
          {Object.entries(jobs).reverse().map(([id,j])=><div className="job-row" key={id}>
            <span>#{id} · {j.url}</span>
            <strong>{statusLabels[j.status]} ({j.progress} %)</strong>
            {j.error && <span>{j.error}</span>}
            {["queued","running"].includes(j.status) && <progress aria-label={"Audit "+id} value={j.progress} max="100"/>}
            {j.status==="completed" && <button type="button" disabled={busy} onClick={()=>reopen(id)}>Voir le rapport #{id}</button>}
          </div>)}
          {record && ["queued","running"].includes(record.status) && <progress aria-label="Progression" value={record?.progress || 0} max="100"/>}<p role="status">{record && [statusLabels[record.status] + " · " + record.progress + " %", record.error].filter(Boolean).join(" · ")} {message}</p>
        </section>

        <section className="welcome">
          <div>
            <h2>Vue d'ensemble</h2>
            <p>
              Les contrôles automatisés ne certifient pas la conformité WCAG.
            </p>
          </div>

          <button className="primary-button" onClick={exportPDF} disabled={record?.status !== "completed"}>
            <Download size={18} />
            Exporter le rapport PDF
          </button>
        </section>

        <section className="website-card">
          <div className="website-icon">
            <Globe size={23} />
          </div>

          <div className="website-info">
            <span>{account?.projects.find(p=>p.id===record?.projectId)?.name || "Projet analysé"}</span>
            <strong>{auditData.site || "Aucun audit sélectionné"}</strong>
            <small>{simulation ? "Résultats d’un audit simulé" : "Résultats de l’audit"}</small>
          </div>

          <div className="audit-status">
            {record?.status==="completed" && <CheckCircle size={16} />}
            {statusLabels[record?.status] || "En attente"}
          </div>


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
                  {record?.score ?? "—"}<span>/100</span>
                </div>
                <div className="score-progress">
                  <div style={{ width: (record?.score ?? 0) + "%" }} />
                </div>
                <small>Contrôles automatisés · sans certification WCAG</small>
              </article>

              <article className="metric-card">
                <div className="metric-top">
                  <span>Anomalies détectées</span>
                  <AlertTriangle size={20} />
                </div>
                <div className="metric-value">{totalIssues}</div>
                <small>Sur les pages analysées</small>
              </article>

              <article className="metric-card">
                <div className="metric-top">
                  <span>Erreurs critiques</span>
                  <XCircle size={20} />
                </div>
                <div className="metric-value red-text">{criticalCount}</div>
                <small>Priorité de correction</small>
              </article>

              <article className="metric-card">
                <div className="metric-top">
                  <span>Pages analysées</span>
                  <CheckCircle size={20} />
                </div>
                <div className="metric-value">{totalPages}</div>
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
                        stroke="#006c64"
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
                        fill="#006c64"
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
            {!audits.length && <p>Aucun audit terminé pour ce projet.</p>}
            {audits.slice().reverse().map((audit) => (
              <div className="history-row" key={audit.id}>
                <span>#{audit.id} · {audit.name} · {audit.url} · {audit.date} UTC · {audit.mode === "simulation" ? "Simulation" : audit.mode === "html" ? "HTML local" : "Site web"}</span>
                <button className="detail-button" disabled={busy} onClick={() => reopen(audit.id)}>Ouvrir le rapport</button>
                <strong>{audit.score}/100</strong>
              </div>
            ))}
          </section>
        )}

        {activePage === "reports" && (
          <section className="panel page-section">
            <h2>Rapports</h2>
            <p>Ouvrez un audit dans Historique pour télécharger son rapport.</p>
            <button className="primary-button" onClick={exportPDF} disabled={record?.status !== "completed"}>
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
            <span className="count-badge">{filteredIssues.length} résultat{filteredIssues.length>1?"s":""}</span>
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

          <div className="table-scroll" tabIndex={0} role="region" aria-label="Tableau des anomalies">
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
                        onClick={() => {setSelectedIssue(issue);requestAnimationFrame(()=>document.querySelector(".detail-panel")?.focus())}}
                      >
                        <Eye size={16} /> Voir
                      </button>
                    </td>
                  </tr>
                ))}
                {filteredIssues.length === 0 && (
                  <tr>
                    <td colSpan="5" className="empty-row">
                      {record?.status === "completed" ? "Aucune anomalie pour ces filtres." : "Lancez un audit ou ouvrez un rapport dans l’historique."}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        {selectedIssue && (
          <section tabIndex={-1} className="panel detail-panel">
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
                {selectedIssue.image && <img style={{ maxWidth: "100%" }} src={"data:image/jpeg;base64," + selectedIssue.image} alt="Capture de l’élément signalé" />}
            </div>

            <div className="solution-box">
              <CheckCircle size={19} />
              <div>
                <strong>Correction recommandée</strong>
                <p>{selectedIssue.impact}</p><p>{selectedIssue.solution}</p>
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
