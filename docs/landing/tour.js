const preview = document.querySelector("#preview");
const photo = preview.querySelector("img");
const caption = document.querySelector(".label");
const lightbox = document.querySelector("#lightbox");
const enlarged = lightbox.querySelector("img");
const zoom = lightbox.querySelector(".image-area button");
const setup = document.querySelector("#setup");
const features = Array.from(document.querySelectorAll(".features a"));
let current = 0;

function resetZoom() {
  zoom.setAttribute("aria-pressed", "false");
  lightbox.querySelector(".image-area").scrollTo(0, 0);
}

function select(index) {
  current = (index + features.length) % features.length;
  const {
    href,
    dataset: { title, alt },
  } = features[current];
  const count = String(current + 1).padStart(2, "0");
  document.querySelector(".count").textContent =
    `${count} / ${String(features.length).padStart(2, "0")}`;
  caption.textContent = title;
  preview.href = href;
  preview.setAttribute("aria-label", `Expand ${title}`);
  for (const image of [photo, enlarged]) {
    image.src = href;
    image.alt = alt;
  }
  document.querySelector("#slide-title").textContent = title;
  for (const [i, marker] of features.entries()) {
    if (i === current) marker.setAttribute("aria-current", "true");
    else marker.removeAttribute("aria-current");
  }
  resetZoom();
}

function enhance(link, action) {
  link.addEventListener("click", (event) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    action();
  });
}

function show(index) {
  select(index);
  lightbox.showModal();
  lightbox.querySelector("[data-close]").focus();
}

enhance(preview, () => show(current));
enhance(document.querySelector("[data-tour]"), () => show(1));
features.forEach((link, index) => {
  enhance(link, () => select(index));
});
for (const link of document.querySelectorAll("[data-install]")) {
  enhance(link, () => setup.showModal());
}
for (const dialog of [lightbox, setup]) {
  dialog.querySelector("[data-close]").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (event) => {
    if (event.target !== dialog) return;
    const { top, bottom, left, right } = dialog.getBoundingClientRect();
    if (
      event.clientX < left ||
      event.clientX > right ||
      event.clientY < top ||
      event.clientY > bottom
    )
      dialog.close();
  });
}
for (const button of document.querySelectorAll("[data-step]")) {
  button.addEventListener("click", () => select(current + Number(button.dataset.step)));
}
for (const surface of [lightbox, document.querySelector(".showcase")]) {
  surface.addEventListener("keydown", (event) => {
    if (
      event.altKey ||
      event.metaKey ||
      event.ctrlKey ||
      zoom.getAttribute("aria-pressed") === "true"
    )
      return;
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    select(current + (event.key === "ArrowRight" ? 1 : -1));
  });
}
zoom.addEventListener("click", (event) => {
  if (zoom.getAttribute("aria-pressed") === "true") return resetZoom();
  const rect = enlarged.getBoundingClientRect();
  const x = event.detail ? (event.clientX - rect.left) / rect.width : 0.5;
  const y = event.detail ? (event.clientY - rect.top) / rect.height : 0.5;
  zoom.setAttribute("aria-pressed", "true");
  const area = lightbox.querySelector(".image-area");
  area.scrollTo(
    x * area.scrollWidth - area.clientWidth / 2,
    y * area.scrollHeight - area.clientHeight / 2,
  );
});
lightbox.addEventListener("close", resetZoom);

const copy = document.querySelector("#copy");
const statusLabel = copy.querySelector("span");
const commands = setup.querySelector("code");
copy.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(commands.textContent);
    statusLabel.textContent = "Copied";
  } catch {
    const range = document.createRange();
    range.selectNodeContents(commands);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    statusLabel.textContent = "Select & copy";
  }
});
setup.addEventListener("close", () => {
  statusLabel.textContent = "Copy";
});
select(0);
document.querySelector(".rail").hidden = false;
