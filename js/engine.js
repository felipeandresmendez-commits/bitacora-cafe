/* Motor de cálculo: convierte (receta + cantidad + molino + café + sabor) en una ficha lista para usar. */
(function () {
  const C = window.Cafe;

  /* ---------- Utilidades de formato ---------- */
  C.coma = (n, d) => Number(n).toFixed(d).replace('.', ',');
  C.num = (n, d = 1) => {
    const s = Number(n).toFixed(d);
    return (d > 0 ? s.replace(/\.?0+$/, '') : s).replace('.', ',');
  };
  C.mmss = (s) => {
    s = Math.max(0, Math.round(s));
    return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  };
  C.hms = (s) => {
    s = Math.max(0, Math.round(s));
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
    return h + ':' + String(m).padStart(2, '0') + ':' + String(x).padStart(2, '0');
  };
  C.duracion = (s) => {
    if (s >= 3600) {
      const h = s / 3600;
      return (Number.isInteger(h) ? h : C.num(h, 1)) + ' h';
    }
    return C.mmss(s);
  };
  C.esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  C.uid = () => 'x' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  C.byId = (arr, id) => arr.find((x) => x.id === id);
  C.method = (id) => C.byId(C.METHODS, id) || C.METHODS[0];
  C.grinder = (id) => C.byId(C.GRINDERS, id) || C.GRINDERS[0];
  C.tune = (id) => C.byId(C.TUNES, id) || C.TUNES[1];

  /* Rango de café (g) de una receta: el suyo si lo declara; si no, el del método. Siempre contiene la dosis base. */
  C.dosisRango = (rec) => {
    const m = C.method(rec.metodo).dosis;
    const r = rec.dosisRango || [m.min, m.max];
    return [Math.min(r[0], rec.dosis), Math.max(r[1], rec.dosis)];
  };

  C.nearestLevel = (um) =>
    C.GRIND_LEVELS.reduce((best, l) => (Math.abs(l.um - um) < Math.abs(best.um - um) ? l : best), C.GRIND_LEVELS[0]);

  /* ---------- Molinos ---------- */
  function interp(puntos, um) {
    const p = puntos;
    if (um <= p[0][0]) {
      const k = (p[1][1] - p[0][1]) / (p[1][0] - p[0][0]);
      return p[0][1] + k * (um - p[0][0]);
    }
    for (let i = 1; i < p.length; i++) {
      if (um <= p[i][0]) {
        const t = (um - p[i - 1][0]) / (p[i][0] - p[i - 1][0]);
        return p[i - 1][1] + t * (p[i][1] - p[i - 1][1]);
      }
    }
    const n = p.length;
    const k = (p[n - 1][1] - p[n - 2][1]) / (p[n - 1][0] - p[n - 2][0]);
    return p[n - 1][1] + k * (um - p[n - 1][0]);
  }

  const roundTo = (v, paso) => Math.round(v / paso) * paso;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  /* Ajuste sugerido de un molino para un tamaño en micras. offset = ajuste personal del usuario. */
  C.settingFor = (grinder, um, offset) => {
    const raw = interp(grinder.puntos, um) + (offset || 0);
    const v = clamp(roundTo(raw, grinder.paso), grinder.min, grinder.max);
    return { value: Number(v.toFixed(3)), clamped: v !== roundTo(raw, grinder.paso), tooFine: um < grinder.minUm };
  };

  /* Cómo se lee un ajuste en el molino. main = lo que se busca en el dial; extra = equivalencia útil. */
  C.fmtSetting = (grinder, v) => {
    switch (grinder.fmt) {
      case 'decimas': /* dial con número y clics: 6,8 = número 6 y 8 clics */
        return { main: C.coma(v, 1), extra: '' };
      case 'quarters': {
        let whole = Math.floor(v + 1e-6);
        let frac = Math.round((v - whole) * 4);
        if (frac === 4) { whole += 1; frac = 0; }
        return { main: whole + ['', '¼', '½', '¾'][frac], extra: '' };
      }
      case 'rnc': { /* 1Zpresso: vuelta.número.clic a partir de clics totales */
        const c = Math.round(v);
        const r = Math.floor(c / grinder.cpr), rest = c % grinder.cpr;
        const n = Math.floor(rest / grinder.cpn), k = rest % grinder.cpn;
        const main = grinder.corto && r === 0 ? n + '.' + k : r + '.' + n + '.' + k;
        return { main, extra: c + ' clics' };
      }
      case 'clicsVuelta': {
        const c = Math.round(v);
        const r = Math.floor(c / grinder.cpr), rest = c % grinder.cpr;
        return { main: String(c), extra: r ? r + (r === 1 ? ' vuelta' : ' vueltas') + (rest ? ' + ' + rest : '') : '' };
      }
      case 'thirds': {
        let whole = Math.floor(v + 1e-6);
        let frac = Math.round((v - whole) * 3);
        if (frac === 3) { whole += 1; frac = 0; }
        return { main: whole + ['', '⅓', '⅔'][frac], extra: '' };
      }
      case 'dec':
        return { main: C.num(v, 2), extra: '' };
      default:
        return { main: String(Math.round(v)), extra: '' };
    }
  };

  /* Unidad que se cuenta al calibrar o corregir (clics aunque se lea en vuelta.número.clic) */
  C.unitBase = (g) => g.base || g.unidad;

  /* Categoría de molienda de un método (V60 → pour-over, prensa → prensa/cold brew…) */
  C.methodCat = (metodoId) => C.byId(C.GRIND_CATS, C.method(metodoId).cat) || C.GRIND_CATS[3];

  /* Rango real [desde, hasta] de un molino para una categoría, en sus unidades; null si no sirve.
     Molinos con tabla real: lo declarado. Molinos antiguos: se deriva de su curva en los bordes de la banda. */
  C.grinderRange = (g, catId) => {
    const cat = C.byId(C.GRIND_CATS, catId);
    if (!cat) return null;
    if (g.rangos) return g.rangos[catId] || null;
    if (cat.hi <= g.minUm) return null;
    const r = [C.settingFor(g, Math.max(cat.lo, g.minUm), 0).value, C.settingFor(g, cat.hi, 0).value];
    return r[0] === r[1] ? null : r; /* el molino no distingue esa banda: no recomendado */
  };

  /* Cuánto vale "un poco más fino/grueso" (unas 40 micras) en unidades del molino. */
  C.notch = (grinder, um) => {
    const d = interp(grinder.puntos, um + 40) - interp(grinder.puntos, um);
    return Math.max(grinder.paso, roundTo(Math.abs(d), grinder.paso));
  };

  /* ---------- Cálculo de la ficha ---------- */
  C.allRecipes = (state) => C.RECIPES.concat(state.recipes || []);
  C.recipeById = (state, id) => C.allRecipes(state).find((r) => r.id === id);

  /* Días de calendario desde el tueste (hoy = 0), sin importar la hora del día */
  C.roastAgeDays = (bean) => {
    if (!bean || !bean.fechaTueste) return null;
    const d = new Date(bean.fechaTueste + 'T00:00:00');
    if (isNaN(d)) return null;
    const hoy = new Date();
    const hoy0 = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
    return Math.max(0, Math.round((hoy0 - d) / 86400000));
  };


  /* ---------- Cerebro barista: frescura, proceso, inventario ---------- */
  /* Semáforo de frescura por días desde el tueste (0–5 muy fresco, 6–30 óptimo, 31+ perdiendo aromáticos) */
  C.frescura = (bean) => {
    const d = C.roastAgeDays(bean);
    if (d == null) return null;
    if (d <= 5) return { id: 'fresco', dias: d, nombre: 'Muy fresco · mucho CO₂', consejo: 'Alarga el bloom a 45–60 s o agita suave al inicio para liberar el gas.' };
    if (d <= 30) return { id: 'optimo', dias: d, nombre: 'En su punto óptimo', consejo: 'Momento ideal: prepara la receta tal cual.' };
    return { id: 'viejo', dias: d, nombre: 'Perdiendo aromáticos', consejo: 'Muele 1–2 clics más fino, sube 1 a 2 °C el agua o acorta el ratio.' };
  };
  C.diasTxt = (d) => (d === 0 ? 'tostado hoy' : 'hace ' + d + (d === 1 ? ' día' : ' días'));

  /* Proceso del café (los antiguos "fermentado: true" cuentan como anaeróbico) */
  C.procesoDe = (bean) => C.byId(C.PROCESOS, bean && (bean.proceso || (bean.fermentado ? 'anaerobico' : 'lavado'))) || C.PROCESOS[0];

  /* Inventario: gramos que quedan y tazas aproximadas para una dosis */
  C.inventario = (bean, dosis) => {
    if (!bean || typeof bean.pesoRestante !== 'number') return null;
    const g = Math.max(0, bean.pesoRestante);
    const d = dosis > 0 ? dosis : 15;
    return { gramos: g, tazas: Math.floor(g / d + 1e-9), dosis: d };
  };
  C.inventarioTxt = (inv) => 'Quedan ' + C.num(inv.gramos, 0) + ' g · ≈ ' + inv.tazas + (inv.tazas === 1 ? ' taza' : ' tazas') + ' de ' + C.num(inv.dosis, 1) + ' g';

  /* Palabra de la unidad que se cuenta (clic/clics, marca/marcas, punto/puntos) */
  C.unitWord = (g, n) => {
    const u = C.unitBase(g);
    const one = Math.abs(n - 1) < 1e-9;
    if (u === 'clics') return one ? 'clic' : 'clics';
    if (u === 'marcas') return one ? 'marca' : 'marcas';
    return one ? 'punto' : 'puntos';
  };

  /* Brújula del café: consejo accionable para la próxima taza según el diagnóstico */
  C.consejoPara = (diagId, snap) => {
    const g = C.grinder(snap.grinderId);
    const n = C.notch(g, snap.um || 550);
    const paso = C.num(n, 2) + (n * 2 <= g.max ? '–' + C.num(n * 2, 2) : '') + ' ' + C.unitWord(g, 2);
    const frio = snap.temp == null;
    const ratio = snap.dosis > 0 ? snap.agua / snap.dosis : 0;
    switch (diagId) {
      case 'sub': return 'Próxima taza: muele ' + paso + ' más fino' + (frio ? ' o deja reposar 2 h más.' : ' o sube 2 °C el agua.');
      case 'sobre': return 'Próxima taza: muele ' + paso + ' más grueso' + (frio ? ' o filtra 2 h antes.' : ' o baja 2 °C el agua.');
      case 'debil': return 'Próxima taza: sube 1 g de café' + (ratio > 3 ? ' (relación 1:' + C.num(ratio - 1, 1) + ')' : '') + ' o muele ' + C.num(n, 2) + ' ' + C.unitWord(g, n) + ' más fino.';
      case 'intenso': return 'Próxima taza: baja 1 g de café' + (ratio > 3 ? ' (relación 1:' + C.num(ratio + 1, 1) + ')' : '') + ' o muele ' + C.num(n, 2) + ' ' + C.unitWord(g, n) + ' más grueso.';
      default: return 'Próxima taza: repite exactamente esta receta.';
    }
  };
  /* Dirección de corrección del molino para un diagnóstico (−1 más fino, +1 más grueso) */
  C.diagDir = (diagId) => (diagId === 'sub' ? -1 : diagId === 'sobre' ? 1 : 0);

  /* Frase natural según el tipo de molino: "a 16 clics", "en la posición 27", "en el dial 4⅔" */
  const ajusteTxt = (g, f) => {
    const extra = f.extra ? ' (' + f.extra + ')' : '';
    if (g.unidad === 'clics') return 'a ' + f.main + ' clics' + extra;
    if (g.unidad === 'posición') return 'en la posición ' + f.main;
    if (g.unidad === 'dial') return 'en el dial ' + f.main + extra;
    if (g.unidad === 'marcas') return 'a ' + f.main + ' marcas del cero';
    return 'en ' + f.main + ' de la escala';
  };

  /* ---------- Temperatura dinámica ----------
     La temperatura del agua depende del CAFÉ (proceso, tueste, perfil de sabor y origen), no de un valor
     fijo de la receta. Devuelve la banda recomendada { base, min, max, why }:
       · naturales y fermentados .......... 88–91 °C (se extraen con facilidad)
       · honey ............................ 90–93 °C
       · perfil chocolate / caramelo ...... 92–93 °C (tueste medio) o 91–93 °C (oscuro)
       · lavado claro etíope .............. 94–96 °C; otros lavados claros 93–95 °C
       · lavado medio 92–94 °C; oscuro 89–92 °C
     Sin café elegido devuelve null y se usa la receta (con el agua hirviendo templada a 95 °C). */
  const sinTildes = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  C.tempPerfil = (bean) => {
    if (!bean) return null;
    const proc = C.procesoDe(bean);
    const tueste = bean.tueste === 'claro' || bean.tueste === 'oscuro' ? bean.tueste : 'medio';
    const txt = sinTildes([bean.nombre, bean.detalle, bean.notas].join(' '));
    const etiope = /etiop|ethiop/.test(txt);
    const dulce = /chocolate|cacao|cocoa|caramel|toffee|panela|azucar morena|melaza|praline/.test(txt);
    const adj = tueste === 'claro' ? 1 : tueste === 'oscuro' ? -1 : 0;
    let b;
    if (proc.id === 'natural' || proc.id === 'anaerobico') {
      b = { base: (proc.id === 'natural' ? 90 : 89) + adj, min: 88, max: 91, why: proc.id === 'natural' ? 'proceso natural' : 'café fermentado' };
    } else if (proc.id === 'honey') {
      b = { base: 92 + adj, min: 90, max: 93, why: 'proceso honey' };
    } else if (dulce && tueste !== 'claro') {
      b = tueste === 'medio' ? { base: 93, min: 92, max: 93, why: 'perfil de chocolate o caramelo' } : { base: 92, min: 91, max: 93, why: 'perfil de chocolate o caramelo' };
    } else if (tueste === 'claro') {
      b = etiope ? { base: 95, min: 94, max: 96, why: 'lavado etíope' } : { base: 94, min: 93, max: 95, why: 'lavado' };
    } else if (tueste === 'oscuro') {
      b = { base: 91, min: 89, max: 92, why: 'lavado' };
    } else {
      b = { base: 93, min: 92, max: 94, why: 'lavado' };
    }
    b.base = clamp(b.base, b.min, b.max);
    b.why += ', tueste ' + tueste;
    return b;
  };

  const SHIFT_METHODS = ['v60', 'kalita', 'chemex', 'clever', 'switch'];

  /* sel: { recipe, dosis, tune, grinder, offset, bean } */
  C.compute = (sel) => {
    const rec = sel.recipe;
    const metodo = C.method(rec.metodo);
    const tune = C.tune(sel.tune);
    const grinder = sel.grinder;
    const bean = sel.bean || null;
    const notas = [];
    const avisos = [];

    const dosis = clamp(Number(sel.dosis) || rec.dosis, 1, 500);
    const ratio = rec.ratio * tune.ratio;
    /* Recetas con hielo: parte del agua total va como hielo en la jarra; "agua" es solo la caliente */
    const hf = rec.hielo > 0 ? Math.min(0.6, rec.hielo) : 0;
    const aguaTotal = Math.round(dosis * ratio);
    const hielo = Math.round(aguaTotal * hf);
    const agua = aguaTotal - hielo;
    const ratioAgua = ratio * (1 - hf);

    /* Temperatura: con café, la banda del café manda y la receta solo empuja dentro de ella (±2 °C
       respecto a 94 °C: Hoffmann +2, Kasuya −1); sin café, la receta con el agua hirviendo templada a 95 °C */
    let temp = rec.temp;
    const perfil = temp != null ? C.tempPerfil(bean) : null;
    if (temp != null) {
      temp = perfil ? perfil.base + clamp(rec.temp - 94, -2, 2) + tune.temp : Math.min(temp, 95) + tune.temp;
    }

    /* Molienda */
    let grindFactor = 1 + tune.grind;
    const rost = bean && C.ROASTS[bean.tueste];
    if (rost) grindFactor += rost.grind;
    /* Más café = lecho más hondo en el filtro = drenaje más lento: la molienda sube (o baja) con la dosis
       respecto a la de la receta. Solo en goteadores; en inmersión y presión la dosis no cambia el drenaje. */
    let dosisGrind = 0;
    if (['v60', 'kalita', 'chemex'].includes(rec.metodo) && rec.dosis > 0) {
      dosisGrind = clamp(0.12 * Math.log2(dosis / rec.dosis), -0.06, 0.12);
      grindFactor += dosisGrind;
    }

    /* Semáforo de frescura */
    const fr = C.frescura(bean);
    let bloomExtra = 0;
    if (fr && fr.id === 'fresco') {
      /* Muy fresco: el bloom dura al menos ~60 s (máx. +20 s) en métodos de vertido; en inmersión, agitar */
      const firstPour = rec.steps[0] && rec.steps[0].kind === 'pour' ? rec.steps[0] : null;
      const nextPour = firstPour ? rec.steps.find((x) => x.kind === 'pour' && x.t > 0) : null;
      if (SHIFT_METHODS.includes(rec.metodo) && nextPour) bloomExtra = Math.min(20, Math.max(0, 60 - nextPour.t));
      notas.push('Muy fresco (' + C.diasTxt(fr.dias) + '): mucho CO₂. ' + (bloomExtra ? 'Alargamos el bloom ' + bloomExtra + ' s; si aún burbujea, agita suavemente.' : 'Agita o remueve suave al inicio para liberar el gas.'));
    } else if (fr && fr.id === 'viejo') {
      grindFactor -= 0.04;
      if (temp != null) temp += 1;
      notas.push('Perdiendo aromáticos (' + C.diasTxt(fr.dias) + '): ya ajustamos la molienda algo más fina' + (temp != null ? ' y +1 °C' : '') + '. Si sigue plano, acorta el ratio o sube otro grado.');
    }

    if (temp != null) {
      temp = perfil ? clamp(Math.round(temp), perfil.min, perfil.max) : clamp(Math.round(temp), 60, 100);
      if (perfil) notas.push('Agua a ' + temp + ' °C: ' + perfil.why + ' (banda de ' + perfil.min + ' a ' + perfil.max + ' °C).');
    }
    const um = Math.round(rec.grind * grindFactor);
    const nivel = C.nearestLevel(um);

    const st = C.settingFor(grinder, um, sel.offset);
    const fmt = C.fmtSetting(grinder, st.value);
    const cat = C.methodCat(rec.metodo);
    const rango = C.grinderRange(grinder, cat.id);
    if (!rango) avisos.push('Tu ' + grinder.nombre + ' no está pensado para ' + cat.nombre.toLowerCase() + '. Puedes usarlo, pero conviene un molino con más rango.');
    else if (st.tooFine) avisos.push('Tu molino (' + grinder.nombre + ') no llega bien a una molienda tan fina. Para esta receta conviene un molino con más rango.');
    if (st.clamped) avisos.push('Con tu molino esta molienda queda en el límite de su escala; el ajuste puede no ser exacto.');

    /* Pasos */
    const pasos = rec.steps.map((s) => {
      const p = Object.assign({}, s);
      if (bloomExtra && p.t > 0 && rec.steps[0].kind === 'pour') p.t += bloomExtra;
      if (p.kind === 'pour') {
        p.total = Math.round(agua * p.to);
        const prev = rec.steps.filter((x) => x.kind === 'pour' && x.t < s.t).pop();
        p.prevTotal = prev ? Math.round(agua * prev.to) : 0;
        p.agua = p.total - p.prevTotal;
      }
      return p;
    });
    /* Patrón de vertido: el de la receta si es válido para ese paso; si no, uno razonable por tipo de paso */
    pasos.forEach((p, i) => {
      if (!C.PATRON_METODOS.includes(rec.metodo)) { delete p.pat; return; }
      if ((C.PATRON_KIND[p.kind] || []).includes(p.pat)) return;
      if (p.kind === 'swirl') p.pat = 'giro';
      else if (p.kind === 'stir') p.pat = 'remover';
      else if (p.kind === 'pour') {
        const primero = !pasos.slice(0, i).some((x) => x.kind === 'pour');
        const hayMas = pasos.slice(i + 1).some((x) => x.kind === 'pour');
        p.pat = primero && hayMas && p.to <= 0.3 ? 'bloom' : 'espiral';
      } else delete p.pat;
    });
    pasos.forEach((p) => {
      if (p.kind === 'pour') {
        const verbo = rec.metodo === 'espresso' ? 'Deja caer' : 'Vierte';
        const u = rec.metodo === 'coldbrew' ? ' ml' : ' g';
        const cuerpo = rec.metodo === 'espresso'
          ? 'hasta ' + p.total + ' g en taza'
          : p.prevTotal === 0 ? p.agua + u : p.agua + u + ' hasta ' + p.total + u;
        p.titulo = verbo + ' ' + cuerpo;
        p.detalle = rec.metodo === 'espresso' ? '' : (p.text || '');
      } else {
        p.titulo = p.text;
        p.detalle = '';
      }
    });

    const ultimo = pasos[pasos.length - 1];
    const total = ultimo.t;
    const largo = !!rec.long || total > 1800;

    /* Bebidas con tónica: base por vaso (fija o la salida de café) y tónica = base × factor */
    let tonica = null;
    if (rec.tonica && rec.tonica.factor > 0) {
      const salida = rec.metodo === 'espresso' ? agua : Math.max(0, Math.round(agua - 2 * dosis));
      const base = rec.tonica.base > 0 ? rec.tonica.base : salida;
      tonica = { ml: Math.round(base * rec.tonica.factor), base, vasos: rec.tonica.base > 0 ? Math.max(1, Math.floor(salida / base)) : 1 };
    }

    /* Preparación */
    const prep = [];
    if (rec.metodo === 'coldbrew') {
      prep.push('Muele ' + C.num(dosis, 1) + ' g de café ' + ajusteTxt(grinder, fmt) + ': molienda ' + nivel.f + '.');
      prep.push('Usa agua filtrada, fría o a temperatura ambiente.');
    } else if (rec.metodo === 'moka') {
      prep.push('Muele ' + C.num(dosis, 1) + ' g de café ' + ajusteTxt(grinder, fmt) + ': molienda ' + nivel.f + '.');
      prep.push('Calienta ' + agua + ' g de agua. Sin balanza, llena la base hasta justo bajo la válvula.');
    } else {
      if (hielo) prep.push('Pon ' + hielo + ' g de hielo en la jarra o el servidor: es parte del agua de la receta.');
      if (['v60', 'kalita', 'chemex', 'clever', 'switch'].includes(rec.metodo)) prep.push('Enjuaga el filtro con agua caliente y descarta esa agua: quita el sabor a papel y precalienta el equipo.');
      prep.push('Muele ' + C.num(dosis, 1) + ' g de café ' + ajusteTxt(grinder, fmt) + ': molienda ' + nivel.f + '.');
      if (rec.metodo !== 'espresso') prep.push('Calienta al menos ' + (agua + 50) + ' g de agua' + (temp != null ? ' a ' + temp + ' °C' : '') + '.');
      prep.push(rec.metodo === 'espresso'
        ? 'Pon el café en el portafiltro, nivela y compacta parejo. Taza sobre la balanza en cero.'
        : 'Pon el café, nivela la cama con un golpecito suave y deja la balanza en cero.');
    }
    if (tonica) prep.push('Para servir: vaso lleno de hielo, ' + tonica.ml + ' ml de tónica bien fría y ' + tonica.base + ' ml de café vertido lento encima' + (tonica.vasos > 1 ? ' (alcanza para unos ' + tonica.vasos + ' vasos)' : '') + '. Termina con cáscara de naranja o limón.');
    prep.push('Parte el temporizador junto con el primer paso.');

    /* Notas finales */
    if (rec.metodo === 'v60' && agua > 500) notas.push('Con más de 500 g de agua puede que no quepa en un V60 02: si es el tuyo, prepara en dos tandas.');
    if (rec.metodo === 'espresso' && dosis > 21) notas.push('Más de 21 g puede exceder la capacidad de tu canasta. Revisa su tamaño.');
    if (rec.metodo === 'moka') notas.push('En la moka el agua la define el tamaño de la cafetera: ajusta los gramos al filtro, no al revés.');
    if (rec.metodo === 'coldbrew' && agua > 1200) notas.push('Revisa que el agua y el café quepan en tu jarra o frasco.');
    if (Math.abs(dosisGrind) >= 0.01) {
      const pct = Math.round(Math.abs(dosisGrind) * 100);
      notas.push(dosisGrind > 0
        ? 'Con ' + C.num(dosis, 1) + ' g (la receta usa ' + C.num(rec.dosis, 1) + ' g) el lecho es más hondo y drena más lento: subimos la molienda ~' + pct + ' %. Toma los tiempos como referencia.'
        : 'Con ' + C.num(dosis, 1) + ' g (la receta usa ' + C.num(rec.dosis, 1) + ' g) el lecho es más bajo y drena más rápido: bajamos la molienda ~' + pct + ' %.');
    }
    if (sel.offset) notas.push('Se aplica tu ajuste personal del molino (' + (sel.offset > 0 ? '+' : '') + C.num(sel.offset, 2) + ').');

    return {
      rec, metodo, tune, grinder, bean, dosis, ratio, ratioAgua, agua, hielo, aguaTotal, temp, tempBanda: perfil ? [perfil.min, perfil.max] : null, um, nivel, largo,
      setting: st.value, settingMain: fmt.main, settingExtra: fmt.extra, unidad: grinder.unidad,
      cat, rango: rango ? rango.map((v) => C.fmtSetting(grinder, v).main) : null, tonica, frescura: fr,
      pasos, total, prep, notas, avisos,
      rinde: rec.metodo === 'coldbrew' ? Math.round(agua - 2 * dosis) : null
    };
  };

  /* Dosis (g de café) a partir del agua deseada */
  C.dosisParaAgua = (rec, agua, tuneId) => {
    const tune = C.tune(tuneId);
    return agua / (rec.ratio * tune.ratio * (1 - (rec.hielo > 0 ? Math.min(0.6, rec.hielo) : 0)));
  };

  /* Resumen corto de un resultado, para bitácora y listas */
  C.resumen = (r) =>
    C.num(r.dosis, 1) + ' g · ' + r.agua + ' g' + (r.hielo ? ' + ' + r.hielo + ' g hielo' : '') + (r.temp != null ? ' · ' + r.temp + ' °C' : '') + ' · ' + r.settingMain + ' ' + r.unidad;
})();
