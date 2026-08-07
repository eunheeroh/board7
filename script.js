// ===== 기본 데이터와 화면 요소 =====
const STORAGE_KEY = "praiseBoardData";
const defaultStudents = [
  { id: "s-001", name: "김민준", points: 12 },
  { id: "s-002", name: "이서윤", points: 18 },
  { id: "s-003", name: "박도윤", points: 9 },
  { id: "s-004", name: "최지우", points: 15 },
  { id: "s-005", name: "정하준", points: 21 },
  { id: "s-006", name: "한예린", points: 14 }
];
const cardColors = ["#cc785c", "#5db8a6", "#e8a55a", "#3d3d3a"];
const studentGrid = document.querySelector("#studentGrid");
const studentCount = document.querySelector("#studentCount");
const sortButtons = document.querySelectorAll(".sort-button");
const storageWarning = document.querySelector("#storageWarning");
const settingsButton = document.querySelector(".settings-button");
const settingsModal = document.querySelector("#settingsModal");
const closeSettingsButton = document.querySelector("#closeSettingsButton");
const singleAddForm = document.querySelector("#singleAddForm");
const studentNameInput = document.querySelector("#studentNameInput");
const batchAddForm = document.querySelector("#batchAddForm");
const batchNamesInput = document.querySelector("#batchNamesInput");
const settingsStudentList = document.querySelector("#settingsStudentList");
const resetPointsButton = document.querySelector("#resetPointsButton");
const exportExcelButton = document.querySelector("#exportExcelButton");
const exportBackupButton = document.querySelector("#exportBackupButton");
const importDataButton = document.querySelector("#importDataButton");
const backupFileInput = document.querySelector("#backupFileInput");
const backupStatus = document.querySelector("#backupStatus");
let currentSort = "points";

// ===== localStorage 저장과 불러오기 =====
function createDefaultData() {
  return {
    version: 1,
    settings: { pointStep: 1, allowNegative: false },
    students: defaultStudents.map((student) => ({ ...student })),
    updatedAt: new Date().toISOString()
  };
}

function checkLocalStorageSupport() {
  try {
    const testKey = `${STORAGE_KEY}-support-test`;
    localStorage.setItem(testKey, "1");
    localStorage.removeItem(testKey);
    return true;
  } catch (error) {
    console.warn("이 브라우저에서는 localStorage를 사용할 수 없습니다.", error);
    return false;
  }
}

let storageSupported = checkLocalStorageSupport();

function updateStorageWarning() {
  storageWarning.hidden = storageSupported;
}

function markStorageUnavailable(error) {
  storageSupported = false;
  updateStorageWarning();
  console.warn("칭찬 포인트 자동 저장을 사용할 수 없습니다.", error);
}

function isValidBoardData(data) {
  if (!data
    || data.version !== 1
    || !data.settings
    || !Number.isFinite(data.settings.pointStep)
    || data.settings.pointStep <= 0
    || typeof data.settings.allowNegative !== "boolean"
    || !Array.isArray(data.students)
    || typeof data.updatedAt !== "string"
    || Number.isNaN(Date.parse(data.updatedAt))) {
    return false;
  }

  const studentIds = new Set();
  return data.students.every((student) => {
    if (!student
      || typeof student.id !== "string"
      || student.id.trim().length === 0
      || typeof student.name !== "string"
      || student.name.trim().length === 0
      || !Number.isFinite(student.points)
      || studentIds.has(student.id)) {
      return false;
    }
    studentIds.add(student.id);
    return true;
  });
}

function saveBoardData(data) {
  data.updatedAt = new Date().toISOString();
  if (!storageSupported) {
    return false;
  }

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch (error) {
    markStorageUnavailable(error);
    return false;
  }
}

function loadBoardData() {
  if (storageSupported) {
    let savedData = null;
    try {
      savedData = localStorage.getItem(STORAGE_KEY);
    } catch (error) {
      markStorageUnavailable(error);
    }

    if (savedData) {
      try {
        const parsedData = JSON.parse(savedData);
        if (isValidBoardData(parsedData)) {
          return parsedData;
        }
        console.warn("저장된 데이터 형식이 올바르지 않아 기본값으로 복구합니다.");
      } catch (error) {
        console.warn("저장된 데이터를 해석하지 못해 기본값으로 복구합니다.", error);
      }
    }
  }

  const initialData = createDefaultData();
  saveBoardData(initialData);
  return initialData;
}

let boardData = loadBoardData();
updateStorageWarning();

// ===== 포인트 증감 애니메이션과 카드 렌더링 =====
function playScoreAnimation(card, direction) {
  const animationClass = direction > 0 ? "score-increase" : "score-decrease";
  clearTimeout(card.animationTimer);
  card.classList.remove("score-increase", "score-decrease");
  void card.offsetWidth;
  card.classList.add(animationClass);
  card.animationTimer = setTimeout(() => card.classList.remove(animationClass), 380);
}

function updateStudentPoints(student, direction) {
  const pointStep = Math.abs(boardData.settings.pointStep) || 1;
  const nextPoints = student.points + (direction * pointStep);
  const adjustedPoints = boardData.settings.allowNegative ? nextPoints : Math.max(0, nextPoints);

  if (adjustedPoints === student.points) {
    return;
  }

  student.points = adjustedPoints;
  saveBoardData(boardData);
  renderBoard(student.id, direction);

  const updatedCard = Array.from(studentGrid.children)
    .find((card) => card.dataset.studentId === student.id);
  const updatedButton = updatedCard?.querySelector(direction > 0 ? ".point-button.plus" : ".point-button.minus");
  updatedButton?.focus({ preventScroll: true });
}

function createStudentCard(student, registrationIndex, isTopStudent) {
  const article = document.createElement("article");
  article.className = "student-card";
  article.dataset.studentId = student.id;
  article.style.setProperty("--card-color", cardColors[registrationIndex % cardColors.length]);

  if (isTopStudent) {
    article.classList.add("top-student");
    const topBadge = document.createElement("span");
    topBadge.className = "top-badge";
    topBadge.textContent = "♛";
    topBadge.setAttribute("aria-label", "포인트 1위");
    topBadge.title = "포인트 1위";
    article.append(topBadge);
  }

  const name = document.createElement("h2");
  name.className = "student-name";
  name.textContent = student.name;

  const pointWrap = document.createElement("div");
  pointWrap.className = "point-wrap";

  const pointValue = document.createElement("strong");
  pointValue.className = "point-value";
  pointValue.textContent = student.points;
  pointValue.setAttribute("aria-label", `${student.points}점`);
  pointValue.setAttribute("aria-live", "polite");
  pointWrap.append(pointValue);

  const controls = document.createElement("div");
  controls.className = "point-controls";

  const minusButton = document.createElement("button");
  minusButton.className = "point-button minus";
  minusButton.type = "button";
  minusButton.textContent = "−";
  minusButton.disabled = !boardData.settings.allowNegative && student.points === 0;
  minusButton.setAttribute("aria-label", `${student.name} 포인트 내리기`);

  const plusButton = document.createElement("button");
  plusButton.className = "point-button plus";
  plusButton.type = "button";
  plusButton.textContent = "+";
  plusButton.setAttribute("aria-label", `${student.name} 포인트 올리기`);

  minusButton.addEventListener("click", () => {
    updateStudentPoints(student, -1);
  });
  plusButton.addEventListener("click", () => {
    updateStudentPoints(student, 1);
  });

  controls.append(minusButton, plusButton);
  article.append(name, pointWrap, controls);
  return article;
}

function getDisplayedStudents() {
  const studentsWithOrder = boardData.students.map((student, registrationIndex) => ({
    student,
    registrationIndex
  }));

  if (currentSort === "points") {
    studentsWithOrder.sort((a, b) =>
      b.student.points - a.student.points || a.registrationIndex - b.registrationIndex
    );
  }

  return studentsWithOrder;
}

function renderBoard(animatedStudentId = null, animationDirection = 0) {
  studentGrid.replaceChildren();
  studentCount.textContent = `학생 ${boardData.students.length}명`;

  if (boardData.students.length === 0) {
    const emptyMessage = document.createElement("p");
    emptyMessage.className = "empty-state";
    emptyMessage.textContent = "설정에서 학생을 등록해주세요";
    studentGrid.append(emptyMessage);
    return;
  }

  const highestPoints = Math.max(...boardData.students.map((student) => student.points));
  getDisplayedStudents().forEach(({ student, registrationIndex }) => {
    const isTopStudent = highestPoints > 0 && student.points === highestPoints;
    const card = createStudentCard(student, registrationIndex, isTopStudent);
    studentGrid.append(card);
    if (student.id === animatedStudentId) {
      playScoreAnimation(card, animationDirection);
    }
  });
}

sortButtons.forEach((button) => {
  button.addEventListener("click", () => {
    currentSort = button.dataset.sort;
    sortButtons.forEach((sortButton) => {
      const isActive = sortButton === button;
      sortButton.classList.toggle("is-active", isActive);
      sortButton.setAttribute("aria-pressed", String(isActive));
    });
    renderBoard();
  });
});

// ===== 설정 화면: 학생 명단 관리 =====
function createStudentId() {
  const highestId = boardData.students.reduce((highest, student) => {
    const match = student.id.match(/^s-(\d+)$/);
    return match ? Math.max(highest, Number(match[1])) : highest;
  }, 0);
  return `s-${String(highestId + 1).padStart(3, "0")}`;
}

function persistAndRender() {
  try {
    saveBoardData(boardData);
  } catch (error) {
    console.warn("학생 명단 변경 사항을 저장하지 못했습니다.", error);
  }
  renderBoard();
  renderSettingsStudentList();
}

function addStudent(name) {
  boardData.students.push({ id: createStudentId(), name, points: 0 });
}

function renderSettingsStudentList() {
  settingsStudentList.replaceChildren();

  if (boardData.students.length === 0) {
    const emptyItem = document.createElement("li");
    emptyItem.className = "student-list-empty";
    emptyItem.textContent = "등록된 학생이 없습니다.";
    settingsStudentList.append(emptyItem);
    return;
  }

  boardData.students.forEach((student) => {
    const listItem = document.createElement("li");
    listItem.className = "student-list-item";

    const nameInput = document.createElement("input");
    nameInput.className = "settings-input";
    nameInput.type = "text";
    nameInput.maxLength = 30;
    nameInput.value = student.name;
    nameInput.setAttribute("aria-label", `${student.name} 이름 수정`);
    nameInput.addEventListener("input", () => nameInput.setCustomValidity(""));

    const saveNameButton = document.createElement("button");
    saveNameButton.className = "action-button secondary";
    saveNameButton.type = "button";
    saveNameButton.textContent = "저장";
    saveNameButton.addEventListener("click", () => {
      const nextName = nameInput.value.trim();
      if (!nextName) {
        nameInput.setCustomValidity("학생 이름을 입력해주세요.");
        nameInput.reportValidity();
        return;
      }
      student.name = nextName;
      persistAndRender();
    });

    const deleteButton = document.createElement("button");
    deleteButton.className = "action-button danger";
    deleteButton.type = "button";
    deleteButton.textContent = "삭제";
    deleteButton.addEventListener("click", () => {
      if (!confirm(`${student.name} 학생을 정말 삭제하시겠습니까?`)) {
        return;
      }
      boardData.students = boardData.students.filter((item) => item.id !== student.id);
      persistAndRender();
    });

    listItem.append(nameInput, saveNameButton, deleteButton);
    settingsStudentList.append(listItem);
  });
}

// ===== 설정 모달 열기와 닫기 =====
settingsButton.addEventListener("click", () => {
  renderSettingsStudentList();
  settingsModal.showModal();
});

closeSettingsButton.addEventListener("click", () => settingsModal.close());

settingsModal.addEventListener("click", (event) => {
  if (event.target === settingsModal) {
    settingsModal.close();
  }
});

singleAddForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const name = studentNameInput.value.trim();
  if (!name) {
    return;
  }
  addStudent(name);
  studentNameInput.value = "";
  persistAndRender();
  studentNameInput.focus();
});

batchAddForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const names = batchNamesInput.value
    .split(/\r?\n/)
    .map((name) => name.trim())
    .filter(Boolean);

  if (names.length === 0) {
    return;
  }

  names.forEach(addStudent);
  batchNamesInput.value = "";
  persistAndRender();
});

// ===== 전체 포인트 수동 초기화 =====
resetPointsButton.addEventListener("click", () => {
  if (!confirm("모든 학생의 포인트를 0점으로 초기화하시겠습니까?")) {
    return;
  }
  boardData.students.forEach((student) => {
    student.points = 0;
  });
  persistAndRender();
});

// ===== Excel용 CSV 내보내기와 JSON 백업/복원 =====
function showBackupStatus(message, type = "") {
  backupStatus.textContent = message;
  backupStatus.className = type ? `backup-status ${type}` : "backup-status";
}

function getLocalDateString() {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function downloadBlob(blob, filename) {
  const downloadUrl = URL.createObjectURL(blob);
  const downloadLink = document.createElement("a");
  downloadLink.href = downloadUrl;
  downloadLink.download = filename;
  document.body.append(downloadLink);
  downloadLink.click();
  downloadLink.remove();
  URL.revokeObjectURL(downloadUrl);
}

function escapeCsvCell(value) {
  return `"${String(value).replace(/"/g, '""')}"`;
}

exportExcelButton.addEventListener("click", () => {
  try {
    saveBoardData(boardData);
    const rows = [
      ["등록 순서", "학생 ID", "이름", "포인트"],
      ...boardData.students.map((student, index) => [index + 1, student.id, student.name, student.points])
    ];
    const csvData = rows
      .map((row) => row.map(escapeCsvCell).join(","))
      .join("\r\n");
    const excelBlob = new Blob(["\uFEFF", csvData], { type: "text/csv;charset=utf-8" });
    downloadBlob(excelBlob, `praise-board-${getLocalDateString()}.csv`);
    showBackupStatus("엑셀용 파일을 저장했습니다.", "success");
  } catch (error) {
    console.error("엑셀용 파일을 만들지 못했습니다.", error);
    showBackupStatus("엑셀용 파일을 만들지 못했습니다.", "error");
  }
});

exportBackupButton.addEventListener("click", () => {
  try {
    saveBoardData(boardData);
    const jsonData = JSON.stringify(boardData, null, 2);
    const backupBlob = new Blob([jsonData], { type: "application/json" });
    downloadBlob(backupBlob, `praise-board-backup-${getLocalDateString()}.json`);
    showBackupStatus("백업 파일을 저장했습니다.", "success");
  } catch (error) {
    console.error("백업 파일을 만들지 못했습니다.", error);
    showBackupStatus("백업 파일을 만들지 못했습니다.", "error");
  }
});

importDataButton.addEventListener("click", () => {
  showBackupStatus("");
  backupFileInput.click();
});

backupFileInput.addEventListener("change", () => {
  const selectedFile = backupFileInput.files[0];
  if (!selectedFile) {
    return;
  }

  if (!confirm("현재 데이터를 덮어씁니다. 계속하시겠습니까?")) {
    backupFileInput.value = "";
    showBackupStatus("데이터 불러오기를 취소했습니다.");
    return;
  }

  const reader = new FileReader();
  reader.addEventListener("load", () => {
    try {
      const importedData = JSON.parse(reader.result);
      if (!isValidBoardData(importedData)) {
        throw new Error("Invalid backup data structure");
      }

      boardData = {
        version: 1,
        settings: {
          pointStep: importedData.settings.pointStep,
          allowNegative: importedData.settings.allowNegative
        },
        students: importedData.students.map((student) => ({
          id: student.id,
          name: student.name.trim(),
          points: student.points
        })),
        updatedAt: importedData.updatedAt
      };
      persistAndRender();
      showBackupStatus("데이터를 성공적으로 복원했습니다.", "success");
    } catch (error) {
      console.error("백업 파일을 불러오지 못했습니다.", error);
      showBackupStatus("백업 파일 형식이 올바르지 않습니다. 기존 데이터는 변경되지 않았습니다.", "error");
    } finally {
      backupFileInput.value = "";
    }
  });
  reader.addEventListener("error", () => {
    backupFileInput.value = "";
    showBackupStatus("백업 파일을 읽지 못했습니다. 기존 데이터는 변경되지 않았습니다.", "error");
  });
  reader.readAsText(selectedFile);
});

renderBoard();
