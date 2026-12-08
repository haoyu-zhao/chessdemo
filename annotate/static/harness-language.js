const storageKey = 'chess-annotation-language';

export function currentLanguage() {
  return localStorage.getItem(storageKey) === 'en' ? 'en' : 'zh';
}

export const t = (zh, en) => currentLanguage() === 'en' ? en : zh;

export function installLanguageToggle() {
  document.documentElement.lang = currentLanguage() === 'en' ? 'en' : 'zh-CN';
  const toggle = document.getElementById('harness-language');
  if (!toggle) return;
  toggle.textContent = t('English', '中文');
  toggle.setAttribute('aria-label', t('切换到英文', 'Switch to Chinese'));
  toggle.onclick = () => {
    localStorage.setItem(storageKey, t('en', 'zh'));
    location.reload();
  };
}
