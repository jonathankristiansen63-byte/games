// Where the Friminutt API (Netlify Function + Redis) lives.
// Leave empty when the games are served from Netlify too: the site finds /api on its own address.
// If the games stay on GitHub Pages, put your Netlify site address here, e.g. 'https://friminutt.netlify.app'
window.FRIMINUTT_API = window.FRIMINUTT_API || '';

// Ads (Google AdSense). Every ad spot stays hidden until it has ids here.
// 1. Sign up at https://adsense.google.com with your domain (taxgames.eu) and wait for approval.
// 2. Copy your publisher id (ca-pub-...) into client, make "Display ad" units and paste their slot ids below.
// 3. h5preroll: set to true only after Google approves the site for H5 Games Ads (ads before a game starts).
window.TAX_ADS = window.TAX_ADS || {
  client: 'ca-pub-6668518149730071', // Tax Games AdSense publisher ID (public, safe to commit)
  banner: '',     // wide banner on the home page and under games
  box: '',        // 300x250 box next to the game
  loading: '',    // 300x250 box on the loading screen
  h5preroll: false,
};
