// Tax Games name filter: swear words, slurs and hate names aren't allowed as a name or a username.
// The server (server/core.js) does the real check; the browser uses it too, to say so before sending.
// It sees through the usual tricks: capitals, numbers for letters (n1gg4, sh1t), symbols or _ in between
// (f.u_c k), repeated letters (fuuuuck), accents and "ph" for "f".
(function (root) {
  'use strict';
  // blocked anywhere in the name, checked with and without repeated letters ("nigger" also reads "niger")
  const ANYWHERE = [
    // slurs
    'nigga', 'niga', 'nigger', 'niger', 'nigr', 'nigah', 'nibba', 'niba', 'negro', 'faggot', 'fagot', 'fag', 'retard', 'tranny', 'trany', 'chink', 'kike', 'wetback', 'gook', 'gok', 'beaner', 'raghead', 'towelhead', 'dyke', 'homo',
    // hate
    'hitler', 'nazi', 'heil', 'siegheil', 'holocaust', 'gasthejews', 'kukluxklan', 'whitepower', 'whitepride', 'isis', 'terrorist', 'terorist', 'genocide',
    // swearing and sex
    'fuck', 'fuk', 'fck', 'fuq', 'fvck', 'motherf', 'shit', 'sht', 'bitch', 'bich', 'biatch', 'cunt', 'dick', 'pussy', 'pusy', 'puss', 'penis', 'vagina', 'porn', 'sex', 'whore', 'hoe', 'slut', 'rapist', 'raping', 'molest', 'pedo', 'cum', 'jizz', 'jiz', 'boob', 'tits', 'titty', 'tity', 'anal', 'anus', 'asshole', 'ashole', 'bastard', 'wanker', 'twat', 'prick', 'nude', 'naked', 'horny', 'milf', 'dildo', 'orgasm', 'blowjob', 'handjob',
    // hurting people
    'killyourself', 'kilyourself', 'kys', 'suicide',
  ];
  // short words that hide inside normal ones ("grape", "class", "peacock"): blocked as a whole word,
  // or at the very start or end of the name ("jew123", "the_jew", "jewboy")
  const EDGES = ['jew', 'jews', 'kkk', 'nig', 'coon', 'spic', 'paki', 'rape', 'ass', 'arse', 'cock', 'tit'];
  const WHOLE_ONLY = ['ass', 'arse', 'cock', 'tit'];
  // normal words with a blocked word inside them
  const OK = ['jewel', 'class', 'pass', 'bass', 'mass', 'grass', 'glass', 'brass', 'assassin', 'cocktail', 'peacock', 'hancock', 'cockpit', 'raccoon', 'cocoon', 'tycoon', 'grape', 'drape', 'scrape', 'trapeze', 'night', 'knight', 'nigel', 'cumulus', 'cucumber', 'document', 'accumulat', 'circumstance', 'sussex', 'essex', 'sextant', 'analog', 'analys', 'canal', 'banal', 'janus', 'uranus', 'shoe', 'dickens', 'homer', 'gokart', 'goku', 'pussycat', 'titan', 'title', 'ashton', 'fager', 'montenegro', 'scunthorpe', 'shiitake', 'hoedown', 'pakistan', 'spicy', 'spice', 'nazir', 'cassie', 'scary', 'harass'];

  const LEET = { '0': 'o', '2': 'z', '3': 'e', '4': 'a', '5': 's', '6': 'g', '7': 't', '8': 'b', '9': 'g', '@': 'a', '$': 's', '!': 'i', '|': 'i', '+': 't', '€': 'e', '¡': 'i' };
  const lower = (s) => String(s || '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const squash = (s) => s.replace(/(.)\1+/g, '$1');
  // the ways to read a name as plain letters ("1" can be an i or an l)
  function readings(raw) {
    const s = lower(raw).replace(/ph/g, 'f');
    const out = new Set();
    for (const one of ['i', 'l']) {
      const letters = Array.from(s, (c) => (c === '1' ? one : LEET[c] || c)).join('').replace(/[^a-z]/g, '');
      if (letters) { out.add(letters); out.add(squash(letters)); }
    }
    return Array.from(out);
  }
  const OK_ALL = Array.from(new Set(OK.concat(OK.map(squash)))).sort((a, b) => b.length - a.length);
  const withoutOk = (x) => OK_ALL.reduce((s, ok) => s.split(ok).join('_'), x);

  // true when a name or username isn't allowed
  function rude(raw) {
    if (!raw) return false;
    if (/1488/.test(String(raw).replace(/\D/g, ''))) return true;
    // each word on its own: "jew", "big ass", "Jew_123"
    for (const w of lower(raw).split(/[^a-z0-9@$!|+€]+/)) {
      if (w && readings(w).some((x) => EDGES.includes(x) || EDGES.includes(x.replace(/[^a-z]/g, '')))) return true;
    }
    // the whole thing run together: "f_u_c_k", "xXn1gg4Xx"
    for (const r of readings(raw)) {
      const x = withoutOk(r);
      if (ANYWHERE.some((w) => x.includes(w))) return true;
      if (EDGES.some((w) => !WHOLE_ONLY.includes(w) && (x.startsWith(w) || x.endsWith(w)))) return true;
    }
    return false;
  }

  const api = { rude };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.TaxWords = api;
})(typeof window !== 'undefined' ? window : this);
