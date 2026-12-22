(function () {
  const viewer = document.currentScript.previousElementSibling;
  if (!viewer?.matches(".short-viewer")) return;
  const root = viewer.parentElement;
  const filters = root.querySelector(".short-filters");
  const entries = root.querySelectorAll(".short-entry");

  if (filters) {
    const buttons = Array.from(filters.querySelectorAll("button"));
    function select(kind) {
      let count = 0;
      for (const entry of entries) {
        entry.hidden = !!kind && kind !== entry.dataset.kind;
        if (!entry.hidden) count++;
        else entry.querySelectorAll("video, audio").forEach(player => player.pause());
      }
      for (const button of buttons) {
        button.setAttribute("aria-pressed", button.dataset.kind === kind);
      }
      root.querySelector(".short-count").textContent = "共 " + count + " 条";
    }
    const current = new URL(location.href).searchParams.get("kind");
    select(buttons.some(b => b.dataset.kind === current) ? current : "");
    filters.hidden = false;
    filters.addEventListener("click", event => {
      const button = event.target.closest("button");
      if (!button) return;
      const kind = button.dataset.kind;
      select(kind);
      const url = new URL(location.href);
      if (kind) url.searchParams.set("kind", kind);
      else url.searchParams.delete("kind");
      history.replaceState(history.state, "", url);
    });
  }

  for (const entry of entries) {
    const copy = entry.querySelector(".short-copy");
    const status = entry.querySelector(".short-feedback");
    let timeout;
    copy.hidden = false;
    copy.addEventListener("click", async () => {
      const url = entry.querySelector(".short-date").href;
      clearTimeout(timeout);
      try {
        await navigator.clipboard.writeText(url);
        status.textContent = "已复制";
        timeout = setTimeout(() => { status.textContent = ""; }, 2000);
      } catch {
        const input = document.createElement("input");
        input.setAttribute("aria-label", "短句链接");
        input.readOnly = true;
        input.value = url;
        status.replaceChildren(input);
        input.select();
        input.addEventListener("blur", () => input.remove());
      }
    });
  }

  if (!viewer.showModal) return;
  const full = viewer.querySelector("img");
  for (const photo of root.querySelectorAll(".short-photo")) {
    photo.setAttribute("aria-haspopup", "dialog");
    photo.addEventListener("click", event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      full.src = photo.href;
      full.alt = photo.querySelector("img").alt;
      viewer.showModal();
    });
  }
  viewer.addEventListener("click", event => {
    if (event.target === viewer || event.target === full) viewer.close();
  });
  viewer.addEventListener("close", () => full.removeAttribute("src"));
})();
