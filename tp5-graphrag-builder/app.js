/**
 * MOTEUR INTERACTIF — TP5 GRAPH-RAG AGENTIQUE & GCN (RÉSEAUX SOCIAUX)
 * Application statique Vanilla JS (0 build, 0 clé API, 0 appel réseau).
 * Calculs de graphe, features, GCN et entraînement pairwise réels via toy-data.js & graph.js.
 */

(function () {
    "use strict";

    const TOY = window.TP5_TOY_DATA;
    const GR = window.TP5_GRAPH;
    const DATA = window.TP5_DATA;
    if (!TOY || !GR || !DATA || !Array.isArray(DATA.steps)) {
        console.error("TP5_TOY_DATA, TP5_GRAPH ou TP5_DATA introuvable.");
        return;
    }

    const STORAGE_KEY = "tp5_graphrag_agent_builder_v1";
    const TOTAL_STEPS = DATA.steps.length; // 13 étapes

    // Pré-construction déterministe du graphe complet et calcul initial
    const FULL_GRAPH = GR.build_graph(TOY.users, TOY.edges, true);
    const FULL_STATS = GR.graphStats(FULL_GRAPH);
    const BASE_QTOPICS = ["politician", "company", "tv_show", "news", "brand"];
    const FULL_FEATS = GR.make_features(FULL_GRAPH, BASE_QTOPICS, true);
    const FULL_TARGET = GR.simple_target(FULL_GRAPH, FULL_FEATS.nodes, FULL_FEATS.X, FULL_FEATS.names);

    // Modèle GCN pré-entraîné à la volée (~20 ms) ou réentraîné explicitement à l'étape 8
    let trainedModelState = GR.train_ranker(FULL_GRAPH, BASE_QTOPICS, {
        epochs: 45,
        lr: 0.035,
        pairsPerEpoch: 256,
        seed: 42
    });

    // Contexte d'affichage courant du graphe toy (Zone 3)
    let vizContext = {
        graphViewTab: "full", // "full" | "top3"
        selectedNode: FULL_GRAPH.nodeOrder[0],
        highlightedNodes: null, // Set<string> | null
        seedNodes: null,        // Set<string> | null
        nodeScores: null,       // { node: number } | null
        top3Result: null,       // { topk, Gsub } | null
        caption: "Mini-réseau pédagogique (60 pages, 220 arêtes) • Couleur par thème."
    };

    let state = {
        currentStep: 1,
        completedSteps: [],
        solvedTasks: {},
        hintsUsed: {},
        answers: {},
        theme: "dark"
    };

    let selectedDragChip = null;
    let dragPayload = null;

    const el = {
        headerProgressText: document.getElementById("headerProgressText"),
        headerProgressBar: document.getElementById("headerProgressBar"),
        stepperCount: document.getElementById("stepperCount"),
        globalProgressPct: document.getElementById("globalProgressPct"),
        globalProgressBar: document.getElementById("globalProgressBar"),
        stepperList: document.getElementById("stepperList"),
        stepTpPartBadge: document.getElementById("stepTpPartBadge"),
        stepExerciseBadge: document.getElementById("stepExerciseBadge"),
        stepNumberBadge: document.getElementById("stepNumberBadge"),
        stepTitle: document.getElementById("stepTitle"),
        stepObjective: document.getElementById("stepObjective"),
        stepConceptBox: document.getElementById("stepConceptBox"),
        tasksContainer: document.getElementById("tasksContainer"),
        hintBtn: document.getElementById("hintBtn"),
        hintCountLabel: document.getElementById("hintCountLabel"),
        hintsDrawer: document.getElementById("hintsDrawer"),
        prevStepBtn: document.getElementById("prevStepBtn"),
        nextStepBtn: document.getElementById("nextStepBtn"),
        takeawayBox: document.getElementById("takeawayBox"),
        takeawayList: document.getElementById("takeawayList"),
        finalSummaryPanel: document.getElementById("finalSummaryPanel"),
        pipelineSvgContainer: document.getElementById("pipelineSvgContainer"),
        toyGraphModeLabel: document.getElementById("toyGraphModeLabel"),
        viewFullGraphBtn: document.getElementById("viewFullGraphBtn"),
        viewTop3GraphBtn: document.getElementById("viewTop3GraphBtn"),
        toyGraphSvgContainer: document.getElementById("toyGraphSvgContainer"),
        toyNodeInspector: document.getElementById("toyNodeInspector"),
        cumulativeCodeBlock: document.getElementById("cumulativeCodeBlock"),
        copyCumulativeBtn: document.getElementById("copyCumulativeBtn"),
        themeToggleBtn: document.getElementById("themeToggleBtn"),
        resetProgressBtn: document.getElementById("resetProgressBtn"),
        syncPlatformBtn: document.getElementById("syncPlatformBtn"),
        toastArea: document.getElementById("toastArea")
    };

    // Expose aux tâches steps.js
    window.TP5_RUNTIME = {
        TOY,
        GR,
        FULL_GRAPH,
        FULL_STATS,
        BASE_QTOPICS,
        FULL_FEATS,
        FULL_TARGET,
        getTrainedModelState: () => trainedModelState,
        setTrainedModelState: (st) => { trainedModelState = st; }
    };

    // =========================================================================
    // 1. PERSISTANCE LOCALSTORAGE (try/catch) + PONT EDTECH
    // =========================================================================
    function loadState() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed && typeof parsed === "object") {
                    state = {
                        ...state,
                        ...parsed,
                        completedSteps: Array.isArray(parsed.completedSteps) ? parsed.completedSteps : [],
                        solvedTasks: parsed.solvedTasks && typeof parsed.solvedTasks === "object" ? parsed.solvedTasks : {},
                        hintsUsed: parsed.hintsUsed && typeof parsed.hintsUsed === "object" ? parsed.hintsUsed : {},
                        answers: parsed.answers && typeof parsed.answers === "object" ? parsed.answers : {}
                    };
                }
            }
        } catch (err) {
            console.warn("localStorage indisponible (lecture):", err);
        }
        applyTheme(state.theme);
    }

    function saveState(notifyParent = true) {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        } catch (err) {
            console.warn("localStorage indisponible (écriture):", err);
        }
        if (notifyParent) emitProgressToPlatform();
    }

    function isEmbeddedInPlatform() {
        try {
            return window.self !== window.top || Boolean(window.opener);
        } catch (_) {
            return true;
        }
    }

    function emitProgressToPlatform() {
        if (!isEmbeddedInPlatform()) return;
        const msg = {
            type: "TP5_PROGRESS_UPDATE",
            payload: {
                currentStep: state.currentStep,
                completedSteps: state.completedSteps,
                hintsUsed: state.hintsUsed,
                answers: state.answers,
                finalCode: buildCumulativeCode()
            }
        };
        try {
            if (window.parent && window.parent !== window) window.parent.postMessage(msg, window.location.origin);
            if (window.opener) window.opener.postMessage(msg, window.location.origin);
        } catch (_) {}
    }

    window.addEventListener("message", (event) => {
        if (event.origin !== window.location.origin) return;
        const data = event.data;
        if (data && data.type === "TP5_LOAD_PROGRESS" && data.payload) {
            const p = data.payload;
            if (Array.isArray(p.completed_steps)) {
                state.completedSteps = p.completed_steps;
                p.completed_steps.forEach((stepId) => {
                    const stObj = DATA.steps.find(s => s.id === stepId);
                    if (stObj) stObj.tasks.forEach(t => { state.solvedTasks[t.id] = true; });
                });
            }
            if (p.hints_used && typeof p.hints_used === "object") state.hintsUsed = p.hints_used;
            if (p.answers && typeof p.answers === "object") state.answers = p.answers;
            if (p.current_step) state.currentStep = Math.max(1, Math.min(TOTAL_STEPS, p.current_step));
            saveState(false);
            renderAll();
            showToast("Progression TP5 restaurée depuis votre compte EdTech.");
        }
    });

    // =========================================================================
    // 2. UTILITAIRES
    // =========================================================================
    function escapeHtml(str) {
        if (str === null || str === undefined) return "";
        return String(str)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    }

    function showToast(message) {
        if (!el.toastArea) return;
        const div = document.createElement("div");
        div.className = "toast";
        div.textContent = message;
        el.toastArea.appendChild(div);
        setTimeout(() => div.remove(), 3200);
    }

    function applyTheme(theme) {
        state.theme = theme === "light" ? "light" : "dark";
        document.documentElement.setAttribute("data-theme", state.theme);
    }

    function getStepById(id) {
        return DATA.steps.find(s => s.id === id) || DATA.steps[0];
    }

    function isStepUnlocked(stepId) {
        if (stepId === 1) return true;
        if (state.completedSteps.includes(stepId)) return true;
        const maxDone = state.completedSteps.length > 0 ? Math.max(...state.completedSteps) : 0;
        return stepId <= maxDone + 1;
    }

    function isStepDone(step) {
        return step.tasks.every(t => Boolean(state.solvedTasks[t.id]));
    }

    function buildCumulativeCode() {
        const parts = [];
        DATA.steps.forEach((step) => {
            if (state.completedSteps.includes(step.id) && step.codeCumulative) {
                parts.push(`# === Étape ${step.id} : ${step.tpSection} ===\n${step.codeCumulative.trim()}`);
            }
        });
        if (parts.length === 0) {
            return "# Validez l'étape 1 pour commencer à assembler le pipeline Graph-RAG TP5...";
        }
        return parts.join("\n\n");
    }

    function normalizeToken(val) {
        return String(val || "")
            .trim()
            .replace(/\s+/g, " ")
            .replace(/^['"]|['"]$/g, "");
    }

    function isBlankAccepted(userVal, blankDef) {
        const raw = String(userVal || "").trim();
        if (!raw) return false;
        const normUser = normalizeToken(raw);
        return blankDef.accepted.some((acc) => raw === acc || normUser === normalizeToken(acc));
    }

    function deterministicShuffle(arr, seedStr) {
        const copy = arr.slice();
        let h = 0;
        for (let i = 0; i < seedStr.length; i++) {
            h = ((h << 5) - h + seedStr.charCodeAt(i)) | 0;
        }
        for (let i = copy.length - 1; i > 0; i--) {
            h = (h * 1664525 + 1013904223) | 0;
            const j = Math.abs(h) % (i + 1);
            [copy[i], copy[j]] = [copy[j], copy[i]];
        }
        return copy;
    }

    // =========================================================================
    // 3. RENDU GLOBAL & STEPPER (ZONE 1)
    // =========================================================================
    function renderAll() {
        const step = getStepById(state.currentStep);
        if (step.id >= 6 && !vizContext.nodeScores) {
            const scoreMap = {};
            FULL_FEATS.nodes.forEach((n, i) => {
                scoreMap[n] = step.id >= 8 ? trainedModelState.finalScores[i] : FULL_TARGET[i];
            });
            vizContext.nodeScores = scoreMap;
        }
        renderProgressBars();
        renderStepper();
        renderWorkspace(step);
        renderRightBuilder(step);
        saveState(false);
    }

    function renderProgressBars() {
        const doneCount = state.completedSteps.length;
        const pct = Math.round((doneCount / TOTAL_STEPS) * 100);
        el.headerProgressText.textContent = `${doneCount} / ${TOTAL_STEPS} étapes`;
        el.headerProgressBar.style.width = `${pct}%`;
        el.stepperCount.textContent = `${state.currentStep} / ${TOTAL_STEPS}`;
        el.globalProgressPct.textContent = `${pct}%`;
        el.globalProgressBar.style.width = `${pct}%`;
        if (isEmbeddedInPlatform() && el.syncPlatformBtn) {
            el.syncPlatformBtn.classList.remove("hidden");
        }
    }

    function renderStepper() {
        el.stepperList.innerHTML = "";
        let lastSection = "";

        DATA.steps.forEach((step) => {
            if (step.tpSection !== lastSection) {
                lastSection = step.tpSection;
                const grp = document.createElement("div");
                grp.className = "stepper-group-label";
                grp.textContent = step.tpSection;
                el.stepperList.appendChild(grp);
            }

            const unlocked = isStepUnlocked(step.id);
            const done = state.completedSteps.includes(step.id);
            const active = state.currentStep === step.id;

            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = `stepper-item ${active ? "is-active" : ""} ${done ? "is-done" : ""} ${!unlocked ? "is-locked" : ""}`;
            btn.disabled = !unlocked;
            btn.setAttribute("aria-current", active ? "step" : "false");

            const icon = done ? "✓" : unlocked ? String(step.id) : "🔒";
            btn.innerHTML = `
                <span class="step-state-dot">${icon}</span>
                <span class="stepper-title">${escapeHtml(step.title)}</span>
            `;

            btn.addEventListener("click", () => {
                if (!unlocked) return;
                state.currentStep = step.id;
                renderAll();
            });

            el.stepperList.appendChild(btn);
        });
    }

    // =========================================================================
    // 4. RENDU ESPACE DE TRAVAIL (ZONE 2)
    // =========================================================================
    function renderWorkspace(step) {
        el.stepTpPartBadge.textContent = `Correspond à : ${step.tpSection}`;
        el.stepNumberBadge.textContent = `Étape ${step.id} / ${TOTAL_STEPS}`;
        el.stepTitle.textContent = `${step.id}. ${step.title}`;
        el.stepObjective.textContent = step.objective;

        if (step.exerciseLabel) {
            el.stepExerciseBadge.textContent = step.exerciseLabel;
            el.stepExerciseBadge.classList.remove("hidden");
        } else {
            el.stepExerciseBadge.classList.add("hidden");
        }

        el.stepConceptBox.innerHTML = step.conceptBox || "";

        el.tasksContainer.innerHTML = "";
        step.tasks.forEach((task) => {
            el.tasksContainer.appendChild(renderTaskCard(step, task));
        });

        const allHints = collectStepHints(step);
        const usedCount = state.hintsUsed[String(step.id)] || 0;
        el.hintCountLabel.textContent = `${Math.min(usedCount, 3)}`;
        el.hintBtn.disabled = usedCount >= Math.min(3, allHints.length);
        renderHintsDrawer(allHints, usedCount);

        const done = state.completedSteps.includes(step.id);
        el.prevStepBtn.disabled = step.id <= 1;
        el.nextStepBtn.disabled = !done || step.id >= TOTAL_STEPS;

        if (done && Array.isArray(step.takeaway)) {
            el.takeawayList.innerHTML = step.takeaway.map(t => `<li>${escapeHtml(t)}</li>`).join("");
            el.takeawayBox.classList.remove("hidden");
        } else {
            el.takeawayBox.classList.add("hidden");
        }

        if (step.id === TOTAL_STEPS && done) {
            renderFinalSummary();
            el.finalSummaryPanel.classList.remove("hidden");
        } else {
            el.finalSummaryPanel.classList.add("hidden");
        }
    }

    function collectStepHints(step) {
        const list = [];
        step.tasks.forEach((t) => {
            if (Array.isArray(t.hints)) {
                t.hints.forEach((h) => list.push(`[${t.id}] ${h}`));
            }
        });
        return list.slice(0, 3);
    }

    function renderHintsDrawer(allHints, usedCount) {
        if (!usedCount || allHints.length === 0) {
            el.hintsDrawer.classList.add("hidden");
            el.hintsDrawer.innerHTML = "";
            return;
        }
        const shown = allHints.slice(0, usedCount);
        el.hintsDrawer.innerHTML = `
            <strong>💡 Indices débloqués (${shown.length}/${Math.min(3, allHints.length)}) :</strong>
            <ul>${shown.map(h => `<li>${escapeHtml(h)}</li>`).join("")}</ul>
        `;
        el.hintsDrawer.classList.remove("hidden");
    }

    function markTaskSolved(step, task, taskCard, feedbackEl, explanationText) {
        state.solvedTasks[task.id] = true;
        taskCard.classList.add("is-solved");
        const statusSpan = taskCard.querySelector(".task-status");
        if (statusSpan) {
            statusSpan.textContent = "✅ Validé";
            statusSpan.classList.add("done");
        }
        feedbackEl.className = "feedback-banner ok";
        feedbackEl.innerHTML = `<strong>✅ Validé !</strong> ${escapeHtml(explanationText)}`;
        feedbackEl.classList.remove("hidden");

        if (isStepDone(step) && !state.completedSteps.includes(step.id)) {
            state.completedSteps.push(step.id);
            state.completedSteps.sort((a, b) => a - b);
            showToast(`🎉 Étape ${step.id} validée !`);
        }
        saveState(true);
        renderProgressBars();
        renderStepper();
        renderRightBuilder(step);

        const done = state.completedSteps.includes(step.id);
        el.nextStepBtn.disabled = !done || step.id >= TOTAL_STEPS;
        if (done && Array.isArray(step.takeaway)) {
            el.takeawayList.innerHTML = step.takeaway.map(t => `<li>${escapeHtml(t)}</li>`).join("");
            el.takeawayBox.classList.remove("hidden");
        }
        if (step.id === TOTAL_STEPS && done) {
            renderFinalSummary();
            el.finalSummaryPanel.classList.remove("hidden");
        }
    }

    function showTaskError(feedbackEl, message) {
        feedbackEl.className = "feedback-banner err";
        feedbackEl.innerHTML = `<strong>❌ À corriger :</strong> ${escapeHtml(message)}`;
        feedbackEl.classList.remove("hidden");
    }

    // =========================================================================
    // 5. GÉNÉRATEUR DES TYPES D'EXERCICES
    // =========================================================================
    function renderTaskCard(step, task) {
        const solved = Boolean(state.solvedTasks[task.id]);
        const card = document.createElement("div");
        card.className = `task-card ${solved ? "is-solved" : ""}`;
        card.dataset.taskId = task.id;

        card.innerHTML = `
            <div class="task-header">
                <h3 class="task-title">${escapeHtml(task.title)}</h3>
                <span class="task-status ${solved ? "done" : ""}">${solved ? "✅ Validé" : "À faire"}</span>
            </div>
            <p class="task-prompt">${escapeHtml(task.prompt)}</p>
            <div class="task-body"></div>
            <div class="task-actions"></div>
            <div class="feedback-banner ${solved ? "ok" : "hidden"}">
                ${solved ? `<strong>✅ Validé !</strong> ${escapeHtml(task.explanation)}` : ""}
            </div>
        `;

        const body = card.querySelector(".task-body");
        const actions = card.querySelector(".task-actions");
        const feedbackEl = card.querySelector(".feedback-banner");

        switch (task.type) {
            case "fill-code": buildFillCodeTask(step, task, card, body, actions, feedbackEl); break;
            case "match-pairs": buildMatchPairsTask(step, task, card, body, actions, feedbackEl); break;
            case "order-items": buildOrderItemsTask(step, task, card, body, actions, feedbackEl); break;
            case "drag-buckets": buildDragBucketsTask(step, task, card, body, actions, feedbackEl); break;
            case "qcm": buildQcmTask(step, task, card, body, actions, feedbackEl); break;
            case "debug-click": buildDebugClickTask(step, task, card, body, actions, feedbackEl); break;
            case "data-explore": buildDataExploreTask(step, task, card, body, actions, feedbackEl); break;
            case "features-table": buildFeaturesTableTask(step, task, card, body, actions, feedbackEl); break;
            case "target-sliders": buildTargetSlidersTask(step, task, card, body, actions, feedbackEl); break;
            case "gcn-propagation": buildGcnPropTask(step, task, card, body, actions, feedbackEl); break;
            case "pairwise-lab": buildPairwiseLabTask(step, task, card, body, actions, feedbackEl); break;
            case "retrieve-animator": buildRetrieveAnimatorTask(step, task, card, body, actions, feedbackEl); break;
            case "agent-runner": buildAgentRunnerTask(step, task, card, body, actions, feedbackEl); break;
            case "ex1-tester": buildEx1TesterTask(step, task, card, body, actions, feedbackEl); break;
            case "validate-sliders": buildValidateSlidersTask(step, task, card, body, actions, feedbackEl); break;
            default: body.textContent = "Type d'exercice inconnu.";
        }
        return card;
    }

    function buildFillCodeTask(step, task, card, body, actions, feedbackEl) {
        const saved = state.answers[task.id] || {};
        const pre = document.createElement("div");
        pre.className = "code-editor-block";

        let html = escapeHtml(task.data.template);
        task.data.blanks.forEach((b) => {
            const val = saved[b.id] !== undefined ? saved[b.id] : "";
            const inputHtml = `<input type="text" class="blank-input" data-blank-id="${b.id}" style="width:${b.width || 110}px" placeholder="${escapeHtml(b.placeholder || "...")}" value="${escapeHtml(val)}" aria-label="Trou ${b.id}">`;
            html = html.replace(`{{${b.id}}}`, inputHtml);
        });
        pre.innerHTML = html;
        body.appendChild(pre);

        const simConsole = document.createElement("pre");
        simConsole.className = `sim-console ${state.solvedTasks[task.id] && task.data.simOutput ? "" : "hidden"}`;
        if (task.data.simOutput) {
            simConsole.textContent = typeof task.data.simOutput === "function" ? task.data.simOutput() : task.data.simOutput;
        }
        body.appendChild(simConsole);

        pre.querySelectorAll(".blank-input").forEach((inp) => {
            inp.addEventListener("input", () => {
                if (!state.answers[task.id]) state.answers[task.id] = {};
                state.answers[task.id][inp.dataset.blankId] = inp.value;
                inp.classList.remove("is-ok", "is-bad");
                saveState(false);
            });
        });

        const validateBtn = document.createElement("button");
        validateBtn.type = "button";
        validateBtn.className = "btn btn-primary";
        validateBtn.textContent = "✅ Valider";
        validateBtn.addEventListener("click", () => {
            let allOk = true;
            let specificErr = "";
            if (!state.answers[task.id]) state.answers[task.id] = {};

            pre.querySelectorAll(".blank-input").forEach((inp) => {
                const bDef = task.data.blanks.find(x => x.id === inp.dataset.blankId);
                state.answers[task.id][inp.dataset.blankId] = inp.value;
                if (isBlankAccepted(inp.value, bDef)) {
                    inp.classList.remove("is-bad");
                    inp.classList.add("is-ok");
                } else {
                    inp.classList.remove("is-ok");
                    inp.classList.add("is-bad");
                    allOk = false;
                    const norm = normalizeToken(inp.value);
                    if (bDef.wrongFeedback && bDef.wrongFeedback[norm] && !specificErr) {
                        specificErr = bDef.wrongFeedback[norm];
                    }
                }
            });

            if (allOk) {
                if (task.data.simOutput) simConsole.classList.remove("hidden");
                markTaskSolved(step, task, card, feedbackEl, task.explanation);
            } else {
                showTaskError(feedbackEl, specificErr || "Un ou plusieurs champs sont incomplets ou incorrects (encadrés en rouge).");
            }
        });
        actions.appendChild(validateBtn);
    }

    function buildMatchPairsTask(step, task, card, body, actions, feedbackEl) {
        const pairs = task.data.pairs;
        const saved = state.answers[task.id] || {};
        const shuffledRights = deterministicShuffle(pairs.map(p => p.right), task.id);

        const grid = document.createElement("div");
        grid.className = "match-grid";
        pairs.forEach((pair, idx) => {
            const row = document.createElement("div");
            row.className = "match-row";
            const leftDiv = document.createElement("div");
            leftDiv.innerHTML = `<strong>${escapeHtml(pair.left)}</strong>`;
            const select = document.createElement("select");
            select.className = "match-select";
            select.setAttribute("aria-label", `Association pour ${pair.left}`);
            select.innerHTML = `<option value="">-- Choisir la correspondance --</option>` +
                shuffledRights.map(r => `<option value="${escapeHtml(r)}" ${saved[idx] === r ? "selected" : ""}>${escapeHtml(r)}</option>`).join("");
            select.addEventListener("change", () => {
                if (!state.answers[task.id]) state.answers[task.id] = {};
                state.answers[task.id][idx] = select.value;
                saveState(false);
            });
            row.appendChild(leftDiv);
            row.appendChild(select);
            grid.appendChild(row);
        });
        body.appendChild(grid);

        const validateBtn = document.createElement("button");
        validateBtn.type = "button";
        validateBtn.className = "btn btn-primary";
        validateBtn.textContent = "✅ Valider";
        validateBtn.addEventListener("click", () => {
            const cur = state.answers[task.id] || {};
            if (pairs.every((p, idx) => cur[idx] === p.right)) {
                markTaskSolved(step, task, card, feedbackEl, task.explanation);
            } else {
                showTaskError(feedbackEl, "Certaines associations ne correspondent pas encore.");
            }
        });
        actions.appendChild(validateBtn);
    }

    function buildOrderItemsTask(step, task, card, body, actions, feedbackEl) {
        const itemsById = {};
        task.data.items.forEach(it => { itemsById[it.id] = it; });
        if (!Array.isArray(state.answers[task.id])) {
            state.answers[task.id] = task.data.items.map(it => it.id);
        }

        const listEl = document.createElement("div");
        listEl.className = "order-list";
        body.appendChild(listEl);

        function redrawOrder() {
            listEl.innerHTML = "";
            const currentIds = state.answers[task.id];
            currentIds.forEach((id, pos) => {
                const it = itemsById[id];
                if (!it) return;
                const row = document.createElement("div");
                row.className = "order-row";
                row.draggable = true;
                row.innerHTML = `
                    <span><strong>#${pos + 1}</strong> ${escapeHtml(it.label)}</span>
                    <div class="order-controls">
                        <button type="button" class="btn btn-ghost btn-xs move-up" aria-label="Monter ${pos + 1}" ${pos === 0 ? "disabled" : ""}>▲</button>
                        <button type="button" class="btn btn-ghost btn-xs move-down" aria-label="Descendre ${pos + 1}" ${pos === currentIds.length - 1 ? "disabled" : ""}>▼</button>
                    </div>
                `;
                row.querySelector(".move-up").addEventListener("click", () => {
                    if (pos > 0) {
                        const arr = state.answers[task.id];
                        [arr[pos - 1], arr[pos]] = [arr[pos], arr[pos - 1]];
                        saveState(false); redrawOrder();
                    }
                });
                row.querySelector(".move-down").addEventListener("click", () => {
                    const arr = state.answers[task.id];
                    if (pos < arr.length - 1) {
                        [arr[pos + 1], arr[pos]] = [arr[pos], arr[pos + 1]];
                        saveState(false); redrawOrder();
                    }
                });
                row.addEventListener("dragstart", () => { dragPayload = { taskId: task.id, itemId: id, kind: "order" }; });
                row.addEventListener("dragover", e => e.preventDefault());
                row.addEventListener("drop", (e) => {
                    e.preventDefault();
                    if (!dragPayload || dragPayload.kind !== "order" || dragPayload.taskId !== task.id) return;
                    const arr = state.answers[task.id];
                    const fromIdx = arr.indexOf(dragPayload.itemId);
                    const toIdx = arr.indexOf(id);
                    if (fromIdx >= 0 && toIdx >= 0 && fromIdx !== toIdx) {
                        arr.splice(fromIdx, 1);
                        arr.splice(toIdx, 0, dragPayload.itemId);
                        saveState(false); redrawOrder();
                    }
                });
                listEl.appendChild(row);
            });
        }
        redrawOrder();

        const validateBtn = document.createElement("button");
        validateBtn.type = "button";
        validateBtn.className = "btn btn-primary";
        validateBtn.textContent = "✅ Valider l'ordre";
        validateBtn.addEventListener("click", () => {
            const cur = state.answers[task.id];
            const ok = cur.length === task.data.correctOrder.length && cur.every((id, idx) => id === task.data.correctOrder[idx]);
            if (ok) markTaskSolved(step, task, card, feedbackEl, task.explanation);
            else showTaskError(feedbackEl, "L'ordre exact du pipeline est : Requête -> PLAN -> RETRIEVE -> SCORE -> SYNTHESIZE -> Sortie.");
        });
        actions.appendChild(validateBtn);
    }

    function buildDragBucketsTask(step, task, card, body, actions, feedbackEl) {
        if (!state.answers[task.id] || typeof state.answers[task.id] !== "object") state.answers[task.id] = {};
        const pool = document.createElement("div"); pool.className = "drag-pool";
        const grid = document.createElement("div"); grid.className = "buckets-grid";
        body.appendChild(pool); body.appendChild(grid);

        function placeItem(itemId, bucketId) {
            if (bucketId) state.answers[task.id][itemId] = bucketId;
            else delete state.answers[task.id][itemId];
            selectedDragChip = null; saveState(false); redrawBuckets();
        }
        function createChip(item) {
            const chip = document.createElement("button");
            chip.type = "button";
            const isSel = selectedDragChip && selectedDragChip.taskId === task.id && selectedDragChip.itemId === item.id;
            chip.className = `drag-chip ${isSel ? "is-selected" : ""}`;
            chip.draggable = true;
            chip.textContent = item.label;
            chip.addEventListener("dragstart", () => { dragPayload = { taskId: task.id, itemId: item.id, kind: "bucket" }; });
            chip.addEventListener("click", (e) => {
                e.stopPropagation();
                selectedDragChip = isSel ? null : { taskId: task.id, itemId: item.id };
                redrawBuckets();
            });
            return chip;
        }
        function redrawBuckets() {
            const placements = state.answers[task.id];
            pool.innerHTML = ""; grid.innerHTML = "";
            const unplaced = task.data.items.filter(it => !placements[it.id]);
            if (unplaced.length === 0) pool.innerHTML = `<span class="badge-muted">Toutes les cartes sont placées.</span>`;
            else unplaced.forEach(it => pool.appendChild(createChip(it)));

            pool.ondragover = e => e.preventDefault();
            pool.ondrop = (e) => {
                e.preventDefault();
                if (dragPayload && dragPayload.kind === "bucket" && dragPayload.taskId === task.id) placeItem(dragPayload.itemId, null);
            };
            task.data.buckets.forEach((b) => {
                const dz = document.createElement("div");
                dz.className = "bucket-dropzone"; dz.tabIndex = 0;
                dz.innerHTML = `<h4 class="bucket-title">${escapeHtml(b.label)}</h4>`;
                task.data.items.filter(it => placements[it.id] === b.id).forEach(it => dz.appendChild(createChip(it)));
                dz.addEventListener("dragover", e => { e.preventDefault(); dz.classList.add("is-over"); });
                dz.addEventListener("dragleave", () => dz.classList.remove("is-over"));
                dz.addEventListener("drop", e => {
                    e.preventDefault(); dz.classList.remove("is-over");
                    if (dragPayload && dragPayload.kind === "bucket" && dragPayload.taskId === task.id) placeItem(dragPayload.itemId, b.id);
                });
                dz.addEventListener("click", () => { if (selectedDragChip && selectedDragChip.taskId === task.id) placeItem(selectedDragChip.itemId, b.id); });
                dz.addEventListener("keydown", e => {
                    if ((e.key === "Enter" || e.key === " ") && selectedDragChip && selectedDragChip.taskId === task.id) {
                        e.preventDefault(); placeItem(selectedDragChip.itemId, b.id);
                    }
                });
                grid.appendChild(dz);
            });
        }
        redrawBuckets();

        const validateBtn = document.createElement("button");
        validateBtn.type = "button"; validateBtn.className = "btn btn-primary";
        validateBtn.textContent = "✅ Valider le classement";
        validateBtn.addEventListener("click", () => {
            const placements = state.answers[task.id];
            if (task.data.items.some(it => !placements[it.id])) {
                showTaskError(feedbackEl, "Placez toutes les cartes avant de valider.");
                return;
            }
            const wrong = task.data.items.filter(it => placements[it.id] !== it.bucket);
            if (wrong.length === 0) markTaskSolved(step, task, card, feedbackEl, task.explanation);
            else showTaskError(feedbackEl, `${wrong.length} carte(s) mal placée(s) (ex. "${wrong[0].label}").`);
        });
        actions.appendChild(validateBtn);
    }

    function buildQcmTask(step, task, card, body, actions, feedbackEl) {
        const savedIdx = state.answers[task.id];
        const wrap = document.createElement("div");
        wrap.className = "qcm-options";
        task.data.options.forEach((optText, idx) => {
            const lbl = document.createElement("label");
            lbl.className = "qcm-option";
            lbl.innerHTML = `<input type="radio" name="qcm_${task.id}" value="${idx}" ${savedIdx === idx ? "checked" : ""}><span>${escapeHtml(optText)}</span>`;
            lbl.querySelector("input").addEventListener("change", () => { state.answers[task.id] = idx; saveState(false); });
            wrap.appendChild(lbl);
        });
        body.appendChild(wrap);

        const validateBtn = document.createElement("button");
        validateBtn.type = "button"; validateBtn.className = "btn btn-primary";
        validateBtn.textContent = "✅ Valider";
        validateBtn.addEventListener("click", () => {
            if (state.answers[task.id] === task.data.correctIndex) markTaskSolved(step, task, card, feedbackEl, task.explanation);
            else showTaskError(feedbackEl, "Ce n'est pas la bonne réponse. Relisez la consigne ou utilisez 💡 Indice.");
        });
        actions.appendChild(validateBtn);
    }

    function buildDebugClickTask(step, task, card, body, actions, feedbackEl) {
        if (!state.answers[task.id] || typeof state.answers[task.id] !== "object") state.answers[task.id] = {};
        task.data.cases.forEach((c) => {
            if (!state.answers[task.id][c.id]) state.answers[task.id][c.id] = { line: null, fix: null };
            const cur = state.answers[task.id][c.id];
            const box = document.createElement("div");
            box.className = "debug-case";
            box.innerHTML = `<strong>${escapeHtml(c.title)}</strong><div style="font-size:0.78rem;color:var(--text-muted);margin-top:2px">1. Cliquez la ligne fautive :</div>`;
            const linesWrap = document.createElement("div");
            linesWrap.className = "debug-lines";
            c.lines.forEach((lineText, idx) => {
                const lBtn = document.createElement("button");
                lBtn.type = "button";
                lBtn.className = `debug-line-btn ${cur.line === idx ? "selected" : ""}`;
                lBtn.textContent = `${idx + 1}. ${lineText}`;
                lBtn.addEventListener("click", () => {
                    state.answers[task.id][c.id].line = idx;
                    linesWrap.querySelectorAll(".debug-line-btn").forEach(x => x.classList.remove("selected"));
                    lBtn.classList.add("selected"); saveState(false);
                });
                linesWrap.appendChild(lBtn);
            });
            box.appendChild(linesWrap);
            const fixTitle = document.createElement("div");
            fixTitle.style.cssText = "font-size:0.78rem;color:var(--text-muted);margin:6px 0 4px";
            fixTitle.textContent = "2. Choisissez la correction adaptée :";
            box.appendChild(fixTitle);
            const fixesWrap = document.createElement("div");
            fixesWrap.className = "qcm-options";
            c.fixes.forEach((fText, fIdx) => {
                const lbl = document.createElement("label");
                lbl.className = "qcm-option";
                lbl.innerHTML = `<input type="radio" name="dbg_${c.id}" value="${fIdx}" ${cur.fix === fIdx ? "checked" : ""}><span>${escapeHtml(fText)}</span>`;
                lbl.querySelector("input").addEventListener("change", () => { state.answers[task.id][c.id].fix = fIdx; saveState(false); });
                fixesWrap.appendChild(lbl);
            });
            box.appendChild(fixesWrap);
            body.appendChild(box);
        });

        const validateBtn = document.createElement("button");
        validateBtn.type = "button"; validateBtn.className = "btn btn-primary";
        validateBtn.textContent = "✅ Valider les 4 diagnostics";
        validateBtn.addEventListener("click", () => {
            const all = state.answers[task.id];
            const bad = task.data.cases.find(c => {
                const a = all[c.id] || {};
                return a.line !== c.faultyLineIndex || a.fix !== c.correctFixIndex;
            });
            if (!bad) markTaskSolved(step, task, card, feedbackEl, task.explanation);
            else showTaskError(feedbackEl, `Vérifiez "${bad.title}" : cliquez exactement la ligne fautive et choisissez la bonne correction.`);
        });
        actions.appendChild(validateBtn);
    }

    // --- TÂCHE SPÉCIFIQUE 3B : EXPLORATION DU JEU TOY & TESTEUR _topics_field ---
    function buildDataExploreTask(step, task, card, body, actions, feedbackEl) {
        const preview = TOY.users.slice(0, 3).map(u => `${u.login} | ${u.name} | posts_30d=${u.posts_30d} | topics=${JSON.stringify(u.topics)}`).join("\n");
        const edgesPreview = TOY.edges.slice(0, 3).map(e => `${e.src} -> ${e.dst} (${e.etype})`).join("\n");
        const info = document.createElement("pre");
        info.className = "sim-console";
        info.textContent = `users (extrait 3/${TOY.users.length}) :\n${preview}\n\nedges (extrait 3/${TOY.edges.length}) :\n${edgesPreview}`;
        body.appendChild(info);

        const formatTests = [
            { label: "Format 1 (Liste Python)", raw: ["Education", "TechNology"] },
            { label: "Format 2 (Chaîne JSON)", raw: '["Politician", "News"]' },
            { label: "Format 3 (Séparateur | )", raw: " Company | Brand " }
        ];
        const testOut = document.createElement("div");
        testOut.className = "sim-console";
        testOut.style.marginTop = "8px";
        testOut.textContent = formatTests.map(ft =>
            `${ft.label}: ${JSON.stringify(ft.raw)}  ==>  _topics_field = ${JSON.stringify(GR._topics_field(ft.raw))}`
        ).join("\n");
        body.appendChild(testOut);

        const validateBtn = document.createElement("button");
        validateBtn.type = "button"; validateBtn.className = "btn btn-primary";
        validateBtn.textContent = "✅ J'ai inspecté les 3 formats de topics";
        validateBtn.addEventListener("click", () => {
            state.answers[task.id] = true;
            markTaskSolved(step, task, card, feedbackEl, task.explanation);
        });
        actions.appendChild(validateBtn);
    }

    // --- TÂCHE SPÉCIFIQUE 5C : TABLEAU RÉEL DES 7 CARACTÉRISTIQUES (CLIQUABLE) ---
    function buildFeaturesTableTask(step, task, card, body, actions, feedbackEl) {
        const ctrl = document.createElement("div");
        ctrl.style.cssText = "display:flex;gap:8px;align-items:center;margin-bottom:8px;flex-wrap:wrap";
        let showNormalized = false;
        const toggleNormBtn = document.createElement("button");
        toggleNormBtn.type = "button";
        toggleNormBtn.className = "btn btn-amber btn-xs";
        toggleNormBtn.textContent = "🔄 Basculer : Valeurs brutes / Normalisées (Z-score)";
        ctrl.appendChild(toggleNormBtn);
        body.appendChild(ctrl);

        const wrap = document.createElement("div");
        wrap.className = "data-table-scroll";
        body.appendChild(wrap);

        const detailDiv = document.createElement("div");
        detailDiv.className = "sim-console hidden";
        body.appendChild(detailDiv);

        function drawTable() {
            const mat = showNormalized ? FULL_FEATS.X : FULL_FEATS.rawX;
            wrap.innerHTML = `
                <table class="mini-table">
                    <thead><tr><th>Nœud</th>${FULL_FEATS.names.map(n => `<th>${n}</th>`).join("")}</tr></thead>
                    <tbody>
                        ${FULL_FEATS.nodes.slice(0, 18).map((node, i) => `
                            <tr class="is-clickable ${vizContext.selectedNode === node ? "is-picked" : ""}" data-node="${escapeHtml(node)}">
                                <td><strong>${escapeHtml(node)}</strong></td>
                                ${mat[i].map(v => `<td>${Number(v).toFixed(3)}</td>`).join("")}
                            </tr>
                        `).join("")}
                    </tbody>
                </table>
            `;
            wrap.querySelectorAll("tr[data-node]").forEach(tr => {
                tr.addEventListener("click", () => {
                    const node = tr.dataset.node;
                    const idx = FULL_FEATS.nodes.indexOf(node);
                    vizContext.selectedNode = node;
                    state.answers[task.id] = node;
                    saveState(false);
                    detailDiv.classList.remove("hidden");
                    detailDiv.textContent = `Nœud inspecté : ${node}\n` + FULL_FEATS.names.map((nm, k) =>
                        `  ${nm.padEnd(10)} : brut=${FULL_FEATS.rawX[idx][k].toFixed(4)} | normalisé=${FULL_FEATS.X[idx][k].toFixed(4)}`
                    ).join("\n");
                    drawTable();
                    renderRightBuilder(step);
                });
            });
        }
        toggleNormBtn.addEventListener("click", () => { showNormalized = !showNormalized; drawTable(); });
        drawTable();

        const validateBtn = document.createElement("button");
        validateBtn.type = "button"; validateBtn.className = "btn btn-primary";
        validateBtn.textContent = "✅ Valider après inspection d'un nœud";
        validateBtn.addEventListener("click", () => {
            if (!state.answers[task.id]) {
                showTaskError(feedbackEl, "Cliquez d'abord sur un nœud dans le tableau pour inspecter ses 7 caractéristiques.");
                return;
            }
            markTaskSolved(step, task, card, feedbackEl, task.explanation);
        });
        actions.appendChild(validateBtn);
    }

    // --- TÂCHE SPÉCIFIQUE 6B : CURSEURS POIDS SIMPLE_TARGET ---
    function buildTargetSlidersTask(step, task, card, body, actions, feedbackEl) {
        const w = (state.answers[task.id] && state.answers[task.id].weights) || { pr: 0.45, deg: 0.25, posts: 0.15, topic: 0.15 };
        if (!state.answers[task.id] || typeof state.answers[task.id] !== "object") state.answers[task.id] = { weights: w };

        const grid = document.createElement("div");
        grid.className = "slider-grid";
        const specs = [
            { key: "pr", label: "Poids PageRank (défaut 0.45)" },
            { key: "deg", label: "Poids Ratio Degrés (défaut 0.25)" },
            { key: "posts", label: "Poids posts_30d (défaut 0.15)" },
            { key: "topic", label: "Poids topic_sim (défaut 0.15)" }
        ];
        const outPre = document.createElement("pre");
        outPre.className = "sim-console";

        function recompute() {
            const scores = GR.simple_target(FULL_GRAPH, FULL_FEATS.nodes, FULL_FEATS.X, FULL_FEATS.names, w);
            const ranked = FULL_FEATS.nodes.map((n, i) => ({ n, s: scores[i] })).sort((a, b) => b.s - a.s);
            outPre.textContent = "Top 6 influenceurs (cible heuristique simple_target) :\n" +
                ranked.slice(0, 6).map((r, i) => `  #${i + 1} ${r.n.padEnd(22)} -> y = ${r.s.toFixed(4)}`).join("\n");
            const scMap = {};
            FULL_FEATS.nodes.forEach((n, i) => { scMap[n] = scores[i]; });
            vizContext.nodeScores = scMap;
            renderRightBuilder(step);
        }

        specs.forEach((sp) => {
            const c = document.createElement("div");
            c.className = "slider-card";
            c.innerHTML = `<div>${escapeHtml(sp.label)} : <strong id="wval_${sp.key}">${w[sp.key].toFixed(2)}</strong></div>
                <input type="range" min="0" max="1" step="0.05" value="${w[sp.key]}" aria-label="${escapeHtml(sp.label)}">`;
            c.querySelector("input").addEventListener("input", (e) => {
                w[sp.key] = parseFloat(e.target.value);
                c.querySelector(`#wval_${sp.key}`).textContent = w[sp.key].toFixed(2);
                state.answers[task.id].moved = true;
                saveState(false);
                recompute();
            });
            grid.appendChild(c);
        });
        body.appendChild(grid);
        body.appendChild(outPre);
        recompute();

        const validateBtn = document.createElement("button");
        validateBtn.type = "button"; validateBtn.className = "btn btn-primary";
        validateBtn.textContent = "✅ Valider l'exploration des poids";
        validateBtn.addEventListener("click", () => {
            markTaskSolved(step, task, card, feedbackEl, task.explanation);
        });
        actions.appendChild(validateBtn);
    }

    // --- TÂCHE SPÉCIFIQUE 7B : ANIMATION PASSAGE DE MESSAGES GCN (1-SAUT / 2-SAUTS) ---
    function buildGcnPropTask(step, task, card, body, actions, feedbackEl) {
        const prep = GR.buildGcnNormalizedEdges(FULL_GRAPH);
        const hop1 = trainedModelState.model.propagateOneStep(FULL_GRAPH, FULL_FEATS.X);
        const hop2 = trainedModelState.model.propagateOneStep(FULL_GRAPH, hop1);

        const sel = document.createElement("select");
        sel.className = "match-select";
        sel.style.marginBottom = "10px";
        sel.innerHTML = FULL_FEATS.nodes.slice(0, 15).map(n => `<option value="${escapeHtml(n)}">${escapeHtml(n)} (in=${FULL_GRAPH.inDegree(n)}, out=${FULL_GRAPH.outDegree(n)})</option>`).join("");
        body.appendChild(sel);

        const hopsBox = document.createElement("div");
        hopsBox.className = "mp-hop-grid";
        body.appendChild(hopsBox);

        function drawHops() {
            const node = sel.value;
            const i = FULL_FEATS.nodes.indexOf(node);
            vizContext.selectedNode = node;
            const inNbrs = FULL_GRAPH.predecessors(node).slice(0, 6);
            hopsBox.innerHTML = `
                <div class="mp-hop-card">
                    <strong>Saut 0 (Nœud seul)</strong><br>
                    PR norm = ${FULL_FEATS.X[i][0].toFixed(3)}<br>
                    deg_in norm = ${FULL_FEATS.X[i][1].toFixed(3)}<br>
                    in_tilde = ${prep.inDeg[i]}
                </div>
                <div class="mp-hop-card">
                    <strong>Saut 1 (gc1 normalisé PyG)</strong><br>
                    Agrège ${inNbrs.length} prédécesseurs + soi-même<br>
                    (${inNbrs.join(", ") || "aucun"})<br>
                    PR lissé = ${hop1[i][0].toFixed(3)}
                </div>
                <div class="mp-hop-card">
                    <strong>Saut 2 (gc2 multi-sauts)</strong><br>
                    Capte le contexte à 2 sauts<br>
                    PR agrégé (2 sauts) = ${hop2[i][0].toFixed(3)}<br>
                    Score GCN = ${trainedModelState.finalScores[i].toFixed(3)}
                </div>
            `;
            renderRightBuilder(step);
        }
        sel.addEventListener("change", () => { state.answers[task.id] = sel.value; saveState(false); drawHops(); });
        drawHops();

        const validateBtn = document.createElement("button");
        validateBtn.type = "button"; validateBtn.className = "btn btn-primary";
        validateBtn.textContent = "✅ Valider l'observation du passage de messages";
        validateBtn.addEventListener("click", () => markTaskSolved(step, task, card, feedbackEl, task.explanation));
        actions.appendChild(validateBtn);
    }

    // --- TÂCHE SPÉCIFIQUE 8A / 8B : MINI-LABO PERTE PAIRWISE & ENTRAÎNEMENT RÉEL ---
    function buildPairwiseLabTask(step, task, card, body, actions, feedbackEl) {
        if (task.data.mode === "loss-sliders") {
            let si = 1.2, sj = 1.8;
            const div = document.createElement("div");
            div.className = "slider-grid";
            div.innerHTML = `
                <div class="slider-card">Score s_i (nœud i meilleur, y_i=0.90) : <strong id="psi">${si.toFixed(2)}</strong>
                    <input id="sl_si" type="range" min="-3" max="3" step="0.1" value="${si}"></div>
                <div class="slider-card">Score s_j (nœud j plus faible, y_j=0.20) : <strong id="psj">${sj.toFixed(2)}</strong>
                    <input id="sl_sj" type="range" min="-3" max="3" step="0.1" value="${sj}"></div>
            `;
            const resBox = document.createElement("pre");
            resBox.className = "sim-console";
            function upd() {
                const diff = si - sj;
                const sig = 1 / (1 + Math.exp(-diff));
                const loss = -Math.log(sig);
                resBox.textContent = `diff = s_i - s_j = ${diff.toFixed(2)}\nsigmoid(diff) = ${sig.toFixed(4)}\nPerte pairwise -log(sigmoid(s_i - s_j)) = ${loss.toFixed(4)} ${diff > 1 ? "(faible : i bien classé au-dessus de j !)" : "(élevée : le modèle est pénalisé car s_i <= s_j)"}`;
            }
            div.querySelector("#sl_si").addEventListener("input", e => { si = parseFloat(e.target.value); div.querySelector("#psi").textContent = si.toFixed(2); upd(); });
            div.querySelector("#sl_sj").addEventListener("input", e => { sj = parseFloat(e.target.value); div.querySelector("#psj").textContent = sj.toFixed(2); upd(); });
            body.appendChild(div); body.appendChild(resBox); upd();
            const btn = document.createElement("button");
            btn.type = "button"; btn.className = "btn btn-primary"; btn.textContent = "✅ Valider";
            btn.addEventListener("click", () => markTaskSolved(step, task, card, feedbackEl, task.explanation));
            actions.appendChild(btn);
            return;
        }

        // Mode entraînement réel en JS + courbe SVG + Spearman
        const runBtn = document.createElement("button");
        runBtn.type = "button"; runBtn.className = "btn btn-amber";
        runBtn.textContent = "▶ Entraîner réellement InfluenceGCN(hid=8, 45 époques) en JS";
        body.appendChild(runBtn);

        const chartBox = document.createElement("div");
        chartBox.className = "loss-chart-box";
        body.appendChild(chartBox);

        function renderChart(res) {
            const hist = res.lossHistory;
            const maxL = Math.max(...hist.map(h => h.loss), 0.8);
            const pts = hist.map((h, i) => {
                const x = 35 + (i / (hist.length - 1)) * 330;
                const y = 100 - (h.loss / maxL) * 80;
                return `${x.toFixed(1)},${y.toFixed(1)}`;
            }).join(" ");
            chartBox.innerHTML = `
                <div style="font-size:0.8rem;margin-bottom:6px">
                    <strong>Entraînement pairwise réel (graine 42, 45 époques)</strong> •
                    Perte : <code>${hist[0].loss.toFixed(4)} → ${hist[hist.length - 1].loss.toFixed(4)}</code> •
                    <strong>Spearman vs cible = ${res.spearman.toFixed(4)}</strong> (extension pédagogique)
                </div>
                <svg viewBox="0 0 380 115" xmlns="http://www.w3.org/2000/svg">
                    <polyline fill="none" stroke="#10b981" stroke-width="2.5" points="${pts}"/>
                    <text x="10" y="20" fill="#94a3b8" font-size="9">${maxL.toFixed(2)}</text>
                    <text x="10" y="102" fill="#94a3b8" font-size="9">0.00</text>
                    <text x="200" y="112" text-anchor="middle" fill="#94a3b8" font-size="9">Époques (0 → ${hist.length - 1})</text>
                </svg>
            `;
        }
        renderChart(trainedModelState);

        runBtn.addEventListener("click", () => {
            trainedModelState = GR.train_ranker(FULL_GRAPH, BASE_QTOPICS, { epochs: 45, lr: 0.035, pairsPerEpoch: 256, seed: 42 });
            const scMap = {};
            FULL_FEATS.nodes.forEach((n, i) => { scMap[n] = trainedModelState.finalScores[i]; });
            vizContext.nodeScores = scMap;
            renderChart(trainedModelState);
            renderRightBuilder(step);
            markTaskSolved(step, task, card, feedbackEl, task.explanation);
        });

        const validateBtn = document.createElement("button");
        validateBtn.type = "button"; validateBtn.className = "btn btn-primary";
        validateBtn.textContent = "✅ Valider l'entraînement";
        validateBtn.addEventListener("click", () => markTaskSolved(step, task, card, feedbackEl, task.explanation));
        actions.appendChild(validateBtn);
    }

    // --- TÂCHE SPÉCIFIQUE 9B : RÉCUPÉRATION ANIMÉE PAR SAUTS ---
    function buildRetrieveAnimatorTask(step, task, card, body, actions, feedbackEl) {
        const presets = [
            "Trouver les influenceurs pour politician et company",
            "Quels créateurs tv_show et music dominent ?",
            "Chercher un tv show populaire (sous-chaîne avec espace)",
            "Analyse sur le thème sports"
        ];
        const qSel = document.createElement("select");
        qSel.className = "match-select";
        qSel.innerHTML = presets.map(p => `<option value="${escapeHtml(p)}">${escapeHtml(p)}</option>`).join("");
        body.appendChild(qSel);

        let k = 2, topN = 40;
        const slGrid = document.createElement("div");
        slGrid.className = "slider-grid";
        slGrid.style.marginTop = "10px";
        slGrid.innerHTML = `
            <div class="slider-card">Sauts k : <strong id="ret_kv">${k}</strong><input id="ret_k" type="range" min="0" max="3" step="1" value="${k}"></div>
            <div class="slider-card">top_n (échelle toy) : <strong id="ret_nv">${topN}</strong><input id="ret_n" type="range" min="5" max="40" step="5" value="${topN}"></div>
        `;
        body.appendChild(slGrid);

        const outPre = document.createElement("pre");
        outPre.className = "sim-console";
        body.appendChild(outPre);

        function update() {
            const ents = GR.link_entities(qSel.value);
            const ret = GR.graph_retrieve(FULL_GRAPH, ents, { k, top_n: topN, fallbackSeedLimit: 20 });
            vizContext.seedNodes = new Set(ret.seedsUsed);
            vizContext.highlightedNodes = new Set(ret.Gsub.nodeOrder);
            vizContext.caption = `Sous-graphe récupéré : ${ret.Gsub.numberOfNodes()} nœuds, ${ret.Gsub.numberOfEdges()} arêtes (k=${k}, top_n=${topN}).`;
            outPre.textContent =
                `link_entities => topics = ${JSON.stringify(ents.topics)} ${ents.fallbackUsed ? "(⚠️ REPLI SILENCIEUX sur thèmes par défaut !)" : ""}\n` +
                `Germes : ${ret.matchedSeedsCount} correspondance(s) directe(s) | total avant top_n=${ret.totalDiscoveredBeforeTopN}\n` +
                `Sous-graphe final : |V|=${ret.Gsub.numberOfNodes()}, |E|=${ret.Gsub.numberOfEdges()} (tronqué par ordre alphabétique sorted(S)[:${topN}])`;
            renderRightBuilder(step);
        }
        qSel.addEventListener("change", update);
        slGrid.querySelector("#ret_k").addEventListener("input", e => { k = parseInt(e.target.value, 10); slGrid.querySelector("#ret_kv").textContent = k; update(); });
        slGrid.querySelector("#ret_n").addEventListener("input", e => { topN = parseInt(e.target.value, 10); slGrid.querySelector("#ret_nv").textContent = topN; update(); });
        update();

        const btn = document.createElement("button");
        btn.type = "button"; btn.className = "btn btn-primary"; btn.textContent = "✅ Valider l'exploration de graph_retrieve";
        btn.addEventListener("click", () => markTaskSolved(step, task, card, feedbackEl, task.explanation));
        actions.appendChild(btn);
    }

    // --- TÂCHE SPÉCIFIQUE 11B : EXÉCUTION ANIMÉE LANGGRAPH + PLOT_TOP3 ---
    function buildAgentRunnerTask(step, task, card, body, actions, feedbackEl) {
        const runBtn = document.createElement("button");
        runBtn.type = "button"; runBtn.className = "btn btn-amber";
        runBtn.textContent = "▶ Exécuter app.invoke({\"query\": \"Trouver les influenceurs pour politician et company\"})";
        body.appendChild(runBtn);

        const traceDiv = document.createElement("div");
        traceDiv.className = "agent-trace-cards";
        body.appendChild(traceDiv);

        const ansPre = document.createElement("pre");
        ansPre.className = "sim-console hidden";
        body.appendChild(ansPre);

        function runPipeline() {
            const res = GR.runAgentPipeline(FULL_GRAPH, "Trouver les influenceurs pour politician et company", trainedModelState.model, { k: 2, top_n: 40 });
            vizContext.highlightedNodes = new Set(res.Gsub.nodeOrder);
            vizContext.top3Result = { topk: res.topk, Gsub: res.Gsub };
            vizContext.graphViewTab = "top3";
            const scMap = {};
            res.topk.forEach(t => { scMap[t.node] = t.score; });
            vizContext.nodeScores = { ...(vizContext.nodeScores || {}), ...scMap };

            traceDiv.innerHTML = `
                <div class="agent-trace-card lit"><strong>1. _plan</strong><br>plan: <code>rank_influencers_and_explain</code><br>topics: ${escapeHtml(JSON.stringify(res.states.plan.entities.topics))}</div>
                <div class="agent-trace-card lit"><strong>2. _retrieve</strong><br>subgraph: |V|=${res.states.retrieve.subgraphNodes}, |E|=${res.states.retrieve.subgraphEdges}</div>
                <div class="agent-trace-card lit"><strong>3. _score</strong><br>${res.states.score.scoredCount} nœuds scorés (renormalisés sur Gsub)</div>
                <div class="agent-trace-card lit"><strong>4. _synthesize</strong><br>Top 1 : <strong>${escapeHtml(res.topk[0]?.node)}</strong> (${res.topk[0]?.score.toFixed(2)})</div>
            `;
            ansPre.textContent = `=== Réponse simulée (preuves réelles issues de Gsub) ===\n${res.answer}`;
            ansPre.classList.remove("hidden");
            renderRightBuilder(step);
        }

        runBtn.addEventListener("click", () => {
            runPipeline();
            markTaskSolved(step, task, card, feedbackEl, task.explanation);
        });
        if (state.solvedTasks[task.id]) runPipeline();

        const validateBtn = document.createElement("button");
        validateBtn.type = "button"; validateBtn.className = "btn btn-primary";
        validateBtn.textContent = "✅ Valider l'exécution du graphe LangGraph";
        validateBtn.addEventListener("click", () => {
            runPipeline();
            markTaskSolved(step, task, card, feedbackEl, task.explanation);
        });
        actions.appendChild(validateBtn);
    }

    // --- TÂCHE SPÉCIFIQUE 12 (EXERCICE 1) : TESTER L'EXTENSION EDUCATION ---
    function buildEx1TesterTask(step, task, card, body, actions, feedbackEl) {
        const ta = document.createElement("input");
        ta.type = "text";
        ta.className = "blank-input";
        ta.style.width = "100%";
        ta.value = typeof state.answers[task.id] === "string" ? state.answers[task.id] : "politician, company, tv_show, news, brand, community, sports, music, ";
        ta.setAttribute("aria-label", "Liste cand étendue");
        body.appendChild(ta);

        const outPre = document.createElement("pre");
        outPre.className = "sim-console";
        outPre.style.marginTop = "10px";
        body.appendChild(outPre);

        function testEx1() {
            const list = ta.value.split(",").map(s => s.trim().toLowerCase()).filter(Boolean);
            state.answers[task.id] = ta.value;
            saveState(false);

            const has3New = ["education", "health", "technology"].filter(t => list.includes(t)).length >= 3 ||
                list.filter(t => !GR.DEFAULT_CAND_TOPICS.includes(t)).length >= 3;
            const res = GR.runAgentPipeline(FULL_GRAPH, "Trouver les influenceurs pour education", trainedModelState.model, { candTopics: list, k: 2, top_n: 40 });
            const matchedEdu = !res.ret.usedFallbackSeeds && res.ret.matchedSeedsCount > 0;
            const okSize = res.Gsub.numberOfNodes() >= 15;

            vizContext.seedNodes = new Set(res.ret.seedsUsed);
            vizContext.highlightedNodes = new Set(res.Gsub.nodeOrder);
            vizContext.graphViewTab = "full";
            renderRightBuilder(step);

            outPre.textContent =
                `Thèmes extraits : ${JSON.stringify(res.states.plan.entities.topics)}\n` +
                `Germes correspondants directs : ${res.ret.matchedSeedsCount} (${res.ret.usedFallbackSeeds ? "REPLI SILENCIEUX !" : "thème education bien détecté"})\n` +
                `Taille du sous-graphe : ${res.Gsub.numberOfNodes()} nœuds (critère toy >= 15 ; TP MUSAE >= 50)\n\n` +
                res.answer;
            return has3New && matchedEdu && okSize && res.answer.length > 0;
        }

        const btn = document.createElement("button");
        btn.type = "button"; btn.className = "btn btn-primary"; btn.textContent = "✅ Tester & Valider l'Exercice 1";
        btn.addEventListener("click", () => {
            if (testEx1()) markTaskSolved(step, task, card, feedbackEl, task.explanation);
            else showTaskError(feedbackEl, "Ajoutez au moins 3 nouveaux thèmes dont 'education', 'health', 'technology' dans cand pour que les germes education soient détectés sans repli silencieux.");
        });
        actions.appendChild(btn);
        testEx1();
    }

    // --- TÂCHE SPÉCIFIQUE 13A (EXERCICE 2) : PROVOQUER VALIDATE < 3 NOEUDS ---
    function buildValidateSlidersTask(step, task, card, body, actions, feedbackEl) {
        let k = 1, topN = 2;
        const slGrid = document.createElement("div");
        slGrid.className = "slider-grid";
        slGrid.innerHTML = `
            <div class="slider-card">k : <strong id="val_kv">${k}</strong><input id="val_k" type="range" min="0" max="2" step="1" value="${k}"></div>
            <div class="slider-card">top_n : <strong id="val_nv">${topN}</strong><input id="val_n" type="range" min="1" max="15" step="1" value="${topN}"></div>
        `;
        body.appendChild(slGrid);

        const outPre = document.createElement("pre");
        outPre.className = "sim-console";
        body.appendChild(outPre);

        function check() {
            const res = GR.runAgentPipeline(FULL_GRAPH, "Trouver les influenceurs pour politician", trainedModelState.model, { k, top_n: topN, validateMinNodes: 3 });
            outPre.textContent = res.error
                ? `🛑 Exception levée avant synthesize :\n${res.error}`
                : `✅ Validation réussie : |V|=${res.Gsub.numberOfNodes()} (>= 3) -> synthèse autorisée !`;
            return Boolean(res.error);
        }
        slGrid.querySelector("#val_k").addEventListener("input", e => { k = parseInt(e.target.value, 10); slGrid.querySelector("#val_kv").textContent = k; check(); });
        slGrid.querySelector("#val_n").addEventListener("input", e => { topN = parseInt(e.target.value, 10); slGrid.querySelector("#val_nv").textContent = topN; check(); });
        check();

        const btn = document.createElement("button");
        btn.type = "button"; btn.className = "btn btn-primary"; btn.textContent = "✅ Valider (après avoir provoqué ValueError)";
        btn.addEventListener("click", () => {
            if (check()) markTaskSolved(step, task, card, feedbackEl, task.explanation);
            else showTaskError(feedbackEl, "Réglez top_n < 3 pour déclencher la ValueError de _validate avant synthesize.");
        });
        actions.appendChild(btn);
    }

    // =========================================================================
    // 6. ZONE 3 : PIPELINE SVG + GRAPHE TOY INTERACTIF + CODE CUMULÉ
    // =========================================================================
    function getAllUnlockedNodes() {
        const set = new Set();
        DATA.steps.forEach((s) => {
            if (state.completedSteps.includes(s.id)) (s.svgUnlock || []).forEach(n => set.add(n));
        });
        return set;
    }

    function renderRightBuilder(step) {
        const unlocked = getAllUnlockedNodes();

        el.pipelineSvgContainer.innerHTML = `
            <svg viewBox="0 0 430 92" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Pipeline Graph-RAG agentique">
                <defs>
                    <marker id="pArr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto">
                        <path d="M 0 1 L 10 5 L 0 9 z" fill="#38bdf8"/>
                    </marker>
                </defs>
                <line x1="56" y1="45" x2="72" y2="45" stroke="#64748b" stroke-width="1.8" marker-end="url(#pArr)"/>
                <line x1="126" y1="45" x2="142" y2="45" stroke="#64748b" stroke-width="1.8" marker-end="url(#pArr)"/>
                <line x1="208" y1="45" x2="224" y2="45" stroke="#64748b" stroke-width="1.8" marker-end="url(#pArr)"/>
                <line x1="282" y1="45" x2="298" y2="45" stroke="#64748b" stroke-width="1.8" marker-end="url(#pArr)"/>
                <line x1="368" y1="45" x2="382" y2="45" stroke="#64748b" stroke-width="1.8" marker-end="url(#pArr)"/>

                <g class="svg-node ${unlocked.has("node-query") ? "lit" : ""}"><rect x="6" y="27" width="50" height="36" rx="8" fill="#1e293b" stroke="#475569"/><text x="31" y="49" text-anchor="middle" fill="#f8fafc" font-size="8.8" font-weight="700">Requête</text></g>
                <g class="svg-node ${unlocked.has("node-plan") ? "lit" : ""}"><rect x="72" y="25" width="54" height="40" rx="8" fill="#1e293b" stroke="#475569"/><text x="99" y="49" text-anchor="middle" fill="#f8fafc" font-size="9.5" font-weight="800">PLAN</text></g>
                <g class="svg-node ${unlocked.has("node-retrieve") ? "lit" : ""}"><rect x="142" y="25" width="66" height="40" rx="8" fill="#1e293b" stroke="#475569"/><text x="175" y="49" text-anchor="middle" fill="#f8fafc" font-size="9" font-weight="800">RETRIEVE</text></g>
                <g class="svg-node ${unlocked.has("node-score") ? "lit" : ""}"><rect x="224" y="25" width="58" height="40" rx="8" fill="#1e293b" stroke="#475569"/><text x="253" y="49" text-anchor="middle" fill="#f8fafc" font-size="9.5" font-weight="800">SCORE</text></g>
                <g class="svg-node ${unlocked.has("node-validate") ? "lit" : ""}"><rect x="234" y="2" width="110" height="17" rx="6" fill="#1e293b" stroke="#475569"/><text x="289" y="13.5" text-anchor="middle" fill="#f59e0b" font-size="7.5" font-weight="700">validate (Ex.2 ≥3)</text></g>
                <g class="svg-node ${unlocked.has("node-synth") ? "lit" : ""}"><rect x="298" y="25" width="70" height="40" rx="8" fill="#1e293b" stroke="#475569"/><text x="333" y="49" text-anchor="middle" fill="#f8fafc" font-size="8.6" font-weight="800">SYNTHESIZE</text></g>
                <g class="svg-node ${unlocked.has("node-answer") ? "lit" : ""}"><rect x="382" y="27" width="44" height="36" rx="8" fill="#1e293b" stroke="#475569"/><text x="404" y="49" text-anchor="middle" fill="#f8fafc" font-size="8.5" font-weight="700">Réponse</text></g>
            </svg>
        `;

        el.viewFullGraphBtn.classList.toggle("active", vizContext.graphViewTab === "full");
        el.viewTop3GraphBtn.classList.toggle("active", vizContext.graphViewTab === "top3");

        if (vizContext.graphViewTab === "top3") {
            renderTop3Svg();
        } else {
            renderToyGraphSvg();
        }
        el.cumulativeCodeBlock.textContent = buildCumulativeCode();
    }

    function renderToyGraphSvg() {
        const hl = vizContext.highlightedNodes;
        const seeds = vizContext.seedNodes;
        const scMap = vizContext.nodeScores;
        el.toyGraphModeLabel.textContent = hl ? `Sous-graphe actif : ${hl.size} / 60 pages` : "Mini-réseau toy (60 pages, 220 arêtes)";

        let minS = Infinity, maxS = -Infinity;
        if (scMap) {
            Object.values(scMap).forEach(v => { if (v < minS) minS = v; if (v > maxS) maxS = v; });
        }
        const span = Math.max(1e-6, maxS - minS);

        const edgeSvg = FULL_GRAPH.edges.map((e) => {
            const p1 = TOY.positions[e.src];
            const p2 = TOY.positions[e.dst];
            const active = !hl || (hl.has(e.src) && hl.has(e.dst));
            return `<line x1="${p1.x}" y1="${p1.y}" x2="${p2.x}" y2="${p2.y}" stroke="${active ? "#475569" : "#1e293b"}" stroke-width="${active ? 1.1 : 0.6}" opacity="${active ? 0.55 : 0.2}"/>`;
        }).join("");

        const nodeSvg = FULL_GRAPH.nodeOrder.map((n) => {
            const pos = TOY.positions[n];
            const d = FULL_GRAPH.nodes[n];
            const color = TOY.topicColors[d.primaryTopic] || "#38bdf8";
            const inSub = !hl || hl.has(n);
            const isSeed = seeds && seeds.has(n);
            const isSel = vizContext.selectedNode === n;
            const r = scMap && scMap[n] !== undefined ? 4.2 + 5.0 * ((scMap[n] - minS) / span) : 5.2;
            return `<circle class="toy-node-dot" data-node="${escapeHtml(n)}" cx="${pos.x}" cy="${pos.y}" r="${r.toFixed(1)}" fill="${color}" opacity="${inSub ? 0.95 : 0.22}" stroke="${isSel ? "#ffffff" : isSeed ? "#f59e0b" : "#0f172a"}" stroke-width="${isSel || isSeed ? 2 : 0.8}" style="cursor:pointer"/>`;
        }).join("");

        el.toyGraphSvgContainer.innerHTML = `<svg viewBox="0 0 440 370" xmlns="http://www.w3.org/2000/svg">${edgeSvg}${nodeSvg}</svg>`;
        el.toyGraphSvgContainer.querySelectorAll(".toy-node-dot").forEach((c) => {
            c.addEventListener("click", () => {
                const n = c.dataset.node;
                vizContext.selectedNode = n;
                const d = FULL_GRAPH.nodes[n];
                const scStr = scMap && scMap[n] !== undefined ? ` • score=${scMap[n].toFixed(3)}` : "";
                el.toyNodeInspector.innerHTML = `<strong>${escapeHtml(d.name)}</strong> (<code>${escapeHtml(n)}</code>)${scStr}<br>Thèmes : ${escapeHtml(d.topics.join(", "))} • in=${FULL_GRAPH.inDegree(n)}, out=${FULL_GRAPH.outDegree(n)}, posts=${d.posts_30d}`;
                renderToyGraphSvg();
            });
        });
    }

    function renderTop3Svg() {
        const res = vizContext.top3Result || GR.runAgentPipeline(FULL_GRAPH, "Trouver les influenceurs pour politician et company", trainedModelState.model, { k: 2, top_n: 40 });
        const top = (res.topk || []).slice(0, 3);
        const Gsub = res.Gsub;
        el.toyGraphModeLabel.textContent = "Voisinages 1-saut des 3 meilleurs influenceurs (plot_top3)";

        const panels = top.map((item, idx) => {
            const cx = 75 + idx * 145;
            const cy = 105;
            const nbrSet = new Set([...Gsub.successors(item.node), ...Gsub.predecessors(item.node)]);
            const nbrs = Array.from(nbrSet).sort((a, b) => ((Gsub.inDegree(b) + Gsub.outDegree(b)) - (Gsub.inDegree(a) + Gsub.outDegree(a)))).slice(0, 12);

            const lines = nbrs.map((nb, j) => {
                const ang = (j / Math.max(1, nbrs.length)) * Math.PI * 2;
                const nx = cx + 48 * Math.cos(ang);
                const ny = cy + 48 * Math.sin(ang);
                return `<line x1="${cx}" y1="${cy}" x2="${nx.toFixed(1)}" y2="${ny.toFixed(1)}" stroke="#64748b" stroke-width="0.9" opacity="0.6"/>` +
                    `<circle cx="${nx.toFixed(1)}" cy="${ny.toFixed(1)}" r="4.5" fill="#72B7D2" stroke="#ffffff" stroke-width="0.6"/>`;
            }).join("");

            return `
                ${lines}
                <circle cx="${cx}" cy="${cy}" r="11" fill="#E76F51" stroke="#ffffff" stroke-width="1.4"/>
                <text x="${cx}" y="22" text-anchor="middle" fill="#f8fafc" font-size="8.5" font-weight="700">#${idx + 1} ${escapeHtml(item.node.slice(0, 14))}</text>
                <text x="${cx}" y="34" text-anchor="middle" fill="#10b981" font-size="7.8">score=${item.score.toFixed(2)} (${nbrs.length + 1} n.)</text>
            `;
        }).join("");

        el.toyGraphSvgContainer.innerHTML = `<svg viewBox="0 0 440 190" xmlns="http://www.w3.org/2000/svg">${panels}</svg>`;
    }

    function renderFinalSummary() {
        const score = Math.min(20, Math.round((state.completedSteps.length / TOTAL_STEPS) * 20 * 100) / 100);
        el.finalSummaryPanel.innerHTML = `
            <h3 style="margin-top:0;color:var(--emerald)">🏆 Parcours TP5 terminé ! Graph-RAG Agentique</h3>
            <p style="font-size:0.88rem">
                Étapes validées : <strong>${state.completedSteps.length} / ${TOTAL_STEPS}</strong>
                • Score indicatif : <strong>${score.toFixed(2)} / 20</strong>
            </p>
            <table class="summary-table">
                <thead><tr><th>Concept</th><th>Ce que vous avez fait</th></tr></thead>
                <tbody>
                    ${DATA.summaryRows.map(r => `<tr><td><strong>${escapeHtml(r.concept)}</strong></td><td>${escapeHtml(r.role)}</td></tr>`).join("")}
                </tbody>
            </table>
            <button type="button" id="summaryCopyFullBtn" class="btn btn-success">📋 Copier tout le code Python</button>
        `;
        const cBtn = document.getElementById("summaryCopyFullBtn");
        if (cBtn) cBtn.addEventListener("click", () => copyText(buildCumulativeCode(), "Code Python complet copié !"));
    }

    function copyText(text, successMsg) {
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text).then(() => showToast(successMsg)).catch(() => fallbackCopy(text, successMsg));
        } else {
            fallbackCopy(text, successMsg);
        }
    }

    function fallbackCopy(text, successMsg) {
        const ta = document.createElement("textarea");
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand("copy"); showToast(successMsg); } catch (_) { showToast("Copie impossible."); }
        ta.remove();
    }

    // =========================================================================
    // 7. ÉVÉNEMENTS GLOBAUX
    // =========================================================================
    el.hintBtn.addEventListener("click", () => {
        const step = getStepById(state.currentStep);
        const cur = state.hintsUsed[String(step.id)] || 0;
        if (cur < 3) {
            state.hintsUsed[String(step.id)] = cur + 1;
            saveState(true);
            renderWorkspace(step);
        }
    });

    el.prevStepBtn.addEventListener("click", () => {
        if (state.currentStep > 1) { state.currentStep -= 1; renderAll(); }
    });
    el.nextStepBtn.addEventListener("click", () => {
        if (state.currentStep < TOTAL_STEPS && state.completedSteps.includes(state.currentStep)) {
            state.currentStep += 1; renderAll();
        }
    });
    el.viewFullGraphBtn.addEventListener("click", () => {
        vizContext.graphViewTab = "full"; renderRightBuilder(getStepById(state.currentStep));
    });
    el.viewTop3GraphBtn.addEventListener("click", () => {
        vizContext.graphViewTab = "top3"; renderRightBuilder(getStepById(state.currentStep));
    });
    el.copyCumulativeBtn.addEventListener("click", () => copyText(buildCumulativeCode(), "Code Python copié !"));
    el.themeToggleBtn.addEventListener("click", () => {
        applyTheme(state.theme === "dark" ? "light" : "dark"); saveState(false);
    });
    el.resetProgressBtn.addEventListener("click", () => {
        if (!confirm("Voulez-vous vraiment réinitialiser toute votre progression sur l'atelier TP5 ?")) return;
        const keepTheme = state.theme;
        state = { currentStep: 1, completedSteps: [], solvedTasks: {}, hintsUsed: {}, answers: {}, theme: keepTheme };
        try { localStorage.removeItem(STORAGE_KEY); } catch (_) {}
        saveState(true); renderAll(); showToast("Progression TP5 réinitialisée.");
    });
    if (el.syncPlatformBtn) {
        el.syncPlatformBtn.addEventListener("click", () => { emitProgressToPlatform(); showToast("Progression TP5 synchronisée !"); });
    }
    document.addEventListener("keydown", (e) => {
        if (e.altKey && e.key === "ArrowRight" && !el.nextStepBtn.disabled) el.nextStepBtn.click();
        else if (e.altKey && e.key === "ArrowLeft" && !el.prevStepBtn.disabled) el.prevStepBtn.click();
    });

    loadState();
    renderAll();
})();
