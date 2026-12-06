/**
 * MOTEUR INTERACTIF — TP4 ASSISTANT DE RÉDACTION MCP & LANGGRAPH
 * Application statique Vanilla JS (0 build, 0 clé API, 0 appel réseau).
 * Calculs d'outils 100 % déterministes via window.TP4_TOOLS (tools.js).
 */

(function () {
    "use strict";

    const DATA = window.TP4_DATA;
    const TOOLS = window.TP4_TOOLS;
    if (!DATA || !Array.isArray(DATA.steps) || !TOOLS) {
        console.error("TP4_DATA ou TP4_TOOLS introuvable.");
        return;
    }

    const STORAGE_KEY = "tp4_mcp_writing_builder_v1";
    const TOTAL_STEPS = DATA.steps.length; // 12 étapes

    let state = {
        currentStep: 1,
        completedSteps: [],
        solvedTasks: {},
        hintsUsed: {},
        answers: {},
        theme: "dark",
        codeTab: "server" // "server" | "notebook"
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
        mcpSvgContainer: document.getElementById("mcpSvgContainer"),
        toolTilesGrid: document.getElementById("toolTilesGrid"),
        tabServerCodeBtn: document.getElementById("tabServerCodeBtn"),
        tabNotebookCodeBtn: document.getElementById("tabNotebookCodeBtn"),
        cumulativeCodeBlock: document.getElementById("cumulativeCodeBlock"),
        copyCumulativeBtn: document.getElementById("copyCumulativeBtn"),
        themeToggleBtn: document.getElementById("themeToggleBtn"),
        resetProgressBtn: document.getElementById("resetProgressBtn"),
        syncPlatformBtn: document.getElementById("syncPlatformBtn"),
        toastArea: document.getElementById("toastArea")
    };

    // =========================================================================
    // 1. PERSISTANCE LOCALSTORAGE (entourée de try/catch) + PONT EDTECH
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
        if (notifyParent) {
            emitProgressToPlatform();
        }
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
        const combinedCode = `${buildCumulativeServerCode()}\n\n# ============================================================\n# CELLULES DU NOTEBOOK (CLIENT MCP & AGENT LANGGRAPH)\n# ============================================================\n${buildCumulativeNotebookCode()}`;
        const msg = {
            type: "TP4_PROGRESS_UPDATE",
            payload: {
                currentStep: state.currentStep,
                completedSteps: state.completedSteps,
                hintsUsed: state.hintsUsed,
                answers: state.answers,
                finalCode: combinedCode
            }
        };
        try {
            if (window.parent && window.parent !== window) {
                window.parent.postMessage(msg, window.location.origin);
            }
            if (window.opener) {
                window.opener.postMessage(msg, window.location.origin);
            }
        } catch (_) {}
    }

    window.addEventListener("message", (event) => {
        if (event.origin !== window.location.origin) return;
        const data = event.data;
        if (data && data.type === "TP4_LOAD_PROGRESS" && data.payload) {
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
            showToast("Progression TP4 restaurée depuis votre compte EdTech.");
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

    function buildCumulativeServerCode() {
        let baseCode = "";
        let ex1Append = "";

        DATA.steps.forEach((step) => {
            const done = state.completedSteps.includes(step.id);
            if (!done) return;
            if (step.serverCode) {
                baseCode = step.serverCode;
            }
            if (step.serverCodeAppendBeforeMain) {
                ex1Append = step.serverCodeAppendBeforeMain;
            }
        });

        if (!baseCode) {
            return "# Validez les étapes 5 et 6 pour assembler le serveur writing_server.py...";
        }

        if (ex1Append) {
            const marker = 'if __name__ == "__main__":';
            if (baseCode.includes(marker)) {
                return baseCode.replace(marker, `${ex1Append}\n\n\n${marker}`);
            }
            return `${baseCode}\n\n${ex1Append}`;
        }
        return baseCode;
    }

    function buildCumulativeNotebookCode() {
        const parts = [];
        DATA.steps.forEach((step) => {
            if (state.completedSteps.includes(step.id) && step.notebookCode) {
                parts.push(`# === Étape ${step.id} : ${step.tpSection} ===\n${step.notebookCode.trim()}`);
            }
        });
        if (parts.length === 0) {
            return "# Validez l'étape 1 pour commencer à assembler les cellules du notebook...";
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

    function buildLiveDraftReactTrace() {
        const draft = DATA.sampleTexts.draft;
        const wc = TOOLS.word_count(draft);
        const rd = TOOLS.readability_score(draft);
        const ww = TOOLS.find_weak_words(draft);
        const ls = TOOLS.find_long_sentences(draft, 25);

        return [
            "============================================================",
            "[HumanMessage]",
            "Merci de relire ce paragraphe et d'indiquer ce qu'il faut corriger :",
            draft,
            "============================================================",
            "[AIMessage]",
            `  Appel d'outil : word_count({'text': ...})`,
            `  Appel d'outil : readability_score({'text': ...})`,
            `  Appel d'outil : find_weak_words({'text': ...})`,
            `  Appel d'outil : find_long_sentences({'text': ..., 'max_words': 25})`,
            "============================================================",
            `[ToolMessage] word_count -> ${JSON.stringify(wc)}`,
            `[ToolMessage] readability_score -> ${JSON.stringify(rd)}`,
            `[ToolMessage] find_weak_words -> ${JSON.stringify(ww)}`,
            `[ToolMessage] find_long_sentences -> ${JSON.stringify(ls)}`,
            "============================================================",
            "[AIMessage — Réponse finale simulée appuyée sur les vraies mesures]",
            `• Volume : ${wc.words} mots en ${wc.sentences} phrases (moyenne : ${wc.avg_sentence_length} mots/phrase).`,
            `• Lisibilité Flesch : ${rd.score} (${rd.interpretation}).`,
            `• Mots faibles détectés : ${ww.count} occurrences (${Object.entries(ww.occurrences).map(([k, v]) => `${k}: ${v}`).join(", ")}).`,
            `• Phrases trop longues (> 25 mots) : ${ls.count} phrase de ${ls.sentences[0]?.word_count || 0} mots à scinder en 2 ou 3 phrases courtes.`
        ].join("\n");
    }

    function formatAgentDiagnostic(text, results) {
        const parts = [];
        if (results.word_count) {
            const wc = results.word_count;
            parts.push(`<strong>Volume :</strong> ${wc.words} mots, ${wc.sentences} phrase(s), moyenne <strong>${wc.avg_sentence_length}</strong> mots/phrase.`);
        }
        if (results.readability_score) {
            const rd = results.readability_score;
            parts.push(`<strong>Lisibilité Flesch :</strong> <strong>${rd.score}</strong> (${escapeHtml(rd.interpretation)}).`);
        }
        if (results.find_weak_words) {
            const ww = results.find_weak_words;
            const list = Object.entries(ww.occurrences).map(([k, v]) => `<code>${escapeHtml(k)}</code>×${v}`).join(", ");
            parts.push(`<strong>Mots faibles :</strong> ${ww.count} occurrence(s)${list ? ` (${list})` : " — objectif 0 atteint !"}.`);
        }
        if (results.find_long_sentences) {
            const ls = results.find_long_sentences;
            parts.push(`<strong>Phrases > 25 mots :</strong> ${ls.count} signalée(s)${ls.sentences.length ? ` (max : ${Math.max(...ls.sentences.map(s => s.word_count))} mots)` : ""}.`);
        }
        if (results.find_repeated_words) {
            const rw = results.find_repeated_words;
            const list = Object.entries(rw.words).map(([k, v]) => `<code>${escapeHtml(k)}</code>×${v}`).join(", ");
            parts.push(`<strong>Mots répétés (≥ 3) :</strong> ${rw.count} mot(s)${list ? ` (${list})` : ""}.`);
        }
        return parts.join("<br>");
    }

    // =========================================================================
    // 3. RENDU GLOBAL & STEPPER (ZONE 1)
    // =========================================================================
    function renderAll() {
        const step = getStepById(state.currentStep);
        if (step.id >= 5 && step.id <= 6 && !state._userChoseCodeTab) {
            state.codeTab = "server";
        } else if (step.id >= 7 && step.id !== 10 && !state._userChoseCodeTab) {
            state.codeTab = "notebook";
        } else if (step.id === 10 && !state._userChoseCodeTab) {
            state.codeTab = "server";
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
                state._userChoseCodeTab = false;
                renderAll();
            });

            el.stepperList.appendChild(btn);
        });
    }

    // =========================================================================
    // 4. RENDU DE L'ESPACE DE TRAVAIL (ZONE 2)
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
    // 5. GÉNÉRATEUR DES EXERCICES (RÉUTILISATION TP3 + TOOLS-LAB RÉEL)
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
            case "fill-code":
                buildFillCodeTask(step, task, card, body, actions, feedbackEl);
                break;
            case "match-pairs":
                buildMatchPairsTask(step, task, card, body, actions, feedbackEl);
                break;
            case "order-items":
                buildOrderItemsTask(step, task, card, body, actions, feedbackEl);
                break;
            case "drag-buckets":
                buildDragBucketsTask(step, task, card, body, actions, feedbackEl);
                break;
            case "qcm":
                buildQcmTask(step, task, card, body, actions, feedbackEl);
                break;
            case "checklist-prompt":
                buildChecklistPromptTask(step, task, card, body, actions, feedbackEl);
                break;
            case "console-sim":
                buildConsoleSimTask(step, task, card, body, actions, feedbackEl);
                break;
            case "tools-lab":
                buildToolsLabTask(step, task, card, body, actions, feedbackEl);
                break;
            default:
                body.textContent = "Type d'exercice inconnu.";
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
        if (task.data.simOutput) simConsole.textContent = task.data.simOutput;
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
                }
            });

            if (allOk) {
                if (task.data.simOutput) simConsole.classList.remove("hidden");
                markTaskSolved(step, task, card, feedbackEl, task.explanation);
            } else {
                showTaskError(feedbackEl, "Un ou plusieurs champs sont incomplets ou incorrects (encadrés en rouge). Utilisez 💡 Indice si besoin.");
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
            const allOk = pairs.every((p, idx) => cur[idx] === p.right);
            if (allOk) {
                markTaskSolved(step, task, card, feedbackEl, task.explanation);
            } else {
                showTaskError(feedbackEl, "Certaines associations ne correspondent pas encore. Relisez le lexique ou les rôles.");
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
                row.dataset.itemId = id;

                row.innerHTML = `
                    <span><strong>#${pos + 1}</strong> ${escapeHtml(it.label)}</span>
                    <div class="order-controls">
                        <button type="button" class="btn btn-ghost btn-xs move-up" aria-label="Monter l'élément ${pos + 1}" ${pos === 0 ? "disabled" : ""}>▲</button>
                        <button type="button" class="btn btn-ghost btn-xs move-down" aria-label="Descendre l'élément ${pos + 1}" ${pos === currentIds.length - 1 ? "disabled" : ""}>▼</button>
                    </div>
                `;

                row.querySelector(".move-up").addEventListener("click", () => {
                    if (pos > 0) {
                        const arr = state.answers[task.id];
                        [arr[pos - 1], arr[pos]] = [arr[pos], arr[pos - 1]];
                        saveState(false);
                        redrawOrder();
                    }
                });
                row.querySelector(".move-down").addEventListener("click", () => {
                    const arr = state.answers[task.id];
                    if (pos < arr.length - 1) {
                        [arr[pos + 1], arr[pos]] = [arr[pos], arr[pos + 1]];
                        saveState(false);
                        redrawOrder();
                    }
                });

                row.addEventListener("dragstart", () => {
                    dragPayload = { taskId: task.id, itemId: id, kind: "order" };
                });
                row.addEventListener("dragover", (e) => e.preventDefault());
                row.addEventListener("drop", (e) => {
                    e.preventDefault();
                    if (!dragPayload || dragPayload.kind !== "order" || dragPayload.taskId !== task.id) return;
                    const arr = state.answers[task.id];
                    const fromIdx = arr.indexOf(dragPayload.itemId);
                    const toIdx = arr.indexOf(id);
                    if (fromIdx >= 0 && toIdx >= 0 && fromIdx !== toIdx) {
                        arr.splice(fromIdx, 1);
                        arr.splice(toIdx, 0, dragPayload.itemId);
                        saveState(false);
                        redrawOrder();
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
            const ok = cur.length === task.data.correctOrder.length &&
                cur.every((id, idx) => id === task.data.correctOrder[idx]);
            if (ok) {
                markTaskSolved(step, task, card, feedbackEl, task.explanation);
            } else {
                showTaskError(feedbackEl, "L'ordre n'est pas encore exact. Utilisez glisser-déposer ou les flèches ▲ / ▼.");
            }
        });
        actions.appendChild(validateBtn);
    }

    function buildDragBucketsTask(step, task, card, body, actions, feedbackEl) {
        if (!state.answers[task.id] || typeof state.answers[task.id] !== "object") {
            state.answers[task.id] = {};
        }

        const pool = document.createElement("div");
        pool.className = "drag-pool";
        pool.setAttribute("aria-label", "Éléments à classer");

        const grid = document.createElement("div");
        grid.className = "buckets-grid";

        body.appendChild(pool);
        body.appendChild(grid);

        function placeItem(itemId, bucketId) {
            if (bucketId) {
                state.answers[task.id][itemId] = bucketId;
            } else {
                delete state.answers[task.id][itemId];
            }
            selectedDragChip = null;
            saveState(false);
            redrawBuckets();
        }

        function createChip(item) {
            const chip = document.createElement("button");
            chip.type = "button";
            const isSel = selectedDragChip && selectedDragChip.taskId === task.id && selectedDragChip.itemId === item.id;
            chip.className = `drag-chip ${isSel ? "is-selected" : ""}`;
            chip.draggable = true;
            chip.textContent = item.label;
            chip.title = "Glissez vers une colonne, ou cliquez pour sélectionner puis cliquez/Entrée sur la colonne cible";

            chip.addEventListener("dragstart", () => {
                dragPayload = { taskId: task.id, itemId: item.id, kind: "bucket" };
            });
            chip.addEventListener("click", (e) => {
                e.stopPropagation();
                selectedDragChip = isSel ? null : { taskId: task.id, itemId: item.id };
                redrawBuckets();
            });
            return chip;
        }

        function redrawBuckets() {
            const placements = state.answers[task.id];
            pool.innerHTML = "";
            grid.innerHTML = "";

            const unplaced = task.data.items.filter(it => !placements[it.id]);
            if (unplaced.length === 0) {
                pool.innerHTML = `<span class="badge-muted">Toutes les cartes sont placées (cliquez une carte pour la déplacer).</span>`;
            } else {
                unplaced.forEach(it => pool.appendChild(createChip(it)));
            }

            pool.ondragover = (e) => e.preventDefault();
            pool.ondrop = (e) => {
                e.preventDefault();
                if (dragPayload && dragPayload.kind === "bucket" && dragPayload.taskId === task.id) {
                    placeItem(dragPayload.itemId, null);
                }
            };

            task.data.buckets.forEach((b) => {
                const dz = document.createElement("div");
                dz.className = "bucket-dropzone";
                dz.tabIndex = 0;
                dz.setAttribute("role", "region");
                dz.setAttribute("aria-label", `Colonne ${b.label}`);
                dz.innerHTML = `<h4 class="bucket-title">${escapeHtml(b.label)}</h4>`;

                task.data.items.filter(it => placements[it.id] === b.id).forEach(it => dz.appendChild(createChip(it)));

                dz.addEventListener("dragover", (e) => {
                    e.preventDefault();
                    dz.classList.add("is-over");
                });
                dz.addEventListener("dragleave", () => dz.classList.remove("is-over"));
                dz.addEventListener("drop", (e) => {
                    e.preventDefault();
                    dz.classList.remove("is-over");
                    if (dragPayload && dragPayload.kind === "bucket" && dragPayload.taskId === task.id) {
                        placeItem(dragPayload.itemId, b.id);
                    }
                });
                dz.addEventListener("click", () => {
                    if (selectedDragChip && selectedDragChip.taskId === task.id) {
                        placeItem(selectedDragChip.itemId, b.id);
                    }
                });
                dz.addEventListener("keydown", (e) => {
                    if ((e.key === "Enter" || e.key === " ") && selectedDragChip && selectedDragChip.taskId === task.id) {
                        e.preventDefault();
                        placeItem(selectedDragChip.itemId, b.id);
                    }
                });

                grid.appendChild(dz);
            });
        }
        redrawBuckets();

        const validateBtn = document.createElement("button");
        validateBtn.type = "button";
        validateBtn.className = "btn btn-primary";
        validateBtn.textContent = "✅ Valider le classement";
        validateBtn.addEventListener("click", () => {
            const placements = state.answers[task.id];
            if (task.data.items.some(it => !placements[it.id])) {
                showTaskError(feedbackEl, "Placez toutes les cartes dans une colonne avant de valider.");
                return;
            }
            const wrong = task.data.items.filter(it => placements[it.id] !== it.bucket);
            if (wrong.length === 0) {
                markTaskSolved(step, task, card, feedbackEl, task.explanation);
            } else {
                showTaskError(feedbackEl, `${wrong.length} carte(s) mal placée(s) (ex. "${wrong[0].label}").`);
            }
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
            lbl.innerHTML = `
                <input type="radio" name="qcm_${task.id}" value="${idx}" ${savedIdx === idx ? "checked" : ""}>
                <span>${escapeHtml(optText)}</span>
            `;
            lbl.querySelector("input").addEventListener("change", () => {
                state.answers[task.id] = idx;
                saveState(false);
            });
            wrap.appendChild(lbl);
        });
        body.appendChild(wrap);

        const validateBtn = document.createElement("button");
        validateBtn.type = "button";
        validateBtn.className = "btn btn-primary";
        validateBtn.textContent = "✅ Valider";
        validateBtn.addEventListener("click", () => {
            if (state.answers[task.id] === task.data.correctIndex) {
                markTaskSolved(step, task, card, feedbackEl, task.explanation);
            } else {
                showTaskError(feedbackEl, "Ce n'est pas la bonne réponse. Relisez l'énoncé ou utilisez un indice.");
            }
        });
        actions.appendChild(validateBtn);
    }

    function buildChecklistPromptTask(step, task, card, body, actions, feedbackEl) {
        const savedText = typeof state.answers[task.id] === "string"
            ? state.answers[task.id]
            : (task.data.defaultText || "");
        state.answers[task.id] = savedText;

        const ta = document.createElement("textarea");
        ta.className = "prompt-textarea";
        ta.value = savedText;
        ta.setAttribute("aria-label", "Rédaction du prompt système");

        const checksDiv = document.createElement("div");
        checksDiv.className = "qcm-options";

        function evaluateChecks(txt) {
            return task.data.checks.map((c) => ({
                label: c.label,
                ok: new RegExp(c.regex, "i").test(txt)
            }));
        }

        function renderChecks(txt) {
            const res = evaluateChecks(txt);
            checksDiv.innerHTML = res.map(r => `
                <div class="qcm-option" style="cursor:default">
                    <span>${r.ok ? "✅" : "⬜"}</span>
                    <span>${escapeHtml(r.label)}</span>
                </div>
            `).join("");
        }

        ta.addEventListener("input", () => {
            state.answers[task.id] = ta.value;
            renderChecks(ta.value);
            saveState(false);
        });

        renderChecks(savedText);
        body.appendChild(ta);
        body.appendChild(checksDiv);

        const validateBtn = document.createElement("button");
        validateBtn.type = "button";
        validateBtn.className = "btn btn-primary";
        validateBtn.textContent = "✅ Valider le prompt";
        validateBtn.addEventListener("click", () => {
            const res = evaluateChecks(ta.value);
            if (res.every(r => r.ok)) {
                markTaskSolved(step, task, card, feedbackEl, task.explanation);
            } else {
                showTaskError(feedbackEl, "Vérifiez que toutes les exigences de la checklist sont bien présentes dans votre prompt.");
            }
        });
        actions.appendChild(validateBtn);
    }

    function buildConsoleSimTask(step, task, card, body, actions, feedbackEl) {
        const pre = document.createElement("div");
        pre.className = "code-editor-block";
        pre.textContent = task.data.codePreview;
        body.appendChild(pre);

        const simBtn = document.createElement("button");
        simBtn.type = "button";
        simBtn.className = "btn btn-amber";
        simBtn.textContent = task.data.buttonLabel || "▶ Lancer la simulation";
        body.appendChild(simBtn);

        const outputText = task.data.useLiveTraceOnDraft ? buildLiveDraftReactTrace() : task.data.simOutput;
        const consoleEl = document.createElement("pre");
        consoleEl.className = `sim-console ${state.solvedTasks[task.id] ? "" : "hidden"}`;
        consoleEl.textContent = outputText;
        body.appendChild(consoleEl);

        const qWrap = document.createElement("div");
        qWrap.className = "qcm-options";
        qWrap.style.marginTop = "12px";
        qWrap.innerHTML = `<strong style="font-size:0.86rem">${escapeHtml(task.data.followUpQuestion)}</strong>`;

        const savedOpt = state.answers[task.id];
        task.data.options.forEach((optText, idx) => {
            const lbl = document.createElement("label");
            lbl.className = "qcm-option";
            lbl.innerHTML = `
                <input type="radio" name="simq_${task.id}" value="${idx}" ${savedOpt === idx ? "checked" : ""}>
                <span>${escapeHtml(optText)}</span>
            `;
            lbl.querySelector("input").addEventListener("change", () => {
                state.answers[task.id] = idx;
                saveState(false);
            });
            qWrap.appendChild(lbl);
        });
        body.appendChild(qWrap);

        simBtn.addEventListener("click", () => consoleEl.classList.remove("hidden"));

        const validateBtn = document.createElement("button");
        validateBtn.type = "button";
        validateBtn.className = "btn btn-primary";
        validateBtn.textContent = "✅ Valider";
        validateBtn.addEventListener("click", () => {
            consoleEl.classList.remove("hidden");
            if (state.answers[task.id] === task.data.correctOption) {
                markTaskSolved(step, task, card, feedbackEl, task.explanation);
            } else {
                showTaskError(feedbackEl, "Lancez la simulation ci-dessus et vérifiez votre réponse à la question.");
            }
        });
        actions.appendChild(validateBtn);
    }

    // --- NOUVEAU POUR TP4 : TOOLS-LAB DÉTERMINISTE BRANCHÉ SUR tools.js ---
    function buildToolsLabTask(step, task, card, body, actions, feedbackEl) {
        if (!state.answers[task.id] || typeof state.answers[task.id] !== "object") {
            state.answers[task.id] = {};
        }
        const saved = state.answers[task.id];
        const initialText = typeof saved.text === "string"
            ? saved.text
            : (task.data.customDefaultText || DATA.sampleTexts[task.data.defaultTextKey] || DATA.sampleTexts.draft);

        const wrap = document.createElement("div");
        wrap.className = "tools-lab-wrap";

        const ta = document.createElement("textarea");
        ta.className = "prompt-textarea";
        ta.value = initialText;
        ta.setAttribute("aria-label", "Texte analysé par tools.js");
        ta.addEventListener("input", () => {
            state.answers[task.id].text = ta.value;
            saveState(false);
        });
        wrap.appendChild(ta);

        const btnRow = document.createElement("div");
        btnRow.style.cssText = "display:flex;gap:8px;flex-wrap:wrap;align-items:center";

        const runBtn = document.createElement("button");
        runBtn.type = "button";
        runBtn.className = "btn btn-amber";
        runBtn.textContent = "▶ Exécuter les outils MCP (tools.js)";
        btnRow.appendChild(runBtn);

        if (!task.data.requireRunOnly && task.data.defaultTextKey && DATA.sampleTexts[task.data.defaultTextKey]) {
            const restoreBtn = document.createElement("button");
            restoreBtn.type = "button";
            restoreBtn.className = "btn btn-ghost btn-xs";
            restoreBtn.textContent = "↩ Texte du TP";
            restoreBtn.addEventListener("click", () => {
                ta.value = DATA.sampleTexts[task.data.defaultTextKey];
                state.answers[task.id].text = ta.value;
                saveState(false);
                executeAndRender();
            });
            btnRow.appendChild(restoreBtn);
        }
        wrap.appendChild(btnRow);

        const resultsGrid = document.createElement("div");
        resultsGrid.className = `tools-lab-results ${saved.ran || state.solvedTasks[task.id] ? "" : "hidden"}`;
        wrap.appendChild(resultsGrid);

        const commentBox = document.createElement("div");
        commentBox.className = `tool-agent-comment ${saved.ran || state.solvedTasks[task.id] ? "" : "hidden"}`;
        wrap.appendChild(commentBox);

        function executeAndRender() {
            const text = ta.value;
            const results = {};
            (task.data.toolsToRun || []).forEach((fnName) => {
                if (typeof TOOLS[fnName] === "function") {
                    results[fnName] = TOOLS[fnName](text);
                }
            });
            resultsGrid.innerHTML = Object.entries(results).map(([name, val]) => `
                <div class="tool-result-card">
                    <h4>@mcp.tool() ${escapeHtml(name)}</h4>
                    <pre class="tool-result-pre">${escapeHtml(JSON.stringify(val, null, 2))}</pre>
                </div>
            `).join("");
            commentBox.innerHTML = `<strong>🤖 Synthèse simulée (mesures réelles tools.js) :</strong><br>${formatAgentDiagnostic(text, results)}`;
            resultsGrid.classList.remove("hidden");
            commentBox.classList.remove("hidden");
            state.answers[task.id].ran = true;
            state.answers[task.id].text = text;
            saveState(false);
        }

        if (saved.ran || state.solvedTasks[task.id]) {
            executeAndRender();
        }

        runBtn.addEventListener("click", () => {
            executeAndRender();
            if (task.data.requireRunOnly && ta.value.trim().length >= 5) {
                markTaskSolved(step, task, card, feedbackEl, task.explanation);
            }
        });

        body.appendChild(wrap);

        if (!task.data.requireRunOnly) {
            const qWrap = document.createElement("div");
            qWrap.className = "qcm-options";
            qWrap.innerHTML = `<strong style="font-size:0.86rem">${escapeHtml(task.data.question)}</strong>`;
            task.data.options.forEach((optText, idx) => {
                const lbl = document.createElement("label");
                lbl.className = "qcm-option";
                lbl.innerHTML = `
                    <input type="radio" name="tlab_${task.id}" value="${idx}" ${saved.selected === idx ? "checked" : ""}>
                    <span>${escapeHtml(optText)}</span>
                `;
                lbl.querySelector("input").addEventListener("change", () => {
                    state.answers[task.id].selected = idx;
                    saveState(false);
                });
                qWrap.appendChild(lbl);
            });
            body.appendChild(qWrap);

            const validateBtn = document.createElement("button");
            validateBtn.type = "button";
            validateBtn.className = "btn btn-primary";
            validateBtn.textContent = "✅ Valider l'observation";
            validateBtn.addEventListener("click", () => {
                executeAndRender();
                if (state.answers[task.id].selected === task.data.correctOption) {
                    markTaskSolved(step, task, card, feedbackEl, task.explanation);
                } else {
                    showTaskError(feedbackEl, "Exécutez les outils sur le texte de référence du TP puis sélectionnez les mesures exactes observées.");
                }
            });
            actions.appendChild(validateBtn);
        } else {
            const validateBtn = document.createElement("button");
            validateBtn.type = "button";
            validateBtn.className = "btn btn-primary";
            validateBtn.textContent = "✅ Valider mon essai (my_writing)";
            validateBtn.addEventListener("click", () => {
                if (ta.value.trim().length < 10) {
                    showTaskError(feedbackEl, "Saisissez au moins 10 caractères pour tester votre texte.");
                    return;
                }
                executeAndRender();
                markTaskSolved(step, task, card, feedbackEl, task.explanation);
            });
            actions.appendChild(validateBtn);
        }
    }

    // =========================================================================
    // 6. ZONE 3 : SCHÉMA MCP SVG, TUILES OUTILS & CODE CUMULÉ (2 ONGLETS)
    // =========================================================================
    function getAllUnlockedNodes() {
        const set = new Set();
        DATA.steps.forEach((s) => {
            if (state.completedSteps.includes(s.id)) {
                (s.svgUnlock || []).forEach(n => set.add(n));
            }
        });
        return set;
    }

    function renderRightBuilder(step) {
        const unlocked = getAllUnlockedNodes();

        el.mcpSvgContainer.innerHTML = `
            <svg viewBox="0 0 430 140" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Architecture Agent LangGraph <-> Client MCP <-> Serveur MCP">
                <defs>
                    <marker id="mcpArr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                        <path d="M 0 1 L 10 5 L 0 9 z" fill="#38bdf8"/>
                    </marker>
                </defs>

                <!-- Flèches bidirectionnelles -->
                <line class="svg-edge ${unlocked.has("edge-agent-client") ? "lit" : ""}" x1="126" y1="62" x2="152" y2="62" stroke="#475569" stroke-width="2.2" marker-start="url(#mcpArr)" marker-end="url(#mcpArr)"/>
                <line class="svg-edge ${unlocked.has("edge-client-server") ? "lit" : ""}" x1="276" y1="62" x2="302" y2="62" stroke="#475569" stroke-width="2.2" marker-start="url(#mcpArr)" marker-end="url(#mcpArr)"/>

                <!-- Composant 1 : Agent LangGraph -->
                <g class="svg-node ${unlocked.has("box-agent") ? "lit" : ""}">
                    <rect x="8" y="28" width="116" height="68" rx="10" fill="#1e293b" stroke="#475569"/>
                    <text x="66" y="52" text-anchor="middle" fill="#f8fafc" font-size="10.5" font-weight="800">Agent LangGraph</text>
                    <text x="66" y="67" text-anchor="middle" fill="#94a3b8" font-size="8.2">Cerveau Gemini 3</text>
                    <text x="66" y="81" text-anchor="middle" fill="#38bdf8" font-size="7.8">create_react_agent</text>
                </g>

                <!-- Composant 2 : Client MCP -->
                <g class="svg-node ${unlocked.has("box-client") ? "lit" : ""}">
                    <rect x="154" y="28" width="120" height="68" rx="10" fill="#1e293b" stroke="#475569"/>
                    <text x="214" y="52" text-anchor="middle" fill="#f8fafc" font-size="10.5" font-weight="800">Client MCP</text>
                    <text x="214" y="67" text-anchor="middle" fill="#94a3b8" font-size="8">langchain-mcp-adapters</text>
                    <text x="214" y="81" text-anchor="middle" fill="#f59e0b" font-size="7.8">transport stdio</text>
                </g>

                <!-- Composant 3 : Serveur MCP FastMCP -->
                <g class="svg-node ${unlocked.has("box-server") ? "lit" : ""}">
                    <rect x="304" y="28" width="118" height="68" rx="10" fill="#1e293b" stroke="#475569"/>
                    <text x="363" y="52" text-anchor="middle" fill="#f8fafc" font-size="10.5" font-weight="800">Serveur FastMCP</text>
                    <text x="363" y="67" text-anchor="middle" fill="#94a3b8" font-size="8">writing_server.py</text>
                    <text x="363" y="81" text-anchor="middle" fill="#10b981" font-size="7.8">@mcp.tool() déterministes</text>
                </g>

                <text x="214" y="122" text-anchor="middle" fill="#94a3b8" font-size="8.5">L'agent raisonne • Le client parle MCP • Le serveur exécute les outils</text>
            </svg>
        `;

        const toolDefs = [
            { id: "tool-word_count", name: "word_count" },
            { id: "tool-readability_score", name: "readability_score" },
            { id: "tool-find_weak_words", name: "find_weak_words" },
            { id: "tool-find_long_sentences", name: "find_long_sentences" },
            { id: "tool-find_repeated_words", name: "find_repeated_words (+Ex.1)", isNew: true }
        ];
        el.toolTilesGrid.innerHTML = toolDefs.map(t => `
            <span class="tool-tile ${unlocked.has(t.id) ? "lit" : ""} ${t.isNew ? "is-new" : ""}">
                ${unlocked.has(t.id) ? "✓" : "○"} ${escapeHtml(t.name)}
            </span>
        `).join("");

        el.tabServerCodeBtn.classList.toggle("active", state.codeTab === "server");
        el.tabNotebookCodeBtn.classList.toggle("active", state.codeTab === "notebook");
        el.tabServerCodeBtn.setAttribute("aria-selected", String(state.codeTab === "server"));
        el.tabNotebookCodeBtn.setAttribute("aria-selected", String(state.codeTab === "notebook"));

        el.cumulativeCodeBlock.textContent = state.codeTab === "server"
            ? buildCumulativeServerCode()
            : buildCumulativeNotebookCode();
    }

    function renderFinalSummary() {
        const score = Math.min(20, Math.round((state.completedSteps.length / TOTAL_STEPS) * 20 * 100) / 100);
        el.finalSummaryPanel.innerHTML = `
            <h3 style="margin-top:0;color:var(--emerald)">🏆 Parcours TP4 terminé ! Assistant de Rédaction MCP &amp; LangGraph</h3>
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
            <div style="display:flex;gap:8px;flex-wrap:wrap">
                <button type="button" id="summaryCopyServerBtn" class="btn btn-success">📋 Copier writing_server.py</button>
                <button type="button" id="summaryCopyNbBtn" class="btn btn-primary">📋 Copier le Notebook</button>
            </div>
        `;
        const sBtn = document.getElementById("summaryCopyServerBtn");
        const nBtn = document.getElementById("summaryCopyNbBtn");
        if (sBtn) sBtn.addEventListener("click", () => copyText(buildCumulativeServerCode(), "Code writing_server.py copié !"));
        if (nBtn) nBtn.addEventListener("click", () => copyText(buildCumulativeNotebookCode(), "Code Notebook copié !"));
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
        try {
            document.execCommand("copy");
            showToast(successMsg);
        } catch (_) {
            showToast("Copie impossible automatiquement.");
        }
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
        if (state.currentStep > 1) {
            state.currentStep -= 1;
            state._userChoseCodeTab = false;
            renderAll();
        }
    });

    el.nextStepBtn.addEventListener("click", () => {
        if (state.currentStep < TOTAL_STEPS && state.completedSteps.includes(state.currentStep)) {
            state.currentStep += 1;
            state._userChoseCodeTab = false;
            renderAll();
        }
    });

    el.tabServerCodeBtn.addEventListener("click", () => {
        state.codeTab = "server";
        state._userChoseCodeTab = true;
        renderRightBuilder(getStepById(state.currentStep));
    });

    el.tabNotebookCodeBtn.addEventListener("click", () => {
        state.codeTab = "notebook";
        state._userChoseCodeTab = true;
        renderRightBuilder(getStepById(state.currentStep));
    });

    el.copyCumulativeBtn.addEventListener("click", () => {
        const txt = state.codeTab === "server" ? buildCumulativeServerCode() : buildCumulativeNotebookCode();
        copyText(txt, `Code ${state.codeTab === "server" ? "writing_server.py" : "Notebook"} copié !`);
    });

    el.themeToggleBtn.addEventListener("click", () => {
        applyTheme(state.theme === "dark" ? "light" : "dark");
        saveState(false);
    });

    el.resetProgressBtn.addEventListener("click", () => {
        if (!confirm("Voulez-vous vraiment réinitialiser toute votre progression sur l'atelier TP4 ?")) return;
        const keepTheme = state.theme;
        state = {
            currentStep: 1,
            completedSteps: [],
            solvedTasks: {},
            hintsUsed: {},
            answers: {},
            theme: keepTheme,
            codeTab: "server"
        };
        try {
            localStorage.removeItem(STORAGE_KEY);
        } catch (_) {}
        saveState(true);
        renderAll();
        showToast("Progression TP4 réinitialisée.");
    });

    if (el.syncPlatformBtn) {
        el.syncPlatformBtn.addEventListener("click", () => {
            emitProgressToPlatform();
            showToast("Progression TP4 envoyée vers votre espace EdTech !");
        });
    }

    document.addEventListener("keydown", (e) => {
        if (e.altKey && e.key === "ArrowRight") {
            if (!el.nextStepBtn.disabled) el.nextStepBtn.click();
        } else if (e.altKey && e.key === "ArrowLeft") {
            if (!el.prevStepBtn.disabled) el.prevStepBtn.click();
        }
    });

    loadState();
    renderAll();
})();
