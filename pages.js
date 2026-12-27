// Folhas descrevem regiões da Tree. Não possuem nem movem os objetos do quadro.
const TreePages = (() => {
  function validate(pages) {
    if (!Array.isArray(pages)) throw new TypeError('Lista de Folhas inválida.');
    const ids = new Set();
    for (const page of pages) {
      if (!page || typeof page.id !== 'string' || !page.id.trim() || ids.has(page.id) ||
          typeof page.name !== 'string' || !page.name.trim() ||
          ![page.x, page.y, page.width, page.height].every(Number.isFinite) ||
          !(page.x + page.width > page.x && page.y + page.height > page.y) ||
          !Number.isFinite(page.x + page.width) || !Number.isFinite(page.y + page.height))
        throw new TypeError('Folha inválida ou repetida.');
      ids.add(page.id);
    }
    return pages;
  }

  function create(id, name, start, end) {
    const page = {
      id, name: name.trim(),
      x: Math.min(start.x, end.x), y: Math.min(start.y, end.y),
      width: Math.abs(end.x - start.x), height: Math.abs(end.y - start.y)
    };
    return validate([page])[0];
  }

  function reorder(pages, id, index) {
    const from = pages.findIndex(page => page.id === id);
    if (from < 0 || !Number.isInteger(index) || index < 0 || index >= pages.length)
      throw new RangeError('Posição de Folha inválida.');
    const result = pages.slice();
    result.splice(index, 0, ...result.splice(from, 1));
    return result;
  }

  // Coordenadas da câmera em pixels de tela, região em unidades do quadro.
  function fit(page, width, height) {
    validate([page]);
    const scale = Math.min(width / page.width, height / page.height);
    if (!Number.isFinite(scale) || scale <= 0) throw new RangeError('Tela inválida.');
    return {
      scale,
      x: (width - page.width * scale) / 2 - page.x * scale,
      y: (height - page.height * scale) / 2 - page.y * scale
    };
  }

  function exportArea(page, scale = 1) {
    validate([page]);
    const width = Math.ceil(page.width * scale), height = Math.ceil(page.height * scale);
    if (![width, height].every(n => Number.isSafeInteger(n) && n > 0))
      throw new RangeError('Resolução inválida.');
    return {x: page.x, y: page.y, width, height, scale};
  }

  return {validate, create, reorder, fit, exportArea};
})();
