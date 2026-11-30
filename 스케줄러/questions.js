/**
 * questions.js
 * 데일리 스터디 플래너의 기준 데이터(과목/활동 카테고리, 우선순위 등급,
 * 성취 배지 기준, 시간대 슬롯 생성기, 데일리 체크인/회고 질문)를 정의합니다.
 */
(function (global) {
  "use strict";

  /** 과목 및 활동 카테고리 목록 */
  const SUBJECT_CATEGORIES = [
    { id: "korean", label: "국어", color: "#e11d48", bg: "#fff1f2", border: "#fecdd3" },
    { id: "english", label: "영어", color: "#2563eb", bg: "#eff6ff", border: "#bfdbfe" },
    { id: "math", label: "수학", color: "#4f46e5", bg: "#eef2ff", border: "#c7d2fe" },
    { id: "science", label: "과학", color: "#059669", bg: "#ecfdf5", border: "#a7f3d0" },
    { id: "social", label: "사회/역사", color: "#d97706", bg: "#fffbeb", border: "#fde68a" },
    { id: "class", label: "수업/학원", color: "#7c3aed", bg: "#f5f3ff", border: "#ddd6fe" },
    { id: "rest", label: "휴식/식사", color: "#0d9488", bg: "#f0fdfa", border: "#99f6e4" },
    { id: "sleep_move", label: "수면/이동", color: "#64748b", bg: "#f8fafc", border: "#cbd5e1" },
    { id: "etc", label: "기타", color: "#475569", bg: "#f1f5f9", border: "#cbd5e1" }
  ];

  /** 우선순위 등급 정의 */
  const PRIORITY_LEVELS = [
    {
      value: 1,
      label: "1순위",
      title: "긴급·중요",
      description: "오늘 반드시 끝내야 하는 핵심 학습",
      color: "#dc2626",
      bg: "#fef2f2",
      border: "#fecaca"
    },
    {
      value: 2,
      label: "2순위",
      title: "보통",
      description: "계획대로 꾸준히 진행할 주요 과제",
      color: "#d97706",
      bg: "#fffbeb",
      border: "#fde68a"
    },
    {
      value: 3,
      label: "3순위",
      title: "여유",
      description: "시간이 남을 때 보충하거나 가볍게 할 일",
      color: "#0284c7",
      bg: "#f0f9ff",
      border: "#bae6fd"
    }
  ];

  /** 성취도 배지 기준 */
  const ACHIEVEMENT_BADGES = [
    { minRate: 100, id: "complete", label: "100% 완주", icon: "🏆", tone: "success", message: "오늘 세운 모든 할 일을 완벽히 해냈어요!" },
    { minRate: 75, id: "goal", label: "목표 달성", icon: "🎯", tone: "primary", message: "목표 달성! 마무리까지 멋지게 달려봐요." },
    { minRate: 40, id: "cruising", label: "순항 중", icon: "🚀", tone: "info", message: "좋은 리듬으로 계획을 잘 지키고 있어요." },
    { minRate: 1, id: "starting", label: "시작 단계", icon: "🌱", tone: "warning", message: "첫 걸음을 뗐어요. 하나씩 완료해 보세요!" },
    { minRate: 0, id: "ready", label: "준비 중", icon: "📝", tone: "neutral", message: "오늘의 할 일을 체크하며 성취감을 쌓아보세요." }
  ];

  /** 하루 마무리 성취 점검 및 회고 질문 목록 */
  const REFLECTION_QUESTIONS = [
    {
      id: "best_kept_plan",
      order: 1,
      type: "textarea",
      category: "성취 점검",
      title: "오늘 가장 잘 지킨 계획은 무엇인가요?",
      hint: "스스로 칭찬해 주고 싶은 학습 습관이나 끝까지 해낸 과제를 적어보세요.",
      placeholder: "예: 수학 기출문제 2회분을 정해진 90분 안에 집중해서 풀고 오답까지 정리했다.",
      required: true
    },
    {
      id: "time_gap_reason",
      order: 2,
      type: "textarea",
      category: "시간 분석",
      title: "계획과 실제 시간이 가장 달랐던 이유는 무엇인가요?",
      hint: "집중 방해 요소, 예상보다 오래 걸린 이유, 또는 계획을 조정한 계기를 돌아보세요.",
      placeholder: "예: 영어 독해 지문 난이도가 높아서 예상보다 30분 더 걸렸고, 저녁 휴식 후 집중이 조금 떨어졌다.",
      required: false
    },
    {
      id: "focus_level",
      order: 3,
      type: "choice",
      category: "컨디션·집중도",
      title: "오늘 전반적인 학습 집중도와 시간 활용 만족도는 어땠나요?",
      hint: "가장 가까운 상태를 하나 선택해 주세요.",
      options: [
        { value: "5", label: "5점 · 최상 (완전 몰입)" },
        { value: "4", label: "4점 · 좋음 (계획 대부분 유지)" },
        { value: "3", label: "3점 · 보통 (무난하게 진행)" },
        { value: "2", label: "2점 · 아쉬움 (집중이 자주 흐트러짐)" },
        { value: "1", label: "1점 · 재정비 필요 (컨디션/계획 조정 필요)" }
      ],
      required: false
    },
    {
      id: "tomorrow_first_priority",
      order: 4,
      type: "textarea",
      category: "내일 연결",
      title: "내일 가장 먼저 실행할 1순위 계획은 무엇인가요?",
      hint: "내일 책상에 앉자마자 바로 시작할 구체적인 행동을 한 줄로 정해 보세요.",
      placeholder: "예: 등교 전/오전 첫 시간에 영단어 Day 15 암기 및 어제 틀린 수학 3문제 다시 풀기.",
      required: true
    }
  ];

  /**
   * 00:00 ~ 24:00 범위에서 지정한 간격(분)의 시간대 슬롯 배열을 생성합니다.
   * @param {number} startHour 시작 시 (기본 6)
   * @param {number} endHour 종료 시 (기본 24)
   * @param {number} stepMinutes 슬롯 단위 분 (기본 30)
   * @returns {Array<{key: string, startLabel: string, endLabel: string, rangeLabel: string, hour: number, minute: number, isHourStart: boolean}>}
   */
  function generateTimeSlots(startHour = 6, endHour = 24, stepMinutes = 30) {
    const slots = [];
    const totalStart = startHour * 60;
    const totalEnd = endHour * 60;

    for (let minutes = totalStart; minutes < totalEnd; minutes += stepMinutes) {
      const nextMinutes = Math.min(minutes + stepMinutes, totalEnd);
      const startLabel = formatMinutesToHHMM(minutes);
      const endLabel = formatMinutesToHHMM(nextMinutes);
      const hour = Math.floor(minutes / 60);
      const minute = minutes % 60;

      slots.push({
        key: startLabel,
        startLabel,
        endLabel,
        rangeLabel: `${startLabel} - ${endLabel}`,
        hour,
        minute,
        stepMinutes,
        isHourStart: minute === 0
      });
    }
    return slots;
  }

  function formatMinutesToHHMM(totalMinutes) {
    const h = Math.floor(totalMinutes / 60);
    const m = totalMinutes % 60;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  }

  function getCategoryById(id) {
    return SUBJECT_CATEGORIES.find((cat) => cat.id === id) || SUBJECT_CATEGORIES[SUBJECT_CATEGORIES.length - 1];
  }

  function getPriorityByValue(val) {
    const num = Number(val);
    return PRIORITY_LEVELS.find((p) => p.value === num) || PRIORITY_LEVELS[1];
  }

  function getAchievementBadge(rate, totalTodos) {
    if (!totalTodos || totalTodos <= 0) {
      return ACHIEVEMENT_BADGES[ACHIEVEMENT_BADGES.length - 1];
    }
    const safeRate = Math.max(0, Math.min(100, Math.round(rate)));
    return (
      ACHIEVEMENT_BADGES.find((badge) => safeRate >= badge.minRate) ||
      ACHIEVEMENT_BADGES[ACHIEVEMENT_BADGES.length - 1]
    );
  }

  global.PlannerQuestions = {
    SUBJECT_CATEGORIES,
    PRIORITY_LEVELS,
    ACHIEVEMENT_BADGES,
    REFLECTION_QUESTIONS,
    generateTimeSlots,
    getCategoryById,
    getPriorityByValue,
    getAchievementBadge
  };
})(window);
