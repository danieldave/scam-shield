/* =====================================================================
   Scam Shield - check-rules.js  (the "Check a message" brain)
   ---------------------------------------------------------------------
   Runs ONLY on your phone. It never sends the message anywhere.

   STEP 1  Our 13 warning signs from js/data.js, read carefully by
           js/checker.js (it knows "No BVN required" is not a request).
   STEP 2  Seven extra clues that need more than a word list:
             shortlink   - a hidden (shortened) link like bit.ly
             oddlink     - a strange link: numbers only, odd endings,
                           or words like "verify" / "claim" in the address
             spelling    - spelling tricks: "acc0unt", "Costumer"
             personal    - pay into a PERSON'S account, not a company
             official    - uses the name of a bank, EFCC, CBN, NIMC, JAMB,
                           WAEC, NYSC or an employer
             jobloan     - a job or loan that wants a fee first
             shouting    - LOUD CAPITAL LETTERS and !!!
   STEP 3  Add up the points (weights) -> LOW, MEDIUM or HIGH.
           Same cut-offs as the Verify page: 6+ HIGH, 3+ MEDIUM.
   STEP 4  Every clue has a short "why" and "what to do" in English
           AND Nigerian Pidgin, so the result can be read aloud.

   Used by /check/ in the browser and by tools/test.js.
   ===================================================================== */
(function (root) {
  "use strict";
  var plain = function (t) { return String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, ""); };

  // ---------- the words for each warning sign (English + Pidgin) ----------
  // name = short title, why = one or two sentences a 10-year-old can explain
  var INFO = {
    secret:    { en: ["Asks for your PIN, OTP, BVN or password", "These codes are the keys to your money. No real bank, network or office will ever ask you for them."],
                 pcm: ["E dey ask for your PIN, OTP, BVN or password", "Na these codes be the key to your money. Real bank, network or office no go ever ask you for am."] },
    pay:       { en: ["Asks you to pay or send money", "Scammers always end with a request for money: a fee, a deposit or airtime."],
                 pcm: ["E dey ask you to pay or send money", "Scammer go always ask for money for the end: fee, deposit or airtime."] },
    urgent:    { en: ["Rushes you with a deadline or a threat", "\"Blocked in 30 minutes\" is a trick to stop you from thinking or asking someone."],
                 pcm: ["E dey rush you with deadline or threat", "\"Dem go block am in 30 minutes\" na trick so you no go think or ask person."] },
    prize:     { en: ["Prize, win or something free", "You cannot win a prize you never entered. \"Free\" gifts are bait."],
                 pcm: ["Prize, win or free something", "You no fit win prize wey you no enter for. \"Free\" gift na bait."] },
    freemoney: { en: ["Free money from \"government\" or a big company", "Real government help is announced on official .gov.ng websites, not in forwarded messages."],
                 pcm: ["Free money from \"government\" or big company", "Real government help dey for official .gov.ng website, no be for forward message."] },
    fakealert: { en: ["Says money was \"sent\": check your OWN bank app", "A screenshot or SMS is not money. Only your real balance in your bank app counts."],
                 pcm: ["E talk say dem \"don send\" money: check your OWN bank app", "Screenshot or SMS no be money. Na only your real balance for your bank app you go believe."] },
    chain:     { en: ["Asks you to share or forward it", "Scams spread when people forward them. Do not pass it on to your groups."],
                 pcm: ["E dey ask you to share or forward am", "Na forward dey spread scam. No send am go your groups."] },
    toogood:   { en: ["Too good to be true (big money, no risk)", "Money does not double in a week. \"Guaranteed\" profit is a lie."],
                 pcm: ["E too sweet to be true (big money, no risk)", "Money no dey double for one week. \"Guaranteed\" profit na lie."] },
    link:      { en: ["Has a link to click", "Links in surprise messages can open fake pages that steal your details. Type the real address yourself."],
                 pcm: ["Link dey inside to click", "Link for message wey you no expect fit open fake page wey go steal your details. Type the real address by yourself."] },
    secrecy:   { en: ["Asks you to keep it secret", "Scammers want you alone. Real offices never say \"don't tell anyone\"."],
                 pcm: ["E dey tell you make you hide am", "Scammer want make you dey alone. Real office no dey talk say \"no tell anybody\"."] },
    identity:  { en: ["\"It's me\", new number, or a fake official", "Anyone can copy a name or photo. Call the person or office on the number you already know."],
                 pcm: ["\"Na me\", new number, or fake official", "Anybody fit copy name or picture. Call the person or office for the number wey you don know before."] },
    control:   { en: ["Wants you to install an app or share your screen", "These apps let a stranger see your codes and control your phone."],
                 pcm: ["E want make you install app or share your screen", "These apps go let stranger see your codes and control your phone."] },
    love:      { en: ["Love or friendship that turns to money", "Someone you only know online who quickly needs money is a common trap."],
                 pcm: ["Love or friendship wey turn to money matter", "Person wey you know only for online, wey quick-quick need money, na common trap."] },
    shortlink: { en: ["Hidden link (shortened address)", "Short links like bit.ly hide where they really go. You cannot see if it is a fake page."],
                 pcm: ["Link wey dem hide (short address)", "Short link like bit.ly dey hide where e dey really go. You no fit know if na fake page."] },
    oddlink:   { en: ["Strange web address", "The address has odd endings, only numbers, or words like \"verify\" or \"claim\". Real companies use their own simple address."],
                 pcm: ["Web address wey no correct", "The address get strange ending, na only numbers, or e get words like \"verify\" or \"claim\". Real company dey use their own simple address."] },
    spelling:  { en: ["Spelling tricks", "Words like \"acc0unt\" (with a zero) or \"Costumer\" are tricks to fool filters, or signs of a fake sender."],
                 pcm: ["Spelling wuruwuru", "Words like \"acc0unt\" (with zero) or \"Costumer\" na trick to pass filter, or sign say na fake sender."] },
    personal:  { en: ["Pay into a person's account", "Real companies and offices are paid through their official channels, not into one person's account."],
                 pcm: ["Pay enter one person account", "Real company or office no dey collect money for one person account. Dem get official way."] },
    official:  { en: ["Uses the name of a bank, EFCC, CBN, an office or an employer", "Scammers borrow big names to scare or impress you. Check with the real office yourself, using its official number or website."],
                 pcm: ["E dey use the name of bank, EFCC, CBN, office or employer", "Scammer dey borrow big name to scare you or make you believe. Check with the real office by yourself, with their official number or website."] },
    jobloan:   { en: ["Job or loan that wants a fee first", "A real employer pays you. A real lender does not ask for a fee before giving you the loan."],
                 pcm: ["Job or loan wey want make you pay first", "Real employer na im dey pay you. Real loan people no dey collect fee before dem give you loan."] },
    shouting:  { en: ["LOUD capital letters and !!!", "Shouting and many !!! are used to excite or scare you so you act fast."],
                 pcm: ["Big CAPITAL letters and !!!", "Dem dey shout with capital letters and plenty !!! so you go jump am quick."] }
  };

  // ---------- STEP 2: the extra clues ----------
  var SHORTENERS = ["bit.ly", "bitly.com", "tinyurl.com", "t.co", "goo.gl", "cutt.ly", "rb.gy", "is.gd", "v.gd", "ow.ly", "shorturl.at", "tiny.cc", "s.id", "rebrand.ly", "t.ly", "shorte.st", "tr.im", "bl.ink", "lnkd.in"];
  var ODD_ENDINGS = ["xyz", "top", "online", "site", "click", "live", "tk", "ml", "ga", "cf", "gq", "icu", "buzz", "vip", "club", "win", "loan", "work", "rest", "cam", "monster", "link", "shop"];
  var TLDS = "com|net|org|ng|info|biz|xyz|top|online|site|click|live|shop|app|io|co|me|ly|gl|gd|at|cc|id|tk|ml|ga|cf|gq|icu|buzz|vip|club|win|loan|work|rest|cam|monster|link|store|website|ru|cn|example|in|uk|us";
  var URL_RE = new RegExp("\\b((?:https?:\\/\\/)?(?:\\d{1,3}(?:\\.\\d{1,3}){3}|(?:[a-z0-9-]+\\.)+(?:" + TLDS + "))(?::\\d+)?(?:\\/[^\\s<>\"']*)?)", "gi");
  var BAIT_IN_ADDRESS = /(verify|verification|secure|login|signin|update|claim|bonus|promo|grant|reward|free|gift|unlock|reactivat|confirm|support|helpdesk|recover|winner|cashout|payout|airdrop)/;
  // Words scammers disguise with numbers: "acc0unt", "b4nk", "passw0rd"
  var TRAP_WORDS = ["account", "bank", "verify", "password", "login", "secure", "security", "update", "customer", "alert", "bonus", "winner", "free", "transfer", "payment", "official", "support", "wallet", "reward", "claim", "credit", "debit", "loan", "naira"];
  var MISSPELT = ["costumer", "custormer", "acount", "accout", "verfy", "verifcation", "verfication", "recieve", "recieved", "pasword", "passwrd", "secuirty", "suspention", "bnak", "offical", "goverment", "minstry", "benefitiary", "beneficary", "congradulations", "immediatly", "imediately", "transfered"];
  var OFFICIALS = ["bank", "efcc", "cbn", "central bank", "nimc", "ncc", "jamb", "waec", "neco", "nysc", "customs", "firs", "police", "nafdac", "federal government", "fg ", "ministry", "hr manager", "hr department", "human resource", "recruitment team", "recruitment officer", "your employer", "the management", "ceo"];
  var PERSONAL = ["personal account", "my account", "my acct", "my acc", "this account", "this acct", "account name", "acct name", "acc name", "acct no", "acc no", "a/c no", "a/c:", "pay into", "pay to this", "send to this number", "my opay", "my palmpay", "my moniepoint", "my wallet"];
  var JOB_WORDS = ["job", "vacancy", "vacancies", "employment", "recruit", "hiring", "work from home", "part time", "part-time", "data entry", "typing", "salary", "loan", "lend", "lender", "credit facility", "grant", "scholarship", "visa"];
  var FEE_WORDS = ["fee", "registration", "processing", "insurance", "activation", "upfront", "pay first", "form fee", "charges", "commission", "deposit", "pay ₦", "pay n", "send ₦"];
  var ASK = /\b(pay|send|transfer|deposit|drop|sow|paying|remit|credit)\b/;

  var hasWord = function (text, w) {
    var esc = w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return /^[a-z ]+$/.test(w) ? new RegExp("\\b" + esc + "\\b").test(text) : text.indexOf(w) !== -1;
  };
  var deleet = function (w) { return w.replace(/0/g, "o").replace(/1/g, "i").replace(/3/g, "e").replace(/4/g, "a").replace(/5/g, "s").replace(/@/g, "a").replace(/\$/g, "s"); };

  function links(raw) {
    var out = [], m, re = new RegExp(URL_RE.source, "gi");
    while ((m = re.exec(raw))) {
      var u = m[1].replace(/[.,;:!?)]+$/, "");
      var host = u.replace(/^https?:\/\//i, "").split(/[\/:?#]/)[0].toLowerCase();
      if (/^\d+(\.\d+)?$/.test(host)) continue;                      // "2.5" is a number, not a link
      out.push({ url: u, host: host });
    }
    return out;
  }

  function extraFlags(raw, baseIds) {
    var low = plain(raw).toLowerCase(), found = [];
    var add = function (id, weight, hits) { if (hits.length) found.push({ id: id, weight: weight, hits: hits.filter(function (h, i, a) { return a.indexOf(h) === i; }).slice(0, 6) }); };
    var L = links(raw);

    add("shortlink", 2, L.filter(function (l) { return SHORTENERS.indexOf(l.host.replace(/^www\./, "")) !== -1; }).map(function (l) { return l.url; }));
    add("oddlink", 2, L.filter(function (l) {
      var h = l.host.replace(/^www\./, ""), end = h.split(".").pop();
      if (SHORTENERS.indexOf(h) !== -1 || /\.gov\.ng$/.test(h)) return false;
      return /^\d{1,3}(\.\d{1,3}){3}$/.test(h) || ODD_ENDINGS.indexOf(end) !== -1 || BAIT_IN_ADDRESS.test(h) || (h.match(/-/g) || []).length >= 2 || /@/.test(l.url);
    }).map(function (l) { return l.url; }));

    var spell = [];
    (low.match(/[a-z0-9@$]{4,}/g) || []).forEach(function (w) {
      if (/[a-z]/.test(w) && /[0-9@$]/.test(w) && !/^\d/.test(w) && TRAP_WORDS.indexOf(deleet(w)) !== -1) spell.push(w);
    });
    MISSPELT.forEach(function (w) { if (hasWord(low, w)) spell.push(w); });
    add("spelling", 2, spell);

    var personalHits = PERSONAL.filter(function (w) { return hasWord(low, w); });
    if (/\b(acct|account|acc|a\/c)\b[^.\n]{0,25}\b\d{10}\b/.test(low)) personalHits.push("account number in the message");
    if (personalHits.length && ASK.test(low)) add("personal", 3, personalHits);

    if (baseIds.indexOf("identity") === -1) add("official", 2, OFFICIALS.filter(function (w) { return hasWord(low, w.trim()) || (w === "fg " && /\bfg\b/.test(low)); }).map(function (w) { return w.trim(); }));

    var jobHit = JOB_WORDS.filter(function (w) { return hasWord(low, w); }), feeHit = FEE_WORDS.filter(function (w) { return hasWord(low, w); });
    if (jobHit.length && feeHit.length) add("jobloan", 2, jobHit.slice(0, 2).concat(feeHit.slice(0, 2)));

    var letters = raw.replace(/[^A-Za-z]/g, ""), caps = raw.replace(/[^A-Z]/g, "").length;
    var loud = [];
    if (letters.length >= 30 && caps / letters.length > 0.45) loud.push("CAPITAL LETTERS");
    if (/!{2,}/.test(raw)) loud.push("!!!");
    add("shouting", 1, loud);
    return found;
  }

  // ---------- STEP 4: what to do next ----------
  var NEXT = {
    en: {
      high: ["Do not click, reply, call or pay.", "Never send a PIN, OTP, BVN or password to anyone.", "Check with the real company or office using a number or app you already trust.", "Show the message to a trusted adult.", "Block and report the sender inside the app, then delete it."],
      medium: ["Pause. Do not click or pay yet.", "Check who really sent it, using a number or app you already trust.", "Ask a trusted adult before you do anything."],
      low: ["We found few warning signs, but that does not prove it is safe.", "If it asks for money or codes later, stop and check again.", "When in doubt, ask a trusted adult."],
      secret: "If you already shared a code, call your bank now on the number on your card or in its official app.",
      pay: "If you already paid, call your bank at once and ask them to stop the transfer. Keep screenshots."
    },
    pcm: {
      high: ["No click, no reply, no call, no pay.", "No ever send PIN, OTP, BVN or password give anybody.", "Check with the real company or office with number or app wey you don trust before.", "Show the message to big person wey you trust.", "Block the person, report am for the app, then delete am."],
      medium: ["Hold on small. No click or pay yet.", "Find out who really send am, with number or app wey you don trust before.", "Ask big person wey you trust before you do anything."],
      low: ["We no see plenty warning sign, but e no mean say e safe.", "If e later ask for money or code, stop and check again.", "If you no sure, ask big person wey you trust."],
      secret: "If you don already give dem code, call your bank now-now with the number for your card or for their official app.",
      pay: "If you don already pay, call your bank sharp-sharp make dem stop the transfer. Keep the screenshot."
    }
  };
  var LEVEL_WORDS = {
    en: { high: "HIGH RISK: this looks like a scam", medium: "MEDIUM RISK: be careful", low: "LOW RISK: few warning signs found" },
    pcm: { high: "HIGH RISK: e be like scam", medium: "MEDIUM RISK: shine your eye", low: "LOW RISK: we no see plenty warning sign" }
  };

  // ---------- put it all together ----------
  function analyse(raw, RED_FLAGS) {
    var Checker = root.ScamChecker;
    var base = Checker && RED_FLAGS ? Checker.findFlags(raw, RED_FLAGS) : [];
    var flags = base.map(function (f) { return { id: f.flag.id, weight: f.flag.weight, hits: f.hits.map(function (h) { return h.trim(); }) }; });
    var ids = flags.map(function (f) { return f.id; });
    extraFlags(raw, ids).forEach(function (f) { flags.push(f); });
    var score = flags.reduce(function (n, f) { return n + f.weight; }, 0);
    var level = score >= 6 ? "high" : score >= 3 ? "medium" : "low";
    flags.sort(function (a, b) { return b.weight - a.weight; });
    return { level: level, score: score, flags: flags };
  }

  // The words to show (and read aloud) for one result, in "en" or "pcm"
  function words(result, lang) {
    lang = lang === "pcm" ? "pcm" : "en";
    var ids = result.flags.map(function (f) { return f.id; });
    var next = NEXT[lang][result.level].slice();
    if (ids.indexOf("secret") !== -1) next.push(NEXT[lang].secret);
    if (ids.indexOf("pay") !== -1 || ids.indexOf("personal") !== -1) next.push(NEXT[lang].pay);
    return {
      level: LEVEL_WORDS[lang][result.level],
      flags: result.flags.map(function (f) { var i = INFO[f.id] && INFO[f.id][lang]; return { id: f.id, name: i ? i[0] : f.id, why: i ? i[1] : "", hits: f.hits }; }),
      next: next
    };
  }

  // Hide phone numbers, emails and long account numbers (used before the message goes on a share card)
  function hidePrivate(text) {
    return String(text).replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, "[email hidden]")
      .replace(/\+?\d[\d\s-]{6,}\d/g, "[number hidden]");
  }

  root.ScamCheck = { analyse: analyse, words: words, links: links, hidePrivate: hidePrivate, INFO: INFO, NEXT: NEXT, LEVEL_WORDS: LEVEL_WORDS };
})(typeof window !== "undefined" ? window : globalThis);
