(function () {
  "use strict";

  const DATA_URL = "./data/sertifikalar.json";
  const LOOKUP_DOMAIN = ":hsd-bkc-v2";
  const DEFAULT_ITERATIONS = 120000;
  const textEncoder = new TextEncoder();
  const textDecoder = new TextDecoder();
  let registryCache = null;

  const ui = {
    form: document.getElementById("verifyForm"),
    input: document.getElementById("certInput"),
    tryDemoBtn: document.getElementById("tryDemoBtn"),
    validCard: document.getElementById("validCard"),
    notFoundCard: document.getElementById("notFoundCard"),
    errorCard: document.getElementById("errorCard"),
    outCertId: document.getElementById("outCertId"),
    outDocType: document.getElementById("outDocType"),
    outHolder: document.getElementById("outHolder"),
    outCourse: document.getElementById("outCourse"),
    outDate: document.getElementById("outDate"),
    outDuration: document.getElementById("outDuration"),
    outInstructor: document.getElementById("outInstructor"),
    outIssuer: document.getElementById("outIssuer"),
    outAmbassador: document.getElementById("outAmbassador"),
    outIssuedAt: document.getElementById("outIssuedAt"),
    linkedInLink: document.getElementById("linkedInLink"),
    copyLinkBtn: document.getElementById("copyLinkBtn"),
    copyFeedback: document.getElementById("copyFeedback"),
    notFoundMsg: document.getElementById("notFoundMsg"),
    errorMsg: document.getElementById("errorMsg")
  };

  function normalizeCode(raw) {
    const cleaned = String(raw || "").trim().replace(/\s+/g, "").toUpperCase();
    const compact = cleaned.replace(/-/g, "");
    const match = compact.match(/^HSDBKC(\d{2})([A-Z0-9]{4})([A-Z0-9]{4})$/);
    if (match) {
      return `HSD-BKC-${match[1]}-${match[2]}-${match[3]}`;
    }
    return cleaned;
  }

  function fromBase64(b64) {
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      bytes[i] = bin.charCodeAt(i);
    }
    return bytes;
  }

  function toHex(buffer) {
    return Array.from(new Uint8Array(buffer))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }

  async function computeLookupKey(code) {
    const digest = await window.crypto.subtle.digest("SHA-256", textEncoder.encode(code + LOOKUP_DOMAIN));
    return toHex(digest).slice(0, 32);
  }

  async function decryptVaultEntry(code, key, entry, iterations) {
    const baseKey = await window.crypto.subtle.importKey(
      "raw",
      textEncoder.encode(code),
      "PBKDF2",
      false,
      ["deriveKey"]
    );
    const aesKey = await window.crypto.subtle.deriveKey(
      {
        name: "PBKDF2",
        salt: fromBase64(entry.salt),
        iterations: iterations || DEFAULT_ITERATIONS,
        hash: "SHA-256"
      },
      baseKey,
      { name: "AES-GCM", length: 256 },
      false,
      ["decrypt"]
    );
    const plainBuffer = await window.crypto.subtle.decrypt(
      {
        name: "AES-GCM",
        iv: fromBase64(entry.iv),
        additionalData: textEncoder.encode(key)
      },
      aesKey,
      fromBase64(entry.ct)
    );
    return JSON.parse(textDecoder.decode(plainBuffer));
  }

  function formatTurkishDate(isoDate) {
    if (!isoDate) return "—";
    const parts = String(isoDate).split("-");
    if (parts.length !== 3) return String(isoDate);
    const months = [
      "Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran",
      "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"
    ];
    const mIdx = Number(parts[1]) - 1;
    if (mIdx < 0 || mIdx > 11) return String(isoDate);
    return `${Number(parts[2])} ${months[mIdx]} ${parts[0]}`;
  }

  function hideAllCards() {
    ui.validCard.hidden = true;
    ui.notFoundCard.hidden = true;
    ui.errorCard.hidden = true;
    ui.copyFeedback.textContent = "";
  }

  async function loadRegistry() {
    if (registryCache) return registryCache;
    const response = await fetch(DATA_URL, { cache: "no-store" });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    registryCache = await response.json();
    return registryCache;
  }

  function buildVerificationUrl(code) {
    const url = new URL(window.location.href);
    url.search = `?id=${encodeURIComponent(code)}`;
    url.hash = "";
    return url.toString();
  }

  function buildLinkedInUrl(code, eventInfo, verifyUrl) {
    const params = new URLSearchParams({
      startTask: "CERTIFICATION_NAME",
      name: eventInfo.title || "Eğitim Sertifikası",
      organizationName: eventInfo.issuer || "Huawei Student Developers (HSD) Bakırçay Topluluğu",
      issueYear: String(eventInfo.issueYear || 2026),
      issueMonth: String(eventInfo.issueMonth || 12),
      certId: code,
      certUrl: verifyUrl
    });
    return `https://www.linkedin.com/profile/add?${params.toString()}`;
  }

  function renderValid(code, cert, eventInfo) {
    const verifyUrl = buildVerificationUrl(code);
    ui.outCertId.textContent = code;
    ui.outDocType.textContent = eventInfo.documentType || "Eğitim Sertifikası";
    ui.outHolder.textContent = cert.holder || "—";
    ui.outCourse.textContent = eventInfo.title || "—";
    ui.outDate.textContent = eventInfo.dateLabel || "—";
    ui.outDuration.textContent = eventInfo.duration || "—";
    ui.outInstructor.textContent = eventInfo.instructorTitle
      ? `${eventInfo.instructor} (${eventInfo.instructorTitle})`
      : eventInfo.instructor || "—";
    ui.outIssuer.textContent = eventInfo.issuer || "—";
    ui.outAmbassador.textContent = eventInfo.ambassadorTitle
      ? `${eventInfo.ambassador} · ${eventInfo.ambassadorTitle}`
      : eventInfo.ambassador || "—";
    ui.outIssuedAt.textContent = formatTurkishDate(cert.issuedAt);
    ui.linkedInLink.href = buildLinkedInUrl(code, eventInfo, verifyUrl);
    ui.copyLinkBtn.dataset.verifyUrl = verifyUrl;
    ui.validCard.hidden = false;
  }

  function renderNotFound(code) {
    ui.notFoundMsg.textContent =
      `"${code}" numarasına ait geçerli bir sertifika kaydı bulunamadı. Lütfen kodu kontrol ederek tekrar deneyin.`;
    ui.notFoundCard.hidden = false;
  }

  function renderError(message) {
    ui.errorMsg.textContent = message;
    ui.errorCard.hidden = false;
  }

  async function resolveCertificate(registry, code) {
    const records = registry.records || {};
    if (window.crypto && window.crypto.subtle && Object.keys(records).length > 0) {
      const lookupKey = await computeLookupKey(code);
      const entry = records[lookupKey];
      if (!entry) return null;
      const iterations = (registry.encryption && registry.encryption.iterations) || DEFAULT_ITERATIONS;
      try {
        return await decryptVaultEntry(code, lookupKey, entry, iterations);
      } catch {
        return null;
      }
    }
    const legacy = registry.certificates || {};
    return legacy[code] || null;
  }

  async function verifyCode(rawCode, updateHistory) {
    const code = normalizeCode(rawCode);
    hideAllCards();
    if (!code) return;

    ui.input.value = code;
    if (updateHistory && window.history && window.history.replaceState) {
      window.history.replaceState(null, "", `?id=${encodeURIComponent(code)}`);
    }

    try {
      const registry = await loadRegistry();
      const cert = await resolveCertificate(registry, code);
      if (!cert || cert.status !== "valid") {
        renderNotFound(code);
        return;
      }
      const events = registry.events || {};
      const eventInfo = events[cert.eventId] || {};
      renderValid(code, cert, eventInfo);
    } catch {
      const isLocalFile = window.location.protocol === "file:";
      const msg = isLocalFile
        ? "Doğrulama sayfası yerel dosya (file://) üzerinden açıldığında tarayıcı veri dosyasını engelleyebilir. HTTPS üzerinden açınız."
        : "Sertifika kayıtları şu anda okunamadı. Lütfen kısa süre sonra tekrar deneyin.";
      renderError(msg);
    }
  }

  async function copyCurrentLink() {
    const link = ui.copyLinkBtn.dataset.verifyUrl || window.location.href;
    try {
      await navigator.clipboard.writeText(link);
      ui.copyFeedback.textContent = "Doğrulama linki kopyalandı.";
    } catch {
      ui.copyFeedback.textContent = "Link kopyalanamadı; tarayıcı adres çubuğundan kopyalayabilirsiniz.";
    }
  }

  function init() {
    ui.form.addEventListener("submit", (e) => {
      e.preventDefault();
      verifyCode(ui.input.value, true);
    });

    if (ui.tryDemoBtn) {
      ui.tryDemoBtn.addEventListener("click", () => {
        const sample = ui.tryDemoBtn.textContent;
        ui.input.value = sample;
        verifyCode(sample, true);
      });
    }

    ui.copyLinkBtn.addEventListener("click", copyCurrentLink);

    const params = new URLSearchParams(window.location.search);
    const initialId = params.get("id");
    if (initialId) {
      verifyCode(initialId, false);
    }
  }

  init();
})();
