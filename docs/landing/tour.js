const preview = document.querySelector("#preview");
const photo = preview.querySelector("img");
const caption = document.querySelector(".label");
const lightbox = document.querySelector("#lightbox");
const enlarged = lightbox.querySelector("img");
const zoom = lightbox.querySelector(".image-area button");
const setup = document.querySelector("#setup");
const features = Array.from(document.querySelectorAll(".features a"));
let current = 0;

const catalogs = JSON.parse(document.querySelector("#catalogs").textContent);
const root = document.documentElement;
const scheme = window.matchMedia("(prefers-color-scheme: dark)");
const themeNames = { light: "Light", dark: "Dark", system: "System" };
const languages = {
  en: "English",
  zh: "Chinese",
  ru: "Russian",
  es: "Spanish",
  fr: "French",
  ar: "Arabic",
};
const themeTrigger = document.querySelector('[aria-controls="theme"]');
const languageTrigger = document.querySelector('[aria-controls="language"]');

function preference(key, choices, fallback) {
  try {
    const value = localStorage.getItem(`org-tools-site-${key}`);
    if (value && Object.hasOwn(choices, value)) return value;
  } catch {
    // The tour also works when storage is unavailable.
  }
  return fallback;
}

const browserLocale = navigator.languages
  .map((language) => language.toLowerCase().split(/[-_]/u)[0])
  .find((key) => Object.hasOwn(catalogs, key));
let locale = preference("language", catalogs, browserLocale ?? "en");
let theme = preference("theme", themeNames, "system");
let messages = catalogs[locale];

function updateTrigger(button, label, choice) {
  button.title = `${label}: ${choice}`;
  button.setAttribute("aria-label", button.title);
}

function applyTheme() {
  const dark = theme === "dark" || (theme === "system" && scheme.matches);
  root.classList.toggle("dark", dark);
  document.querySelector('meta[name="theme-color"]').content = dark ? "#0e1112" : "#f7f9f9";
  document.querySelector('meta[name="color-scheme"]').content = dark ? "dark" : "light";
  themeTrigger.querySelector("use").setAttribute("href", `#${theme}`);
  updateTrigger(themeTrigger, messages.Theme, messages[themeNames[theme]]);
}

function applyLanguage() {
  messages = catalogs[locale];
  root.lang = locale;
  root.dir = locale === "ar" ? "rtl" : "ltr";
  document.title = `Org Tools — ${messages.pageTitle}`;
  const description = `${messages.summary} ${messages.hosting}`;
  document.querySelector('meta[name="description"]').content = description;
  document.querySelector('meta[property="og:title"]').content = document.title;
  document.querySelector('meta[property="og:description"]').content = description;
  document.querySelector('meta[property="og:image:alt"]').content = messages.editorAlt;
  for (const node of document.querySelectorAll("[data-text]")) {
    node.textContent = messages[node.dataset.text];
  }
  for (const node of document.querySelectorAll("[data-label]")) {
    node.setAttribute("aria-label", messages[node.dataset.label]);
  }
  // Keep technical strings isolated in their original direction, even in Arabic.
  const parts = messages.setupOutro.split(/(\{url\}|\{file\})/u).map((part) => {
    if (part !== "{url}" && part !== "{file}") return part;
    const code = document.createElement("code");
    code.dir = "ltr";
    code.textContent = part === "{url}" ? "http://localhost:3000" : ".env";
    return code;
  });
  document.querySelector("#outro").replaceChildren(...parts);
  languageTrigger.querySelector("span").textContent = locale.toUpperCase();
  updateTrigger(languageTrigger, messages.Language, messages.native);
  applyTheme();
  select(current);
}

function bindPreference(trigger, choices) {
  const key = trigger.getAttribute("aria-controls");
  const dialog = document.getElementById(key);
  const list = dialog.querySelector(".options");
  trigger.addEventListener("click", () => {
    list.replaceChildren();
    for (const [value, label] of Object.entries(choices)) {
      const option = document.createElement("button");
      option.type = "button";
      option.value = value;
      option.setAttribute("aria-pressed", String(value === (key === "theme" ? theme : locale)));
      option.textContent = messages[label];
      if (key === "language" && messages[label] !== catalogs[value].native) {
        const name = document.createElement("bdi");
        name.lang = value;
        name.textContent = catalogs[value].native;
        option.append(name);
      }
      list.append(option);
    }
    dialog.showModal();
    list.querySelector('[aria-pressed="true"]').focus();
  });
  list.addEventListener("click", (event) => {
    const option = event.target.closest("button");
    if (!option) return;
    const value = option.value;
    if (key === "language") {
      locale = value;
      applyLanguage();
    } else {
      theme = value;
      applyTheme();
    }
    try {
      localStorage.setItem(`org-tools-site-${key}`, value);
    } catch {
      // Explicit choices still apply to the current page.
    }
    dialog.close();
  });
}

scheme.addEventListener("change", () => {
  if (theme === "system") applyTheme();
});
bindPreference(themeTrigger, themeNames);
bindPreference(languageTrigger, languages);

function resetZoom() {
  zoom.setAttribute("aria-pressed", "false");
  lightbox.querySelector(".image-area").scrollTo(0, 0);
}

function select(index) {
  current = (index + features.length) % features.length;
  const { href, dataset } = features[current];
  const title = messages[dataset.title];
  const alt = messages[dataset.alt];
  const format = new Intl.NumberFormat(locale, { minimumIntegerDigits: 2 });
  document.querySelector(".count").textContent =
    `${format.format(current + 1)} / ${format.format(features.length)}`;
  caption.textContent = title;
  preview.href = href;
  preview.setAttribute("aria-label", messages.expand.replace("{title}", title));
  for (const chart of document.querySelectorAll(".diagram")) {
    chart.setAttribute("aria-label", alt);
  }
  root.classList.toggle("overview", current === 0);
  for (const image of [photo, enlarged]) {
    if (current !== 0) image.src = href;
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

function show() {
  lightbox.showModal();
  lightbox.querySelector("[data-close]").focus();
}

enhance(preview, show);
features.forEach((link, index) => {
  enhance(link, () => select(index));
});
for (const link of document.querySelectorAll("[data-install]")) {
  enhance(link, () => setup.showModal());
}
for (const dialog of document.querySelectorAll("dialog")) {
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
    const forward = root.dir === "rtl" ? "ArrowLeft" : "ArrowRight";
    select(current + (event.key === forward ? 1 : -1));
  });
}
zoom.addEventListener("click", (event) => {
  if (zoom.getAttribute("aria-pressed") === "true") return resetZoom();
  const rect = zoom.getBoundingClientRect();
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
    statusLabel.textContent = messages.Copied;
  } catch {
    const range = document.createRange();
    range.selectNodeContents(commands);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    statusLabel.textContent = messages.manualCopy;
  }
});
setup.addEventListener("close", () => {
  statusLabel.textContent = messages.Copy;
});
applyLanguage();
document.querySelector(".settings").hidden = false;
document.querySelector(".rail").hidden = false;
