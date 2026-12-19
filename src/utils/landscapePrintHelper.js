export const PAPER_SPECS = {
  A4: {
    id: 'A4',
    label: 'A4 Landscape (297 × 210 mm)',
    cssSize: '297mm 210mm',
    // Printable width/height at 96dpi minus ~18mm horizontal & ~16mm vertical margins
    widthPx: 1054,
    heightPx: 720,
  },
  F4: {
    id: 'F4',
    label: 'F4 / Folio Landscape (330 × 215 mm)',
    cssSize: '330mm 215mm',
    widthPx: 1179,
    heightPx: 738,
  },
};

export function splitRowIndices(totalRows, pageCount = 1) {
  if (pageCount <= 1 || totalRows <= 2) {
    return [[0, totalRows]];
  }
  const mid = Math.ceil(totalRows / 2);
  return [
    [0, mid],
    [mid, totalRows],
  ];
}

/**
 * Automatically decide whether the Landscape table should be printed on
 * 1 page (when comfortably readable) or automatically split across 2 pages
 * (when a single page would shrink vertically below readable thresholds).
 */
export function chooseAutoPageCount({
  totalRows = 0,
  singleWidthPx = 0,
  singleHeightPx = 0,
  paperSpec = { widthPx: 1054, heightPx: 720 },
  minReadableScale = 0.76,
}) {
  if (totalRows <= 4) return 1;
  var maxW = (paperSpec && paperSpec.widthPx) || 1054;
  var maxH = (paperSpec && paperSpec.heightPx) || 720;
  var w = singleWidthPx > 0 ? singleWidthPx : maxW;
  var h = singleHeightPx > 0 ? singleHeightPx : maxH;
  var scaleW = Math.min(1, (maxW / w) * 0.985);
  var scaleH = Math.min(1, (maxH / h) * 0.98);
  if (totalRows >= 6 && scaleH < minReadableScale) {
    return 2;
  }
  if (totalRows >= 22 && scaleH < 0.82 && scaleW >= 0.65) {
    return 2;
  }
  return 1;
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function sanitizeClonedTable(sourceTable) {
  const clone = sourceTable.cloneNode(true);

  // Remove interactive-only columns/elements flagged with data-no-print or .no-print
  clone.querySelectorAll('[data-no-print="true"], .no-print').forEach((el) => el.remove());

  // Replace form inputs & selects with clean readable values
  clone.querySelectorAll('input').forEach((inp) => {
    const val = inp.type === 'checkbox' ? (inp.checked ? '✓' : '-') : inp.value || inp.placeholder || '-';
    const span = document.createElement('span');
    span.textContent = val;
    span.style.fontWeight = '600';
    inp.replaceWith(span);
  });

  clone.querySelectorAll('select').forEach((sel) => {
    const opt = sel.options[sel.selectedIndex];
    const span = document.createElement('span');
    span.textContent = opt ? opt.text : sel.value || '-';
    span.style.fontWeight = '700';
    sel.replaceWith(span);
  });

  // Remove inline "All B" quick fill buttons inside th
  clone.querySelectorAll('button').forEach((btn) => {
    if (btn.textContent?.trim() === 'All B') btn.remove();
  });

  // Strip sticky/min-width utility classes that interfere with print layout
  clone.querySelectorAll('*').forEach((el) => {
    if (typeof el.className === 'string') {
      el.className = el.className
        .replace(/\bsticky\b/g, '')
        .replace(/\bleft-0\b/g, '')
        .replace(/\bz-10\b/g, '')
        .replace(/\bmin-w-\[[^\]]+\]/g, '');
    }
  });

  return clone;
}

/**
 * Print any Rekap / Leger table as clean, readable Landscape PDF (A4 or F4).
 * Automatically uses 1 page if readable, or splits cleanly into 2 pages when tall/cramped.
 */
export function printLandscapeTable({
  tableEl,
  school = {},
  title = 'Rekap Nilai',
  subtitle = '',
  paperSize = 'A4',
  pageCount = 'auto',
  waliName = '',
  tanggal = '',
  showSignatures = true,
}) {
  if (!tableEl) return false;

  const spec = PAPER_SPECS[paperSize] || PAPER_SPECS.A4;
  const cleanTable = sanitizeClonedTable(tableEl);
  const thead = cleanTable.querySelector('thead');
  const tbody = cleanTable.querySelector('tbody');
  const tfoot = cleanTable.querySelector('tfoot');
  const allRows = tbody ? Array.from(tbody.querySelectorAll('tr')) : [];

  const renderPagesMarkup = (targetPages) => {
    const slices = splitRowIndices(allRows.length, targetPages);
    const modeClass = slices.length === 1 ? 'mode-1page' : 'mode-2page';
    return slices
      .map(([start, end], pageIdx) => {
        const pageTable = document.createElement('table');
        pageTable.className = 'print-grid-table';
        if (thead) pageTable.appendChild(thead.cloneNode(true));
        const pageTbody = document.createElement('tbody');
        allRows.slice(start, end).forEach((r) => pageTbody.appendChild(r.cloneNode(true)));
        pageTable.appendChild(pageTbody);
        if (tfoot && pageIdx === slices.length - 1) {
          pageTable.appendChild(tfoot.cloneNode(true));
        }

        const isLastPage = pageIdx === slices.length - 1;
        return `
          <section class="print-page ${modeClass} ${pageIdx > 0 ? 'page-break' : ''}">
            <div class="page-inner">
              ${
                school.kopUrl
                  ? `<div class="kop-wrap"><img src="${escapeHtml(school.kopUrl)}" alt="Kop Sekolah" class="kop-img" /></div>`
                  : `<div class="kop-text">
                      <div class="kop-sub">${escapeHtml(school.nama || 'SDIT Mutiara Insan')}</div>
                      <div class="kop-addr">${escapeHtml(school.alamat || '')}</div>
                    </div>`
              }
              <div class="doc-header">
                <div>
                  <h1>${escapeHtml(title)}</h1>
                  ${subtitle ? `<p class="sub">${escapeHtml(subtitle)}</p>` : ''}
                </div>
                <div class="page-badge">Hal ${pageIdx + 1} / ${slices.length} • ${spec.id} Landscape</div>
              </div>
              <div class="table-wrap">${pageTable.outerHTML}</div>
              ${
                showSignatures && isLastPage
                  ? `<div class="sig-row">
                      <div class="sig-box">
                        <div>Mengetahui,</div>
                        <div>Kepala ${escapeHtml(school.nama || 'Sekolah')}</div>
                        <div class="sig-space"></div>
                        <div class="sig-name">${escapeHtml(school.kepalaSekolah || 'Kepala Sekolah')}</div>
                      </div>
                      <div class="sig-box">
                        <div>${escapeHtml(tanggal || school.kota || 'Cibitung')}</div>
                        <div>Wali Kelas / Guru Pengampu</div>
                        <div class="sig-space"></div>
                        <div class="sig-name">${escapeHtml(waliName || '................................')}</div>
                      </div>
                    </div>`
                  : ''
              }
            </div>
          </section>
        `;
      })
      .join('');
  };

  const forcedPages = pageCount === 'auto' ? null : Number(pageCount);
  const singlePagesHtml = renderPagesMarkup(forcedPages || 1);
  const twoPagesHtml = forcedPages ? '' : renderPagesMarkup(2);

  const html = `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="UTF-8" />
<title>${escapeHtml(title)}</title>
<style>
  @page {
    size: ${spec.cssSize};
    margin: 7mm 9mm;
  }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    padding: 0;
    font-family: 'Plus Jakarta Sans', Arial, Helvetica, sans-serif;
    color: #0f172a;
    background: #fff;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  .print-page {
    width: 100%;
    overflow: visible;
  }
  .page-break {
    page-break-before: always;
    break-before: page;
  }
  .page-inner {
    width: max-content;
    min-width: 100%;
    transform-origin: top left;
  }
  .kop-wrap {
    text-align: center;
    margin-bottom: 6px;
  }
  .kop-img {
    max-height: 70px;
    width: auto;
    max-width: 100%;
    object-fit: contain;
  }
  .kop-text {
    border-bottom: 2px solid #113E32;
    padding-bottom: 4px;
    margin-bottom: 6px;
  }
  .kop-sub {
    font-size: 14px;
    font-weight: 800;
    text-transform: uppercase;
    color: #113E32;
  }
  .kop-addr {
    font-size: 10px;
    color: #475569;
  }
  .doc-header {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: 12px;
    margin-bottom: 8px;
  }
  .doc-header h1 {
    margin: 0;
    font-size: 13px;
    font-weight: 800;
    color: #111C18;
  }
  .doc-header .sub {
    margin: 2px 0 0;
    font-size: 10px;
    color: #475569;
  }
  .page-badge {
    font-size: 9.5px;
    font-weight: 700;
    color: #113E32;
    background: #EEF6F0;
    border: 1px solid #CDE2D3;
    padding: 2px 8px;
    border-radius: 6px;
    white-space: nowrap;
  }
  .print-grid-table {
    width: 100%;
    border-collapse: collapse;
    font-size: 9.5px;
  }
  .mode-2page .print-grid-table {
    font-size: 10.5px;
  }
  .print-grid-table th,
  .print-grid-table td {
    border: 1px solid #CBD5E1;
    padding: 3px 5px;
    vertical-align: middle;
    line-height: 1.25;
  }
  .mode-2page .print-grid-table th,
  .mode-2page .print-grid-table td {
    padding: 4px 6px;
  }
  .print-grid-table thead th {
    background-color: #EEF6F0 !important;
    color: #111C18 !important;
    font-weight: 800;
    text-align: center;
  }
  .print-grid-table tfoot td {
    background-color: #F7F3EA !important;
    font-weight: 700;
  }
  .print-grid-table tbody tr:nth-child(even) {
    background-color: #FAFBFA;
  }
  .sig-row {
    display: flex;
    justify-content: space-between;
    margin-top: 14px;
    font-size: 10px;
  }
  .sig-box {
    width: 220px;
    text-align: center;
  }
  .sig-space {
    height: 36px;
  }
  .sig-name {
    font-weight: 800;
    text-decoration: underline;
  }
</style>
</head>
<body>
  <div id="print-root">${singlePagesHtml}</div>
  ${twoPagesHtml ? `<template id="two-page-tpl">${twoPagesHtml}</template>` : ''}
  <script>
    ${chooseAutoPageCount.toString()}
    window.addEventListener('load', function() {
      var maxW = ${spec.widthPx};
      var maxH = ${spec.heightPx};
      var totalRows = ${allRows.length};
      var root = document.getElementById('print-root');
      var twoTpl = document.getElementById('two-page-tpl');

      if (twoTpl && root) {
        var firstInner = root.querySelector('.page-inner');
        var singleW = firstInner ? (firstInner.scrollWidth || maxW) : maxW;
        var singleH = firstInner ? (firstInner.scrollHeight || maxH) : maxH;
        var decided = chooseAutoPageCount({
          totalRows: totalRows,
          singleWidthPx: singleW,
          singleHeightPx: singleH,
          paperSpec: { widthPx: maxW, heightPx: maxH },
          minReadableScale: 0.76
        });
        if (decided === 2) {
          root.replaceChildren(twoTpl.content.cloneNode(true));
        }
      }

      var scalePages = function() {
        var inners = document.querySelectorAll('#print-root .page-inner');
        for (var i = 0; i < inners.length; i++) {
          var el = inners[i];
          var w = el.scrollWidth || maxW;
          var h = el.scrollHeight || maxH;
          var ratio = Math.min(1, (maxW / w) * 0.985, (maxH / h) * 0.98);
          if (ratio < 0.45) ratio = 0.45;
          if (ratio < 0.999) {
            el.style.zoom = ratio.toFixed(3);
          } else {
            el.style.width = '100%';
          }
        }
      };

      setTimeout(function() {
        scalePages();
        window.focus();
        window.print();
      }, 150);
    });
  </script>
</body>
</html>`;

  const oldFrame = document.getElementById('erapor-landscape-print-frame');
  if (oldFrame) oldFrame.remove();

  const iframe = document.createElement('iframe');
  iframe.id = 'erapor-landscape-print-frame';
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow.document;
  doc.open();
  doc.write(html);
  doc.close();
  return true;
}
