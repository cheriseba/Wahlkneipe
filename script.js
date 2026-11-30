document.addEventListener("DOMContentLoaded", () => {
  const elements = {
    startScreen: document.getElementById("start-screen"),
    editionMenu: document.querySelector(".edition-menu"),
    editionMenuTitle: document.getElementById("edition-menu-title"),
    editionMenuSubtitle: document.getElementById("edition-menu-subtitle"),
    editionOptions: document.getElementById("edition-options"),
    startWahlomat: document.getElementById("start-wahlomat"),
    startPanelTitle: document.getElementById("start-panel-title"),
    startPanelSubtitle: document.getElementById("start-panel-subtitle"),
    startPanelDescription: document.getElementById("start-panel-description"),
    activeEditionSlider: document.getElementById("active-edition-slider"),
    activeEditionOptions: document.getElementById("active-edition-options"),
    startHint: document.getElementById("start-hint"),
    printingOverlay: document.getElementById("printing-overlay"),
    interruptOverlay: document.getElementById("interrupt-overlay"),
    shutdownConfirmOverlay: document.getElementById("shutdown-confirm-overlay"),
    infoOverlay: document.getElementById("info-overlay"),
    infoContent: document.getElementById("info-content"),
    infoHint: document.querySelector(".info-hint"),
    interruptRed: document.getElementById("interrupt-red"),
    interruptYellow: document.getElementById("interrupt-yellow"),
    interruptGreen: document.getElementById("interrupt-green"),
    container: document.querySelector(".container"),
    questionBox: document.querySelector(".question-box"),
    questionHeading: document.querySelector(".question-heading"),
    questionRule: document.querySelector(".question-rule"),
    header: document.getElementById("header"),
    question: document.getElementById("question"),
    questionNumber: document.getElementById("question-number"),
    questionTitle: document.getElementById("question-title"),
    questionStar: document.getElementById("question-star"),
    questionInfo: document.getElementById("question-info"),
    menuButton: document.getElementById("menu-button"),
    progressFill: document.getElementById("progress-fill"),
    progressMarkers: document.getElementById("progress-markers"),
    results: document.getElementById("results"),
    cocktailRecipe: document.getElementById("cocktail-recipe"),
    btnJa: document.getElementById("btnJa"),
    btnNeutral: document.getElementById("btnNeutral"),
    btnNein: document.getElementById("btnNein"),
    backButton: document.getElementById("back-button"),
    resultsContainer: document.getElementById("results-container"),
    quizEdition: document.getElementById("quiz-edition"),
    receiptThemeLink: document.getElementById("receipt-theme-link"),
    printingPhase: document.getElementById("printing-phase"),
    adminPanel: document.getElementById("admin-panel"),
    adminBackButton: document.getElementById("admin-back-button"),
    adminSubtitle: document.getElementById("admin-subtitle"),
    adminPasswordView: document.getElementById("admin-password-view"),
    adminPasswordDots: document.getElementById("admin-password-dots"),
    adminPasswordFeedback: document.getElementById("admin-password-feedback"),
    adminTreeView: document.getElementById("admin-tree-view"),
    adminTree: document.getElementById("admin-tree"),
    adminDetail: document.getElementById("admin-detail"),
  };

  const QUESTION_LOADERS = {
    "wahlomat-csv": loadWahlomatQuestionData,
  };

  const EVALUATION_LOADERS = {
    "cocktail-generator": loadCocktailEvaluationData,
    "wine-generator": loadWineEvaluationData,
    "ice-generator": loadIceEvaluationData,
  };

  const EVALUATORS = {
    "cocktail-generator": evaluateCocktailGenerator,
    "wine-generator": evaluateWineGenerator,
    "ice-generator": evaluateIceGenerator,
  };

  const state = {
    selectedElectionId: null,
    selectedElectionTitle: "",
    selectedVariantId: null,
    selectedVersionId: null,
    activeVersion: null,
    elections: [],
    electionsById: {},
    variants: {},
    versions: [],
    versionsById: {},
    quizStarted: false,
    isFinishing: false,
    currentQuestionIndex: 0,
    questions: [],
    profiles: [],
    answerById: {},
    prosConsByQuestion: {},
    evaluationType: "",
    evaluationInputs: null,
    userAnswers: [],
    starredQuestionIds: new Set(),
    rapidInputTimestamps: [],
    interruptPromptActive: false,
    interruptInputUnlockAt: 0,
    holdButtonTimer: null,
    holdButtonProgress: 0,
    backHoldTimer: null,
    backHoldTriggered: false,
    zHoldTimer: null,
    zHoldTriggered: false,
    zKeyDownForHold: false,
    versionChordKeys: new Set(),
    versionChordTimer: null,
    shutdownChordKeys: new Set(),
    shutdownChordTimer: null,
    shutdownConfirmActive: false,
    editionFocusIndex: 0,
    activeEditionSelection: false,
    activeEditionTargets: [],
    activeEditionIndex: 0,
    lastActiveEditionVariantId: null,
    selectionRequestId: 0,
    receiptPreviewOpen: false,
    adminMode: false,
    adminPasswordValue: "",
    adminPasswordAuthed: false,
    adminTreeNodes: [],
    adminTreeIndex: 0,
    adminSelectedNodePath: null,
    adminTreeGroupState: {},
    adminActionButtons: [],
    adminActionButtonIndex: -1,
    adminStats: null,
    adminStatsDirty: false,
    receiptResetChordKeys: new Set(),
    receiptResetChordTimer: null,
    testModeChordKeys: new Set(),
    testModeChordTimer: null,
    currentRoundTestMode: false,
    currentRoundCompleted: false,
  };

  const versionDataCache = {};
  const versionDataPromises = {};
  const receiptTemplateCache = {};
  const receiptTemplatePromises = {};
  const electionTitleCache = {};
  const electionTitlePromises = {};
  let receiptTemplateHtml = "";
  const RAPID_INPUT_WINDOW_MS = 1200;
  const RAPID_INPUT_COUNT_THRESHOLD = 6;
  const SHUTDOWN_CHORD_HOLD_MS = 10000;
  const INTERRUPT_INPUT_LOCK_MS = 700;
  const BACK_HOLD_DURATION_MS = 1500;
  const Z_HOLD_DURATION_MS = 3000;
  const VERSION_CHORD_HOLD_MS = 1000;
  const RECEIPT_RESET_CHORD_HOLD_MS = 3000;
  const TEST_MODE_CHORD_HOLD_MS = 3000;
  const ADMIN_MICRO_SCROLL_PX = 88;
  const ADMIN_RUNTIME_SESSION_ID = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  const ADMIN_PASSWORD = "sssqiq";
  const ADMIN_ENTRY_ID = "__admin__";
  const VERSION_CONFIG_FILE = "config/versions.json";
  const ELECTION_DATA_PATH_TOKEN = "{{electionDataPath}}";

  void initializeApp();

  async function initializeApp() {
    try {
      await Promise.all([loadVersionCatalog(), loadAdminStats()]);
      initializeAdminStartSession();
      renderElectionOptions();
      showEditionMenu();
      window.portfolioBridge?.markReady();
    } catch (error) {
      showLoadError(error);
    }
  }

  async function loadVersionCatalog() {
    const response = await fetch(VERSION_CONFIG_FILE);
    if (!response.ok) {
      throw new Error("Versionen konnten nicht geladen werden: " + VERSION_CONFIG_FILE);
    }

    const catalog = await response.json();
    const variants = catalog.variants || {};
    const configuredElections = Array.isArray(catalog.elections) ? catalog.elections : [];
    const discoveredElections =
      window.electionCatalog && typeof window.electionCatalog.discover === "function"
        ? await window.electionCatalog.discover()
        : [];
    const configuredById = new Map(
      configuredElections.map((election) => [String(election.id).toLowerCase(), election])
    );
    const elections = discoveredElections.map((discovered) => ({
      ...discovered,
      id: discovered.id,
      name: configuredById.get(discovered.id)?.name || discovered.name,
      variants:
        configuredById.get(discovered.id)?.variants || Object.keys(variants),
    }));
    configuredElections.forEach((election) => {
      const normalizedId = String(election.id).toLowerCase();
      if (!elections.some((entry) => entry.id === normalizedId)) {
        elections.push({ ...election, id: normalizedId });
      }
    });

    if (elections.length === 0) {
      throw new Error("Die Versionskonfiguration enthält keine Wahlen.");
    }

    state.elections = elections;
    state.electionsById = elections.reduce((accumulator, election) => {
      accumulator[election.id] = election;
      return accumulator;
    }, {});
    state.variants = variants;
    state.defaultElectionId = catalog.defaultElectionId;
    state.defaultVariantId = catalog.defaultVariantId;

    // Für Backwards-Compatibility: versions als kombinierte Liste erstellen
    state.versions = elections;
    state.versionsById = state.electionsById;
  }

  async function loadAdminStats() {
    if (!window.appStats || typeof window.appStats.load !== "function") {
      state.adminStats = createDefaultAdminStats();
      return;
    }

    try {
      const loaded = await window.appStats.load();
      state.adminStats = normalizeAdminStats(loaded);
    } catch (error) {
      console.error("Adminstatistiken konnten nicht geladen werden:", error);
      state.adminStats = createDefaultAdminStats();
    }
  }

  function createDefaultAdminStats() {
    return {
      meta: {
        version: 1,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      receiptRoll: {
        capacity: 800,
        count: 0,
        resets: 0,
        lastResetAt: null,
      },
      games: {
        totalValid: 0,
        byVariant: {},
        invalid: {
          aborted: 0,
          testMode: 0,
        },
        byElection: {},
        currentStart: createDefaultStartStats(),
      },
    };
  }

  function createDefaultStartStats() {
    return {
      startedAt: new Date().toISOString(),
      totalValid: 0,
      byVariant: {},
      invalid: {
        aborted: 0,
        testMode: 0,
      },
      byElection: {},
    };
  }

  function normalizeAdminStats(payload) {
    const defaults = createDefaultAdminStats();
    const source = payload && typeof payload === "object" ? payload : {};
    const stats = {
      ...defaults,
      ...source,
      meta: {
        ...defaults.meta,
        ...(source.meta || {}),
      },
      receiptRoll: {
        ...defaults.receiptRoll,
        ...(source.receiptRoll || {}),
      },
      games: {
        ...defaults.games,
        ...(source.games || {}),
      },
    };

    stats.games.invalid = {
      ...defaults.games.invalid,
      ...((source.games && source.games.invalid) || {}),
    };

    stats.games.byVariant =
      stats.games.byVariant && typeof stats.games.byVariant === "object"
        ? stats.games.byVariant
        : {};
    stats.games.byElection =
      stats.games.byElection && typeof stats.games.byElection === "object"
        ? stats.games.byElection
        : {};
    stats.games.currentStart = {
      ...createDefaultStartStats(),
      ...((stats.games.currentStart && typeof stats.games.currentStart === "object") ? stats.games.currentStart : {}),
    };
    stats.games.currentStart.invalid = {
      aborted: Number(stats.games.currentStart?.invalid?.aborted) || 0,
      testMode: Number(stats.games.currentStart?.invalid?.testMode) || 0,
    };
    stats.games.currentStart.byVariant =
      stats.games.currentStart.byVariant && typeof stats.games.currentStart.byVariant === "object"
        ? stats.games.currentStart.byVariant
        : {};
    stats.games.currentStart.byElection =
      stats.games.currentStart.byElection && typeof stats.games.currentStart.byElection === "object"
        ? stats.games.currentStart.byElection
        : {};

    return stats;
  }

  function initializeAdminStartSession() {
    const stats = normalizeAdminStats(state.adminStats);
    if (stats.meta.activeSessionId === ADMIN_RUNTIME_SESSION_ID) {
      state.adminStats = stats;
      return;
    }

    stats.meta.activeSessionId = ADMIN_RUNTIME_SESSION_ID;
    stats.meta.currentStartAt = new Date().toISOString();
    stats.games.currentStart = createDefaultStartStats();
    state.adminStats = stats;
    markAdminStatsDirty();
  }

  function ensureElectionBucket(targetByElection, electionId) {
    if (!targetByElection[electionId] || typeof targetByElection[electionId] !== "object") {
      targetByElection[electionId] = {};
    }

    const electionBucket = targetByElection[electionId];
    electionBucket.questions =
      electionBucket.questions && typeof electionBucket.questions === "object"
        ? electionBucket.questions
        : {};
    electionBucket.parties =
      electionBucket.parties && typeof electionBucket.parties === "object"
        ? electionBucket.parties
        : {};

    return electionBucket;
  }

  function applyQuestionStatsToElection(electionBucket) {
    state.questions.forEach((question, index) => {
      const questionKey = String(question.id);
      if (!electionBucket.questions[questionKey]) {
        electionBucket.questions[questionKey] = {
          title: question.title || `Frage ${index + 1}`,
          JA: 0,
          NEUTRAL: 0,
          NEIN: 0,
          total: 0,
        };
      }

      const answer = normalizeAnswer(state.userAnswers[index]);
      electionBucket.questions[questionKey][answer] += 1;
      electionBucket.questions[questionKey].total += 1;
    });
  }

  function applyPartyResultStatsToElection(electionBucket, results) {
    results.forEach((result, index) => {
      const partyName = result.party;
      if (!electionBucket.parties[partyName] || typeof electionBucket.parties[partyName] !== "object") {
        electionBucket.parties[partyName] = {};
      }

      const partyBucket = electionBucket.parties[partyName];
      partyBucket.totalPercentage = Number(partyBucket.totalPercentage) || 0;
      partyBucket.count = Number(partyBucket.count) || 0;
      partyBucket.firstPlace = Number(partyBucket.firstPlace) || 0;
      partyBucket.secondPlace = Number(partyBucket.secondPlace) || 0;
      partyBucket.positions =
        partyBucket.positions && typeof partyBucket.positions === "object"
          ? partyBucket.positions
          : {};
      const placementIndex = String(index + 1);
      partyBucket.totalPercentage += Number(result.percentage) || 0;
      partyBucket.count += 1;
      partyBucket.positions[placementIndex] = (Number(partyBucket.positions[placementIndex]) || 0) + 1;
      if (index === 0) {
        partyBucket.firstPlace += 1;
      }
      if (index === 1) {
        partyBucket.secondPlace += 1;
      }
    });
  }

  async function saveAdminStats() {
    if (!state.adminStatsDirty) {
      return;
    }

    if (!window.appStats || typeof window.appStats.save !== "function") {
      state.adminStatsDirty = false;
      return;
    }

    try {
      state.adminStats.meta.updatedAt = new Date().toISOString();
      state.adminStats = normalizeAdminStats(await window.appStats.save(state.adminStats));
      state.adminStatsDirty = false;
    } catch (error) {
      console.error("Adminstatistiken konnten nicht gespeichert werden:", error);
    }
  }

  function markAdminStatsDirty() {
    state.adminStatsDirty = true;
    void saveAdminStats();
  }

  function renderElectionOptions() {
    elements.editionOptions.innerHTML = "";
    elements.editionMenuTitle.textContent = "Wahlkneipe";
    elements.editionMenuSubtitle.textContent = "Wähle deine Wahl";

    const defaultElectionIndex = state.elections.findIndex(
      (election) => election.id === state.defaultElectionId
    );
    state.editionFocusIndex = defaultElectionIndex >= 0 ? defaultElectionIndex : 0;

    state.elections.forEach((election, index) => {
      const button = document.createElement("button");
      button.className = "edition-option edition-option-selectable";
      button.type = "button";
      button.dataset.electionId = election.id;
      button.classList.toggle(
        "edition-option-active",
        index === state.editionFocusIndex
      );

      const title = document.createElement("span");
      title.className = "edition-option-title";
      title.textContent = election.name || election.id;

      const status = document.createElement("span");
      status.className = "edition-option-status";
      status.textContent = "Wählen";

      button.appendChild(title);
      button.appendChild(status);
      button.addEventListener("click", () => {
        selectElection(election.id);
      });

      elements.editionOptions.appendChild(button);
    });
    updateEditionFocus();
  }

  function selectElection(electionId) {
    const election = state.electionsById[electionId];
    if (!election) {
      return;
    }

    state.selectedElectionId = electionId;
    renderVariantOptions(election);
  }

  function renderVariantOptions(election) {
    elements.editionOptions.innerHTML = "";
    state.editionFocusIndex = 0;
    elements.editionMenuTitle.textContent = "Wahlkneipe";
    elements.editionMenuSubtitle.textContent = `${election.name} – Wähle deine Edition`;

    const variantIds = election.variants || [];
    variantIds.forEach((variantId, index) => {
      const variant = state.variants[variantId];
      if (!variant) {
        return;
      }

      const isAvailable = variant.available !== false;
      const button = document.createElement("button");
      button.className = "edition-option";
      button.type = "button";
      button.dataset.variantId = variantId;
      button.disabled = !isAvailable;
      button.setAttribute("aria-disabled", String(!isAvailable));
      button.classList.toggle("edition-option-selectable", isAvailable);
      button.classList.toggle("edition-option-disabled", !isAvailable);
      button.title = isAvailable ? "" : "Noch nicht verfügbar";

      const title = document.createElement("span");
      title.className = "edition-option-title";
      title.textContent = variant.title || variantId;

      const status = document.createElement("span");
      status.className = "edition-option-status";
      status.textContent = isAvailable ? (variant.status || "Jetzt spielen") : (variant.status || "Geplant");

      button.appendChild(title);
      button.appendChild(status);
      button.addEventListener("click", () => {
        if (!isAvailable) {
          return;
        }
        void selectVariant(election.id, variantId).catch(showLoadError);
      });

      elements.editionOptions.appendChild(button);
    });

    const adminButton = document.createElement("button");
    adminButton.className = "edition-option edition-option-admin edition-option-selectable";
    adminButton.type = "button";
    adminButton.dataset.adminEntry = ADMIN_ENTRY_ID;
    adminButton.innerHTML = '<span class="edition-option-title">Adminbereich</span><span class="edition-option-status">Statistik &amp; Daten</span>';
    adminButton.addEventListener("click", () => {
      openAdminPanel();
    });
    elements.editionOptions.appendChild(adminButton);

    // Zürück-Button zu Elections hinzufügen
    const backButton = document.createElement("button");
    backButton.className = "edition-option edition-option-back edition-option-selectable";
    backButton.type = "button";
    backButton.innerHTML = '<span class="edition-option-title">← Zurück</span>';
    backButton.addEventListener("click", () => {
      renderElectionOptions();
    });
    elements.editionOptions.appendChild(backButton);
    updateEditionFocus();
  }

  function getEditionButtons() {
    return [...elements.editionOptions.querySelectorAll("button.edition-option")]
      .filter((button) => !button.disabled);
  }

  function updateEditionFocus() {
    const buttons = getEditionButtons();
    if (buttons.length === 0) {
      return;
    }
    state.editionFocusIndex = Math.max(0, Math.min(state.editionFocusIndex, buttons.length - 1));
    buttons.forEach((button, index) => {
      button.classList.toggle("edition-option-active", index === state.editionFocusIndex);
    });
  }

  function moveEditionFocus(direction) {
    const buttons = getEditionButtons();
    if (buttons.length === 0) {
      return;
    }
    state.editionFocusIndex = (state.editionFocusIndex + direction + buttons.length) % buttons.length;
    updateEditionFocus();
  }

  function confirmEditionFocus() {
    const buttons = getEditionButtons();
    const button = buttons[state.editionFocusIndex];
    if (button) {
      button.click();
    }
  }

  async function selectVariant(electionId, variantId) {
    const election = state.electionsById[electionId];
    const variant = state.variants[variantId];

    if (!election || !variant || variant.available === false) {
      return;
    }

    const selectionRequestId = state.selectionRequestId + 1;
    state.selectionRequestId = selectionRequestId;
    state.selectedElectionId = election.id;
    state.selectedVariantId = variant.id;
    state.selectedElectionTitle = await loadElectionTitle(election);
    if (state.selectionRequestId !== selectionRequestId) {
      return;
    }

    if (Array.isArray(variant.selectionTargets)) {
      await showActiveEditionSelection(election, variant);
      return;
    }

    selectPlayableVariant(election, variant);
  }

  function selectPlayableVariant(election, variant) {
    state.activeEditionSelection = false;
    state.selectedElectionId = election.id;
    state.selectedVariantId = variant.id;
    const resolvedEvaluationData = resolveVariantEvaluationData(
      variant,
      election.id,
      election.dataPath
    );

    // Zusammenführe Election + Variant zu "Version" für die bestehende Logik
    const version = {
      id: `${election.id}-${variant.id}`,
      ...variant,
      electionTitle: state.selectedElectionTitle,
      questionData: {
        thesesFile: `${election.dataPath}Thesen.csv`,
        positionsFile: `${election.dataPath}Positionen_Begründungen.csv`,
        prosConsFile: `${election.dataPath}Pros_Cons.csv`,
      },
      evaluationData: resolvedEvaluationData,
    };

    // Speichere die Version im versionsById für loadVersionData()
    state.versionsById[version.id] = version;
    state.selectedVersionId = version.id;

    applyVersionUi(version);
    showNormalStartScreen();

    void preloadVersion(version).catch(showLoadError);
  }

  async function loadElectionTitle(election) {
    if (electionTitleCache[election.id]) {
      return electionTitleCache[election.id];
    }

    if (electionTitlePromises[election.id]) {
      return electionTitlePromises[election.id];
    }

    const titlePromise = fetch(`${election.dataPath}Wahl.md`)
      .then((response) => {
        if (!response.ok) {
          return election.name || election.id;
        }
        return response.text();
      })
      .then((title) => title.trim() || election.name || election.id)
      .catch(() => election.name || election.id)
      .then((title) => {
        electionTitleCache[election.id] = title;
        return title;
      });
    electionTitlePromises[election.id] = titlePromise;

    try {
      return await titlePromise;
    } finally {
      delete electionTitlePromises[election.id];
    }
  }

  async function showActiveEditionSelection(election, variant) {
    const targets = await getAvailableActiveEditionTargets(election, variant);
    if (targets.length === 0) {
      throw new Error("Für die aktive Editionsauswahl ist keine Edition verfügbar.");
    }

    state.selectedElectionId = election.id;
    state.selectedVariantId = variant.id;
    state.selectedVersionId = null;
    state.activeEditionSelection = true;
    state.activeEditionTargets = targets;
    const rememberedIndex = targets.findIndex(
      (target) => target.variantId === state.lastActiveEditionVariantId
    );
    state.activeEditionIndex = rememberedIndex >= 0 ? rememberedIndex : 0;

    applyVersionUi(variant);
    renderActiveEditionSlider();
    showNormalStartScreen();
  }

  async function getAvailableActiveEditionTargets(election, selectionVariant) {
    const targets = Array.isArray(selectionVariant.selectionTargets)
      ? selectionVariant.selectionTargets
      : [];
    const availableTargets = [];

    for (const target of targets) {
      const targetVariant = state.variants[target.variantId];
      if (!targetVariant || targetVariant.available === false) {
        continue;
      }
      if (target.variantId === "wine" && !(await hasWineData())) {
        continue;
      }
      availableTargets.push({ ...target, variant: targetVariant });
    }

    return availableTargets;
  }

  async function hasWineData() {
    const wineFiles = ["WEIN_Parteien.csv", "Weinbibliothek.csv", "WEIN_uebersetzung.csv"];
    const availability = await Promise.all(
      wineFiles.map(async (fileName) => {
        try {
          const response = await fetch(`Data/Wein/${fileName}`);
          return response.ok;
        } catch (_error) {
          return false;
        }
      })
    );
    return availability.every(Boolean);
  }

  function renderActiveEditionSlider() {
    if (!elements.activeEditionOptions) {
      return;
    }

    const activeTarget = state.activeEditionTargets[state.activeEditionIndex];
    if (activeTarget) {
      elements.startPanelDescription.textContent = resolveStartPanelDescription(
        activeTarget.variant.ui?.startPanelDescription || "",
        state.selectedElectionTitle
      );
    }

    elements.activeEditionOptions.innerHTML = "";
    state.activeEditionTargets.forEach((target, index) => {
      const targetCount = state.activeEditionTargets.length;
      const offset = (index - state.activeEditionIndex + targetCount) % targetCount;
      const card = document.createElement("span");
      card.className = "active-edition-option";
      card.classList.toggle("is-active", offset === 0);
      card.classList.toggle("is-next", offset === 1);
      card.classList.toggle("is-previous", offset === targetCount - 1);
      card.textContent = target.title || target.variant.title;
      elements.activeEditionOptions.appendChild(card);
    });
  }

  function moveActiveEditionSelection(direction) {
    const targetCount = state.activeEditionTargets.length;
    if (targetCount === 0) {
      return;
    }
    state.activeEditionIndex =
      (state.activeEditionIndex + direction + targetCount) % targetCount;
    renderActiveEditionSlider();
  }

  function startActiveEditionSelection() {
    const target = state.activeEditionTargets[state.activeEditionIndex];
    const election = state.electionsById[state.selectedElectionId];
    if (!target || !election) {
      return;
    }

    state.lastActiveEditionVariantId = target.variantId;
    selectPlayableVariant(election, target.variant);
    state.activeEditionSelection = true;
    void startSelectedVersion();
  }

  function resolveElectionPathPlaceholders(value, electionDataPath) {
    if (typeof value === "string") {
      return value.split(ELECTION_DATA_PATH_TOKEN).join(electionDataPath);
    }

    if (Array.isArray(value)) {
      return value.map((entry) => resolveElectionPathPlaceholders(entry, electionDataPath));
    }

    if (value && typeof value === "object") {
      return Object.entries(value).reduce((result, [key, entry]) => {
        result[key] = resolveElectionPathPlaceholders(entry, electionDataPath);
        return result;
      }, {});
    }

    return value;
  }

  function resolveVariantEvaluationData(variant, electionId, electionDataPath) {
    const baseEvaluationData =
      variant.evaluationData && typeof variant.evaluationData === "object"
        ? variant.evaluationData
        : {};
    const byElection =
      variant.evaluationDataByElection && typeof variant.evaluationDataByElection === "object"
        ? variant.evaluationDataByElection
        : {};
    const electionOverride =
      byElection[electionId] && typeof byElection[electionId] === "object"
        ? byElection[electionId]
        : {};

    return resolveElectionPathPlaceholders(
      { ...baseEvaluationData, ...electionOverride },
      electionDataPath
    );
  }

  function applyVersionUi(version) {
    elements.editionMenuTitle.textContent = version.ui?.menuTitle || "Wahlkneipe";
    elements.editionMenuSubtitle.textContent =
      version.ui?.menuSubtitle || "Wähle deine Edition";
    elements.startPanelTitle.textContent = version.ui?.startPanelTitle || "Wahlkneipe";
    elements.startPanelSubtitle.textContent =
      version.ui?.startPanelSubtitle || "Wie schmeckt deine Meinung?";
    elements.startPanelDescription.textContent = resolveStartPanelDescription(
      version.ui?.startPanelDescription || "",
      version.electionTitle || state.selectedElectionTitle
    );
    elements.quizEdition.textContent = version.ui?.optionTitle || "Edition";
  }

  function resolveStartPanelDescription(description, electionTitle) {
    return description.replace(
      "zur ausgewählten Wahl",
      `zur ${electionTitle || "ausgewählten Wahl"}`
    );
  }

  function markActiveEditionButton(versionId) {
    elements.editionOptions
      .querySelectorAll(".edition-option")
      .forEach((button) => {
        button.classList.toggle(
          "edition-option-active",
          button.dataset.versionId === versionId
        );
      });
  }

  async function preloadVersion(version) {
    return Promise.all([loadVersionData(version.id), loadReceiptTemplate(version)]);
  }

  function setReceiptTheme(version) {
    if (!elements.receiptThemeLink) {
      return;
    }

    setReceiptStylesheet(version.receipt?.cssFile, version.id);
  }

  function setReceiptStylesheet(cssFile, versionId) {
    if (!cssFile) {
      throw new Error("Es ist kein Bon-CSS für die Version konfiguriert: " + versionId);
    }

    if (elements.receiptThemeLink.getAttribute("href") !== cssFile) {
      elements.receiptThemeLink.setAttribute("href", cssFile);
    }
  }

  async function loadReceiptTemplate(version) {
    if (receiptTemplateCache[version.id]) {
      return receiptTemplateCache[version.id];
    }

    if (receiptTemplatePromises[version.id]) {
      return receiptTemplatePromises[version.id];
    }

    const templateFile = version.receipt?.templateFile;
    if (!templateFile) {
      throw new Error("Es ist kein Bon-Template für die Version konfiguriert: " + version.id);
    }

    const templatePromise = fetch(templateFile)
      .then((response) => {
        if (!response.ok) {
          throw new Error("Bon-Vorlage konnte nicht geladen werden: " + templateFile);
        }
        return response.text();
      })
      .then((templateHtml) => {
        receiptTemplateCache[version.id] = templateHtml;
        return templateHtml;
      });
    receiptTemplatePromises[version.id] = templatePromise;

    try {
      return await templatePromise;
    } finally {
      delete receiptTemplatePromises[version.id];
    }
  }

  elements.startWahlomat.addEventListener("click", () => {
    if (state.activeEditionSelection) {
      startActiveEditionSelection();
    } else {
      void startSelectedVersion();
    }
  });
  elements.startWahlomat.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      if (state.activeEditionSelection) {
        startActiveEditionSelection();
      } else {
        void startSelectedVersion();
      }
    }
  });

  elements.btnJa.onclick = () => handleAnswerInput("JA");
  elements.btnNeutral.onclick = () => handleAnswerInput("NEUTRAL");
  elements.btnNein.onclick = () => handleAnswerInput("NEIN");
  elements.backButton.onclick = () => {
    if (state.shutdownConfirmActive) {
      cancelShutdown();
      return;
    }
    if (state.backHoldTriggered) {
      state.backHoldTriggered = false;
      return;
    }
    goToPreviousQuestion();
  };
  elements.questionInfo.onclick = () => {
    if (state.shutdownConfirmActive) {
      confirmShutdown();
      return;
    }
    showInfoOverlay();
  };
  elements.interruptRed.onclick = () => handleInterruptChoice("NEIN");
  elements.interruptYellow.onclick = () => handleInterruptChoice("NEUTRAL");
  elements.interruptGreen.onclick = () => handleInterruptChoice("JA");
  if (elements.adminBackButton) {
    elements.adminBackButton.onclick = () => closeAdminPanelToElectionMenu();
  }

  elements.backButton.addEventListener("mousedown", startBackButtonHold);
  elements.backButton.addEventListener("mouseup", finishBackButtonHold);
  elements.backButton.addEventListener("mouseleave", cancelBackButtonHold);
  elements.backButton.addEventListener("touchstart", startBackButtonHold);
  elements.backButton.addEventListener("touchend", finishBackButtonHold);
  
  window.addEventListener("resize", resizeQuestionRule);

  document.addEventListener("keydown", (event) => {
    const key = event.key.toLowerCase();

    if (trackReceiptResetChordKey(key)) {
      event.preventDefault();
    }

    if (state.quizStarted && trackVersionChordKey(key)) {
      event.preventDefault();
    }

    if (state.quizStarted && trackTestModeChordKey(key)) {
      event.preventDefault();
    }

    if (state.adminMode) {
      event.preventDefault();
      if (!state.adminPasswordAuthed) {
        handleAdminPasswordKeydown(event, key);
      } else if (!event.repeat) {
        handleAdminTreeNavigation(key);
      }
      return;
    }

    if (
      !state.quizStarted &&
      elements.editionMenu.hidden &&
      !state.activeEditionSelection &&
      !state.shutdownConfirmActive
    ) {
      event.preventDefault();
      if (!event.repeat) {
        void startSelectedVersion();
      }
      return;
    }

    trackShutdownChordKey(key);

    if (state.shutdownConfirmActive) {
      event.preventDefault();
      if (!event.repeat) {
        if (key === "i") {
          confirmShutdown();
        } else if (key === "z") {
          cancelShutdown();
        }
      }
      return;
    }

    if (key === "i") {
      event.preventDefault();
      if (!event.repeat) {
        if (state.quizStarted) {
          showInfoOverlay();
        } else {
          showControlsOverlay();
        }
      }
      return;
    }

    if (key === "p") {
      event.preventDefault();
      if (!event.repeat) {
        showControlsOverlay();
      }
      return;
    }

    if (key === "s") {
      event.preventDefault();
      if (!event.repeat) {
        if (!state.quizStarted && state.activeEditionSelection) {
          startActiveEditionSelection();
        } else {
          toggleCurrentQuestionStar();
        }
      }
      return;
    }

    if (state.interruptPromptActive && isInterruptInputLocked()) {
      event.preventDefault();
      return;
    }

    if (!state.quizStarted) {
      if (state.activeEditionSelection) {
        event.preventDefault();
        if (key === "q" && !event.repeat) {
          moveActiveEditionSelection(-1);
        } else if (key === "enter" && !event.repeat) {
          moveActiveEditionSelection(1);
        }
        return;
      }

      if (elements.editionMenu.hidden) {
        event.preventDefault();
        void startSelectedVersion();
        return;
      }

      event.preventDefault();
      if (key === "q" && !event.repeat) {
        moveEditionFocus(-1);
      } else if (key === "enter" && !event.repeat) {
        moveEditionFocus(1);
      } else if (key === "d" && !event.repeat) {
        if (elements.editionMenu.hidden) {
          void startSelectedVersion();
        } else {
          confirmEditionFocus();
        }
      } else if (key === "z" && !event.repeat) {
        const menuBack = elements.editionOptions.querySelector(".edition-option-back");
        if (menuBack) {
          menuBack.click();
        }
      }
      return;
    }

    if (key === "q") {
      if (!event.repeat && elements.btnJa.style.display !== "none") {
        elements.btnJa.click();
      }
    } else if (key === "z") {
      event.preventDefault();
      if (!event.repeat) {
        startZHold();
      }
    } else if (key === "d") {
      if (!event.repeat && elements.btnNeutral.style.display !== "none") {
        elements.btnNeutral.click();
      }
    } else if (event.key === "Enter") {
      if (!event.repeat && elements.btnNein.style.display !== "none") {
        elements.btnNein.click();
      }
    }
  });

  document.addEventListener("keyup", (event) => {
    releaseVersionChordKey(event.key.toLowerCase());
    releaseShutdownChordKey(event.key.toLowerCase());
    releaseReceiptResetChordKey(event.key.toLowerCase());
    releaseTestModeChordKey(event.key.toLowerCase());
    if (event.key.toLowerCase() === "i") {
      hideInfoOverlay();
    }
    if (event.key.toLowerCase() === "p") {
      hideInfoOverlay();
    }
    if (event.key.toLowerCase() === "z" && state.zKeyDownForHold) {
      const wasHoldTriggered = state.zHoldTriggered;
      state.zKeyDownForHold = false;
      finishZHold();
      state.zHoldTriggered = false;
      if (!wasHoldTriggered) {
        goToPreviousQuestion();
      }
    }
  });

  function trackShutdownChordKey(key) {
    if (!["d", "q", "enter"].includes(key)) {
      return false;
    }

    state.shutdownChordKeys.add(key);
    if (
      state.shutdownChordKeys.has("d") &&
      state.shutdownChordKeys.has("q") &&
      state.shutdownChordKeys.has("enter") &&
      !state.shutdownChordTimer
    ) {
      state.shutdownChordTimer = setTimeout(() => {
        state.shutdownChordTimer = null;
        state.shutdownChordKeys.clear();
        showShutdownConfirmOverlay();
      }, SHUTDOWN_CHORD_HOLD_MS);
    }

    return true;
  }

  function releaseShutdownChordKey(key) {
    if (!["d", "q", "enter"].includes(key)) {
      return;
    }

    state.shutdownChordKeys.delete(key);
    if (state.shutdownChordTimer) {
      clearTimeout(state.shutdownChordTimer);
      state.shutdownChordTimer = null;
    }
  }

  async function shutdownComputer() {
    if (!window.systemControl || typeof window.systemControl.shutdown !== "function") {
      return;
    }

    try {
      await window.systemControl.shutdown();
    } catch (error) {
      console.error("Herunterfahren fehlgeschlagen:", error);
    }
  }

  function showShutdownConfirmOverlay() {
    if (!elements.shutdownConfirmOverlay) {
      return;
    }

    state.shutdownConfirmActive = true;
    elements.shutdownConfirmOverlay.classList.add("is-visible");
  }

  function hideShutdownConfirmOverlay() {
    state.shutdownConfirmActive = false;
    if (elements.shutdownConfirmOverlay) {
      elements.shutdownConfirmOverlay.classList.remove("is-visible");
    }
  }

  function confirmShutdown() {
    hideShutdownConfirmOverlay();
    void shutdownComputer();
  }

  function cancelShutdown() {
    hideShutdownConfirmOverlay();
  }

  function trackReceiptResetChordKey(key) {
    if (!["p", "i", "s"].includes(key)) {
      return false;
    }

    state.receiptResetChordKeys.add(key);
    if (
      state.receiptResetChordKeys.has("p") &&
      state.receiptResetChordKeys.has("i") &&
      state.receiptResetChordKeys.has("s") &&
      !state.receiptResetChordTimer
    ) {
      state.receiptResetChordTimer = setTimeout(() => {
        state.receiptResetChordTimer = null;
        state.receiptResetChordKeys.clear();
        resetReceiptRollCount();
      }, RECEIPT_RESET_CHORD_HOLD_MS);
    }

    return true;
  }

  function releaseReceiptResetChordKey(key) {
    if (!["p", "i", "s"].includes(key)) {
      return;
    }

    state.receiptResetChordKeys.delete(key);
    if (state.receiptResetChordTimer) {
      clearTimeout(state.receiptResetChordTimer);
      state.receiptResetChordTimer = null;
    }
  }

  function trackTestModeChordKey(key) {
    if (!["d", "i", "p"].includes(key)) {
      return false;
    }

    state.testModeChordKeys.add(key);
    if (
      state.testModeChordKeys.has("d") &&
      state.testModeChordKeys.has("i") &&
      state.testModeChordKeys.has("p") &&
      !state.testModeChordTimer
    ) {
      state.testModeChordTimer = setTimeout(() => {
        state.testModeChordTimer = null;
        state.testModeChordKeys.clear();
        markCurrentRoundAsTestMode();
      }, TEST_MODE_CHORD_HOLD_MS);
    }

    return true;
  }

  function releaseTestModeChordKey(key) {
    if (!["d", "i", "p"].includes(key)) {
      return;
    }

    state.testModeChordKeys.delete(key);
    if (state.testModeChordTimer) {
      clearTimeout(state.testModeChordTimer);
      state.testModeChordTimer = null;
    }
  }

  function trackVersionChordKey(key) {
    if (!["z", "p", "i"].includes(key)) {
      return false;
    }

    state.versionChordKeys.add(key);
    if (
      state.versionChordKeys.has("z") &&
      state.versionChordKeys.has("p") &&
      state.versionChordKeys.has("i") &&
      !state.versionChordTimer
    ) {
      state.versionChordTimer = setTimeout(() => {
        state.versionChordTimer = null;
        state.versionChordKeys.clear();
        hideInfoOverlay();
        goToElectionsMenu();
      }, VERSION_CHORD_HOLD_MS);
    }

    return true;
  }

  function releaseVersionChordKey(key) {
    if (!["z", "p", "i"].includes(key)) {
      return;
    }

    state.versionChordKeys.delete(key);
    if (state.versionChordTimer) {
      clearTimeout(state.versionChordTimer);
      state.versionChordTimer = null;
    }
  }

  async function startSelectedVersion() {
    const versionId = state.selectedVersionId;
    if (!versionId) {
      return;
    }

    const version = state.versionsById[versionId];
    if (!version) {
      return;
    }

    try {
      await preloadVersion(version);
    } catch (error) {
      showLoadError(error);
      return;
    }

    if (state.selectedVersionId !== versionId) {
      return;
    }

    const versionData = versionDataCache[versionId];
    const templateHtml = receiptTemplateCache[versionId];
    if (!versionData || !templateHtml) {
      showLoadError(new Error("Die gewählte Version wurde nicht vollständig geladen: " + versionId));
      return;
    }

    state.activeVersion = version;
    receiptTemplateHtml = templateHtml;
    setReceiptTheme(version);
    state.quizStarted = true;
    state.currentRoundTestMode = false;
    state.currentRoundCompleted = false;

    applyVersionData(versionData);
    resetQuizState();
    hideModeMenu();
    showQuestion();
  }

  async function loadVersionData(versionId) {
    if (versionDataCache[versionId]) {
      return versionDataCache[versionId];
    }

    if (versionDataPromises[versionId]) {
      return versionDataPromises[versionId];
    }

    const version = state.versionsById[versionId];
    if (!version) {
      throw new Error("Unbekannte Version: " + versionId);
    }

    const questionLoader = QUESTION_LOADERS[version.questionType];
    const evaluationLoader = EVALUATION_LOADERS[version.evaluationType];

    if (!questionLoader) {
      throw new Error("Unbekannter Fragetyp: " + version.questionType);
    }

    if (!evaluationLoader) {
      throw new Error("Unbekannter Auswertungstyp: " + version.evaluationType);
    }

    const versionDataPromise = Promise.all([
      questionLoader(version),
      evaluationLoader(version),
    ]).then(([questionData, evaluationData]) => {
      const versionData = {
        ...questionData,
        evaluationType: version.evaluationType,
        evaluationInputs: evaluationData,
      };
      versionDataCache[versionId] = versionData;
      return versionData;
    });
    versionDataPromises[versionId] = versionDataPromise;

    try {
      return await versionDataPromise;
    } finally {
      delete versionDataPromises[versionId];
    }
  }

  async function loadWahlomatQuestionData(version) {
    const questionData = version.questionData || {};
    const [thesesCsv, positionsCsv, prosConsCsv] = await Promise.all([
      loadTextFile(questionData.thesesFile),
      loadTextFile(questionData.positionsFile),
      loadTextFile(questionData.prosConsFile),
    ]);

    const questions = parseThesesCsv(thesesCsv);
    const positionRows = parseCsv(positionsCsv).slice(1);
    const prosConsRows = parseCsv(prosConsCsv).slice(1);
    const profiles = buildProfiles(positionRows);
    const answerById = {};
    const questionIndexById = new Map(questions.map((question, index) => [question.id, index]));
    const seenQuestionsByParty = new Map();

    profiles.forEach((profile) => {
      answerById[profile.id] = new Array(questions.length).fill("NEUTRAL");
      seenQuestionsByParty.set(profile.id, new Set());
    });

    positionRows.forEach((row, rowIndex) => {
      const lineNumber = rowIndex + 2;
      const profileId = Number(row[0]);
      const questionId = Number(row[2]);
      const partyName = row[1] || `ID ${profileId}`;
      const answer = parsePositionAnswer(
        row[3],
        questionData.positionsFile,
        lineNumber,
        partyName,
        questionId
      );

      if (!profileId || !questionId || !answerById[profileId]) {
        throw new Error(
          `${questionData.positionsFile}, Zeile ${lineNumber}: Unbekannte Partei oder ungültige These.`
        );
      }
      if (!questionIndexById.has(questionId)) {
        throw new Error(
          `${questionData.positionsFile}, Zeile ${lineNumber}: These ${questionId} ist in der Thesen-CSV nicht vorhanden.`
        );
      }
      const seenQuestions = seenQuestionsByParty.get(profileId);
      if (seenQuestions.has(questionId)) {
        throw new Error(
          `${questionData.positionsFile}, Zeile ${lineNumber}: Partei "${partyName}" hat These ${questionId} doppelt.`
        );
      }

      seenQuestions.add(questionId);
      answerById[profileId][questionIndexById.get(questionId)] = answer;
    });

    profiles.forEach((profile) => {
      const seenQuestions = seenQuestionsByParty.get(profile.id);
      if (seenQuestions.size !== questions.length) {
        throw new Error(
          `${questionData.positionsFile}: Partei "${profile.name}" hat ${seenQuestions.size} von ${questions.length} Thesen.`
        );
      }
    });

    const prosConsByQuestion = {};
    prosConsRows.forEach((row) => {
      const questionId = Number(row[0]);
      if (questionId) {
        prosConsByQuestion[questionId] = {
          about: row[2] || "",
          pros: [row[3], row[4], row[5]].filter(Boolean),
          cons: [row[6], row[7], row[8]].filter(Boolean),
        };
      }
    });

    return {
      questions,
      profiles,
      answerById,
      prosConsByQuestion,
    };
  }

  async function loadCocktailEvaluationData(version) {
    const evaluationData = version.evaluationData || {};
    const partyFlavorFile = evaluationData.partyFlavorProfile;
    const ingredientFile = evaluationData.ingredientLibrary;
    const shotFile = evaluationData.shotLibrary;

    const [partyFlavorCsv, ingredientCsv, shotCsv] = await Promise.all([
      loadTextFile(partyFlavorFile),
      loadTextFile(ingredientFile),
      shotFile ? loadTextFile(shotFile) : Promise.resolve(null),
    ]);

    return {
      partyProfiles: parsePartyProfiles(partyFlavorCsv, partyFlavorFile),
      ingredients: parseIngredients(ingredientCsv, ingredientFile),
      shots: shotCsv ? parseShots(shotCsv, shotFile) : null,
    };
  }

  async function loadWineEvaluationData(version) {
    const evaluationData = version.evaluationData || {};
    const partyFlavorFile = evaluationData.partyFlavorProfile;
    const wineLibraryFile = evaluationData.wineLibrary;
    const wineTranslationsFile = evaluationData.wineTranslations;

    const [partyFlavorCsv, wineLibraryCsv, wineTranslationsCsv] = await Promise.all([
      loadTextFile(partyFlavorFile),
      loadTextFile(wineLibraryFile),
      loadTextFile(wineTranslationsFile),
    ]);

    return {
      partyProfiles: parseWinePartyProfiles(partyFlavorCsv, partyFlavorFile),
      wines: parseWineLibrary(wineLibraryCsv, wineLibraryFile),
      translations: parseWineTranslations(wineTranslationsCsv, wineTranslationsFile),
    };
  }

  async function loadIceEvaluationData(version) {
    const evaluationData = version.evaluationData || {};
    const partyFlavorFile = evaluationData.partyFlavorProfile;
    const iceLibraryFile = evaluationData.iceLibrary;

    const [partyFlavorCsv, iceLibraryCsv] = await Promise.all([
      loadTextFile(partyFlavorFile),
      loadTextFile(iceLibraryFile),
    ]);

    return {
      partyProfiles: parseIcePartyProfiles(partyFlavorCsv, partyFlavorFile),
      components: parseIceLibrary(iceLibraryCsv, iceLibraryFile),
    };
  }

  const COCKTAIL_CATEGORIES = [
    "BASE",
    "MODIFIER",
    "ACID",
    "SWEET",
    "LENGTH",
    "FLAVOR",
    "CREAMY",
  ];
  const TASTE_DIMENSIONS = ["süß", "sauer", "herb", "kräftig"];
  const TASTE_HEADERS = {
    "süß": "Süß",
    sauer: "Sauer",
    herb: "Herb",
    "kräftig": "Kräftig",
  };
  const ICE_DIMENSIONS = [
    "sweetHerb",
    "lightPowerful",
    "freshStrong",
    "fruityCreamy",
    "classicPlayful",
  ];
  const ICE_DIMENSION_HEADERS = {
    sweetHerb: ["Süß_Herb", "Süß ↔ Herb", "Süß bis Herb"],
    lightPowerful: ["Leicht_Mächtig", "Leicht ↔ Mächtig", "Leicht bis Mächtig"],
    freshStrong: ["Frisch_Voll", "Frisch ↔ Voll", "Frisch bis Voll"],
    fruityCreamy: ["Fruchtig_Cremig", "Fruchtig ↔ Cremig", "Fruchtig bis Cremig"],
    classicPlayful: ["Klassisch_Verspielt", "Klassisch _Verspielt", "Klassisch ↔ Verspielt", "Klassisch bis Verspielt"],
  };
  const ICE_COMPONENT_CATEGORIES = ["Eis", "Sauce", "Topping"];

  function parseNumber(value, fileName, lineNumber, fieldName) {
    const normalized = String(value || "").trim().replace(",", ".");
    if (!normalized || !/^-?(?:\d+\.?\d*|\.\d+)$/.test(normalized)) {
      throw new Error(
        `${fileName}, Zeile ${lineNumber}: Feld "${fieldName}" muss eine Zahl sein.`
      );
    }

    const number = Number(normalized);
    if (!Number.isFinite(number)) {
      throw new Error(
        `${fileName}, Zeile ${lineNumber}: Feld "${fieldName}" ist keine endliche Zahl.`
      );
    }
    return number;
  }

  function requireCsvHeaders(rows, requiredHeaders, fileName) {
    const headers = rows[0] || [];
    requiredHeaders.forEach((header) => {
      if (!headers.includes(header)) {
        throw new Error(`${fileName}: Pflichtspalte "${header}" fehlt.`);
      }
    });
    return headers.reduce((indexes, header, index) => {
      indexes[header] = index;
      return indexes;
    }, {});
  }

  function normalizeHeaderToken(value) {
    return String(value || "")
      .trim()
      .toLowerCase()
      .replace(/ä/g, "ae")
      .replace(/ö/g, "oe")
      .replace(/ü/g, "ue")
      .replace(/ß/g, "ss")
      .replace(/[↔]/g, "")
      .replace(/[\s_\-:\/\.\(\)]+/g, "");
  }

  function requireFlexibleCsvHeaders(rows, requiredHeaderMap, fileName) {
    const headers = rows[0] || [];
    const normalizedHeaderIndex = new Map(
      headers.map((header, index) => [normalizeHeaderToken(header), index])
    );

    return Object.entries(requiredHeaderMap).reduce((indexes, [field, acceptedHeaders]) => {
      const candidates = Array.isArray(acceptedHeaders) ? acceptedHeaders : [acceptedHeaders];
      const foundIndex = candidates
        .map((header) => normalizedHeaderIndex.get(normalizeHeaderToken(header)))
        .find((index) => typeof index === "number");

      if (typeof foundIndex !== "number") {
        throw new Error(
          `${fileName}: Pflichtspalte für "${field}" fehlt. Erwartet z. B. ${candidates.join(" / ")}.`
        );
      }

      indexes[field] = foundIndex;
      return indexes;
    }, {});
  }

  function parsePartyProfiles(text, fileName) {
    const rows = parseCsv(text);
    const indexes = requireCsvHeaders(
      rows,
      ["Partei: Nr.", "Partei", "Süß", "Sauer", "Herb", "Kräftig"],
      fileName
    );

    return rows.slice(1).map((row, rowIndex) => {
      const lineNumber = rowIndex + 2;
      const profile = {
        id: parseNumber(row[indexes["Partei: Nr."]], fileName, lineNumber, "Partei: Nr."),
        name: row[indexes.Partei] || "",
      };
      if (!profile.name) {
        throw new Error(`${fileName}, Zeile ${lineNumber}: Partei fehlt.`);
      }
      TASTE_DIMENSIONS.forEach((dimension) => {
        profile[dimension] = parseNumber(row[indexes[TASTE_HEADERS[dimension]]], fileName, lineNumber, TASTE_HEADERS[dimension]);
        if (profile[dimension] < 0 || profile[dimension] > 5) {
          throw new Error(`${fileName}, Zeile ${lineNumber}: Feld "${TASTE_HEADERS[dimension]}" bei Partei "${profile.name}" muss zwischen 0 und 5 liegen.`);
        }
      });
      return profile;
    });
  }

  function parseIngredients(text, fileName) {
    const rows = parseCsv(text);
    const indexes = requireCsvHeaders(
      rows,
      ["Zutat", "Kategorie", "Süß", "Sauer", "Herb", "Kräftig", "Gewichtungsfaktor", "Standardmenge", "Einheit"],
      fileName
    );

    return rows.slice(1).map((row, rowIndex) => {
      const lineNumber = rowIndex + 2;
      const ingredient = {
        name: row[indexes.Zutat] || "",
        kategorie: row[indexes.Kategorie] || "",
        einheit: row[indexes.Einheit] || "",
        gewichtung: parseNumber(row[indexes.Gewichtungsfaktor], fileName, lineNumber, "Gewichtungsfaktor"),
        standardmenge: parseNumber(row[indexes.Standardmenge], fileName, lineNumber, "Standardmenge"),
      };
      if (!ingredient.name) {
        throw new Error(`${fileName}, Zeile ${lineNumber}: Zutat fehlt.`);
      }
      if (!COCKTAIL_CATEGORIES.includes(ingredient.kategorie)) {
        throw new Error(`${fileName}, Zeile ${lineNumber}: Zutat "${ingredient.name}" hat die unbekannte Kategorie "${ingredient.kategorie}".`);
      }
      if (!ingredient.einheit) {
        throw new Error(`${fileName}, Zeile ${lineNumber}: Einheit bei Zutat "${ingredient.name}" fehlt.`);
      }
      if (ingredient.gewichtung < 0 || ingredient.gewichtung > 1) {
        throw new Error(`${fileName}, Zeile ${lineNumber}: Gewichtungsfaktor bei Zutat "${ingredient.name}" muss zwischen 0 und 1 liegen.`);
      }
      if (ingredient.standardmenge < 0 || ingredient.standardmenge > 15) {
        throw new Error(`${fileName}, Zeile ${lineNumber}: Standardmenge bei Zutat "${ingredient.name}" muss zwischen 0 und 15 liegen.`);
      }
      TASTE_DIMENSIONS.forEach((dimension) => {
        ingredient[dimension] = parseNumber(row[indexes[TASTE_HEADERS[dimension]]], fileName, lineNumber, TASTE_HEADERS[dimension]);
        if (ingredient[dimension] < 0 || ingredient[dimension] > 5) {
          throw new Error(`${fileName}, Zeile ${lineNumber}: Feld "${TASTE_HEADERS[dimension]}" bei Zutat "${ingredient.name}" muss zwischen 0 und 5 liegen.`);
        }
      });
      return ingredient;
    });
  }

  function parseWinePartyProfiles(text, fileName) {
    const rows = parseCsv(text);
    const headers = rows[0] || [];
    const hasPartyIdColumn = headers.some((header) => /^(Partei\s*:?\s*Nr\.?|Nr\.?|ID)$/i.test((header || "").trim()));

    const indexes = requireCsvHeaders(
      rows,
      ["Partei", "Trocken_Suess", "Mild_Frisch", "Leicht_Voll", "Herb_Fruchtig", "Dezent_Aromatisch", "Rot", "Weiss", "Rose"],
      fileName
    );

    const WINE_DIMENSIONS = ["Trocken_Suess", "Mild_Frisch", "Leicht_Voll", "Herb_Fruchtig", "Dezent_Aromatisch"];
    const WINE_COLORS = ["Rot", "Weiss", "Rose"];

    return rows.slice(1).map((row, rowIndex) => {
      const lineNumber = rowIndex + 2;
      const partyIdHeader = headers[0] || "Partei: Nr.";
      const profile = {
        id: hasPartyIdColumn ? parseNumber(row[0], fileName, lineNumber, partyIdHeader) : rowIndex + 1,
        name: row[indexes.Partei] || "",
      };

      if (!profile.name) {
        throw new Error(`${fileName}, Zeile ${lineNumber}: Partei fehlt.`);
      }

      WINE_DIMENSIONS.forEach((dimension) => {
        const value = parseNumber(row[indexes[dimension]], fileName, lineNumber, dimension);
        if (value < 0 || value > 100) {
          throw new Error(`${fileName}, Zeile ${lineNumber}: "${dimension}" bei Partei "${profile.name}" muss zwischen 0 und 100 liegen.`);
        }
        profile[dimension] = value;
      });

      WINE_COLORS.forEach((color) => {
        const value = parseNumber(row[indexes[color]], fileName, lineNumber, color);
        if (value < 0 || value > 1) {
          throw new Error(`${fileName}, Zeile ${lineNumber}: "${color}" bei Partei "${profile.name}" muss zwischen 0 und 1 liegen.`);
        }
        profile[color] = value;
      });

      return profile;
    });
  }

  function parseWineLibrary(text, fileName) {
    const rows = parseCsv(text);
    const indexes = requireCsvHeaders(
      rows,
      ["Wein", "Typ", "Trocken_Suess", "Mild_Frisch", "Leicht_Voll", "Herb_Fruchtig", "Dezent_Aromatisch"],
      fileName
    );

    const WINE_DIMENSIONS = ["Trocken_Suess", "Mild_Frisch", "Leicht_Voll", "Herb_Fruchtig", "Dezent_Aromatisch"];

    return rows.slice(1).map((row, rowIndex) => {
      const lineNumber = rowIndex + 2;
      const wine = {
        name: row[indexes.Wein] || "",
        type: row[indexes.Typ] || "",
      };

      if (!wine.name) {
        throw new Error(`${fileName}, Zeile ${lineNumber}: Wein fehlt.`);
      }

      if (!wine.type) {
        throw new Error(`${fileName}, Zeile ${lineNumber}: Typ bei Wein "${wine.name}" fehlt.`);
      }

      WINE_DIMENSIONS.forEach((dimension) => {
        const value = parseNumber(row[indexes[dimension]], fileName, lineNumber, dimension);
        if (value < 0 || value > 100) {
          throw new Error(`${fileName}, Zeile ${lineNumber}: "${dimension}" bei Wein "${wine.name}" muss zwischen 0 und 100 liegen.`);
        }
        wine[dimension] = value;
      });

      return wine;
    });
  }

  function parseWineTranslations(text, fileName) {
    const rows = parseCsv(text);
    const indexes = requireCsvHeaders(
      rows,
      ["Dimension", "Min", "Max", "Begriff"],
      fileName
    );

    const translations = {};
    rows.slice(1).forEach((row, rowIndex) => {
      const lineNumber = rowIndex + 2;
      const dimension = row[indexes.Dimension] || "";
      const minStr = row[indexes.Min] || "";
      const maxStr = row[indexes.Max] || "";
      const term = row[indexes.Begriff] || "";

      if (!dimension || !minStr || !maxStr || !term) {
        throw new Error(`${fileName}, Zeile ${lineNumber}: Alle Felder müssen gefüllt sein.`);
      }

      const min = parseNumber(minStr, fileName, lineNumber, "Min");
      const max = parseNumber(maxStr, fileName, lineNumber, "Max");

      if (min < 0 || min > 100 || max < 0 || max > 100 || min > max) {
        throw new Error(`${fileName}, Zeile ${lineNumber}: Min (${min}) und Max (${max}) müssen zwischen 0–100 liegen und Min ≤ Max.`);
      }

      if (!translations[dimension]) {
        translations[dimension] = [];
      }

      translations[dimension].push({ min, max, term });
    });

    // Sortiere Ranges für jede Dimension aufsteigend nach min
    Object.keys(translations).forEach((dimension) => {
      translations[dimension].sort((a, b) => a.min - b.min);
    });

    return translations;
  }

  function parseIcePartyProfiles(text, fileName) {
    const rows = parseCsv(text);
    const indexes = requireFlexibleCsvHeaders(
      rows,
      {
        id: ["Partei: Nr.", "Partei Nr", "Nr", "ID"],
        name: ["Partei"],
        sweetHerb: ICE_DIMENSION_HEADERS.sweetHerb,
        lightPowerful: ICE_DIMENSION_HEADERS.lightPowerful,
        freshStrong: ICE_DIMENSION_HEADERS.freshStrong,
        fruityCreamy: ICE_DIMENSION_HEADERS.fruityCreamy,
        classicPlayful: ICE_DIMENSION_HEADERS.classicPlayful,
      },
      fileName
    );

    return rows.slice(1).map((row, rowIndex) => {
      const lineNumber = rowIndex + 2;
      const profile = {
        id: parseNumber(row[indexes.id], fileName, lineNumber, "Partei: Nr."),
        name: row[indexes.name] || "",
      };

      if (!profile.name) {
        throw new Error(`${fileName}, Zeile ${lineNumber}: Partei fehlt.`);
      }

      ICE_DIMENSIONS.forEach((dimension) => {
        const value = parseNumber(
          row[indexes[dimension]],
          fileName,
          lineNumber,
          ICE_DIMENSION_HEADERS[dimension][0]
        );
        if (value < 0 || value > 5) {
          throw new Error(
            `${fileName}, Zeile ${lineNumber}: Feld "${ICE_DIMENSION_HEADERS[dimension][0]}" bei Partei "${profile.name}" muss zwischen 0 und 5 liegen.`
          );
        }
        profile[dimension] = value;
      });

      return profile;
    });
  }

  function parseIceLibrary(text, fileName) {
    const rows = parseCsv(text);
    const indexes = requireFlexibleCsvHeaders(
      rows,
      {
        category: ["Kategorie"],
        name: ["Zutat"],
        sweetHerb: ICE_DIMENSION_HEADERS.sweetHerb,
        lightPowerful: ICE_DIMENSION_HEADERS.lightPowerful,
        freshStrong: ICE_DIMENSION_HEADERS.freshStrong,
        fruityCreamy: ICE_DIMENSION_HEADERS.fruityCreamy,
        classicPlayful: ICE_DIMENSION_HEADERS.classicPlayful,
      },
      fileName
    );

    return rows.slice(1).map((row, rowIndex) => {
      const lineNumber = rowIndex + 2;
      const component = {
        category: row[indexes.category] || "",
        name: row[indexes.name] || "",
      };

      if (!component.name) {
        throw new Error(`${fileName}, Zeile ${lineNumber}: Zutat fehlt.`);
      }

      if (!ICE_COMPONENT_CATEGORIES.includes(component.category)) {
        throw new Error(
          `${fileName}, Zeile ${lineNumber}: Zutat "${component.name}" hat die unbekannte Kategorie "${component.category}".`
        );
      }

      ICE_DIMENSIONS.forEach((dimension) => {
        const value = parseNumber(
          row[indexes[dimension]],
          fileName,
          lineNumber,
          ICE_DIMENSION_HEADERS[dimension][0]
        );
        if (value < 0 || value > 5) {
          throw new Error(
            `${fileName}, Zeile ${lineNumber}: Feld "${ICE_DIMENSION_HEADERS[dimension][0]}" bei Zutat "${component.name}" muss zwischen 0 und 5 liegen.`
          );
        }
        component[dimension] = value;
      });

      return component;
    });
  }

  async function loadTextFile(fileName) {
    const response = await fetch(fileName);
    if (!response.ok) {
      throw new Error("Daten konnten nicht geladen werden: " + fileName);
    }

    return response.text();
  }

  function parseCsv(text) {
    const rows = [];
    let row = [];
    let field = "";
    let inQuotes = false;
    const source = text.replace(/^\uFEFF/, "");

    for (let index = 0; index < source.length; index += 1) {
      const character = source[index];
      const nextCharacter = source[index + 1];

      if (character === '"') {
        if (inQuotes && nextCharacter === '"') {
          field += '"';
          index += 1;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (character === "," && !inQuotes) {
        row.push(field.trim());
        field = "";
      } else if ((character === "\n" || character === "\r") && !inQuotes) {
        if (character === "\r" && nextCharacter === "\n") {
          index += 1;
        }
        row.push(field.trim());
        if (row.some((value) => value !== "")) {
          rows.push(row);
        }
        row = [];
        field = "";
      } else {
        field += character;
      }
    }

    if (field !== "" || row.length > 0) {
      row.push(field.trim());
      if (row.some((value) => value !== "")) {
        rows.push(row);
      }
    }

    return rows;
  }

  // Ordnet jeder Geschmacksdimension genau einen Shot aus der Shots.csv zu
  function parseShots(text, filePath) {
    const rows = parseCsv(text);
    if (rows.length < 2) {
      throw new Error(`Die Shot-Datei "${filePath}" enthält keine Zuordnung.`);
    }
    const [header, row] = rows;
    return header.reduce((shots, dimension, index) => {
      shots[dimension] = row[index];
      return shots;
    }, {});
  }

  function pickShotForProfile(cocktailProfile, shots) {
    const dominantDimension = TASTE_DIMENSIONS.reduce(
      (best, dimension) => (cocktailProfile[dimension] > cocktailProfile[best] ? dimension : best),
      TASTE_DIMENSIONS[0]
    );
    return shots[dominantDimension] || null;
  }

  function parseThesesCsv(text) {
    return parseCsv(text)
      .slice(1)
      .map((row) => ({
        id: Number(row[0]),
        title: row[1] || "",
        question: row[2] || "",
      }))
      .filter((question) => question.id && question.question);
  }

  function buildProfiles(positionRows) {
    const profiles = new Map();

    positionRows.forEach((row) => {
      const id = Number(row[0]);
      const name = row[1] || "";
      if (id && name && !profiles.has(id)) {
        profiles.set(id, { id, name });
      }
    });

    return [...profiles.values()];
  }

  function normalizeAnswer(answer) {
    const normalized = String(answer || "").trim().toUpperCase();
    if (normalized === "JA") {
      return "JA";
    }
    if (normalized === "NEIN") {
      return "NEIN";
    }
    return "NEUTRAL";
  }

  function parsePositionAnswer(answer, fileName, lineNumber, partyName, questionId) {
    const normalized = String(answer || "").trim().toUpperCase();
    if (normalized === "JA" || normalized === "NEIN" || normalized === "NEUTRAL") {
      return normalized;
    }
    throw new Error(
      `${fileName}, Zeile ${lineNumber}: Ungültige Position "${answer}" für Partei "${partyName}", These ${questionId}. Erwartet wird ja, nein oder neutral.`
    );
  }

  function applyVersionData(versionData) {
    state.questions = versionData.questions;
    state.profiles = versionData.profiles;
    state.answerById = versionData.answerById;
    state.prosConsByQuestion = versionData.prosConsByQuestion;
    state.evaluationType = versionData.evaluationType;
    state.evaluationInputs = versionData.evaluationInputs;
  }

  function updateTestModeWatermarkVisibility() {
    document.body.classList.toggle(
      "is-testmode-round",
      Boolean(
        state.quizStarted &&
        state.currentRoundTestMode &&
        !state.isFinishing &&
        !state.receiptPreviewOpen
      )
    );
  }

  function resetQuizState() {
    state.currentQuestionIndex = 0;
    state.userAnswers = [];
    state.starredQuestionIds = new Set();
    state.rapidInputTimestamps = [];
    state.interruptPromptActive = false;
    state.interruptInputUnlockAt = 0;

    elements.results.innerHTML = "";
    elements.results.style.display = "";
    elements.cocktailRecipe.innerHTML = "";
    elements.cocktailRecipe.style.display = "none";

    elements.resultsContainer.classList.remove("evaluation");
    elements.resultsContainer.style.display = "none";

    elements.question.style.display = "";
    elements.questionBox.classList.remove("is-starred");
    elements.btnJa.style.display = "";
    elements.btnNeutral.style.display = "";
    elements.btnNein.style.display = "";
    elements.backButton.style.display = "";
    
    if (elements.menuButton) {
      elements.menuButton.hidden = true;
    }
    elements.backButton.hidden = false;

    document.body.classList.remove("mode-wahlomat");
    document.body.classList.add("mode-wahlomat");

    elements.header.textContent = state.activeVersion?.ui?.menuTitle || "Wahlkneipe";
    elements.quizEdition.textContent = state.activeVersion?.ui?.optionTitle || "Edition";
    elements.progressFill.style.transform = "scaleX(0)";
    elements.progressMarkers.innerHTML = "";
    state.receiptPreviewOpen = false;
    state.currentRoundTestMode = false;
    state.currentRoundCompleted = false;
    state.testModeChordKeys.clear();
    state.receiptResetChordKeys.clear();
    updateTestModeWatermarkVisibility();
    hidePrintingOverlay();
    hideInterruptOverlay();
    hideInfoOverlay();
  }

  function showModeMenu() {
    state.quizStarted = false;
    state.isFinishing = false;
    state.receiptPreviewOpen = false;

    if (elements.menuButton) {
      elements.menuButton.hidden = false;
    }

    document.body.classList.remove("mode-wahlomat");

    elements.startScreen.style.display = "grid";
    elements.container.style.display = "none";
    if (state.activeEditionSelection) {
      renderActiveEditionSlider();
    }
    showNormalStartScreen();
    hidePrintingOverlay();
    hideInterruptOverlay();
    hideInfoOverlay();
  }

  function showEditionMenu() {
    state.quizStarted = false;
    state.adminMode = false;
    state.activeEditionSelection = false;

    if (elements.menuButton) {
      elements.menuButton.hidden = true;
    }

    elements.startScreen.style.display = "grid";
    elements.editionMenu.hidden = false;
    elements.startWahlomat.hidden = true;
    if (elements.adminPanel) {
      elements.adminPanel.hidden = true;
    }
    elements.container.style.display = "none";
    hidePrintingOverlay();
    hideInterruptOverlay();
    hideInfoOverlay();
  }

  function showNormalStartScreen() {
    elements.editionMenu.hidden = true;
    elements.startWahlomat.hidden = false;
    elements.startWahlomat.classList.toggle(
      "active-edition-start-panel",
      state.activeEditionSelection
    );
    if (elements.activeEditionSlider) {
      elements.activeEditionSlider.hidden = !state.activeEditionSelection;
    }
    if (elements.startHint) {
      elements.startHint.innerHTML = state.activeEditionSelection
        ? 'Drücke <img class="control-icon control-icon-inline" src="Data/Bilder/Icons/s_wichtig_Button.svg" alt="Wichtig"> um zu Starten'
        : "beliebigen Knopf zum Starten drücken";
    }
    if (elements.adminPanel) {
      elements.adminPanel.hidden = true;
    }
    state.adminMode = false;
  }

  function openAdminPanel() {
    state.adminMode = true;
    state.adminPasswordAuthed = false;
    state.adminPasswordValue = "";
    state.adminTreeNodes = [];
    state.adminTreeIndex = 0;
    state.adminSelectedNodePath = null;
    state.adminTreeGroupState = {};
    state.adminActionButtons = [];
    state.adminActionButtonIndex = -1;

    elements.editionMenu.hidden = true;
    elements.startWahlomat.hidden = true;
    if (elements.adminPanel) {
      elements.adminPanel.hidden = false;
    }

    showAdminPasswordView();
    renderAdminPasswordInput();
  }

  function closeAdminPanelToElectionMenu() {
    state.adminMode = false;
    state.adminPasswordAuthed = false;
    state.adminPasswordValue = "";
    state.adminTreeNodes = [];
    state.adminTreeIndex = 0;
    state.adminSelectedNodePath = null;
    state.adminTreeGroupState = {};
    state.adminActionButtons = [];
    state.adminActionButtonIndex = -1;
    if (elements.adminPanel) {
      elements.adminPanel.hidden = true;
    }
    renderElectionOptions();
    showEditionMenu();
  }

  function showAdminPasswordView() {
    if (elements.adminSubtitle) {
      elements.adminSubtitle.textContent = "Passwort eingeben";
    }
    if (elements.adminPasswordView) {
      elements.adminPasswordView.hidden = false;
    }
    if (elements.adminTreeView) {
      elements.adminTreeView.hidden = true;
    }
  }

  function showAdminTreeView() {
    if (elements.adminSubtitle) {
      elements.adminSubtitle.innerHTML = `
        <span class="admin-controls-grid">
          <span><img class="control-icon" src="Data/Bilder/Icons/q_ja_Button.svg" alt="Ja">Pfeil nach oben</span>
          <span><img class="control-icon" src="Data/Bilder/Icons/s_wichtig_Button.svg" alt="Wichtig">Auswahl durchschalten</span>
          <span><img class="control-icon" src="Data/Bilder/Icons/enter_nein_Button.svg" alt="Nein">Pfeil nach unten</span>
          <span><img class="control-icon" src="Data/Bilder/Icons/d_neutral_Button.svg" alt="Neutral">Bestätigen</span>
          <span class="admin-controls-back"><img class="control-icon" src="Data/Bilder/Icons/z_zurueck_Button.svg" alt="Zurück">Zurück</span>
        </span>`;
    }
    if (elements.adminPasswordView) {
      elements.adminPasswordView.hidden = true;
    }
    if (elements.adminTreeView) {
      elements.adminTreeView.hidden = false;
    }
    rebuildAdminTree();
  }

  function renderAdminPasswordInput(feedback = "") {
    const obscured = "● ".repeat(Math.max(state.adminPasswordValue.length, 0)).trim();
    if (elements.adminPasswordDots) {
      elements.adminPasswordDots.textContent = obscured || "● ● ● ● ● ●";
    }
    if (elements.adminPasswordFeedback) {
      elements.adminPasswordFeedback.textContent = feedback;
    }
  }

  function handleAdminPasswordKeydown(event, key) {
    if (key === "d") {
      event.preventDefault();
      if (state.adminPasswordValue === ADMIN_PASSWORD) {
        state.adminPasswordAuthed = true;
        showAdminTreeView();
      } else {
        state.adminPasswordValue = "";
        renderAdminPasswordInput("Falsches Passwort");
      }
      return true;
    }

    if (key === "backspace") {
      event.preventDefault();
      state.adminPasswordValue = state.adminPasswordValue.slice(0, -1);
      renderAdminPasswordInput();
      return true;
    }

    if (key === "z") {
      event.preventDefault();
      closeAdminPanelToElectionMenu();
      return true;
    }

    if (/^[a-y0-9]$/i.test(event.key) && state.adminPasswordValue.length < 24) {
      event.preventDefault();
      state.adminPasswordValue += event.key;
      renderAdminPasswordInput();
      return true;
    }

    return false;
  }

  function rebuildAdminTree() {
    const stats = normalizeAdminStats(state.adminStats);
    const count = Number(stats.receiptRoll.count) || 0;
    const capacity = Math.max(1, Number(stats.receiptRoll.capacity) || 800);
    const pct = Math.round((count / capacity) * 100);

    const groupState = state.adminTreeGroupState || {};
    const tree = [
      {
        id: "overview",
        label: "Übersicht",
        type: "group",
        expanded: groupState.overview !== false,
        children: [
          { id: "overview-valid", parent: "overview", level: 1, type: "value", label: `Gültige Spiele: ${stats.games.totalValid}` },
          { id: "overview-invalid", parent: "overview", level: 1, type: "value", label: `Ungueltig gesamt: ${(stats.games.invalid.aborted || 0) + (stats.games.invalid.testMode || 0)}` },
        ],
      },
      {
        id: "total-party-summary",
        label: "Gesamtwertung",
        type: "group",
        expanded: groupState["total-party-summary"] !== false,
        children: [
          { id: "overall-party-summary", parent: "total-party-summary", level: 1, type: "value", label: "Parteien aller Spiele" },
        ],
      },
      {
        id: "games",
        label: "Spiele",
        type: "group",
        expanded: groupState.games !== false,
        children: [
          { id: "games-aborted", parent: "games", level: 1, type: "value", label: `Abgebrochen: ${stats.games.invalid.aborted || 0}` },
          { id: "games-test", parent: "games", level: 1, type: "value", label: `Testmodus: ${stats.games.invalid.testMode || 0}` },
          {
            id: "games-variants",
            parent: "games",
            level: 1,
            type: "group",
            label: "Varianten",
            expanded: groupState["games-variants"] !== false,
            children: Object.entries(stats.games.byVariant || {}).sort(([a], [b]) => a.localeCompare(b)).map(([variantId, value]) => ({
              id: `variant-${variantId}`,
              parent: "games-variants",
              level: 2,
              type: "value",
              label: `${variantId}: ${Number(value) || 0}`,
            })),
          },
        ],
      },
      {
        id: "questions",
        label: "Fragen",
        type: "group",
        expanded: groupState.questions !== false,
        children: Object.entries(stats.games.byElection || {}).sort(([a], [b]) => a.localeCompare(b)).map(([electionId, electionStats]) => ({
          id: `questions-group-${electionId}`,
          parent: "questions",
          level: 1,
          type: "group",
          label: `${electionId}`,
          expanded: groupState[`questions-group-${electionId}`] !== false,
          children: [
            {
              id: `questions-${electionId}`,
              parent: `questions-group-${electionId}`,
              level: 2,
              type: "value",
              label: `${Object.keys((electionStats && electionStats.questions) || {}).length} Fragen erfasst`,
            },
          ],
        })),
      },
      {
        id: "party",
        label: "Parteien je Wahl",
        type: "group",
        expanded: groupState.party !== false,
        children: Object.entries(stats.games.byElection || {}).sort(([a], [b]) => a.localeCompare(b)).map(([electionId, electionStats]) => ({
          id: `party-group-${electionId}`,
          parent: "party",
          level: 1,
          type: "group",
          label: `${electionId}`,
          expanded: groupState[`party-group-${electionId}`] !== false,
          children: [
            {
              id: `party-${electionId}`,
              parent: `party-group-${electionId}`,
              level: 2,
              type: "value",
              label: `${Object.keys((electionStats && electionStats.parties) || {}).length} Parteien erfasst`,
            },
          ],
        })),
      },
      {
        id: "receipt",
        label: "Bonrolle",
        type: "group",
        expanded: groupState.receipt !== false,
        children: [
          { id: "receipt-count", parent: "receipt", level: 1, type: "value", label: `Gedruckte Bons: ${count}` },
          { id: "receipt-usage", parent: "receipt", level: 1, type: "value", label: `Auslastung: ${pct}% von ${capacity}` },
          { id: "receipt-resets", parent: "receipt", level: 1, type: "value", label: `Resets: ${stats.receiptRoll.resets || 0}` },
        ],
      },
      {
        id: "actions",
        label: "Aktionen",
        type: "group",
        expanded: groupState.actions !== false,
        children: [
          { id: "action-export", parent: "actions", level: 1, type: "action", label: "Daten exportieren" },
          { id: "action-clear-stats", parent: "actions", level: 1, type: "action", label: "Alle Spielerdaten löschen" },
        ],
      },
    ];

    const rows = [];
    const pushVisible = (node, level = 0, parentGroupId = null) => {
      const normalized = { ...node, level, parent: parentGroupId || node.parent || null };
      rows.push(normalized);

      if (node.type === "group" && node.expanded && Array.isArray(node.children)) {
        node.children.forEach((child) => pushVisible(child, level + 1, node.id));
      }
    };

    tree.forEach((group) => pushVisible(group, 0));

    state.adminTreeNodes = rows;
    state.adminTreeGroupState = groupState;
    state.adminTreeIndex = Math.max(0, Math.min(state.adminTreeIndex, rows.length - 1));
    renderAdminTree();
    renderAdminDetail();
  }

  function renderAdminTree() {
    if (!elements.adminTree) {
      return;
    }

    elements.adminTree.innerHTML = "";
    state.adminTreeNodes.forEach((node, index) => {
      const item = document.createElement("div");
      item.className = "admin-tree-item";
      if (node.type === "group") {
        item.classList.add("is-group");
      } else if (node.type === "action") {
        item.classList.add("is-action");
      } else {
        item.classList.add("is-value");
      }
      if (index === state.adminTreeIndex) {
        item.classList.add("is-active");
      }
      if (state.adminSelectedNodePath === node.id) {
        item.classList.add("is-selected");
      }
      item.style.paddingLeft = `${0.6 + node.level * 1.0}rem`;
      const prefix = node.type === "group" ? (node.expanded ? "▾ " : "▸ ") : "• ";
      item.textContent = `${prefix}${node.label}`;
      elements.adminTree.appendChild(item);
    });
  }

  function aggregatePartyTotalsFromByElection(byElection = {}) {
    const totals = {};
    const allElectionStats = byElection || {};

    Object.values(allElectionStats).forEach((electionStats) => {
      const parties = electionStats && electionStats.parties ? electionStats.parties : {};
      Object.entries(parties).forEach(([partyName, bucket]) => {
        const totalPercentage = Number(bucket.totalPercentage) || 0;
        const count = Number(bucket.count) || 0;
        const placements = bucket.positions && typeof bucket.positions === "object" ? bucket.positions : {};
        const firstPlace = Number(bucket.firstPlace) || 0;
        const secondPlace = Number(bucket.secondPlace) || 0;

        if (!totals[partyName]) {
          totals[partyName] = { totalPercentage: 0, count: 0, firstPlace: 0, secondPlace: 0, placements: {} };
        }

        totals[partyName].totalPercentage += totalPercentage;
        totals[partyName].count += count;
        totals[partyName].firstPlace += firstPlace;
        totals[partyName].secondPlace += secondPlace;

        Object.entries(placements).forEach(([place, value]) => {
          const numericPlace = String(place);
          totals[partyName].placements[numericPlace] = (Number(totals[partyName].placements[numericPlace]) || 0) + (Number(value) || 0);
        });
      });
    });

    const grandTotal = Object.values(totals).reduce((sum, item) => sum + (Number(item.totalPercentage) || 0), 0);
    const ranking = Object.entries(totals)
      .map(([partyName, item]) => ({
        partyName,
        totalPercentage: Number(item.totalPercentage) || 0,
        count: Number(item.count) || 0,
        averagePercentage: item.count ? (Number(item.totalPercentage) || 0) / item.count : 0,
        shareOfAll: grandTotal ? (((Number(item.totalPercentage) || 0) / grandTotal) * 100) : 0,
        firstPlace: Number(item.firstPlace) || 0,
        secondPlace: Number(item.secondPlace) || 0,
        placements: item.placements || {},
      }))
      .sort((left, right) => right.totalPercentage - left.totalPercentage);

    return { ranking, grandTotal };
  }

  function aggregatePartyTotals(stats) {
    return aggregatePartyTotalsFromByElection(stats.games.byElection || {});
  }

  function splitCompactList(items, columnLimit = 12) {
    const firstColumn = [];
    const secondColumn = [];
    const overflow = [];

    items.forEach((item, index) => {
      if (index < columnLimit) {
        firstColumn.push(item);
      } else if (index < columnLimit * 2) {
        secondColumn.push(item);
      } else {
        overflow.push(item);
      }
    });

    return { firstColumn, secondColumn, overflow };
  }

  function buildPlacementSummaryHtml(placements = {}) {
    const items = Object.entries(placements)
      .sort(([left], [right]) => Number(left) - Number(right))
      .map(([place, value]) => `Platz ${place}: ${Number(value) || 0}`);

    if (!items.length) {
      return "<span class='admin-empty'>Noch keine Platzierungen</span>";
    }

    return `<div class='admin-placement-list'>${items.map((line) => `<span>${escapeHtml(line)}</span>`).join("")}</div>`;
  }

  function buildBonStyleSummaryHtml(stats) {
    const { ranking } = aggregatePartyTotals(stats);
    const lines = ranking
      .slice(0, 8)
      .map((item) => `<div class='admin-bon-row'><span>${escapeHtml(item.partyName)}</span><strong>${(Number(item.shareOfAll) || 0).toFixed(1)}%</strong></div>`);

    if (!lines.length) {
      return "<div class='admin-empty'>Noch keine Partei-Statistik</div>";
    }

    return `<div class='admin-bon-list'>${lines.join("")}</div>`;
  }

  function buildPerStartSummaryHtml(stats) {
    const startStats = stats.games.currentStart || createDefaultStartStats();
    const { ranking } = aggregatePartyTotalsFromByElection(startStats.byElection || {});
    const rows = ranking.map((item) => ({
      partyName: item.partyName,
      avg: Number(item.averagePercentage) || 0,
    }));

    if (!rows.length) {
      return "<div class='admin-empty'>Noch keine Startwertungen</div>";
    }

    return `<div class='admin-bon-list'>${rows
      .slice(0, 8)
      .map((item) => `<div class='admin-bon-row'><span>${escapeHtml(item.partyName)}</span><strong>${(Number(item.avg) || 0).toFixed(1)}%</strong></div>`)
      .join("")}</div>`;
  }

  function buildQuestionsSummaryHtml(stats) {
    const entries = [];
    const elections = stats.games.byElection || {};

    Object.entries(elections).forEach(([electionId, electionStats]) => {
      const questions = electionStats && electionStats.questions ? electionStats.questions : {};
      Object.entries(questions).forEach(([questionId, bucket]) => {
        entries.push({
          label: `${electionId}: ${bucket.title || questionId}`,
          value: `${Number(bucket.JA) || 0} J / ${Number(bucket.NEUTRAL) || 0} N / ${Number(bucket.NEIN) || 0} S`,
        });
      });
    });

    const { firstColumn, secondColumn, overflow } = splitCompactList(entries, 8);
    const renderColumn = (columnItems) => columnItems.map((entry) => `
      <div class='admin-mini-row'>
        <span>${escapeHtml(entry.label)}</span>
        <strong>${escapeHtml(entry.value)}</strong>
      </div>`).join("");

    const extra = overflow.length ? `<div class='admin-section-box admin-section-compact'><h4>Weitere Fragen</h4>${renderColumn(overflow)}</div>` : "";

    return `
      <div class='admin-two-col'>
        <div class='admin-section-box admin-section-compact'>
          <h4>Fragenblock A</h4>
          ${renderColumn(firstColumn)}
        </div>
        <div class='admin-section-box admin-section-compact'>
          <h4>Fragenblock B</h4>
          ${renderColumn(secondColumn || [])}
        </div>
      </div>
      ${extra}
    `;
  }

  function buildPartySummaryHtml(stats) {
    const { ranking } = aggregatePartyTotals(stats);
    const entries = ranking.map((item) => ({
      label: item.partyName,
      value: `${(Number(item.totalPercentage) || 0).toFixed(1)}% gesamt · ${(Number(item.shareOfAll) || 0).toFixed(1)}% Anteil`,
      placement: buildPlacementSummaryHtml(item.placements),
    }));

    const { firstColumn, secondColumn, overflow } = splitCompactList(entries, 8);
    const renderPartyBox = (columnItems) => columnItems.map((entry) => `
      <div class='admin-party-box'>
        <div class='admin-party-head'>
          <span>${escapeHtml(entry.label)}</span>
          <strong>${escapeHtml(entry.value)}</strong>
        </div>
        ${entry.placement}
      </div>`).join("");

    const extra = overflow.length ? `<div class='admin-section-box admin-section-compact'><h4>Weitere Parteien</h4>${renderPartyBox(overflow)}</div>` : "";

    return `
      <div class='admin-two-col'>
        <div class='admin-section-box admin-section-compact'>
          <h4>Parteiblock A</h4>
          ${renderPartyBox(firstColumn)}
        </div>
        <div class='admin-section-box admin-section-compact'>
          <h4>Parteiblock B</h4>
          ${renderPartyBox(secondColumn || [])}
        </div>
      </div>
      ${extra}
    `;
  }

  async function executeAdminExport() {
    if (window.appStats && typeof window.appStats.export === "function") {
      try {
        const path = await window.appStats.export();
        renderAdminDetail(`Export erfolgreich:\n${path}`);
      } catch (error) {
        renderAdminDetail(`Export fehlgeschlagen:\n${error.message}`);
      }
    }
  }

  function promptAdminStatsReset() {
    state.adminDeleteConfirmPending = true;
    renderAdminDetail("Achtung: Dadurch werden alle Spielstatistiken gelöscht.\nBon-Daten bleiben erhalten.\n\nZum Bestätigen erneut die Neutral-Taste (D) drücken oder den Button erneut wählen.\nZum Abbrechen die Zurück-Taste (Z) drücken.");
  }

  function confirmAdminStatsReset() {
    resetAllGameStatsExceptReceipt();
    renderAdminDetail("Alle Spielerdaten wurden gelöscht.\nDie Bonrolle blieb erhalten.");
  }

  function updateAdminActionButtonSelection() {
    if (!Array.isArray(state.adminActionButtons) || !state.adminActionButtons.length) {
      state.adminActionButtonIndex = -1;
      return;
    }

    if (state.adminActionButtonIndex < 0 || state.adminActionButtonIndex >= state.adminActionButtons.length) {
      state.adminActionButtonIndex = 0;
    }

    state.adminActionButtons.forEach((control, index) => {
      const isActive = index === state.adminActionButtonIndex;
      control.classList.toggle("is-key-active", isActive);
    });
  }

  function stepAdminActionButton() {
    if (!Array.isArray(state.adminActionButtons) || !state.adminActionButtons.length) {
      return false;
    }

    state.adminActionButtonIndex =
      (state.adminActionButtonIndex + 1 + state.adminActionButtons.length) % state.adminActionButtons.length;
    updateAdminActionButtonSelection();
    const activeControl = state.adminActionButtons[state.adminActionButtonIndex];
    if (activeControl) {
      activeControl.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
    return true;
  }

  function triggerSelectedAdminActionButton() {
    if (!Array.isArray(state.adminActionButtons) || !state.adminActionButtons.length) {
      return false;
    }

    if (state.adminActionButtonIndex < 0 || state.adminActionButtonIndex >= state.adminActionButtons.length) {
      state.adminActionButtonIndex = 0;
    }

    const activeControl = state.adminActionButtons[state.adminActionButtonIndex];
    if (!activeControl) {
      return false;
    }

    activeControl.click();
    return true;
  }

  function wireAdminDetailActions() {
    if (!elements.adminDetail) {
      return;
    }

    state.adminActionButtons = Array.from(
      elements.adminDetail.querySelectorAll("[data-admin-action], .admin-foldout > summary")
    );
    if (!state.adminActionButtons.length) {
      state.adminActionButtonIndex = -1;
    }
    updateAdminActionButtonSelection();

    state.adminActionButtons.forEach((button, index) => {
      button.addEventListener("click", async () => {
        state.adminActionButtonIndex = index;
        updateAdminActionButtonSelection();
        const actionId = button.getAttribute("data-admin-action");
        if (actionId === "export") {
          await executeAdminExport();
          return;
        }

        if (actionId === "clear-stats") {
          if (!state.adminDeleteConfirmPending) {
            promptAdminStatsReset();
            return;
          }
          confirmAdminStatsReset();
        }
      });
    });
  }

  function renderAdminDetail(detailText = "") {
    if (!elements.adminDetail) {
      return;
    }

    if (detailText) {
      elements.adminDetail.innerHTML = `<div class='admin-detail-plain'>${escapeHtml(detailText).replace(/\n/g, '<br>')}</div>`;
      return;
    }

    const stats = normalizeAdminStats(state.adminStats);
    const count = Number(stats.receiptRoll.count) || 0;
    const capacity = Math.max(1, Number(stats.receiptRoll.capacity) || 800);
    const percentage = Math.round((count / capacity) * 100);
    const validGames = Number(stats.games.totalValid) || 0;
    const invalidGames = (Number(stats.games.invalid.aborted) || 0) + (Number(stats.games.invalid.testMode) || 0);
    const overallPartySummary = aggregatePartyTotals(stats);
    const topParties = overallPartySummary.ranking.slice(0, 6);
    const resetHint = state.adminDeleteConfirmPending
      ? "Reset wartet auf Bestätigung. D erneut drücken oder erneut auf Löschen klicken."
      : "Reset ist möglich, Bon-Daten bleiben erhalten.";

    elements.adminDetail.innerHTML = `
      <div class='admin-detail-content'>
        <div class='admin-summary-grid'>
          <div class='admin-stat-card admin-stat-card-yellow'>
            <span class='admin-stat-label'>Gültige Spiele</span>
            <strong>${validGames}</strong>
          </div>
          <div class='admin-stat-card admin-stat-card-red'>
            <span class='admin-stat-label'>Ungueltig</span>
            <strong>${invalidGames}</strong>
          </div>
          <div class='admin-stat-card admin-stat-card-blue'>
            <span class='admin-stat-label'>Bonrolle</span>
            <strong>${count}/${capacity}</strong>
          </div>
          <div class='admin-stat-card admin-stat-card-green'>
            <span class='admin-stat-label'>Auslastung</span>
            <strong>${percentage}%</strong>
          </div>
        </div>

        <div class='admin-section-box'>
          <h3>Gesamtwertung</h3>
          ${buildBonStyleSummaryHtml(stats)}
        </div>

        <div class='admin-section-box'>
          <h3>Pro Start</h3>
          ${buildPerStartSummaryHtml(stats)}
        </div>

        <div class='admin-section-box'>
          <h3>Top Parteien</h3>
          <div class='admin-bon-list'>${topParties.map((item, index) => `<div class='admin-bon-row'><span>${index + 1}. ${escapeHtml(item.partyName)}</span><strong>${(Number(item.shareOfAll) || 0).toFixed(1)}%</strong></div>`).join("") || "<div class='admin-empty'>Noch keine Daten</div>"}</div>
        </div>

        <div class='admin-section-box'>
          <h3>Aktionen</h3>
          <div class='admin-action-row'>
            <button type='button' class='admin-action-btn admin-action-btn-export' data-admin-action='export'>Daten exportieren</button>
            <button type='button' class='admin-action-btn admin-action-btn-reset' data-admin-action='clear-stats'>Alle Spielerdaten löschen</button>
          </div>
          <div class='admin-note'>Beim Start wird automatisch eine neue Datei erstellt. Nach jedem Durchlauf wird sie aktualisiert.</div>
          <div class='admin-note'>${escapeHtml(resetHint)}</div>
        </div>

        <details class='admin-foldout' open>
          <summary>Parteien im Detail</summary>
          <div class='admin-foldout-body'>
            ${buildPartySummaryHtml(stats)}
          </div>
        </details>

        <details class='admin-foldout'>
          <summary>Fragen im Detail</summary>
          <div class='admin-foldout-body'>
            ${buildQuestionsSummaryHtml(stats)}
          </div>
        </details>

        <div class='admin-section-box'>
          <h3>Navigation</h3>
          <div class='admin-note'>Q: Ja-Taste (hoch) · Enter: Nein-Taste (runter) · S: Wichtig-Taste (durchschalten) · D: Neutral-Taste (auslösen) · Z: Zurück-Taste</div>
        </div>
      </div>
    `;

    wireAdminDetailActions();
  }

  function resetAllGameStatsExceptReceipt() {
    const stats = normalizeAdminStats(state.adminStats);
    stats.games = {
      totalValid: 0,
      byVariant: {},
      invalid: {
        aborted: 0,
        testMode: 0,
      },
      byElection: {},
      currentStart: createDefaultStartStats(),
    };
    stats.meta = stats.meta || {};
    stats.meta.updatedAt = new Date().toISOString();
    state.adminStats = stats;
    state.currentRoundCompleted = false;
    state.adminDeleteConfirmPending = false;
    markAdminStatsDirty();
    rebuildAdminTree();
  }

  async function handleAdminSelect() {
    const node = state.adminTreeNodes[state.adminTreeIndex];
    if (!node) {
      return;
    }

    if (node.type === "group") {
      state.adminTreeGroupState = state.adminTreeGroupState || {};
      state.adminTreeGroupState[node.id] = !(state.adminTreeGroupState[node.id] !== false);
      rebuildAdminTree();
      state.adminSelectedNodePath = node.id;
      renderAdminTree();
      return;
    }

    state.adminSelectedNodePath = node.id;
    renderAdminTree();

    if (node.type === "action" && node.id === "action-export") {
      await executeAdminExport();
      return;
    }

    if (node.type === "action" && node.id === "action-clear-stats") {
      if (!state.adminDeleteConfirmPending) {
        promptAdminStatsReset();
        return;
      }

      confirmAdminStatsReset();
      return;
    }

    if (node.id === "overall-party-summary") {
      const { ranking } = aggregatePartyTotals(normalizeAdminStats(state.adminStats));
      const lines = ["Gesamtwertung: Parteien aller Spiele", ""];
      if (!ranking.length) {
        lines.push("Noch keine Spielerdaten vorhanden.");
      } else {
        ranking.forEach(({ partyName, averagePercentage, shareOfAll, firstPlace, secondPlace, count }, index) => {
          lines.push(`${index + 1}. ${partyName}`);
          lines.push(`   Durchschnitt: ${averagePercentage.toFixed(1)}% je Spiel`);
          lines.push(`   Anteil gesamt: ${shareOfAll.toFixed(1)}% aller Spielwerte`);
          lines.push(`   Platz 1: ${firstPlace} | Platz 2: ${secondPlace} | Einträge: ${count}`);
          lines.push("");
        });
      }
      renderAdminDetail(lines.join("\n").trim());
      return;
    }

    if (node.id.startsWith("questions-")) {
      const electionId = node.id.replace("questions-", "");
      const electionStats = (state.adminStats?.games?.byElection || {})[electionId] || {};
      const questions = electionStats.questions || {};
      const lines = [`Fragenstatistik: ${electionId}`, ""];
      Object.entries(questions).forEach(([questionId, bucket]) => {
        const total = Math.max(1, Number(bucket.total) || 0);
        const ja = Number(bucket.JA) || 0;
        const neutral = Number(bucket.NEUTRAL) || 0;
        const nein = Number(bucket.NEIN) || 0;
        lines.push(`${questionId} - ${bucket.title || "Frage"}`);
        lines.push(`  JA: ${ja} (${Math.round((ja / total) * 100)}%)`);
        lines.push(`  NEUTRAL: ${neutral} (${Math.round((neutral / total) * 100)}%)`);
        lines.push(`  NEIN: ${nein} (${Math.round((nein / total) * 100)}%)`);
        lines.push("");
      });
      renderAdminDetail(lines.join("\n").trim());
      return;
    }

    if (node.id.startsWith("party-")) {
      const electionId = node.id.replace("party-", "");
      const electionStats = (state.adminStats?.games?.byElection || {})[electionId] || {};
      const parties = electionStats.parties || {};
      const lines = [`Parteistatistik: ${electionId}`, ""];
      Object.entries(parties)
        .sort(([, left], [, right]) => (Number(right.totalPercentage) || 0) - (Number(left.totalPercentage) || 0))
        .forEach(([partyName, bucket]) => {
          const count = Math.max(1, Number(bucket.count) || 0);
          const avg = (Number(bucket.totalPercentage) || 0) / count;
          lines.push(`${partyName}`);
          lines.push(`  Durchschnitt: ${avg.toFixed(1)}%`);
          lines.push(`  Platz 1: ${Number(bucket.firstPlace) || 0}`);
          lines.push(`  Platz 2: ${Number(bucket.secondPlace) || 0}`);
          lines.push("");
        });
      renderAdminDetail(lines.join("\n").trim());
      return;
    }

    renderAdminDetail(node.label);
  }

  function handleAdminTreeNavigation(key) {
    if (!state.adminTreeNodes.length) {
      return false;
    }

    const detailContainer = elements.adminDetail;

    if (key === "q") {
      if (detailContainer) {
        detailContainer.scrollBy({ top: -ADMIN_MICRO_SCROLL_PX, behavior: "smooth" });
        return true;
      }
      state.adminTreeIndex =
        (state.adminTreeIndex - 1 + state.adminTreeNodes.length) % state.adminTreeNodes.length;
      renderAdminTree();
      renderAdminDetail();
      return true;
    }

    if (key === "enter") {
      if (detailContainer) {
        detailContainer.scrollBy({ top: ADMIN_MICRO_SCROLL_PX, behavior: "smooth" });
        return true;
      }
      state.adminTreeIndex = (state.adminTreeIndex + 1) % state.adminTreeNodes.length;
      renderAdminTree();
      renderAdminDetail();
      return true;
    }

    if (key === "d") {
      if (state.adminDeleteConfirmPending) {
        confirmAdminStatsReset();
        return true;
      }
      if (triggerSelectedAdminActionButton()) {
        return true;
      }
      return false;
    }

    if (key === "s") {
      return stepAdminActionButton();
    }

    if (key === "z") {
      if (state.adminDeleteConfirmPending) {
        state.adminDeleteConfirmPending = false;
        renderAdminDetail();
        return true;
      }
      closeAdminPanelToElectionMenu();
      return true;
    }

    return false;
  }

  function startMenuButtonHold() {
    if (!state.quizStarted || state.isFinishing) {
      return;
    }

    state.holdButtonProgress = 0;
    const startTime = Date.now();
    const holdDurationMs = 10000;

    const updateProgress = () => {
      const elapsed = Date.now() - startTime;
      state.holdButtonProgress = Math.min(elapsed / holdDurationMs, 1);
      updateMenuButtonVisuals();

      if (state.holdButtonProgress < 1 && state.holdButtonTimer) {
        state.holdButtonTimer = requestAnimationFrame(updateProgress);
      } else if (state.holdButtonProgress >= 1) {
        completeMenuButtonHold();
      }
    };

    state.holdButtonTimer = requestAnimationFrame(updateProgress);
  }

  function cancelMenuButtonHold() {
    if (state.holdButtonTimer) {
      cancelAnimationFrame(state.holdButtonTimer);
      state.holdButtonTimer = null;
    }
    state.holdButtonProgress = 0;
    updateMenuButtonVisuals();
  }

  function startBackButtonHold() {
    if (!state.quizStarted || state.isFinishing || elements.backButton.disabled) {
      return;
    }

    cancelBackButtonHold();
    state.backHoldTimer = setTimeout(() => {
      state.backHoldTriggered = true;
      showInterruptOverlay();
    }, BACK_HOLD_DURATION_MS);
  }

  function finishBackButtonHold() {
    if (state.backHoldTimer) {
      clearTimeout(state.backHoldTimer);
      state.backHoldTimer = null;
    }
  }

  function cancelBackButtonHold() {
    finishBackButtonHold();
    state.backHoldTriggered = false;
  }

  function startZHold() {
    if (!state.quizStarted || state.isFinishing) {
      return;
    }

    finishZHold();
    state.zKeyDownForHold = true;
    state.zHoldTriggered = false;
    state.zHoldTimer = setTimeout(() => {
      state.zHoldTimer = null;
      state.zHoldTriggered = true;
      showInterruptOverlay();
    }, Z_HOLD_DURATION_MS);
  }

  function finishZHold() {
    if (state.zHoldTimer) {
      clearTimeout(state.zHoldTimer);
      state.zHoldTimer = null;
    }
  }

  function updateMenuButtonVisuals() {
    if (!elements.menuButton) {
      return;
    }

    const percentage = Math.round(state.holdButtonProgress * 100);
    elements.menuButton.style.setProperty("--progress", `${percentage}%`);

    if (state.holdButtonProgress >= 1) {
      elements.menuButton.classList.add("hold-complete");
    } else {
      elements.menuButton.classList.remove("hold-complete");
    }
  }

  function completeMenuButtonHold() {
    state.holdButtonProgress = 0;
    updateMenuButtonVisuals();
    goToElectionsMenu();
  }

  function goToElectionsMenu() {
    state.quizStarted = false;
    state.isFinishing = false;
    resetQuizState();
    renderElectionOptions();
    showEditionMenu();
  }

  function getVariantStatsKey() {
    return state.selectedVersionId || state.activeVersion?.id || "unknown-variant";
  }

  function markCurrentRoundAsTestMode() {
    if (!state.quizStarted || state.currentRoundCompleted || state.currentRoundTestMode) {
      return;
    }

    state.currentRoundTestMode = true;
    updateTestModeWatermarkVisibility();
    showPrintingPhase("TESTMODUS AKTIV");
    setTimeout(() => {
      if (!state.isFinishing) {
        hidePrintingOverlay();
      }
    }, 900);
  }

  function resetReceiptRollCount() {
    const stats = normalizeAdminStats(state.adminStats);
    stats.receiptRoll.count = 0;
    stats.receiptRoll.resets = (Number(stats.receiptRoll.resets) || 0) + 1;
    stats.receiptRoll.lastResetAt = new Date().toISOString();
    state.adminStats = stats;
    markAdminStatsDirty();
    if (state.adminMode && state.adminPasswordAuthed) {
      rebuildAdminTree();
      renderAdminDetail("Bonrollenzaehler wurde auf 0 gesetzt.");
    }
  }

  function recordInvalidRound(reason) {
    if (state.currentRoundCompleted) {
      return;
    }

    const stats = normalizeAdminStats(state.adminStats);
    if (reason === "aborted") {
      stats.games.invalid.aborted = (Number(stats.games.invalid.aborted) || 0) + 1;
      stats.games.currentStart.invalid.aborted = (Number(stats.games.currentStart.invalid.aborted) || 0) + 1;
    } else if (reason === "testMode") {
      stats.games.invalid.testMode = (Number(stats.games.invalid.testMode) || 0) + 1;
      stats.games.currentStart.invalid.testMode = (Number(stats.games.currentStart.invalid.testMode) || 0) + 1;
    }
    state.adminStats = stats;
    state.currentRoundCompleted = true;
    markAdminStatsDirty();
  }

  function recordValidRound(results) {
    if (state.currentRoundCompleted || state.currentRoundTestMode) {
      return;
    }

    const stats = normalizeAdminStats(state.adminStats);
    stats.games.totalValid = (Number(stats.games.totalValid) || 0) + 1;
    stats.games.currentStart.totalValid = (Number(stats.games.currentStart.totalValid) || 0) + 1;

    const variantKey = getVariantStatsKey();
    stats.games.byVariant[variantKey] = (Number(stats.games.byVariant[variantKey]) || 0) + 1;
    stats.games.currentStart.byVariant[variantKey] = (Number(stats.games.currentStart.byVariant[variantKey]) || 0) + 1;

    const safeElectionId = state.selectedElectionId || "unknown-election";
    const electionBucketAll = ensureElectionBucket(stats.games.byElection, safeElectionId);
    const electionBucketStart = ensureElectionBucket(stats.games.currentStart.byElection, safeElectionId);

    applyQuestionStatsToElection(electionBucketAll);
    applyQuestionStatsToElection(electionBucketStart);

    applyPartyResultStatsToElection(electionBucketAll, results);
    applyPartyResultStatsToElection(electionBucketStart, results);

    state.adminStats = stats;
    state.currentRoundCompleted = true;
    markAdminStatsDirty();
  }

  function handleAnswerInput(answer) {
    if (state.isFinishing) {
      return;
    }

    if (state.interruptPromptActive) {
      handleInterruptChoice(answer);
      return;
    }

    if (shouldTriggerInterruptPrompt()) {
      showInterruptOverlay();
      return;
    }

    handleClick(answer);
  }

  function shouldTriggerInterruptPrompt() {
    if (!state.quizStarted || state.currentQuestionIndex >= state.questions.length) {
      return false;
    }

    const now = Date.now();
    state.rapidInputTimestamps = state.rapidInputTimestamps.filter(
      (timestamp) => now - timestamp <= RAPID_INPUT_WINDOW_MS
    );
    state.rapidInputTimestamps.push(now);

    if (state.rapidInputTimestamps.length >= RAPID_INPUT_COUNT_THRESHOLD) {
      state.rapidInputTimestamps = [];
      return true;
    }

    return false;
  }

  function hideModeMenu() {
    elements.startScreen.style.display = "none";
    elements.container.style.display = "flex";
  }

  function showQuestion() {
    if (state.currentQuestionIndex >= state.questions.length) {
      calculateAndShowResults();
      return;
    }

    const totalQuestions = state.questions.length;
    elements.questionNumber.textContent =
      "Frage " +
      (state.currentQuestionIndex + 1) +
      " von " +
      totalQuestions;

    const currentQuestion = state.questions[state.currentQuestionIndex];
    elements.questionTitle.textContent = currentQuestion.title;
    resizeQuestionRule();
    updateQuestionStar(currentQuestion.id);
    elements.backButton.disabled = state.currentQuestionIndex === 0;

    elements.question.textContent = currentQuestion.question;

    updateProgress(totalQuestions);
  }

  function resizeQuestionRule() {
    const headingWidth = elements.questionHeading.getBoundingClientRect().width;
    const titleWidth = elements.questionTitle.scrollWidth;
    const symbolSpace = 7.5 * parseFloat(getComputedStyle(document.documentElement).fontSize);
    const availableWidth = elements.questionBox.clientWidth;
    const ruleWidth = Math.min(
      availableWidth,
      Math.max(headingWidth, titleWidth + symbolSpace)
    );

    elements.questionRule.style.width = ruleWidth + "px";
  }

  function updateProgress(totalQuestions) {
    const progressPercent =
      (state.currentQuestionIndex / Math.max(totalQuestions - 1, 1)) * 100;

    elements.progressFill.style.transform = "scaleX(" + (progressPercent / 100) + ")";
    elements.progressMarkers.innerHTML = "";

    state.questions.forEach((question, index) => {
      const marker = document.createElement("span");
      const isCurrent = index === state.currentQuestionIndex;
      const isStart = index === 0;
      const isStarred = state.starredQuestionIds.has(question.id);

      marker.className = "progress-marker";
      marker.classList.toggle("is-current", isCurrent);
      marker.classList.toggle("is-start", isStart);
      marker.classList.toggle("is-starred", isStarred);
      marker.classList.toggle("is-answered", index < state.currentQuestionIndex);
      marker.style.left = (index / Math.max(totalQuestions - 1, 1)) * 100 + "%";
      marker.textContent = isStarred ? "★" : isCurrent && !isStart ? index + 1 : "";
      marker.setAttribute("aria-label", "Frage " + (index + 1));
      elements.progressMarkers.appendChild(marker);
    });
  }

  function showInfoOverlay() {
    if (!state.quizStarted || state.currentQuestionIndex >= state.questions.length) {
      return;
    }

    const question = state.questions[state.currentQuestionIndex];
    const info = state.prosConsByQuestion[question.id] || {
      about: "",
      pros: [],
      cons: [],
    };

    elements.infoContent.innerHTML = "";
    if (elements.infoHint) {
      elements.infoHint.textContent = "Info-Fenster schließen: Info-Taste (I) loslassen";
    }
    appendInfoSection(elements.infoContent, "Darum geht's", [info.about]);
    appendInfoSection(elements.infoContent, "Pro", info.pros);
    appendInfoSection(elements.infoContent, "Contra", info.cons);
    elements.infoOverlay.classList.add("is-visible");
  }

  function appendInfoSection(container, heading, entries) {
    const section = document.createElement("section");
    section.className = "info-section";

    const title = document.createElement("h3");
    title.textContent = heading;
    section.appendChild(title);

    entries.filter(Boolean).forEach((entry) => {
      const paragraph = document.createElement("p");
      paragraph.textContent = entry;
      section.appendChild(paragraph);
    });

    if (heading === "Darum geht's") {
      const disclaimer = document.createElement("p");
      disclaimer.className = "info-disclaimer";
      disclaimer.textContent =
        "Hinweis: Diese Argumente stammen direkt aus den Begründungen der Parteien. Sie dienen als neutrale Hilfe für die eigene Entscheidung.";
      section.appendChild(disclaimer);
    }

    container.appendChild(section);
  }

  function hideInfoOverlay() {
    if (elements.infoOverlay) {
      elements.infoOverlay.classList.remove("is-visible");
    }
  }

  function showControlsOverlay() {
    if (state.isFinishing || !elements.infoOverlay) {
      return;
    }

    elements.infoContent.innerHTML = `
      <section class="info-section">
        <p>Drück die bunten Knöpfe, beantworte die Fragen und finde heraus, wie du zu den aktuellen politischen Themen stehst. Am Ende bekommst du dein persönliches Geschmacksprofil, zusammengestellt aus deinen eigenen Wahlentscheidungen.</p>
        <p>Politik muss nicht immer kompliziert, trocken oder unangenehm sein. Vielleicht fällt es dir leichter, über deine eigene Meinung nachzudenken, wenn du einfach mal spielerisch loslegst. Hier musst du nichts rechtfertigen und niemanden überzeugen. Es geht erst einmal nur darum, deine eigenen Standpunkte zu entdecken und am Ende herauszufinden wie deine Meinung eigentlich schmeckt.</p>
        <p>Denn Demokratie lebt davon, dass wir uns mit Politik auseinandersetzen. Mit unseren eigenen Meinungen genauso wie mit denen anderer.</p>
        <p></p>
        <h3>Steuerung</h3>
        <div class="controls-help-grid">
          <p><img class="control-icon" src="Data/Bilder/Icons/q_ja_Button.svg" alt="Ja">Frage mit Ja beantworten</p>
          <p><img class="control-icon" src="Data/Bilder/Icons/d_neutral_Button.svg" alt="Neutral">Frage neutral beantworten</p>
          <p><img class="control-icon" src="Data/Bilder/Icons/enter_nein_Button.svg" alt="Nein">Frage mit Nein beantworten</p>
          <p><img class="control-icon" src="Data/Bilder/Icons/s_wichtig_Button.svg" alt="Wichtig">Frage als wichtig markieren; sie zählt doppelt</p>
          <p><img class="control-icon" src="Data/Bilder/Icons/z_zurueck_Button.svg" alt="Zurück">Zur vorherigen Frage; gedrückt halten zum Abbrechen</p>
          <p><img class="control-icon" src="Data/Bilder/Icons/i_info_Button.svg" alt="Info">Informationen zur aktuellen Frage anzeigen</p>
          <p><img class="control-icon" src="Data/Bilder/Icons/p_hilfe_Button.svg" alt="Hilfe">Steuerung anzeigen</p>
        </div>
      </section>`;

    if (elements.infoHint) {
      elements.infoHint.textContent = "Steuerung schließen: ? loslassen";
    }
    elements.infoOverlay.classList.add("is-visible");
  }

  function toggleCurrentQuestionStar() {
    if (!state.quizStarted || state.currentQuestionIndex >= state.questions.length) {
      return;
    }

    const questionId = state.questions[state.currentQuestionIndex].id;
    if (state.starredQuestionIds.has(questionId)) {
      state.starredQuestionIds.delete(questionId);
    } else {
      state.starredQuestionIds.add(questionId);
    }

    updateQuestionStar(questionId);
    updateProgress(state.questions.length);
  }

  function updateQuestionStar(questionId) {
    const isStarred = state.starredQuestionIds.has(questionId);
    elements.questionStar.textContent = isStarred ? "★" : "☆";
    elements.questionStar.classList.toggle("is-starred", isStarred);
    elements.questionBox.classList.toggle("is-starred", isStarred);
    elements.questionStar.setAttribute(
      "aria-label",
      isStarred ? "Frage markiert" : "Frage nicht markiert"
    );
  }

  function handleClick(answer) {
    if (!state.quizStarted || state.isFinishing) {
      return;
    }

    state.userAnswers.push(answer);
    window.portfolioBridge?.answerAccepted?.();

    state.currentQuestionIndex += 1;

    if (state.currentQuestionIndex < state.questions.length) {
      showQuestion();
    } else {
      calculateAndShowResults();
    }
  }

  function goToPreviousQuestion() {
    if (
      !state.quizStarted ||
      state.currentQuestionIndex <= 0 ||
      state.userAnswers.length === 0
    ) {
      return;
    }

    const previousQuestionIndex = state.currentQuestionIndex - 1;
    state.userAnswers.pop();

    state.currentQuestionIndex = previousQuestionIndex;
    state.rapidInputTimestamps = [];
    showQuestion();
  }

  function calculateAndShowResults() {
    if (state.isFinishing) {
      return;
    }
    state.isFinishing = true;
    updateTestModeWatermarkVisibility();
    showPrintingPhase("Politisches Profil wird destilliert");

    setTimeout(() => {
      showPrintingPhase("Zutaten werden koaliert");
      elements.header.textContent = "Auswertung";
      elements.question.style.display = "none";
      elements.questionNumber.textContent = "Dein Ergebnis:";
      elements.btnJa.style.display = "none";
      elements.btnNeutral.style.display = "none";
      elements.btnNein.style.display = "none";
      elements.backButton.style.display = "none";

      elements.resultsContainer.classList.add("evaluation");
      elements.resultsContainer.style.display = "block";
      elements.results.style.display = "none";

      let results;
      try {
        results = buildRankedResults();
        if (state.currentRoundTestMode) {
          recordInvalidRound("testMode");
        } else {
          recordValidRound(results);
        }
      } catch (error) {
        console.error("Ergebnis oder Statistik konnte nicht erstellt werden:", error);
        hidePrintingOverlay();
        state.isFinishing = false;
        updateTestModeWatermarkVisibility();
        showLoadError(error);
        return;
      }
      setTimeout(() => {
        showPrintingPhase("Ergebnis wird gedruckt");
        setTimeout(() => {
          try {
            const evaluationResult = buildEvaluationResult(results);
            const receiptSections = renderVersionResults(results, evaluationResult);

            elements.cocktailRecipe.style.display = "block";

            void printReceiptSections(receiptSections).finally(() => {
              if (!state.receiptPreviewOpen) {
                showModeMenu();
              }
            });
          } catch (error) {
            hidePrintingOverlay();
            state.isFinishing = false;
            updateTestModeWatermarkVisibility();
            showLoadError(error);
          }
        }, 700);
      }, 1800);
      }, 2200);
  }

  function showPrintingOverlay() {
    if (!elements.printingOverlay) {
      return;
    }

    elements.printingOverlay.classList.add("is-visible");
  }

  function showPrintingPhase(title) {
    showPrintingOverlay();
    elements.printingPhase.textContent = title;
    elements.printingOverlay.classList.remove("phase-transition");
    void elements.printingOverlay.offsetWidth;
    elements.printingOverlay.classList.add("phase-transition");
  }

  function hidePrintingOverlay() {
    if (!elements.printingOverlay) {
      return;
    }

    elements.printingOverlay.classList.remove("is-visible");
  }

  function showInterruptOverlay() {
    if (!elements.interruptOverlay) {
      return;
    }

    state.interruptPromptActive = true;
    state.interruptInputUnlockAt = Date.now() + INTERRUPT_INPUT_LOCK_MS;
    setInterruptButtonsDisabled(true);
    elements.interruptOverlay.classList.add("is-visible");

    setTimeout(() => {
      if (state.interruptPromptActive) {
        setInterruptButtonsDisabled(false);
      }
    }, INTERRUPT_INPUT_LOCK_MS);
  }

  function hideInterruptOverlay() {
    if (!elements.interruptOverlay) {
      return;
    }

    state.interruptPromptActive = false;
    state.interruptInputUnlockAt = 0;
    setInterruptButtonsDisabled(false);
    elements.interruptOverlay.classList.remove("is-visible");
  }

  function setInterruptButtonsDisabled(disabled) {
    if (!elements.interruptRed || !elements.interruptYellow || !elements.interruptGreen) {
      return;
    }

    elements.interruptRed.disabled = disabled;
    elements.interruptYellow.disabled = disabled;
    elements.interruptGreen.disabled = disabled;
  }

  function isInterruptInputLocked() {
    return Date.now() < state.interruptInputUnlockAt;
  }

  function handleInterruptChoice(answer) {
    if (!state.interruptPromptActive || isInterruptInputLocked()) {
      return;
    }

    if (answer === "NEIN") {
      hideInterruptOverlay();
      recordInvalidRound("aborted");
      showModeMenu();
      return;
    }

    if (answer === "NEUTRAL") {
      hideInterruptOverlay();
      recordInvalidRound("aborted");
      printAbortReceipt();
      return;
    }

    hideInterruptOverlay();
    state.rapidInputTimestamps = [];
  }

  function printAbortReceipt() {
    state.isFinishing = true;
    updateTestModeWatermarkVisibility();
    showPrintingOverlay();

    const abortReceiptText =
      "Wahlvorgang beendet\n\n" +
      "WAS IST PASSIERT?\n\n" +
      "Du hast vermutlich sehr schnell sehr viele Tasten gedrückt. So sollte man keine Wahlentscheidungen treffen. Oder hattest du einfach kein' Bock mehr?\n\n" +
      "UND NU?\n\n" +
      "Du kannst es ja nochmal versuchen.\n" +
      "Diesmal vielleicht mit einer Taste nach der anderen.\n" +
      "Nur so bekommst du deinen individuellen Bon und erfährst wie deine Meinung schmeckt.\n\n" +
      "        ▄▄▄▄▄▄▄▄▄\n" +
      "      ▄███████████▄\n" +
      "     ██  ●     ●  ██\n" +
      "     ██     ▄     ██\n" +
       "    ██           ██\n" +
      "     ██   ▀▀▀▀▀   ██\n" +
      "      ▀███████████▀\n" +
      "        ▀▀▀▀▀▀▀\n\n" +
      "     DEMOKRATIE.EXE\n" +
      "       CRASHED";

    elements.header.textContent = "Auswertung";
    elements.question.style.display = "none";
    elements.questionNumber.textContent = "Abbruch-Bon:";
    elements.btnJa.style.display = "none";
    elements.btnNeutral.style.display = "none";
    elements.btnNein.style.display = "none";

    elements.resultsContainer.classList.add("evaluation");
    elements.resultsContainer.style.display = "block";
    elements.results.innerHTML = "";

    elements.cocktailRecipe.innerHTML = receiptTemplateHtml;
    elements.cocktailRecipe.classList.add("abort-receipt");
    const abortGraphic = document.querySelector(".receipt-graphic-placeholder");
    if (abortGraphic) {
      abortGraphic.style.display = "none";
    }
    const abortHeading = document.getElementById("receipt-heading");
    if (abortHeading) {
      abortHeading.textContent = "Abbruch";
    }
    const abortSubheading = document.getElementById("receipt-subheading");
    if (abortSubheading) {
      abortSubheading.style.display = "none";
    }
    const abortContent = document.getElementById("recipe-content");
    if (abortContent) {
      abortContent.textContent = abortReceiptText;
    } else {
      const abortFrame = document.querySelector(".receipt-recipe");
      if (abortFrame) {
        abortFrame.innerHTML = `<pre>${abortReceiptText}</pre>`;
      }
    }
    elements.cocktailRecipe.style.display = "block";

    let finished = false;
    const finishAbortFlow = () => {
      if (finished) {
        return;
      }
      finished = true;
      window.removeEventListener("afterprint", finishAbortFlow);
      showModeMenu();
    };

    window.addEventListener("afterprint", finishAbortFlow);

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        void printReceipt();
      });
    });

    setTimeout(finishAbortFlow, 10000);
  }

  function showReceiptPreview(sectionHtml) {
    state.receiptPreviewOpen = true;
    updateTestModeWatermarkVisibility();
    hidePrintingOverlay();
    showModeMenu();
  }

  async function printReceiptSections(receiptSections) {
    if (window.portfolioBridge?.active) {
      try {
        await window.portfolioBridge.showReceipts(receiptSections.map((section) => ({
          ...section,
          className: elements.cocktailRecipe.className,
        })));
        hidePrintingOverlay();
        showModeMenu();
      } catch (error) {
        hidePrintingOverlay();
        showLoadError(error);
      }
      return;
    }
    for (const section of receiptSections) {
      setReceiptStylesheet(section.cssFile, state.activeVersion?.id);
      elements.cocktailRecipe.innerHTML = section.html;
      await new Promise((resolve) => requestAnimationFrame(resolve));
      const receiptImages = [...elements.cocktailRecipe.querySelectorAll("img")];
      await Promise.all(
        receiptImages.map(
          (image) =>
            image.complete
              ? Promise.resolve()
              : new Promise((resolve) => {
                  image.addEventListener("load", resolve, { once: true });
                  image.addEventListener("error", resolve, { once: true });
                })
        )
      );
      await printReceipt(section.html);
    }

    if (!state.receiptPreviewOpen) {
      showModeMenu();
    }
  }

  async function printReceipt(sectionHtml = elements.cocktailRecipe.innerHTML) {
    if (window.portfolioBridge?.active) {
      try {
        await window.portfolioBridge.showReceipts([{
          html: sectionHtml,
          cssFile: elements.receiptThemeLink.href,
          className: elements.cocktailRecipe.className,
        }]);
        hidePrintingOverlay();
        showModeMenu();
      } catch (error) {
        hidePrintingOverlay();
        showLoadError(error);
      }
      return;
    }
    if (!window.receiptPrinter || typeof window.receiptPrinter.hasPrinter !== "function") {
      showModeMenu();
      return;
    }

    try {
      const hasPrinter = await window.receiptPrinter.hasPrinter();
      if (!hasPrinter) {
        showModeMenu();
        return;
      }

      const contentHeightPx = Math.max(
        elements.cocktailRecipe.scrollHeight,
        elements.cocktailRecipe.offsetHeight
      );
      // Sicherheitsmarge gegen Rundungsdifferenzen zwischen Bildschirm- und Druckrendering.
      const contentHeightMicrons = Math.ceil(contentHeightPx * 264.583) + 5000;
      await window.receiptPrinter.print(contentHeightMicrons);
      incrementReceiptRollCount();
    } catch (error) {
      showReceiptPreview(sectionHtml);
    }
  }

  function incrementReceiptRollCount() {
    const stats = normalizeAdminStats(state.adminStats);
    stats.receiptRoll.count = (Number(stats.receiptRoll.count) || 0) + 1;
    state.adminStats = stats;
    markAdminStatsDirty();
  }

  function buildRankedResults() {
    const answeredQuestionCount = Math.min(
      state.userAnswers.length,
      state.questions.length
    );
    const weightedQuestionCount = Math.max(
      state.questions.slice(0, answeredQuestionCount).reduce(
        (total, question) =>
          total + (state.starredQuestionIds.has(question.id) ? 2 : 1),
        0
      ),
      1
    );

    const results = state.profiles.map((profile) => {
      const profileAnswers = state.answerById[profile.id] || [];
      const weightedMatches = state.questions
        .slice(0, answeredQuestionCount)
        .reduce((total, question, questionIndex) => {
          const answerIndex = state.questions.findIndex((candidate) => candidate.id === question.id);
          if (profileAnswers[answerIndex] !== state.userAnswers[questionIndex]) {
            return total;
          }

          return total + (state.starredQuestionIds.has(question.id) ? 2 : 1);
        }, 0);
      const percentage = Math.round((weightedMatches / weightedQuestionCount) * 100);
      return {
        id: profile.id,
        party: profile.name,
        percentage,
      };
    });

    results.sort((a, b) => b.percentage - a.percentage);
    return results;
  }

  function buildEvaluationResult(results) {
    const evaluator = EVALUATORS[state.evaluationType];
    if (!evaluator) {
      throw new Error("Kein Evaluator registriert für: " + state.evaluationType);
    }

    return evaluator(results, state.evaluationInputs || {});
  }

  function renderVersionResults(results, evaluationResult) {
    renderBars(results);

    const formattedResults = results
      .map(
        (result) =>
          String(result.percentage).padStart(3, " ") + "%  " + result.party
      )
      .join("\n");

    elements.cocktailRecipe.innerHTML = receiptTemplateHtml;
    elements.cocktailRecipe.classList.remove("abort-receipt");
    elements.cocktailRecipe.classList.add("receipt-cocktail");

    const graphicPlaceholder = document.querySelector(".receipt-graphic-placeholder");
    if (graphicPlaceholder) {
      graphicPlaceholder.style.display = "none";
    }

    const receiptBrand = document.querySelector(".receipt-brand");
    if (receiptBrand) {
      receiptBrand.classList.add("receipt-cocktail-brand");
    }

    const cocktailRecipeFrame = document.querySelector(".receipt-recipe");
    if (cocktailRecipeFrame) {
      cocktailRecipeFrame.classList.add("receipt-cocktail");
      cocktailRecipeFrame.style.marginTop = "0";
      cocktailRecipeFrame.style.paddingBottom = "0";
    }

    const receiptHeading = document.getElementById("receipt-heading");
    if (receiptHeading) {
      receiptHeading.textContent = evaluationResult.heading || "Wie schmeckt deine Meinung?";
    }

    const receiptSubheading = document.getElementById("receipt-subheading");
    if (receiptSubheading) {
      receiptSubheading.textContent = evaluationResult.subheading || "Dein persönliches Cocktailrezept:";
    }

    const recipeTarget =
      document.getElementById("recipe-content") ||
      document.getElementById("wine-profile-content") ||
      document.getElementById("ice-profile-content");
    if (recipeTarget) {
      recipeTarget.innerHTML = evaluationResult.recipeText;
    }

    if (state.evaluationType === "cocktail-generator" && evaluationResult.cocktail) {
      const cocktailProfile = document.getElementById("cocktail-profile-content");
      if (cocktailProfile) {
        cocktailProfile.innerHTML = formatCocktailProfile(evaluationResult.cocktail.cocktailprofil);
      }
    }

    // Für Wein: Füge Wein-spezifische Inhalte ein
    if (state.evaluationType === "wine-generator" && evaluationResult.wine) {
      const profileDiv = document.getElementById("wine-profile-content");
      const recsDiv = document.getElementById("wine-recommendations-content");
      
      if (profileDiv) {
        profileDiv.innerHTML = evaluationResult.recipeText;
      }
      
      if (recsDiv && evaluationResult.wine.topWines) {
        const winesHtml = evaluationResult.wine.topWines
          .map((wine) => `
            <div class="wine-recommendation">
                <span class="wine-name">${wine.name}</span>
            </div>
          `)
          .join("");
        recsDiv.innerHTML = winesHtml;
      }
    }

    // Für Cocktail: Füge Shot-Empfehlung ein
    if (evaluationResult.shot) {
      elements.cocktailRecipe.insertAdjacentHTML("beforeend", formatShotRecommendation(evaluationResult.shot));
    }

    if (state.evaluationType === "ice-generator" && evaluationResult.ice) {
      const profileDiv = document.getElementById("ice-profile-content");
      const bowlDiv = document.getElementById("ice-bowl-content");

      if (profileDiv) {
        profileDiv.innerHTML = evaluationResult.recipeText;
      }

      if (bowlDiv) {
        bowlDiv.innerHTML = evaluationResult.ice.bowlHtml;
      }
    }

    const cocktailReceiptHtml = elements.cocktailRecipe.innerHTML;
    const evaluationReceiptHtml = `
      <div class="receipt-brand">Wahlkneipe</div>
      <div class="receipt-recipe receipt-cocktail">
        <h3>Dein persönliches Ergebnis:</h3>
        <pre id="recipe-content"></pre>
      </div>
      <span class="receipt-cut-marker" aria-hidden="true"></span>`;

    const evaluationTemplate = document.createElement("div");
    evaluationTemplate.innerHTML = evaluationReceiptHtml;
    evaluationTemplate.querySelector("#recipe-content").textContent = formattedResults;

    const receiptConfig = state.activeVersion?.receipt || {};
    return [
      {
        html: evaluationTemplate.innerHTML,
        cssFile: receiptConfig.evaluationCssFile || receiptConfig.cssFile,
      },
      {
        html: cocktailReceiptHtml,
        cssFile: receiptConfig.cssFile,
      },
    ];
  }

  function evaluateCocktailGenerator(results, evaluationInputs) {
    const targetProfile = calculateTargetProfile(results, evaluationInputs.partyProfiles || []);
    const structure = createCocktailStructure(Math.random);
    const firstCocktail = generateCocktail(
      structure,
      targetProfile,
      results,
      evaluationInputs.partyProfiles || [],
      evaluationInputs.ingredients || [],
      Math.random
    );
    let selectedCocktail = firstCocktail;

    if (firstCocktail.distanz > 0.75) {
      const correctedCocktail = replaceWorstOptionalIngredient(
        firstCocktail,
        structure,
        targetProfile,
        results,
        evaluationInputs.partyProfiles || [],
        evaluationInputs.ingredients || [],
        Math.random
      );
      if (correctedCocktail && correctedCocktail.distanz < firstCocktail.distanz) {
        selectedCocktail = correctedCocktail;
      }
    }

    return {
      heading: "Wie schmeckt deine Meinung?",
      subheading: "Dein persönliches Cocktailrezept:",
      recipeText: formatCocktailRecipe(selectedCocktail),
      cocktail: selectedCocktail,
      shot: evaluationInputs.shots
        ? pickShotForProfile(selectedCocktail.cocktailprofil, evaluationInputs.shots)
        : null,
    };
  }

  // Gewichtet Parteien nach Platzierung: Platz 1 dominiert, dahinter fällt der Einfluss stark ab.
  function calculatePlacementWeight(percentage, rank) {
    const matchStrength = Math.pow(Math.max(percentage, 0) / 100, 1.7);
    const rankWeight = Math.exp(-rank * 0.85);
    return matchStrength * rankWeight;
  }

  function calculateTargetProfile(results, partyProfiles) {
    const profilesById = new Map(partyProfiles.map((profile) => [profile.id, profile]));
    const totals = { "süß": 0, "sauer": 0, herb: 0, "kräftig": 0 };
    let approvalTotal = 0;

    results.forEach((result, rank) => {
      const profile = profilesById.get(result.id);
      if (!profile) {
        return;
      }
      const weight = calculatePlacementWeight(result.percentage, rank);
      approvalTotal += weight;
      TASTE_DIMENSIONS.forEach((dimension) => {
        totals[dimension] += weight * profile[dimension];
      });
    });

    if (approvalTotal <= 0) {
      return {
        "süß": 2.5,
        "sauer": 2.5,
        herb: 2.5,
        "kräftig": 2.5,
      };
    }

    return TASTE_DIMENSIONS.reduce((profile, dimension) => {
      profile[dimension] = totals[dimension] / approvalTotal;
      return profile;
    }, {});
  }

  function calculateWineTargetProfile(results, partyProfiles) {
    const profilesById = new Map(partyProfiles.map((profile) => [profile.id, profile]));
    const WINE_DIMENSIONS = ["Trocken_Suess", "Mild_Frisch", "Leicht_Voll", "Herb_Fruchtig", "Dezent_Aromatisch"];
    const WINE_COLORS = ["Rot", "Weiss", "Rose"];
    const totals = {};
    const colorTotals = {};
    let approvalTotal = 0;

    WINE_DIMENSIONS.forEach((dim) => totals[dim] = 0);
    WINE_COLORS.forEach((color) => colorTotals[color] = 0);

    results.forEach((result, rank) => {
      const profile = profilesById.get(result.id);
      if (!profile) {
        return;
      }
      const weight = calculatePlacementWeight(result.percentage, rank);
      approvalTotal += weight;
      WINE_DIMENSIONS.forEach((dimension) => {
        totals[dimension] += weight * profile[dimension];
      });
      WINE_COLORS.forEach((color) => {
        colorTotals[color] += weight * profile[color];
      });
    });

    if (approvalTotal <= 0) {
      const neutralProfile = {};
      WINE_DIMENSIONS.forEach((dimension) => {
        neutralProfile[dimension] = 50;
      });
      WINE_COLORS.forEach((color) => {
        neutralProfile[color] = 1 / 3;
      });
      return neutralProfile;
    }

    const profile = {};
    WINE_DIMENSIONS.forEach((dimension) => {
      profile[dimension] = totals[dimension] / approvalTotal;
    });
    WINE_COLORS.forEach((color) => {
      profile[color] = colorTotals[color] / approvalTotal;
    });

    return profile;
  }

  function normalizeWineType(type) {
    const normalized = String(type || "").trim().toLowerCase();
    if (normalized === "rot" || normalized === "rotwein") {
      return "Rot";
    }
    if (normalized === "weiß" || normalized === "weiss" || normalized === "weißwein" || normalized === "weisswein") {
      return "Weiss";
    }
    if (normalized === "rosé" || normalized === "rose" || normalized === "roséwein" || normalized === "rosewein") {
      return "Rose";
    }
    return "";
  }

  function chooseWeightedWineType(targetProfile) {
    const colors = ["Rot", "Weiss", "Rose"];
    const rawWeights = colors.map((color) => Math.max(targetProfile[color] || 0, 0));
    const total = rawWeights.reduce((sum, weight) => sum + weight, 0);
    const weights = total > 0 ? rawWeights.map((weight) => weight / total) : colors.map(() => 1 / colors.length);
    const mixedWeights = weights.map((weight) => weight * 0.7 + 0.3 / colors.length);
    const randomValue = Math.random() * mixedWeights.reduce((sum, weight) => sum + weight, 0);
    let cursor = 0;

    for (let index = 0; index < colors.length; index += 1) {
      cursor += mixedWeights[index];
      if (randomValue <= cursor) {
        return colors[index];
      }
    }

    return colors[colors.length - 1];
  }

  function selectWeightedWine(candidates, distanceScale = 20) {
    if (candidates.length === 0) {
      return null;
    }

    const weights = candidates.map((candidate) => Math.exp(-candidate.distance / distanceScale));
    const total = weights.reduce((sum, weight) => sum + weight, 0);
    let randomValue = Math.random() * total;

    for (let index = 0; index < candidates.length; index += 1) {
      randomValue -= weights[index];
      if (randomValue <= 0) {
        return candidates[index];
      }
    }

    return candidates[candidates.length - 1];
  }

  function evaluateWineGenerator(results, evaluationInputs) {
    const targetProfile = calculateWineTargetProfile(results, evaluationInputs.partyProfiles || []);
    const wines = evaluationInputs.wines || [];
    const translations = evaluationInputs.translations || {};

    // Berechne bevorzugte Weinfarbe
    const preferredColor = chooseWeightedWineType(targetProfile);

    // Übersetze Geschmackswerte
    const WINE_DIMENSIONS = ["Trocken_Suess", "Mild_Frisch", "Leicht_Voll", "Herb_Fruchtig", "Dezent_Aromatisch"];
    const tasteDimensions = ["Trocken/Süss", "Mild/Frisch", "Leicht/Voll", "Herb/Fruchtig", "Dezent/Aromatisch"];
    const translatedProfile = {};
    
    WINE_DIMENSIONS.forEach((dimension, index) => {
      const value = Math.round(targetProfile[dimension]);
      const ranges = translations[dimension] || [];
      let term = "Unbekannt";
      for (const range of ranges) {
        if (value >= range.min && value <= range.max) {
          term = range.term;
          break;
        }
      }
      translatedProfile[tasteDimensions[index]] = { value, term };
    });

    // Gute Kandidaten bewerten, aber nicht immer denselben CSV-Erstplatzierten wählen.
    const wineScores = wines.map((wine) => {
      let distance = 0;
      WINE_DIMENSIONS.forEach((dimension) => {
        distance += Math.abs(targetProfile[dimension] - wine[dimension]);
      });

      return { wine, distance, type: normalizeWineType(wine.type) };
    });

    const rankedScores = [...wineScores].sort((a, b) => a.distance - b.distance);
    const preferredTypeScores = rankedScores.filter((item) => item.type === preferredColor);
    const preferredPoolSize = Math.max(5, Math.ceil(preferredTypeScores.length * 0.45));
    const firstWine = selectWeightedWine(preferredTypeScores.slice(0, preferredPoolSize));
    const selected = firstWine ? [firstWine] : [];
    const remainingPool = rankedScores
      .filter((item) => !selected.includes(item))
      .slice(0, Math.max(12, Math.ceil(rankedScores.length * 0.45)));

    while (selected.length < 3 && remainingPool.length > 0) {
      const nextWine = selectWeightedWine(remainingPool, 24);
      if (!nextWine) {
        break;
      }
      selected.push(nextWine);
      remainingPool.splice(remainingPool.indexOf(nextWine), 1);
    }

    const topWines = selected.map((item) => item.wine);

    // Formatiere Gewähl-Profile als HTML für Bon
    const profileHtml = formatWineProfile(translatedProfile, preferredColor);

    return {
      heading: "Wie schmeckt deine Meinung?",
      subheading: "Dein persönliches Weinprofil:",
      recipeText: profileHtml,
      wine: {
        profile: targetProfile,
        preferredColor,
        translatedProfile,
        topWines,
      },
    };
  }

  function formatWineProfile(translatedProfile, preferredColor) {
    const scaleRows = [
      ["Trocken", "Trocken/Süss", "Süß"],
      ["Mild", "Mild/Frisch", "Frisch"],
      ["Leicht", "Leicht/Voll", "Voll"],
      ["Herb", "Herb/Fruchtig", "Fruchtig"],
      ["Dezent", "Dezent/Aromatisch", "Intensiv"],
    ];
    const colorLabels = { Rot: "Rotwein", Weiss: "Weißwein", Rose: "Roséwein" };
    const summaryRows = [
      ["Typ", colorLabels[preferredColor] || "Unbekannt"],
      ["Süße", translatedProfile["Trocken/Süss"]?.term || "Unbekannt"],
      ["Säure", translatedProfile["Mild/Frisch"]?.term || "Unbekannt"],
      ["Körper", translatedProfile["Leicht/Voll"]?.term || "Unbekannt"],
      ["Frucht", translatedProfile["Herb/Fruchtig"]?.term || "Unbekannt"],
      ["Aromatik", translatedProfile["Dezent/Aromatisch"]?.term || "Unbekannt"],
    ];

    const scaleLines = scaleRows.map(([leftLabel, dimension, rightLabel]) => {
      const percentage = Math.round(translatedProfile[dimension]?.value || 0);
      const position = Math.min(9, Math.max(0, Math.floor(percentage / 10)));
      return formatCompactProfileRow(leftLabel, position, rightLabel);
    }).join("");
    const summaryHtml = summaryRows
      .map(([label, value]) => `<div class="wine-summary-row"><span>${label}</span><span>${String(value).charAt(0).toUpperCase()}${String(value).slice(1)}</span></div>`)
      .join("");

    return `<div class="wine-profile"><div class="wine-profile-bars">${scaleLines}</div><div class="wine-summary">${summaryHtml}</div></div>`;
  }

  function evaluateIceGenerator(results, evaluationInputs) {
    const partyProfiles = evaluationInputs.partyProfiles || [];
    const targetProfile = calculateIceTargetProfile(results, partyProfiles);
    const components = evaluationInputs.components || [];
    const scoops = components.filter((component) => component.category === "Eis");
    const sauces = components.filter((component) => component.category === "Sauce");
    const toppings = components.filter((component) => component.category === "Topping");

    if (scoops.length < 2) {
      throw new Error("Die Eisbibliothek benötigt mindestens 2 Eissorten.");
    }
    if (sauces.length < 1) {
      throw new Error("Die Eisbibliothek benötigt mindestens 1 Sauce.");
    }
    if (toppings.length < 1) {
      throw new Error("Die Eisbibliothek benötigt mindestens 1 Topping.");
    }

    const random = Math.random;
    const selected = [];
    const excludedNames = new Set();

    const firstScoop = pickIceComponent(
      scoops,
      selected,
      targetProfile,
      results,
      partyProfiles,
      random,
      excludedNames
    );
    selected.push({ ...firstScoop, slot: "EIS_1" });
    excludedNames.add(firstScoop.name);

    const secondScoop = pickIceComponent(
      scoops,
      selected,
      targetProfile,
      results,
      partyProfiles,
      random,
      excludedNames
    );
    selected.push({ ...secondScoop, slot: "EIS_2" });
    excludedNames.add(secondScoop.name);

    const sauce = pickIceComponent(
      sauces,
      selected,
      targetProfile,
      results,
      partyProfiles,
      random,
      excludedNames
    );
    selected.push({ ...sauce, slot: "SAUCE" });
    excludedNames.add(sauce.name);

    const firstTopping = pickIceComponent(
      toppings,
      selected,
      targetProfile,
      results,
      partyProfiles,
      random,
      excludedNames,
      { isTopping: true }
    );
    selected.push({ ...firstTopping, slot: "TOPPING" });
    excludedNames.add(firstTopping.name);

    const bowlAfterFirstTopping = calculateIceBowlProfile(selected);
    const distanceAfterFirstTopping = calculateIceDistance(bowlAfterFirstTopping, targetProfile);
    const desiredToppingCount = chooseIceToppingCount(targetProfile, distanceAfterFirstTopping, random);

    while (selected.filter((component) => component.slot === "TOPPING").length < desiredToppingCount) {
      const toppingIndex = selected.filter((component) => component.slot === "TOPPING").length + 1;
      const nextTopping = pickBestImprovingTopping(
        toppings,
        selected,
        targetProfile,
        results,
        partyProfiles,
        excludedNames,
        random,
        toppingIndex
      );

      if (!nextTopping || nextTopping.improvement < minimumIceToppingImprovement(targetProfile, toppingIndex)) {
        break;
      }

      selected.push({ ...nextTopping.component, slot: "TOPPING" });
      excludedNames.add(nextTopping.component.name);
    }

    const bowlProfile = calculateIceBowlProfile(selected);
    const distance = calculateIceDistance(bowlProfile, targetProfile);

    return {
      heading: "Wie schmeckt deine Meinung?",
      subheading: "Dein persönliches Eisprofil:",
      recipeText: formatIceProfileBars(targetProfile),
      ice: {
        targetProfile,
        bowlProfile,
        distance,
        components: selected,
        bowlHtml: formatIceBowl(selected),
      },
    };
  }

  function calculateIceTargetProfile(results, partyProfiles) {
    const profilesById = new Map(partyProfiles.map((profile) => [profile.id, profile]));
    const totals = ICE_DIMENSIONS.reduce((accumulator, dimension) => {
      accumulator[dimension] = 0;
      return accumulator;
    }, {});
    let approvalTotal = 0;

    results.forEach((result, rank) => {
      const profile = profilesById.get(result.id);
      if (!profile) {
        return;
      }

      const weight = calculatePlacementWeight(result.percentage, rank);
      approvalTotal += weight;
      ICE_DIMENSIONS.forEach((dimension) => {
        totals[dimension] += weight * profile[dimension];
      });
    });

    if (approvalTotal <= 0) {
      return ICE_DIMENSIONS.reduce((profile, dimension) => {
        profile[dimension] = 2.5;
        return profile;
      }, {});
    }

    return ICE_DIMENSIONS.reduce((profile, dimension) => {
      profile[dimension] = totals[dimension] / approvalTotal;
      return profile;
    }, {});
  }

  function pickIceComponent(
    candidates,
    selected,
    targetProfile,
    results,
    partyProfiles,
    random,
    excludedNames = new Set(),
    options = {}
  ) {
    const filteredCandidates = candidates.filter((candidate) => !excludedNames.has(candidate.name));
    const effectiveCandidates = filteredCandidates.length > 0 ? filteredCandidates : candidates;
    const isTopping = options.isTopping === true;

    const ranked = effectiveCandidates
      .map((candidate) => {
        const simulatedProfile = calculateIceBowlProfile([...selected, candidate]);
        const distance = calculateIceDistance(simulatedProfile, targetProfile);
        const partyBias = calculateIcePartyBias(candidate, results, partyProfiles);
        const toppingAffinity = isTopping
          ? calculateIceToppingAffinity(candidate, targetProfile)
          : 0;
        return {
          candidate,
          score: distance * 0.84 + partyBias * 0.14 - toppingAffinity * 0.22,
        };
      })
      .sort((left, right) => left.score - right.score);

    return selectRankedCandidate(ranked, random);
  }

  function pickBestImprovingTopping(
    candidates,
    selected,
    targetProfile,
    results,
    partyProfiles,
    excludedNames = new Set(),
    random = Math.random,
    toppingIndex = 2
  ) {
    const available = candidates.filter((candidate) => !excludedNames.has(candidate.name));
    if (available.length === 0) {
      return null;
    }

    const currentProfile = calculateIceBowlProfile(selected);
    const currentDistance = calculateIceDistance(currentProfile, targetProfile);

    const ranked = available
      .map((candidate) => {
        const profileWithCandidate = calculateIceBowlProfile([...selected, candidate]);
        const nextDistance = calculateIceDistance(profileWithCandidate, targetProfile);
        const partyBias = calculateIcePartyBias(candidate, results, partyProfiles);
        const toppingAffinity = calculateIceToppingAffinity(candidate, targetProfile);
        return {
          component: candidate,
          improvement: currentDistance - nextDistance,
          score: nextDistance * 0.86 + partyBias * 0.1 - toppingAffinity * 0.25,
        };
      })
      .sort((left, right) => {
        if (right.improvement !== left.improvement) {
          return right.improvement - left.improvement;
        }
        return left.score - right.score;
      });

    const minImprovement = minimumIceToppingImprovement(targetProfile, toppingIndex);
    const viable = ranked.filter((entry) => entry.improvement >= minImprovement);
    if (viable.length === 0) {
      return null;
    }

    const poolSize = Math.max(2, Math.min(6, Math.ceil(viable.length * 0.28)));
    const pool = viable.slice(0, poolSize);
    return selectWeightedIceCandidate(pool, random);
  }

  function chooseIceToppingCount(targetProfile, distanceAfterFirstTopping, random) {
    let one = 0.8;
    let two = 0.16;
    let three = 0.04;

    const fruityHigh = (targetProfile.fruityCreamy || 0) >= 3.6;
    const playfulHigh = (targetProfile.classicPlayful || 0) >= 3.6;

    if (fruityHigh) {
      one -= 0.08;
      two += 0.06;
      three += 0.02;
    }
    if (playfulHigh) {
      one -= 0.08;
      two += 0.04;
      three += 0.04;
    }
    if (fruityHigh && playfulHigh) {
      one -= 0.06;
      two += 0.02;
      three += 0.04;
    }

    if (distanceAfterFirstTopping > 1.25) {
      one -= 0.07;
      two += 0.05;
      three += 0.02;
    }
    if (distanceAfterFirstTopping > 1.7) {
      one -= 0.06;
      two += 0.03;
      three += 0.03;
    }

    one = Math.max(0.45, one);
    two = Math.max(0.1, two);
    three = Math.max(0.02, three);
    const total = one + two + three;
    const roll = random() * total;

    if (roll <= one) {
      return 1;
    }
    if (roll <= one + two) {
      return 2;
    }
    return 3;
  }

  function minimumIceToppingImprovement(targetProfile, toppingIndex) {
    const fruityHigh = (targetProfile.fruityCreamy || 0) >= 3.6;
    const playfulHigh = (targetProfile.classicPlayful || 0) >= 3.6;

    if (toppingIndex <= 2) {
      if (fruityHigh && playfulHigh) {
        return 0.1;
      }
      if (fruityHigh || playfulHigh) {
        return 0.14;
      }
      return 0.2;
    }

    if (fruityHigh && playfulHigh) {
      return 0.2;
    }
    if (fruityHigh || playfulHigh) {
      return 0.28;
    }
    return 0.36;
  }

  function calculateIceToppingAffinity(component, targetProfile) {
    const fruityNeed = Math.max(0, (targetProfile.fruityCreamy || 0) - 2.5) / 2.5;
    const playfulNeed = Math.max(0, (targetProfile.classicPlayful || 0) - 2.5) / 2.5;
    const fruityStrength = (component.fruityCreamy || 0) / 5;
    const playfulStrength = (component.classicPlayful || 0) / 5;
    let affinity = fruityNeed * fruityStrength + playfulNeed * playfulStrength;

    if (fruityNeed > 0.4 && playfulNeed > 0.4 && fruityStrength > 0.6 && playfulStrength > 0.6) {
      affinity += 0.22;
    }

    return affinity;
  }

  function selectWeightedIceCandidate(ranked, random) {
    if (ranked.length === 0) {
      return null;
    }

    const bestScore = ranked[0].score;
    const weights = ranked.map((entry) => {
      const delta = Math.max(0, entry.score - bestScore);
      return Math.exp(-delta / 0.28);
    });
    const total = weights.reduce((sum, weight) => sum + weight, 0);
    let roll = random() * total;

    for (let index = 0; index < ranked.length; index += 1) {
      roll -= weights[index];
      if (roll <= 0) {
        return ranked[index];
      }
    }

    return ranked[ranked.length - 1];
  }

  function calculateIceBowlProfile(components) {
    if (!components || components.length === 0) {
      throw new Error("Es konnten keine Eis-Komponenten für das Profil berechnet werden.");
    }

    const totals = ICE_DIMENSIONS.reduce((accumulator, dimension) => {
      accumulator[dimension] = 0;
      return accumulator;
    }, {});

    components.forEach((component) => {
      ICE_DIMENSIONS.forEach((dimension) => {
        totals[dimension] += component[dimension];
      });
    });

    return ICE_DIMENSIONS.reduce((profile, dimension) => {
      profile[dimension] = totals[dimension] / components.length;
      return profile;
    }, {});
  }

  function calculateIceDistance(left, right) {
    return Math.sqrt(
      ICE_DIMENSIONS.reduce(
        (total, dimension) => total + Math.pow((left[dimension] || 0) - (right[dimension] || 0), 2),
        0
      )
    );
  }

  function calculateIcePartyBias(candidate, results, partyProfiles) {
    const profilesById = new Map(partyProfiles.map((profile) => [profile.id, profile]));
    const relevantResults = results.filter((result) => result.percentage > 0).slice(0, 5);
    if (relevantResults.length === 0) {
      return 1;
    }

    return relevantResults.reduce((total, result) => {
      const profile = profilesById.get(result.id);
      if (!profile) {
        return total;
      }
      return total + calculateIceDistance(candidate, profile) * (result.percentage / 100);
    }, 0);
  }

  function formatIceProfileBars(profile) {
    const rows = [
      ["süß", "sweetHerb", "herb"],
      ["leicht", "lightPowerful", "mächtig"],
      ["frisch", "freshStrong", "kräftig"],
      ["fruchtig", "fruityCreamy", "cremig"],
      ["klassisch", "classicPlayful", "verspielt"],
    ];

    const lines = rows
      .map(([leftLabel, dimension, rightLabel]) => {
        const percentage = Math.round(((profile[dimension] || 0) / 5) * 100);
        const position = Math.min(9, Math.max(0, Math.floor(percentage / 10)));
        return formatCompactProfileRow(leftLabel, position, rightLabel);
      })
      .join("");

    return `<div class="ice-profile"><div class="ice-profile-bars">${lines}</div></div>`;
  }

  function formatCompactProfileRow(leftLabel, position, rightLabel) {
    const tiles = Array.from(
      { length: 10 },
      (_entry, index) => `<span class="profile-tile${index === position ? " is-active" : ""}"></span>`
    ).join("");
    return `<div class="profile-tile-row"><span class="profile-tile-label">${escapeHtml(leftLabel)}</span><span class="profile-tiles">${tiles}</span><span class="profile-tile-label profile-tile-label-right">${escapeHtml(rightLabel)}</span></div>`;
  }

  function formatIceBowl(components) {
    const scoops = components.filter((component) => component.category === "Eis");
    const sauce = components.find((component) => component.category === "Sauce");
    const toppings = components.filter((component) => component.category === "Topping");

    const lines = [];
    scoops.slice(0, 2).forEach((scoop) => {
      lines.push(`1 Kugel ${escapeHtml(scoop.name)}`);
    });
    if (sauce) {
      lines.push(`${escapeHtml(sauce.name)}`);
    }
    toppings.forEach((topping) => {
      lines.push(`${escapeHtml(topping.name)}`);
    });

    return `<div class="ice-bowl-list">${lines.map((line) => `<div>${line}</div>`).join("")}</div>`;
  }

  function createCocktailStructure(random) {
    const structure = ["BASE", "LENGTH"];
    const isNonAlcoholic = state.activeVersion?.id?.endsWith("-nonalcoholic");
    if (random() < (isNonAlcoholic ? 0.3 : 0.15)) structure.push("BASE2");
    if (random() < (isNonAlcoholic ? 0.85 : 0.55)) structure.push("MODIFIER");
    if (structure.includes("MODIFIER") && random() < 0.2) structure.push("MODIFIER2");
    const acidSelected = random() < (isNonAlcoholic ? 0.55 : 0.4);
    if (acidSelected) structure.push("ACID");
    if (random() < (acidSelected ? (isNonAlcoholic ? 0.75 : 0.7) : (isNonAlcoholic ? 0.55 : 0.35))) structure.push("SWEET");
    if (random() < 0.15) structure.push("LENGTH2");
    if (random() < (isNonAlcoholic ? 0.65 : 0.7)) structure.push("FLAVOR");
    if (!isNonAlcoholic && random() < 0.1) structure.push("CREAMY");

    applyStructureRules(structure);
    if (isNonAlcoholic) {
      const additions = ["MODIFIER", "ACID", "SWEET", "FLAVOR"];
      for (const category of additions) {
        if (structure.length >= 3) break;
        if (!structure.includes(category)) {
          structure.push(category);
        }
      }
    }
    return enforceMaximumIngredients(structure, isNonAlcoholic ? 4 : 5);
  }

  function applyStructureRules(structure) {
    if (structure.includes("CREAMY")) {
      removeCategories(structure, ["ACID", "BASE2", "MODIFIER2", "LENGTH2", "FLAVOR"]);
    }
    if (structure.includes("BASE2") && structure.includes("MODIFIER2")) {
      removeCategories(structure, ["MODIFIER2"]);
    }
  }

  function removeCategories(structure, categories) {
    categories.forEach((category) => {
      const index = structure.indexOf(category);
      if (index >= 0) structure.splice(index, 1);
    });
  }

  function enforceMaximumIngredients(structure, maximumIngredients = 5) {
    const removalOrder = ["LENGTH2", "MODIFIER2", "BASE2", "FLAVOR", "SWEET", "ACID", "MODIFIER", "CREAMY"];
    while (structure.length > maximumIngredients) {
      const category = removalOrder.find((candidate) => structure.includes(candidate));
      if (!category) {
        throw new Error(`Die Cocktailstruktur kann nicht auf ${maximumIngredients} Zutaten begrenzt werden.`);
      }
      removeCategories(structure, [category]);
    }
    return structure;
  }

  function generateCocktail(structure, targetProfile, results, partyProfiles, ingredients, random, excludedIngredients = new Set()) {
    const selectionOrder = ["BASE", "BASE2", "MODIFIER", "MODIFIER2", "ACID", "SWEET", "CREAMY", "LENGTH", "LENGTH2", "FLAVOR"];
    const selected = [];
    const selectedIngredientNames = new Set();

    selectionOrder.forEach((category) => {
      if (!structure.includes(category)) return;
      const csvCategory = category.replace(/[0-9]/g, "");
      const isAlreadySelected = (ingredient) => selectedIngredientNames.has(ingredient.name.trim().toLocaleLowerCase());
      let candidates = ingredients.filter((ingredient) =>
        isIngredientForSlot(ingredient, csvCategory) &&
        isAllowedIngredientForSlot(ingredient, csvCategory) &&
        !isAlreadySelected(ingredient) &&
        !excludedIngredients.has(`${ingredient.name}|${ingredient.kategorie}`) &&
        isCompatibleIngredient(ingredient, structure, csvCategory)
      );

      if (candidates.length === 0) {
        candidates = ingredients.filter((ingredient) =>
          ingredient.kategorie === csvCategory &&
          !isAlreadySelected(ingredient) &&
          !excludedIngredients.has(`${ingredient.name}|${ingredient.kategorie}`) &&
          isCompatibleIngredient(ingredient, structure, csvCategory)
        );
      }

      if (candidates.length === 0) {
        candidates = ingredients.filter((ingredient) =>
          ingredient.kategorie === csvCategory &&
          !isAlreadySelected(ingredient) &&
          isCompatibleIngredient(ingredient, structure, csvCategory)
        );
      }

      if (candidates.length === 0) {
        candidates = ingredients.filter((ingredient) =>
          ingredient.kategorie === csvCategory &&
          !isAlreadySelected(ingredient)
        );
      }

      if (candidates.length === 0) {
        if (ingredients.some((ingredient) => isIngredientForSlot(ingredient, csvCategory))) return;
        throw new Error("Die Zutatenbibliothek enthält keine Zutaten.");
      }

      const ranked = candidates.map((candidate) => {
        try {
          const simulatedIngredients = assignCocktailAmounts([...selected, candidate]);
          const simulatedProfile = calculateCocktailProfile(simulatedIngredients);
          const score = calculateDistance(simulatedProfile, targetProfile) * 0.8 +
            calculatePartyBias(candidate, results, partyProfiles) * 0.2;
          return { candidate, score };
        } catch (_error) {
          return null;
        }
      }).filter(Boolean).sort((left, right) => left.score - right.score);

      if (ranked.length === 0) {
        ranked.push({ candidate: candidates[0], score: Number.POSITIVE_INFINITY });
      }

      const selectedIngredient = { ...selectRankedCandidate(ranked, random), slot: category };
      selected.push(selectedIngredient);
      selectedIngredientNames.add(selectedIngredient.name.trim().toLocaleLowerCase());
    });

    if (!selected.some((ingredient) => ingredient.slot === "BASE" && ingredient.kategorie === "BASE")) {
      throw new Error("Die Cocktailstruktur enthält keine alkoholische Basiszutat.");
    }

    const cocktailIngredients = assignCocktailAmounts(selected);
    const cocktailprofil = calculateCocktailProfile(cocktailIngredients);
    return {
      zutaten: cocktailIngredients,
      cocktailprofil,
      distanz: calculateDistance(cocktailprofil, targetProfile),
      zielprofil: targetProfile,
    };
  }

  function isIngredientForSlot(ingredient, slotCategory) {
    return ingredient.kategorie === slotCategory ||
      (slotCategory === "BASE" && ingredient.kategorie === "LENGTH") ||
      (slotCategory === "LENGTH" && ingredient.kategorie === "BASE");
  }

  function isAllowedIngredientForSlot(ingredient, slotCategory) {
    const isNonAlcoholic = state.activeVersion?.id?.endsWith("-nonalcoholic");
    if (slotCategory === "BASE") {
      return isNonAlcoholic || ingredient.kategorie === "BASE";
    }
    if (slotCategory === "LENGTH") {
      return ingredient.kategorie === "LENGTH";
    }
    return true;
  }

  function getCocktailRole(ingredient) {
    const slotCategory = String(ingredient.slot || ingredient.kategorie).replace(/[0-9]/g, "");
    if (slotCategory === "BASE" || slotCategory === "LENGTH") {
      return slotCategory;
    }
    return ingredient.kategorie;
  }

  function isCompatibleIngredient(ingredient, structure, slotCategory) {
    return !structure.includes("CREAMY") || getCocktailRole({ ...ingredient, slot: slotCategory }) !== "LENGTH" ||
      ["Kaffee", "Espresso", "Cold Brew"].includes(ingredient.name);
  }

  function assignCocktailAmounts(selected) {
    const lengthIngredients = selected.filter((ingredient) => getCocktailRole(ingredient) === "LENGTH");
    const nonLengthVolume = selected.reduce((total, ingredient) => {
      const role = getCocktailRole(ingredient);
      return total + (role === "LENGTH" || role === "FLAVOR" ? 0 : ingredient.standardmenge);
    }, 0);
    const normalLengthVolume = lengthIngredients.slice(0, -1).reduce(
      (total, ingredient) => total + ingredient.standardmenge,
      0
    );
    const minimumLengthVolume = nonLengthVolume * (0.4 / 0.6);
    return selected.map((ingredient) => {
      const role = getCocktailRole(ingredient);
      const isFillingLength = role === "LENGTH" &&
        ingredient === lengthIngredients[lengthIngredients.length - 1];
      const remainingLengthAmount = 15 - nonLengthVolume - normalLengthVolume;
      const requiredLengthAmount = minimumLengthVolume - normalLengthVolume;
      const rawAmount = isFillingLength
        ? Math.max(ingredient.standardmenge, remainingLengthAmount, requiredLengthAmount)
        : ingredient.standardmenge;
      // Rundet auf halbe cl, damit Fließkomma-Artefakte wie 6.00000000001 das Layout nicht sprengen.
      const amount = Math.round(rawAmount * 2) / 2;
      if (role !== "LENGTH" && amount <= 0) {
        throw new Error(`Die ausgewählte Zutat "${ingredient.name}" benötigt eine Standardmenge größer als 0.`);
      }
      return {
        name: ingredient.name,
        slot: ingredient.slot || ingredient.kategorie,
        kategorie: ingredient.kategorie,
        menge: amount,
        einheit: ingredient.einheit,
        gewichtung: ingredient.gewichtung,
        "süß": ingredient["süß"],
        "sauer": ingredient["sauer"],
        herb: ingredient.herb,
        "kräftig": ingredient["kräftig"],
      };
    });
  }

  function calculateCocktailProfile(cocktailIngredients) {
    const totals = { "süß": 0, "sauer": 0, herb: 0, "kräftig": 0 };
    let influenceTotal = 0;
    cocktailIngredients.forEach((ingredient) => {
      const effectiveAmount = ingredient.kategorie === "FLAVOR" ? 1 : ingredient.menge;
      const influence = effectiveAmount * ingredient.gewichtung;
      influenceTotal += influence;
      TASTE_DIMENSIONS.forEach((dimension) => {
        totals[dimension] += influence * ingredient[dimension];
      });
    });
    if (influenceTotal <= 0) {
      throw new Error("Das Cocktailprofil kann nicht berechnet werden: Der effektive Einfluss ist 0.");
    }
    return TASTE_DIMENSIONS.reduce((profile, dimension) => {
      profile[dimension] = totals[dimension] / influenceTotal;
      return profile;
    }, {});
  }

  function calculateDistance(left, right) {
    return Math.sqrt(TASTE_DIMENSIONS.reduce(
      (total, dimension) => total + Math.pow(left[dimension] - right[dimension], 2),
      0
    ));
  }

  function calculatePartyBias(candidate, results, partyProfiles) {
    const profilesById = new Map(partyProfiles.map((profile) => [profile.id, profile]));
    const relevantResults = results.filter((result) => result.percentage > 0).slice(0, 5);
    if (relevantResults.length === 0) return 1;
    let matchedProfiles = 0;
    const biasSum = relevantResults.reduce((total, result) => {
      const profile = profilesById.get(result.id);
      if (!profile) {
        return total;
      }
      matchedProfiles += 1;
      return total + calculateDistance(candidate, profile) * (result.percentage / 100);
    }, 0);
    return matchedProfiles > 0 ? biasSum : 1;
  }

  function selectRankedCandidate(ranked, random) {
    const total = ranked.length;
    const groupAEnd = Math.max(1, Math.ceil(total * 0.3));
    const groupBEnd = Math.min(total, Math.max(groupAEnd + 1, Math.ceil(total * 0.7)));
    const roll = random();
    const group = roll < 0.6
      ? ranked.slice(0, groupAEnd)
      : roll < 0.9
        ? ranked.slice(groupAEnd, groupBEnd)
        : ranked.slice(groupBEnd);
    return (group.length > 0 ? group : ranked).at(Math.floor(random() * (group.length || ranked.length))).candidate;
  }

  function replaceWorstOptionalIngredient(cocktail, structure, targetProfile, results, partyProfiles, ingredients, random) {
    const optionalSlots = ["BASE2", "MODIFIER", "MODIFIER2", "ACID", "SWEET", "FLAVOR", "CREAMY"];
    const optional = cocktail.zutaten.filter((ingredient) => optionalSlots.includes(ingredient.slot));
    if (optional.length === 0) return null;
    const worst = optional.map((ingredient) => {
      const remaining = cocktail.zutaten.filter((candidate) => candidate !== ingredient);
      const profile = calculateCocktailProfile(remaining);
      return { ingredient, improvement: cocktail.distanz - calculateDistance(profile, targetProfile) };
    }).sort((left, right) => right.improvement - left.improvement)[0].ingredient;
    const replacementStructure = structure.filter((category) => category !== worst.slot);
    replacementStructure.push(worst.slot);
    return generateCocktail(
      replacementStructure,
      targetProfile,
      results,
      partyProfiles,
      ingredients,
      random,
      new Set([`${worst.name}|${worst.kategorie}`])
    );
  }

  function formatCocktailRecipe(cocktail) {
    const rows = cocktail.zutaten.map((ingredient) => `
      <tr>
        <td class="receipt-ingredient-amount">${escapeHtml(String(ingredient.menge))}</td>
        <td class="receipt-ingredient-unit">${escapeHtml(ingredient.einheit)}</td>
        <td class="receipt-ingredient-name">${escapeHtml(ingredient.name)}</td>
      </tr>`).join("");

    return `<table class="receipt-ingredients" aria-label="Cocktailzutaten"><tbody>${rows}</tbody></table>`;
  }

  function formatCocktailProfile(profile) {
    const rows = [
      ["süß", "süß"],
      ["sauer", "sauer"],
      ["herb", "herb"],
      ["kräftig", "kräftig"],
    ];
    return rows.map(([label, dimension]) => {
      const percentage = Math.round(((profile?.[dimension] || 0) / 5) * 100);
      const filledCount = Math.min(10, Math.max(0, Math.round(percentage / 10)));
      const tiles = Array.from(
        { length: 10 },
        (_entry, index) => `<span class="cocktail-profile-tile${index < filledCount ? " is-active" : ""}"></span>`
      ).join("");
      return `<div class="cocktail-profile-row"><span class="cocktail-profile-label">${escapeHtml(label)}</span><span class="cocktail-profile-tiles">${tiles}</span></div>`;
    }).join("");
  }

  function escapeHtml(value) {
    return value.replace(/[&<>'"]/g, (character) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      "'": "&#39;",
      '"': "&quot;",
    }[character]));
  }

  function formatShotRecommendation(shotName) {
    return `
      <div class="receipt-shot-block">
        <h2 class="receipt-shot-heading">Kreativnacht Special</h2>
        <h3 class="receipt-shot-subheading">hol dir an der Bar:</h3>
        <div class="receipt-shot-line">1x Shot ${escapeHtml(shotName)}</div>
        <img class="receipt-shot-icon" src="Data/Bilder/fritzis.jpg" alt="Fritzis">
      </div>`;
  }

  function renderBars(results) {
    elements.results.innerHTML = "";

    results.forEach((result) => {
      const barContainer = document.createElement("div");
      barContainer.className = "bar-container";

      const barLabel = document.createElement("div");
      barLabel.className = "bar-label";
      barLabel.textContent = result.party;

      const bar = document.createElement("div");
      bar.className = "bar";
      bar.style.width = result.percentage + "%";
      bar.textContent = result.percentage + "%";

      barContainer.appendChild(barLabel);
      barContainer.appendChild(bar);
      elements.results.appendChild(barContainer);
    });
  }

  function showLoadError(error) {
    window.portfolioBridge?.reportError("Das Spiel konnte die benötigten Daten nicht laden. Bitte erneut laden.");
    elements.startScreen.style.display = "grid";
    elements.container.style.display = "none";
    window.alert("Fehler beim Laden der Daten: " + error.message);
  }
});
