/* My.cn FC3D page bridge
 * Reads the verified public draw feed from FC3D-Web.
 * Include before </body>:
 * <script src="https://raw.githubusercontent.com/Zijie0216/FC3D-Web/main/mycn-fc3d-bridge.js"></script>
 */
(() => {
  "use strict";
  const FEED = "https://raw.githubusercontent.com/Zijie0216/FC3D-Web/main/draws.json";
  const STATUS = "https://raw.githubusercontent.com/Zijie0216/FC3D-Web/main/sync-status.json";
  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => Array.from(root.querySelectorAll(s));
  const digits = n => String(n).padStart(3, "0").split("").map(Number);
  const sum = a => a.reduce((x, y) => x + y, 0);
  const range = a => Math.max(...a) - Math.min(...a);

  function ensureStatus() {
    let el = $("#fc3d-live-sync-status");
    if (!el) {
      el = document.createElement("div");
      el.id = "fc3d-live-sync-status";
      el.style.cssText = "display:inline-block;margin-top:8px;padding:5px 12px;border:1px solid rgba(148,163,184,.35);border-radius:18px;font-size:12px;color:#cbd5e1;max-width:100%;overflow-wrap:anywhere";
      const time = $("#current-time");
      if (time && time.parentNode) time.insertAdjacentElement("afterend", el);
      else (document.querySelector("header .container") || document.querySelector("header") || document.body).appendChild(el);
    }
    return el;
  }

  function putBalls(container, nums, className) {
    if (!container) return;
    container.replaceChildren();
    nums.forEach(n => {
      const span = document.createElement("span");
      span.className = "ball" + (className ? " " + className : "");
      span.textContent = String(n);
      container.appendChild(span);
    });
  }

  function renderHotCold(draws) {
    const target = $("#hot-cold-container");
    if (!target) return;
    const rows = draws.slice(0, 30);
    const freq = Array(10).fill(0);
    rows.forEach(d => digits(d.num).forEach(n => freq[n]++));
    const sorted = freq.map((count, num) => ({ num, count })).sort((a,b) => b.count-a.count || a.num-b.num);
    target.replaceChildren();
    sorted.forEach(item => {
      const type = item.count === sorted[0].count ? "hot" : item.count === sorted[9].count ? "cold" : "normal";
      const color = type === "hot" ? "var(--danger)" : type === "cold" ? "var(--primary)" : "var(--text-muted)";
      const wrap = document.createElement("div");
      wrap.style.cssText = "text-align:center;width:45px";
      const ball = document.createElement("div");
      ball.className = "ball";
      ball.style.cssText = "width:30px;height:30px;font-size:14px;background:" + color;
      ball.textContent = item.num;
      const count = document.createElement("div");
      count.style.cssText = "font-size:10px;margin-top:2px";
      count.textContent = item.count + "次";
      const label = document.createElement("div");
      label.style.cssText = "font-size:10px;color:" + color;
      label.textContent = type === "hot" ? "热" : type === "cold" ? "冷" : "";
      wrap.append(ball, count, label);
      target.appendChild(wrap);
    });
  }

  function renderOverview(draws) {
    const card = $$(".section-card").find(x => $(".section-title", x)?.textContent.includes("综合走势分析"));
    if (!card) return;
    const recent = draws.slice(0, 30);
    const latest = recent[0];
    const labels = $$(".stat-label", card);
    if (labels[0]) labels[0].textContent = "最新开奖（" + latest.issue + "期）";
    const firstBox = $(".grid-2 .stat-box", card);
    if (firstBox) {
      putBalls($$(".ball", firstBox)[0]?.parentElement, digits(latest.num), "red");
      const meta = firstBox.querySelectorAll("div");
      if (meta.length) meta[meta.length - 1].textContent = "和值：" + sum(digits(latest.num)) + " | 跨度：" + range(digits(latest.num)) + (latest.date ? " | " + latest.date : "");
    }
    const periodText = $("p", card);
    if (periodText) periodText.textContent = "基于最近" + recent.length + "期真实联网开奖数据（" + recent[recent.length - 1].issue + "—" + latest.issue + "）";
    const sums = recent.map(x => sum(digits(x.num))).sort((a,b)=>a-b);
    const q1 = sums[Math.floor((sums.length - 1) * 0.25)];
    const q3 = sums[Math.floor((sums.length - 1) * 0.75)];
    const value = $(".grid-2 .stat-box:nth-child(2) .stat-value", card);
    if (value) value.textContent = q1 + " - " + q3;
    const grid3 = $(".grid-3", card);
    if (grid3) {
      const features = recent.map(x => digits(x.num));
      const oddCounts = features.map(a => a.filter(n => n % 2).length);
      const bigCounts = features.map(a => a.filter(n => n >= 5).length);
      const mode = arr => {
        const c = Array(4).fill(0);
        arr.forEach(x => c[x]++);
        return c.indexOf(Math.max(...c));
      };
      const cells = $$(".stat-box", grid3);
      if (cells[0]) $(".stat-value", cells[0]).textContent = mode(oddCounts) + ":" + (3-mode(oddCounts)) + "（近30期众数）";
      if (cells[1]) $(".stat-value", cells[1]).textContent = mode(bigCounts) + ":" + (3-mode(bigCounts)) + "（近30期众数）";
      const shapes = recent.map(a => new Set(a).size === 3 ? "组六" : new Set(a).size === 2 ? "组三" : "豹子");
      const counts = ["组六","组三","豹子"].map(s=>({s,n:shapes.filter(x=>x===s).length})).sort((a,b)=>b.n-a.n);
      if (cells[2]) $(".stat-value", cells[2]).textContent = counts[0].s + "（" + counts[0].n + "期）";
    }
    renderHotCold(draws);
  }

  function renderRecommendations(draws) {
    const card = $$(".section-card").find(x => $(".section-title", x)?.textContent.includes("AI智能推荐"));
    if (!card) return;
    const rows = draws.slice(0, 30);
    const all = rows.flatMap(x => digits(x.num));
    const freq = Array(10).fill(0);
    all.forEach(n => freq[n]++);
    const ranked = freq.map((count,num)=>({num,count})).sort((a,b)=>b.count-a.count || a.num-b.num);
    const hot = ranked.slice(0,3).map(x=>x.num);
    const cold = ranked.slice(-3).reverse().map(x=>x.num);
    const positionTop = [0,1,2].map(k => {
      const c = Array(10).fill(0);
      rows.forEach(x=>c[digits(x.num)[k]]++);
      return c.map((count,num)=>({num,count})).sort((a,b)=>b.count-a.count || a.num-b.num)[0].num;
    });
    const boxes = $$(".grid-2 .stat-box", card);
    if (boxes[0]) {
      putBalls($$(".ball", boxes[0])[0]?.parentElement, hot, "red");
      const note = boxes[0].querySelector("div:last-child");
      if (note) note.textContent = "近30期出现频次排名靠前：" + hot.join("、");
    }
    if (boxes[1]) {
      putBalls($$(".ball", boxes[1])[0]?.parentElement, cold, "blue");
      const note = boxes[1].querySelector("div:last-child");
      if (note) note.textContent = "近30期出现频次较低：" + cold.join("、");
    }
    if (boxes[2]) {
      putBalls($$(".ball", boxes[2])[0]?.parentElement, positionTop, "green");
      const note = boxes[2].querySelector("div:last-child");
      if (note) note.textContent = "百十个位分别按近30期位置频次排序";
    }
    const intro = $("p", card);
    if (intro) intro.textContent = "根据最近30期真实开奖数据计算频次排序；仅作历史统计参考，不代表中奖概率。";
  }

  async function refresh() {
    const status = ensureStatus();
    try {
      const response = await fetch(FEED + "?t=" + Date.now(), { cache: "no-store" });
      if (!response.ok) throw new Error("开奖数据请求 HTTP " + response.status);
      const payload = await response.json();
      if (!payload || !Array.isArray(payload.draws) || payload.draws.length < 30) throw new Error("数据记录不足30期或格式不正确");
      const draws = payload.draws.filter(x => x && /^20\d{5,6}$/.test(String(x.issue)) && /^\d{3}$/.test(String(x.num)) && /^20\d{2}-\d{2}-\d{2}$/.test(String(x.date || ""))).sort((a,b)=>String(b.issue).localeCompare(String(a.issue)));
      if (draws.length < 30) throw new Error("通过格式校验的历史开奖不足30期");
      renderOverview(draws);
      renderRecommendations(draws);
      const latest = draws[0];
      let extra = "";
      try {
        const sr = await fetch(STATUS + "?t=" + Date.now(), { cache: "no-store" });
        if (sr.ok) {
          const s = await sr.json();
          extra = "；后台检查：" + (s.checkedAt || "时间未知") + "；同步状态：" + (s.status || "未知");
        }
      } catch (_) {}
      const official = payload.officialSourceStatus === "ok" ? "官方源已响应" : "官方源暂不可用，当前使用多源核验历史数据";
      status.textContent = "联网数据已读取：" + latest.issue + "期 " + latest.num + "（" + latest.date + "），共" + draws.length + "期；" + official + extra + "。每分钟自动检查。";
      status.style.color = "#86efac";
    } catch (error) {
      status.textContent = "联网更新失败：" + (error && error.message ? error.message : String(error)) + "。页面保留原显示，不把旧数据标记为最新。";
      status.style.color = "#fca5a5";
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => { refresh(); setInterval(refresh, 60 * 1000); });
  else { refresh(); setInterval(refresh, 60 * 1000); }
})();