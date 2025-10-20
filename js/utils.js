/* eslint-disable no-undef */
/**
 * Utilidades generales disponibles como AppUtils
 * Mantener funciones puras y pequeñas para facilitar el testeo mental.
 */
const AppUtils = (() => {
  const MONTH_NAMES = [
    'enero',
    'febrero',
    'marzo',
    'abril',
    'mayo',
    'junio',
    'julio',
    'agosto',
    'septiembre',
    'octubre',
    'noviembre',
    'diciembre'
  ];

  const WEEKDAY_NAMES = ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'];

  const currencyFormatterCache = new Map();

  const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

  const uid = (prefix = 'id') => {
    const random = Math.random().toString(36).substring(2, 10);
    const timestamp = Date.now().toString(36);
    return `${prefix}_${timestamp}_${random}`;
  };

  const parseDate = (input) => {
    if (!input) return null;
    if (input instanceof Date) return new Date(input.getTime());
    const parsed = new Date(input);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  };

  const toISODate = (date) => {
    const d = parseDate(date);
    if (!d) return '';
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  };

  const formatDate = (date, options = {}) => {
    const d = parseDate(date);
    if (!d) return '';
    const opts = {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      ...options
    };
    return new Intl.DateTimeFormat('es-ES', opts).format(d);
  };

  const addDays = (date, amount = 1) => {
    const d = parseDate(date) || new Date();
    const clone = new Date(d);
    clone.setDate(clone.getDate() + amount);
    return clone;
  };

  const startOfWeek = (date, start = 1) => {
    const d = parseDate(date) || new Date();
    const diff = (d.getDay() + 6) % 7; // 0 lunes
    const result = addDays(d, -diff);
    if (start !== 1) {
      const offset = (start + 7 - 1) % 7;
      return addDays(result, offset);
    }
    return result;
  };

  const startOfMonth = (date) => {
    const d = parseDate(date) || new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  };

  const endOfMonth = (date) => {
    const d = parseDate(date) || new Date();
    return new Date(d.getFullYear(), d.getMonth() + 1, 0);
  };

  const daysInMonth = (date) => {
    const d = parseDate(date) || new Date();
    return new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  };

  const isSameDay = (a, b) => {
    const da = parseDate(a);
    const db = parseDate(b);
    if (!da || !db) return false;
    return (
      da.getFullYear() === db.getFullYear() &&
      da.getMonth() === db.getMonth() &&
      da.getDate() === db.getDate()
    );
  };

  const isToday = (date) => isSameDay(date, new Date());

  const formatRelativeDate = (date) => {
    const d = parseDate(date);
    if (!d) return '';
    const today = new Date();
    const diff = Math.ceil((d - today) / (1000 * 60 * 60 * 24));
    if (diff === 0) return 'Hoy';
    if (diff === 1) return 'Mañana';
    if (diff === -1) return 'Ayer';
    if (diff > 1 && diff < 7) return `En ${diff} días`;
    if (diff < -1 && diff > -7) return `Hace ${Math.abs(diff)} días`;
    return formatDate(d);
  };

  const formatCurrency = (value = 0, currency = 'EUR', locale = 'es-ES') => {
    const key = `${currency}-${locale}`;
    let formatter = currencyFormatterCache.get(key);
    if (!formatter) {
      formatter = new Intl.NumberFormat(locale, {
        style: 'currency',
        currency,
        minimumFractionDigits: 2
      });
      currencyFormatterCache.set(key, formatter);
    }
    return formatter.format(Number(value) || 0);
  };

  const parseCurrency = (str = '') => {
    if (typeof str === 'number') return str;
    const normalized = str.replace(/[^0-9,-]+/g, '').replace(',', '.');
    const value = parseFloat(normalized);
    return Number.isNaN(value) ? 0 : value;
  };

  const sumBy = (collection = [], iteratee = (item) => Number(item)) =>
    collection.reduce((acc, item, idx) => acc + (Number(iteratee(item, idx)) || 0), 0);

  const groupBy = (collection, iteratee) =>
    collection.reduce((acc, item) => {
      const key = typeof iteratee === 'function' ? iteratee(item) : item[iteratee];
      const groupKey = key != null ? key : '__undefined__';
      if (!acc[groupKey]) acc[groupKey] = [];
      acc[groupKey].push(item);
      return acc;
    }, {});

  const sortBy = (collection, iteratee, direction = 'asc') => {
    const copy = [...collection];
    const multiplier = direction === 'desc' ? -1 : 1;
    copy.sort((a, b) => {
      const valueA = typeof iteratee === 'function' ? iteratee(a) : a[iteratee];
      const valueB = typeof iteratee === 'function' ? iteratee(b) : b[iteratee];
      if (valueA == null && valueB == null) return 0;
      if (valueA == null) return 1;
      if (valueB == null) return -1;
      if (valueA > valueB) return multiplier;
      if (valueA < valueB) return -multiplier;
      return 0;
    });
    return copy;
  };

  const paginate = (collection, page = 1, pageSize = 10) => {
    const total = collection.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const current = clamp(page, 1, totalPages);
    const start = (current - 1) * pageSize;
    const items = collection.slice(start, start + pageSize);
    return { items, total, page: current, pageSize, totalPages };
  };

  const debounce = (fn, wait = 200) => {
    let timer;
    return (...args) => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => fn(...args), wait);
    };
  };

  const throttle = (fn, wait = 200) => {
    let lastExecuted = 0;
    let timer;
    return (...args) => {
      const now = Date.now();
      if (now - lastExecuted >= wait) {
        lastExecuted = now;
        fn(...args);
      } else {
        window.clearTimeout(timer);
        timer = window.setTimeout(() => {
          lastExecuted = Date.now();
          fn(...args);
        }, wait - (now - lastExecuted));
      }
    };
  };

  const sanitizeString = (str = '') =>
    str
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();

  const downloadFile = (filename, data, mime = 'application/json') => {
    const blob = new Blob([data], { type: mime });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  };

  const readFileAsText = (file) =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error);
      reader.readAsText(file, 'utf-8');
    });

  const csvSerialize = (rows, delimiter = ';') => {
    const escapeCell = (cell) => {
      if (cell == null) return '';
      const str = String(cell);
      if (/[",\n;]/.test(str)) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };
    return rows.map((row) => row.map(escapeCell).join(delimiter)).join('\n');
  };

  const csvParse = (text, delimiter = ';') => {
    const pattern = new RegExp(
      `(${delimiter}|\\r?\\n|\\r|^)` + '(?:"([^"]*(?:""[^"]*)*)"|([^"' + delimiter + '\\r\\n]*))',
      'gi'
    );
    const rows = [[]];
    let matches;
    while ((matches = pattern.exec(text))) {
      const matchedDelimiter = matches[1];
      if (matchedDelimiter.length && matchedDelimiter !== delimiter) {
        rows.push([]);
      }
      const value = matches[2]
        ? matches[2].replace(/""/g, '"')
        : matches[3] || '';
      rows[rows.length - 1].push(value.trim());
    }
    return rows.filter((row) => row.some((cell) => cell.length));
  };

  const monthLabel = (date) => {
    const d = parseDate(date) || new Date();
    return `${MONTH_NAMES[d.getMonth()].charAt(0).toUpperCase()}${MONTH_NAMES[d
      .getMonth()
      ].slice(1)} ${d.getFullYear()}`;
  };

  const getMonthRange = (monthsBack = 12, anchor = new Date()) => {
    const result = [];
    for (let i = monthsBack - 1; i >= 0; i -= 1) {
      const date = new Date(anchor.getFullYear(), anchor.getMonth() - i, 1);
      const label = `${MONTH_NAMES[date.getMonth()].slice(0, 3)} ${String(date.getFullYear()).slice(-2)}`;
      result.push({ date, label });
    }
    return result;
  };

  const getWeekdays = () => [...WEEKDAY_NAMES];

  const getUpcomingDays = (days = 7, start = new Date()) => {
    const list = [];
    for (let i = 0; i < days; i += 1) {
      const date = addDays(start, i);
      list.push({ date, label: formatDate(date, { day: '2-digit', month: 'short' }) });
    }
    return list;
  };

  const computeShipmentTotalCost = (shipment) => {
    if (!shipment || !shipment.costes) return 0;
    const { envio = 0, embalaje = 0, comisionPlataforma = 0, otros = 0 } = shipment.costes;
    return (Number(envio) || 0) + (Number(embalaje) || 0) + (Number(comisionPlataforma) || 0) + (Number(otros) || 0);
  };

  const computeShipmentRevenue = (shipment) => {
    if (!shipment || !Array.isArray(shipment.items)) return 0;
    return shipment.items.reduce((acc, item) => {
      const unidades = Number(item.unidades) || 0;
      const precio = Number(item.precioVentaUnit) || 0;
      return acc + unidades * precio;
    }, 0);
  };

  const computeShipmentMargin = (shipment, cogs = 0) => {
    const ingresos = computeShipmentRevenue(shipment);
    const costes = computeShipmentTotalCost(shipment);
    return ingresos - costes - (Number(cogs) || 0);
  };

  return {
    uid,
    parseDate,
    toISODate,
    formatDate,
    formatRelativeDate,
    addDays,
    startOfWeek,
    startOfMonth,
    endOfMonth,
    daysInMonth,
    isSameDay,
    isToday,
    formatCurrency,
    parseCurrency,
    sumBy,
    groupBy,
    sortBy,
    paginate,
    debounce,
    throttle,
    sanitizeString,
    downloadFile,
    readFileAsText,
    csvSerialize,
    csvParse,
    monthLabel,
    getMonthRange,
    getWeekdays,
    getUpcomingDays,
    clamp,
    computeShipmentTotalCost,
    computeShipmentRevenue,
    computeShipmentMargin
  };
})();

window.AppUtils = AppUtils;
