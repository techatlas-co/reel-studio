// Shared guide behaviour: tick boxes with saved progress, copy buttons. No tracking, nothing leaves the phone.
(() => {
  const key = "ta-" + location.pathname, steps = [...document.querySelectorAll(".step")];
  const bar = document.getElementById("pbar"), txt = document.getElementById("ptext");
  const saved = JSON.parse(localStorage.getItem(key) || "[]");
  const update = () => {
    if (!steps.length) return;
    const done = steps.filter(s => s.querySelector("input").checked).length;
    if (bar) bar.style.width = (done / steps.length * 100) + "%";
    if (txt) txt.textContent = done + " of " + steps.length + " done";
    localStorage.setItem(key, JSON.stringify(steps.map(s => s.querySelector("input").checked)));
  };
  steps.forEach((s, i) => {
    const box = s.querySelector("input");
    if (!box) return;
    box.checked = !!saved[i]; s.classList.toggle("done", box.checked);
    box.addEventListener("change", () => { s.classList.toggle("done", box.checked); update(); });
  });
  document.querySelectorAll(".copy button").forEach(b => {
    const label = b.textContent;
    b.addEventListener("click", async () => {
      const el = b.parentElement.querySelector(".txt");
      try { await navigator.clipboard.writeText(el.innerText.trim()); }
      catch (e) { const r = document.createRange(); r.selectNodeContents(el); getSelection().removeAllRanges(); getSelection().addRange(r); document.execCommand("copy"); }
      b.textContent = "Copied ✓"; b.classList.add("ok");
      setTimeout(() => { b.textContent = label; b.classList.remove("ok"); }, 1800);
    });
  });
  update();
})();
