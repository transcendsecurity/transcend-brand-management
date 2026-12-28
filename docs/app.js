/* Pocket Brand Manager · Transcend Security
   Runs entirely in the browser. Uploaded files never leave the device.
   Rules come from ../transcend-brand-reference.md plus the Brand Manager's rulings. */
(function () {
  'use strict';

  // ---------- Settings ----------
  // Teams workflow address ("Post to a channel when a webhook request is received"). Reports are posted to that channel.
  // Leave empty to offer "Copy report for Marketing" instead.
  var WORKFLOW_URL = 'https://defaulte8aec70aa66940b0ad5538c2b45835.33.environment.api.powerplatform.com:443/powerautomate/automations/direct/cu/05/workflows/22b1c7533a3f40b99e1c50d58d8bd987/triggers/manual/paths/invoke?api-version=1&sp=%2Ftriggers%2Fmanual%2Frun&sv=1.0&sig=8kBWW55AcZfj3Zyn929ehOvh414_e4ZP_hjeKX9vBx8';
  // The living Brand Guidelines. Share it with "Anyone with the link" so people without Claude can open it.
  var BRAND_GUIDELINES_URL = 'https://claude.ai/artifact/AQnqEkgVaVSmwWDgK1ySE5';
  // The rules the checks use, published next to the app by .github/workflows/pages.yml.
  var REFERENCE_URL = 'brand-reference.md';
  var PDFJS = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
  var PDFJS_WORKER = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';

  // ---------- Brand data ----------
  var PALETTE = [
    ['Transcend Blue', '#0500b3'], ['Mega Blue', '#0600dd'], ['Ciel Blue', '#0ab8ed'], ['Chrome', '#e1e1e1'],
    ['Black', '#000000'], ['Cloud', '#f6f6f6'], ['White', '#ffffff'], ['American Jean', '#000053'], ['Amiri Blue', '#030114'],
    ['G-Shock', '#e35a15'], ['Blaze', '#ff5f15'], ['Mega Blue 400', '#040085'], ['Mega Blue 20', '#3833e4'],
    ['Mega Blue 40', '#6a66eb'], ['Mega Blue airy', '#e6e6fc'], ['Ciel Blue 400', '#066e8e'], ['Ciel Blue 300', '#0781a6'],
    ['Ciel Blue 200', '#0893be'], ['Ciel Blue 20', '#3bc6f1'], ['Ciel Blue 40', '#6cd4f4'], ['Ciel Blue 60', '#9de3f8'],
    ['Ciel Blue airy', '#e7f8fd'], ['Carbon', '#1d1d1d'], ['Shade', '#707070'], ['Dingy', '#b3b3b3'], ['Dust Bunny', '#f1f1f1'],
    ['Lite Shadow', '#d0d5de'], ['Shadow', '#59595f'], ['Deep Shade', '#3d3d3d'], ['Storm Gray', '#333a3f'], ['Stormy Gray', '#32343d']
  ].map(function (p) { return { name: p[0], hex: p[1], rgb: hexRgb(p[1]) }; });
  var GSHOCK = hexRgb('#e35a15'), BLAZE = hexRgb('#ff5f15');

  var SHAPES = [
    { id: 'feed', label: 'Feed post', sub: '4:5', w: 1080, h: 1350, platform: 'IG', social: true, art: [22, 28] },
    { id: 'square', label: 'Square post', sub: '1:1', w: 1080, h: 1080, platform: 'IG', social: true, art: [26, 26] },
    { id: 'story', label: 'Story or Reel', sub: '9:16', w: 1080, h: 1920, platform: 'IG', social: true, art: [16, 30] },
    { id: 'onepager', label: 'One-pager', sub: '8.5 × 11', w: 2550, h: 3300, platform: 'Print', social: false, art: [22, 30] },
    { id: 'print', label: 'Print', sub: 'Any size', platform: 'Print', social: false, art: [30, 22] },
    { id: 'web', label: 'Web or email', sub: 'Any size', platform: 'Web', social: false, art: [34, 18] }
  ];
  var TOPICS = [
    { id: 'service', label: 'A service', slug: 'service', note: '<b>A service picked:</b> Transcend Blue ' + sw('#0500b3') + '#0500b3 leads, and the full logo is used, not the logomark alone.' },
    { id: 'firewatch', label: 'Fire Watch', slug: 'fire-watch', note: '<b>Fire Watch picked:</b> the check expects G-Shock orange ' + sw('#e35a15') + '#e35a15 to lead, with Black ' + sw('#000000') + '#000000 text on it.' },
    { id: 'careers', label: 'Careers or Phoenix office', slug: 'careers', note: '<b>Careers or Phoenix office picked:</b> Ciel Blue ' + sw('#0ab8ed') + '#0ab8ed is for fills and accents. Never use it as text on light grounds.' },
    { id: 'internal', label: 'Internal Document/SOP', slug: 'document', internal: true, note: '<b>Internal Document/SOP picked:</b> the horizontal logo goes top left, and the file name follows the internal pattern, like tss-2026-27_SxTSS_sop_incoming-leads_wip.pdf.' },
    { id: 'event', label: 'Event or partnership', slug: 'event', note: '<b>Event or partnership picked:</b> partner names and badges need the Brand Manager\'s OK before this goes out.' },
    { id: 'notservice', label: 'Not a service', slug: 'post', note: '<b>Not a service picked:</b> the logomark alone is fine here.' },
    { id: 'other', label: 'Something else', slug: 'campaign', wide: true, note: '<b>Something else picked:</b> Transcend Blue ' + sw('#0500b3') + '#0500b3 leads. Ask Marketing if unsure.' }
  ];
  var BANNED = [
    [/\bcheap(er|est)?\b/i, '"cheap"', 'Say what it costs or what it saves instead.'],
    [/\bbudget\b/i, '"budget"', 'Talk about value or a plan tailored to them.'],
    [/\bguarantee(d|s)?\b/i, '"guaranteed"', 'Describe what Transcend does, not a promise.'],
    [/100\s?% (safe|secure)/i, '"100% safe"', 'No absolute claims.'],
    [/\bunbreakable\b/i, '"unbreakable"', 'No absolute claims.'],
    [/growing threat/i, '"growing threat"', 'Lead with the problem already solved, not fear.'],
    [/\b24\/7\b/, '"24/7"', 'Use "around the clock" instead.'],
    [/—/, 'an em dash (—)', 'Use a comma, a period or parentheses.'],
    [/WE[\s.]SEE[\s.-]YOU|WE-SEE[\s.]YOU|\b866[-.\s]WE/i, 'the phone number written differently', 'Write it (866) WE-SEE-YOU or (866) 937-3396.'],
    [/(?:^|[^(\d])866[-.\s)]*937[-.\s]*3396|\(866\)\s*937[.\s]3396/, 'the phone number written differently', 'Write it (866) 937-3396 or (866) WE-SEE-YOU.']
  ];

  // ---------- State ----------
  var REF = { md: '', updated: '', loaded: false, failed: false };
  var S = { file: null, url: '', imgW: 0, imgH: 0, canvas: null, shape: 'feed', topic: null, caption: '', results: null, tab: 'fix', view: 'fixes', self: {}, error: '' };
  var app = document.getElementById('app');
  var input = document.getElementById('file');

  // ---------- Helpers ----------
  function hexRgb(h) { h = h.replace('#', ''); return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]; }
  function rgbHex(c) { return '#' + c.map(function (v) { return ('0' + Math.round(v).toString(16)).slice(-2); }).join(''); }
  function dist(a, b) { var r = (a[0] + b[0]) / 2, dr = a[0] - b[0], dg = a[1] - b[1], db = a[2] - b[2]; return Math.sqrt((2 + r / 256) * dr * dr + 4 * dg * dg + (2 + (255 - r) / 256) * db * db) / 3; }
  function nearest(c) { var best = null, bd = 1e9; PALETTE.forEach(function (p) { var d = dist(c, p.rgb); if (d < bd) { bd = d; best = p; } }); return { p: best, d: bd }; }
  function sw(hex) { return '<span class="sw" style="background:' + hex + '"></span>'; }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function shape() { return SHAPES.filter(function (s) { return s.id === S.shape; })[0]; }
  function topic() { return TOPICS.filter(function (t) { return t.id === S.topic; })[0]; }
  function today() { var d = new Date(); return d.getFullYear() + ('0' + (d.getMonth() + 1)).slice(-2) + ('0' + d.getDate()).slice(-2); }
  function toast(msg) { var t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg; document.body.appendChild(t); setTimeout(function () { t.remove(); }, 2200); }
  function copy(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(text).then(function () { toast('Copied'); }, fallback); } else fallback();
    function fallback() { var ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); toast('Copied'); } catch (e) { toast('Copy did not work. Select the text and copy it.'); } ta.remove(); }
  }

  var ARROW = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M19 12L13 6M19 12L13 18M19 12H5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></path></svg>';
  var CHECK = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true" style="display:block;margin:5px auto 0"><path d="M5 13L9 17L20 6" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"></path></svg>';
  var CHECK_SM = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true" style="vertical-align:-1px;margin-right:3px"><path d="M5 13L9 17L20 6" stroke="#066e8e" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"></path></svg>';

  function topbarWhite() { return '<header class="whitebar"><div class="topbar"><img src="assets/logo-horizontal-black.png" alt="Transcend Security"><span class="badge">Pocket Brand Manager</span></div></header>'; }
  function progress(step) {
    var labels = ['1 · Drop', '2 · Where it runs', step === 3 && S.results && !fixes().length ? '3 · Done' : '3 · Fix'];
    return '<div class="progress"><ol aria-label="Progress">' + labels.map(function (l, i) {
      var n = i + 1, cls = n === 1 ? 'done' : n < step ? 'past' : n === step ? 'now' : '';
      return '<li class="' + cls + '"' + (n === step ? ' aria-current="step"' : '') + '><i></i><span>' + (n === 1 ? CHECK_SM : '') + l + '</span></li>';
    }).join('') + '</ol></div>';
  }
  function guideLink(anchor, label) { return '<a href="#guide-' + anchor + '">Read in the guidelines: ' + label + ARROW + '</a>'; }

  // ---------- Screens ----------
  function home() {
    return '<header class="hero"><div class="topbar"><img src="assets/logo-horizontal-white.png" alt="Transcend Security"><span class="badge">Pocket Brand Manager</span></div>' +
      '<div><h1>Sending out something with the Transcend brand?</h1><p>Drop a design below to check it against the five basics.</p></div></header>' +
      '<main>' +
      '<button class="drop" id="drop" type="button" aria-describedby="drop-hint"><span class="ic" aria-hidden="true"><svg width="22" height="22" viewBox="0 0 24 24" fill="none"><path d="M12 19V5M12 5L6 11M12 5L18 11" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></path></svg></span>' +
      '<span><b>Drop a design to check it</b><span id="drop-hint">or tap to choose a file. PNG, JPG, WebP or PDF.</span></span></button>' +
      (S.error ? '<p class="err" role="alert">' + esc(S.error) + '</p>' : '') +
      '<h2 class="big">The basics</h2><div class="basics">' +
      basic('logo', '<span style="width:24px;height:30px;position:relative;display:block"><i style="position:absolute;left:0;top:0;width:18px;height:5px;background:#0500b3"></i><i style="position:absolute;left:0;bottom:0;width:18px;height:5px;background:#0500b3"></i></span>', 'Logo', 'Top left or bottom left on social. Never stretched or recolored.') +
      basic('color', '<span style="display:grid;grid-template-columns:1fr 1fr;width:56px;height:56px"><i style="background:#0500b3"></i><i style="background:#0ab8ed"></i><i style="background:#e35a15"></i><i style="background:#000053"></i></span>', 'Colors', 'Transcend Blue leads. Orange is for Fire Watch only, with Black text.') +
      basic('fonts', '<span style="font-weight:600;font-size:22px">Aa</span>', 'Fonts', 'Headlines in Microgramma Extd or Inter Bold. Inter for words, Mozilla Text for numbers and phone numbers.') +
      basic('wording', '<span style="font-family:\'Mozilla Text\',sans-serif;font-size:22px;color:#0500b3">“ ”</span>', 'Wording', 'Friendly and confident. No scare tactics, no "guaranteed."') +
      basic('size', '<span style="width:24px;height:30px;border:2px solid #0500b3;border-radius:2px;display:block"></span>', 'Size and file name', 'The right shape for where it runs, named the Transcend way.') + '</div>' +
      '<a class="textlink" href="#guide">Read the full Brand Guidelines</a>' +
      '</main>';
  }
  function basic(anchor, art, title, text) { return '<a class="basic" href="#guide-' + anchor + '"><span class="art" aria-hidden="true">' + art + '</span><span><b>' + title + '</b><span>' + text + '</span></span></a>'; }

  function where() {
    var t = topic();
    return topbarWhite() + progress(2) +
      '<main><a class="back" href="#home">' + ARROW + 'Back</a>' +
      '<div><h1 class="title">Where will it run?</h1><p class="sub">Pick the shape that matches. Feed posts go to Instagram, Facebook or LinkedIn.</p></div>' +
      '<div class="tiles" role="group" aria-label="Where it runs">' + SHAPES.map(function (s) {
        return '<button class="tile" type="button" data-shape="' + s.id + '" aria-pressed="' + (S.shape === s.id) + '"><span class="shape" style="width:' + s.art[0] + 'px;height:' + s.art[1] + 'px"></span><b>' + s.label + '</b><small>' + s.sub + '</small></button>';
      }).join('') + '</div>' +
      '<h2>What\'s it about?</h2>' +
      '<div class="chips" role="group" aria-label="What it is about">' + TOPICS.map(function (o) {
        return '<button class="chip' + (o.wide ? ' wide' : '') + '" type="button" data-topic="' + o.id + '" aria-pressed="' + (S.topic === o.id) + '">' + o.label + '</button>';
      }).join('') + '</div>' +
      (t ? '<p class="note">' + t.note + '</p>' : '') +
      '<div><label class="lab" for="cap">Check the caption too</label><p class="sub" id="cap-hint" style="margin:0 0 8px">Optional. Paste the post copy to check it against the Transcend voice and word list.</p>' +
      '<textarea id="cap" aria-describedby="cap-hint" placeholder="Paste the caption or post copy">' + esc(S.caption) + '</textarea></div>' +
      '</main><div class="footer"><button class="btn" type="button" id="run"' + (S.topic ? '' : ' disabled aria-disabled="true"') + '>Check my design</button>' +
      (S.topic ? '' : '<p class="caption" style="margin:0">Pick what it\'s about to run the check.</p>') + '</div>';
  }

  function fixes() { return S.results ? S.results.filter(function (r) { return r.status === 'fix' || (r.status === 'self' && S.self[r.id] !== 'yes'); }) : []; }
  function passes() { return S.results ? S.results.filter(function (r) { return r.status === 'pass' || (r.status === 'self' && S.self[r.id] === 'yes'); }) : []; }
  function meta() { var t = topic(), s = shape(); return (t ? t.label : '') + ' · ' + s.label; }

  function fixScreen() {
    var fx = fixes(), ps = passes();
    if (!fx.length) { location.hash = '#done'; return ''; }
    var list = S.tab === 'fix' ? '<div class="cards">' + fx.map(fixCard).join('') + '</div>' : passList(ps);
    return topbarWhite() + progress(3) +
      '<main><div><h1 class="title">' + fx.length + ' change' + (fx.length === 1 ? '' : 's') + ' to make</h1><p class="sub">' + esc(meta()) + '. Fix these, then check again.</p></div>' +
      '<div class="tabs" role="tablist" aria-label="Results"><button class="tab" role="tab" data-tab="fix" aria-selected="' + (S.tab === 'fix') + '">To fix <span class="count fix">' + fx.length + '</span></button>' +
      '<button class="tab" role="tab" data-tab="pass" aria-selected="' + (S.tab === 'pass') + '">Passing <span class="count pass">' + ps.length + '</span></button></div>' +
      list + '</main>' +
      '<div class="footer"><div class="row"><a class="btn ghost" href="#look">See on design</a><button class="btn" type="button" data-act="again">Check again</button></div>' + teamsLink() + '</div>';
  }
  function fixCard(r, i) {
    var extra = '';
    if (r.status === 'self') extra = '<div class="actions" role="group" aria-label="Your answer"><button class="small" type="button" data-self="' + r.id + '" data-v="yes">Yes, it does</button><button class="small' + (S.self[r.id] === 'no' ? ' on' : '') + '" type="button" data-self="' + r.id + '" data-v="no">No, fixing it</button></div>';
    if (r.copy) extra += '<div class="actions"><button class="small" type="button" data-copy="' + esc(r.copy) + '">Copy new name</button></div>';
    return '<div class="card"><span class="num">' + (i + 1) + '</span><div class="body"><b>' + r.title + '</b><p>' + r.detail + '</p>' + extra +
      '<p class="rule"><b>The rule:</b> ' + r.rule + '<br>' + guideLink(r.anchor, r.anchorLabel) + '</p></div></div>';
  }
  function passList(ps) {
    if (!ps.length) return '<p class="note">Nothing passes yet.</p>';
    return '<ul class="passlist">' + ps.map(function (r) { return '<li><span class="ok" aria-hidden="true">' + CHECK + '</span><div><b>' + r.basic + '</b><span class="good">Good</span><p>' + r.passText + '</p></div></li>'; }).join('') + '</ul>';
  }

  // Where things should go, for fixes the app can't locate on the design (the logo).
  function zones(fx) {
    var z = [], i = fx.map(function (r) { return r.id; }).indexOf('logo-self'); if (i < 0) return z;
    var n = (i + 1) + ' ';
    if (shape().social) { z.push({ box: [0.04, 0.03, 0.36, 0.15], label: n + 'Logo here' }); z.push({ box: [0.04, 0.82, 0.36, 0.15], label: n + 'or here', below: true }); }
    else z.push({ box: [0.04, 0.03, 0.4, 0.12], label: n + 'Logo here' });
    return z;
  }
  function markHtml(box, label, below) {
    return '<div class="mark' + (below ? ' below' : '') + '" style="left:' + (box[0] * 100) + '%;top:' + (box[1] * 100) + '%;width:' + (box[2] * 100) + '%;height:' + (box[3] * 100) + '%"><span>' + esc(label) + '</span></div>';
  }
  function look() {
    var fx = fixes(), marks = '', zs = zones(fx), any = false;
    if (!S.results) { location.hash = '#home'; return ''; }
    if (S.view === 'fixes') {
      fx.forEach(function (r, i) { if (r.box) { any = true; marks += markHtml(r.box, (i + 1) + ' ' + r.short); } });
      zs.forEach(function (z) { any = true; marks += markHtml(z.box, z.label, z.below); });
      if (any) marks += '<div class="safe" aria-hidden="true"></div>';
      else if (fx.length) marks += '<div class="nomark"><b>Nothing to mark on this design</b><p>The fixes below aren\'t things the app can point to on the picture. Check each one yourself.</p></div>';
    }
    return topbarWhite() +
      '<main><a class="back" href="#fixes">' + ARROW + 'Back to fixes</a>' +
      '<div><p class="sub" style="margin:0">' + esc(meta()) + '</p><h1 class="title">How it should look</h1></div>' +
      '<div class="switch" role="group" aria-label="View"><button type="button" data-view="now" aria-pressed="' + (S.view === 'now') + '">Now</button><button type="button" data-view="fixes" aria-pressed="' + (S.view === 'fixes') + '">Fixes marked</button></div>' +
      '<div class="preview"><img src="' + S.url + '" alt="' + (S.view === 'fixes' ? 'Your design with the fixes marked' : 'Your design as uploaded') + '">' + marks + '</div>' +
      '<p class="caption">' + (S.view === 'fixes' ? 'Pink marks what to change and where things should go. The dashed white line is the safe margin.' : 'Your design as uploaded.') + '</p>' +
      (fx.length ? '<ol class="fixlist">' + fx.map(function (r, i) { return '<li><span class="num">' + (i + 1) + '</span><div><b>' + r.basic + '</b>' + r.lookText + (r.box ? '' : (r.id === 'logo-self' ? '' : '<br><span class="muted">Not shown on the design.</span>')) + '</div></li>'; }).join('') + '</ol>' : '<p class="note">Nothing to fix.</p>') +
      '</main><div class="footer"><button class="btn" type="button" data-act="again">Check again</button>' + teamsLink() + '</div>';
  }

  function done() {
    if (!S.results) { location.hash = '#home'; return ''; }
    if (fixes().length) { location.hash = '#fixes'; return ''; }
    var ps = passes();
    return topbarWhite() + progress(3) +
      '<main><div><h1 class="title">Cute! Ready to go.</h1><p class="sub">' + esc(meta()) + '. Every brand basic passes, so nothing needs to change.</p></div>' +
      '<h2 style="margin:4px 0 0">All ' + ps.length + ' basics pass</h2>' + passList(ps) +
      '<p class="note"><b>Before you post:</b> partner names and badges still need the Brand Manager\'s OK, and anything made with Generative AI needs written approval.</p>' +
      '</main><div class="footer"><button class="btn" type="button" data-act="reset">Check another design</button>' + teamsLink() + '</div>';
  }

  var LOGO_ART = '<div class="logos">' +
    '<figure style="background:#f6f6f6"><img src="assets/logo-horizontal-black.png" alt="Horizontal logo, black logotype"><figcaption>Horizontal · light grounds</figcaption></figure>' +
    '<figure style="background:#0500b3"><img src="assets/logo-horizontal-white.png" alt="Horizontal logo, white logotype"><figcaption style="color:#f6f6f6">Horizontal · Transcend Blue or photos</figcaption></figure>' +
    '<figure style="background:#fff"><img src="assets/icon-180.png" alt="Logomark, the T sphere" style="height:56px"><figcaption>Logomark · posts that don\'t promote a service</figcaption></figure></div>';
  var FONT_ART = '<div class="fonts">' +
    '<figure><img class="specimg" src="assets/microgramma-sample.png" alt="Microgramma Extd Bold: YOUR TRUSTED SECURITY ADVISOR. Medium: SECTION LABEL"><figcaption><b>Microgramma Extd</b> Bold for H1, Medium for H2 and section labels</figcaption></figure>' +
    '<figure><div class="spec" style="font-family:Inter,sans-serif;font-weight:600">Peace of mind, around the clock.</div><div class="spec2" style="font-family:Inter,sans-serif">Inter Regular for body text. SemiBold for subheads, Bold for social headlines. Always sentence case.</div><figcaption><b>Inter</b> headlines, subheads and body</figcaption></figure>' +
    '<figure><div class="spec" style="font-family:\'Mozilla Text\',sans-serif;font-weight:600">(866) WE-SEE-YOU</div><div class="spec2" style="font-family:\'Mozilla Text\',sans-serif">1080 × 1350 · info@transcendsecurity.com · 24 hours</div><figcaption><b>Mozilla Text</b> phone numbers, emails and numbers</figcaption></figure></div>';
  function paletteArt() {
    var main = ['Transcend Blue', 'Mega Blue', 'Ciel Blue', 'Chrome', 'Black', 'Cloud', 'American Jean', 'Amiri Blue', 'G-Shock', 'Blaze', 'Ciel Blue 400', 'Shade'];
    return '<div class="palette">' + main.map(function (n) {
      var p = PALETTE.filter(function (x) { return x.name === n; })[0]; if (!p) return '';
      return '<div class="chipc"><span style="background:' + p.hex + '"></span><b>' + esc(n) + '</b><small class="mono">' + p.hex + '</small></div>';
    }).join('') + '</div>';
  }
  function fallbackSections() {
    var ul = function (items) { return '<ul>' + items.map(function (i) { return '<li>' + i + '</li>'; }).join('') + '</ul>'; };
    return [
      ['logo', 'Logo', ul(['Use the logo files exactly as supplied. Never re-create, recolor, rotate, stretch or add effects.', 'Social posts: the logo goes top left or bottom left only.', 'Other pieces: the horizontal (long) logo goes top left. The stacked logo goes bottom left, bottom right, bottom center or top center.', 'Keep clear space of at least the logotype\'s height on every side.', 'Black logotype on Cloud and light grounds. White logotype on Transcend Blue, American Jean or photos.', 'The logomark (the T sphere) alone is for posts that don\'t promote a service.'])],
      ['color', 'Colors', ul(['Transcend Blue ' + sw('#0500b3') + '#0500b3 leads. Use Cloud ' + sw('#f6f6f6') + '#f6f6f6 in place of pure white.', 'G-Shock orange ' + sw('#e35a15') + '#e35a15 is for Fire Watch Operations only. Text on it is Black ' + sw('#000000') + '#000000.', 'Ciel Blue ' + sw('#0ab8ed') + '#0ab8ed is for fills and accents. On light grounds, Ciel text uses Ciel Blue 400 ' + sw('#066e8e') + '#066e8e.', 'Blaze ' + sw('#ff5f15') + '#ff5f15 is digital only and never paired with G-Shock.', 'Text on light grounds is never lighter than Shade ' + sw('#707070') + '#707070.'])],
      ['fonts', 'Fonts', ul(['Only Microgramma Extd, Inter and Mozilla Text.', 'Headlines in Microgramma Extd or Inter Bold. Subheads Inter SemiBold, body Inter Regular, in sentence case.', 'Mozilla Text for phone numbers, emails and runs of numbers.', 'Never stretch, condense or heavily track type.'])],
      ['wording', 'Wording', ul(['Show problems as already solved by Transcend. Friendly, knowledgeable, never fear-led or hyped.', 'Avoid: cheap, budget, guaranteed, 100% safe, unbreakable, "growing threat," 24/7 (say "around the clock") and em dashes.', 'Use the Oxford comma in lists of three or more.', 'CTAs are a plain instruction plus the exact destination, like "Request a Quote."'])],
      ['size', 'Size and file name', ul(['Instagram, Facebook or LinkedIn feed: 1080 × 1350 (4:5). Square: 1080 × 1080. Story or Reel: 1080 × 1920.', 'One-pager: 8.5 × 11 in, or 2550 × 3300 px.', 'Images and social files: <span class="mono">yyyymmdd-tss-PLATFORM_campaign_v1</span>, like <span class="mono">20261228-tss-IG_fire-watch_v1.png</span>.', 'Internal documents: <span class="mono">tss-yyyy-yy_DeptxTSS_type_topic_stage</span>, like <span class="mono">tss-2026-27_SxTSS_sop_incoming-leads_wip.pdf</span>. Use xM in place of xTSS when it relates to Marketing (SxM). Branding & Marketing files are BxM.', 'Brand assets start with tss inside Transcend, and Transcend-Security when the file goes outside the company.'])]
    ];
  }
  function guide() {
    var secs = REF.loaded ? liveSections() : fallbackSections();
    var h = (location.hash || '').replace('#guide-', ''), cur = secs.filter(function (x) { return x[0] === h; })[0] || secs[0];
    var extra = cur[0] === 'logo' ? LOGO_ART : cur[0] === 'color' ? paletteArt() : cur[0] === 'fonts' ? FONT_ART : '';
    return topbarWhite() + '<main class="guide"><a class="back" href="' + (S.results ? '#fixes' : '#home') + '">' + ARROW + 'Back</a>' +
      '<div class="gtitle"><div><h1 class="title">Brand Guidelines</h1><p class="sub">' + (REF.loaded ? 'Live from the Transcend brand reference' + (REF.updated ? ', updated ' + esc(REF.updated) : '') + '.' : (REF.failed ? 'The live rules could not be loaded, so this is the built-in copy.' : 'Loading the live rules.')) + '</p></div>' +
      '<a class="btn" href="' + BRAND_GUIDELINES_URL + '" target="_blank" rel="noopener">Open the full Brand Guidelines</a></div>' +
      '<nav class="gtabs" aria-label="Topics">' + secs.map(function (x) { return '<a href="#guide-' + x[0] + '"' + (x === cur ? ' aria-current="page"' : '') + '>' + x[1] + '</a>'; }).join('') + '</nav>' +
      '<section class="gsec" aria-labelledby="gs-h"><h2 id="gs-h">' + cur[1] + '</h2>' + extra + cur[2] + '</section>' +
      '<p class="sub">Questions go to Marketing.</p></main>';
  }

  // Sections of the live reference shown for each basic
  var GUIDE_MAP = [['logo', 'Logo', ['Logo']], ['color', 'Colors', ['Palette']], ['fonts', 'Fonts', ['Typography']], ['wording', 'Wording', ['Voice']], ['size', 'Size and file name', ['Channel sizes', 'File naming']], ['social', 'Social posts', ['Social posts']], ['more', 'Icons and imagery', ['Icons', 'Imagery']]];
  function refSection(title) {
    var re = new RegExp('^## ' + title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?:[ \\t].*)?$', 'm'), m = REF.md.match(re);
    if (!m) return '';
    var rest = REF.md.slice(m.index + m[0].length), end = rest.search(/^## /m);
    return (end < 0 ? rest : rest.slice(0, end)).trim();
  }
  function mdInline(t) {
    return esc(t).replace(/`([^`]+)`/g, '<span class="mono">$1</span>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
      .replace(/#([0-9a-fA-F]{6})\b/g, function (m0) { return sw(m0) + m0; });
  }
  function mdBlock(md) {
    var out = '', list = null;
    md.split('\n').forEach(function (line) {
      var li = line.match(/^\s*(?:-|\d+\.)\s+(.*)$/);
      if (li) { if (!list) { out += '<ul>'; list = true; } out += '<li>' + mdInline(li[1]) + '</li>'; return; }
      if (list) { out += '</ul>'; list = null; }
      if (/^### /.test(line)) out += '<h3>' + mdInline(line.slice(4)) + '</h3>';
      else if (line.trim()) out += '<p>' + mdInline(line) + '</p>';
    });
    if (list) out += '</ul>';
    return out;
  }
  var SKIP = /A name that matches no pattern|^- Tints and shades/;
  function liveSections() {
    var out = GUIDE_MAP.map(function (g) {
      var html = g[2].map(function (t) {
        var sct = refSection(t).split('\n').filter(function (l) { return !SKIP.test(l); }).join('\n');
        return sct ? (g[2].length > 1 ? '<h3>' + t + '</h3>' : '') + mdBlock(sct) : '';
      }).join('');
      return html ? [g[0], g[1], html] : null;
    }).filter(Boolean);
    return out.length ? out : fallbackSections();
  }
  function loadReference() {
    fetch(REFERENCE_URL, { cache: 'no-store' }).then(function (r) {
      if (!r.ok) throw new Error(r.status);
      var lm = r.headers.get('Last-Modified'); if (lm) { var d = new Date(lm); if (!isNaN(d)) REF.updated = d.toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' }); }
      return r.text();
    }).then(function (md) {
      REF.md = md; REF.loaded = true; applyReference();
      if ((location.hash || '').indexOf('#guide') === 0) render();
    }).catch(function () { REF.failed = true; });
  }
  // Pull the palette and the words to avoid from the live reference, keeping the built-in lists as a fallback.
  function applyReference() {
    var pal = refSection('Palette');
    if (pal) {
      var names = {}; PALETTE.forEach(function (p) { names[p.hex] = p.name; });
      var found = {}, m, re = /([A-Z][A-Za-z-]*(?: [A-Z][A-Za-z-]*)*(?: \d+| airy)?)? ?#([0-9a-fA-F]{6})\b/g;
      while ((m = re.exec(pal))) { var hex = '#' + m[2].toLowerCase(); if (!found[hex]) found[hex] = names[hex] || (m[1] ? m[1].trim() : hex); }
      if (Object.keys(found).length > 10) {
        found['#ffffff'] = found['#ffffff'] || 'White';
        PALETTE = Object.keys(found).map(function (h) { return { name: found[h], hex: h, rgb: hexRgb(h) }; });
      }
    }
    var voice = refSection('Voice'), av = voice.match(/^- Avoid:(.*)$/m);
    if (av) {
      var known = BANNED.map(function (b) { return b[1].replace(/"/g, '').toLowerCase(); });
      av[1].replace(/\([^)]*\)/g, '').split(',').forEach(function (raw) {
        var w = raw.replace(/["“”.]/g, '').replace(/ or scary stats as the hook/i, '').trim();
        if (!w || /em-?dash/i.test(w)) return;
        if (known.some(function (k) { return k.indexOf(w.toLowerCase()) === 0 || w.toLowerCase().indexOf(k) === 0; })) return;
        BANNED.push([new RegExp('\\b' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'i'), '"' + w + '"', 'It\'s on the Brand Guidelines\' list of words to avoid.']);
      });
    }
  }

  function teamsLink() {
    if (!WORKFLOW_URL) return '<button class="linkbtn" type="button" data-act="copyreport">Copy report for Marketing</button>';
    return '<button class="linkbtn" type="button" data-act="help"' + (S.sent ? ' disabled' : '') + '>' + (S.sent ? 'Sent to the Marketing Team' : 'Get help from the Marketing Team') + '</button>';
  }
  function card() {
    var fx = fixes(), ps = passes(), body = [
      { type: 'TextBlock', text: 'Pocket Brand Manager check', weight: 'Bolder', size: 'Medium' },
      { type: 'FactSet', facts: [{ title: 'From', value: S.from || 'Not given' }, { title: 'File', value: S.file ? S.file.name : '' }, { title: 'Piece', value: meta() }, { title: 'Result', value: fx.length ? fx.length + ' to fix' : 'Everything passes' }] }
    ];
    if (fx.length) body.push({ type: 'TextBlock', wrap: true, text: fx.map(function (r, i) { return (i + 1) + '. **' + r.basic + ':** ' + r.plain; }).join('\n\n') });
    if (ps.length) body.push({ type: 'TextBlock', wrap: true, isSubtle: true, text: 'Passing: ' + ps.map(function (r) { return r.basic; }).join(', ') });
    var img = markedImage();
    if (img) body.splice(2, 0, { type: 'Image', url: img, altText: fx.length ? 'The design with each fix marked' : 'The design', size: 'Stretch' });
    if (S.note) body.splice(2, 0, { type: 'TextBlock', wrap: true, text: '**Message:** ' + S.note });
    return { type: 'message', attachments: [{ contentType: 'application/vnd.microsoft.card.adaptive', contentUrl: null, content: { $schema: 'http://adaptivecards.io/schemas/adaptive-card.json', type: 'AdaptiveCard', version: '1.4', body: body } }] };
  }
  // A small copy of the design with each fix marked in pink, small enough to fit in a Teams card.
  function markedImage() {
    if (!S.canvas) return '';
    var fx = fixes(), widths = [560, 460, 380, 320, 270, 230], qs = [0.72, 0.6, 0.5, 0.4];
    for (var wi = 0; wi < widths.length; wi++) {
      var w = Math.min(widths[wi], S.canvas.width), h = Math.round(S.canvas.height * w / S.canvas.width);
      var c = document.createElement('canvas'); c.width = w; c.height = h; var x = c.getContext('2d');
      x.fillStyle = '#ffffff'; x.fillRect(0, 0, w, h); x.drawImage(S.canvas, 0, 0, w, h);
      var lw = Math.max(2, Math.round(w / 180)), fs = Math.max(11, Math.round(w / 32)); var used = [];
      fx.map(function (r, i) { return r.box ? { box: r.box, label: (i + 1) + ' ' + r.short } : null; }).filter(Boolean).concat(zones(fx)).forEach(function (r) {
        var bx = r.box[0] * w, by = r.box[1] * h, bw = r.box[2] * w, bh = r.box[3] * h;
        x.fillStyle = 'rgba(254,144,201,0.18)'; x.fillRect(bx, by, bw, bh);
        x.setLineDash([lw * 3, lw * 2]); x.lineWidth = lw; x.strokeStyle = '#fe90c9'; x.strokeRect(bx + lw / 2, by + lw / 2, bw - lw, bh - lw); x.setLineDash([]);
        var label = r.label; x.font = '600 ' + fs + 'px "Mozilla Text", sans-serif';
        var tw = x.measureText(label).width + fs, th = fs * 1.6, ly = by - th >= 0 ? by - th : by, lx = bx;
        while (used.some(function (u) { return lx < u[0] + u[2] && lx + tw > u[0] && ly < u[1] + u[3] && ly + th > u[1]; })) lx += 4, lx = used.reduce(function (m, u) { return (ly < u[1] + u[3] && ly + th > u[1]) ? Math.max(m, u[0] + u[2] + 4) : m; }, lx);
        if (lx + tw > w) { lx = bx; ly += th + 2; }
        used.push([lx, ly, tw, th]); bx = lx;
        x.fillStyle = '#fe90c9'; x.fillRect(bx, ly, tw, th); x.fillStyle = '#000000'; x.textBaseline = 'middle'; x.fillText(label, bx + fs / 2, ly + th / 2);
      });
      for (var qi = 0; qi < qs.length; qi++) { var u = c.toDataURL('image/jpeg', qs[qi]); if (u.length < 22000) return u; }
    }
    return '';
  }
  // The "Get help" sheet: name and an optional message, sent with the report.
  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k) || ''; localStorage.setItem(k, v); } catch (e) { return ''; } }
  var lastFocus = null;
  function openHelp() {
    if (document.getElementById('sheet')) return;
    lastFocus = document.activeElement;
    var w = document.createElement('div'); w.id = 'sheet';
    w.innerHTML = '<div class="sheetbg" data-act="closehelp"></div><div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sh-h">' +
      '<div class="grab" aria-hidden="true"></div><h2 id="sh-h">Get help from the Marketing Team</h2>' +
      '<div><label class="lab" for="sh-name">Your name</label><input id="sh-name" class="inp" autocomplete="name" required value="' + esc(S.from || store('pbm-name')) + '"></div>' +
      '<div><label class="lab" for="sh-msg">Message for Marketing</label><p class="sub" id="sh-hint" style="margin:0 0 8px">Optional. Say what you need help with.</p><textarea id="sh-msg" aria-describedby="sh-hint" placeholder="Like: not sure where the logo goes with this photo. Can you look before Friday?">' + esc(S.note || '') + '</textarea></div>' +
      '<div class="seecard"><b>What Marketing will see</b>' + esc((S.file ? S.file.name : 'Your design') + ' · ' + meta() + ' · ' + (fixes().length ? fixes().length + ' to fix, with your design marked up.' : 'everything passes, with your design attached.')) + '<br><span class="muted">Posted to the Marketing channel in Teams.</span></div>' +
      '<p class="err" id="sh-err" role="alert" hidden>Add your name so Marketing knows who to reply to.</p>' +
      '<button class="btn" type="button" data-act="sendhelp">Send</button><button class="linkbtn" type="button" data-act="closehelp">Cancel</button></div>';
    document.body.appendChild(w); document.body.style.overflow = 'hidden';
    var f = document.getElementById(document.getElementById('sh-name').value ? 'sh-msg' : 'sh-name'); f.focus();
    w.addEventListener('click', function (e) {
      var el = e.target.closest('[data-act]'); if (!el) return;
      if (el.dataset.act === 'closehelp') closeHelp();
      if (el.dataset.act === 'sendhelp') {
        var nm = document.getElementById('sh-name').value.trim();
        if (!nm) { document.getElementById('sh-err').hidden = false; document.getElementById('sh-name').focus(); return; }
        S.from = nm; store('pbm-name', nm); S.note = document.getElementById('sh-msg').value.trim();
        closeHelp(); sendReport();
      }
    });
    document.getElementById('sh-name').addEventListener('input', function () { if (this.value.trim()) document.getElementById('sh-err').hidden = true; });
    w.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeHelp();
      if (e.key === 'Tab') { var q = w.querySelectorAll('input,textarea,button'), a = q[0], z = q[q.length - 1]; if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } }
    });
  }
  function closeHelp() { var w = document.getElementById('sheet'); if (w) w.remove(); document.body.style.overflow = ''; if (lastFocus && lastFocus.focus) lastFocus.focus(); }
  function sendReport() {
    if (S.sent) return;
    fetch(WORKFLOW_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(card()) })
      .then(function (r) { if (!r.ok) throw new Error(r.status); S.sent = true; toast('Sent to the Marketing Team'); render(); })
      .catch(function () { copy(report()); toast('Could not send. The report is copied, so paste it in the Marketing channel.'); });
  }
  function report() {
    var fx = fixes(), ps = passes();
    var lines = ['Pocket Brand Manager check', 'From: ' + (S.from || 'Not given')].concat(S.note ? ['Message: ' + S.note] : []).concat(['File: ' + (S.file ? S.file.name : ''), 'Piece: ' + meta()]);
    if (fx.length) { lines.push('To fix (' + fx.length + '):'); fx.forEach(function (r, i) { lines.push((i + 1) + '. ' + r.basic + ': ' + r.plain); }); }
    else lines.push('Everything passes.');
    if (ps.length) lines.push('Passing: ' + ps.map(function (r) { return r.basic; }).join(', '));
    return lines.join('\n');
  }

  // ---------- Loading files ----------
  function loadFile(f) {
    S.error = '';
    if (!f) return;
    var ok = /^image\/(png|jpeg|webp)$/.test(f.type) || f.type === 'application/pdf' || /\.pdf$/i.test(f.name);
    if (!ok) { S.error = 'That file type can\'t be checked. Use PNG, JPG, WebP or PDF.'; render(); return; }
    S.file = f; S.results = null; S.self = {};
    if (S.url) URL.revokeObjectURL(S.url);
    var done = function (canvas, w, h) { S.canvas = canvas; S.imgW = w; S.imgH = h; S.url = canvas.toDataURL('image/png'); guessShape(); location.hash = '#where'; render(); };
    if (f.type === 'application/pdf' || /\.pdf$/i.test(f.name)) { pdfToCanvas(f).then(function (r) { done(r.canvas, r.w, r.h); }, function () { S.error = 'That PDF could not be opened. Try exporting it as a PNG.'; render(); }); return; }
    var img = new Image();
    img.onload = function () {
      var max = 1400, sc = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      var c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * sc); c.height = Math.round(img.naturalHeight * sc);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      done(c, img.naturalWidth, img.naturalHeight); URL.revokeObjectURL(img.src);
    };
    img.onerror = function () { S.error = 'That image could not be opened.'; render(); };
    img.src = URL.createObjectURL(f);
  }
  function loadScript(src) { return new Promise(function (res, rej) { var s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); }); }
  function pdfToCanvas(f) {
    return (window.pdfjsLib ? Promise.resolve() : loadScript(PDFJS)).then(function () {
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER;
      return f.arrayBuffer();
    }).then(function (buf) { return window.pdfjsLib.getDocument({ data: buf }).promise; })
      .then(function (pdf) { return pdf.getPage(1); })
      .then(function (page) {
        var v1 = page.getViewport({ scale: 1 }); // points: 72 per inch
        var sc = Math.min(3, 1400 / Math.max(v1.width, v1.height)), v = page.getViewport({ scale: sc });
        var c = document.createElement('canvas'); c.width = Math.round(v.width); c.height = Math.round(v.height);
        return page.render({ canvasContext: c.getContext('2d'), viewport: v }).promise.then(function () {
          return { canvas: c, w: Math.round(v1.width / 72 * 300), h: Math.round(v1.height / 72 * 300) }; // report at 300 dpi
        });
      });
  }
  function guessShape() {
    var r = S.imgW / S.imgH, best = null, bd = 1;
    SHAPES.forEach(function (s) { if (!s.w) return; var d = Math.abs(s.w / s.h - r); if (d < bd) { bd = d; best = s; } });
    if (best && bd < 0.02) S.shape = best.id;
    else if (/\.pdf$/i.test(S.file.name)) S.shape = 'print';
    else S.shape = r > 1.2 ? 'web' : 'feed';
  }

  // ---------- The checks ----------
  function runChecks() {
    var s = shape(), t = topic(), R = [];
    R.push(checkSize(s));
    R.push(checkName(s, t));
    R = R.concat(checkColors(t));
    R.push(checkCaption());
    R.push(selfLogo(s, t));
    R.push(selfFonts());
    // keep one pass row per basic; fixes first
    S.results = R.filter(Boolean);
    S.tab = 'fix'; S.view = 'fixes'; S.sent = false; S.note = '';
  }

  function checkSize(s) {
    var base = { id: 'size', basic: 'Size and file name', anchor: 'size', anchorLabel: 'Size and file name' };
    var got = S.imgW + ' × ' + S.imgH + 'px';
    if (!s.w) return Object.assign(base, { status: 'pass', passText: got + ' · any size works for ' + s.label.toLowerCase() });
    var want = s.w / s.h, have = S.imgW / S.imgH;
    if (Math.abs(want - have) / want > 0.015) return Object.assign(base, { status: 'fix', title: 'Change the size to ' + s.w + ' × ' + s.h, short: 'Size', detail: 'It\'s ' + got + ' now, which is the wrong shape for a ' + s.label.toLowerCase() + ' (' + s.sub + ').', plain: 'It is ' + got + '; ' + s.label.toLowerCase() + ' needs ' + s.w + ' x ' + s.h + '.', lookText: got + ' ' + ARROW + ' ' + s.w + ' × ' + s.h + 'px', rule: s.label + 's are ' + s.w + ' × ' + s.h + ' (' + s.sub + ') so nothing gets cropped.' });
    if (S.imgW < s.w * 0.98) return Object.assign(base, { status: 'fix', title: 'Export it larger', short: 'Size', detail: 'It\'s ' + got + ', the right shape but too small. Export at ' + s.w + ' × ' + s.h + 'px so it stays sharp.', plain: 'Right shape but ' + got + '; export at ' + s.w + ' x ' + s.h + '.', lookText: got + ' ' + ARROW + ' ' + s.w + ' × ' + s.h + 'px', rule: 'Export at full size so text and the logo stay sharp.' });
    return Object.assign(base, { status: 'pass', passText: got + ' · right for a ' + s.label.toLowerCase() });
  }

  var SEG = '[a-z0-9]+(?:-[a-z0-9]+)*', PLAT = '(?:IG|FB|LI|TT|YT|LinkTree|Web|Email|Print)', DATE = '(\\d{4})(\\d{2})(\\d{2})', EXT = '\\.[a-z0-9]+$';
  var NAME_PATTERNS = [
    new RegExp('^tss-(\\d{4})-(\\d{2})_(?:(?:S|T|A|O|TM)x(?:TSS|M)|BxM)_' + SEG + '_' + SEG + '_(?:wip|v\\d+)' + EXT),
    new RegExp('^' + DATE + '-tss-' + PLAT + '_' + SEG + '_v\\d+' + EXT),
    new RegExp('^' + DATE + '-tss-' + PLAT + '_' + SEG + '_' + SEG + '_v\\d+' + EXT),
    new RegExp('^' + DATE + '_' + PLAT + '-\\d+x\\d+_' + SEG + '_v\\d+' + EXT),
    new RegExp('^(?:tss|Transcend-Security)_' + SEG + '_' + SEG + EXT),
    new RegExp('^(?:tss|Transcend-Security)_' + SEG + '_' + SEG + '_' + DATE + EXT)
  ];
  function realDate(y, m, d) { var dt = new Date(+y, +m - 1, +d); return dt.getFullYear() === +y && dt.getMonth() === +m - 1 && dt.getDate() === +d; }
  function nameOk(n) {
    for (var i = 0; i < NAME_PATTERNS.length; i++) {
      var m = n.match(NAME_PATTERNS[i]); if (!m) continue;
      if (i === 0) return (+m[1] + 1) % 100 === +m[2];
      if (m[1] && m[2] && m[3]) return realDate(m[1], m[2], m[3]);
      if (i === 5) { var dm = n.match(/(\d{4})(\d{2})(\d{2})\.[a-z0-9]+$/); return dm ? realDate(dm[1], dm[2], dm[3]) : false; }
      return true;
    }
    return false;
  }
  function suggestName(s, t) {
    var ext = (S.file.name.match(/\.([a-z0-9]+)$/i) || [, 'png'])[1].toLowerCase(); if (ext === 'jpeg') ext = 'jpg';
    if (t && t.internal) { var y = new Date().getFullYear(); return 'tss-' + y + '-' + ('' + (y + 1)).slice(-2) + '_SxTSS_sop_' + slugFrom(S.file.name, 'document-topic') + '_wip.' + ext; }
    return today() + '-tss-' + s.platform + '_' + (t ? t.slug : 'campaign') + '_v1.' + ext;
  }
  function slugFrom(n, fb) { var s = n.replace(/\.[^.]+$/, '').toLowerCase().replace(/\b(final|copy|new|draft|v\d+)\b/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, ''); return s || fb; }
  function checkName(s, t) {
    var n = S.file.name, base = { id: 'name', basic: 'Size and file name', anchor: 'size', anchorLabel: 'File naming' };
    if (nameOk(n)) return Object.assign(base, { status: 'pass', passText: '<span class="mono">' + esc(n) + '</span>' });
    var sug = suggestName(s, t);
    return Object.assign(base, { status: 'fix', title: 'Rename the file', short: 'File name', copy: sug, detail: 'It\'s <span class="mono">' + esc(n) + '</span> now. Save it as <span class="mono">' + esc(sug) + '</span>' + (t && t.internal ? ', with your department code in place of SxTSS (use xM, like SxM, if it relates to Marketing).' : '.'), plain: 'Rename "' + n + '" to "' + sug + '".', lookText: '<span class="mono">' + esc(n) + '</span> ' + ARROW + ' <span class="mono">' + esc(sug) + '</span>', rule: (t && t.internal ? 'tss, school year, department, type, topic, stage' : 'date, tss, where it runs, topic, version') + ', so anyone can find the latest copy.' });
  }

  function checkColors(t) {
    var c = S.canvas, sc = Math.min(1, 240 / Math.max(c.width, c.height));
    var w = Math.max(1, Math.round(c.width * sc)), h = Math.max(1, Math.round(c.height * sc));
    var k = document.createElement('canvas'); k.width = w; k.height = h; var x = k.getContext('2d', { willReadFrequently: true });
    x.drawImage(c, 0, 0, w, h); var d = x.getImageData(0, 0, w, h).data;
    var GX = 12, GY = 15, cells = [], total = 0, offBuckets = {}, gs = 0, bl = 0, off = 0, distinct = {};
    for (var i = 0; i < GX * GY; i++) cells.push({ n: 0, gs: 0, light: 0, off: {} });
    for (var yy = 0; yy < h; yy++) for (var xx = 0; xx < w; xx++) {
      var j = (yy * w + xx) * 4; if (d[j + 3] < 128) continue;
      var px = [d[j], d[j + 1], d[j + 2]], cell = cells[Math.min(GY - 1, Math.floor(yy / h * GY)) * GX + Math.min(GX - 1, Math.floor(xx / w * GX))];
      total++; cell.n++;
      distinct[(px[0] >> 4) + ',' + (px[1] >> 4) + ',' + (px[2] >> 4)] = 1;
      if (dist(px, GSHOCK) < 28) { gs++; cell.gs++; }
      else if (dist(px, BLAZE) < 18) bl++;
      var lum = 0.2126 * px[0] + 0.7152 * px[1] + 0.0722 * px[2], sat = Math.max.apply(null, px) - Math.min.apply(null, px);
      if (lum > 205 && sat < 40) cell.light++;
      var nb = nearest(px);
      if (nb.d > 22) { off++; var key = (px[0] >> 5) + ',' + (px[1] >> 5) + ',' + (px[2] >> 5); var b = offBuckets[key] || (offBuckets[key] = { n: 0, r: 0, g: 0, b: 0, cells: {} }); b.n++; b.r += px[0]; b.g += px[1]; b.b += px[2]; b.cells[cells.indexOf(cell)] = (b.cells[cells.indexOf(cell)] || 0) + 1; }
    }
    var R = [], base = { basic: 'Colors', anchor: 'color', anchorLabel: 'Color' }, photo = Object.keys(distinct).length > 600 && off / total > 0.3;
    function boxOf(idxs) { if (!idxs.length) return null; var x0 = 1, y0 = 1, x1 = 0, y1 = 0; idxs.forEach(function (i) { var cx = i % GX, cy = Math.floor(i / GX); x0 = Math.min(x0, cx / GX); y0 = Math.min(y0, cy / GY); x1 = Math.max(x1, (cx + 1) / GX); y1 = Math.max(y1, (cy + 1) / GY); }); return [x0, y0, x1 - x0, y1 - y0]; }
    var gsShare = gs / total, fw = t && t.id === 'firewatch';
    if (fw && gsShare < 0.03) R.push(Object.assign({}, base, { id: 'gs-missing', status: 'fix', title: 'Lead with G-Shock orange', short: 'Add orange', detail: 'Fire Watch pieces lead with G-Shock orange ' + sw('#e35a15') + '#e35a15. There\'s little or none on this design.', plain: 'Fire Watch pieces lead with G-Shock orange #e35a15.', lookText: 'Add G-Shock ' + sw('#e35a15') + '#e35a15 as the lead color', rule: 'G-Shock orange ' + sw('#e35a15') + '#e35a15 is the Fire Watch Operations color, with Black ' + sw('#000000') + '#000000 text on it.' }));
    if (!fw && gsShare > 0.01) R.push(Object.assign({}, base, { id: 'gs-wrong', status: 'fix', title: 'Swap the orange for Transcend Blue', short: 'Not orange', box: boxOf(cells.map(function (c, i) { return c.n && c.gs / c.n > 0.3 ? i : -1; }).filter(function (i) { return i >= 0; })), detail: 'G-Shock orange ' + sw('#e35a15') + '#e35a15 is on this design, but it isn\'t a Fire Watch piece. Use Transcend Blue ' + sw('#0500b3') + '#0500b3.', plain: 'G-Shock orange is for Fire Watch only; use Transcend Blue #0500b3.', lookText: 'G-Shock ' + sw('#e35a15') + '#e35a15 ' + ARROW + ' Transcend Blue ' + sw('#0500b3') + '#0500b3', rule: 'G-Shock orange is only for Fire Watch Operations.' }));
    var lightOnOrange = cells.map(function (c, i) { return c.n && c.gs / c.n > 0.3 && c.light / c.n > 0.04 ? i : -1; }).filter(function (i) { return i >= 0; });
    if (gsShare > 0.01 && lightOnOrange.length) R.push(Object.assign({}, base, { id: 'gs-text', status: 'fix', title: 'Make the text on orange Black', short: 'Text to Black', box: boxOf(lightOnOrange), detail: 'There\'s white or light text on G-Shock orange ' + sw('#e35a15') + '#e35a15. Change the text color to Black ' + sw('#000000') + '#000000.', plain: 'Light text on G-Shock orange; change it to Black #000000.', lookText: 'White ' + sw('#ffffff') + '#ffffff ' + ARROW + ' Black ' + sw('#000000') + '#000000 on G-Shock ' + sw('#e35a15') + '#e35a15', rule: 'Text on a G-Shock fill is always Black, never white or Cloud.' }));
    if (gsShare > 0.01 && bl / total > 0.01) R.push(Object.assign({}, base, { id: 'blaze', status: 'fix', title: 'Pick one orange', short: 'One orange', detail: 'Blaze ' + sw('#ff5f15') + '#ff5f15 and G-Shock ' + sw('#e35a15') + '#e35a15 are both on this design. Use G-Shock only.', plain: 'Blaze and G-Shock are both used; use G-Shock only.', lookText: 'Blaze ' + sw('#ff5f15') + '#ff5f15 ' + ARROW + ' G-Shock ' + sw('#e35a15') + '#e35a15', rule: 'Blaze is digital only and never paired with G-Shock.' }));
    if (!photo) {
      var buckets = Object.keys(offBuckets).map(function (key) { var b = offBuckets[key]; return { n: b.n, rgb: [b.r / b.n, b.g / b.n, b.b / b.n], cells: b.cells }; }).sort(function (a, b) { return b.n - a.n; });
      var top = buckets.filter(function (b) { return b.n / total > 0.04; }).slice(0, 2);
      top.forEach(function (b, n) {
        var hex = rgbHex(b.rgb), nb = nearest(b.rgb).p, idx = Object.keys(b.cells).filter(function (i) { return b.cells[i] / (cells[i].n || 1) > 0.25; }).map(Number);
        R.push(Object.assign({}, base, { id: 'off-' + n, status: 'fix', title: 'Swap ' + hex + ' for a brand color', short: 'Brand color', box: boxOf(idx), detail: sw(hex) + hex + ' isn\'t in the brand palette. The closest brand color is ' + nb.name + ' ' + sw(nb.hex) + nb.hex + '.', plain: hex + ' is not a brand color; closest is ' + nb.name + ' ' + nb.hex + '.', lookText: sw(hex) + hex + ' ' + ARROW + ' ' + nb.name + ' ' + sw(nb.hex) + nb.hex, rule: 'Fills, type, shapes and overlays use brand palette colors. Photos can keep their own colors.' }));
      });
    }
    if (!R.length) {
      var lead = Object.keys(offBuckets).length && photo ? 'Brand colors on the graphics; the photo keeps its own colors' : 'Every graphic color is from the brand palette';
      R.push(Object.assign({}, base, { id: 'colors', status: 'pass', passText: lead + (fw ? ', with G-Shock ' + sw('#e35a15') + '#e35a15 leading' : '') }));
    }
    return R;
  }

  function checkCaption() {
    var base = { id: 'wording', basic: 'Wording', anchor: 'wording', anchorLabel: 'Wording' };
    var cap = S.caption.trim();
    if (!cap) return Object.assign(base, { id: 'wording-self', status: 'self', title: 'Check the words on your design', short: 'Wording', detail: 'Does the wording sound friendly and confident, with no "guaranteed," "cheap," "24/7" or scare tactics?', plain: 'Wording not confirmed yet.', lookText: 'Friendly and confident, no banned words', rule: 'Show problems as already solved by Transcend. Never fear-led or hyped.', passText: 'Confirmed: friendly and confident' });
    var hits = BANNED.filter(function (b) { return b[0].test(cap); });
    var ox = /\b[\w'’]+, [\w'’ ]+ (and|or) [\w'’]+/.test(cap) && !/, [\w'’ ]+, (and|or) /.test(cap);
    if (!hits.length && !ox) return Object.assign(base, { status: 'pass', passText: 'Caption uses the Transcend voice and word list' });
    var items = hits.map(function (h) { return h[1] + ': ' + h[2]; }); if (ox) items.push('A list of three or more needs the Oxford comma (a comma before the last "and" or "or").');
    return Object.assign(base, { status: 'fix', title: 'Reword the caption', short: 'Caption', detail: items.join('<br>'), plain: items.join(' '), lookText: hits.map(function (h) { return h[1]; }).concat(ox ? ['Oxford comma'] : []).join(', ') + ' in the caption', rule: 'Avoid cheap, budget, guaranteed, 100% safe, unbreakable, "growing threat," 24/7 and em dashes. Use the Oxford comma.' });
  }

  function selfLogo(s, t) {
    var where = s.social ? 'top left or bottom left' : (t && t.internal ? 'top left (horizontal logo)' : 'top left for the horizontal logo, or bottom or top center for the stacked logo');
    return { id: 'logo-self', basic: 'Logo', status: 'self', anchor: 'logo', anchorLabel: 'Logo', title: 'Check the logo yourself', short: 'Logo', detail: 'Is the logo ' + where + ', with room around it, and not stretched or recolored?', plain: 'Logo placement not confirmed yet (' + where + ').', lookText: s.social ? 'Move it into a pink zone: top left or bottom left, with clear space.' : 'Move it into the pink zone, top left, with clear space.', rule: (s.social ? 'On social posts the logo goes top left or bottom left only. ' : '') + 'Clear space is at least the logotype\'s height on every side.', passText: 'Confirmed: ' + where + ', with room around it' };
  }
  function selfFonts() {
    return { id: 'fonts-self', basic: 'Fonts', status: 'self', anchor: 'fonts', anchorLabel: 'Fonts', title: 'Check the fonts yourself', short: 'Fonts', detail: 'Are the words in Inter, with phone numbers and other numbers in Mozilla Text?', plain: 'Fonts not confirmed yet.', lookText: 'Headlines in Microgramma Extd or Inter Bold, Inter for words, Mozilla Text for numbers', rule: 'Only Microgramma Extd, Inter and Mozilla Text. Never stretched or condensed.', passText: 'Confirmed: Inter and Mozilla Text only' };
  }

  // ---------- Render and events ----------
  function render() {
    var h = (location.hash || '#home').slice(1), html;
    if (h.indexOf('guide') === 0) html = guide();
    else if (h === 'where' && S.canvas) html = where();
    else if (h === 'fixes' && S.results) html = fixScreen();
    else if (h === 'look' && S.results) html = look();
    else if (h === 'done' && S.results) html = done();
    else { if (h !== 'home' && h !== '') { history.replaceState(null, '', '#home'); } html = home(); }
    if (html === '') return; // a redirect will re-render
    app.innerHTML = html;
    if (h.indexOf('guide-') === 0 && document.querySelector('.gtabs')) { var y = window.scrollY; window.scrollTo(0, Math.min(y, document.querySelector('.gtabs').offsetTop)); } else window.scrollTo(0, 0);
    var focus = app.querySelector('h1'); if (focus) { focus.setAttribute('tabindex', '-1'); }
  }

  app.addEventListener('click', function (e) {
    var el = e.target.closest('button, a'); if (!el) return;
    if (el.id === 'drop') { input.click(); return; }
    if (el.dataset.shape) { S.shape = el.dataset.shape; rerenderKeep(); return; }
    if (el.dataset.topic) { S.topic = el.dataset.topic; rerenderKeep(); return; }
    if (el.id === 'run') { if (!S.topic) return; S.caption = (document.getElementById('cap') || {}).value || ''; runChecks(); location.hash = fixes().length ? '#fixes' : '#done'; render(); return; }
    if (el.dataset.tab) { S.tab = el.dataset.tab; render(); return; }
    if (el.dataset.view) { S.view = el.dataset.view; render(); return; }
    if (el.dataset.self) { S.self[el.dataset.self] = el.dataset.v; if (!fixes().length) location.hash = '#done'; render(); return; }
    if (el.dataset.copy) { copy(el.dataset.copy); return; }
    if (el.dataset.act === 'help') { if (!S.sent) openHelp(); return; }
    if (el.dataset.act === 'copyreport') { copy(report()); return; }
    if (el.dataset.act === 'again') { S.results = null; S.self = {}; location.hash = '#home'; render(); input.value = ''; return; }
    if (el.dataset.act === 'reset') { S.results = null; S.file = null; S.canvas = null; S.topic = null; S.caption = ''; S.self = {}; location.hash = '#home'; render(); input.value = ''; return; }
  });
  function rerenderKeep() { var cap = document.getElementById('cap'); if (cap) S.caption = cap.value; var y = window.scrollY; render(); window.scrollTo(0, y); }
  input.addEventListener('change', function () { loadFile(input.files[0]); });
  ['dragenter', 'dragover'].forEach(function (ev) { document.addEventListener(ev, function (e) { e.preventDefault(); var d = document.getElementById('drop'); if (d) d.classList.add('over'); }); });
  ['dragleave', 'drop'].forEach(function (ev) { document.addEventListener(ev, function (e) { e.preventDefault(); var d = document.getElementById('drop'); if (d) d.classList.remove('over'); }); });
  document.addEventListener('drop', function (e) { var f = e.dataTransfer && e.dataTransfer.files[0]; if (f && (location.hash === '' || location.hash === '#home')) loadFile(f); });
  window.addEventListener('hashchange', render);
  loadReference();
  render();
})();
