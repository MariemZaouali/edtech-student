/**
 * MOTEUR INTERACTIF — TP3 PROMPT ENGINEERING & AGENT REACT GEMINI
 * Application statique Vanilla JS (0 build, 0 clé API, 0 appel réseau).
 */

(function () {
    "use strict";

    const DATA = window.TP3_DATA;
    if (!DATA || !Array.isArray(DATA.steps)) {
        console.error("TP3_DATA introuvable.");
        return;
    }

    const STORAGE_KEY = "tp3_gemini_agent_builder_v1";
    const TOTAL_STEPS = DATA.steps.length;

    // État global
    let state = {
        currentStep: 1,
        completedSteps: [],     // [1, 2, ...]
        solvedTasks: {},        // { "1A": true, ... }
        hintsUsed: {},          // { "1": 0, ... }
        answers: {},            // { "1A": {...}, ... }
        theme: "dark",
        svgTab: "overview"      // "overview" | "langgraph"
    };

    // État temporaire UI pour drag & drop clavier/clic
    let selectedDragChip = null; // { taskId, itemId }
    let dragPayload = null;      // { taskId, itemId, kind }

    // Références DOM
    const el = {
        headerProgressText: document.getElementById("headerProgressText"),
        headerProgressBar: document.getElementById("headerProgressBar"),
        stepperCount: document.getElementById("stepperCount"),
        globalProgressPct: document.getElementById("globalProgressPct"),
        globalProgressBar: document.getElementById("globalProgressBar"),
        stepperList: document.getElementById("stepperList"),
        stepTpPartBadge: document.getElementById("stepTpPartBadge"),
        stepExerciseBadge: document.getElementById("stepExerciseBadge"),
        stepBridgeBadge: document.getElementById("stepBridgeBadge"),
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
        tabOverviewSvg: document.getElementById("tabOverviewSvg"),
        tabLangGraphSvg: document.getElementById("tabLangGraphSvg"),
        overviewSvgContainer: document.getElementById("overviewSvgContainer"),
        langgraphSvgContainer: document.getElementById("langgraphSvgContainer"),
        svgCaption: document.getElementById("svgCaption"),
        asciiGraphDetails: document.getElementById("asciiGraphDetails"),
        asciiGraphPre: document.getElementById("asciiGraphPre"),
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
        const payload = {
            currentStep: state.currentStep,
            completedSteps: state.completedSteps,
            hintsUsed: state.hintsUsed,
            answers: state.answers,
            finalCode: buildCumulativeCode()
        };
        const msg = { type: "TP3_PROGRESS_UPDATE", payload };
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
        if (data && data.type === "TP3_LOAD_PROGRESS" && data.payload) {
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
            showToast("Progression restaurée depuis votre compte EdTech.");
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
        setTimeout(() => {
            div.remove();
        }, 3200);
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
            if (state.completedSteps.includes(step.id) || step.id === 1 && isStepDone(step)) {
                parts.push(`# === Étape ${step.id} : ${step.tpPart} ===\n${step.codeCumulative.trim()}`);
            }
        });
        if (parts.length === 0) {
            return "# Validez l'étape 1 pour commencer à assembler le code Python de votre agent...";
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
        return blankDef.accepted.some((acc) => {
            const normAcc = normalizeToken(acc);
            return raw === acc || normUser === normAcc;
        });
    }

    // Mélange déterministe stable pour les listes à ordonner / associer
    function deterministicShuffle(arr, seedStr) {
        const copy = arr.slice();
        let h = 0;
        for (let i = 0; i < seedStr.length; i++) {
            h = ((h << 5) - h + seedStr.charCodeAt(i)) | 0;
        }
        for (let i = copy.length - 1; i > 0; i--) {
            h = (h * 1664525 + 1013904223) | 0;
            const j = Math.abs(h) % (i + 1);
            const tmp = copy[i];
            copy[i] = copy[j];
            copy[j] = tmp;
        }
        return copy;
    }

    // =========================================================================
    // 3. RENDU GLOBAL & STEPPER (ZONE 1)
    // =========================================================================
    function renderAll() {
        const step = getStepById(state.currentStep);
        if (step.id >= 9 && state.svgTab === "overview" && !state._userChoseSvgTab) {
            state.svgTab = "langgraph";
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
        let lastPart = "";

        DATA.steps.forEach((step) => {
            if (step.tpPart !== lastPart) {
                lastPart = step.tpPart;
                const grp = document.createElement("div");
                grp.className = "stepper-group-label";
                grp.textContent = step.tpPart;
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
                ${step.isBridge ? '<span class="bridge-badge">Passerelle</span>' : ""}
            `;

            btn.addEventListener("click", () => {
                if (!unlocked) return;
                state.currentStep = step.id;
                state._userChoseSvgTab = false;
                renderAll();
            });

            el.stepperList.appendChild(btn);
        });
    }

    // =========================================================================
    // 4. RENDU DE L'ESPACE DE TRAVAIL (ZONE 2)
    // =========================================================================
    function renderWorkspace(step) {
        el.stepTpPartBadge.textContent = step.isBridge
            ? "Extension du TP • Passerelle LangChain → LangGraph"
            : `Correspond à la ${step.tpPart} du TP`;
        el.stepNumberBadge.textContent = `Étape ${step.id} / ${TOTAL_STEPS}`;
        el.stepTitle.textContent = `${step.id}. ${step.title}`;
        el.stepObjective.textContent = step.objective;

        if (step.exerciseLabel) {
            el.stepExerciseBadge.textContent = step.exerciseLabel;
            el.stepExerciseBadge.classList.remove("hidden");
        } else {
            el.stepExerciseBadge.classList.add("hidden");
        }

        if (step.isBridge) {
            el.stepBridgeBadge.classList.remove("hidden");
        } else {
            el.stepBridgeBadge.classList.add("hidden");
        }

        el.stepConceptBox.innerHTML = step.conceptBox || "";

        // Rendu des sous-tâches
        el.tasksContainer.innerHTML = "";
        step.tasks.forEach((task) => {
            el.tasksContainer.appendChild(renderTaskCard(step, task));
        });

        // Indices progressifs de l'étape
        const allHints = collectStepHints(step);
        const usedCount = state.hintsUsed[String(step.id)] || 0;
        el.hintCountLabel.textContent = `${Math.min(usedCount, 3)}`;
        el.hintBtn.disabled = usedCount >= Math.min(3, allHints.length);
        renderHintsDrawer(allHints, usedCount);

        // Navigation & "Ce qu'il faut retenir"
        const done = state.completedSteps.includes(step.id);
        el.prevStepBtn.disabled = step.id <= 1;
        el.nextStepBtn.disabled = !done || step.id >= TOTAL_STEPS;

        if (done && Array.isArray(step.takeaway)) {
            el.takeawayList.innerHTML = step.takeaway.map(t => `<li>${escapeHtml(t)}</li>`).join("");
            el.takeawayBox.classList.remove("hidden");
        } else {
            el.takeawayBox.classList.add("hidden");
        }

        // Récapitulatif final à l'étape 13 une fois validée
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
    // 5. GÉNÉRATEUR DES 8 TYPES D'EXERCICES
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
            case "debug-click":
                buildDebugClickTask(step, task, card, body, actions, feedbackEl);
                break;
            default:
                body.textContent = "Type d'exercice inconnu.";
        }

        return card;
    }

    // --- 5.1 FILL-CODE ---
    function buildFillCodeTask(step, task, card, body, actions, feedbackEl) {
        const saved = state.answers[task.id] || {};
        const pre = document.createElement("div");
        pre.className = "code-editor-block";

        // Remplacement sûr des {{id}} par des inputs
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
                showTaskError(feedbackEl, specificErr || "Un ou plusieurs champs sont incomplets ou incorrects (encadrés en rouge). Utilisez les indices si besoin.");
            }
        });
        actions.appendChild(validateBtn);
    }

    // --- 5.2 MATCH-PAIRS ---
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
            let allOk = true;
            pairs.forEach((p, idx) => {
                if (cur[idx] !== p.right) allOk = false;
            });
            if (allOk) {
                markTaskSolved(step, task, card, feedbackEl, task.explanation);
            } else {
                showTaskError(feedbackEl, "Certaines associations ne correspondent pas encore. Relisez attentivement les rôles.");
            }
        });
        actions.appendChild(validateBtn);
    }

    // --- 5.3 ORDER-ITEMS (Drag & Drop + Clavier/Boutons ▲▼) ---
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
                row.addEventListener("dragover", (e) => {
                    e.preventDefault();
                });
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

    // --- 5.4 DRAG-BUCKETS (Glisser-déposer natif + Clic / Clavier accessible) ---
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
            chip.title = "Glissez vers une colonne, ou cliquez pour sélectionner puis cliquez sur la colonne cible";

            chip.addEventListener("dragstart", () => {
                dragPayload = { taskId: task.id, itemId: item.id, kind: "bucket" };
            });
            chip.addEventListener("click", (e) => {
                e.stopPropagation();
                if (isSel) {
                    selectedDragChip = null;
                } else {
                    selectedDragChip = { taskId: task.id, itemId: item.id };
                }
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

            pool.addEventListener("dragover", (e) => e.preventDefault());
            pool.addEventListener("drop", (e) => {
                e.preventDefault();
                if (dragPayload && dragPayload.kind === "bucket" && dragPayload.taskId === task.id) {
                    placeItem(dragPayload.itemId, null);
                }
            });

            task.data.buckets.forEach((b) => {
                const dz = document.createElement("div");
                dz.className = "bucket-dropzone";
                dz.tabIndex = 0;
                dz.setAttribute("role", "region");
                dz.setAttribute("aria-label", `Colonne ${b.label}`);
                dz.innerHTML = `<h4 class="bucket-title">${escapeHtml(b.label)}</h4>`;

                const inside = task.data.items.filter(it => placements[it.id] === b.id);
                inside.forEach(it => dz.appendChild(createChip(it)));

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
            const missing = task.data.items.some(it => !placements[it.id]);
            if (missing) {
                showTaskError(feedbackEl, "Placez toutes les cartes dans une des deux colonnes avant de valider.");
                return;
            }
            const wrong = task.data.items.filter(it => placements[it.id] !== it.bucket);
            if (wrong.length === 0) {
                markTaskSolved(step, task, card, feedbackEl, task.explanation);
            } else {
                showTaskError(feedbackEl, `${wrong.length} carte(s) mal placée(s) (ex. "${wrong[0].label}"). Vérifiez la distinction linéaire vs graphe à cycles.`);
            }
        });
        actions.appendChild(validateBtn);
    }

    // --- 5.5 QCM ---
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
                showTaskError(feedbackEl, "Ce n'est pas la bonne réponse. Relisez la consigne ou consultez un indice.");
            }
        });
        actions.appendChild(validateBtn);
    }

    // --- 5.6 CHECKLIST-PROMPT ---
    function buildChecklistPromptTask(step, task, card, body, actions, feedbackEl) {
        const savedText = typeof state.answers[task.id] === "string"
            ? state.answers[task.id]
            : (task.data.defaultText || "");
        state.answers[task.id] = savedText;

        const ta = document.createElement("textarea");
        ta.className = "prompt-textarea";
        ta.value = savedText;
        ta.setAttribute("aria-label", "Rédaction du system_message");

        const checksDiv = document.createElement("div");
        checksDiv.className = "qcm-options";

        function evaluateChecks(txt) {
            return task.data.checks.map((c) => {
                const re = new RegExp(c.regex, "i");
                return { label: c.label, ok: re.test(txt) };
            });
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
        validateBtn.textContent = "✅ Valider le system_message";
        validateBtn.addEventListener("click", () => {
            const res = evaluateChecks(ta.value);
            if (res.every(r => r.ok)) {
                markTaskSolved(step, task, card, feedbackEl, task.explanation);
            } else {
                showTaskError(feedbackEl, "Vérifiez que toutes les règles de la checklist sont bien présentes dans votre system_message.");
            }
        });
        actions.appendChild(validateBtn);
    }

    // --- 5.7 CONSOLE-SIM ---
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

        const consoleEl = document.createElement("pre");
        consoleEl.className = `sim-console ${state.solvedTasks[task.id] ? "" : "hidden"}`;
        consoleEl.textContent = task.data.simOutput;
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

        simBtn.addEventListener("click", () => {
            consoleEl.classList.remove("hidden");
        });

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

    // --- 5.8 DEBUG-CLICK (Cliquer la ligne fautive + choisir correction) ---
    function buildDebugClickTask(step, task, card, body, actions, feedbackEl) {
        if (!state.answers[task.id] || typeof state.answers[task.id] !== "object") {
            state.answers[task.id] = {};
        }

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
                    lBtn.classList.add("selected");
                    saveState(false);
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
                lbl.innerHTML = `
                    <input type="radio" name="dbg_${c.id}" value="${fIdx}" ${cur.fix === fIdx ? "checked" : ""}>
                    <span>${escapeHtml(fText)}</span>
                `;
                lbl.querySelector("input").addEventListener("change", () => {
                    state.answers[task.id][c.id].fix = fIdx;
                    saveState(false);
                });
                fixesWrap.appendChild(lbl);
            });
            box.appendChild(fixesWrap);
            body.appendChild(box);
        });

        const validateBtn = document.createElement("button");
        validateBtn.type = "button";
        validateBtn.className = "btn btn-primary";
        validateBtn.textContent = "✅ Valider les 3 diagnostics";
        validateBtn.addEventListener("click", () => {
            const all = state.answers[task.id];
            const badCase = task.data.cases.find((c) => {
                const a = all[c.id] || {};
                return a.line !== c.faultyLineIndex || a.fix !== c.correctFixIndex;
            });
            if (!badCase) {
                markTaskSolved(step, task, card, feedbackEl, task.explanation);
            } else {
                showTaskError(feedbackEl, `Vérifiez "${badCase.title}" : cliquez exactement sur la ligne fautive et sélectionnez la bonne correction.`);
            }
        });
        actions.appendChild(validateBtn);
    }

    // =========================================================================
    // 6. ZONE 3 : SCHÉMA SVG DYNAMIQUE, GRAPHE LANGGRAPH & CODE CUMULÉ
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

        // Onglets SVG
        el.tabOverviewSvg.classList.toggle("active", state.svgTab === "overview");
        el.tabLangGraphSvg.classList.toggle("active", state.svgTab === "langgraph");
        el.overviewSvgContainer.classList.toggle("hidden", state.svgTab !== "overview");
        el.langgraphSvgContainer.classList.toggle("hidden", state.svgTab !== "langgraph");

        // SVG Vue d'ensemble : Question -> prep -> [ LLM <-> Outil ] -> extract -> Réponse
        el.overviewSvgContainer.innerHTML = `
            <svg viewBox="0 0 420 190" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Architecture globale de l'agent LCEL et LangGraph">
                <defs>
                    <marker id="arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                        <path d="M 0 1 L 10 5 L 0 9 z" fill="#64748b"/>
                    </marker>
                </defs>
                <!-- Lignes de liaison -->
                <line x1="74" y1="55" x2="96" y2="55" stroke="#64748b" stroke-width="2" marker-end="url(#arr)"/>
                <line x1="158" y1="55" x2="184" y2="55" stroke="#64748b" stroke-width="2" marker-end="url(#arr)"/>
                <line x1="254" y1="55" x2="280" y2="55" stroke="#64748b" stroke-width="2" marker-end="url(#arr)"/>
                <line x1="344" y1="55" x2="362" y2="55" stroke="#64748b" stroke-width="2" marker-end="url(#arr)"/>
                <!-- Boucle LLM <-> Outil -->
                <path d="M 205 82 L 205 120" stroke="#38bdf8" stroke-width="2" marker-end="url(#arr)"/>
                <path d="M 233 120 L 233 82" stroke="#10b981" stroke-width="2" marker-end="url(#arr)"/>

                <g class="svg-node ${unlocked.has("node-question") ? "lit" : ""}">
                    <rect x="8" y="34" width="66" height="42" rx="8" fill="#1e293b" stroke="#475569"/>
                    <text x="41" y="59" text-anchor="middle" fill="#f8fafc" font-size="10" font-weight="700">Question</text>
                </g>
                <g class="svg-node ${unlocked.has("node-prep") ? "lit" : ""}">
                    <rect x="96" y="34" width="62" height="42" rx="8" fill="#1e293b" stroke="#475569"/>
                    <text x="127" y="59" text-anchor="middle" fill="#f8fafc" font-size="10" font-weight="700">prep</text>
                </g>
                <g class="svg-node ${unlocked.has("node-llm") ? "lit" : ""}">
                    <rect x="184" y="30" width="70" height="50" rx="10" fill="#1e293b" stroke="#475569"/>
                    <text x="219" y="53" text-anchor="middle" fill="#f8fafc" font-size="11" font-weight="800">LLM</text>
                    <text x="219" y="67" text-anchor="middle" fill="#94a3b8" font-size="8">Gemini</text>
                </g>
                <g class="svg-node ${unlocked.has("node-tools") ? "lit" : ""}">
                    <rect x="180" y="122" width="78" height="44" rx="10" fill="#1e293b" stroke="#475569"/>
                    <text x="219" y="143" text-anchor="middle" fill="#f8fafc" font-size="10" font-weight="800">Outil</text>
                    <text x="219" y="156" text-anchor="middle" fill="#94a3b8" font-size="8">@tool</text>
                </g>
                <g class="svg-node ${unlocked.has("node-extract") ? "lit" : ""}">
                    <rect x="280" y="34" width="64" height="42" rx="8" fill="#1e293b" stroke="#475569"/>
                    <text x="312" y="59" text-anchor="middle" fill="#f8fafc" font-size="10" font-weight="700">extract</text>
                </g>
                <g class="svg-node ${unlocked.has("node-answer") ? "lit" : ""}">
                    <rect x="362" y="34" width="52" height="42" rx="8" fill="#1e293b" stroke="#475569"/>
                    <text x="388" y="59" text-anchor="middle" fill="#f8fafc" font-size="10" font-weight="700">Réponse</text>
                </g>
            </svg>
        `;

        // SVG Graphe LangGraph détaillé (animé à l'étape 9+)
        const hasStep9 = state.completedSteps.includes(9);
        const a9 = state.answers["9C"] || {};
        const edgeStartLit = hasStep9 || normalizeToken(a9.b4) === "START";
        const edgeCondLit = hasStep9 || normalizeToken(a9.b5) === "add_conditional_edges";
        const edgeLoopLit = hasStep9 || normalizeToken(a9.b6) === "llm";
        const nodeToolsLit = hasStep9 || normalizeToken(a9.b3) === "ToolNode";

        el.langgraphSvgContainer.innerHTML = `
            <svg viewBox="0 0 380 245" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Graphe LangGraph StateGraph(MessagesState)">
                <defs>
                    <marker id="lgArr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                        <path d="M 0 1 L 10 5 L 0 9 z" fill="#38bdf8"/>
                    </marker>
                </defs>
                <!-- START -> llm -->
                <line class="svg-edge ${edgeStartLit ? "lit" : ""}" x1="190" y1="38" x2="190" y2="68" stroke="#475569" stroke-width="2" marker-end="url(#lgArr)"/>
                <!-- llm -> tools (tools_condition) -->
                <path class="svg-edge ${edgeCondLit ? "lit" : ""}" d="M 155 110 Q 95 135 95 164" fill="none" stroke="#475569" stroke-width="2" stroke-dasharray="5,4" marker-end="url(#lgArr)"/>
                <text x="72" y="132" fill="#f59e0b" font-size="9" font-weight="700">tool_calls</text>
                <!-- llm -> END (tools_condition) -->
                <path class="svg-edge ${edgeCondLit ? "lit" : ""}" d="M 225 110 Q 285 135 285 166" fill="none" stroke="#475569" stroke-width="2" stroke-dasharray="5,4" marker-end="url(#lgArr)"/>
                <text x="275" y="132" fill="#10b981" font-size="9" font-weight="700">sinon</text>
                <!-- tools -> llm (boucle de retour) -->
                <path class="svg-edge ${edgeLoopLit ? "lit" : ""}" d="M 140 185 Q 190 155 180 116" fill="none" stroke="#475569" stroke-width="2" marker-end="url(#lgArr)"/>
                <text x="188" y="152" fill="#a855f7" font-size="9" font-weight="700">retour</text>

                <g class="svg-node ${edgeStartLit ? "lit" : ""}">
                    <rect x="148" y="10" width="84" height="28" rx="14" fill="#1e293b" stroke="#475569"/>
                    <text x="190" y="28" text-anchor="middle" fill="#f8fafc" font-size="10" font-weight="800">START</text>
                </g>
                <g class="svg-node ${unlocked.has("node-llm") || hasStep9 ? "lit" : ""}">
                    <rect x="135" y="70" width="110" height="42" rx="10" fill="#1e293b" stroke="#475569"/>
                    <text x="190" y="89" text-anchor="middle" fill="#f8fafc" font-size="11" font-weight="800">llm</text>
                    <text x="190" y="103" text-anchor="middle" fill="#94a3b8" font-size="8">appeler_llm(state)</text>
                </g>
                <g class="svg-node ${nodeToolsLit ? "lit" : ""}">
                    <rect x="35" y="166" width="116" height="44" rx="10" fill="#1e293b" stroke="#475569"/>
                    <text x="93" y="186" text-anchor="middle" fill="#f8fafc" font-size="11" font-weight="800">tools</text>
                    <text x="93" y="200" text-anchor="middle" fill="#94a3b8" font-size="8">ToolNode([outil])</text>
                </g>
                <g class="svg-node ${edgeCondLit ? "lit" : ""}">
                    <rect x="242" y="168" width="86" height="36" rx="14" fill="#1e293b" stroke="#475569"/>
                    <text x="285" y="190" text-anchor="middle" fill="#f8fafc" font-size="10" font-weight="800">END</text>
                </g>
                <text x="190" y="234" text-anchor="middle" fill="#94a3b8" font-size="9">État partagé : MessagesState {"messages": [...]}</text>
            </svg>
        `;

        // Aperçu ASCII get_graph().draw_ascii()
        if (state.completedSteps.includes(9) || step.id >= 9) {
            el.asciiGraphDetails.classList.remove("hidden");
            el.asciiGraphPre.textContent = DATA.asciiGraphs.langgraph;
        } else if (state.completedSteps.includes(4) || step.id >= 4) {
            el.asciiGraphDetails.classList.remove("hidden");
            el.asciiGraphPre.textContent = DATA.asciiGraphs.lcel;
        } else {
            el.asciiGraphDetails.classList.add("hidden");
        }

        el.cumulativeCodeBlock.textContent = buildCumulativeCode();
    }

    function renderFinalSummary() {
        const doneBase = state.completedSteps.filter(id => id >= 1 && id <= 12).length;
        const hasBonus = state.completedSteps.includes(13);
        const indicativeScore = Math.min(20, Math.round(((doneBase / 12) * 18 + (hasBonus ? 2 : 0)) * 100) / 100);

        el.finalSummaryPanel.innerHTML = `
            <h3 style="margin-top:0;color:var(--emerald)">🏆 Parcours terminé ! Récapitulatif du TP3</h3>
            <p style="font-size:0.88rem">
                Étapes validées : <strong>${state.completedSteps.length} / ${TOTAL_STEPS}</strong>
                • Note indicative estimée : <strong>${indicativeScore.toFixed(2)} / 20</strong>
            </p>
            <table class="summary-table">
                <thead><tr><th>Concept</th><th>Ce que vous avez appris</th></tr></thead>
                <tbody>
                    ${DATA.summaryRows.map(r => `<tr><td><strong>${escapeHtml(r.concept)}</strong></td><td>${escapeHtml(r.learned)}</td></tr>`).join("")}
                </tbody>
            </table>
            <div style="display:flex;gap:8px;flex-wrap:wrap">
                <button type="button" id="summaryCopyFullCodeBtn" class="btn btn-success">📋 Copier tout le code Python</button>
            </div>
        `;
        const cBtn = document.getElementById("summaryCopyFullCodeBtn");
        if (cBtn) {
            cBtn.addEventListener("click", () => copyText(buildCumulativeCode(), "Code complet copié !"));
        }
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
            state._userChoseSvgTab = false;
            renderAll();
        }
    });

    el.nextStepBtn.addEventListener("click", () => {
        if (state.currentStep < TOTAL_STEPS && state.completedSteps.includes(state.currentStep)) {
            state.currentStep += 1;
            state._userChoseSvgTab = false;
            renderAll();
        }
    });

    el.tabOverviewSvg.addEventListener("click", () => {
        state.svgTab = "overview";
        state._userChoseSvgTab = true;
        renderRightBuilder(getStepById(state.currentStep));
    });

    el.tabLangGraphSvg.addEventListener("click", () => {
        state.svgTab = "langgraph";
        state._userChoseSvgTab = true;
        renderRightBuilder(getStepById(state.currentStep));
    });

    el.copyCumulativeBtn.addEventListener("click", () => {
        copyText(buildCumulativeCode(), "Code Python cumulé copié dans le presse-papiers !");
    });

    el.themeToggleBtn.addEventListener("click", () => {
        applyTheme(state.theme === "dark" ? "light" : "dark");
        saveState(false);
    });

    el.resetProgressBtn.addEventListener("click", () => {
        if (!confirm("Voulez-vous vraiment réinitialiser toute votre progression sur cet atelier ?")) return;
        const keepTheme = state.theme;
        state = {
            currentStep: 1,
            completedSteps: [],
            solvedTasks: {},
            hintsUsed: {},
            answers: {},
            theme: keepTheme,
            svgTab: "overview"
        };
        try {
            localStorage.removeItem(STORAGE_KEY);
        } catch (_) {}
        saveState(true);
        renderAll();
        showToast("Progression réinitialisée.");
    });

    if (el.syncPlatformBtn) {
        el.syncPlatformBtn.addEventListener("click", () => {
            emitProgressToPlatform();
            showToast("Progression envoyée vers votre espace EdTech !");
        });
    }

    document.addEventListener("keydown", (e) => {
        if (e.altKey && e.key === "ArrowRight") {
            if (!el.nextStepBtn.disabled) el.nextStepBtn.click();
        } else if (e.altKey && e.key === "ArrowLeft") {
            if (!el.prevStepBtn.disabled) el.prevStepBtn.click();
        }
    });

    // Initialisation
    loadState();
    renderAll();
})();
