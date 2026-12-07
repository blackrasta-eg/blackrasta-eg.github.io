/* بلاك راستا — renders the page from content/site.<lang>.json.
   The Arabic page is already in index.html, so with scripting off it still reads.
   With scripting on, every string comes from the content files. */
(function () {
  var DEFAULT_LANG = 'ar';
  var root = document.documentElement;
  var btn = document.getElementById('lang');
  var cache = {};
  var lang = DEFAULT_LANG;
  var current = null;

  function get(obj, path) {
    var parts = path.split('.');
    for (var i = 0; i < parts.length; i++) {
      if (obj == null) return undefined;
      obj = obj[parts[i]];
    }
    return obj;
  }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function waLink(c) {
    return 'https://wa.me/' + c.phone.intl + '?text=' + encodeURIComponent(c.whatsapp.message);
  }
  function telLink(c) { return 'tel:+' + c.phone.intl; }
  function mapLink(c) {
    return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(c.contact.mapQuery);
  }

  var TPL = {
    tag: function (t) { return '<span class="tag">' + esc(t) + '</span>'; },
    marquee: function (t) { return '<span>' + esc(t) + '</span>'; },
    service: function (it) {
      return '<article class="card"><div class="card-top"><h3>' + esc(it.title) + '</h3></div><p>' + esc(it.body) + '</p></article>';
    },
    type: function (it, c) {
      // CMS saves media as /img/...; strip the leading slash so the site also works
      // when it is served from a sub-folder (github.io/repo-name/).
      var src = String(it.photo || '').replace(/^\/+/, '');
      var img = src
        ? '<div class="tc-img"><img src="' + esc(src) + '" alt="' + esc(it.alt) + '" width="400" height="500" loading="lazy" decoding="async"></div>'
        : '<div class="tc-img empty"><span>' + esc(c.types.photoSoon) + '</span></div>';
      var term = it.term ? ' <span class="term">' + esc(it.term) + '</span>' : '';
      return '<article class="typecard">' + img +
        '<div class="tc-body"><h4>' + esc(it.name) + term + '</h4><p>' + esc(it.line) + '</p></div></article>';
    },
    step: function (it, i) {
      return '<div class="step"><div class="step-n">' + (i + 1) + '</div><div><h3>' + esc(it.title) +
        '</h3><p>' + esc(it.body) + '</p></div></div>';
    },
    row: function (r, c) {
      var v = r.kind === 'whatsapp'
        ? '<span class="v"><a href="' + waLink(c) + '">' + esc(r.value) + '</a></span>'
        : '<span class="v">' + esc(r.value) + '</span>';
      var map = r.kind === 'address'
        ? '<a class="map" href="' + mapLink(c) + '" target="_blank" rel="noopener">' + esc(c.contact.mapText) + '</a>'
        : '';
      return '<div class="crow' + (r.wide ? ' wide' : '') + '"><span class="k">' + esc(r.label) + '</span>' + v + map + '</div>';
    }
  };

  function setList(name, html) {
    var el = document.querySelector('[data-list="' + name + '"]');
    if (el) el.innerHTML = html;
  }

  function render(c) {
    current = c;
    document.title = c.meta.title;
    var md = document.querySelector('meta[name="description"]');
    if (md) md.setAttribute('content', c.meta.description);

    // single values, scoped to their accordion group when inside one
    var nodes = document.querySelectorAll('[data-t]');
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      var group = el.closest ? el.closest('[data-group]') : null;
      var obj = group ? get(c, 'types.groups.' + group.getAttribute('data-group')) : c;
      var val = get(obj, el.getAttribute('data-t'));
      if (typeof val === 'string') el.textContent = val;
    }

    // The price band is one line: the text, a space, then the bold amount.
    // Rebuild it as that exact shape so spacing matches the hand-written markup.
    var pv = document.querySelector('.priceband-v');
    if (pv && c.price) pv.innerHTML = esc(c.price.prefix) + ' <b>' + esc(c.price.amount) + '</b>';

    // lists
    setList('hero.tags', c.hero.tags.map(TPL.tag).join(''));

    var names = [];
    c.types.groups.forEach(function (g) { g.items.forEach(function (it) { names.push(it.name); }); });
    var strip = names.map(TPL.marquee).join('');
    setList('marquee', strip + strip);

    setList('services.items', c.services.items.map(TPL.service).join(''));

    var cards = document.querySelectorAll('.typecards');
    for (var k = 0; k < cards.length; k++) {
      var g = cards[k].closest('[data-group]');
      var grp = c.types.groups[+g.getAttribute('data-group')];
      cards[k].innerHTML = grp.items.map(function (it) { return TPL.type(it, c); }).join('');
    }

    setList('steps.items', c.steps.items.map(TPL.step).join(''));
    setList('contact.rows', c.contact.rows.map(function (r) { return TPL.row(r, c); }).join(''));

    // links are built from the phone number, so changing it once changes every link
    var anchors = document.querySelectorAll('a[href^="tel:"], a[href*="wa.me"]');
    for (var a = 0; a < anchors.length; a++) {
      var href = anchors[a].getAttribute('href') || '';
      if (href.indexOf('tel:') === 0) anchors[a].setAttribute('href', telLink(c));
      else anchors[a].setAttribute('href', waLink(c));
    }

    var stripEl = document.querySelector('.strip');
    if (stripEl) stripEl.setAttribute('aria-label', c.types.title);

    root.lang = lang;
    root.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }

  function load(which) {
    if (cache[which]) return Promise.resolve(cache[which]);
    return fetch('content/site.' + which + '.json', { cache: 'no-cache' })
      .then(function (r) { if (!r.ok) throw new Error('content ' + r.status); return r.json(); })
      .then(function (json) { cache[which] = json; return json; });
  }

  function show(which) {
    return load(which).then(function (c) {
      lang = which;
      render(c);
      if (btn) {
        btn.textContent = which === 'ar' ? 'English' : 'العربي';
        btn.setAttribute('aria-label', which === 'ar' ? 'Switch to English' : 'Switch to Arabic');
      }
    });
  }

  var initial = DEFAULT_LANG;
  var m = /[?&]lang=(ar|en)\b/.exec(location.search);
  if (m) initial = m[1];

  show(initial).catch(function () {
    // no content files reachable: keep the Arabic page as it is, hide the dead button
    if (btn) btn.style.display = 'none';
  });

  if (btn) {
    btn.addEventListener('click', function () {
      show(lang === 'ar' ? 'en' : 'ar').catch(function () {});
    });
  }
})();
