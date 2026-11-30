/**
 * submit.js
 * 데일리 스터디 플래너의 상태 관리, localStorage 저장/불러오기,
 * 할 일 CRUD 및 드래그 정렬, Plan vs Actual 시간표, 회고 제출을 처리합니다.
 */
(function (global) {
  "use strict";

  const Q = global.PlannerQuestions;
  if (!Q) {
    console.error("PlannerQuestions가 로드되지 않았습니다.");
    return;
  }

  const STORAGE_KEY = "daily_study_planner_v1";
  const TIME_SLOTS = Q.generateTimeSlots(6, 24, 30);
  const WEEKDAYS_KO = ["일", "월", "화", "수", "목", "금", "토"];

  const state = {
    selectedDate: formatLocalDate(new Date()),
    priorityFilter: "all",
    timetableRange: "all",
    editingTodoId: null,
    editingReflection: true,
    days: {},
    modal: {
      isOpen: false,
      slotKey: null,
      mode: "plan",
      selectedCategoryId: Q.SUBJECT_CATEGORIES[0].id
    }
  };

  // DOM 참조 캐시
  const dom = {};

  function cacheDom() {
    dom.btnPrevDay = document.getElementById("btn-prev-day");
    dom.btnToday = document.getElementById("btn-today");
    dom.btnNextDay = document.getElementById("btn-next-day");
    dom.datePicker = document.getElementById("date-picker");
    dom.currentDateLabel = document.getElementById("current-date-label");
    dom.todayIndicator = document.getElementById("today-indicator");

    // Dashboard
    dom.todoAchievementBadge = document.getElementById("todo-achievement-badge");
    dom.todoRateValue = document.getElementById("todo-rate-value");
    dom.todoStatsDetail = document.getElementById("todo-stats-detail");
    dom.todoProgressFill = document.getElementById("todo-progress-fill");
    dom.todoBadgeMessage = document.getElementById("todo-badge-message");

    dom.timeMatchBadge = document.getElementById("time-match-badge");
    dom.timeMatchValue = document.getElementById("time-match-value");
    dom.timeStatsDetail = document.getElementById("time-stats-detail");
    dom.timeMatchFill = document.getElementById("time-match-fill");
    dom.timeSubjectSummary = document.getElementById("time-subject-summary");

    dom.trendSubtitle = document.getElementById("trend-subtitle");
    dom.weeklyTrendChart = document.getElementById("weekly-trend-chart");

    // Todos
    dom.todoForm = document.getElementById("todo-form");
    dom.todoTitleInput = document.getElementById("todo-title-input");
    dom.todoSubjectSelect = document.getElementById("todo-subject-select");
    dom.todoPrioritySelect = document.getElementById("todo-priority-select");
    dom.todoDurationInput = document.getElementById("todo-duration-input");
    dom.priorityFilterBar = document.getElementById("priority-filter-bar");
    dom.todoList = document.getElementById("todo-list");
    dom.todoEmptyState = document.getElementById("todo-empty-state");
    dom.todoEmptyTitle = document.getElementById("todo-empty-title");
    dom.todoEmptyDesc = document.getElementById("todo-empty-desc");
    dom.btnFocusTodoInput = document.getElementById("btn-focus-todo-input");

    // Timetable
    dom.btnCopyPlanToActual = document.getElementById("btn-copy-plan-to-actual");
    dom.btnClearTimetable = document.getElementById("btn-clear-timetable");
    dom.timetableEmptyBanner = document.getElementById("timetable-empty-banner");
    dom.btnQuickStartTimetable = document.getElementById("btn-quick-start-timetable");
    dom.timetableRangeTabs = document.getElementById("timetable-range-tabs");
    dom.timetableRows = document.getElementById("timetable-rows");

    // Reflection
    dom.reflectionStatusBadge = document.getElementById("reflection-status-badge");
    dom.reflectionForm = document.getElementById("reflection-form");
    dom.reflectionQuestionsContainer = document.getElementById("reflection-questions-container");
    dom.btnResetReflection = document.getElementById("btn-reset-reflection");
    dom.reflectionSummaryCard = document.getElementById("reflection-summary-card");
    dom.reflectionSummaryTitle = document.getElementById("reflection-summary-title");
    dom.reflectionSavedAt = document.getElementById("reflection-saved-at");
    dom.reflectionSummaryAnswers = document.getElementById("reflection-summary-answers");
    dom.btnEditReflection = document.getElementById("btn-edit-reflection");

    // Modal
    dom.slotEditorModal = document.getElementById("slot-editor-modal");
    dom.slotModalTitle = document.getElementById("slot-modal-title");
    dom.btnCloseSlotModal = document.getElementById("btn-close-slot-modal");
    dom.btnCancelSlotModal = document.getElementById("btn-cancel-slot-modal");
    dom.slotEditorForm = document.getElementById("slot-editor-form");
    dom.slotTodoSuggestWrap = document.getElementById("slot-todo-suggest-wrap");
    dom.slotTodoSuggestions = document.getElementById("slot-todo-suggestions");
    dom.slotCategoryGrid = document.getElementById("slot-category-grid");
    dom.slotNoteInput = document.getElementById("slot-note-input");
    dom.slotDurationSelect = document.getElementById("slot-duration-select");
    dom.btnDeleteSlot = document.getElementById("btn-delete-slot");

    dom.toastContainer = document.getElementById("toast-container");
  }

  /* =========================
   * 날짜 & 포맷 유틸리티
   * ========================= */
  function formatLocalDate(dateObj) {
    const y = dateObj.getFullYear();
    const m = String(dateObj.getMonth() + 1).padStart(2, "0");
    const d = String(dateObj.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function parseLocalDate(dateStr) {
    const parts = String(dateStr).split("-").map(Number);
    if (parts.length !== 3 || parts.some(Number.isNaN)) {
      return new Date();
    }
    return new Date(parts[0], parts[1] - 1, parts[2]);
  }

  function shiftDate(dateStr, deltaDays) {
    const dt = parseLocalDate(dateStr);
    dt.setDate(dt.getDate() + deltaDays);
    return formatLocalDate(dt);
  }

  function formatKoreanDate(dateStr) {
    const dt = parseLocalDate(dateStr);
    const y = dt.getFullYear();
    const m = dt.getMonth() + 1;
    const d = dt.getDate();
    const w = WEEKDAYS_KO[dt.getDay()];
    return `${y}년 ${m}월 ${d}일 ${w}요일`;
  }

  function formatMinutes(totalMinutes) {
    const mins = Math.max(0, Math.round(totalMinutes));
    if (mins === 0) return "0분";
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    if (h === 0) return `${m}분`;
    if (m === 0) return `${h}시간`;
    return `${h}시간 ${m}분`;
  }

  function formatShortHours(totalMinutes) {
    const mins = Math.max(0, Math.round(totalMinutes));
    if (mins === 0) return "0h";
    const h = mins / 60;
    return Number.isInteger(h) ? `${h}h` : `${h.toFixed(1)}h`;
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function generateId(prefix) {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }

  /* =========================
   * localStorage 저장 및 로드
   * ========================= */
  function loadStorage() {
    try {
      const raw = global.localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        state.days = {};
        return;
      }
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object" && parsed.days && typeof parsed.days === "object") {
        state.days = parsed.days;
      } else {
        state.days = {};
      }
    } catch (err) {
      console.warn("localStorage 데이터를 불러오는 중 오류가 발생했습니다.", err);
      state.days = {};
    }
  }

  function saveStorage() {
    try {
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify({ days: state.days }));
    } catch (err) {
      console.warn("localStorage 저장 실패:", err);
      showToast("저장 공간 문제로 데이터를 저장하지 못했습니다.");
    }
  }

  function ensureDay(dateStr) {
    if (!state.days[dateStr] || typeof state.days[dateStr] !== "object") {
      state.days[dateStr] = {
        todos: [],
        timetable: {},
        reflection: {
          answers: {},
          submittedAt: null
        }
      };
    }
    const day = state.days[dateStr];
    if (!Array.isArray(day.todos)) day.todos = [];
    if (!day.timetable || typeof day.timetable !== "object") day.timetable = {};
    if (!day.reflection || typeof day.reflection !== "object") {
      day.reflection = { answers: {}, submittedAt: null };
    }
    if (!day.reflection.answers || typeof day.reflection.answers !== "object") {
      day.reflection.answers = {};
    }
    return day;
  }

  function getCurrentDay() {
    return ensureDay(state.selectedDate);
  }

  function showToast(message) {
    if (!dom.toastContainer) return;
    const toast = document.createElement("div");
    toast.className = "toast";
    toast.textContent = message;
    dom.toastContainer.appendChild(toast);
    setTimeout(() => {
      toast.remove();
    }, 2400);
  }

  /* =========================
   * 초기 선택 옵션 세팅
   * ========================= */
  function populateStaticSelects() {
    dom.todoSubjectSelect.innerHTML = Q.SUBJECT_CATEGORIES.map(
      (cat) => `<option value="${escapeHtml(cat.id)}">${escapeHtml(cat.label)}</option>`
    ).join("");

    dom.todoPrioritySelect.innerHTML = Q.PRIORITY_LEVELS.map(
      (p) => `<option value="${p.value}">${escapeHtml(p.label)} · ${escapeHtml(p.title)}</option>`
    ).join("");
  }

  /* =========================
   * 날짜 이동 & 전체 렌더링
   * ========================= */
  function selectDate(newDateStr) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(newDateStr)) return;
    state.selectedDate = newDateStr;
    state.editingTodoId = null;
    const day = getCurrentDay();
    state.editingReflection = !day.reflection.submittedAt;
    renderAll();
  }

  function renderAll() {
    renderDateHeader();
    renderDashboard();
    renderTodoSection();
    renderTimetableSection();
    renderReflectionSection();
  }

  function renderDateHeader() {
    const todayStr = formatLocalDate(new Date());
    dom.datePicker.value = state.selectedDate;
    dom.currentDateLabel.textContent = formatKoreanDate(state.selectedDate);
    dom.todayIndicator.classList.toggle("hidden", state.selectedDate !== todayStr);
  }

  /* =========================
   * 대시보드 통계 & 7일 추이
   * ========================= */
  function computeTodoStats(day) {
    const total = day.todos.length;
    const completed = day.todos.filter((t) => t.completed).length;
    const rate = total > 0 ? Math.round((completed / total) * 100) : 0;
    const totalMinutes = day.todos.reduce((sum, t) => sum + (Number(t.estimatedMinutes) || 0), 0);
    return { total, completed, rate, totalMinutes };
  }

  function computeTimetableStats(day) {
    let plannedSlots = 0;
    let actualSlots = 0;
    let matchedSlots = 0;
    let unionSlots = 0;
    const byCategory = {};

    TIME_SLOTS.forEach((slot) => {
      const entry = day.timetable[slot.key];
      if (!entry) return;
      const plan = entry.plan || null;
      const actual = entry.actual || null;
      if (plan) {
        plannedSlots += 1;
        if (!byCategory[plan.categoryId]) byCategory[plan.categoryId] = { plan: 0, actual: 0 };
        byCategory[plan.categoryId].plan += slot.stepMinutes;
      }
      if (actual) {
        actualSlots += 1;
        if (!byCategory[actual.categoryId]) byCategory[actual.categoryId] = { plan: 0, actual: 0 };
        byCategory[actual.categoryId].actual += slot.stepMinutes;
      }
      if (plan || actual) {
        unionSlots += 1;
        if (plan && actual && plan.categoryId === actual.categoryId) {
          matchedSlots += 1;
        }
      }
    });

    const matchRate = unionSlots > 0 ? Math.round((matchedSlots / unionSlots) * 100) : 0;
    return {
      plannedMinutes: plannedSlots * 30,
      actualMinutes: actualSlots * 30,
      matchedMinutes: matchedSlots * 30,
      unionSlots,
      matchRate,
      byCategory
    };
  }

  function renderDashboard() {
    const day = getCurrentDay();

    // 1. 할 일 달성률
    const todoStats = computeTodoStats(day);
    const badge = Q.getAchievementBadge(todoStats.rate, todoStats.total);
    dom.todoRateValue.textContent = `${todoStats.rate}%`;
    dom.todoStatsDetail.textContent = `완료 ${todoStats.completed} / 전체 ${todoStats.total} · 예상 ${formatMinutes(todoStats.totalMinutes)}`;
    dom.todoProgressFill.style.width = `${todoStats.rate}%`;
    dom.todoAchievementBadge.className = `stat-badge tone-${badge.tone}`;
    dom.todoAchievementBadge.textContent = `${badge.icon} ${badge.label}`;
    dom.todoBadgeMessage.textContent = badge.message;

    // 2. 시간 계획 일치율
    const timeStats = computeTimetableStats(day);
    dom.timeMatchValue.textContent = `${timeStats.matchRate}%`;
    dom.timeStatsDetail.textContent = `계획 ${formatMinutes(timeStats.plannedMinutes)} · 실제 ${formatMinutes(timeStats.actualMinutes)} · 일치 ${formatMinutes(timeStats.matchedMinutes)}`;
    dom.timeMatchFill.style.width = `${timeStats.matchRate}%`;

    if (timeStats.unionSlots === 0) {
      dom.timeMatchBadge.className = "stat-badge tone-neutral";
      dom.timeMatchBadge.textContent = "⏱️ 기록 대기";
    } else if (timeStats.matchRate >= 80) {
      dom.timeMatchBadge.className = "stat-badge tone-success";
      dom.timeMatchBadge.textContent = "✅ 높은 일치율";
    } else if (timeStats.matchRate >= 50) {
      dom.timeMatchBadge.className = "stat-badge tone-info";
      dom.timeMatchBadge.textContent = "📊 비교 진행 중";
    } else {
      dom.timeMatchBadge.className = "stat-badge tone-warning";
      dom.timeMatchBadge.textContent = "🔄 계획 조정 필요";
    }

    const catEntries = Object.entries(timeStats.byCategory)
      .sort((a, b) => b[1].plan + b[1].actual - (a[1].plan + a[1].actual))
      .slice(0, 4);

    if (catEntries.length === 0) {
      dom.timeSubjectSummary.innerHTML = `<span class="stat-sub">계획과 실제 시간을 입력하면 과목별 비교 요약이 표시됩니다.</span>`;
    } else {
      dom.timeSubjectSummary.innerHTML = catEntries
        .map(([catId, counts]) => {
          const cat = Q.getCategoryById(catId);
          return `<span class="subject-chip" style="color:${cat.color};background:${cat.bg};border-color:${cat.border};">${escapeHtml(cat.label)} 계 ${formatShortHours(counts.plan)} · 실 ${formatShortHours(counts.actual)}</span>`;
        })
        .join("");
    }

    // 3. 최근 7일 성취 추이 (선택일 기준 최근 7일)
    const recentDates = [];
    for (let offset = -6; offset <= 0; offset += 1) {
      recentDates.push(shiftDate(state.selectedDate, offset));
    }

    let rateSum = 0;
    let activeDaysCount = 0;

    const barsHtml = recentDates
      .map((dateStr) => {
        const dData = state.days[dateStr];
        const stats = dData ? computeTodoStats(dData) : { total: 0, completed: 0, rate: 0 };
        if (stats.total > 0) {
          rateSum += stats.rate;
          activeDaysCount += 1;
        }
        const dt = parseLocalDate(dateStr);
        const dateShort = `${dt.getMonth() + 1}/${dt.getDate()}`;
        const dayShort = WEEKDAYS_KO[dt.getDay()];
        const isSelected = dateStr === state.selectedDate;
        const heightPct = stats.total > 0 ? Math.max(10, stats.rate) : 4;
        const fillClass = [
          "trend-fill",
          stats.total > 0 ? "has-data" : "",
          stats.total > 0 && stats.rate === 100 ? "perfect" : ""
        ]
          .filter(Boolean)
          .join(" ");

        return `
          <button
            type="button"
            class="trend-bar-btn ${isSelected ? "active" : ""}"
            data-jump-date="${dateStr}"
            title="${formatKoreanDate(dateStr)} · 달성률 ${stats.rate}% (${stats.completed}/${stats.total})"
          >
            <span class="trend-pct">${stats.total > 0 ? `${stats.rate}%` : "-"}</span>
            <div class="trend-track">
              <div class="${fillClass}" style="height:${heightPct}%;"></div>
            </div>
            <span class="trend-date">${dateShort}</span>
            <span class="trend-day">${dayShort}</span>
          </button>
        `;
      })
      .join("");

    const avgRate = activeDaysCount > 0 ? Math.round(rateSum / activeDaysCount) : 0;
    dom.trendSubtitle.textContent = activeDaysCount > 0 ? `기록 ${activeDaysCount}일 평균 ${avgRate}%` : "기록된 할 일이 아직 없어요";
    dom.weeklyTrendChart.innerHTML = barsHtml;
  }

  /* =========================
   * 할 일(Todo) CRUD & 필터
   * ========================= */
  function getFilteredTodos(day) {
    if (state.priorityFilter === "all") {
      return day.todos;
    }
    const targetP = Number(state.priorityFilter);
    return day.todos.filter((t) => Number(t.priority) === targetP);
  }

  function insertTodoByPriority(todos, newTodo) {
    const p = Number(newTodo.priority);
    const idx = todos.findIndex((item) => Number(item.priority) > p);
    if (idx === -1) {
      todos.push(newTodo);
    } else {
      todos.splice(idx, 0, newTodo);
    }
  }

  function handleAddTodo(event) {
    event.preventDefault();
    const title = dom.todoTitleInput.value.trim();
    if (!title) {
      showToast("할 일 내용을 입력해 주세요.");
      dom.todoTitleInput.focus();
      return;
    }
    const categoryId = dom.todoSubjectSelect.value;
    const priority = Number(dom.todoPrioritySelect.value) || 2;
    const estimatedMinutes = Math.max(5, Math.min(600, Number(dom.todoDurationInput.value) || 30));

    const day = getCurrentDay();
    const newTodo = {
      id: generateId("todo"),
      title,
      categoryId,
      priority,
      estimatedMinutes,
      completed: false,
      createdAt: new Date().toISOString()
    };

    insertTodoByPriority(day.todos, newTodo);
    saveStorage();

    dom.todoTitleInput.value = "";
    dom.todoTitleInput.focus();

    if (state.priorityFilter !== "all" && Number(state.priorityFilter) !== priority) {
      state.priorityFilter = "all";
    }

    renderDashboard();
    renderTodoSection();
    showToast("새 할 일을 추가했습니다.");
  }

  function toggleTodoComplete(todoId) {
    const day = getCurrentDay();
    const todo = day.todos.find((t) => t.id === todoId);
    if (!todo) return;
    todo.completed = !todo.completed;
    saveStorage();
    renderDashboard();
    renderTodoSection();
  }

  function deleteTodo(todoId) {
    const day = getCurrentDay();
    day.todos = day.todos.filter((t) => t.id !== todoId);
    if (state.editingTodoId === todoId) state.editingTodoId = null;
    saveStorage();
    renderDashboard();
    renderTodoSection();
    showToast("할 일을 삭제했습니다.");
  }

  function saveInlineTodoEdit(todoId, formEl) {
    const day = getCurrentDay();
    const idx = day.todos.findIndex((t) => t.id === todoId);
    if (idx === -1) return;

    const title = formEl.querySelector(".edit-title-input").value.trim();
    if (!title) {
      showToast("할 일 제목은 비워둘 수 없습니다.");
      return;
    }
    const categoryId = formEl.querySelector(".edit-subject-select").value;
    const newPriority = Number(formEl.querySelector(".edit-priority-select").value) || 2;
    const estimatedMinutes = Math.max(5, Math.min(600, Number(formEl.querySelector(".edit-duration-input").value) || 30));

    const target = day.todos[idx];
    const oldPriority = Number(target.priority);
    target.title = title;
    target.categoryId = categoryId;
    target.priority = newPriority;
    target.estimatedMinutes = estimatedMinutes;

    if (oldPriority !== newPriority) {
      day.todos.splice(idx, 1);
      insertTodoByPriority(day.todos, target);
    }

    state.editingTodoId = null;
    saveStorage();
    renderDashboard();
    renderTodoSection();
    showToast("할 일을 수정했습니다.");
  }

  function renderTodoSection() {
    const day = getCurrentDay();

    // 필터 버튼 카운트 갱신
    const counts = {
      all: day.todos.length,
      1: day.todos.filter((t) => Number(t.priority) === 1).length,
      2: day.todos.filter((t) => Number(t.priority) === 2).length,
      3: day.todos.filter((t) => Number(t.priority) === 3).length
    };

    dom.priorityFilterBar.querySelectorAll(".filter-tab").forEach((btn) => {
      const f = btn.dataset.filter;
      const baseText = f === "all" ? "전체" : `${f}순위`;
      btn.textContent = `${baseText} (${counts[f] || 0})`;
      btn.classList.toggle("active", state.priorityFilter === f);
    });

    const visibleTodos = getFilteredTodos(day);

    if (visibleTodos.length === 0) {
      dom.todoList.innerHTML = "";
      dom.todoEmptyState.classList.remove("hidden");
      if (day.todos.length === 0) {
        dom.todoEmptyTitle.textContent = "아직 등록된 할 일이 없어요";
        dom.todoEmptyDesc.textContent = "오늘 꼭 끝내고 싶은 학습 목표부터 하나씩 추가해 보세요.";
        dom.btnFocusTodoInput.classList.remove("hidden");
      } else {
        dom.todoEmptyTitle.textContent = `${state.priorityFilter}순위에 해당하는 할 일이 없어요`;
        dom.todoEmptyDesc.textContent = "다른 우선순위 탭을 선택하거나 새 할 일을 추가해 보세요.";
        dom.btnFocusTodoInput.classList.add("hidden");
      }
      return;
    }

    dom.todoEmptyState.classList.add("hidden");

    dom.todoList.innerHTML = visibleTodos
      .map((todo) => {
        const cat = Q.getCategoryById(todo.categoryId);
        const prio = Q.getPriorityByValue(todo.priority);

        if (state.editingTodoId === todo.id) {
          const catOpts = Q.SUBJECT_CATEGORIES.map(
            (c) => `<option value="${escapeHtml(c.id)}" ${c.id === todo.categoryId ? "selected" : ""}>${escapeHtml(c.label)}</option>`
          ).join("");
          const prioOpts = Q.PRIORITY_LEVELS.map(
            (p) => `<option value="${p.value}" ${p.value === Number(todo.priority) ? "selected" : ""}>${escapeHtml(p.label)} · ${escapeHtml(p.title)}</option>`
          ).join("");

          return `
            <div class="todo-item" data-todo-id="${escapeHtml(todo.id)}">
              <form class="todo-edit-box" data-edit-form="${escapeHtml(todo.id)}">
                <input type="text" class="input-control edit-title-input" value="${escapeHtml(todo.title)}" maxlength="120" required />
                <div class="todo-edit-grid">
                  <select class="select-control edit-subject-select">${catOpts}</select>
                  <select class="select-control edit-priority-select">${prioOpts}</select>
                  <label class="todo-duration-wrap">
                    <input type="number" class="edit-duration-input" min="5" max="600" step="5" value="${Number(todo.estimatedMinutes) || 30}" />
                    <span>분</span>
                  </label>
                  <button type="submit" class="btn btn-primary btn-sm">저장</button>
                  <button type="button" class="btn btn-sm" data-action="cancel-edit">취소</button>
                </div>
              </form>
            </div>
          `;
        }

        return `
          <div class="todo-item ${todo.completed ? "completed" : ""}" data-todo-id="${escapeHtml(todo.id)}">
            <span class="drag-handle" title="위아래로 드래그하여 우선순위 순서 변경" aria-label="순서 변경 드래그 핸들">⋮⋮</span>
            <input
              type="checkbox"
              class="todo-checkbox"
              data-action="toggle-todo"
              ${todo.completed ? "checked" : ""}
              aria-label="${escapeHtml(todo.title)} 완료 여부"
            />
            <div class="todo-content">
              <div class="todo-badges">
                <span class="pill" style="color:${prio.color};background:${prio.bg};border-color:${prio.border};">${escapeHtml(prio.label)}</span>
                <span class="pill" style="color:${cat.color};background:${cat.bg};border-color:${cat.border};">${escapeHtml(cat.label)}</span>
                <span class="todo-meta-time">예상 ${formatMinutes(todo.estimatedMinutes)}</span>
              </div>
              <div class="todo-title-text">${escapeHtml(todo.title)}</div>
            </div>
            <div class="todo-actions">
              <button type="button" class="icon-btn" data-action="edit-todo" title="수정">수정</button>
              <button type="button" class="icon-btn delete" data-action="delete-todo" title="삭제">삭제</button>
            </div>
          </div>
        `;
      })
      .join("");
  }

  /* =========================
   * 마우스 & 터치 드래그 정렬
   * ========================= */
  function initTodoDragAndDrop() {
    let dragCtx = null;

    function clearDropIndicators() {
      dom.todoList.querySelectorAll(".todo-item").forEach((el) => {
        el.classList.remove("drop-before", "drop-after");
      });
    }

    function cleanupDrag() {
      if (!dragCtx) return;
      clearDropIndicators();
      if (dragCtx.sourceEl) {
        dragCtx.sourceEl.classList.remove("is-dragging");
      }
      if (dragCtx.ghostEl) {
        dragCtx.ghostEl.remove();
      }
      document.body.style.userSelect = "";
      document.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("pointerup", onPointerUp);
      document.removeEventListener("pointercancel", onPointerCancel);
      document.removeEventListener("keydown", onKeyDown);
      dragCtx = null;
    }

    function computeDropPosition(clientY) {
      const items = Array.from(dom.todoList.querySelectorAll(".todo-item"));
      const remaining = items.filter((el) => el.dataset.todoId !== dragCtx.todoId);

      let insertIdx = remaining.length;
      for (let i = 0; i < remaining.length; i += 1) {
        const rect = remaining[i].getBoundingClientRect();
        const midY = rect.top + rect.height / 2;
        if (clientY < midY) {
          insertIdx = i;
          break;
        }
      }

      clearDropIndicators();
      if (remaining.length > 0) {
        if (insertIdx < remaining.length) {
          remaining[insertIdx].classList.add("drop-before");
        } else {
          remaining[remaining.length - 1].classList.add("drop-after");
        }
      }
      dragCtx.insertIdx = insertIdx;
    }

    function onPointerMove(e) {
      if (!dragCtx) return;
      const dx = e.clientX - dragCtx.startX;
      const dy = e.clientY - dragCtx.startY;

      if (!dragCtx.active) {
        if (Math.hypot(dx, dy) < 5) return;
        dragCtx.active = true;
        dragCtx.sourceEl.classList.add("is-dragging");
        document.body.style.userSelect = "none";

        const rect = dragCtx.sourceEl.getBoundingClientRect();
        const ghost = document.createElement("div");
        ghost.className = "drag-ghost";
        ghost.style.width = `${rect.width}px`;
        ghost.style.left = `${rect.left}px`;
        ghost.style.top = `${rect.top}px`;

        const day = getCurrentDay();
        const todo = day.todos.find((t) => t.id === dragCtx.todoId);
        const prio = Q.getPriorityByValue(todo ? todo.priority : 2);
        ghost.innerHTML = `
          <span class="pill" style="color:${prio.color};background:${prio.bg};border-color:${prio.border};">${escapeHtml(prio.label)}</span>
          <span style="font-size:13px;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(todo ? todo.title : "")}</span>
        `;
        document.body.appendChild(ghost);
        dragCtx.ghostEl = ghost;
        dragCtx.offsetY = e.clientY - rect.top;
        dragCtx.baseLeft = rect.left;
      }

      if (dragCtx.ghostEl) {
        dragCtx.ghostEl.style.top = `${e.clientY - dragCtx.offsetY}px`;
        dragCtx.ghostEl.style.left = `${dragCtx.baseLeft}px`;
      }

      computeDropPosition(e.clientY);
    }

    function applyReorder() {
      const day = getCurrentDay();
      const visibleTodos = getFilteredTodos(day);
      const originalIdx = visibleTodos.findIndex((t) => t.id === dragCtx.todoId);
      if (originalIdx === -1 || dragCtx.insertIdx === null) return;

      const remainingVisible = visibleTodos.filter((t) => t.id !== dragCtx.todoId);
      const draggedTodo = visibleTodos[originalIdx];
      const newVisible = [
        ...remainingVisible.slice(0, dragCtx.insertIdx),
        draggedTodo,
        ...remainingVisible.slice(dragCtx.insertIdx)
      ];

      if (state.priorityFilter === "all") {
        day.todos = newVisible;
        const idxInAll = day.todos.findIndex((t) => t.id === draggedTodo.id);
        const prev = idxInAll > 0 ? day.todos[idxInAll - 1] : null;
        const next = idxInAll < day.todos.length - 1 ? day.todos[idxInAll + 1] : null;
        const minP = prev ? Number(prev.priority) : 1;
        const maxP = next ? Number(next.priority) : 3;
        const oldP = Number(draggedTodo.priority);
        const clampedP = minP <= maxP ? Math.max(minP, Math.min(maxP, oldP)) : minP;
        draggedTodo.priority = clampedP;

        saveStorage();
        renderTodoSection();
        if (oldP !== clampedP) {
          showToast(`순서 이동에 따라 우선순위가 ${clampedP}순위로 변경되었습니다.`);
        } else {
          showToast("할 일 순서를 변경했습니다.");
        }
      } else {
        const targetP = Number(state.priorityFilter);
        let pointer = 0;
        day.todos = day.todos.map((item) => {
          if (Number(item.priority) === targetP) {
            const replacement = newVisible[pointer];
            pointer += 1;
            return replacement;
          }
          return item;
        });
        saveStorage();
        renderTodoSection();
        showToast(`${targetP}순위 내 순서를 변경했습니다.`);
      }
    }

    function onPointerUp() {
      if (!dragCtx) return;
      const shouldApply = dragCtx.active;
      if (shouldApply) {
        applyReorder();
      }
      cleanupDrag();
    }

    function onPointerCancel() {
      cleanupDrag();
    }

    function onKeyDown(e) {
      if (e.key === "Escape") {
        cleanupDrag();
      }
    }

    dom.todoList.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 && e.pointerType === "mouse") return;
      if (e.target.closest("button, input, select, textarea, a, label")) return;

      const itemEl = e.target.closest(".todo-item");
      if (!itemEl) return;

      const todoId = itemEl.dataset.todoId;
      if (!todoId || state.editingTodoId === todoId) return;

      // 터치 환경에서는 스크롤 충돌을 막기 위해 드래그 핸들에서만 드래그 시작
      if (e.pointerType !== "mouse" && !e.target.closest(".drag-handle")) return;

      dragCtx = {
        todoId,
        sourceEl: itemEl,
        ghostEl: null,
        startX: e.clientX,
        startY: e.clientY,
        offsetY: 0,
        baseLeft: 0,
        active: false,
        insertIdx: null
      };

      document.addEventListener("pointermove", onPointerMove);
      document.addEventListener("pointerup", onPointerUp);
      document.addEventListener("pointercancel", onPointerCancel);
      document.addEventListener("keydown", onKeyDown);
    });
  }

  /* =========================
   * 시간표 (Plan vs Actual)
   * ========================= */
  function getFilteredTimeSlots() {
    return TIME_SLOTS.filter((slot) => {
      if (state.timetableRange === "morning") return slot.hour >= 6 && slot.hour < 12;
      if (state.timetableRange === "afternoon") return slot.hour >= 12 && slot.hour < 18;
      if (state.timetableRange === "night") return slot.hour >= 18 && slot.hour < 24;
      return true;
    });
  }

  function renderSlotButton(slotKey, mode, data) {
    const modeLabel = mode === "plan" ? "+ 계획 추가" : "+ 실제 기록";
    if (!data) {
      return `
        <button type="button" class="slot-btn" data-slot-key="${slotKey}" data-slot-mode="${mode}">
          <span class="slot-empty-text">${modeLabel}</span>
        </button>
      `;
    }

    const cat = Q.getCategoryById(data.categoryId);
    const note = data.note ? escapeHtml(data.note) : escapeHtml(cat.label);
    return `
      <button
        type="button"
        class="slot-btn filled"
        data-slot-key="${slotKey}"
        data-slot-mode="${mode}"
        style="background:${cat.bg};border-color:${cat.border};"
        title="${escapeHtml(cat.label)}${data.note ? " · " + escapeHtml(data.note) : ""}"
      >
        <span class="slot-filled-info">
          <span class="slot-cat-tag" style="color:${cat.color};">[${escapeHtml(cat.label)}]</span>
          <span class="slot-note-text">${note}</span>
        </span>
        <span class="slot-clear-x" role="button" tabindex="-1" data-clear-slot="${slotKey}" data-clear-mode="${mode}" aria-label="삭제">×</span>
      </button>
    `;
  }

  function renderTimetableSection() {
    const day = getCurrentDay();
    const hasAnyEntry = Object.keys(day.timetable).some((k) => {
      const e = day.timetable[k];
      return e && (e.plan || e.actual);
    });
    dom.timetableEmptyBanner.classList.toggle("hidden", hasAnyEntry);

    dom.timetableRangeTabs.querySelectorAll(".segment-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.range === state.timetableRange);
    });

    const slots = getFilteredTimeSlots();
    dom.timetableRows.innerHTML = slots
      .map((slot) => {
        const entry = day.timetable[slot.key] || {};
        const plan = entry.plan || null;
        const actual = entry.actual || null;

        let matchBadgeHtml = `<span class="match-badge none" title="비교할 기록 없음">·</span>`;
        let isMatched = false;
        if (plan && actual) {
          if (plan.categoryId === actual.categoryId) {
            isMatched = true;
            matchBadgeHtml = `<span class="match-badge ok" title="계획과 실제 활동이 일치합니다">✓</span>`;
          } else {
            matchBadgeHtml = `<span class="match-badge diff" title="계획과 실제 활동이 다릅니다">≠</span>`;
          }
        } else if (plan || actual) {
          matchBadgeHtml = `<span class="match-badge diff" title="한쪽만 기록되어 있습니다">!</span>`;
        }

        const rowClasses = [
          "timetable-row",
          slot.isHourStart ? "hour-start" : "",
          isMatched ? "is-matched" : ""
        ]
          .filter(Boolean)
          .join(" ");

        return `
          <tr class="${rowClasses}">
            <td class="time-cell">
              ${slot.startLabel}
              <small>~${slot.endLabel}</small>
            </td>
            <td>${renderSlotButton(slot.key, "plan", plan)}</td>
            <td>${renderSlotButton(slot.key, "actual", actual)}</td>
            <td class="match-cell">${matchBadgeHtml}</td>
          </tr>
        `;
      })
      .join("");
  }

  function openSlotModal(slotKey, mode) {
    const slot = TIME_SLOTS.find((s) => s.key === slotKey);
    if (!slot) return;

    const day = getCurrentDay();
    const existing = day.timetable[slotKey] && day.timetable[slotKey][mode];

    state.modal.isOpen = true;
    state.modal.slotKey = slotKey;
    state.modal.mode = mode;
    state.modal.selectedCategoryId = existing ? existing.categoryId : Q.SUBJECT_CATEGORIES[0].id;

    const modeTitle = mode === "plan" ? "계획(Plan) 입력" : "실제 시간(Actual) 기록";
    dom.slotModalTitle.textContent = `${slot.rangeLabel} ${modeTitle}`;
    dom.slotNoteInput.value = existing && existing.note ? existing.note : "";
    dom.slotDurationSelect.value = "1";
    dom.btnDeleteSlot.style.visibility = existing ? "visible" : "hidden";

    // 오늘 할 일 빠른 추천 렌더링
    if (day.todos.length > 0) {
      dom.slotTodoSuggestWrap.style.display = "block";
      dom.slotTodoSuggestions.innerHTML = day.todos
        .slice(0, 6)
        .map((todo) => {
          const cat = Q.getCategoryById(todo.categoryId);
          return `<button type="button" class="suggest-chip" data-suggest-cat="${escapeHtml(todo.categoryId)}" data-suggest-note="${escapeHtml(todo.title)}">[${escapeHtml(cat.label)}] ${escapeHtml(todo.title)}</button>`;
        })
        .join("");
    } else {
      dom.slotTodoSuggestWrap.style.display = "none";
      dom.slotTodoSuggestions.innerHTML = "";
    }

    renderModalCategoryGrid();
    dom.slotEditorModal.classList.remove("hidden");
    dom.slotNoteInput.focus();
  }

  function renderModalCategoryGrid() {
    dom.slotCategoryGrid.innerHTML = Q.SUBJECT_CATEGORIES.map((cat) => {
      const selected = cat.id === state.modal.selectedCategoryId;
      return `
        <button
          type="button"
          class="cat-option-btn ${selected ? "selected" : ""}"
          data-cat-id="${escapeHtml(cat.id)}"
          style="color:${cat.color};background:${cat.bg};border-color:${cat.border};"
        >
          ${escapeHtml(cat.label)}
        </button>
      `;
    }).join("");
  }

  function closeSlotModal() {
    state.modal.isOpen = false;
    dom.slotEditorModal.classList.add("hidden");
  }

  function saveSlotModal(event) {
    event.preventDefault();
    if (!state.modal.slotKey) return;

    const day = getCurrentDay();
    const startIdx = TIME_SLOTS.findIndex((s) => s.key === state.modal.slotKey);
    if (startIdx === -1) return;

    const spanCount = Math.max(1, Math.min(4, Number(dom.slotDurationSelect.value) || 1));
    const categoryId = state.modal.selectedCategoryId;
    const note = dom.slotNoteInput.value.trim();
    const mode = state.modal.mode;

    let applied = 0;
    for (let i = 0; i < spanCount; i += 1) {
      const targetSlot = TIME_SLOTS[startIdx + i];
      if (!targetSlot) break;
      if (!day.timetable[targetSlot.key]) {
        day.timetable[targetSlot.key] = {};
      }
      day.timetable[targetSlot.key][mode] = { categoryId, note };
      applied += 1;
    }

    saveStorage();
    closeSlotModal();
    renderDashboard();
    renderTimetableSection();
    showToast(`${applied * 30}분 ${mode === "plan" ? "계획" : "실제 시간"}을 저장했습니다.`);
  }

  function clearSingleSlot(slotKey, mode) {
    const day = getCurrentDay();
    const entry = day.timetable[slotKey];
    if (!entry || !entry[mode]) return;
    delete entry[mode];
    if (!entry.plan && !entry.actual) {
      delete day.timetable[slotKey];
    }
    saveStorage();
    renderDashboard();
    renderTimetableSection();
  }

  function copyPlanToActual() {
    const day = getCurrentDay();
    const planKeys = Object.keys(day.timetable).filter((k) => day.timetable[k] && day.timetable[k].plan);
    if (planKeys.length === 0) {
      showToast("복사할 계획(Plan) 시간표가 아직 없습니다.");
      return;
    }

    const hasExistingActual = Object.keys(day.timetable).some((k) => day.timetable[k] && day.timetable[k].actual);
    if (hasExistingActual && !global.confirm("이미 기록된 실제 시간표(Actual)가 있습니다. 계획 내용으로 덮어쓸까요?")) {
      return;
    }

    TIME_SLOTS.forEach((slot) => {
      const entry = day.timetable[slot.key];
      if (!entry) return;
      if (entry.plan) {
        entry.actual = {
          categoryId: entry.plan.categoryId,
          note: entry.plan.note || ""
        };
      } else if (entry.actual) {
        delete entry.actual;
      }
      if (!entry.plan && !entry.actual) {
        delete day.timetable[slot.key];
      }
    });

    saveStorage();
    renderDashboard();
    renderTimetableSection();
    showToast("계획 시간표를 실제 시간표로 복사했습니다.");
  }

  function clearTimetable() {
    const day = getCurrentDay();
    if (Object.keys(day.timetable).length === 0) {
      showToast("초기화할 시간표 기록이 없습니다.");
      return;
    }
    if (!global.confirm("오늘의 계획 및 실제 시간표를 모두 비우시겠습니까?")) {
      return;
    }
    day.timetable = {};
    saveStorage();
    renderDashboard();
    renderTimetableSection();
    showToast("오늘의 시간표를 초기화했습니다.");
  }

  /* =========================
   * 데일리 체크인 & 회고
   * ========================= */
  function renderReflectionSection() {
    const day = getCurrentDay();
    const { answers, submittedAt } = day.reflection;

    if (submittedAt) {
      dom.reflectionStatusBadge.className = "stat-badge tone-success";
      dom.reflectionStatusBadge.textContent = "✅ 회고 제출 완료";
    } else {
      dom.reflectionStatusBadge.className = "stat-badge tone-neutral";
      dom.reflectionStatusBadge.textContent = "📝 작성 전";
    }

    // 질문 폼 렌더링
    dom.reflectionQuestionsContainer.innerHTML = Q.REFLECTION_QUESTIONS.map((q) => {
      const savedVal = answers[q.id] || "";
      const reqMark = q.required ? `<span class="question-required">* 필수</span>` : `<span class="question-required">선택</span>`;

      let inputHtml = "";
      if (q.type === "choice" && Array.isArray(q.options)) {
        inputHtml = `
          <div class="choice-group">
            ${q.options
              .map(
                (opt) => `
                  <label class="choice-option">
                    <input type="radio" name="q_${escapeHtml(q.id)}" value="${escapeHtml(opt.value)}" ${savedVal === opt.value ? "checked" : ""} />
                    <span>${escapeHtml(opt.label)}</span>
                  </label>
                `
              )
              .join("")}
          </div>
        `;
      } else {
        inputHtml = `
          <textarea
            class="textarea-control"
            rows="3"
            data-question-id="${escapeHtml(q.id)}"
            placeholder="${escapeHtml(q.placeholder || "")}"
          >${escapeHtml(savedVal)}</textarea>
        `;
      }

      return `
        <div class="question-card">
          <div class="question-meta">
            <span class="question-cat">${q.order}. ${escapeHtml(q.category)}</span>
            ${reqMark}
          </div>
          <p class="question-title">${escapeHtml(q.title)}</p>
          <p class="question-hint">${escapeHtml(q.hint || "")}</p>
          ${inputHtml}
        </div>
      `;
    }).join("");

    // 요약 카드 vs 편집 폼 토글
    if (submittedAt && !state.editingReflection) {
      dom.reflectionForm.classList.add("hidden");
      dom.reflectionSummaryCard.classList.remove("hidden");

      const savedDate = new Date(submittedAt);
      const timeText = Number.isNaN(savedDate.getTime())
        ? ""
        : `${String(savedDate.getHours()).padStart(2, "0")}:${String(savedDate.getMinutes()).padStart(2, "0")} 저장`;
      dom.reflectionSummaryTitle.textContent = `${formatKoreanDate(state.selectedDate)} 회고 요약`;
      dom.reflectionSavedAt.textContent = timeText;

      dom.reflectionSummaryAnswers.innerHTML = Q.REFLECTION_QUESTIONS.map((q) => {
        const rawAns = answers[q.id] || "";
        let displayAns = rawAns;
        if (q.type === "choice" && Array.isArray(q.options)) {
          const found = q.options.find((o) => o.value === rawAns);
          displayAns = found ? found.label : "";
        }
        return `
          <div class="summary-answer-item">
            <div class="summary-answer-q">${q.order}. ${escapeHtml(q.title)}</div>
            <div class="summary-answer-a">${displayAns ? escapeHtml(displayAns) : "<span style='color:#94a3b8;'>작성된 답변 없음</span>"}</div>
          </div>
        `;
      }).join("");
    } else {
      dom.reflectionSummaryCard.classList.add("hidden");
      dom.reflectionForm.classList.remove("hidden");
    }
  }

  function syncDraftReflectionAnswers() {
    const day = getCurrentDay();
    Q.REFLECTION_QUESTIONS.forEach((q) => {
      if (q.type === "choice") {
        const checked = dom.reflectionQuestionsContainer.querySelector(`input[name="q_${q.id}"]:checked`);
        day.reflection.answers[q.id] = checked ? checked.value : "";
      } else {
        const textarea = dom.reflectionQuestionsContainer.querySelector(`textarea[data-question-id="${q.id}"]`);
        day.reflection.answers[q.id] = textarea ? textarea.value : "";
      }
    });
    saveStorage();
  }

  function handleReflectionSubmit(event) {
    event.preventDefault();
    syncDraftReflectionAnswers();
    const day = getCurrentDay();

    for (const q of Q.REFLECTION_QUESTIONS) {
      const val = (day.reflection.answers[q.id] || "").trim();
      if (q.required && !val) {
        showToast(`필수 질문을 작성해 주세요: ${q.category}`);
        const el = dom.reflectionQuestionsContainer.querySelector(`[data-question-id="${q.id}"]`);
        if (el) el.focus();
        return;
      }
    }

    day.reflection.submittedAt = new Date().toISOString();
    state.editingReflection = false;
    saveStorage();
    renderReflectionSection();
    showToast("오늘의 회고가 저장되고 요약에 반영되었습니다.");
  }

  function handleResetReflection() {
    const day = getCurrentDay();
    day.reflection = { answers: {}, submittedAt: null };
    state.editingReflection = true;
    saveStorage();
    renderReflectionSection();
    showToast("회고 입력을 초기화했습니다.");
  }

  /* =========================
   * 이벤트 바인딩
   * ========================= */
  function bindEvents() {
    // 날짜 이동
    dom.btnPrevDay.addEventListener("click", () => selectDate(shiftDate(state.selectedDate, -1)));
    dom.btnNextDay.addEventListener("click", () => selectDate(shiftDate(state.selectedDate, 1)));
    dom.btnToday.addEventListener("click", () => selectDate(formatLocalDate(new Date())));
    dom.datePicker.addEventListener("change", (e) => {
      if (e.target.value) selectDate(e.target.value);
    });

    // 7일 차트 클릭 이동
    dom.weeklyTrendChart.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-jump-date]");
      if (btn) selectDate(btn.dataset.jumpDate);
    });

    // 할 일 추가 및 필터
    dom.todoForm.addEventListener("submit", handleAddTodo);
    dom.btnFocusTodoInput.addEventListener("click", () => dom.todoTitleInput.focus());

    dom.priorityFilterBar.addEventListener("click", (e) => {
      const tab = e.target.closest(".filter-tab");
      if (!tab) return;
      state.priorityFilter = tab.dataset.filter;
      renderTodoSection();
    });

    // 할 일 목록 위임 이벤트
    dom.todoList.addEventListener("click", (e) => {
      const itemEl = e.target.closest(".todo-item");
      if (!itemEl) return;
      const todoId = itemEl.dataset.todoId;

      const actionEl = e.target.closest("[data-action]");
      if (!actionEl) return;
      const action = actionEl.dataset.action;

      if (action === "toggle-todo") {
        toggleTodoComplete(todoId);
      } else if (action === "edit-todo") {
        state.editingTodoId = todoId;
        renderTodoSection();
      } else if (action === "cancel-edit") {
        state.editingTodoId = null;
        renderTodoSection();
      } else if (action === "delete-todo") {
        deleteTodo(todoId);
      }
    });

    dom.todoList.addEventListener("submit", (e) => {
      const formEl = e.target.closest("[data-edit-form]");
      if (!formEl) return;
      e.preventDefault();
      saveInlineTodoEdit(formEl.dataset.editForm, formEl);
    });

    initTodoDragAndDrop();

    // 시간표 이벤트
    dom.btnCopyPlanToActual.addEventListener("click", copyPlanToActual);
    dom.btnClearTimetable.addEventListener("click", clearTimetable);
    dom.btnQuickStartTimetable.addEventListener("click", () => openSlotModal("09:00", "plan"));

    dom.timetableRangeTabs.addEventListener("click", (e) => {
      const btn = e.target.closest(".segment-btn");
      if (!btn) return;
      state.timetableRange = btn.dataset.range;
      renderTimetableSection();
    });

    dom.timetableRows.addEventListener("click", (e) => {
      const clearBtn = e.target.closest("[data-clear-slot]");
      if (clearBtn) {
        e.stopPropagation();
        clearSingleSlot(clearBtn.dataset.clearSlot, clearBtn.dataset.clearMode);
        showToast("시간표 칸을 비웠습니다.");
        return;
      }

      const slotBtn = e.target.closest(".slot-btn");
      if (!slotBtn) return;
      openSlotModal(slotBtn.dataset.slotKey, slotBtn.dataset.slotMode);
    });

    // 슬롯 모달 이벤트
    dom.btnCloseSlotModal.addEventListener("click", closeSlotModal);
    dom.btnCancelSlotModal.addEventListener("click", closeSlotModal);
    dom.slotEditorModal.addEventListener("click", (e) => {
      if (e.target === dom.slotEditorModal) closeSlotModal();
    });

    dom.slotCategoryGrid.addEventListener("click", (e) => {
      const catBtn = e.target.closest("[data-cat-id]");
      if (!catBtn) return;
      state.modal.selectedCategoryId = catBtn.dataset.catId;
      renderModalCategoryGrid();
    });

    dom.slotTodoSuggestions.addEventListener("click", (e) => {
      const chip = e.target.closest("[data-suggest-cat]");
      if (!chip) return;
      state.modal.selectedCategoryId = chip.dataset.suggestCat;
      dom.slotNoteInput.value = chip.dataset.suggestNote || "";
      renderModalCategoryGrid();
    });

    dom.slotEditorForm.addEventListener("submit", saveSlotModal);
    dom.btnDeleteSlot.addEventListener("click", () => {
      if (!state.modal.slotKey) return;
      clearSingleSlot(state.modal.slotKey, state.modal.mode);
      closeSlotModal();
      showToast("선택한 시간 칸을 삭제했습니다.");
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && state.modal.isOpen) {
        closeSlotModal();
      }
    });

    // 회고 이벤트
    dom.reflectionQuestionsContainer.addEventListener("input", syncDraftReflectionAnswers);
    dom.reflectionQuestionsContainer.addEventListener("change", syncDraftReflectionAnswers);
    dom.reflectionForm.addEventListener("submit", handleReflectionSubmit);
    dom.btnResetReflection.addEventListener("click", handleResetReflection);
    dom.btnEditReflection.addEventListener("click", () => {
      state.editingReflection = true;
      renderReflectionSection();
    });
  }

  /* =========================
   * 초기화
   * ========================= */
  function init() {
    cacheDom();
    loadStorage();
    populateStaticSelects();
    bindEvents();

    const day = getCurrentDay();
    state.editingReflection = !day.reflection.submittedAt;
    renderAll();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})(window);
