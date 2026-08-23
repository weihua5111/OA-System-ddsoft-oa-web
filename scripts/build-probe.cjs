const { build } = require('vite');
build({ logLevel: 'silent', mode: 'dev' })
  .then(() => {
    console.log('BUILD OK');
    process.exit(0);
  })
  .catch(e => {
    console.log('BUILD_ERR_ID=' + (e && e.id ? e.id : '(none)'));
    console.log('BUILD_ERR_MSG=' + (e && e.message ? e.message.split('\n')[0] : String(e)));
    process.exit(1);
  });
