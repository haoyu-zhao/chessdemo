import {installLanguageToggle, t} from './harness-language.js?v=1';

installLanguageToggle();

function add(parent, tag, text) {
  const child = document.createElement(tag);
  child.textContent = text;
  parent.append(child);
  return child;
}

async function showTaxonomy() {
  const [catalog, library] = await Promise.all([
    fetch(new URL('./catalog.json', import.meta.url)).then(response => response.json()),
    fetch(new URL('../harness-data/guided/library.json', import.meta.url)).then(response => response.ok ? response.json() : null).catch(() => null)
  ]);
  const container = document.getElementById('method-taxonomy');
  const count = document.getElementById('method-count');
  count.textContent = library
    ? t(`${catalog.concepts.length} 个概念 · ${library.initial_count} 个初始检测器 · ${library.active_count} 个当前检测器`,
        `${catalog.concepts.length} concepts · ${library.initial_count} initial detectors · ${library.active_count} active detectors`)
    : t(`${catalog.concepts.length} 个高层概念`, `${catalog.concepts.length} high-level concepts`);
  const groups = new Map();
  for (const concept of catalog.concepts) {
    const group = t(concept.group, concept.group_en);
    if (!groups.has(group)) {
      const box = add(container, 'article', '');
      box.className = 'taxonomy-group';
      add(box, 'h3', group);
      groups.set(group, box);
    }
    const box = add(groups.get(group), 'details', '');
    add(box, 'summary', t(concept.name, concept.name_en));
    add(box, 'p', t(concept.description, concept.description_en));
    for (const detector of library?.concepts[concept.id] || []) {
      const entry = add(box, 'details', '');
      add(entry, 'summary', detector.name + ' · ' + detector.source_label);
      add(entry, 'p', detector.description);
      for (const condition of detector.applicability_conditions) add(entry, 'p', condition);
      if (detector.tests) add(entry, 'p', t(`可复现测试 ${detector.tests.passed}/${detector.tests.total}`,
        `Reproducible tests ${detector.tests.passed}/${detector.tests.total}`));
      for (const example of detector.examples || []) {
        const link = add(entry, 'a', t('示例 ', 'Example ') + example.case_id);
        link.href = new URL('../harness.html?case=' + encodeURIComponent(example.case_id), import.meta.url).href;
      }
      add(entry, 'pre', detector.predicate_code);
    }
  }
}
showTaxonomy().catch(() => {
  document.getElementById('method-count').textContent = t('概念目录暂时无法加载。', 'The concept catalog could not be loaded.');
});
