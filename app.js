"use strict";
const cm = mm => (mm / 10).toLocaleString("en", { maximumFractionDigits: 1 });
const canAR = (() => { const a = document.createElement("a"); return !!(a.relList && a.relList.supports && a.relList.supports("ar")); })();

/** Outer size in mm: the printer itself, or the whole area Bambu says to keep free. */
function outerSize(p, withSpace) {
  const { w, d, h } = p.size, s = p.space;
  return withSpace ? { w: w + s.left + s.right, d: d + s.front + s.back, h: h + s.top } : { w, d, h };
}
const picture = (p, state) => p.id + (state.space ? "-space" : "") + (state.sized ? "-size" : "");
const modelFile = (p, state) => picture(p, state) + (state.lock ? "-lock" : "");

function el(tag, props = {}, ...kids) {
  const n = Object.assign(document.createElement(tag), props);
  for (const [k, v] of Object.entries(props)) if (k.includes("-")) n.setAttribute(k, v);
  n.append(...kids.filter(k => k != null));
  return n;
}

/** Safari opens Apple's AR viewer for a link with rel="ar" whose only child is an image. */
function openAR(name) {
  const a = el("a", { href: `models/${name}.usdz#allowsContentScaling=0` }, el("img"));
  a.setAttribute("rel", "ar"); a.hidden = true;
  document.body.append(a); a.click(); a.remove();
}

function draw(printers, state) {
  const p = printers[state.i], z = outerSize(p, state.space), s = p.space, n = p.spaceNotes;
  const again = change => { Object.assign(state, change); draw(printers, state); };
  const choice = (text, on, change) => el("button", { type: "button", textContent: text, "aria-pressed": String(on), onclick: () => again(change) });
  const gap = (name, why, mm) => el("li", {}, el("b", { textContent: name }), el("span", { textContent: why }), el("strong", { textContent: cm(mm) + " cm" }));
  const dim = (name, mm) => el("div", {}, el("dt", { textContent: name }), el("dd", {}, cm(mm), el("small", { textContent: " cm" })));

  const src = el("p", { className: "fine" }, "Sizes from ");
  p.sources.forEach((q, i) => src.append(i ? " and " : "", el("a", { href: q.url, target: "_blank", rel: "noopener", textContent: q.label })));
  src.append(". The model matches the outer size; small details are simplified. Unofficial, not made by Bambu Lab.");

  const y = scrollY;
  document.getElementById("app").replaceChildren(
    el("section", { className: "stage" },
      printers.length > 1 ? el("div", { className: "pick" }, ...printers.map((q, i) => choice(q.name, i === state.i, { i }))) : null,
      el("h1", { textContent: p.name }), el("p", { textContent: p.setup }),
      el("img", { src: `img/${picture(p, state)}.webp`, width: 900, height: 1100, alt: `${p.name} ${p.setup}${state.space ? ", standing inside a green box that marks the space to keep free" : ""}` })),
    el("section", { className: "info" },
      el("div", { className: "switch", role: "group", "aria-label": "What to place" },
        choice("Printer", !state.space, { space: false }), choice("With free space", state.space, { space: true })),
      el("label", { className: "toggle" }, el("span", { textContent: "Show measurements in the room" }),
        el("input", { type: "checkbox", id: "sized", checked: state.sized, onchange: e => again({ sized: e.target.checked }) })),
      el("dl", { className: "size" }, dim("Width", z.w), dim("Depth", z.d), dim("Height", z.h)),
      el("h2", { textContent: "Space to keep free" }),
      el("ul", { className: "gaps" }, gap("Front", n.front, s.front), gap("Behind", n.back, s.back), gap("Each side", n.sides, s.left), gap("Above", n.top, s.top)),
      p.advice ? el("p", { textContent: p.advice }) : null,
      el("h2", { textContent: "How to place it" }),
      el("div", { className: "switch", role: "group", "aria-label": "How to place it" },
        choice("By hand", !state.lock, { lock: false }), choice("Fixed to a marker", state.lock, { lock: true })),
      state.lock ? el("ol", {},
        el("li", {}, el("a", { href: "marker.pdf", target: "_blank", rel: "noopener", textContent: "Print the floor marker" }), " on A4 at 100%. Check that its 10 cm line really is 10 cm."),
        el("li", { textContent: "Lay it flat where the middle of the printer will be, with BACK towards the wall." }),
        el("li", { textContent: "Tap View in my room and point the camera at the sheet. The printer stands on it, facing FRONT." }),
        el("li", { textContent: "To try another spot, move the sheet." })) :
      el("ol", {},
        el("li", { textContent: "Point at the floor or shelf and move the phone slowly until the printer lands." }),
        el("li", { textContent: "Drag to move it. Twist with two fingers to turn it." }),
        el("li", { textContent: "If a pinch changes the size, double-tap the printer to bring it back to 100%." })),
      el("h2", { textContent: "Check the size first" }),
      el("ol", {},
        el("li", { textContent: "Lay a sheet of A4 paper where the printer will stand." }),
        el("li", { textContent: "Open the A4 outline, then drag and twist it onto the paper." }),
        el("li", { textContent: "The paper should just fill the inside of the orange line. A gap or overlap under 5 mm is fine." })),
      canAR ? el("button", { type: "button", id: "a4", className: "second", textContent: "Open the A4 outline", onclick: () => openAR("a4") }) : null,
      el("p", { className: "fine", textContent: "If it's further off, close the view, scan the floor again slowly and retry. This shows an error but can't correct it." }),
      src),
    el("div", { className: "bar" },
      canAR ? null : el("p", { textContent: "To place it in your room, open this page in Safari on your iPhone." }),
      canAR ? el("button", { type: "button", id: "place", textContent: "View in my room", onclick: () => openAR(modelFile(p, state)) }) : null));
  scrollTo(0, y);
}

fetch("printers.json").then(r => { if (!r.ok) throw Error(r.status); return r.json(); })
  .then(d => {
    // Fetch every picture up front so switching never shows an empty stage
    for (const p of d.printers) for (const space of [false, true]) for (const sized of [false, true]) new Image().src = `img/${picture(p, { space, sized })}.webp`;
    draw(d.printers, { i: 0, space: false, sized: true, lock: false });
  })
  .catch(() => document.getElementById("app").replaceChildren(el("p", { className: "loading", textContent: "The printer list didn't load. Check your connection and reopen the app." })));
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
