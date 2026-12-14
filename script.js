(() => {
  "use strict";

  const STORAGE_KEYS = {
    tasks: "todo_app_tasks_v1",
    theme: "todo_app_theme_v1",
    prefs: "todo_app_prefs_v1"
  };

  const DEFAULT_CATEGORIES = [
    "Home",
    "Food",
    "Work",
    "Music",
    "Personal",
    "Shopping",
    "Health"
  ];

  const VALID_PRIORITIES = ["low", "medium", "high"];

  const state = {
    tasks: [],
    selectedCategory: "all",
    statusFilter: "all",
    priorityFilter: "all",
    search: "",
    selectedPriority: "low",
    editingId: null,
    undoSnapshot: null,
    undoTimerId: null,
    lastFocusedElement: null
  };

  const dom = {
    root: document.documentElement,
    themeToggle: document.getElementById("theme-toggle"),
    summaryLine: document.getElementById("summary-line"),
    clearCompletedBtn: document.getElementById("clear-completed-btn"),
    desktopAddBtn: document.getElementById("desktop-add-btn"),
    openModalBtn: document.getElementById("open-modal-btn"),
    statusTabs: Array.from(document.querySelectorAll(".status-tab")),
    countAll: document.getElementById("count-all"),
    countActive: document.getElementById("count-active"),
    countCompleted: document.getElementById("count-completed"),
    categoryFilter: document.getElementById("category-filter"),
    priorityFilter: document.getElementById("priority-filter"),
    searchInput: document.getElementById("search-input"),
    storageError: document.getElementById("storage-error"),
    storageErrorText: document.getElementById("storage-error-text"),
    dismissError: document.getElementById("dismiss-error"),
    emptyState: document.getElementById("empty-state"),
    emptyTitle: document.getElementById("empty-title"),
    emptyCopy: document.getElementById("empty-copy"),
    resetFiltersBtn: document.getElementById("reset-filters-btn"),
    todosContainer: document.getElementById("todos-container"),
    activeList: document.getElementById("active-list"),
    completedDivider: document.getElementById("completed-divider"),
    completedList: document.getElementById("completed-list"),
    todoModal: document.getElementById("todo-modal"),
    modalTitle: document.getElementById("modal-title"),
    closeModalBtn: document.getElementById("close-modal-btn"),
    todoForm: document.getElementById("todo-form"),
    todoInput: document.getElementById("todo-input"),
    todoLabel: document.getElementById("todo-label"),
    customLabelGroup: document.getElementById("custom-label-group"),
    customLabelInput: document.getElementById("custom-label-input"),
    formFeedback: document.getElementById("form-feedback"),
    priorityStops: Array.from(document.querySelectorAll(".priority-stop")),
    undoToast: document.getElementById("undo-toast"),
    undoMessage: document.getElementById("undo-message"),
    undoBtn: document.getElementById("undo-btn"),
    undoDismissBtn: document.getElementById("undo-dismiss-btn")
  };

  function showStorageError(message) {
    dom.storageErrorText.textContent = message;
    dom.storageError.hidden = false;
  }

  function hideStorageError() {
    dom.storageError.hidden = true;
    dom.storageErrorText.textContent = "";
  }

  function readStorage(key, fallback) {
    try {
      const raw = window.localStorage.getItem(key);
      if (raw === null) {
        return fallback;
      }
      return JSON.parse(raw);
    } catch (error) {
      showStorageError("Local storage could not be read. Changes may not persist.");
      return fallback;
    }
  }

  function writeStorage(key, value) {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch (error) {
      showStorageError("Local storage is full or unavailable. Changes could not be saved.");
    }
  }

  function saveTasks() {
    writeStorage(STORAGE_KEYS.tasks, state.tasks);
  }

  function savePrefs() {
    writeStorage(STORAGE_KEYS.prefs, {
      selectedCategory: state.selectedCategory,
      statusFilter: state.statusFilter,
      priorityFilter: state.priorityFilter
    });
  }

  function createId() {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      return crypto.randomUUID();
    }
    return `todo_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  }

  function applyTheme(theme) {
    const normalized = theme === "dark" ? "dark" : "light";
    dom.root.setAttribute("data-theme", normalized);
    const isDark = normalized === "dark";
    dom.themeToggle.setAttribute("aria-pressed", String(isDark));
    dom.themeToggle.setAttribute(
      "aria-label",
      isDark ? "Switch to light theme" : "Switch to dark theme"
    );
  }

  function initTheme() {
    let saved = null;
    try {
      saved = window.localStorage.getItem(STORAGE_KEYS.theme);
    } catch (error) {
      saved = null;
    }
    applyTheme(saved === "dark" ? "dark" : "light");
  }

  function toggleTheme() {
    const current = dom.root.getAttribute("data-theme") === "dark" ? "dark" : "light";
    const next = current === "dark" ? "light" : "dark";
    applyTheme(next);
    try {
      window.localStorage.setItem(STORAGE_KEYS.theme, next);
    } catch (error) {
      showStorageError("Theme preference could not be saved to local storage.");
    }
  }

  function getAllCategoryNames() {
    const custom = new Set();
    state.tasks.forEach((task) => {
      if (task.label && !DEFAULT_CATEGORIES.includes(task.label)) {
        custom.add(task.label);
      }
    });
    return [...DEFAULT_CATEGORIES, ...Array.from(custom).sort()];
  }

  function syncCategoryFilterOptions() {
    const counts = new Map();
    let uncategorizedCount = 0;

    state.tasks.forEach((task) => {
      if (task.label) {
        counts.set(task.label, (counts.get(task.label) || 0) + 1);
      } else {
        uncategorizedCount += 1;
      }
    });

    const categories = getAllCategoryNames();
    const validKeys = new Set(["all", ...categories]);
    if (uncategorizedCount > 0) {
      validKeys.add("__uncategorized__");
    }
    if (!validKeys.has(state.selectedCategory)) {
      state.selectedCategory = "all";
    }

    dom.categoryFilter.textContent = "";

    const allOpt = document.createElement("option");
    allOpt.value = "all";
    allOpt.textContent = `All categories (${state.tasks.length})`;
    dom.categoryFilter.appendChild(allOpt);

    categories.forEach((name) => {
      const opt = document.createElement("option");
      opt.value = name;
      opt.textContent = `${name} (${counts.get(name) || 0})`;
      dom.categoryFilter.appendChild(opt);
    });

    if (uncategorizedCount > 0) {
      const uncatOpt = document.createElement("option");
      uncatOpt.value = "__uncategorized__";
      uncatOpt.textContent = `Uncategorized (${uncategorizedCount})`;
      dom.categoryFilter.appendChild(uncatOpt);
    }

    dom.categoryFilter.value = state.selectedCategory;
  }

  function syncModalLabelOptions() {
    const categories = getAllCategoryNames();
    dom.todoLabel.textContent = "";

    const uncatOpt = document.createElement("option");
    uncatOpt.value = "";
    uncatOpt.textContent = "Uncategorized";
    dom.todoLabel.appendChild(uncatOpt);

    categories.forEach((cat) => {
      const opt = document.createElement("option");
      opt.value = cat;
      opt.textContent = cat;
      dom.todoLabel.appendChild(opt);
    });

    const customOpt = document.createElement("option");
    customOpt.value = "__custom__";
    customOpt.textContent = "Custom category...";
    dom.todoLabel.appendChild(customOpt);
  }

  function setPrioritySelection(priority) {
    const valid = VALID_PRIORITIES.includes(priority) ? priority : "low";
    state.selectedPriority = valid;
    dom.priorityStops.forEach((btn) => {
      const isSelected = btn.dataset.priority === valid;
      btn.classList.toggle("is-selected", isSelected);
      btn.setAttribute("aria-checked", String(isSelected));
    });
  }

  function clearFormFeedback() {
    dom.formFeedback.textContent = "";
    dom.formFeedback.hidden = true;
  }

  function showFormFeedback(message) {
    dom.formFeedback.textContent = message;
    dom.formFeedback.hidden = false;
  }

  function toggleCustomLabelField() {
    const isCustom = dom.todoLabel.value === "__custom__";
    dom.customLabelGroup.hidden = !isCustom;
    if (isCustom) {
      dom.customLabelInput.focus();
    } else {
      dom.customLabelInput.value = "";
    }
  }

  function openModal(taskToEdit = null) {
    state.lastFocusedElement = document.activeElement;
    clearFormFeedback();
    syncModalLabelOptions();

    if (taskToEdit) {
      state.editingId = taskToEdit.id;
      dom.modalTitle.textContent = "Edit Todo";
      dom.todoInput.value = taskToEdit.title;
      dom.todoLabel.value = taskToEdit.label || "";
      setPrioritySelection(taskToEdit.priority || "low");
    } else {
      state.editingId = null;
      dom.modalTitle.textContent = "Add Todo";
      dom.todoForm.reset();
      if (
        state.selectedCategory !== "all" &&
        state.selectedCategory !== "__uncategorized__"
      ) {
        dom.todoLabel.value = state.selectedCategory;
      } else {
        dom.todoLabel.value = "";
      }
      setPrioritySelection("low");
    }

    dom.customLabelGroup.hidden = true;
    dom.customLabelInput.value = "";
    dom.todoModal.hidden = false;
    window.requestAnimationFrame(() => {
      dom.todoInput.focus();
    });
  }

  function closeModal() {
    dom.todoModal.hidden = true;
    state.editingId = null;
    clearFormFeedback();
    if (state.lastFocusedElement && typeof state.lastFocusedElement.focus === "function") {
      state.lastFocusedElement.focus();
    }
  }

  function showUndo(message, snapshot) {
    if (state.undoTimerId !== null) {
      window.clearTimeout(state.undoTimerId);
    }
    state.undoSnapshot = snapshot;
    dom.undoMessage.textContent = message;
    dom.undoToast.hidden = false;

    state.undoTimerId = window.setTimeout(() => {
      dismissUndo();
    }, 6000);
  }

  function dismissUndo() {
    if (state.undoTimerId !== null) {
      window.clearTimeout(state.undoTimerId);
      state.undoTimerId = null;
    }
    state.undoSnapshot = null;
    dom.undoToast.hidden = true;
    dom.undoMessage.textContent = "";
  }

  function handleUndo() {
    if (!Array.isArray(state.undoSnapshot)) {
      return;
    }
    state.tasks = state.undoSnapshot;
    saveTasks();
    dismissUndo();
    render();
  }

  function createDeleteIcon() {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("width", "18");
    svg.setAttribute("height", "18");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "1.7");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("aria-hidden", "true");

    const circle = document.createElementNS("http://www.w3.org/2000/svg", "circle");
    circle.setAttribute("cx", "12");
    circle.setAttribute("cy", "12");
    circle.setAttribute("r", "9");

    const line1 = document.createElementNS("http://www.w3.org/2000/svg", "line");
    line1.setAttribute("x1", "15");
    line1.setAttribute("y1", "9");
    line1.setAttribute("x2", "9");
    line1.setAttribute("y2", "15");

    const line2 = document.createElementNS("http://www.w3.org/2000/svg", "line");
    line2.setAttribute("x1", "9");
    line2.setAttribute("y1", "9");
    line2.setAttribute("x2", "15");
    line2.setAttribute("y2", "15");

    svg.appendChild(circle);
    svg.appendChild(line1);
    svg.appendChild(line2);
    return svg;
  }

  function formatPriorityText(priority) {
    if (priority === "high") return "High";
    if (priority === "medium") return "Medium";
    return "Low";
  }

  function createTodoCard(task) {
    const li = document.createElement("li");
    li.className = "todo-card";

    const left = document.createElement("div");
    left.className = "todo-card-left";

    const deleteBtn = document.createElement("button");
    deleteBtn.type = "button";
    deleteBtn.className = "delete-circle-btn";
    deleteBtn.setAttribute("aria-label", `Delete "${task.title}"`);
    deleteBtn.appendChild(createDeleteIcon());
    deleteBtn.addEventListener("click", () => deleteTask(task.id));

    const body = document.createElement("div");
    body.className = "todo-body";

    const titleBtn = document.createElement("button");
    titleBtn.type = "button";
    titleBtn.className = "todo-title-btn";
    titleBtn.textContent = task.title;
    titleBtn.setAttribute("aria-label", `Edit "${task.title}"`);
    titleBtn.addEventListener("click", () => openModal(task));
    body.appendChild(titleBtn);

    if (task.label) {
      const labelEl = document.createElement("span");
      labelEl.className = "todo-label-text";
      labelEl.textContent = task.label;
      body.appendChild(labelEl);
    }

    if (task.priority && VALID_PRIORITIES.includes(task.priority)) {
      const badge = document.createElement("span");
      badge.className = `priority-badge is-${task.priority}`;
      badge.textContent = formatPriorityText(task.priority);
      body.appendChild(badge);
    }

    left.appendChild(deleteBtn);
    left.appendChild(body);

    const checkboxHit = document.createElement("label");
    checkboxHit.className = "checkbox-hit";

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.className = "todo-checkbox";
    checkbox.checked = Boolean(task.completed);
    checkbox.setAttribute(
      "aria-label",
      task.completed ? `Mark "${task.title}" as active` : `Mark "${task.title}" as completed`
    );
    checkbox.addEventListener("change", () => toggleTask(task.id));

    checkboxHit.appendChild(checkbox);

    li.appendChild(left);
    li.appendChild(checkboxHit);
    return li;
  }

  function getBaseFilteredTasks() {
    const query = state.search.trim().toLowerCase();

    return state.tasks.filter((task) => {
      if (state.selectedCategory === "__uncategorized__") {
        if (task.label) return false;
      } else if (state.selectedCategory !== "all") {
        if (task.label !== state.selectedCategory) return false;
      }

      if (state.priorityFilter !== "all" && task.priority !== state.priorityFilter) {
        return false;
      }

      if (query) {
        const titleMatch = task.title.toLowerCase().includes(query);
        const labelMatch = (task.label || "").toLowerCase().includes(query);
        if (!titleMatch && !labelMatch) return false;
      }

      return true;
    });
  }

  function hasActiveFilters() {
    return (
      state.selectedCategory !== "all" ||
      state.statusFilter !== "all" ||
      state.priorityFilter !== "all" ||
      state.search.trim() !== ""
    );
  }

  function render() {
    syncCategoryFilterOptions();

    const baseFiltered = getBaseFilteredTasks();
    const baseActiveCount = baseFiltered.filter((t) => !t.completed).length;
    const baseCompletedCount = baseFiltered.length - baseActiveCount;

    dom.countAll.textContent = String(baseFiltered.length);
    dom.countActive.textContent = String(baseActiveCount);
    dom.countCompleted.textContent = String(baseCompletedCount);

    dom.statusTabs.forEach((tab) => {
      const isActive = tab.dataset.status === state.statusFilter;
      tab.classList.toggle("is-active", isActive);
      tab.setAttribute("aria-selected", String(isActive));
    });
    dom.priorityFilter.value = state.priorityFilter;

    const totalCompleted = state.tasks.filter((t) => t.completed).length;
    dom.clearCompletedBtn.hidden = totalCompleted === 0;

    const visibleTasks = baseFiltered.filter((task) => {
      if (state.statusFilter === "active") return !task.completed;
      if (state.statusFilter === "completed") return task.completed;
      return true;
    });

    const activeTasks = visibleTasks.filter((task) => !task.completed);
    const completedTasks = visibleTasks.filter((task) => task.completed);

    dom.summaryLine.textContent =
      visibleTasks.length > 0 ? `${activeTasks.length} active` : "";

    if (visibleTasks.length === 0) {
      dom.emptyState.hidden = false;
      dom.todosContainer.hidden = true;
      dom.activeList.textContent = "";
      dom.completedList.textContent = "";

      if (state.tasks.length === 0) {
        dom.emptyTitle.textContent = "No todos yet";
        dom.emptyCopy.textContent = "Todos you add will appear here";
        dom.resetFiltersBtn.hidden = true;
      } else if (hasActiveFilters()) {
        dom.emptyTitle.textContent = "No matching todos";
        dom.emptyCopy.textContent = "Try another status, category, priority, or search term.";
        dom.resetFiltersBtn.hidden = false;
      }
      return;
    }

    dom.emptyState.hidden = true;
    dom.todosContainer.hidden = false;

    dom.activeList.textContent = "";
    const activeFrag = document.createDocumentFragment();
    activeTasks.forEach((task) => {
      activeFrag.appendChild(createTodoCard(task));
    });
    dom.activeList.appendChild(activeFrag);

    dom.completedList.textContent = "";
    const completedFrag = document.createDocumentFragment();
    completedTasks.forEach((task) => {
      completedFrag.appendChild(createTodoCard(task));
    });
    dom.completedList.appendChild(completedFrag);

    dom.completedDivider.hidden =
      activeTasks.length === 0 || completedTasks.length === 0;
  }

  function toggleTask(id) {
    state.tasks = state.tasks.map((task) =>
      task.id === id ? { ...task, completed: !task.completed } : task
    );
    saveTasks();
    render();
  }

  function deleteTask(id) {
    const target = state.tasks.find((task) => task.id === id);
    if (!target) {
      return;
    }
    const snapshot = state.tasks.map((task) => ({ ...task }));
    state.tasks = state.tasks.filter((task) => task.id !== id);
    saveTasks();
    render();
    showUndo(`Deleted "${target.title}".`, snapshot);
  }

  function clearCompleted() {
    const completedCount = state.tasks.filter((task) => task.completed).length;
    if (completedCount === 0) {
      return;
    }
    const snapshot = state.tasks.map((task) => ({ ...task }));
    state.tasks = state.tasks.filter((task) => !task.completed);
    saveTasks();
    render();
    showUndo(
      `Cleared ${completedCount} completed ${completedCount === 1 ? "todo" : "todos"}.`,
      snapshot
    );
  }

  function resetFilters() {
    state.selectedCategory = "all";
    state.statusFilter = "all";
    state.priorityFilter = "all";
    state.search = "";
    dom.searchInput.value = "";
    savePrefs();
    render();
  }

  function loadInitialData() {
    const storedTasks = readStorage(STORAGE_KEYS.tasks, []);
    if (Array.isArray(storedTasks)) {
      state.tasks = storedTasks.filter(
        (item) => item && typeof item.id === "string" && typeof item.title === "string"
      );
    }

    const storedPrefs = readStorage(STORAGE_KEYS.prefs, null);
    if (storedPrefs && typeof storedPrefs === "object") {
      if (typeof storedPrefs.selectedCategory === "string") {
        state.selectedCategory = storedPrefs.selectedCategory;
      }
      if (["all", "active", "completed"].includes(storedPrefs.statusFilter)) {
        state.statusFilter = storedPrefs.statusFilter;
      }
      if (["all", "high", "medium", "low"].includes(storedPrefs.priorityFilter)) {
        state.priorityFilter = storedPrefs.priorityFilter;
      }
    }
  }

  function bindEvents() {
    dom.themeToggle.addEventListener("click", toggleTheme);
    dom.dismissError.addEventListener("click", hideStorageError);
    dom.desktopAddBtn.addEventListener("click", () => openModal());
    dom.openModalBtn.addEventListener("click", () => openModal());
    dom.closeModalBtn.addEventListener("click", closeModal);
    dom.clearCompletedBtn.addEventListener("click", clearCompleted);
    dom.resetFiltersBtn.addEventListener("click", resetFilters);
    dom.undoBtn.addEventListener("click", handleUndo);
    dom.undoDismissBtn.addEventListener("click", dismissUndo);
    dom.todoLabel.addEventListener("change", toggleCustomLabelField);

    dom.statusTabs.forEach((tab) => {
      tab.addEventListener("click", () => {
        state.statusFilter = tab.dataset.status || "all";
        savePrefs();
        render();
      });
    });

    dom.categoryFilter.addEventListener("change", () => {
      state.selectedCategory = dom.categoryFilter.value;
      savePrefs();
      render();
    });

    dom.priorityFilter.addEventListener("change", () => {
      state.priorityFilter = dom.priorityFilter.value;
      savePrefs();
      render();
    });

    dom.searchInput.addEventListener("input", () => {
      state.search = dom.searchInput.value;
      render();
    });

    dom.todoModal.addEventListener("click", (event) => {
      if (event.target === dom.todoModal) {
        closeModal();
      }
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && !dom.todoModal.hidden) {
        closeModal();
      }
    });

    dom.priorityStops.forEach((btn) => {
      btn.addEventListener("click", () => {
        setPrioritySelection(btn.dataset.priority);
      });
    });

    dom.todoInput.addEventListener("input", () => {
      if (!dom.formFeedback.hidden && dom.todoInput.value.trim()) {
        clearFormFeedback();
      }
    });

    dom.todoForm.addEventListener("submit", (event) => {
      event.preventDefault();
      const title = dom.todoInput.value.trim();
      if (!title) {
        showFormFeedback("Please enter what needs to be done.");
        dom.todoInput.focus();
        return;
      }

      let label = dom.todoLabel.value;
      if (label === "__custom__") {
        label = dom.customLabelInput.value.trim();
      }
      const priority = state.selectedPriority;

      if (state.editingId) {
        state.tasks = state.tasks.map((task) =>
          task.id === state.editingId
            ? { ...task, title, label, priority }
            : task
        );
      } else {
        state.tasks.unshift({
          id: createId(),
          title,
          label,
          priority,
          completed: false,
          createdAt: Date.now()
        });
      }

      saveTasks();
      closeModal();
      render();
    });
  }

  initTheme();
  loadInitialData();
  bindEvents();
  render();
})();
