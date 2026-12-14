const { page, send, DOWNLOAD } = require('./_lib');

module.exports = (req, res) =>
  send(res, page({
    title: 'ZPost',
    desc: 'A social app for artworks and diary.',
    image: '',
    url: 'https://zpostapp.vercel.app/',
    open: 'zpost://',
    web: DOWNLOAD,
    label: 'Download the app',
  }));
