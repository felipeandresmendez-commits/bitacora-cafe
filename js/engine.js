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

  C.roastAgeDays = (bean) => {
    if (!bean || !bean.fechaTueste) return null;
    const d = new Date(bean.fechaTueste + 'T12:00:00');
    if (isNaN(d)) return null;
    return Math.max(0, Math.floor((Date.now() - d.getTime()) / 86400000));
  };


  /* Frase natural según el tipo de molino: "a 16 clics", "en la posición 27", "en el dial 4⅔" */
  const ajusteTxt = (g, f) => {
    const extra = f.extra ? ' (' + f.extra + ')' : '';
    if (g.unidad === 'clics') return 'a ' + f.main + ' clics' + extra;
    if (g.unidad === 'posición') return 'en la posición ' + f.main;
    if (g.unidad === 'dial') return 'en el dial ' + f.main + extra;
    return 'en ' + f.main + ' de la escala';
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

    /* Temperatura */
    let temp = rec.temp;
    if (temp != null) {
      temp += tune.temp;
      const rost = bean && C.ROASTS[bean.tueste];
      if (rost) {
        temp += rost.temp;
        if (rost.nota) notas.push(rost.nota);
      }
    }

    /* Molienda */
    let grindFactor = 1 + tune.grind;
    const rost = bean && C.ROASTS[bean.tueste];
    if (rost) grindFactor += rost.grind;

    const dias = C.roastAgeDays(bean);
    let bloomExtra = 0;
    if (dias != null) {
      if (dias <= 5) {
        grindFactor += 0.04;
        if (SHIFT_METHODS.includes(rec.metodo)) bloomExtra = 10;
        notas.push('Tostado hace ' + (dias === 0 ? 'menos de un día' : dias + (dias === 1 ? ' día' : ' días')) + ': libera mucho gas, así que la molienda va un poco más gruesa' + (bloomExtra ? ' y el bloom dura 10 s más.' : '.'));
      } else if (dias > 56) {
        grindFactor -= 0.04;
        if (temp != null) temp += 1;
        notas.push('Tostado hace ' + Math.round(dias / 7) + ' semanas: rinde menos, se compensa con molienda algo más fina' + (temp != null ? ' y 1 °C más de agua.' : '.'));
      }
    }
    if (bean && bean.fermentado) {
      notas.push('Es un café fermentado: se extrae con más facilidad. Si sale muy intenso o alcohólico, baja 1 a 2 °C y muele un poco más grueso.');
    }

    if (temp != null) temp = clamp(Math.round(temp), 60, 100);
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
    prep.push('Parte el temporizador junto con el primer paso.');

    /* Notas finales */
    if (rec.metodo === 'v60' && agua > 500) notas.push('Con más de 500 g de agua puede que no quepa en un V60 02: si es el tuyo, prepara en dos tandas.');
    if (rec.metodo === 'espresso' && dosis > 21) notas.push('Más de 21 g puede exceder la capacidad de tu canasta. Revisa su tamaño.');
    if (rec.metodo === 'moka') notas.push('En la moka el agua la define el tamaño de la cafetera: ajusta los gramos al filtro, no al revés.');
    if (rec.metodo === 'coldbrew' && agua > 1200) notas.push('Revisa que el agua y el café quepan en tu jarra o frasco.');
    if (dosis > 20 && ['v60', 'kalita'].includes(rec.metodo)) notas.push('Con más de 20 g el drenaje se alarga: toma los tiempos como referencia, no como regla.');
    if (sel.offset) notas.push('Se aplica tu ajuste personal del molino (' + (sel.offset > 0 ? '+' : '') + C.num(sel.offset, 2) + ').');

    return {
      rec, metodo, tune, grinder, bean, dosis, ratio, ratioAgua, agua, hielo, aguaTotal, temp, um, nivel, largo,
      setting: st.value, settingMain: fmt.main, settingExtra: fmt.extra, unidad: grinder.unidad,
      cat, rango: rango ? rango.map((v) => C.fmtSetting(grinder, v).main) : null,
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
