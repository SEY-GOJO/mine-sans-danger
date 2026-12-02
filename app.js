/* Interactions de l'application : navigation, filtres et outils pédagogiques. */
"use strict";

(function () {
  const data = window.MINE_DATA;
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const fmt = (number, digits = 2) => Number(number).toLocaleString("fr-FR", { maximumFractionDigits: digits });
  function makeReference(text) {
    const details = document.createElement("details");
    details.className = "reference-popover";
    const summary = document.createElement("summary");
    summary.textContent = "Réf.";
    const content = document.createElement("span");
    content.textContent = text;
    details.append(summary, content);
    return details;
  }
  let activeStage = -1;
  let quizQuestions = [];
  let quizIndex = 0;
  let quizScore = 0;
  let quizAnswered = false;

  function showPage(name) {
    const page = $("#page-" + name);
    if (!page) return;
    $$(".page").forEach((item) => {
      const current = item === page;
      item.hidden = !current;
      item.classList.toggle("active", current);
    });
    $$(".nav-link").forEach((button) => {
      if (button.dataset.page === name) button.setAttribute("aria-current", "page");
      else button.removeAttribute("aria-current");
    });
    window.scrollTo(0, 0);
  }

  function setupNavigation() {
    $$(".nav-link").forEach((button) => button.addEventListener("click", () => showPage(button.dataset.page)));
    $$("[data-go]").forEach((button) => button.addEventListener("click", () => showPage(button.dataset.go)));
    $$(".nav-link").forEach((button, index, buttons) => {
      button.addEventListener("keydown", (event) => {
        let next = null;
        if (event.key === "ArrowRight") next = (index + 1) % buttons.length;
        if (event.key === "ArrowLeft") next = (index - 1 + buttons.length) % buttons.length;
        if (event.key === "Home") next = 0;
        if (event.key === "End") next = buttons.length - 1;
        if (next !== null) {
          event.preventDefault();
          buttons[next].focus();
          buttons[next].click();
        }
      });
    });
  }

  function setupTheme() {
    const button = $("#theme-toggle");
    button.addEventListener("click", () => {
      const dark = document.documentElement.dataset.theme !== "dark";
      document.documentElement.dataset.theme = dark ? "dark" : "light";
      button.setAttribute("aria-pressed", String(dark));
      button.innerHTML = dark ? "<span>Mode clair</span>" : "<span>Mode sombre</span>";
    });
  }

  function setupProblems() {
    const filters = $("#stage-filters");
    const search = $("#problem-search");
    const list = $("#problem-list");
    data.stages.forEach((stage, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "filter-button";
      button.dataset.stage = String(index);
      button.setAttribute("aria-pressed", "false");
      button.textContent = stage;
      filters.appendChild(button);
    });
    const allButton = document.createElement("button");
    allButton.type = "button";
    allButton.className = "filter-button";
    allButton.dataset.stage = "-1";
    allButton.setAttribute("aria-pressed", "true");
    allButton.textContent = "Toutes les étapes";
    filters.prepend(allButton);

    function render() {
      const query = search.value.trim().toLocaleLowerCase("fr");
      const matching = data.problems.filter((problem) => {
        const stageMatch = activeStage < 0 || problem.stages.includes(activeStage);
        const haystack = [problem.title, problem.risk, problem.section]
          .concat(problem.solutions.map((solution) => solution[1]))
          .join(" ").toLocaleLowerCase("fr");
        return stageMatch && (!query || haystack.includes(query));
      });
      $("#problem-count").textContent = `${matching.length} situation${matching.length === 1 ? "" : "s"} affichée${matching.length === 1 ? "" : "s"} sur ${data.problems.length}.`;
      list.replaceChildren();
      if (!matching.length) {
        const message = document.createElement("p");
        message.className = "status-banner";
        message.textContent = "Aucun résultat. Changez le mot recherché ou choisissez « Toutes les étapes ».";
        list.appendChild(message);
        return;
      }
      matching.forEach((problem) => {
        const details = document.createElement("details");
        details.className = "problem-card";
        const summary = document.createElement("summary");
        summary.textContent = problem.title;
        const risk = document.createElement("small");
        risk.textContent = problem.risk;
        summary.appendChild(risk);
        const body = document.createElement("div");
        body.className = "problem-body";
        const tags = document.createElement("div");
        tags.className = "stage-tags";
        problem.stages.forEach((stageIndex) => {
          const tag = document.createElement("span");
          tag.className = "stage-tag";
          tag.textContent = data.stages[stageIndex];
          tags.appendChild(tag);
        });
        const heading = document.createElement("b");
        heading.textContent = "Solutions, de la plus efficace au dernier recours";
        const ordered = document.createElement("ol");
        problem.solutions.forEach(([key, text]) => {
          const item = document.createElement("li");
          const hierarchy = data.hierarchy.find((level) => level.key === key);
          const badge = document.createElement("span");
          badge.className = "level-badge";
          badge.classList.add(`level-${key.toLowerCase()}`);
          badge.style.backgroundColor = hierarchy.color;
          badge.textContent = hierarchy.name;
          item.append(badge, document.createTextNode(text));
          ordered.appendChild(item);
        });
        const reference = makeReference(`Section ${problem.section}, p. ${problem.pages}.`);
        body.append(tags, heading, ordered, reference);
        details.append(summary, body);
        list.appendChild(details);
      });
    }

    filters.addEventListener("click", (event) => {
      const button = event.target.closest("[data-stage]");
      if (!button) return;
      activeStage = Number(button.dataset.stage);
      $$(".filter-button", filters).forEach((item) => item.setAttribute("aria-pressed", String(item === button)));
      render();
    });
    search.addEventListener("input", render);
    render();
  }

  function setupPyramid() {
    const pyramid = $("#control-pyramid");
    const widths = [48, 60, 72, 84, 94, 100];
    data.hierarchy.forEach((level, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "pyramid-level";
      button.classList.add(`level-${level.key.toLowerCase()}`);
      button.style.width = `${widths[index]}%`;
      button.style.backgroundColor = level.color;
      button.textContent = `${index + 1}. ${level.name}`;
      button.setAttribute("aria-pressed", "false");
      button.addEventListener("click", () => {
        $$(".pyramid-level", pyramid).forEach((item) => item.setAttribute("aria-pressed", String(item === button)));
        const panel = $("#control-detail");
        panel.innerHTML = "";
        const label = document.createElement("p");
        label.className = "eyebrow";
        label.textContent = `NIVEAU ${index + 1} · HIÉRARCHIE DES CONTRÔLES`;
        const title = document.createElement("h2");
        title.textContent = level.name;
        const text = document.createElement("p");
        text.textContent = level.detail;
        panel.append(label, title, text);
      });
      pyramid.appendChild(button);
    });
  }

  function setupExposure() {
    const chart = $("#exposure-chart");
    const max = Math.max(...data.exposureLimits.map((item) => item.value));
    const scale = document.createElement("div");
    scale.className = "chart-scale";
    scale.textContent = `TWA 8 h · échelle relative 0 à ${fmt(max)} mg/m³ · pointillé rouge = niveau d’action (50 %)`;
    chart.appendChild(scale);
    data.exposureLimits.forEach((item) => {
      const row = document.createElement("div");
      row.className = "chart-row";
      const name = document.createElement("span");
      name.className = "chart-name";
      name.textContent = item.name;
      const track = document.createElement("div");
      track.className = "chart-track";
      track.setAttribute("aria-hidden", "true");
      const fill = document.createElement("span");
      fill.className = "chart-fill";
      fill.style.width = `${Math.max(3, item.value / max * 100)}%`;
      const action = document.createElement("span");
      action.className = "chart-action";
      action.style.left = `${item.value / max * 50}%`;
      track.append(fill, action);
      const value = document.createElement("span");
      value.className = "chart-value";
      value.textContent = `${fmt(item.value)} ${item.unit}`;
      row.append(name, track, value);
      chart.appendChild(row);
    });

    const select = $("#calc-substance");
    data.exposureLimits.forEach((item) => {
      const option = document.createElement("option");
      option.value = String(item.value);
      option.textContent = `${item.name} — ${fmt(item.value)} ${item.unit}`;
      select.appendChild(option);
    });
    select.addEventListener("change", () => {
      if (select.value) $("#limit").value = select.value;
      calculateProtection();
    });
    ["#measured", "#limit"].forEach((selector) => $(selector).addEventListener("input", calculateProtection));
    $("#analyze-group").addEventListener("click", analyzeGroup);
  }

  function calculateProtection() {
    const result = $("#calculator-result");
    const concentration = Number($("#measured").value);
    const limit = Number($("#limit").value);
    if ($("#measured").value === "" || $("#limit").value === "" || !Number.isFinite(concentration) || concentration < 0 || !Number.isFinite(limit) || limit <= 0) {
      result.textContent = "Entrez une concentration égale ou supérieure à zéro et une limite supérieure à zéro.";
      result.style.borderLeftColor = "var(--yellow)";
      return;
    }
    const factor = concentration / limit;
    if (!Number.isFinite(factor)) {
      result.textContent = "Valeurs trop élevées pour calculer le rapport. Vérifiez votre saisie.";
      result.style.borderLeftColor = "var(--red)";
      return;
    }
    const scaledFactor = factor * 100;
    if (!Number.isFinite(scaledFactor)) {
      result.textContent = "Valeurs trop élevées pour afficher le résultat. Vérifiez votre saisie.";
      result.style.borderLeftColor = "var(--red)";
      return;
    }
    const displayedFactor = Math.ceil(scaledFactor) / 100;
    const actionLevel = limit * 0.5;
    let status;
    let color;
    if (concentration < actionLevel) {
      status = `Sous le niveau d’action (${fmt(actionLevel)} mg/m³). Gardez le suivi et les contrôles en place.`;
      color = "var(--green)";
    } else if (concentration <= limit) {
      status = "Au niveau d’action ou entre ce niveau et la limite. Renforcez le suivi et vérifiez les contrôles.";
      color = "var(--yellow)";
    } else {
      status = "Au-dessus de la limite. Réduisez l’exposition à la source et demandez une évaluation compétente.";
      color = "var(--red)";
    }
    result.style.borderLeftColor = color;
    result.innerHTML = `<span class="result-factor">${fmt(displayedFactor)}</span><b>Facteur minimal requis · rapport concentration / limite, arrondi au centième supérieur</b><p class="result-status">${status}</p>`;
  }

  function analyzeGroup() {
    const output = $("#percentile-result");
    const raw = $("#measurements").value.trim();
    const limitRaw = $("#percentile-limit").value;
    const tokens = raw ? raw.split(/[;\s]+/).filter(Boolean) : [];
    const values = tokens.map((token) => Number(token.replace(",", ".")));
    const limit = Number(limitRaw);
    if (values.length < 8 || values.length > 10 || values.some((value) => !Number.isFinite(value) || value < 0) || limitRaw === "" || !Number.isFinite(limit) || limit <= 0) {
      output.textContent = "Entrez 8 à 10 valeurs égales ou supérieures à zéro, séparées par un espace ou un point-virgule, puis une limite supérieure à zéro.";
      return;
    }
    const ordered = values.slice().sort((a, b) => a - b);
    const average = values.reduce((total, value) => total + value, 0) / values.length;
    const rank = Math.ceil(0.95 * ordered.length);
    const percentile = ordered[rank - 1];
    const averageStatus = average <= limit ? "sous" : "au-dessus";
    const percentileStatus = percentile <= limit ? "sous" : "au-dessus";
    const hiddenRisk = average <= limit && percentile > limit;
    output.innerHTML = `<div class="result-metrics"><span><small>Moyenne</small><b>${fmt(average)} mg/m³</b><span>${averageStatus} la limite</span></span><span><small>95e centile empirique · rang ${rank}/${ordered.length}</small><b>${fmt(percentile)} mg/m³</b><span>${percentileStatus} la limite</span></span></div><p class="result-status">${hiddenRisk ? "La moyenne paraît acceptable, mais la valeur haute dépasse la limite : la moyenne seule masque ce risque." : percentile > limit ? "Le percentile empirique dépasse la limite : le groupe exige une évaluation professionnelle." : "Dans cet exemple, moyenne et percentile empirique sont sous la limite; cela ne démontre pas la maîtrise de toutes les expositions."}</p>`;
  }

  function setupChecklist() {
    const checklist = $("#product-checklist");
    data.newProductSteps.forEach((text, index) => {
      const label = document.createElement("label");
      label.className = "check-item";
      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.value = String(index);
      const content = document.createElement("span");
      content.textContent = text;
      label.append(checkbox, content);
      checklist.appendChild(label);
    });
    checklist.addEventListener("change", updateChecklist);
    updateChecklist();
  }

  function updateChecklist() {
    const count = $$("#product-checklist input:checked").length;
    const total = data.newProductSteps.length;
    const progress = $(".progress-track");
    progress.setAttribute("aria-valuenow", String(count));
    $("#product-progress").style.width = `${count / total * 100}%`;
    $("#product-progress-text").textContent = `${count} étape${count === 1 ? "" : "s"} validée${count === 1 ? "" : "s"} sur ${total}.`;
    const status = $("#product-status");
    status.classList.toggle("complete", count === total);
    status.textContent = count === total
      ? "Les neuf points sont cochés. Vérifiez aussi l’approbation et la procédure de travail avant l’utilisation."
      : "N’utilisez pas le produit avant d’avoir terminé les vérifications nécessaires.";
  }

  function shuffle(items) {
    const result = items.slice();
    for (let index = result.length - 1; index > 0; index -= 1) {
      const other = Math.floor(Math.random() * (index + 1));
      [result[index], result[other]] = [result[other], result[index]];
    }
    return result;
  }

  function startQuiz() {
    quizQuestions = shuffle(data.quizzes);
    quizIndex = 0;
    quizScore = 0;
    quizAnswered = false;
    renderQuestion();
  }

  function renderQuestion() {
    const area = $("#quiz-area");
    if (quizIndex >= quizQuestions.length) {
      const message = quizScore >= 8
        ? "Vous avez bien répondu. Les notions principales sont acquises."
        : quizScore >= 5
          ? "Relisez les réponses manquées, puis faites un nouvel essai."
          : "Reprenez les notions sur les risques et les contrôles, puis réessayez.";
      area.innerHTML = `<div class="quiz-card"><p class="eyebrow">RÉSULTAT</p><div class="quiz-score">${quizScore} / ${quizQuestions.length}</div><p>${message}</p><button class="button button-yellow" id="quiz-restart" type="button">Refaire le quiz</button></div>`;
      $("#quiz-restart").addEventListener("click", startQuiz);
      return;
    }
    quizAnswered = false;
    const item = quizQuestions[quizIndex];
    const card = document.createElement("article");
    card.className = "quiz-card";
    const progress = document.createElement("div");
    progress.className = "quiz-progress";
    progress.setAttribute("role", "progressbar");
    progress.setAttribute("aria-label", "Progression du quiz");
    progress.setAttribute("aria-valuemin", "0");
    progress.setAttribute("aria-valuemax", String(quizQuestions.length));
    progress.setAttribute("aria-valuenow", String(quizIndex + 1));
    const progressFill = document.createElement("span");
    progressFill.style.width = `${(quizIndex + 1) / quizQuestions.length * 100}%`;
    progress.appendChild(progressFill);
    const count = document.createElement("p");
    count.className = "quiz-count";
    count.textContent = `QUESTION ${quizIndex + 1} / ${quizQuestions.length}`;
    const title = document.createElement("h2");
    title.textContent = item.q;
    const answerArea = document.createElement("div");
    answerArea.id = "quiz-answer";
    item.options.forEach((option, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "quiz-option";
      button.textContent = option;
      button.addEventListener("click", () => answerQuiz(index, item, answerArea));
      answerArea.appendChild(button);
    });
    card.append(progress, count, title, answerArea);
    area.replaceChildren(card);
  }

  function answerQuiz(selected, item, answerArea) {
    if (quizAnswered) return;
    quizAnswered = true;
    if (selected === item.answer) quizScore += 1;
    $$(".quiz-option", answerArea).forEach((button, index) => {
      button.disabled = true;
      if (index === item.answer) button.classList.add("correct");
      else if (index === selected) button.classList.add("incorrect");
    });
    const explanation = document.createElement("p");
    explanation.className = "quiz-explanation";
    explanation.textContent = `${selected === item.answer ? "Bonne réponse. " : "Ce n’est pas la bonne réponse. "}${item.explanation}`;
    const next = document.createElement("button");
    next.type = "button";
    next.className = "button button-yellow";
    next.textContent = quizIndex === quizQuestions.length - 1 ? "Voir mon score" : "Continuer";
    next.addEventListener("click", () => {
      quizIndex += 1;
      renderQuestion();
    });
    answerArea.append(explanation, next);
  }

  setupNavigation();
  setupTheme();
  setupProblems();
  setupPyramid();
  setupExposure();
  setupChecklist();
  startQuiz();
}());
