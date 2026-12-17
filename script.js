const timers = [];
const subTimers = [];
let nextId = 1;
let nextSubId = 1;

const timerGrid = document.getElementById("timerGrid");
const subTimerArea = document.getElementById("subTimerArea");

// 時間のフォーマット (MM:SS.cc)
function formatTime(ms) {
  const totalCs = Math.max(0, Math.floor(ms / 10));
  const cs = totalCs % 100;
  const totalSec = Math.floor(totalCs / 100);
  const sec = totalSec % 60;
  const min = Math.floor(totalSec / 60);
  return (
    String(min).padStart(2, "0") +
    ":" +
    String(sec).padStart(2, "0") +
    "." +
    String(cs).padStart(2, "0")
  );
}

// 現在の経過時間を取得 (performance.nowベースでズレ防止)
function getElapsed(t) {
  return t.running ? t.accumulated + (performance.now() - t.startTime) : t.accumulated;
}

function getCurrentLapElapsed(t) {
  return Math.max(0, getElapsed(t) - t.lastSplitMs);
}

// メインタイマーの作成
function createTimer(name = "") {
  const t = {
    id: nextId++,
    name: name || "NAME",
    running: false,
    startTime: 0,
    accumulated: 0,
    lastSplitMs: 0,
    lastLapMs: 0,
    setCount: 1,
    lapInSet: 0,
    totalLaps: 0,
    logs: [], // { type: 'LAP'|'SET', set, lap, total, splitMs, lapMs }
  };
  timers.push(t);
  renderMainTimers();
}

// スタート / ストップ
function toggleTimer(t) {
  if (!t.running) {
    t.running = true;
    t.startTime = performance.now();
  } else {
    t.accumulated += performance.now() - t.startTime;
    t.running = false;
  }
  renderMainTimers();
}

// リセット
function resetTimer(t) {
  t.running = false;
  t.startTime = 0;
  t.accumulated = 0;
  t.lastSplitMs = 0;
  t.lastLapMs = 0;
  t.setCount = 1;
  t.lapInSet = 0;
  t.totalLaps = 0;
  t.logs = [];
  renderMainTimers();
}

// ラップ計測
function recordLap(t, isSetLap = false) {
  const split = getElapsed(t);
  const lap = split - t.lastSplitMs;
  t.lastSplitMs = split;
  t.lastLapMs = lap;
  t.totalLaps += 1;

  if (isSetLap) {
    t.setCount += 1;
    t.lapInSet = 0;
  } else {
    t.lapInSet += 1;
  }

  t.logs.push({
    type: isSetLap ? "SET LAP" : "LAP",
    set: t.setCount,
    lap: t.lapInSet,
    total: t.totalLaps,
    splitMs: split,
    lapMs: lap,
  });

  renderMainTimers();
  renderSubTimers();
}

// 「追加」ボタン：現在のタイムを引き継いでサブタイマーを生成
function spawnSubTimer(parent) {
  const currentElapsed = getElapsed(parent);
  const sub = {
    id: nextSubId++,
    parentId: parent.id,
    name: parent.name,
    running: parent.running,
    startTime: performance.now(),
    accumulated: currentElapsed,
    lastSplitMs: parent.lastSplitMs,
    lastLapMs: parent.lastLapMs,
    setCount: parent.setCount,
    lapInSet: parent.lapInSet,
    totalLaps: parent.totalLaps,
    logs: [...parent.logs],
  };
  subTimers.push(sub);
  renderSubTimers();
}

// メインタイマー描画
function renderMainTimers() {
  timerGrid.innerHTML = "";
  timers.forEach((t) => {
    const group = document.createElement("div");
    group.className = "timer-group";
    group.dataset.timerId = t.id;

    const card = document.createElement("div");
    card.className = "timer-card";

    const splitNow = getElapsed(t);
    const lapNow = getCurrentLapElapsed(t);

    card.innerHTML = `
      <div class="left-col">
        <div class="name-row">
          <input class="name-input" type="text" value="${t.name}" data-id="${t.id}" />
          ${t.running ? `<button class="btn-stop-top" data-action="stop" data-id="${t.id}">STOP</button>` : ""}
        </div>
        <div class="last-times">
          <div class="last-split">${formatTime(t.lastSplitMs)}</div>
          <div class="last-lap">${formatTime(t.lastLapMs)}</div>
        </div>
        <div class="set-info">
          ${t.setCount}セット目<br/>
          ${t.lapInSet + 1}ラップ目<br/>
          総 ${t.totalLaps} ラップ
        </div>
        ${t.running ? `<button class="btn-add-sub" data-action="spawn" data-id="${t.id}">追加</button>` : ""}
      </div>

      <div class="dial-col">
        <div class="dial ${t.running ? "running" : ""}" id="dial-${t.id}">
          <div class="dial-split" id="split-${t.id}">${formatTime(splitNow)}</div>
          <div class="dial-lap" id="lap-${t.id}">${formatTime(lapNow)}</div>
        </div>
        <span class="dial-total-count">${t.totalLaps}</span>
      </div>

      <div class="right-col">
        ${
          t.running
            ? `
              <button class="ctrl-btn set-lap-btn" data-action="setlap" data-id="${t.id}">SET<br/>LAP</button>
              <button class="ctrl-btn lap-btn" data-action="lap" data-id="${t.id}">LAP</button>
            `
            : `
              <button class="ctrl-btn" data-action="start" data-id="${t.id}">START</button>
              <button class="ctrl-btn" data-action="reset" data-id="${t.id}">RESET</button>
            `
        }
      </div>
    `;
    const subList = document.createElement("div");
    subList.className = "timer-sublist";
    group.append(card, subList);
    timerGrid.appendChild(group);
  });
  renderSubTimers();
}

// 追加タイマーを元のタイマーのカード直下に描画
function renderSubTimers() {
  timerGrid.querySelectorAll(".timer-sublist").forEach((list) => {
    list.innerHTML = "";
  });

  subTimers.forEach((s) => {
    const subList = timerGrid.querySelector(
      `.timer-group[data-timer-id="${s.parentId}"] .timer-sublist`
    );
    if (!subList) return;

    const pill = document.createElement("div");
    pill.className = "sub-pill";
    pill.innerHTML = `
      <input class="sub-name" type="text" value="${s.name}" data-sub-id="${s.id}" />
      <div class="sub-times">
        <div class="sub-split" id="sub-split-${s.id}">${formatTime(getElapsed(s))}</div>
        <div class="sub-lap" id="sub-lap-${s.id}">${formatTime(getCurrentLapElapsed(s))}</div>
      </div>
      <div class="sub-actions">
        <button class="sub-btn set" data-sub-action="setlap" data-sub-id="${s.id}">SET LAP</button>
        <button class="sub-btn lap" data-sub-action="lap" data-sub-id="${s.id}">LAP</button>
        <button class="sub-btn del" data-sub-action="del" data-sub-id="${s.id}">×</button>
      </div>
    `;
    subList.appendChild(pill);
  });
}

// 画面のリアルタイム更新ループ
function tick() {
  timers.forEach((t) => {
    if (!t.running) return;
    const sEl = document.getElementById(`split-${t.id}`);
    const lEl = document.getElementById(`lap-${t.id}`);
    if (sEl) sEl.textContent = formatTime(getElapsed(t));
    if (lEl) lEl.textContent = formatTime(getCurrentLapElapsed(t));
  });

  subTimers.forEach((s) => {
    if (!s.running) return;
    const sEl = document.getElementById(`sub-split-${s.id}`);
    const lEl = document.getElementById(`sub-lap-${s.id}`);
    if (sEl) sEl.textContent = formatTime(getElapsed(s));
    if (lEl) lEl.textContent = formatTime(getCurrentLapElapsed(s));
  });

  requestAnimationFrame(tick);
}

// イベント委譲：メインカード
timerGrid.addEventListener("click", (e) => {
  const btn = e.target.closest("button");
  if (!btn) return;

  if (btn.dataset.subAction) {
    const id = Number(btn.dataset.subId);
    const idx = subTimers.findIndex((item) => item.id === id);
    if (idx === -1) return;

    const action = btn.dataset.subAction;
    if (action === "lap") recordLap(subTimers[idx], false);
    if (action === "setlap") recordLap(subTimers[idx], true);
    if (action === "del") {
      subTimers.splice(idx, 1);
      renderSubTimers();
    }
    return;
  }

  const id = Number(btn.dataset.id);
  const t = timers.find((item) => item.id === id);
  if (!t) return;

  const action = btn.dataset.action;
  if (action === "start" || action === "stop") toggleTimer(t);
  if (action === "reset") {
    if (t.accumulated > 0 && !confirm(`${t.name} のタイマーをリセットしますか？`)) return;
    resetTimer(t);
  }
  if (action === "lap") recordLap(t, false);
  if (action === "setlap") recordLap(t, true);
  if (action === "spawn") spawnSubTimer(t);
});

timerGrid.addEventListener("focusin", (e) => {
  if (e.target.classList.contains("name-input")) e.target.select();
  if (e.target.classList.contains("sub-name")) e.target.select();
});

timerGrid.addEventListener("input", (e) => {
  if (e.target.classList.contains("name-input")) {
    const id = Number(e.target.dataset.id);
    const t = timers.find((item) => item.id === id);
    if (t) t.name = e.target.value;
  } else if (e.target.classList.contains("sub-name")) {
    const id = Number(e.target.dataset.subId);
    const s = subTimers.find((item) => item.id === id);
    if (s) s.name = e.target.value;
  }
});

// 下部バー操作
document.getElementById("btnAdd").addEventListener("click", () => createTimer());
document.getElementById("btnRemove").addEventListener("click", () => {
  if (timers.length > 1) {
    const removed = timers.pop();
    for (let i = subTimers.length - 1; i >= 0; i--) {
      if (subTimers[i].parentId === removed.id) subTimers.splice(i, 1);
    }
    renderMainTimers();
    renderSubTimers();
  }
});
document.getElementById("btnAllToggle").addEventListener("click", () => {
  const anyRunning = timers.some((t) => t.running);
  timers.forEach((t) => {
    if (anyRunning && t.running) {
      t.accumulated += performance.now() - t.startTime;
      t.running = false;
    } else if (!anyRunning && !t.running) {
      t.running = true;
      t.startTime = performance.now();
    }
  });
  renderMainTimers();
});
document.getElementById("btnAllReset").addEventListener("click", () => {
  if (!confirm("全てのタイマーをリセットしますか？")) return;
  timers.forEach((t) => {
    t.running = false;
    t.startTime = 0;
    t.accumulated = 0;
    t.lastSplitMs = 0;
    t.lastLapMs = 0;
    t.setCount = 1;
    t.lapInSet = 0;
    t.totalLaps = 0;
    t.logs = [];
  });
  subTimers.length = 0;
  renderMainTimers();
  renderSubTimers();
});

// ログ出力モーダル
const logModal = document.getElementById("logModal");
const logText = document.getElementById("logText");

document.getElementById("btnExport").addEventListener("click", () => {
  let out = "";
  const all = [...timers, ...subTimers.map((s) => ({ ...s, name: `${s.name} (追加)` }))];
  all.forEach((t) => {
    if (t.logs.length === 0) return;
    out += `【${t.name}】\n`;
    t.logs.forEach((l) => {
      out += `  #${l.total} [${l.type}] Split: ${formatTime(l.splitMs)} / Lap: ${formatTime(l.lapMs)} (${l.set}セット目)\n`;
    });
    out += "\n";
  });
  logText.value = out || "まだ計測されたラップはありません。";
  logModal.classList.remove("hidden");
});

document.getElementById("btnCloseModal").addEventListener("click", () => {
  logModal.classList.add("hidden");
});

document.getElementById("btnCopyLog").addEventListener("click", async () => {
  await navigator.clipboard.writeText(logText.value);
  alert("クリップボードにコピーしました！");
});

// 右上時計
setInterval(() => {
  const now = new Date();
  document.getElementById("clock").textContent = now.toLocaleTimeString("ja-JP", {
    hour: "2-digit",
    minute: "2-digit",
  });
}, 1000);

// 初期カード6枚作成
for (let i = 0; i < 6; i++) createTimer();
requestAnimationFrame(tick);
