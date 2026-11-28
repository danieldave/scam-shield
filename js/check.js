/* =====================================================================
   Scam Shield - check.js  (the /check/ page)
   PART 1  Check a message   -> risk level, red flags, what to do
   PART 2  English / Pidgin  -> the same result in two languages
   PART 3  Read aloud        -> the phone's own voice (speechSynthesis)
   PART 4  Warn my family    -> a picture card (PNG) + WhatsApp text
   PRIVACY: nothing on this page uses the internet. The message stays on
   the phone. The page also has a rule (Content-Security-Policy:
   connect-src 'none') that stops it from sending anything, even by mistake.
   ===================================================================== */
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  if (!$("chkText") || !window.ScamCheck) return;
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var save = function (k, v) { try { localStorage.setItem("scamshield_" + k, v); } catch (e) { /* private mode */ } };
  var load = function (k) { try { return localStorage.getItem("scamshield_" + k); } catch (e) { return null; } };

  var lang = load("checklang") === "pcm" ? "pcm" : "en";
  var last = null;                      // { text, result }
  var SITE = location.origin + "/check/";

  var UI = {
    en: { flagsTitle: "Red flags we found", none: "We did not find common red flags. That does not prove it is safe: still check who sent it.",
      words: "Words that gave it away:", nextTitle: "What to do next", tipsTitle: "Quick tips", read: "🔊 Read aloud", stop: "⏹ Stop",
      score: "Warning points", note: "This is a learning tool made by students. It can miss scams and it can be wrong. When in doubt: stop, don't share, ask a trusted adult.",
      cardTitle: "SCAM WARNING", cardSafe: "STAY SCAM-SMART", cardHow: "Watch out for messages that:", cardDo: "What to do:", cardMsg: "The message (private details hidden):",
      cardFoot: "Check any message free, on your phone", cardBy: "Made by the ByteBusters team at Yewa College, Ilaro",
      waIntro: { high: "I got a message that looks like a scam (HIGH risk).", medium: "I got a message with some scam warning signs (MEDIUM risk).", low: "A reminder to check messages before you click or pay." } },
    pcm: { flagsTitle: "Red flag wey we see", none: "We no see the common red flags. E no mean say e safe: still check who send am.",
      words: "Words wey show am:", nextTitle: "Wetin you go do next", tipsTitle: "Quick tips", read: "🔊 Read am loud", stop: "⏹ Stop",
      score: "Warning points", note: "Na learning tool wey students build. E fit miss scam and e fit make mistake. If you no sure: stop, no share, ask big person wey you trust.",
      cardTitle: "SCAM WARNING", cardSafe: "SHINE YOUR EYE", cardHow: "Make you watch out for message wey:", cardDo: "Wetin to do:", cardMsg: "The message (we hide private details):",
      cardFoot: "Check any message free, for your phone", cardBy: "Na ByteBusters team for Yewa College, Ilaro build am",
      waIntro: { high: "I get message wey be like scam (HIGH risk).", medium: "I get message wey get some scam warning signs (MEDIUM risk).", low: "Reminder: check message before you click or pay." } }
  };
  var TIPS = {
    en: (typeof QUICK_TIPS !== "undefined" ? QUICK_TIPS : []).slice(),   // from js/data.js
    pcm: ["Shine your eye for message wey you no expect, even if e look like say e from office.",
      "No ever give anybody your PIN, password, OTP or BVN. Even \"customer care\" no suppose ask.",
      "Check link before you click am. Better still, type the real address by yourself.",
      "Look for spelling mistake, strange number and people wey dey rush you.",
      "If e too sweet to be true, e fit be scam.",
      "Talk to big person wey you trust before you send money or your details."]
  };
  var SAMPLES = [
    "Dear Costumer, your Kudikudi Bank acc0unt has been SUSPENDED!!! Verify within 30 minutes at bit.ly/kudi-fix and enter your OTP and BVN to reactivate.",
    "Congratulations! You have been selected for a work-from-home typing job. Earn N15,000 daily. Pay N3,000 registration fee to my personal account to start today.",
    "Hello, this is the EFCC. Your BVN is linked to fraud. Pay N50,000 into this account to clear your name. Do not tell anyone or you will be arrested.",
    "Hi Aunty, the choir practice has moved to 5pm on Saturday at the church hall. See you there."
  ];

  /* ---------- PART 1 + 2: check and draw the result ---------- */
  function check() {
    var text = $("chkText").value.trim();
    var box = $("chkResult");
    stopSpeaking();
    if (text.length < 12) {
      box.innerHTML = '<div class="chk-empty">' + (lang === "pcm" ? "Abeg paste the whole message (at least one full sentence)." : "Please paste the whole message (at least one full sentence).") + "</div>";
      $("chkShare").hidden = true; last = null; return;
    }
    last = { text: text, result: ScamCheck.analyse(text, typeof RED_FLAGS !== "undefined" ? RED_FLAGS : []) };
    draw();
    if (window.innerWidth < 720) box.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function draw() {
    if (!last) return;
    var r = last.result, w = ScamCheck.words(r, lang), t = UI[lang];
    var pos = Math.min(96, 6 + r.score * 7);
    $("chkResult").innerHTML =
      '<div class="card chk-out chk-' + r.level + '">' +
      '<div class="risk ' + r.level + '" id="chkLevel">' + esc(w.level) + '</div>' +
      '<div class="meter" role="img" aria-label="' + esc(t.score) + ': ' + r.score + '"><i style="left:' + pos + '%"></i></div>' +
      '<p class="note">' + esc(t.score) + ': <b>' + r.score + '</b> (6 or more = high, 3 to 5 = medium)</p>' +
      '<div class="row chk-row"><button class="btn" type="button" id="chkRead" aria-pressed="false">' + t.read + '</button><button class="btn ghost" type="button" id="chkStop" hidden>' + t.stop + '</button></div>' +
      '<h2 class="chk-h">' + esc(t.flagsTitle) + ' (' + w.flags.length + ')</h2>' +
      (w.flags.length ? '<ul class="flags">' + w.flags.map(function (f) {
        return '<li><b>' + esc(f.name) + '</b><br>' + esc(f.why) + (f.hits.length ? '<br><small>' + esc(t.words) + ' ' + f.hits.map(function (h) { return '“' + esc(h) + '”'; }).join(", ") + '</small>' : '') + '</li>';
      }).join("") + '</ul>' : '<p>' + esc(t.none) + '</p>') +
      '<div class="highlight">' + highlight(last.text, r.flags) + '</div>' +
      '<h2 class="chk-h">' + esc(t.nextTitle) + '</h2><ol class="chk-next">' + w.next.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join("") + '</ol>' +
      '<p class="note">' + esc(t.note) + '</p></div>';
    $("chkRead").onclick = function () { speak(spoken(w)); };
    $("chkStop").onclick = stopSpeaking;
    if (!("speechSynthesis" in window)) $("chkRead").hidden = true;
    $("chkShare").hidden = false;
    drawCard();
  }

  function highlight(text, flags) {
    var html = esc(text);
    var all = [];
    flags.forEach(function (f) { f.hits.forEach(function (h) { if (h.length > 1 && all.indexOf(h) === -1 && h !== "account number in the message" && h !== "CAPITAL LETTERS") all.push(h); }); });
    all.sort(function (a, b) { return b.length - a.length; }).forEach(function (h) {
      var e = esc(h).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      var re = /^[a-z ]+$/i.test(h) ? new RegExp("\\b(" + e + ")\\b", "gi") : new RegExp("(" + e + ")", "gi");
      html = html.replace(re, "\u0001$1\u0002");
    });
    return html.replace(/\u0001/g, "<mark>").replace(/\u0002/g, "</mark>");
  }

  function setLang(next) {
    lang = next === "pcm" ? "pcm" : "en"; save("checklang", lang);
    document.querySelectorAll("[data-lang]").forEach(function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-lang") === lang ? "true" : "false"); });
    stopSpeaking(); drawTips(); draw();
  }

  function drawTips() {
    var t = UI[lang];
    $("chkTipsTitle").textContent = t.tipsTitle;
    $("chkTips").innerHTML = TIPS[lang].map(function (s) { return "<li>" + esc(s) + "</li>"; }).join("");
    $("chkTipsRead").textContent = t.read;
  }

  /* ---------- PART 3: read aloud ---------- */
  function spoken(w) {
    return [w.level + "."].concat(w.flags.map(function (f) { return f.name + ". " + f.why; }), [UI[lang].nextTitle + "."], w.next).join(" ");
  }
  function pickVoice() {
    var vs = window.speechSynthesis.getVoices() || [];
    var order = ["en-NG", "en-GB", "en-ZA", "en-KE", "en-US", "en"];
    for (var i = 0; i < order.length; i++) {
      for (var j = 0; j < vs.length; j++) if ((vs[j].lang || "").replace("_", "-").indexOf(order[i]) === 0) return vs[j];
    }
    return null;
  }
  function speak(text) {
    if (!("speechSynthesis" in window)) return;
    var s = window.speechSynthesis; s.cancel();
    var voice = pickVoice();
    // Some phones stop long speech half-way, so we speak one sentence at a time
    var parts = text.replace(/[“”"]/g, "").match(/[^.!?]+[.!?]*/g) || [text];
    parts.forEach(function (p, i) {
      var u = new SpeechSynthesisUtterance(p.trim());
      if (voice) { u.voice = voice; u.lang = voice.lang; } else u.lang = "en-NG";
      u.rate = 0.92;
      if (i === parts.length - 1) u.onend = function () { reading(false); };
      s.speak(u);
    });
    reading(true);
  }
  function stopSpeaking() { if ("speechSynthesis" in window) window.speechSynthesis.cancel(); reading(false); }
  function reading(on) {
    ["chkRead", "chkTipsRead"].forEach(function (id) { var b = $(id); if (b) b.setAttribute("aria-pressed", on ? "true" : "false"); });
    var st = $("chkStop"); if (st) st.hidden = !on;
    var st2 = $("chkTipsStop"); if (st2) st2.hidden = !on;
  }

  /* ---------- PART 4: Warn my family (picture card + WhatsApp text) ---------- */
  function shareLines() {
    var r = last.result, w = ScamCheck.words(r, lang), t = UI[lang];
    var flags = w.flags.slice(0, 4);
    var include = $("chkInclude").checked;
    var msg = include ? ScamCheck.hidePrivate(last.text).slice(0, 280) + (last.text.length > 280 ? "…" : "") : "";
    return { r: r, w: w, t: t, flags: flags, msg: msg };
  }

  function wrap(ctx, text, maxW) {
    var words = String(text).split(/\s+/), lines = [], line = "";
    words.forEach(function (word) {
      var test = line ? line + " " + word : word;
      if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = word; } else line = test;
    });
    if (line) lines.push(line);
    return lines;
  }

  function drawCard() {
    var c = $("chkCanvas"); if (!c || !c.getContext || !last) return;
    var d = shareLines(), ctx = c.getContext("2d"), W = 1080, H = 1350, P = 70, y;
    var danger = d.r.level !== "low";
    var F = "system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif";
    ctx.fillStyle = "#F4F8FD"; ctx.fillRect(0, 0, W, H);
    // top band
    ctx.fillStyle = danger ? "#B42318" : "#12305A"; ctx.fillRect(0, 0, W, 230);
    ctx.fillStyle = "#fff"; ctx.font = "800 82px " + F; ctx.textBaseline = "top";
    ctx.fillText((danger ? "⚠ " : "🛡 ") + (danger ? d.t.cardTitle : d.t.cardSafe), P, 50);
    ctx.font = "600 38px " + F; ctx.fillStyle = "#FFE3E1";
    if (!danger) ctx.fillStyle = "#CFE3FF";
    ctx.fillText(d.w.level, P, 150);
    // how it works
    y = 280; ctx.fillStyle = "#12305A"; ctx.font = "800 46px " + F; ctx.fillText(d.t.cardHow, P, y); y += 70;
    var room = d.msg ? 4 : 5;
    d.flags.slice(0, room).forEach(function (f) {
      ctx.fillStyle = "#E5484D"; ctx.beginPath(); ctx.arc(P + 14, y + 22, 12, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#16243A"; ctx.font = "700 40px " + F;
      wrap(ctx, f.name, W - P * 2 - 50).slice(0, 2).forEach(function (l) { ctx.fillText(l, P + 46, y); y += 50; });
      y += 14;
    });
    if (!d.flags.length) { ctx.fillStyle = "#16243A"; ctx.font = "600 38px " + F; wrap(ctx, d.t.none, W - P * 2).forEach(function (l) { ctx.fillText(l, P, y); y += 48; }); }
    // what to do
    y += 16; ctx.fillStyle = "#12305A"; ctx.font = "800 46px " + F; ctx.fillText(d.t.cardDo, P, y); y += 66;
    ctx.font = "600 36px " + F; ctx.fillStyle = "#16243A";
    d.w.next.slice(0, d.msg ? 2 : 3).forEach(function (s) {
      ctx.fillStyle = "#2EAE6B"; ctx.fillText("✓", P, y); ctx.fillStyle = "#16243A";
      wrap(ctx, s, W - P * 2 - 50).slice(0, 2).forEach(function (l) { ctx.fillText(l, P + 46, y); y += 46; });
      y += 10;
    });
    // optional message (only when the person ticks the box)
    if (d.msg) {
      y += 10; ctx.font = "italic 30px " + F;
      var lines = wrap(ctx, "“" + d.msg + "”", W - P * 2 - 40).slice(0, 5);
      var boxH = 60 + lines.length * 40;
      ctx.fillStyle = "#fff"; ctx.strokeStyle = "#DCE6F2"; ctx.lineWidth = 3;
      ctx.fillRect(P, y, W - P * 2, boxH); ctx.strokeRect(P, y, W - P * 2, boxH);
      ctx.fillStyle = "#5A6B82"; ctx.font = "700 26px " + F; ctx.fillText(d.t.cardMsg, P + 20, y + 14);
      ctx.fillStyle = "#16243A"; ctx.font = "italic 30px " + F;
      lines.forEach(function (l, i) { ctx.fillText(l, P + 20, y + 52 + i * 40); });
    }
    // footer
    ctx.fillStyle = "#12305A"; ctx.fillRect(0, H - 170, W, 170);
    ctx.fillStyle = "#FFE08A"; ctx.font = "800 36px " + F; ctx.fillText(d.t.cardFoot + ":", P, H - 145);
    ctx.fillStyle = "#fff"; ctx.font = "700 38px " + F; ctx.fillText(SITE.replace(/^https?:\/\//, ""), P, H - 98);
    ctx.fillStyle = "#CFE3FF"; ctx.font = "500 26px " + F; ctx.fillText(d.t.cardBy, P, H - 48);
  }

  function waText() {
    var d = shareLines();
    var lines = ["⚠️ " + (d.r.level === "low" ? d.t.cardSafe : d.t.cardTitle) + " (Scam Shield)", d.t.waIntro[d.r.level], ""];
    if (d.flags.length) { lines.push(d.t.cardHow); d.flags.forEach(function (f) { lines.push("• " + f.name); }); lines.push(""); }
    lines.push(d.t.cardDo); d.w.next.slice(0, 3).forEach(function (s) { lines.push("✓ " + s); });
    if (d.msg) { lines.push("", d.t.cardMsg, "“" + d.msg + "”"); }
    lines.push("", d.t.cardFoot + ": " + SITE);
    return lines.join("\n");
  }

  function note(msg) { $("chkShareNote").textContent = msg; }

  function initShare() {
    $("chkInclude").addEventListener("change", drawCard);
    $("chkDownload").onclick = function () {
      var c = $("chkCanvas");
      c.toBlob(function (blob) {
        var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "scam-warning.png";
        document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
        note(lang === "pcm" ? "The picture don save. Send am for WhatsApp." : "Picture saved. Send it on WhatsApp or your status.");
      }, "image/png");
    };
    $("chkSharePic").onclick = function () {
      $("chkCanvas").toBlob(function (blob) {
        var file = typeof File === "function" ? new File([blob], "scam-warning.png", { type: "image/png" }) : null;
        if (file && navigator.canShare && navigator.canShare({ files: [file] })) navigator.share({ files: [file], text: waText() }).catch(function () {});
        else $("chkDownload").click();
      }, "image/png");
    };
    $("chkWhatsApp").onclick = function () { window.open("https://wa.me/?text=" + encodeURIComponent(waText()), "_blank", "noopener"); };
    $("chkCopy").onclick = function () {
      var t = waText();
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(function () { note(lang === "pcm" ? "E don copy. Paste am for WhatsApp." : "Copied. Paste it in WhatsApp."); });
      else { $("chkWaPreview").hidden = false; $("chkWaPreview").value = t; $("chkWaPreview").select(); }
    };
  }

  /* ---------- start ---------- */
  var sampleN = 0;
  $("chkBtn").addEventListener("click", check);
  $("chkSample").addEventListener("click", function () { $("chkText").value = SAMPLES[sampleN++ % SAMPLES.length]; check(); });
  $("chkClear").addEventListener("click", function () { $("chkText").value = ""; $("chkResult").innerHTML = ""; $("chkShare").hidden = true; last = null; stopSpeaking(); $("chkText").focus(); });
  document.querySelectorAll("[data-lang]").forEach(function (b) { b.addEventListener("click", function () { setLang(b.getAttribute("data-lang")); }); });
  $("chkTipsRead").addEventListener("click", function () { speak(UI[lang].tipsTitle + ". " + TIPS[lang].join(" ")); });
  $("chkTipsStop").addEventListener("click", stopSpeaking);
  if (!("speechSynthesis" in window)) { $("chkTipsRead").hidden = true; $("chkNoVoice").hidden = false; }
  else if (window.speechSynthesis.onvoiceschanged !== undefined) window.speechSynthesis.onvoiceschanged = function () {};
  initShare();
  setLang(lang);
  window.addEventListener("pagehide", stopSpeaking);
})();
