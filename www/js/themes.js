// Kuran okuyucu temaları. Tezhip deseni ve ayet gülleri her tema için renklerinden üretilir (özgün SVG).
// [id, ad, kağıt, dış zemin, yazı, soluk yazı, çizgi, çerçeve/vurgu, tezhip zemini, tezhip yazısı, desen1, desen2, desen3, Allah lafzı, koyu mu]
(function () {
  const T = [
    ['klasik', 'Klasik', '#f6ecd2', '#efe1bd', '#3d2f17', '#7a6640', '#dcc898', '#a07a22', '#8a7348', '#fff8e6', '#1f3a93', '#c8352e', '#6fc3df', '#b3261e', 0],
    ['osmanli', 'Osmanlı', '#fbf8f0', '#ece5d3', '#1d1a14', '#6d6250', '#d8ccb0', '#8c7a4b', '#8f7a4f', '#fffdf5', '#1d3c9b', '#d23b3b', '#62c6e0', '#c62828', 0],
    ['gece', 'Gece', '#1e1910', '#16120b', '#ecdcae', '#b9a372', '#3a3020', '#d9b44a', '#3a2f1c', '#f3dfa6', '#1b2f6b', '#9e2b25', '#3f8fa8', '#ff8a80', 1],
    ['iznik', 'İznik', '#fdfdfb', '#e9eef4', '#16233a', '#56657c', '#c8d4e3', '#1b4fa0', '#1b4fa0', '#ffffff', '#ffffff', '#c8352e', '#2fa7b8', '#c8352e', 0],
    ['zumrut', 'Zümrüt', '#f4f8f0', '#e1ebdb', '#173322', '#4f6b58', '#c6d8c6', '#0b6b3a', '#0b6b3a', '#fdf6dc', '#0e5130', '#d9b44a', '#8fd3a8', '#0b6b3a', 0],
    ['lacivert', 'Lacivert gece', '#0f1a2e', '#0a1322', '#e8e2cf', '#a9b3c7', '#26344f', '#d9b44a', '#1b2a49', '#f3dfa6', '#0b1530', '#d9b44a', '#3f7fbf', '#f2c94c', 1],
    ['gul', 'Gül', '#fbf1f1', '#f1dfe0', '#3a1f24', '#7d5a60', '#e6c9cc', '#b0485a', '#b0485a', '#fff4f5', '#7a2236', '#f3a6b4', '#e9d27a', '#b0485a', 0],
    ['fildisi', 'Fildişi', '#fffaf0', '#f3eadb', '#2b2418', '#7b6e57', '#e5d8bf', '#b08d57', '#b08d57', '#fffdf6', '#5b4a2e', '#e3c27a', '#a8c3b0', '#9e3b2c', 0],
    ['kahve', 'Kahve', '#efe3cf', '#e2d2b8', '#3b2a1a', '#6e5a43', '#d3bf9e', '#6b4a2b', '#6b4a2b', '#f7ead2', '#3b2414', '#c98b4a', '#e8c98a', '#8e2c1c', 0],
    ['mihrap', 'Mihrap', '#f6efe3', '#eadfcb', '#2a1a14', '#6f5a4c', '#dccab0', '#8b1e1e', '#8b1e1e', '#fff3dc', '#5c1010', '#d9b44a', '#f0c9a0', '#8b1e1e', 0],
    ['turkuaz', 'Turkuaz', '#effaf9', '#dcefed', '#12312f', '#4c6c69', '#bfdedb', '#11888f', '#11888f', '#f4fffe', '#0b5d63', '#f2b84b', '#8fe0e0', '#c0392b', 0],
    ['kum', 'Kum', '#f3e5c8', '#e8d6b0', '#3a2c16', '#7a6545', '#dcc59a', '#b8873b', '#b8873b', '#fff6e0', '#6b4a1a', '#2f6f8f', '#f0d08a', '#a33b20', 0],
    ['zeytin', 'Zeytin', '#f1f0e0', '#e3e2cb', '#2b2d17', '#666846', '#d3d3b3', '#6b7a2e', '#6b7a2e', '#fbfbe9', '#3f4a17', '#d9b44a', '#c2d38a', '#8e2c1c', 0],
    ['lavanta', 'Lavanta', '#f5f1fa', '#e8e0f2', '#2a2038', '#6a5f7c', '#d6cbe6', '#6a4c93', '#6a4c93', '#fbf8ff', '#3e2a5e', '#e3b8f0', '#a8c6f0', '#8e3b6e', 0],
    ['gok', 'Gök', '#eef5fb', '#dde9f4', '#14283c', '#53677c', '#c5d7e8', '#2d6da3', '#2d6da3', '#f6fbff', '#173f63', '#f2c94c', '#9cd1f0', '#c0392b', 0],
    ['siyahaltin', 'Siyah altın', '#121212', '#0a0a0a', '#f0e6c8', '#b3a684', '#2e2a20', '#c9a54a', '#1f1b12', '#f3dfa6', '#0d0d0d', '#c9a54a', '#7a6a3a', '#f2c94c', 1],
    ['zumrutgece', 'Zümrüt gece', '#0d1f17', '#08150f', '#e3efe6', '#9fb8a8', '#1f3a2c', '#d9b44a', '#123323', '#f3dfa6', '#07160e', '#d9b44a', '#2f8f5f', '#f2c94c', 1],
    ['bordogece', 'Bordo gece', '#1e0f12', '#14090b', '#f1e3e3', '#bfa3a6', '#3a2226', '#d9b44a', '#3a1419', '#f6e1b0', '#2a0a10', '#d9b44a', '#a0414f', '#ffb4a8', 1],
    ['gecemavisi', 'Gece mavisi', '#0b1626', '#070f1b', '#dde8f3', '#93a7bd', '#1d2e45', '#4fc3c8', '#12233b', '#dff7f8', '#081426', '#4fc3c8', '#2f5f9f', '#7fe0e4', 1],
    ['hazan', 'Hazan', '#fbf1e6', '#f0dfcc', '#3a2216', '#7c5c48', '#e5c9b0', '#b5562b', '#b5562b', '#fff5ea', '#6e2c12', '#e8a33c', '#d9c27a', '#9e2b1c', 0],
    ['bahar', 'Bahar', '#f4fbef', '#e3f1da', '#1f3418', '#56704c', '#cde3c0', '#4f9a3a', '#4f9a3a', '#fbfff7', '#2e6b22', '#f4a6c0', '#f2d76b', '#b33a5c', 0],
    ['mermer', 'Mermer', '#f7f7f5', '#e7e7e3', '#222222', '#6b6b6b', '#d6d6d0', '#6b6b6b', '#5a5a5a', '#fafafa', '#3a3a3a', '#c9a54a', '#a7b4bf', '#9e2b25', 0],
    ['altinvarak', 'Altın varak', '#fbf4dc', '#f0e4bd', '#3a2c10', '#7d6a3e', '#e6d39b', '#b8902f', '#b8902f', '#fffbe8', '#7a5a14', '#1f3a93', '#f3dc8a', '#b3261e', 0],
    ['selcuklu', 'Selçuklu', '#f3eee4', '#e6decf', '#2e2016', '#6f5e4e', '#d8ccb6', '#7a4b2a', '#2c7d7d', '#f5fffe', '#7a4b2a', '#3fb0b0', '#e3c48a', '#8e2c1c', 0],
    ['endulus', 'Endülüs', '#fbf6ea', '#efe5cf', '#2c2416', '#6e6250', '#e0d2b2', '#9c3d2e', '#2e6b4f', '#fff8e8', '#9c3d2e', '#2e6b4f', '#e8c46a', '#9c3d2e', 0],
    ['hat', 'Hat', '#ffffff', '#efefef', '#111111', '#666666', '#dddddd', '#111111', '#111111', '#ffffff', '#ffffff', '#111111', '#888888', '#111111', 0],
    ['sabah', 'Sabah', '#fff5ec', '#f6e4d4', '#3a2618', '#7c6352', '#ecd1bc', '#d08a5a', '#d08a5a', '#fffaf4', '#8a4a24', '#f6c27a', '#9fc9d8', '#b3401e', 0],
    ['geceyarisi', 'Gece yarısı', '#000000', '#000000', '#dddddd', '#8f8f8f', '#262626', '#9a8a5a', '#141414', '#e8dcb5', '#050505', '#9a8a5a', '#3a3a3a', '#e6c56a', 1],
    ['kehribar', 'Kehribar', '#1c1408', '#130d04', '#f3dfb0', '#bfa577', '#3a2c14', '#e0a83a', '#33240c', '#ffe7b0', '#140d03', '#e0a83a', '#8a5a1a', '#ffcf6a', 1],
    ['cini', 'Çini yeşili', '#f2f7f3', '#e0ebe3', '#16271f', '#506a5d', '#c6dbcc', '#1f6f5c', '#1f6f5c', '#f6fffa', '#1d3c9b', '#c0392b', '#7fd0bd', '#c0392b', 0]
  ];
  const enc = s => `url("data:image/svg+xml,${encodeURIComponent(s)}")`;
  function pattern(bg, c2, c3, gold) {
    const pet = [...Array(8)].map((_, i) => `<ellipse cx="0" cy="-6" rx="2.6" ry="5.4" transform="rotate(${i * 45})"/>`).join('');
    const leaf = (x, y, r) => `<path d="M0 0 C3 -5 9 -5 12 0 C9 5 3 5 0 0Z" transform="translate(${x} ${y}) rotate(${r})"/>`;
    return enc(`<svg xmlns="http://www.w3.org/2000/svg" width="56" height="56" viewBox="0 0 56 56"><rect width="56" height="56" fill="${bg}"/>` +
      `<g fill="none" stroke="${c3}" stroke-width="2" stroke-linecap="round"><path d="M0 28C9 15 19 15 28 28S47 41 56 28"/><path d="M28 0C15 9 15 19 28 28S41 47 28 56" opacity=".75"/></g>` +
      `<g fill="${c3}">${leaf(6, 18, -30)}${leaf(38, 38, 150)}${leaf(38, 18, -150)}${leaf(6, 38, 30)}</g>` +
      `<g transform="translate(28 28)" fill="${c2}">${pet}</g><circle cx="28" cy="28" r="3" fill="${gold}"/>` +
      [[0, 0], [56, 0], [0, 56], [56, 56]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="6" fill="${c2}"/><circle cx="${x}" cy="${y}" r="2.2" fill="${gold}"/>`).join('') + `</svg>`);
  }
  function rose(acc, fill, fill2) {
    return enc(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><g fill="${fill}" stroke="${acc}" stroke-width="2"><rect x="8" y="8" width="24" height="24" rx="3"/><rect x="8" y="8" width="24" height="24" rx="3" transform="rotate(45 20 20)"/></g><circle cx="20" cy="20" r="10.5" fill="${fill2}" stroke="${acc}" stroke-width="1.4"/></svg>`);
  }
  const mix = (a, b, t) => { const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); const x = p(a), y = p(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
  window.RTHEMES = T.map(([id, ad, paper, page, ink, mute, line, acc, orn, ornInk, p1, p2, p3, lafz, dark]) => ({
    id, ad, dark: !!dark, paper, page, acc, orn, p1, p2, ink,
    vars: {
      '--paper': paper, '--paper2': page, '--pink': ink, '--pmute': mute, '--pline': line, '--pnum': acc,
      '--fr': acc, '--fr2': mix(acc, paper, 0.45), '--orn': orn, '--orn-ink': ornInk, '--lafz': lafz,
      '--orn-pat': pattern(p1, p2, p3, mix(acc, '#ffd76a', 0.5)),
      '--rose': rose(acc, mix(acc, paper, 0.82), paper),
      '--rul': dark ? '#3fbf78' : '#0b8a46', '--rcw': dark ? '#bff0d2' : '#075a30',
      '--rsel': mix(acc, paper, 0.8)
    }
  }));
})();
