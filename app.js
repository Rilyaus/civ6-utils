// 문명6 전문 지구 목록 (열 정의)
const DISTRICTS = [
  { id: "campus", name: "캠퍼스" },
  { id: "holy_site", name: "성소" },
  { id: "commercial", name: "상업 중심지" },
  { id: "encampment", name: "주둔지" },
  { id: "theater", name: "극장가" },
  { id: "industrial", name: "산업구역" },
  { id: "government", name: "정부청사" },
  { id: "diplomatic", name: "외교지구" },
  { id: "harbor", name: "항만" },
  { id: "entertainment", name: "유흥단지" },
  { id: "water_park", name: "워터파크" },
  { id: "aerodrome", name: "비행장" },
  { id: "preserve", name: "보존" },
];

// 셀 상태: 0=없음, 1=건설중, 2=완료
const CELL_NONE = 0;
const CELL_BUILDING = 1;
const CELL_DONE = 2;

// 해금한 전문지구 종류 수 (A) — 체크된 종류 개수
function unlockedCount() {
  return DISTRICTS.filter((d) => state.progress.unlocked[d.id]).length;
}

// 종류별 집계
function typeBuilt(districtId) {
  return state.cities.filter((c) => c.districts[districtId] === CELL_DONE).length;
}
function typeBuilding(districtId) {
  return state.cities.filter((c) => c.districts[districtId] === CELL_BUILDING).length;
}

// 제국 전체: B = 완성 수, P = 건설중 수
function totalBuilt() {
  return state.cities.reduce(
    (b, c) => b + DISTRICTS.filter((d) => c.districts[d.id] === CELL_DONE).length, 0);
}
function totalBuilding() {
  return state.cities.reduce(
    (p, c) => p + DISTRICTS.filter((d) => c.districts[d.id] === CELL_BUILDING).length, 0);
}

// 할인 가능 여부 (종류 무관, 전역): C < B/A
//   C = 건설중 총수(P) · B = 완료 총수 · A = 해금 종류 수
function discountActive() {
  const A = unlockedCount();
  if (A <= 0) return false; // 해금 종류(A)가 없으면 B/A를 계산할 수 없음
  return totalBuilding() < totalBuilt() / A;
}

const STORAGE_KEY = "civ6-districts";

// 상태: { cities: [ { id, name, districts: { campus: true, ... } } ] }
let state = load();

function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      // 이전 버전 호환
      if (!parsed.cities) parsed.cities = [];
      if (!parsed.progress) parsed.progress = {};
      if (!parsed.progress.unlocked) parsed.progress.unlocked = {};
      // 이전 버전(boolean 셀) → 3단계 숫자 상태로 변환
      parsed.cities.forEach((c) => {
        DISTRICTS.forEach((d) => {
          const v = c.districts[d.id];
          if (v === true) c.districts[d.id] = CELL_DONE;
          else if (v === false || v === undefined) c.districts[d.id] = CELL_NONE;
        });
      });
      return parsed;
    }
  } catch (e) {
    console.warn("저장된 데이터를 읽지 못했습니다.", e);
  }
  return { cities: [], progress: { unlocked: {} } };
}

function save() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

// 같은 ms에 여러 도시를 추가해도 충돌하지 않는 고유 ID
function newId() {
  return Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8);
}

function addCity(name) {
  const districts = {};
  DISTRICTS.forEach((d) => (districts[d.id] = CELL_NONE));
  state.cities.push({ id: newId(), name, districts });
  save();
  render();
}

function removeCity(cityId) {
  state.cities = state.cities.filter((c) => c.id !== cityId);
  save();
  render();
}

// 클릭 시 상태 순환: 없음 → 건설중 → 완료 → 없음
function cycleDistrict(cityId, districtId) {
  const city = state.cities.find((c) => c.id === cityId);
  if (!city) return;
  city.districts[districtId] = ((city.districts[districtId] || 0) + 1) % 3;
  save();
  render();
}

function render() {
  const thead = document.querySelector("#matrix thead");
  const tbody = document.querySelector("#matrix tbody");
  const tfoot = document.querySelector("#matrix tfoot");
  const table = document.getElementById("matrix");
  const emptyMsg = document.getElementById("empty-msg");

  if (state.cities.length === 0) {
    table.style.display = "none";
    emptyMsg.style.display = "block";
    return;
  }
  table.style.display = "";
  emptyMsg.style.display = "none";

  // 헤더
  thead.innerHTML = "";
  const headRow = document.createElement("tr");
  headRow.appendChild(th("도시", "city-col"));
  DISTRICTS.forEach((d) => headRow.appendChild(th(d.name, "dist")));
  headRow.appendChild(th(""));
  thead.appendChild(headRow);

  // 본문
  tbody.innerHTML = "";
  state.cities.forEach((city) => {
    const row = document.createElement("tr");

    const nameCell = document.createElement("td");
    nameCell.className = "city-col";
    nameCell.textContent = city.name;
    row.appendChild(nameCell);

    DISTRICTS.forEach((d) => {
      const st = city.districts[d.id] || CELL_NONE;
      const cell = document.createElement("td");
      cell.className =
        "cell dist" + (st === CELL_DONE ? " done" : st === CELL_BUILDING ? " building" : "");
      cell.textContent = st === CELL_DONE ? "✓" : st === CELL_BUILDING ? "◐" : "·";
      cell.title = `${city.name} · ${d.name} (클릭: 없음→건설중→완료)`;
      cell.addEventListener("click", () => cycleDistrict(city.id, d.id));
      row.appendChild(cell);
    });

    const delCell = document.createElement("td");
    const delBtn = document.createElement("button");
    delBtn.className = "del-btn";
    delBtn.textContent = "×";
    delBtn.title = "도시 삭제";
    delBtn.addEventListener("click", () => {
      if (confirm(`'${city.name}' 도시를 삭제할까요?`)) removeCity(city.id);
    });
    delCell.appendChild(delBtn);
    row.appendChild(delCell);

    tbody.appendChild(row);
  });

  tfoot.innerHTML = "";

  // 완료 수 (B) — 종류별
  tfoot.appendChild(footTr("완료", (d) => cellText(String(typeBuilt(d.id)), "total-cell")));

  // 건설중 수 (P) — 종류별
  //tfoot.appendChild(footTr("건설중", (d) => cellText(String(typeBuilding(d.id)), "building-cell")));

  renderSummary();
}

// tfoot 한 행 생성: 라벨 + 각 지구 셀(cellFn) + 빈 끝칸
function footTr(label, cellFn) {
  const row = document.createElement("tr");
  const labelCell = document.createElement("td");
  labelCell.className = "city-col total-label";
  labelCell.textContent = label;
  row.appendChild(labelCell);
  DISTRICTS.forEach((d) => {
    const c = cellFn(d);
    c.classList.add("dist");
    row.appendChild(c);
  });
  row.appendChild(document.createElement("td"));
  return row;
}

function cellText(text, cls) {
  const td = document.createElement("td");
  td.className = cls;
  td.textContent = text;
  return td;
}

function renderSummary() {
  const el = document.getElementById("discount-summary");
  if (!el) return;
  const A = unlockedCount();
  const B = totalBuilt();
  const P = totalBuilding();
  if (A <= 0) {
    el.className = "discount-summary";
    el.textContent = "위에서 해금한 전문지구를 체크하면 할인 가능 여부가 계산됩니다.";
    return;
  }
  const threshold = B / A;
  if (discountActive()) {
    el.className = "discount-summary active";
    el.textContent = `할인 가능 ✓  — 건설중 C=${P} < 완료/해금 B/A = ${B}/${A} = ${threshold.toFixed(2)}`;
  } else {
    el.className = "discount-summary";
    el.textContent = `할인 불가  — 건설중 C=${P} ≥ B/A = ${B}/${A} = ${threshold.toFixed(2)}`;
  }
}

function th(text, cls) {
  const el = document.createElement("th");
  el.textContent = text;
  if (cls) el.className = cls;
  return el;
}

document.getElementById("add-city-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const input = document.getElementById("city-name");
  const name = input.value.trim();
  if (!name) return;
  addCity(name);
  input.value = "";
  input.focus();
});

// 해금 전문지구 체크박스 렌더 (체크 = 해금 → A에 반영)
function renderUnlockedChecks() {
  const wrap = document.getElementById("unlocked-checks");
  wrap.innerHTML = "";
  DISTRICTS.forEach((d) => {
    const label = document.createElement("label");
    label.className = "unlock-item";
    const cb = document.createElement("input");
    cb.type = "checkbox";
    cb.checked = !!state.progress.unlocked[d.id];
    cb.addEventListener("change", () => {
      state.progress.unlocked[d.id] = cb.checked;
      save();
      render();
    });
    label.appendChild(cb);
    label.appendChild(document.createTextNode(" " + d.name));
    wrap.appendChild(label);
  });
}

renderUnlockedChecks();
render();
