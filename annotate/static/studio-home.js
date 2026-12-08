import {installLanguageToggle} from './harness-language.js?v=1';

const invitation = new URLSearchParams(location.hash.slice(1));
if (invitation.has('invite')) {
  const queen = new URL('./queen.html', location.href);
  queen.hash = location.hash;
  location.replace(queen);
}
installLanguageToggle();
