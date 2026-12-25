export function parseMenu(workbook) {
  return {
    pages: workbook.SheetNames
      .filter(isMenuSheet)
      .map((name) => ({ name, items: [] })),
  };
}

function isMenuSheet(name) {
  return !name.startsWith('_');
}
