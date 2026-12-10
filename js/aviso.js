// =========================================
// Aviso automático: "Hoy hay culto a las 6:00 PM"
// Lee las actividades (data/actividades.json) y muestra
// la que está en curso o la próxima, según el día y la hora
// de República Dominicana.
// =========================================

// ---------- Lógica (días, horas y cálculo de la próxima actividad) ----------
const AvisoCulto = (function () {
  const DURACION_POR_DEFECTO = 120;   // minutos, si la actividad no tiene hora de fin
  const DIAS_ADELANTE = 60;           // hasta cuántos días adelante se buscan fechas específicas

  const DIAS = { domingo: 0, lunes: 1, martes: 2, miercoles: 3, jueves: 4, viernes: 5, sabado: 6 };
  const MESES = {
    enero: 0, febrero: 1, marzo: 2, abril: 3, mayo: 4, junio: 5,
    julio: 6, agosto: 7, septiembre: 8, setiembre: 8, octubre: 9, noviembre: 10, diciembre: 11
  };

  // Minúsculas y sin tildes, para comparar textos escritos de cualquier forma
  function normalizar(texto) {
    return String(texto || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
  }

  // ---------- Horas: "9:30 AM - 12:00 PM", "6:00 PM", "19:00" ----------
  function aMinutos(hora, meridiano) {
    let h = hora.h;
    if (meridiano === 'pm' && h < 12) h += 12;
    if (meridiano === 'am' && h === 12) h = 0;
    return (h % 24) * 60 + hora.min;
  }

  function leerHoras(texto) {
    const t = normalizar(texto);
    const patron = /(\d{1,2})(?::(\d{2}))?\s*(a\.?\s?m\.?|p\.?\s?m\.?)?/g;
    const horas = [];
    let m;

    while ((m = patron.exec(t)) !== null) {
      const conMinutos = m[2] !== undefined;
      const meridiano = m[3] ? (m[3].charAt(0) === 'p' ? 'pm' : 'am') : null;
      if (!conMinutos && !meridiano) continue;   // un número suelto no es una hora

      const h = parseInt(m[1], 10);
      const min = conMinutos ? parseInt(m[2], 10) : 0;
      if (h > 24 || min > 59) continue;
      horas.push({ h: h, min: min, mer: meridiano });
    }

    if (horas.length === 0) return null;

    const primera = horas[0];
    const segunda = horas[1] || null;

    // "9:30 - 12:00 PM": la primera hora toma el AM/PM de la segunda
    const merPrimera = primera.mer || (segunda && segunda.mer) || null;
    let inicio = aMinutos(primera, merPrimera);
    let fin = segunda ? aMinutos(segunda, segunda.mer) : null;

    // "11:00 - 1:00 PM": si el inicio queda después del fin, el inicio era AM
    if (fin !== null && inicio > fin && !primera.mer) {
      inicio = aMinutos(primera, 'am');
    }

    if (fin !== null && fin <= inicio) fin = null;
    if (fin === null) fin = inicio + DURACION_POR_DEFECTO;

    return { inicio: inicio, fin: fin };
  }

  // ---------- Días: "Domingos", "Lunes a viernes", "20 de diciembre", "25/12/2026" ----------
  function diasDeLaSemana(t) {
    const nombres = Object.keys(DIAS);
    const lista = '(' + nombres.join('|') + ')s?';

    if (/todos los dias|diario|diariamente/.test(t)) return [0, 1, 2, 3, 4, 5, 6];

    // Rango: "lunes a viernes"
    const rango = new RegExp('\\b' + lista + '\\s+(?:a|al|hasta el|-)\\s+' + lista + '\\b').exec(t);
    if (rango) {
      const desde = DIAS[rango[1]];
      const hasta = DIAS[rango[2]];
      const resultado = [];
      for (let d = desde; ; d = (d + 1) % 7) {
        resultado.push(d);
        if (d === hasta) break;
      }
      return resultado;
    }

    const resultado = [];
    const patron = new RegExp('\\b' + lista + '\\b', 'g');
    let m;
    while ((m = patron.exec(t)) !== null) {
      const d = DIAS[m[1]];
      if (resultado.indexOf(d) === -1) resultado.push(d);
    }
    return resultado;
  }

  function fechaEspecifica(t, ahora) {
    let y, mes, d;
    let m;

    if ((m = /(\d{4})-(\d{1,2})-(\d{1,2})/.exec(t))) {
      y = +m[1]; mes = +m[2] - 1; d = +m[3];
    } else if ((m = /(\d{1,2})\s+de\s+([a-z]+)(?:\s+(?:de\s+)?(\d{4}))?/.exec(t)) && MESES[m[2]] !== undefined) {
      d = +m[1]; mes = MESES[m[2]]; y = m[3] ? +m[3] : ahora.y;
    } else if ((m = /(\d{1,2})[\/\-](\d{1,2})(?:[\/\-](\d{2,4}))?/.exec(t))) {
      d = +m[1]; mes = +m[2] - 1;
      y = m[3] ? (+m[3] < 100 ? 2000 + +m[3] : +m[3]) : ahora.y;
    } else {
      return null;
    }

    if (mes < 0 || mes > 11 || d < 1 || d > 31) return null;
    return { y: y, m: mes, d: d };
  }

  // Devuelve los desplazamientos en días (0 = hoy) en que ocurre la actividad
  function leerDias(texto, ahora) {
    const t = normalizar(texto);
    const hoyUTC = Date.UTC(ahora.y, ahora.m, ahora.d);

    // Fecha puntual (se usa solo si el texto trae una fecha concreta)
    const fecha = fechaEspecifica(t, ahora);
    if (fecha) {
      const diferencia = Math.round((Date.UTC(fecha.y, fecha.m, fecha.d) - hoyUTC) / 86400000);
      return diferencia >= 0 && diferencia <= DIAS_ADELANTE ? [diferencia] : [];
    }

    // Semanal: se buscan los próximos 8 días
    const semana = diasDeLaSemana(t);
    const resultado = [];
    for (let desfase = 0; desfase <= 7; desfase++) {
      if (semana.indexOf((ahora.dow + desfase) % 7) !== -1) resultado.push(desfase);
    }
    return resultado;
  }

  // ---------- Próxima actividad ----------
  // ahora: { y, m (0-11), d, dow (0=domingo), min (minutos desde medianoche) }
  function proxima(actividades, ahora) {
    const candidatas = [];

    (actividades || []).forEach(function (actividad) {
      if (!actividad || !actividad.titulo) return;
      const horas = leerHoras(actividad.hora);
      if (!horas) return;

      leerDias(actividad.dia, ahora).forEach(function (desfase) {
        const inicioAbs = desfase * 1440 + horas.inicio - ahora.min;
        const finAbs = desfase * 1440 + horas.fin - ahora.min;
        if (finAbs <= 0) return;   // ya terminó

        candidatas.push({
          titulo: actividad.titulo,
          desfase: desfase,
          inicio: horas.inicio,
          fin: horas.fin,
          inicioAbs: inicioAbs,
          enCurso: inicioAbs <= 0
        });
      });
    });

    if (candidatas.length === 0) return null;
    candidatas.sort(function (a, b) { return a.inicioAbs - b.inicioAbs; });
    return candidatas[0];
  }

  // ---------- Formato ----------
  function formatearHora(minutos) {
    const h24 = Math.floor(minutos / 60) % 24;
    const min = minutos % 60;
    const h12 = ((h24 + 11) % 12) + 1;
    return h12 + ':' + (min < 10 ? '0' : '') + min + ' ' + (h24 < 12 ? 'AM' : 'PM');
  }

  return { leerHoras: leerHoras, leerDias: leerDias, proxima: proxima, formatearHora: formatearHora };
})();

// ---------- Parte visual (solo en la página principal) ----------
(function () {
  if (typeof document === 'undefined') return;

  const caja = document.getElementById('aviso');
  const etiquetaEl = document.getElementById('avisoEtiqueta');
  const textoEl = document.getElementById('avisoTexto');
  if (!caja || !etiquetaEl || !textoEl) return;

  const ZONA = 'America/Santo_Domingo';
  let actividades = [];

  // Fecha y hora actuales en República Dominicana (sin importar dónde esté la persona)
  function ahoraEnRD() {
    const partes = new Intl.DateTimeFormat('en-US', {
      timeZone: ZONA,
      weekday: 'short',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      hourCycle: 'h23'
    }).formatToParts(new Date());

    const valores = {};
    partes.forEach(function (p) { valores[p.type] = p.value; });

    const dias = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
    return {
      y: parseInt(valores.year, 10),
      m: parseInt(valores.month, 10) - 1,
      d: parseInt(valores.day, 10),
      dow: dias[valores.weekday],
      min: (parseInt(valores.hour, 10) % 24) * 60 + parseInt(valores.minute, 10)
    };
  }

  function fechaLarga(ahora, desfase) {
    const fecha = new Date(Date.UTC(ahora.y, ahora.m, ahora.d + desfase));
    const texto = fecha.toLocaleDateString('es-DO', {
      weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC'
    });
    return texto.charAt(0).toUpperCase() + texto.slice(1);
  }

  function mostrar() {
    const ahora = ahoraEnRD();
    const siguiente = AvisoCulto.proxima(actividades, ahora);

    if (!siguiente) {
      caja.hidden = true;
      return;
    }

    let etiqueta;
    let texto;

    if (siguiente.enCurso) {
      etiqueta = 'Ahora';
      texto = siguiente.titulo + ' · hasta las ' + AvisoCulto.formatearHora(siguiente.fin);
    } else {
      if (siguiente.desfase === 0) etiqueta = 'Hoy';
      else if (siguiente.desfase === 1) etiqueta = 'Mañana';
      else etiqueta = fechaLarga(ahora, siguiente.desfase);
      texto = siguiente.titulo + ' · ' + AvisoCulto.formatearHora(siguiente.inicio);
    }

    etiquetaEl.textContent = etiqueta;
    textoEl.textContent = texto;
    caja.classList.toggle('ahora', siguiente.enCurso);
    caja.hidden = false;
  }

  fetch('data/actividades.json')
    .then(function (respuesta) { return respuesta.json(); })
    .then(function (datos) {
      actividades = datos.items || [];
      mostrar();
      setInterval(mostrar, 60000);   // se actualiza solo cada minuto
    })
    .catch(function () {
      caja.hidden = true;
    });
})();
