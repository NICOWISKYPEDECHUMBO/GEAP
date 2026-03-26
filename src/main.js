// src/main.js
// Este arquivo implementa a lógica de front‑end para o Gerenciador de Dados.
// O objetivo é permitir importar dados de planilhas via copiar/colar,
// armazená‑los no armazenamento local do navegador (localStorage) e
// consultá‑los com filtros e totalização de valores. O projeto é
// construído com Vite, mas usa bibliotecas via CDN para simplificar.

// Função utilitária para detectar o delimitador em um texto colado.
function detectDelimiter(text) {
  if (text.indexOf('\t') !== -1) return '\t';
  if (text.indexOf(';') !== -1) return ';';
  return ',';
}

// Converte o texto colado em objeto com cabeçalhos e linhas.
function parseData(text) {
  const delimiter = detectDelimiter(text);
  const lines = text.trim().split(/\r?\n/);
  if (lines.length === 0) return { headers: [], rows: [] };
  const headers = lines[0].split(delimiter).map((h) => h.trim());
  const rows = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(delimiter).map((c) => c.trim());
    rows.push(cols);
  }
  return { headers, rows };
}

// LocalStorage helpers: salva dataset, lista nomes, obtém dataset.
function saveDataset(name, headers, rows) {
  const keyNames = 'dataset_names';
  let list = [];
  try {
    list = JSON.parse(localStorage.getItem(keyNames)) || [];
  } catch (e) {
    list = [];
  }
  if (!list.includes(name)) {
    list.push(name);
    localStorage.setItem(keyNames, JSON.stringify(list));
  }
  localStorage.setItem('dataset_' + name, JSON.stringify({ headers, rows }));
}

function getDatasetNames() {
  try {
    return JSON.parse(localStorage.getItem('dataset_names')) || [];
  } catch (e) {
    return [];
  }
}

function getDataset(name) {
  const data = localStorage.getItem('dataset_' + name);
  if (!data) return { headers: [], rows: [] };
  try {
    return JSON.parse(data);
  } catch (e) {
    return { headers: [], rows: [] };
  }
}

// Element references
const importModal = document.getElementById('importModal');
const searchModal = document.getElementById('searchModal');
const openImportBtn = document.getElementById('openImport');
const closeImportBtn = document.getElementById('closeImport');
const previewImportBtn = document.getElementById('previewImport');
const saveImportBtn = document.getElementById('saveImport');
const importPreview = document.getElementById('importPreview');
const datasetNameInput = document.getElementById('datasetName');
const importDataTextarea = document.getElementById('importData');

const openSearchBtn = document.getElementById('openSearch');
const closeSearchBtn = document.getElementById('closeSearch');
const selectDataset = document.getElementById('selectDataset');
const selectStatus = document.getElementById('selectStatus');
const statusFilterContainer = document.getElementById('statusFilterContainer');
const dataTableElem = document.getElementById('dataTable');

// Variáveis globais para DataTable e índices das colunas.
let dataTableInstance = null;
let statusColIndex = -1;
let valueColIndex = -1;

// Exibe o modal de importação.
function showImportModal() {
  importModal.hidden = false;
  document.body.classList.add('modal-open');
  // Limpa campos
  datasetNameInput.value = '';
  importDataTextarea.value = '';
  importPreview.innerHTML = '';
}

// Fecha o modal de importação.
function hideImportModal() {
  importModal.hidden = true;
  document.body.classList.remove('modal-open');
}

// Exibe o modal de consulta e carrega as tabelas disponíveis.
function showSearchModal() {
  searchModal.hidden = false;
  document.body.classList.add('modal-open');
  updateDatasetOptions();
  // Carrega a primeira tabela, se existir.
  const names = getDatasetNames();
  if (names.length > 0) {
    loadDataset(names[0]);
  } else {
    // Limpa exibição se não houver datasets.
    if (dataTableInstance) {
      dataTableInstance.clear().destroy();
      dataTableInstance = null;
    }
    dataTableElem.querySelector('thead').innerHTML = '';
    dataTableElem.querySelector('tbody').innerHTML = '';
    dataTableElem.querySelector('tfoot tr').innerHTML = '';
    statusFilterContainer.style.display = 'none';
  }
}

// Fecha o modal de consulta.
function hideSearchModal() {
  searchModal.hidden = true;
  document.body.classList.remove('modal-open');
}

// Atualiza a lista de datasets no select.
function updateDatasetOptions() {
  const names = getDatasetNames();
  selectDataset.innerHTML = '';
  names.forEach((name) => {
    const option = document.createElement('option');
    option.value = name;
    option.textContent = name;
    selectDataset.appendChild(option);
  });
}

// Pré-visualiza os dados colados na importação.
function previewImport() {
  const text = importDataTextarea.value;
  if (!text) {
    alert('Cole os dados da planilha primeiro.');
    return;
  }
  const parsed = parseData(text);
  // Renderiza preview em tabela simples
  let html = '<table class="table table-sm table-bordered table-dark"><thead><tr>';
  parsed.headers.forEach((h) => {
    html += `<th>${h}</th>`;
  });
  html += '</tr></thead><tbody>';
  parsed.rows.forEach((row) => {
    html += '<tr>';
    parsed.headers.forEach((_, i) => {
      html += `<td>${row[i] || ''}</td>`;
    });
    html += '</tr>';
  });
  html += '</tbody></table>';
  importPreview.innerHTML = html;
  // Armazena temporariamente para salvar depois
  window.__parsedImport = parsed;
}

// Salva os dados importados no localStorage.
function saveImport() {
  const name = datasetNameInput.value.trim();
  if (!name) {
    alert('Informe um nome para a tabela (apenas letras, números ou underline).');
    return;
  }
  // Usa dados parseados, ou parseia novamente se ainda não foi pré-visualizado.
  let parsed = window.__parsedImport;
  if (!parsed) {
    const text = importDataTextarea.value;
    if (!text) {
      alert('Cole os dados da planilha primeiro.');
      return;
    }
    parsed = parseData(text);
  }
  saveDataset(name, parsed.headers, parsed.rows);
  alert('Tabela "' + name + '" salva com sucesso.');
  hideImportModal();
}

// Carrega um dataset e inicializa a DataTable.
function loadDataset(name) {
  const dataset = getDataset(name);
  const headers = dataset.headers || [];
  const rows = dataset.rows || [];
  // Identifica índices das colunas "situação" e "valor".
  statusColIndex = headers.findIndex((h) => h.toLowerCase().includes('situa'));
  valueColIndex = headers.findIndex((h) => h.toLowerCase().includes('valor'));
  // Configura cabeçalho, corpo e rodapé da tabela.
  const thead = dataTableElem.querySelector('thead');
  thead.innerHTML = '<tr>' + headers.map((h) => `<th>${h}</th>`).join('') + '</tr>';
  const tbody = dataTableElem.querySelector('tbody');
  tbody.innerHTML = rows
    .map((row) => {
      return '<tr>' + headers.map((_, i) => `<td>${row[i] != null ? row[i] : ''}</td>`).join('') + '</tr>';
    })
    .join('');
  // Define tfoot com número de colunas correto
  const tfootRow = dataTableElem.querySelector('tfoot tr');
  tfootRow.innerHTML = headers.map(() => '<th></th>').join('');
  // Destroi instância anterior se existir
  if (dataTableInstance) {
    dataTableInstance.clear().destroy();
    dataTableInstance = null;
  }
  // Inicializa DataTable
  dataTableInstance = $(dataTableElem).DataTable({
    pageLength: 10,
    lengthMenu: [ [10, 25, 50, -1], [10, 25, 50, 'Todos'] ],
    orderCellsTop: true,
    fixedHeader: true,
    footerCallback: function (row, data, start, end, display) {
      if (valueColIndex < 0) return;
      const api = this.api();
      const parseValor = function (v) {
        if (typeof v === 'string') {
          // remove R$, espaços e separadores de milhar
          let cleaned = v.replace(/[^0-9,.-]+/g, '');
          cleaned = cleaned.replace(/\./g, '').replace(',', '.');
          const num = parseFloat(cleaned);
          return isNaN(num) ? 0 : num;
        }
        return typeof v === 'number' ? v : 0;
      };
      const total = api
        .column(valueColIndex, { page: 'current' })
        .data()
        .reduce(function (sum, val) {
          return sum + parseValor(val);
        }, 0);
      const footerCell = $(api.column(valueColIndex).footer());
      footerCell.html(
        'Total: R$ ' + total.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
      );
    },
  });
  // Remove linha de filtros antiga, se existir
  $(dataTableElem).find('thead tr.filters').remove();
  // Cria linha de filtros personalizada
  const filterRow = $('<tr>').addClass('filters');
  headers.forEach(function (h, i) {
    const th = $('<th>');
    if (i === statusColIndex && statusColIndex >= 0) {
      // Preenchimento do select de status
      const select = $('<select>').addClass('form-select form-select-sm');
      select.append($('<option>', { value: '', text: 'Todas' }));
      // Valores únicos
      const unique = {};
      rows.forEach(function (row) {
        const val = row[i] || '';
        unique[val] = true;
      });
      Object.keys(unique).forEach(function (val) {
        select.append($('<option>', { value: val, text: val }));
      });
      // Exibe o container do select (será preenchido após a inicialização)
      statusFilterContainer.style.display = '';
      // Usa um span vazio para manter o alinhamento da coluna de filtros
      th.append('<span></span>');
    } else {
      const input = $('<input>', {
        type: 'text',
        class: 'form-control form-control-sm',
        placeholder: 'Filtrar ' + h,
      });
      // Evento: filtra coluna
      input.on('keyup change clear', function () {
        if (dataTableInstance.column(i).search() !== this.value) {
          dataTableInstance.column(i).search(this.value).draw();
        }
      });
      th.append(input);
    }
    filterRow.append(th);
  });
  $(dataTableElem).find('thead').append(filterRow);
  // Preenche selectStatus fora da tabela com os mesmos valores
  if (statusColIndex >= 0) {
    // Carregar select de status
    const unique = {};
    rows.forEach(function (row) {
      const val = row[statusColIndex] || '';
      unique[val] = true;
    });
    selectStatus.innerHTML = '<option value="">Todas</option>';
    Object.keys(unique).forEach(function (val) {
      const opt = document.createElement('option');
      opt.value = val;
      opt.textContent = val;
      selectStatus.appendChild(opt);
    });
    statusFilterContainer.style.display = '';
  } else {
    statusFilterContainer.style.display = 'none';
  }
}

// Filtra a coluna de situação com base no select externo.
function applyStatusFilter() {
  const val = selectStatus.value;
  if (dataTableInstance && statusColIndex >= 0) {
    dataTableInstance.column(statusColIndex).search(val ? '^' + escapeRegExp(val) + '$' : '', true, false).draw();
  }
}

// Escapa caracteres especiais para uso em regex
function escapeRegExp(string) {
  return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// EVENTOS DE UI
openImportBtn.addEventListener('click', showImportModal);
closeImportBtn.addEventListener('click', hideImportModal);
previewImportBtn.addEventListener('click', previewImport);
saveImportBtn.addEventListener('click', saveImport);

openSearchBtn.addEventListener('click', showSearchModal);
closeSearchBtn.addEventListener('click', hideSearchModal);
selectDataset.addEventListener('change', (e) => {
  const name = e.target.value;
  if (name) loadDataset(name);
});
selectStatus.addEventListener('change', applyStatusFilter);