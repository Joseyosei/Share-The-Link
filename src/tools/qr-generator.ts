import { createElement } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { QRCodeSVG } from "qrcode.react";
import { qrDestination } from "./qr-destination";

function element<T extends HTMLElement>(id: string) {
  const node = document.getElementById(id);
  if (!node) throw new Error(`Missing QR generator element: ${id}`);
  return node as T;
}

const form = element<HTMLFormElement>("qr-form");
const input = element<HTMLInputElement>("destination");
const generate = element<HTMLButtonElement>("generate");
const png = element<HTMLButtonElement>("download-png");
const svg = element<HTMLButtonElement>("download-svg");
const badge = element("preview-badge");
const encoded = element("encoded");
const error = element("input-error");
const status = element("qr-status");
const hint = element("download-hint");
const stage = element("qr-preview");
const root = createRoot(stage);
const size = 1024;
const example = "https://sharethelink.app/";
const downloadHint = "PNG for slides. SVG for print.";
let current = "";
let vector: Blob | null = null;
let raster: Blob | null = null;

function refreshButtons() {
  png.disabled = !raster;
  svg.disabled = !vector;
}

function renderQr(value: string, title: string) {
  // Export from the same SVG that's shown, including its four-module quiet zone.
  flushSync(() => root.render(createElement(QRCodeSVG, {
    value, title, size, level: "M", marginSize: 4,
    bgColor: "#ffffff", fgColor: "#13111a",
  })));
}

function showExample() {
  current = "";
  vector = raster = null;
  encoded.hidden = true;
  encoded.textContent = "";
  badge.textContent = "Example";
  refreshButtons();
  renderQr(example, "Example QR code for Share The Link");
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  try {
    const next = qrDestination(input.value);
    renderQr(next, "QR code for your destination link");
    current = next;
    encoded.textContent = next;
    encoded.hidden = false;
    badge.textContent = "Ready";
    error.hidden = true;
    error.textContent = "";
    input.removeAttribute("aria-invalid");
    const source = svgBlob();
    vector = source;
    raster = null;
    refreshButtons();
    hint.textContent = "Preparing the PNG…";
    status.textContent = "QR code ready. SVG download is available.";
    // Prepare PNG before the click so mobile downloads keep the user gesture.
    void pngBlob(source).then((image) => {
      if (vector !== source) return;
      raster = image;
      refreshButtons();
      hint.textContent = downloadHint;
      status.textContent = "QR code ready. Download PNG or SVG.";
    }).catch(() => {
      if (vector !== source) return;
      hint.textContent = "PNG is unavailable in this browser. Download the SVG instead.";
      status.textContent = hint.textContent;
    });
  } catch (failure) {
    showExample();
    status.textContent = "";
    error.textContent = failure instanceof Error ? failure.message : "Couldn’t generate a QR code.";
    error.hidden = false;
    hint.textContent = downloadHint;
    input.setAttribute("aria-invalid", "true");
    input.focus();
  }
});

input.addEventListener("input", () => {
  input.removeAttribute("aria-invalid");
  error.hidden = true;
  error.textContent = "";
  status.textContent = "";
  hint.textContent = downloadHint;
  if (current) showExample();
});

function svgBlob() {
  const graphic = stage.querySelector("svg");
  if (!current || !graphic) throw new Error("Generate a QR code first.");
  return new Blob([new XMLSerializer().serializeToString(graphic)], { type: "image/svg+xml;charset=utf-8" });
}

function download(blob: Blob, extension: "png" | "svg") {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `share-the-link-qr.${extension}`;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

async function pngBlob(source: Blob): Promise<Blob> {
  const url = URL.createObjectURL(source);
  try {
    const image = new Image();
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error("QR preview could not be loaded."));
      image.src = url;
    });
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Couldn’t create an image.");
    context.imageSmoothingEnabled = false;
    context.drawImage(image, 0, 0, size, size);
    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("Couldn’t create a PNG.")), "image/png");
    });
  } finally {
    URL.revokeObjectURL(url);
  }
}

png.addEventListener("click", () => {
  if (raster) {
    download(raster, "png");
    status.textContent = "PNG download started.";
  }
});
svg.addEventListener("click", () => {
  if (vector) {
    download(vector, "svg");
    status.textContent = "SVG download started.";
  }
});
showExample();
input.disabled = generate.disabled = false;
