/* ===== BAJAS Y PAUSAS: encargos de Manu para Jorge (solo panel principal, nunca en los subpaneles) =====
   Servidor: Bajas.gs (apiBp…). Pestañas propias «BAJAS Y PAUSAS» y «BAJAS Y PAUSAS PAGOS». */
(function(){
  if(window.__PF_BAJAS) return; window.__PF_BAJAS = 1;
  var D = document, ST = null, TAB = 'pend', OCUPADO = false, H = { q:'', acc:'', items:[], total:0, cargado:false }, PEG = null, VERPAGO = {}, tBusca = 0, nBusca = 0, pidiendo = false;
  var ACC = { BAJA:{ t:'Dar de baja', h:'Baja', c:'baja' }, PAUSA:{ t:'Pausar', h:'Pausa', c:'pausa' }, PAUSA2:{ t:'Pausar 2ª vez', h:'2ª pausa', c:'pausa2' } };
  // compañías: los informes pegados son siempre de Simyo; las demás se encargan con un formulario y van en prod como «O2 · encargo 20/12 00:45»
  var CIAS = { SIMYO:['#fbbf24','#111'], FINETWORK:['#a855f7','#fff'], PTV:['#14b8a6','#fff'], DIGI:['#0ea5e9','#fff'], O2:['#2563eb','#fff'], LOWI:['#22c55e','#fff'], PEPEPHONE:['#ef4444','#fff'], MASMOVIL:['#facc15','#111'], JAZZTEL:['#f472b6','#111'] };
  var MESES = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];

  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return { '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]; }); }
  function fold(s){ return String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  function sem(k){ try{ return localStorage.getItem('pfSemilla_' + k) === '1'; }catch(e){ return false; } }
  function esManu(){ return sem('chatManu') || sem('recManu') || sem('borrar'); }
  function esJorge(){ return sem('chatJorge') || sem('recJorge'); }
  function token(){ try{ return SESSION_TOKEN || ''; }catch(e){ return ''; } }
  function p2(n){ return ('0' + n).slice(-2); }
  function iso(d){ return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); }
  function hoy(){ return (ST && ST.hoy) || iso(new Date()); }
  function fEs(s){ s = String(s || ''); return s.slice(0, 10).split('-').reverse().join('-') + (s.length > 10 ? ' ' + s.slice(11, 16) : ''); }
  function dias(a, b){ return Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 864e5); }
  function eur(c){ return (Number(c || 0) / 100).toFixed(2).replace('.', ',') + ' €'; }
  function plu(n, a, b){ return n + ' ' + (n === 1 ? a : b); }
  function suma(l){ return l.reduce(function(t, x){ return t + Number(x.com || 0); }, 0); }
  function aviso(tipo, txt){ try{ if(!D.body.classList.contains('pfMovil')) return toast(tipo, 'BAJAS Y PAUSAS', txt); }catch(e){} var b = D.getElementById('bpAviso'); if(!b){ b = D.createElement('div'); b.id = 'bpAviso'; D.body.appendChild(b); } b.textContent = txt; b.className = 'on ' + tipo; clearTimeout(b._t); b._t = setTimeout(function(){ b.className = ''; }, 3200); }
  function llamar(fn, args, ok, mal){
    try{
      var r = google.script.run.withSuccessHandler(function(x){ if(x && x.ok) ok(x); else (mal || fallo)((x && x.error) || 'No se ha podido hacer'); }).withFailureHandler(function(e){ (mal || fallo)('No hay conexión con el servidor. Vuelve a intentarlo.'); });
      if(typeof r[fn] !== 'function') return (mal || fallo)('Hay una versión nueva del panel. Recarga la página.');
      r[fn].apply(r, [token()].concat(args || []));
    }catch(e){ (mal || fallo)(String(e && e.message || e)); }
  }
  function fallo(t){ ocupar(false); aviso('err', t); }
  function ocupar(on){ OCUPADO = on; var v = vista(); if(v) v.classList.toggle('bpOcu', on); }
  function vista(){ return D.getElementById('view-bajas'); }
  function visible(){ var v = vista(); return !!v && !v.classList.contains('hidden') && !!v.offsetParent; }

  /* ---------- leer el informe pegado ---------- */
  function leerNota(t, ref){
    var f = fold(t), r = { acc:'', desde:'' };
    if(/baja/.test(f)) r.acc = 'BAJA';
    else if(/paus/.test(f)) r.acc = /segunda|2a|2ª|2º|doble|dos veces|⏸.*⏸/.test(f) ? 'PAUSA2' : 'PAUSA';
    var m = /(\d{1,2})\s*(?:de\s+)?(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre)(?:\s+(?:de(?:l)?\s+)?(\d{4}))?/.exec(f), d = 0, me = 0, a = 0;
    if(m){ d = +m[1]; me = MESES.indexOf(m[2].replace('setiembre', 'septiembre')) + 1; a = +m[3] || 0; }
    else if((m = /(\d{1,2})[\/\-](\d{1,2})(?:[\/\-](\d{4}))?/.exec(f))){ d = +m[1]; me = +m[2]; a = +m[3] || 0; }
    if(d && me >= 1 && me <= 12 && d <= 31){
      var y = a || +ref.slice(0, 4), s = y + '-' + p2(me) + '-' + p2(d);
      if(!a && dias(s, ref) > 60) s = (y + 1) + s.slice(4);
      if(iso(new Date(s + 'T12:00:00')) === s) r.desde = s;
    }
    return r;
  }
  function filasHtml(html){
    var doc = new DOMParser().parseFromString(html, 'text/html');
    doc.querySelectorAll('br').forEach(function(b){ b.replaceWith('\n'); });
    return Array.prototype.map.call(doc.querySelectorAll('tr'), function(tr){ return Array.prototype.map.call(tr.children, function(c){ return c.textContent; }); });
  }
  function filasTexto(t){ return String(t || '').split(/\r?\n/).map(function(l){ return l.split('\t'); }); }
  function leerFilas(filas, ref){
    var lista = [], cli = null;
    function nuevo(n){ cli = { cliente:n || '', doc:'', cuenta:'', dir:'', lin:[] }; lista.push(cli); }
    filas.forEach(function(cs){
      cs = cs.map(function(c){ return String(c == null ? '' : c).replace(/\u00a0/g, ' ').replace(/[ \t]+/g, ' ').trim(); });
      var cab = false;
      cs.join('\n').split('\n').forEach(function(l){
        var m = /^\s*(cliente|titular|documento|cuenta bancaria|direcci[oó]n)\s*:\s*(.*)$/i.exec(l); if(!m) return;
        cab = true; var k = fold(m[1]), v = m[2].trim();
        if(k === 'cliente' || k === 'titular') return nuevo(v);
        if(!cli) nuevo('');
        if(k === 'documento') cli.doc = v.toUpperCase(); else if(k === 'direccion') cli.dir = v; else cli.cuenta = v.replace(/\D/g, '').slice(-4);
      });
      if(cab) return;
      var llenas = cs.filter(Boolean); if(!llenas.length) return;
      if(llenas.length === 1){ // fila en texto corrido
        var s = /^(.*?)\s+(\d+[.,]\d{2}\s*€)\s*(\d{1,2}\/\d{1,2}\/\d{4})?\s*([A-Za-zÁ-ú]+)?\s*(.*)$/.exec(llenas[0]);
        if(s) llenas = [s[1], s[2], s[3] || '', s[4] || '', s[5] || ''].filter(Boolean);
      }
      var prod = llenas[0].replace(/\n/g, ' '), delCli = /👤/.test(prod); prod = prod.replace(/👤/g, '').trim();
      var fibra = /^fibra\b/i.test(prod), num = prod.replace(/[\s.\-]/g, '').replace(/^(\+|00)34(?=\d{9}$)/, '');
      if(!fibra && !/^[6-9]\d{8}$/.test(num)) return;
      if(!cli) nuevo('');
      var resto = llenas.slice(1), x = { prod: fibra ? prod : num, tipo: fibra ? 'FIBRA' : 'LINEA', delCli:delCli, tarifa:'', precio:'', alta:'', est:'', txt:'', hecho:false, acc:'', desde:'', nota:'' };
      resto.forEach(function(c){
        if(!x.precio && /€/.test(c) && c.length < 16) x.precio = c;
        else if(!x.alta && /^\d{1,2}\/\d{1,2}\/\d{4}$/.test(c)) x.alta = c.split('/').map(function(z, i){ return i < 2 ? p2(z) : z; }).join('/');
        else if(!x.est && /^(activ|pausad|pendient|baja|cancelad|suspendid|bloquead|tramit)\w*$/i.test(fold(c))) x.est = c;
        else if(/^(bajad|pausad|hech)[ao]$/i.test(c)) x.hecho = true;
        else if(!x.txt && !/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(c) && /\s|baja|paus/i.test(c)) x.txt = c;
        else if(!x.tarifa && /^[A-Z0-9][A-Z0-9 ._+-]{1,24}$/.test(c) && !x.precio) x.tarifa = c;
      });
      if(x.txt && !x.hecho){ var n = leerNota(x.txt, ref); x.acc = n.acc; x.desde = n.desde; if(!n.acc) x.nota = x.txt; }
      cli.lin.push(x);
    });
    return lista.filter(function(c){ return c.lin.length; });
  }
  function leerInforme(html, texto, ref){
    var a = html ? leerFilas(filasHtml(html), ref) : [], b = texto ? leerFilas(filasTexto(texto), ref) : [];
    var n = function(l){ return l.reduce(function(t, c){ return t + c.lin.length + (c.doc ? .5 : 0); }, 0); };
    return n(a) >= n(b) ? a : b;
  }

  /* ---------- datos ---------- */
  function poner(r){ ST = r; notaEncima(); H.cargado = false; pill(); avisosLucas(); if(visible()) pintar(); }
  function cargar(callado){
    if(!token() || window.PF_SUB || pidiendo) return; pidiendo = true;
    llamar('apiBpEstado', [], function(r){ pidiendo = false; CARGANDO = false; if(OCUPADO) return; poner(r); }, function(t){ pidiendo = false; CARGANDO = false; if(!callado){ aviso('err', t); var c = D.getElementById('bpCuerpo'); if(c && !ST) c.innerHTML = '<div class="bpVacio"><b>No se ha podido cargar</b><span>' + esc(t) + '</span><button class="bpB" data-a="recargar">Volver a intentar</button></div>'; } });
  }
  function accion(op, ids, d, bien){
    if(OCUPADO) return; ocupar(true);
    llamar('apiBpAccion', [op, ids, d || {}], function(r){ ocupar(false); poner(r); if(bien) aviso('ok', bien); });
  }
  function grupos(){
    var h = hoy(), g = { atr:[], hoy:[], prox:[] };
    ((ST && ST.pend) || []).forEach(function(x){ (x.desde < h ? g.atr : x.desde === h ? g.hoy : g.prox).push(x); });
    return g;
  }
  // clientes distintos con algo que hacer ya (atrasado o de hoy), no actos
  function nClientes(g){ var o = {}; g.atr.concat(g.hoy).forEach(function(x){ o[clave(x)] = 1; }); return Object.keys(o).length; }
  function pill(){
    var g = grupos(), n = nClientes(g), t = String(n);
    var e = D.getElementById('pillBajas'); if(e && ST){ e.textContent = t; e.className = 'pill ' + (n ? (g.atr.length ? 'pillRed' : 'pillGreen') : 'pillGray'); }
    var m = D.getElementById('bpMovN'); if(m){ m.textContent = n ? t : ''; m.style.display = n ? '' : 'none'; }
  }
  // Lucas: un aviso al día de lo atrasado (Manu) o de lo que toca (Jorge)
  function avisosLucas(){
    try{
      var L = window.LucasBrain; if(!L || !L.duckSay || !ST) return;
      var g = grupos(), na = g.atr.length, nt = na + g.hoy.length, k = 'pfBpAviso', ya = localStorage.getItem(k) === hoy(), txt = '';
      if(esManu()){
        if(!ya && na){ txt = 'En Bajas y pausas hay ' + plu(na, 'encargo atrasado', 'encargos atrasados') + ' sin hacer.'; localStorage.setItem(k, hoy()); }
      } else if(esJorge() && !ya && nt){ txt = 'Jorge, hoy tienes ' + plu(nt, 'encargo', 'encargos') + ' en Bajas y pausas' + (na ? ', ' + plu(na, 'atrasado', 'atrasados') : '') + '.'; localStorage.setItem(k, hoy()); }
      if(txt) L.duckSay(txt);
    }catch(e){}
  }

  /* ---------- pintar ---------- */
  function ciaDe(t){ var f = String(t == null ? '' : t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, ''); return f && f !== 'simyo' && CIAS[f.toUpperCase()] ? f.toUpperCase() : ''; }
  function otra(x){ var m = /^([A-Z0-9]+) · encargo\b/.exec(String(x && x.prod || '')); return m && CIAS[m[1]] && m[1] !== 'SIMYO' ? m[1] : ''; }
  function capCia(c){ var k = CIAS[c] || CIAS.SIMYO; return '<span class="bpCia" style="background:' + k[0] + ';color:' + k[1] + '">' + c + '</span>'; }
  function ciasDe(l){ var o = {}, r = []; l.forEach(function(x){ var c = otra(x) || 'SIMYO'; if(!o[c]){ o[c] = 1; r.push(c); } }); return r; }
  function chip(a){ var x = ACC[a] || ACC.PAUSA; return '<span class="bpChip ' + x.c + '">' + x.t + '</span>'; }
  function cop(t, cls){ return '<button class="bpCop ' + (cls || '') + '" data-a="copiar" data-v="' + esc(t) + '" title="Copiar">' + esc(t) + '</button>'; }
  function prodHtml(x){ if(otra(x)) return capCia(otra(x)) + '<span class="bpOtraP">según la nota</span>'; return x.tipo === 'FIBRA' ? '<span class="bpFib"><i>Fibra</i> ' + cop(x.prod.replace(/^fibra\s*-\s*/i, ''), 'fib') + '</span>' : cop(x.prod, 'num'); }
  function cabCli(x, cias){ return '<div class="bpCliT"><b>' + esc(x.cliente || 'Sin nombre') + '</b>' + (x.doc ? cop(x.doc, 'doc') : '') + (cias || ['SIMYO']).map(capCia).join('') + '</div><div class="bpCliS">' + esc(x.dir || '') + (x.cuenta ? ' <span>Cuenta ****' + esc(x.cuenta) + '</span>' : '') + '</div>'; }
  function porCliente(l){ var o = {}, r = []; l.forEach(function(x){ var k = clave(x); if(!o[k]){ o[k] = []; r.push(o[k]); } o[k].push(x); }); return r; }
  // cada cliente sale una sola vez: lo de hoy y lo atrasado van juntos, aunque se encargara en días distintos
  function clave(x){ return fold(x.doc).replace(/[^a-z0-9]/g, '') || ('n:' + fold(x.cliente).replace(/\s+/g, ' ').trim()); }
  function estCls(e){ e = fold(e); return /activ/.test(e) ? 'act' : /paus|suspend|bloq/.test(e) ? 'pau' : /baja|cancel/.test(e) ? 'baj' : 'otr'; }
  // la misma dirección (o número) puede repetirse en un alta nueva: un encargo solo es de este servicio si coincide el alta o, si no se sabe, si no es anterior a ella
  function altaIso(t){ t = String(t || ''); var m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(t); return m ? m[3] + '-' + p2(m[2]) + '-' + p2(m[1]) : /^\d{4}-\d\d-\d\d/.test(t) ? t.slice(0, 10) : ''; }
  function cerca(a, b){ return Math.abs(dias(a, b)) <= 20; } // el alta puede bailar unos días: si es cercana, es la misma fibra
  function esDeEste(alta, p){
    var a = altaIso(alta), b = altaIso(p.alta), f = String((p.estado === 'HECHO' && p.hecho) || p.desde || '').slice(0, 10);
    if(a && b) return cerca(a, b);
    return !(a && f && f < a);
  }
  // antigüedad normal de una fibra para cada encargo: pausa ~3 meses, 2ª pausa ~6 meses, baja más de 6 meses
  var EDAD = { PAUSA:[80, 165, 'unos 3 meses'], PAUSA2:[165, 0, 'unos 6 meses'], BAJA:[178, 0, 'más de 6 meses'] };
  function edadTxt(n){ return n < 60 ? plu(Math.max(n, 0), 'día', 'días') : plu(Math.floor(n / 30.4), 'mes', 'meses'); }
  function malEdad(tipo, alta, acc, desde){
    var a = altaIso(alta), e = EDAD[acc]; if(tipo !== 'FIBRA' || !a || !e || !/^\d{4}-\d\d-\d\d$/.test(desde || '')) return '';
    var n = dias(a, desde); if(n >= e[0] && (!e[1] || n <= e[1])) return '';
    return ACC[acc].t + ' es para fibras de ' + e[2] + ', y esta (alta ' + fEs(a) + ') tendrá ' + edadTxt(n) + '.';
  }
  function gemelas(x){ var inf = ST && ST.informes && ST.informes[clave(x)]; return x.tipo === 'FIBRA' && inf && inf.lin ? inf.lin.filter(function(l){ return fold(l.p) === fold(x.prod); }).length : 0; }
  function cualFibra(x){
    var a = altaIso(x.alta); if(x.tipo !== 'FIBRA' || !a) return '';
    var g = gemelas(x), mal = x.estado === 'PENDIENTE' ? malEdad(x.tipo, x.alta, x.acc, x.desde) : '';
    return '<div class="bpAlta">Alta: <b>' + fEs(a) + '</b> · ' + edadTxt(dias(a, hoy())) + (x.precio ? ' · ' + esc(x.precio) : '') + '</div>' +
      (g > 1 ? '<div class="bpOjo">⚠️ Hay ' + g + ' fibras en esta dirección. Es solo la del alta ' + fEs(a) + (x.precio ? ' (' + esc(x.precio) + ')' : '') + '.</div>' : '') +
      (mal ? '<div class="bpOjo">⚠️ ' + esc(mal) + ' Pregunta a Manu antes de hacerlo.</div>' : '');
  }
  function informe(x){
    var inf = ST && ST.informes && ST.informes[clave(x)]; if(!inf || !inf.lin || !inf.lin.length) return '';
    var mios = ST.pend.filter(function(p){ return clave(p) === clave(x); });
    var nb = inf.lin.filter(function(l){ return l.c; }).length;
    var kc = clave(x);
    return '<details class="bpInf" data-k="' + esc(kc) + '"' + (ABIERTOS[kc] ? ' open' : '') + '><summary><b class="bpFl">▶</b> Todo lo que tiene el cliente <span>' + plu(inf.lin.length, 'servicio', 'servicios') + (nb ? ' · <b class="bpBuenaT">' + plu(nb, 'línea buena', 'líneas buenas') + '</b>' : '') + ' · informe del ' + fEs(inf.act.slice(0, 10)) + '</span></summary><div class="bpInfL">' +
      inf.lin.map(function(l){ var p = mios.filter(function(q){ return fold(q.prod) === fold(l.p) && esDeEste(l.a, q); })[0], ya = !!p && p.desde <= hoy();
        return '<div class="bpInfR' + (l.c ? ' buena' : '') + (ya ? ' ya' : '') + '"><span class="bpInfP">' + (ya ? '<svg class="bpFle" viewBox="0 0 26 14" width="26" height="14" aria-hidden="true"><path d="M0 5h15V0l11 7-11 7V9H0z" fill="#dc2626"/></svg>' : '') + (l.t === 'F' ? '<i>Fibra</i> ' + esc(l.p.replace(/^fibra\s*-\s*/i, '')) : '<b>' + esc(l.p) + '</b>') + (l.c ? ' <em class="bpBuena">Línea buena</em>' : '') + '</span><span class="bpInfD">' + [l.ta && l.ta !== '—' ? l.ta : '', l.pr, String(l.a || '').replace(/\//g, '-')].filter(Boolean).map(esc).join(' · ') + '</span><span class="bpEst ' + estCls(l.e) + '">' + esc(l.e || '—') + '</span>' + (ya ? '<span class="bpChip ' + ACC[p.acc].c + (ya ? ' bpYa' : '') + '">' + ACC[p.acc].h + '</span>' : '<span class="bpNada"></span>') + '</div>'; }).join('') + '</div></details>';
  }
  function esBuena(x){ var inf = ST && ST.informes && ST.informes[clave(x)]; return !!(inf && inf.lin && inf.lin.some(function(l){ return l.c && fold(l.p) === fold(x.prod); })); }
  function unificar(){
    var h = hoy(), g = { atr:[], hoy:[], prox:[] }, tarde = {}, l = (ST && ST.pend) || [];
    l.forEach(function(x){ if(x.desde < h) tarde[clave(x)] = 1; });
    l.forEach(function(x){ (x.desde > h ? g.prox : tarde[clave(x)] ? g.atr : g.hoy).push(x); });
    return g;
  }
  function tarjetas(l, modo, prox){
    var M = esManu();
    return porCliente(l.slice().sort(function(a, b){ return a.desde < b.desde ? -1 : a.desde > b.desde ? 1 : 0; })).map(function(c){
      var ids = c.map(function(x){ return x.id; }).join(',');
      return '<div class="bpCard ' + modo + '"><div class="bpCli"><div>' + cabCli(c[0], ciasDe(c)) + '</div><span class="bpCliB">' + (modo !== 'prox' && c.length > 1 ? '<button class="bpB ok" data-a="hechoTodo" data-id="' + ids + '" data-n="' + c.length + '">Hecho todo (' + c.length + ')</button>' : '') + (M ? '<button class="bpB" data-a="editarCli" data-id="' + c[0].id + '">Editar</button>' : '') + '</span></div>' +
        c.map(function(x){
          var d = dias(x.desde, hoy());
          var cuando = modo === 'atr' && d > 0 ? '<span class="bpTarde">' + plu(d, 'día', 'días') + ' de retraso</span>' : modo === 'prox' ? '<span class="bpCand">Desde el ' + fEs(x.desde) + '</span>' : '';
          return '<div class="bpFila' + (esBuena(x) ? ' buena' : '') + '"><div class="bpQue">' + cuando + '<div class="bpDer"><div class="bpDerP">' + (esBuena(x) ? '<em class="bpBuena">Línea buena del cliente</em>' : '') + prodHtml(x) + '</div>' + cualFibra(x) +
            (x.nota ? '<div class="bpNota">' + esc(x.nota) + '</div>' : '') + '</div></div>' +
            '<div class="bpBts">' + chip(x.acc) + (modo === 'prox' ? '' : '<button class="bpB ok" data-a="hecho" data-id="' + x.id + '">Hecho</button><button class="bpB bpNt' + (apunte(x) ? ' con' : '') + '" data-a="notas" data-id="' + x.id + '">Notas</button>') +
            (M ? '<button class="bpB" data-a="editar" data-id="' + x.id + '">Cambiar</button><button class="bpB rojo" data-a="quitar" data-id="' + x.id + '">Eliminar</button>' : '') + '</div></div>';
        }).join('') + masTarde(c[0], prox) + informe(c[0]) + '</div>';
    }).join('');
  }
  function masTarde(x, prox){
    var l = (prox || []).filter(function(p){ return clave(p) === clave(x); }); if(!l.length) return '';
    return '<div class="bpLuego">De este cliente hay ' + plu(l.length, 'encargo más', 'encargos más') + ' para más adelante, a partir del ' + fEs(l.map(function(p){ return p.desde; }).sort()[0]) + '.</div>';
  }
  function sec(t, n, html, cls, sub, sinNum){ return n ? '<section class="bpSec ' + (cls || '') + '"><h3>' + t + (sinNum ? '' : ' <em>' + n + '</em>') + '</h3>' + (sub ? '<p class="bpSub">' + sub + '</p>' : '') + html + '</section>' : ''; }
  function pPend(){
    var g = unificar(), M = esManu(), h = '';
    if(!g.atr.length && !g.hoy.length) h += '<div class="bpVacio"><b>Nada pendiente para hoy</b><span>' + (g.prox.length ? 'Lo siguiente toca el ' + fEs(g.prox.map(function(x){ return x.desde; }).sort()[0]) + '.' : M ? 'Pega el informe de un cliente para dejarle encargos a Jorge.' : 'Cuando Manu deje encargos saldrán aquí.') + '</span></div>';
    var hy = hoy(), nCli = function(l){ var o = {}; l.forEach(function(x){ o[clave(x)] = 1; }); return Object.keys(o).length; };
    var tarde = g.atr.filter(function(x){ return x.desde < hy; }).length, conHoy = g.atr.length - tarde;
    var tAtr = plu(tarde, 'acto atrasado', 'actos atrasados') + ' de ' + plu(nCli(g.atr), 'cliente', 'clientes') + (conHoy ? ' <small class="bpTitS">(y ' + conHoy + ' de hoy de esos mismos clientes)</small>' : '');
    var tHoy = 'Para hoy ' + plu(g.hoy.length, 'acto', 'actos') + ' de ' + plu(nCli(g.hoy), 'cliente', 'clientes');
    h += sec(tAtr, g.atr.length, tarjetas(g.atr, 'atr', g.prox), 'sAtr', '', true) + sec(tHoy, g.hoy.length, tarjetas(g.hoy, 'hoy', g.prox), 'sHoy', '', true);
    h += sec('Más adelante', g.prox.length, tarjetas(g.prox, 'prox'), 'sProx', 'No se puede marcar como hecho hasta que llegue su día.');
    h += sec('Hecho hoy', ST.hechosHoy.length, '<div class="bpCard">' + ST.hechosHoy.slice().reverse().map(function(x){ return '<div class="bpFila"><div class="bpQue"><span class="bpChip hecho">' + ACC[x.acc].h + '</span><b>' + esc(x.cliente) + '</b>' + prodHtml(x) + '<span class="bpCand">' + x.hecho.slice(11, 16) + '</span></div><div class="bpBts">' + (x.pago ? '<span class="bpPag">Pagado</span>' : '<button class="bpB" data-a="deshacer" data-id="' + x.id + '">Deshacer</button>') + '</div></div>'; }).join('') + '</div>');
    return h;
  }
  function pRout(){
    if(!ST.router.length) return '<div class="bpVacio"><b>No hay routers por recoger</b><span>Cuando se marque como hecha la baja de una fibra, su router saldrá aquí.</span></div>';
    return sec('Routers por recoger', ST.router.length, '<div class="bpCard">' + ST.router.map(function(x){ return '<div class="bpFila"><div class="bpQue"><b>' + esc(x.cliente) + '</b>' + (x.doc ? cop(x.doc, 'doc') : '') + prodHtml(x) + (altaIso(x.alta) ? '<span class="bpCand">Alta ' + fEs(altaIso(x.alta)) + '</span>' : '') + '<span class="bpCand">Baja hecha el ' + fEs(x.hecho.slice(0, 10)) + '</span></div><div class="bpBts"><button class="bpB bpNt' + (apunte(x, true) ? ' con' : '') + '" data-a="recogida" data-id="' + x.id + '">Dirección de recogida</button><button class="bpB ok" data-a="router" data-id="' + x.id + '">Router recogido</button></div></div>'; }).join('') + '</div>', '', 'Márcalo solo cuando el router esté recogido de verdad. Hasta entonces no cuenta la comisión de ' + eur(ST.comFibra) + '.');
  }
  function comTxt(x){
    if(x.estado !== 'HECHO') return '';
    if(x.pago) return '<span class="bpPag">Pagado</span>';
    if(x.tipo === 'FIBRA' && x.acc === 'BAJA' && !x.router) return '<span class="bpEsp">Esperando router</span>';
    return '<span class="bpEsp">Sin pagar</span>';
  }
  function tablaHist(l, com){
    return '<div class="bpTabW"><table class="bpTab"><thead><tr><th>Cuándo</th><th>Qué</th><th>Número o fibra</th><th>Cliente</th><th>Documento</th>' + (com ? '<th class="d">Comisión</th>' : '') + '</tr></thead><tbody>' + l.map(function(x){
      return '<tr><td data-t="Cuándo">' + (x.estado === 'HECHO' ? '<b>' + fEs(x.hecho) + '</b>' : '<span class="bpEsp">Pendiente</span> desde el ' + fEs(x.desde)) + (x.router ? '<small>Router recogido el ' + fEs(x.router.slice(0, 10)) + '</small>' : '') + '</td><td data-t="Qué"><span class="bpChip ' + ACC[x.acc].c + '">' + ACC[x.acc].h + '</span></td><td data-t="Producto">' + prodHtml(x) + (x.nota ? '<small>' + esc(x.nota) + '</small>' : '') + (apunte(x) ? '<small class="bpApH">📝 ' + esc(apunte(x)) + '</small>' : '') + (apunte(x, true) ? '<small class="bpApH">📍 Recogida: ' + esc(apunte(x, true)) + '</small>' : '') + '</td><td data-t="Cliente">' + esc(x.cliente) + (x.dir ? '<small>' + esc(x.dir) + '</small>' : '') + '</td><td data-t="Documento">' + (x.doc ? cop(x.doc, 'doc') : '') + '</td>' + (com ? '<td class="d" data-t="Comisión">' + (x.estado === 'HECHO' ? eur(x.com) + '<small>' + comTxt(x) + '</small>' : '') + '</td>' : '') + '</tr>';
    }).join('') + '</tbody></table></div>';
  }
  function pHist(){
    return '<div class="bpBus"><input id="bpQ" type="search" autocomplete="off" placeholder="Busca por nombre, número, dirección o documento" value="' + esc(H.q) + '"><div class="bpSeg">' + [['', 'Todo'], ['BAJA', 'Bajas'], ['PAUSA', 'Pausas']].map(function(o){ return '<button data-a="filtro" data-v="' + o[0] + '" class="' + (H.acc === o[0] ? 'on' : '') + '">' + o[1] + '</button>'; }).join('') + '</div></div><div id="bpHist">' + pHistL() + '</div>';
  }
  function pHistL(){
    if(!H.cargado && !H.items.length) return '<div class="bpVacio"><span>Cargando historial…</span></div>';
    if(!H.items.length) return '<div class="bpVacio"><b>' + (H.q || H.acc ? 'No hay nada con esa búsqueda' : 'El historial está vacío') + '</b><span>' + (H.q ? 'Prueba solo con el apellido, o con el número sin espacios.' : 'Aquí irá quedando cada baja y cada pausa con su fecha y hora.') + '</span></div>';
    return '<p class="bpSub">' + plu(H.total, 'resultado', 'resultados') + '</p>' + tablaHist(H.items, esManu() || esJorge()) + (H.items.length < H.total ? '<div class="bpMas"><button class="bpB" data-a="mas">Ver más</button></div>' : '');
  }
  function buscar(mas){
    var n = ++nBusca;
    llamar('apiBpHistorial', [{ q:H.q, acc:H.acc, desde: mas ? H.items.length : 0 }], function(r){ if(n !== nBusca) return; H.items = mas ? H.items.concat(r.items) : r.items; H.total = r.total; H.cargado = true; var e = D.getElementById('bpHist'); if(e) e.innerHTML = pHistL(); },
      function(t){ if(n !== nBusca) return; var e = D.getElementById('bpHist'); if(e) e.innerHTML = '<div class="bpVacio"><b>No se ha podido buscar</b><span>' + esc(t) + '</span></div>'; });
  }
  function mesNom(k){ return MESES[+k.slice(5, 7) - 1] + ' ' + k.slice(0, 4); }
  function detalle(l){
    var c = [['Bajas de fibra', l.filter(function(x){ return x.acc === 'BAJA' && x.tipo === 'FIBRA'; })], ['Bajas de línea', l.filter(function(x){ return x.acc === 'BAJA' && x.tipo !== 'FIBRA'; })], ['Pausas y 2ª pausas', l.filter(function(x){ return x.acc !== 'BAJA'; })]];
    return c.filter(function(x){ return x[1].length; }).map(function(x){ return x[0] + ': ' + x[1].length; }).join(' · ');
  }
  function pCom(){
    var l = ST.sinPagar, M = esManu(), ms = {}, h;
    l.forEach(function(x){ var k = x.ganado.slice(0, 7); (ms[k] = ms[k] || []).push(x); });
    var ks = Object.keys(ms).sort();
    h = '<div class="bpTot"><div><span>Pendiente de pagar a Jorge</span><strong>' + eur(suma(l)) + '</strong><small>' + (l.length ? plu(l.length, 'acto', 'actos') + ' · ' + detalle(l) : 'Está todo pagado') + '</small></div>' + (M && l.length ? '<button class="bpB ok gr" data-a="pagar" data-v="">Pagar todo</button>' : '') + '</div>';
    if(ST.router.length) h += '<p class="bpSub bpRout">Además hay ' + plu(ST.router.length, 'baja de fibra', 'bajas de fibra') + ' esperando el router: ' + eur(suma(ST.router)) + ' que todavía no cuentan.</p>';
    h += sec('Sin pagar, por meses', ks.length, '<div class="bpCard">' + ks.map(function(k){ return '<div class="bpFila"><div class="bpQue"><b class="bpMes">' + mesNom(k) + '</b><span class="bpCand">' + detalle(ms[k]) + '</span></div><div class="bpBts"><b>' + eur(suma(ms[k])) + '</b>' + (M ? '<button class="bpB" data-a="pagar" data-v="' + k + '">Pagar este mes</button>' : '') + '</div></div>'; }).join('') + '</div>');
    h += sec('Pagos hechos', ST.pagos.length, '<div class="bpCard">' + ST.pagos.map(function(p){ return '<div class="bpFila"><div class="bpQue"><span class="bpPag">Pagado</span><b>' + fEs(p.fecha) + '</b><span class="bpCand">' + plu(p.actos, 'acto', 'actos') + ', del ' + fEs(p.desde) + ' al ' + fEs(p.hasta) + '</span></div><div class="bpBts"><b>' + eur(p.cent) + '</b><button class="bpB" data-a="verPago" data-id="' + p.id + '">' + (VERPAGO[p.id] ? 'Ocultar' : 'Ver actos') + '</button>' + (M ? '<button class="bpB rojo" data-a="anularPago" data-id="' + p.id + '">Anular</button>' : '') + '</div>' + (VERPAGO[p.id] ? '<div class="bpDet">' + (VERPAGO[p.id] === 1 ? 'Cargando…' : tablaHist(VERPAGO[p.id], true)) + '</div>' : '') + '</div>'; }).join('') + '</div>');
    return h;
  }
  var CARGANDO = false, ABIERTOS = {}; // informes desplegados: solo mientras no se sale de la sección
  function barra(){ return '<div class="bpCarga" role="status"><b>Cargando bajas y pausas…</b><span>Un momento, son unos segundos.</span><div class="bpBar"><i></i></div></div>'; }
  // la cabecera se queda pegada justo donde empieza, sin saltar: se mide el hueco hasta el borde de lo que se desplaza
  function scroller(el){ for(var p = el.parentElement; p; p = p.parentElement){ var o = getComputedStyle(p).overflowY; if((o === 'auto' || o === 'scroll') && p.scrollHeight > p.clientHeight) return p; } return null; }
  function fijarTop(){
    var v = vista(), t = v && v.querySelector('.bpTop'); if(!t || !v.offsetParent) return;
    var sc = scroller(v), top0 = sc ? sc.getBoundingClientRect().top : 0, st = sc ? sc.scrollTop : (window.scrollY || 0);
    var gap = Math.max(0, Math.round(v.getBoundingClientRect().top - top0 + st));
    var bg = getComputedStyle(sc || D.body).backgroundColor; if(!bg || bg === 'rgba(0, 0, 0, 0)') bg = '#f6f7fb';
    t.style.top = gap + 'px'; t.style.background = bg;
    t.style.boxShadow = '0 -' + gap + 'px 0 0 ' + bg + ', 0 8px 10px -10px rgba(15,20,28,.25)';
  }
  window.addEventListener('resize', function(){ fijarTop(); });
  function pintar(){
    var v = vista(); if(!v) return; sinTip();
    var M = esManu(), com = M || esJorge(), g = grupos(), n = nClientes(g); if(TAB === 'com' && !com) TAB = 'pend';
    var act = D.activeElement, foco = act && act.id === 'bpQ' ? act.selectionStart : -1;
    v.innerHTML = '<div class="bpTop"><h2>Bajas y pausas</h2><div class="bpTabs">' + [['pend', 'Pendiente', n], ['rout', 'Routers por recoger', ST ? ST.router.length : ''], ['hist', 'Historial', '']].concat(com ? [['com', 'Comisiones', '']] : []).map(function(t){ return '<button data-a="tab" data-v="' + t[0] + '" class="' + (TAB === t[0] ? 'on' : '') + '">' + t[1] + (t[2] !== '' ? ' <em>' + t[2] + '</em>' : '') + '</button>'; }).join('') + '</div><div class="bpTopR"><button class="bpB" data-a="recargar">Actualizar</button>' + (M ? '<button class="bpB pri" data-a="pegar">Pegar informe</button>' : '') + '</div></div><div id="bpCuerpo">' + (!ST || (CARGANDO && (TAB === 'pend' || TAB === 'rout')) ? barra() : TAB === 'rout' ? pRout() : TAB === 'hist' ? pHist() : TAB === 'com' ? pCom() : pPend()) + '</div>';
    fijarTop();
    if(TAB === 'hist' && ST && !H.cargado) buscar();
    if(foco >= 0){ var q = D.getElementById('bpQ'); if(q){ q.focus(); try{ q.setSelectionRange(foco, foco); }catch(e){} } }
  }

  /* ---------- ventanas ---------- */
  function modal(html, cls){ cerrar(); var m = D.createElement('div'); m.id = 'bpModal'; m.innerHTML = '<div class="bpM ' + (cls || '') + '" role="dialog" aria-modal="true">' + html + '</div>'; D.body.appendChild(m); m.addEventListener('click', clic); return m; }
  // pase del día de la contraseña de la bombilla 💡 (el mismo que usa Contratos)
  function hoyApg(){ var d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
  function leerTk(){ try{ var o = JSON.parse(localStorage.getItem('pfApgTk') || 'null'); return (o && o.d === hoyApg() && o.tk) ? o.tk : ''; }catch(e){ return ''; } }
  function guardarTk(tk){ try{ localStorage.setItem('pfApgTk', JSON.stringify({ d:hoyApg(), tk:tk })); }catch(e){} }
  function quitarCon(id, tk){
    if(OCUPADO) return; ocupar(true);
    llamar('apiBpAccion', ['quitar', [id], { pass:tk }], function(r){ ocupar(false); poner(r); aviso('ok', 'Encargo eliminado'); }, malClave);
  }
  // pide la contraseña de la bombilla 💡 solo si hoy no se ha puesto en este ordenador; luego llama a fn(pase)
  function malClave(t){ ocupar(false); if(/contrase/i.test(t)){ try{ localStorage.removeItem('pfApgTk'); }catch(e){} } aviso('err', t); }
  function conClave(tit, txt, boton, aviso2, rojo, fn){
    var tk = leerTk();
    if(tk) return preguntar(tit, txt, boton, function(){ fn(tk); }, '', rojo);
    preguntar(tit, txt + '<br><br><b>' + aviso2 + '</b>', boton, function(m){
      var p = m.querySelector('input').value, ok = D.getElementById('bpOk'), er = D.getElementById('bpErr');
      if(!p) return 'Escribe la contraseña.';
      ok.disabled = true; ok.textContent = 'Comprobando…';
      try{ google.script.run.withSuccessHandler(function(r){
          if(!r || !r.ok){ ok.disabled = false; ok.textContent = boton; er.textContent = (r && r.error) || 'Contraseña incorrecta'; m.querySelector('input').select(); return; }
          var t = r.tk || p; if(r.tk) guardarTk(r.tk); cerrar(); fn(t);
        }).withFailureHandler(function(){ ok.disabled = false; ok.textContent = boton; er.textContent = 'Sin conexión, prueba otra vez'; }).apiApagadosEntrar(p);
      }catch(e){ ok.disabled = false; ok.textContent = boton; er.textContent = String(e && e.message || e); }
      return '';
    }, '<input type="password" autocomplete="off" placeholder="Contraseña" style="width:100%">', rojo);
  }
  function cerrar(){ var m = D.getElementById('bpModal'); if(m) m.remove(); PEG = null; if(NOTA) notaFin(); }
  function preguntar(tit, txt, boton, ok, extra, rojo){
    var m = modal('<h3>' + tit + '</h3>' + (txt ? '<p>' + txt + '</p>' : '') + (extra || '') + '<div class="bpErr" id="bpErr"></div><div class="bpMB"><button class="bpB" data-a="cerrar">Cancelar</button><button class="bpB ' + (rojo ? 'rojoF' : 'pri') + '" id="bpOk">' + boton + '</button></div>');
    D.getElementById('bpOk').onclick = function(){ var e = ok(m); if(e) D.getElementById('bpErr').textContent = e; else if(e !== '') cerrar(); };
    m.querySelectorAll('input').forEach(function(i){ i.addEventListener('keydown', function(ev){ if(ev.key === 'Enter'){ ev.preventDefault(); D.getElementById('bpOk').click(); } }); });
    var f = m.querySelector('textarea,input'); (f || D.getElementById('bpOk')).focus();
  }
  function abrirPegar(){
    modal('<h3>Pegar informe</h3><p>Copia el informe del cliente y pégalo aquí con Ctrl+V. Puedes pegar varios clientes a la vez. Si es de otra compañía, escribe su nombre (O2, Digi, Lowi, Finetwork, PTV, Pepephone, Masmovil o Jazztel).</p><textarea id="bpPeg" rows="7" placeholder="Pega aquí el informe"></textarea><div class="bpErr" id="bpErr"></div><div class="bpMB"><button class="bpB" data-a="cerrar">Cancelar</button></div>');
    var t = D.getElementById('bpPeg'); t.focus();
    function va(h, x){ var ci = ciaDe(x || ''); if(ci && String(x).trim().length < 15){ formOtra(ci); return true; } var l = leerInforme(h, x, hoy()); if(!l.length){ D.getElementById('bpErr').textContent = 'No encuentro ninguna línea ni fibra en lo que has pegado. Tiene que ser el informe copiado como texto, no una captura.'; return false; } revisar(l); return true; }
    t.addEventListener('paste', function(e){ var c = e.clipboardData; if(!c) return; var ht = c.getData('text/html'), tx = c.getData('text/plain'); if(va(ht, tx)) e.preventDefault(); });
    var tIn = 0; t.addEventListener('input', function(){ clearTimeout(tIn); tIn = setTimeout(function(){ if(t.value.trim()) va('', t.value); }, 1200); });
    t.addEventListener('keydown', function(e){ if(e.key === 'Enter' && ciaDe(t.value) && t.value.trim().length < 15){ e.preventDefault(); clearTimeout(tIn); formOtra(ciaDe(t.value)); } });
  }
  // encargo de otra compañía (no Simyo): formulario a mano; la nota dice qué hacer y desde cuándo
  function formOtra(ci){
    modal('<h3 style="display:flex;align-items:center;gap:8px">Encargo ' + capCia(ci) + '</h3><div class="bpForm bpFOtra"><label>Nombre del cliente<input type="text" id="boNom" maxlength="120"></label><label>Documento<input type="text" id="boDoc" maxlength="20"></label><label>Dirección<input type="text" id="boDir" maxlength="200"></label><label>Número de cuenta<input type="text" id="boCta" maxlength="40"></label><label>Notas (qué hay que hacer y desde cuándo)<textarea id="boNota" rows="4" maxlength="300" placeholder="Por ejemplo: dar de baja la fibra y las 2 líneas el 15 de enero"></textarea></label><div class="bpTipoB" role="group" aria-labelledby="boTipT"><span id="boTipT">¿Es fibra o línea?</span><div class="bpSeg ac" id="boTip"><button type="button" class="pausa" data-t="FIBRA" aria-pressed="false">Fibra</button><button type="button" class="pausa" data-t="LINEA" aria-pressed="false">Línea</button></div><small>Si lleva fibra y líneas, elige Fibra.</small></div><div class="bpSub" id="boVer"></div></div><div class="bpErr" id="bpErr"></div><div class="bpMB"><button class="bpB" data-a="cerrar">Cancelar</button><button class="bpB pri" id="boOk">Guardar encargo</button></div>', 'gr');
    var g = function(i){ return D.getElementById(i); }, tip = ''; // tip: lo elegido a mano manda; si no, se marca solo según la nota
    function calc(){ var t = g('boNota').value.trim(), n = leerNota(t, hoy()); return { acc:n.acc || 'BAJA', desde:n.desde || hoy(), tipo:tip || (/fibra/i.test(t) ? 'FIBRA' : /\b(l[ií]neas?|m[oó]vil(es)?)(?![a-záéíóú])/i.test(t) ? 'LINEA' : ''), nota:t }; }
    function ver(){ var c = calc(); g('boTip').querySelectorAll('button').forEach(function(b){ var si = b.dataset.t === c.tipo; b.classList.toggle('on', si); b.setAttribute('aria-pressed', si); }); g('boVer').innerHTML = c.nota ? 'Se encargará: ' + chip(c.acc) + ' a partir del <b>' + fEs(c.desde) + '</b>' : ''; }
    g('boTip').addEventListener('click', function(e){ var b = e.target.closest('button'); if(!b) return; tip = b.dataset.t; g('bpErr').textContent = ''; ver(); });
    g('boNota').addEventListener('input', ver); g('boNom').focus();
    g('boOk').onclick = function(){
      var b = this, er = g('bpErr'), c = calc(), nom = g('boNom').value.trim(), doc = g('boDoc').value.trim().toUpperCase().replace(/\s+/g, '');
      if(!nom) return er.textContent = 'Pon el nombre del cliente.';
      if(!doc) return er.textContent = 'Pon el documento del cliente.';
      if(!c.nota) return er.textContent = 'Escribe en las notas qué hay que hacer.';
      if(!c.tipo) return er.textContent = 'Elige si es fibra o línea.';
      var d = new Date(), prod = ci + ' · encargo ' + p2(d.getDate()) + '/' + p2(d.getMonth() + 1) + ' ' + p2(d.getHours()) + ':' + p2(d.getMinutes());
      b.disabled = true; b.textContent = 'Guardando…'; er.textContent = '';
      llamar('apiBpCrear', [[{ cliente:nom, doc:doc, cuenta:g('boCta').value.replace(/\D/g, '').slice(-4), dir:g('boDir').value.trim(), prod:prod, tipo:c.tipo, precio:'', alta:'', acc:c.acc, desde:c.desde, nota:c.nota }], []],
        function(r){ cerrar(); TAB = 'pend'; poner(r); aviso('ok', 'Encargo de ' + ci + ' guardado'); },
        function(t){ b.disabled = false; b.textContent = 'Volver a intentar'; er.textContent = t; });
    };
  }
  /* ---------- notas que se guardan solas ----------
     1) cada letra queda al momento en este ordenador (localStorage)
     2) al parar de escribir medio segundo, o al cerrar, se manda al servidor en segundo plano
     3) si no hay conexión se reintenta, y si se cierra la página se manda la próxima vez que se abra el panel */
  var NOTA = null, NQ = {}, NOK = {}, NOT = (function(){ try{ return JSON.parse(localStorage.getItem('pfBpNotas') || '{}') || {}; }catch(e){ return {}; } })();
  // la dirección de recogida del router funciona igual que las notas: su clave es el id acabado en «#r»
  function esRec(k){ return /#r$/.test(k); }
  function apunte(x, rec){ var t = String((rec ? x.recogida : x.motivo) || '').replace(/^\d{4}-\d\d-\d\d \d\d:\d\d · /, ''); return t.trim() ? t : ''; }
  function notaDisco(){ try{ localStorage.setItem('pfBpNotas', JSON.stringify(NOT)); }catch(e){} }
  function notaEnST(id, t){ if(ST) [ST.pend, ST.hechosHoy, ST.router].forEach(function(l){ (l || []).forEach(function(x){ if(x.id === id.replace(/#r$/, '')) x[esRec(id) ? 'recogida' : 'motivo'] = t; }); }); }
  // lo que llega del servidor puede ser anterior a lo último escrito aquí: manda lo escrito
  function notaEncima(){ Object.keys(NOK).forEach(function(id){ if(Date.now() - NOK[id].h < 30000) notaEnST(id, NOK[id].t); else delete NOK[id]; }); Object.keys(NOT).forEach(function(id){ notaEnST(id, NOT[id].t); }); }
  function notaDi(id, k, t){ if(!NOTA || NOTA.id !== id) return; var e = D.getElementById('bpNEst'); if(e){ e.className = 'bpNEst ' + k; e.textContent = t; } }
  function notaEscribe(id, t){
    var n = NOT[id] || (NOT[id] = { b:NOTA.base, m:[] }); n.t = t.trim() ? t : ''; notaDisco(); notaEnST(id, n.t);
    notaDi(id, 'va', 'Guardando…'); notaLuego(id, 500);
  }
  function notaLuego(id, ms){ var q = NQ[id] || (NQ[id] = { f:0 }); clearTimeout(q.t); q.t = setTimeout(function(){ notaManda(id); }, ms); }
  function notaManda(id){
    var n = NOT[id], q = NQ[id] || (NQ[id] = { f:0 }); clearTimeout(q.t); if(!n || q.vol) return;
    if(n.t === n.b && !n.m.length){ delete NOT[id]; notaDisco(); return notaDi(id, 'ok', 'Guardado'); }
    var env = n.t, mios = n.m.slice(); q.vol = true; if(n.m.indexOf(env) < 0) n.m = n.m.concat(env).slice(-6); notaDisco();
    llamar('apiBpApunte', [id.replace(/#r$/, ''), env, n.b, mios, esRec(id) ? 'recogida' : ''], function(r){
      q.vol = false; q.f = 0;
      if(r.unido){ // otra persona escribió a la vez: se queda lo de los dos
        n.t = n.t === env ? r.txt : n.t.indexOf(env) === 0 ? r.txt + n.t.slice(env.length) : r.txt + '\n' + n.t;
        var a = NOTA && NOTA.id === id && D.getElementById('bpNTxt'); if(a){ var fin = a.value.length - a.selectionEnd; a.value = n.t; a.selectionStart = a.selectionEnd = Math.max(0, a.value.length - fin); }
      }
      if(NOTA && NOTA.id === id) NOTA.base = r.txt;
      if(n.t !== env && n.t !== r.txt){ n.b = r.txt; n.m = []; notaDisco(); return notaLuego(id, 250); }
      delete NOT[id]; notaDisco(); NOK[id] = { t:r.txt, h:Date.now() }; notaEnST(id, r.txt); notaDi(id, 'ok', 'Guardado');
      if(r.unido && !NOTA && visible() && !D.getElementById('bpModal')) pintar();
    }, function(t){
      q.vol = false;
      if(/ya no existe/i.test(t)){ delete NOT[id]; notaDisco(); notaDi(id, 'mal', 'Este encargo ya no existe'); return aviso('err', (esRec(id) ? 'La dirección' : 'La nota') + ' no se ha guardado: ese encargo ya no existe.'); }
      q.f++; notaDi(id, 'mal', 'Guardada en este ordenador. Se enviará sola en cuanto se pueda.'); notaLuego(id, Math.min(60000, 2000 * Math.pow(2, q.f - 1)));
    });
  }
  function notaTodas(){ Object.keys(NOT).forEach(notaManda); }
  function notaFin(){ var id = NOTA.id; NOTA = null; notaManda(id); if(visible()) pintar(); }
  // etiqueta con la nota al pasar el ratón por el botón «Notas» (en móvil no hay ratón: se abre al pulsar)
  function sinTip(){ var t = D.getElementById('bpTip'); if(t) t.remove(); }
  function conTip(b){
    sinTip(); var x = ST && ST.pend.concat(ST.router).filter(function(p){ return p.id === b.dataset.id; })[0], n = x && apunte(x, b.dataset.a === 'recogida'); if(!n) return;
    var t = D.createElement('div'); t.id = 'bpTip'; t.setAttribute('role', 'tooltip'); t.textContent = n; D.body.appendChild(t);
    var c = b.getBoundingClientRect(), w = t.offsetWidth, h = t.offsetHeight;
    t.style.left = Math.max(8, Math.min(innerWidth - w - 8, c.left + c.width / 2 - w / 2)) + 'px';
    t.style.top = (c.top - h - 8 >= 8 ? c.top - h - 8 : c.bottom + 8) + 'px';
  }
  D.addEventListener('pointerover', function(e){ if(e.pointerType !== 'mouse' || !e.target.closest) return; var b = e.target.closest('.bpNt.con'); if(b) conTip(b); else sinTip(); });
  D.addEventListener('scroll', sinTip, true); D.addEventListener('pointerleave', sinTip);
  function abrirNota(x, rec){
    if(!x) return; sinTip(); var k = x.id + (rec ? '#r' : '');
    var m = modal('<div class="bpNCab"><div><h3>' + (rec ? 'Dirección de recogida' : 'Notas') + '</h3><p>' + esc(x.cliente) + '<br><b>' + (otra(x) ? capCia(otra(x)) : esc(x.prod)) + '</b></p></div><button class="bpNX" data-a="cerrar" aria-label="Cerrar">✕</button></div><textarea id="bpNTxt" rows="7" maxlength="2000" placeholder="' + (rec ? 'Escribe aquí dónde hay que recoger el router. Se guarda solo.' : 'Escribe aquí. Se guarda solo.') + '"></textarea><div id="bpNEst" class="bpNEst" role="status"></div>', 'bpNotaM');
    NOTA = { id:k, base:NOT[k] ? NOT[k].b : String((rec ? x.recogida : x.motivo) || '') };
    var a = D.getElementById('bpNTxt'); a.value = apunte(x, rec); a.focus(); a.selectionStart = a.selectionEnd = a.value.length;
    if(NOT[k]) notaDi(k, 'va', 'Guardando…');
    a.addEventListener('input', function(){ notaEscribe(k, a.value); });
    a.addEventListener('keydown', function(e){ e.stopPropagation(); if(e.key === 'Escape'){ e.preventDefault(); cerrar(); } });
    var fuera = false; m.addEventListener('pointerdown', function(e){ fuera = e.target === m; }); m.addEventListener('click', function(e){ if(fuera && e.target === m) cerrar(); });
  }
  D.addEventListener('visibilitychange', function(){ if(D.hidden) notaTodas(); });
  window.addEventListener('pagehide', notaTodas); window.addEventListener('online', notaTodas);
  if(Object.keys(NOT).length){ var tNot = setInterval(function(){ if(!token() || window.PF_SUB) return; clearInterval(tNot); notaTodas(); }, 4000); }
  function cambiar(x){
    var avisado = '';
    return preguntar('Cambiar encargo', esc(x.cliente) + '<br>' + (otra(x) ? capCia(otra(x)) : esc(x.prod)), 'Guardar', function(m){ var d = m.querySelector('[type=date]').value; if(!d) return 'Pon la fecha.'; var me = malEdad(x.tipo, x.alta, m.querySelector('select').value, d); if(me && avisado !== me){ avisado = me; return 'Ojo: ' + me + ' Si es correcto, pulsa Guardar otra vez.'; } accion('editar', [x.id], { acc:m.querySelector('select').value, desde:d, nota:m.querySelector('textarea').value }, 'Guardado'); },
      '<div class="bpForm"><label>Qué hay que hacer<select>' + Object.keys(ACC).map(function(k){ return '<option value="' + k + '"' + (k === x.acc ? ' selected' : '') + '>' + ACC[k].t + '</option>'; }).join('') + '</select></label><label>A partir del día<input type="date" value="' + x.desde + '"></label><label>Nota<textarea rows="3" maxlength="300">' + esc(x.nota) + '</textarea></label></div>');
  }
  // Editar desde la tarjeta: abre los servicios del último informe del cliente para encargarle a Jorge alguno más
  function editarCli(x){
    if(!x) return;
    var inf = ST && ST.informes && ST.informes[clave(x)];
    if(!inf || !inf.lin || !inf.lin.length){ var o = otra(x) ? x : ST.pend.filter(function(p){ return clave(p) === clave(x) && otra(p); })[0]; if(o) return cambiar(o); return aviso('err', 'No hay informe guardado de este cliente. Pega su informe para encargar más cosas.'); }
    revisar([{ cliente:x.cliente || '', doc:x.doc || '', cuenta:x.cuenta || '', dir:x.dir || '', lin:inf.lin.map(function(l){ return { prod:l.p, tipo:l.t === 'F' ? 'FIBRA' : 'LINEA', delCli:!!l.c, tarifa:l.ta || '', precio:l.pr || '', alta:l.a || '', est:l.e || '', txt:'', hecho:false, acc:'', desde:'', nota:'' }; }) }]);
  }
  function revisar(l){
    modal('', 'gr'); PEG = { l:l, desde:hoy(), conf:false };
    l.forEach(function(c){ c.lin.forEach(function(x){ if(x.acc && !x.desde) x.desde = hoy(); });
      if(c.doc || c.cliente) llamar('apiBpHistorial', [{ q:c.doc || c.cliente }], function(r){ if(!PEG || PEG.l !== l) return; c.lin.forEach(function(x){ x.prev = r.items.filter(function(i){ return fold(i.prod) === fold(x.prod) && esDeEste(x.alta, i); }).slice(0, 3); }); c.lin.forEach(function(x){ var m = malHecho(x); if(m && x.acc === m.acc && !x.nota) x.nota = 'Repetir: ' + (m.acc === 'BAJA' ? 'la baja' : 'la pausa') + ' marcada como hecha el ' + fEs(m.hecho.slice(0, 10)) + ' no se hizo bien'; }); guardarCampos(); pintaPeg(); }, function(){}); });
    pintaPeg();
  }
  // una línea móvil que Jorge ya dio de baja (o pausó) y que en el informe nuevo sigue saliendo igual: no se hizo bien
  function malHecho(x){
    var h = (x.prev || []).filter(function(p){ return p.estado === 'HECHO'; })[0], e = estCls(x.est);
    if(!h || !x.est || x.tipo === 'FIBRA') return null; // las fibras tardan días en desaparecer: solo se vigilan las líneas
    if(h.acc === 'BAJA' && e !== 'baj') return h;
    if(h.acc !== 'BAJA' && e === 'act') return h;
    return null;
  }
  function marcados(){ var r = []; PEG.l.forEach(function(c){ c.lin.forEach(function(x){ if(x.acc) r.push({ c:c, x:x }); }); }); return r; }
  function guardarCampos(){ var m = D.getElementById('bpModal'); if(!m || !PEG) return; var g = m.querySelector('#bpDesde'); if(g && g.value) PEG.desde = g.value; m.querySelectorAll('[data-k]').forEach(function(i){ var p = i.dataset.k.split('.'); PEG.l[p[0]].lin[p[1]][p[2]] = i.value; }); }
  function pintaPeg(){
    var m = D.querySelector('#bpModal .bpM'); if(!m || !PEG) return; var sc = m.querySelector('.bpMS'), y = sc ? sc.scrollTop : 0, n = marcados().length;
    var nMal = 0; PEG.l.forEach(function(c){ c.lin.forEach(function(x){ if(malHecho(x)) nMal++; }); });
    m.innerHTML = (nMal ? '<div class="bpMalT">⚠️ ' + (nMal === 1 ? 'Hay 1 línea que se dio por hecha y sigue saliendo. Revísala abajo, en rojo.' : 'Hay ' + nMal + ' líneas que se dieron por hechas y siguen saliendo. Revísalas abajo, en rojo.') + '</div>' : '') + '<div class="bpMH"><div><h3>¿Qué le encargas a Jorge?</h3><p class="bpSub" style="margin:2px 0 0">Elige qué hacer con cualquier línea o fibra, ponga algo en la nota o no. Lo que dejes sin marcar no se le encarga.</p></div><label>A partir del día <input type="date" id="bpDesde" value="' + PEG.desde + '"></label></div><div class="bpMS">' + PEG.l.map(function(c, ci){
      return '<div class="bpCard"><div class="bpCli"><div>' + cabCli(c) + '</div><div class="bpSeg"><span>Todas las líneas</span>' + [['PAUSA', 'Pausar'], ['PAUSA2', '2ª pausa'], ['BAJA', 'Baja'], ['', 'Nada']].map(function(o){ return '<button data-a="todas" data-v="' + ci + '.' + o[0] + '">' + o[1] + '</button>'; }).join('') + '</div></div>' +
        c.lin.map(function(x, i){
          var k = ci + '.' + i;
          var mh = malHecho(x), me = x.acc ? malEdad(x.tipo, x.alta, x.acc, x.desde) : '';
          return '<div class="bpFila bpPL ' + (x.acc ? 'si' : '') + (x.delCli ? ' cli' : '') + (mh || me ? ' mal' : '') + '">' + (mh ? '<div class="bpMal">⚠️ ' + (mh.acc === 'BAJA' ? 'Se pidió dar de baja' : 'Se pidió ' + (mh.acc === 'PAUSA2' ? 'la 2ª pausa' : 'pausar')) + ' desde el ' + fEs(mh.desde) + ' y Jorge la marcó como hecha el ' + fEs(mh.hecho) + ', pero sigue saliendo ' + esc(x.est.toLowerCase()) + '. ' + (mh.acc === 'BAJA' ? 'No debería estar aquí.' : 'Debería estar pausada.') + '</div>' : '') + (me ? '<div class="bpMal">⚠️ ' + esc(me) + '</div>' : '') + '<div class="bpPP"><b>' + esc(x.prod) + '</b>' + (x.delCli ? '<em class="bpBuena">Línea buena</em>' : '') + (x.est ? '<span class="bpEst ' + estCls(x.est) + '">' + esc(x.est) + '</span>' : '') + '<small>' + [x.tarifa && x.tarifa !== '—' ? x.tarifa : '', x.precio, String(x.alta || '').replace(/\//g, '-')].filter(Boolean).map(esc).join(' · ') + (x.txt ? ' · Nota: ' + esc(x.txt) : '') + '</small>' + (x.prev || []).map(function(p){ return '<small class="pv">' + (p.estado === 'HECHO' ? ACC[p.acc].h + ' hecha el ' + fEs(p.hecho.slice(0, 10)) : 'Ya encargado: ' + ACC[p.acc].t.toLowerCase() + ' desde el ' + fEs(p.desde)) + '</small>'; }).join('') + '</div>' +
            '<div class="bpSeg ac">' + ['PAUSA', 'PAUSA2', 'BAJA'].map(function(a){ return '<button data-a="poner" data-v="' + k + '.' + a + '" class="' + ACC[a].c + (x.acc === a ? ' on' : '') + '">' + (a === 'PAUSA2' ? '2ª pausa' : a === 'BAJA' ? 'Baja' : 'Pausar') + '</button>'; }).join('') + '</div>' +
            '<div class="bpPD">' + (x.acc ? '<input type="date" data-k="' + k + '.desde" value="' + esc(x.desde) + '" aria-label="A partir del día"><input type="text" data-k="' + k + '.nota" value="' + esc(x.nota) + '" maxlength="300" placeholder="Nota para Jorge">' : '') + '</div></div>';
        }).join('') + '</div>';
    }).join('') + '</div><div class="bpErr" id="bpErr"></div><div class="bpMB"><button class="bpB" data-a="cerrar">Cancelar</button><button class="bpB pri" data-a="guardarPeg"' + (n ? '' : ' disabled') + '>' + (n ? 'Guardar ' + plu(n, 'encargo', 'encargos') : 'Marca algo para guardar') + '</button></div>';
    m.querySelector('.bpMS').scrollTop = y;
    m.querySelector('#bpDesde').onchange = function(){ var a = PEG.desde; guardarCampos(); if(!this.value) return; PEG.l.forEach(function(c){ c.lin.forEach(function(x){ if(x.acc && x.desde === a) x.desde = PEG.desde; }); }); pintaPeg(); };
  }
  function guardarPeg(b){
    guardarCampos(); var l = marcados(), er = D.getElementById('bpErr'); if(!l.length) return;
    if(l.some(function(o){ return !/^\d{4}-\d\d-\d\d$/.test(o.x.desde); })){ er.textContent = 'Hay un encargo sin fecha.'; return; }
    var nc = l.filter(function(o){ return o.x.delCli; }).length, ne = l.map(function(o){ return malEdad(o.x.tipo, o.x.alta, o.x.acc, o.x.desde); }).filter(Boolean);
    var ojo = (nc ? 'Ojo: has marcado ' + plu(nc, 'línea que usa el cliente', 'líneas que usa el cliente') + '. ' : '') + ne.map(function(t){ return 'Ojo: ' + t + ' '; }).join('');
    if(ojo && PEG.conf !== ojo){ PEG.conf = ojo; er.textContent = ojo + 'Si es correcto, pulsa otra vez.'; b.textContent = 'Sí, guardar ' + plu(l.length, 'encargo', 'encargos'); return; }
    b.disabled = true; b.textContent = 'Guardando…'; er.textContent = '';
    var infs = PEG.l.filter(function(c){ return c.lin.some(function(x){ return x.acc; }); }).map(function(c){ return { doc:c.doc, cliente:c.cliente, lin:c.lin.map(function(x){ return { prod:x.prod, tipo:x.tipo, precio:x.precio, alta:x.alta, est:x.est, tarifa:x.tarifa, delCli:x.delCli }; }) }; });
    llamar('apiBpCrear', [l.map(function(o){ return { cliente:o.c.cliente, doc:o.c.doc, cuenta:o.c.cuenta, dir:o.c.dir, prod:o.x.prod, tipo:o.x.tipo, precio:o.x.precio, alta:o.x.alta, acc:o.x.acc, desde:o.x.desde, nota:o.x.nota }; }), infs],
      function(r){ cerrar(); TAB = 'pend'; poner(r); aviso('ok', plu(r.nuevas, 'encargo guardado', 'encargos guardados') + (r.actualizadas ? ' y ' + plu(r.actualizadas, 'actualizado', 'actualizados') : '')); },
      function(t){ b.disabled = false; b.textContent = 'Volver a intentar'; er.textContent = t; });
  }
  function copiar(b){
    var v = b.dataset.v, bien = function(){ b.classList.add('ok'); setTimeout(function(){ b.classList.remove('ok'); }, 1100); };
    var viejo = function(){ var t = D.createElement('textarea'); t.value = v; t.style.cssText = 'position:fixed;opacity:0'; D.body.appendChild(t); t.select(); try{ if(D.execCommand('copy')) bien(); }catch(e){} t.remove(); };
    try{ navigator.clipboard.writeText(v).then(bien, viejo); }catch(e){ viejo(); }
  }
  function clic(e){
    var b = e.target.closest && e.target.closest('[data-a]'); if(!b || b.disabled) return;
    e.stopPropagation();
    var a = b.dataset.a, id = b.dataset.id, v = b.dataset.v, x = id && ST ? ST.pend.concat(ST.hechosHoy, ST.router).filter(function(i){ return i.id === id; })[0] : null, p;
    if(a === 'copiar') return copiar(b);
    if(a === 'cerrar') return cerrar();
    if(a === 'notas') return abrirNota(x);
    if(a === 'recogida') return abrirNota(x, true);
    if(a === 'recargar'){ CARGANDO = true; pintar(); return cargar(); }
    if(a === 'tab'){ TAB = v; return pintar(); }
    if(a === 'pegar') return abrirPegar();
    if(a === 'editarCli') return leerTk() ? editarCli(x) : conClave('Editar encargos', esc(x.cliente), 'Entrar', 'SOLO MANU PUEDE EDITAR INFORMES', false, function(){ editarCli(x); });
    if(a === 'guardarPeg') return guardarPeg(b);
    if(a === 'poner'){ guardarCampos(); p = v.split('.'); var li = PEG.l[p[0]].lin[p[1]]; li.acc = li.acc === p[2] ? '' : p[2]; if(li.acc && !li.desde) li.desde = PEG.desde; if(!li.acc) li.desde = ''; PEG.conf = false; return pintaPeg(); }
    if(a === 'todas'){ guardarCampos(); p = v.split('.'); PEG.l[p[0]].lin.forEach(function(l){ if(l.tipo === 'FIBRA' || (l.delCli && p[1])) return; l.acc = p[1]; l.desde = p[1] ? (l.desde || PEG.desde) : ''; }); PEG.conf = false; return pintaPeg(); }
    if(a === 'filtro'){ H.acc = v; H.items = []; H.cargado = false; return pintar(); }
    if(a === 'mas'){ b.disabled = true; b.textContent = 'Cargando…'; return buscar(true); }
    if(OCUPADO) return;
    if(a === 'hecho') return accion('hecho', [id], null, x && x.acc === 'BAJA' && x.tipo === 'FIBRA' ? 'Hecho. Cuando recojas el router, márcalo en «Routers por recoger».' : 'Hecho');
    if(a === 'hechoTodo') return preguntar('¿Están hechos los ' + b.dataset.n + '?', 'Se marcarán todos los encargos de este cliente que salen en esta tarjeta.', 'Sí, todos hechos', function(){ accion('hecho', id.split(','), null, 'Hecho'); });
    if(a === 'deshacer') return accion('deshacer', [id], null, 'Vuelve a estar pendiente');
    if(a === 'router') return preguntar('¿El router ya está recogido?', esc(x.cliente) + '<br>' + (otra(x) ? capCia(otra(x)) : esc(x.prod)), 'Sí, está recogido', function(){ accion('router', [id], null, 'Router recogido'); });
    if(a === 'quitar') return conClave('¿Eliminar este encargo?', chip(x.acc) + ' ' + (otra(x) ? capCia(otra(x)) : esc(x.prod)) + '<br>' + esc(x.cliente), 'Eliminar', 'SOLO MANU PUEDE ELIMINAR INFORMES', true, function(tk){ quitarCon(id, tk); });
    if(a === 'editar') return cambiar(x);
    if(a === 'pagar'){
      var l = ST.sinPagar.filter(function(i){ return !v || i.ganado.slice(0, 7) === v; }), c = suma(l);
      return conClave('¿Le has pagado ' + eur(c) + ' a Jorge?', plu(l.length, 'acto', 'actos') + (v ? ' de ' + mesNom(v) : '') + '. ' + detalle(l) + '.<br>Quedarán como pagados con fecha de hoy y no volverán a sumar.', 'Sí, marcar como pagado', 'SOLO MANU PUEDE MARCAR PAGOS', false, function(tk){ ocupar(true); llamar('apiBpPagar', [l.map(function(i){ return i.id; }), c, tk], function(r){ ocupar(false); poner(r); aviso('ok', eur(c) + ' marcados como pagados'); }, malClave); });
    }
    if(a === 'anularPago') return conClave('¿Anular este pago?', 'Sus actos volverán a salir como pendientes de pagar.', 'Anular pago', 'SOLO MANU PUEDE ANULAR PAGOS', true, function(tk){ ocupar(true); llamar('apiBpPagoAnular', [id, tk], function(r){ ocupar(false); delete VERPAGO[id]; poner(r); aviso('ok', 'Pago anulado'); }, malClave); });
    if(a === 'verPago'){ if(VERPAGO[id]){ delete VERPAGO[id]; return pintar(); } VERPAGO[id] = 1; pintar(); var todo = []; var sig = function(){ llamar('apiBpHistorial', [{ pago:id, desde:todo.length }], function(r){ todo = todo.concat(r.items); if(todo.length < r.total && r.items.length) return sig(); if(VERPAGO[id]){ VERPAGO[id] = todo; if(TAB === 'com') pintar(); } }, function(t){ delete VERPAGO[id]; aviso('err', t); pintar(); }); }; return sig(); }
  }
  function escribir(e){ if(e.target.id !== 'bpQ') return; H.q = e.target.value; clearTimeout(tBusca); tBusca = setTimeout(function(){ buscar(); }, 350); }

  /* ---------- montaje ---------- */
  var ICO = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><linearGradient id="a" x2="0" y2="1"><stop stop-color="#5aa9ff"/><stop offset="1" stop-color="#1b62d8"/></linearGradient><linearGradient id="b" x2="0" y2="1"><stop stop-color="#ff6b5e"/><stop offset="1" stop-color="#d3261c"/></linearGradient></defs><rect x="5" y="6" width="42" height="42" rx="11" fill="url(#a)"/><rect x="16" y="16" width="7" height="22" rx="2.5" fill="#fff"/><rect x="29" y="16" width="7" height="22" rx="2.5" fill="#fff"/><circle cx="45" cy="45" r="15" fill="url(#b)" stroke="#fff" stroke-width="3"/><path d="M39.5 39.5l11 11M50.5 39.5l-11 11" stroke="#fff" stroke-width="4" stroke-linecap="round"/></svg>');
  var CSS = `
  .nav .navBtn.navPro#navBajas::before{left:3%;top:8%;width:14.4%;height:80%;background:url("${ICO}") center/contain no-repeat!important;mix-blend-mode:normal}
  .nav .navBtn.navPro#navBajas>span:first-child{letter-spacing:.01em}
  #view-bajas,#bpModal{--bpV:#0f7a3c;--bpR:#b42318;--bpA:#1d4ed8;--bpM:#5b6472;--bpL:#e2e5ea;color:#161b22;font-family:var(--font,system-ui,sans-serif);font-size:14px;line-height:1.45}
  #view-bajas{padding-bottom:90px;max-width:1180px}
  #view-bajas *,#bpModal *{box-sizing:border-box}
  #view-bajas.bpOcu #bpCuerpo{opacity:.55;pointer-events:none}
  .bpTop{display:flex;align-items:center;gap:14px 22px;flex-wrap:wrap;margin:0 0 18px;position:sticky;top:0;z-index:20;background:var(--bg,#f6f7fb);padding:10px 0;box-shadow:0 8px 10px -10px rgba(15,20,28,.25)}
  .bpTop h2{margin:0;font-size:22px;letter-spacing:-.01em}
  .bpTopR{margin-left:auto;display:flex;gap:8px}
  .bpTabs{display:flex;gap:4px;flex-wrap:wrap}
  .bpTabs button{border:0;background:none;font:inherit;font-weight:700;color:var(--bpM);padding:8px 12px;border-radius:9px;cursor:pointer}
  .bpTabs button:hover{background:#eceef2}.bpTabs button.on{background:#161b22;color:#fff}
  .bpTabs em,.bpSec h3 em{font-style:normal;font-variant-numeric:tabular-nums;opacity:.75;margin-left:3px}
  .bpB{border:1px solid #cfd4dc;background:#fff;color:#161b22;font:inherit;font-size:13px;font-weight:700;padding:7px 12px;border-radius:9px;cursor:pointer;white-space:nowrap}
  .bpB:hover{border-color:#8d96a5;background:#f7f8fa}.bpB:focus-visible,.bpTabs button:focus-visible,.bpSeg button:focus-visible,.bpCop:focus-visible{outline:3px solid #8fb4ff;outline-offset:1px}
  .bpB.ok{background:var(--bpV);border-color:var(--bpV);color:#fff}.bpB.ok:hover{background:#0b6230}
  .bpB.pri{background:var(--bpA);border-color:var(--bpA);color:#fff}.bpB.pri:hover{background:#1a43b8}
  .bpB.rojo{color:var(--bpR)}.bpB.rojoF{background:var(--bpR);border-color:var(--bpR);color:#fff}.bpB.gr{font-size:15px;padding:11px 20px}.bpB:disabled{opacity:.5;cursor:default}
  .bpSec{margin:0 0 26px}.bpSec h3{margin:0 0 9px;font-size:15px}.sAtr h3{color:var(--bpR)}
  .bpSub{margin:-4px 0 10px;color:var(--bpM);font-size:13px;max-width:75ch}
  .bpCard{background:#fff;border:1px solid var(--bpL);border-radius:12px;margin-bottom:10px;overflow:hidden}
  .bpCard.atr{border-color:#efb4ae}.bpCard.atr .bpCli{background:#fef3f2}
  .bpCli{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;padding:10px 14px;background:#f6f7f9;border-bottom:1px solid var(--bpL)}
  .bpCliT{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.bpCliT b{font-size:15px;text-transform:capitalize}.bpCliS{color:var(--bpM);font-size:12.5px}.bpCliS span{margin-left:8px;white-space:nowrap}
  .bpFila{display:flex;align-items:center;gap:8px 12px;flex-wrap:wrap;padding:9px 14px}.bpFila+.bpFila{border-top:1px solid #eef0f3}
  .bpQue{display:flex;align-items:center;gap:6px 10px;flex-wrap:wrap;flex:1 1 320px;min-width:0}.bpQue>b{text-transform:capitalize}
  .bpBts{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-left:auto}
  .bpNota{order:3;flex:1 0 100%;font-size:13px;color:#4a3b00;background:#fff8df;border-radius:8px;padding:6px 10px}
  .bpLuego{padding:8px 14px;border-top:1px solid #eef0f3;color:var(--bpM);font-size:12.5px}
  .bpFila.buena{background:#e7f8ec;box-shadow:inset 4px 0 0 #16a34a}
  .bpBuena{font-style:normal;font-size:12px;font-weight:800;color:#0b6b2e;background:#c9f0d5;border-radius:6px;padding:2px 7px;white-space:nowrap}.bpBuenaT{color:#0b6b2e}
  .bpEst{font-size:12px;font-weight:800;white-space:nowrap;margin-left:6px}.bpEst.act{color:#0f7a3c}.bpEst.pau{color:#b42318}.bpEst.baj{color:#37404d}.bpEst.otr{color:#8a5200}
  .bpInf{border-top:1px solid #eef0f3}.bpInf summary{cursor:pointer;padding:9px 14px;font-weight:700;font-size:13px;color:#37404d;list-style:none;display:flex;align-items:center;gap:6px;flex-wrap:wrap}.bpInf summary::-webkit-details-marker{display:none}.bpInf summary:hover{background:#f6f7f9}
  .bpFl{display:inline-block;font-size:10px;color:var(--bpM);transition:transform .15s}.bpInf[open] .bpFl{transform:rotate(90deg)}.bpInf summary span{font-weight:500;color:var(--bpM);margin-left:4px}
  .bpInfL{padding:0 14px 10px}.bpInfR{display:grid;grid-template-columns:minmax(0,1.6fr) minmax(0,1fr) 80px 74px;gap:8px;align-items:center;padding:5px 8px;border-radius:7px;font-size:13px}.bpInfR+.bpInfR{border-top:1px solid #f1f2f5}
  .bpInfR.buena{background:#e7f8ec;box-shadow:inset 4px 0 0 #16a34a}.bpInfP{overflow-wrap:anywhere}.bpInfP i{font-style:normal;color:var(--bpM)}.bpInfD{color:var(--bpM);font-size:12px}.bpInfR .bpEst{margin:0}.bpInfR .bpChip{justify-self:start}
  .bpTitS{font-weight:600;font-size:12.5px;color:var(--bpM)}
  .bpCard.prox{background:#fafafa}.bpCard.prox .bpCli{background:#f3f3f4}
  .bpCard.prox .bpCli>div,.bpCard.prox .bpQue,.bpCard.prox .bpBts,.bpCard.prox .bpNota,.bpCard.prox .bpInf{filter:grayscale(1) blur(1.1px);opacity:.55;transition:filter .2s,opacity .2s}
  .bpCard.prox .bpInf[open]{filter:grayscale(1);opacity:.75}
  .bpChip{font-size:12px;font-weight:800;border-radius:6px;padding:3px 8px;white-space:nowrap}
  .bpChip.baja{background:#fde3e0;color:#8f1c13}.bpChip.pausa{background:#dfeaff;color:#1a3f9c}.bpChip.pausa2{background:#ebe2ff;color:#5426a3}.bpChip.hecho{background:#dcf3e4;color:#0b5c2c}
  .bpCop{border:0;background:none;font:inherit;color:inherit;padding:2px 4px;margin:0 -4px;border-radius:6px;cursor:copy;text-align:left;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
  .bpCop:hover{background:#e9edf5}.bpCop.num{font-weight:800;font-size:15px}.bpCop.fib{font-weight:700}.bpCop.doc{color:#37404d;font-size:13px}.bpCop.ok{background:#dcf3e4}.bpCop.ok::after{content:" copiado";font-weight:600;font-size:12px;color:#0b5c2c}
  .bpFib{min-width:0}.bpFib i{font-style:normal;color:var(--bpM);margin-right:4px}
  .bpAlta{font-size:13px;color:var(--bpM)}.bpAlta b{color:inherit}.bpOjo{font-size:13px;font-weight:700;color:#8f1c13;background:#fef1f0;border-radius:8px;padding:6px 10px}
  .bpTarde{color:var(--bpR);font-weight:700;font-size:12.5px}.bpCand{color:var(--bpM);font-size:12.5px}.bpPag{color:#0b5c2c;font-weight:800;font-size:12.5px}.bpEsp{color:#8a5200;font-weight:700;font-size:12.5px}
  .bpCarga{display:flex;flex-direction:column;align-items:center;gap:6px;padding:44px 20px;background:#fff;border:1px solid var(--bpL);border-radius:12px;color:var(--bpM);text-align:center}.bpCarga b{color:#161b22;font-size:16px}
  .bpBar{width:min(320px,80%);height:6px;border-radius:9px;background:#e6e9ef;overflow:hidden;margin-top:8px}.bpBar i{display:block;width:40%;height:100%;border-radius:9px;background:var(--bpA);animation:bpBar 1.1s ease-in-out infinite}
  @keyframes bpYa{0%,55%{opacity:1}75%,90%{opacity:.15}100%{opacity:1}}.bpInfR.ya .bpInfP{text-align:right;padding-right:14px}.bpFle{vertical-align:-2px;margin-right:8px}.bpChip.bpYa,.bpFle{animation:bpYa 1.1s ease-in-out infinite}
  @keyframes bpBar{0%{transform:translateX(-110%)}100%{transform:translateX(260%)}}
  @media(prefers-reduced-motion:reduce){.bpBar i{animation:none;width:100%;opacity:.5}}
  .bpVacio{display:flex;flex-direction:column;align-items:center;gap:6px;text-align:center;padding:44px 20px;background:#fff;border:1px dashed #cfd4dc;border-radius:12px;color:var(--bpM);margin-bottom:26px}.bpVacio b{color:#161b22;font-size:16px}
  .bpBus{display:flex;gap:10px;flex-wrap:wrap;margin-bottom:16px}
  #view-bajas #bpQ{flex:1 1 320px;min-width:0;font:inherit;font-size:16px;padding:11px 14px;border:1px solid #cfd4dc;border-radius:10px;background:#fff;color:#161b22}#view-bajas #bpQ:focus{outline:3px solid #cfe0ff;border-color:var(--bpA)}
  .bpSeg{display:inline-flex;align-items:center;gap:2px;background:#eceef2;border-radius:9px;padding:3px}.bpSeg>span{font-size:12px;color:var(--bpM);padding:0 6px 0 8px}
  .bpSeg button{border:0;background:none;font:inherit;font-size:13px;font-weight:700;color:#37404d;padding:6px 10px;border-radius:7px;cursor:pointer;white-space:nowrap}.bpSeg button:hover{background:#dfe3e9}.bpSeg button.on{background:#fff;box-shadow:0 1px 2px rgba(0,0,0,.18)}
  .bpSeg.ac{background:none;gap:6px;padding:0}.bpSeg.ac button{background:#fff;border:1px solid #c3c9d3;color:#161b22}.bpSeg.ac button:hover{border-color:#6b7482;background:#f3f5f8}
  .bpSeg.ac button.baja.on{background:#b42318;color:#fff}.bpSeg.ac button.pausa.on{background:#1d4ed8;color:#fff}.bpSeg.ac button.pausa2.on{background:#6431bd;color:#fff}
  .bpTabW{background:#fff;border:1px solid var(--bpL);border-radius:12px;overflow:auto}
  .bpTab{width:100%;min-width:0!important;border-collapse:collapse;font-size:13.5px}.bpTab th{position:static;text-align:left;font-size:12px;color:var(--bpM);background:#f6f7f9;padding:9px 12px;font-weight:700;border-bottom:1px solid var(--bpL)}.bpTab td{padding:9px 12px;border-top:1px solid #eef0f3;vertical-align:top;text-align:left;white-space:normal}
  .bpTab .d{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}.bpTab small{display:block;color:var(--bpM);font-size:12px}.bpTab td[data-t="Cliente"]{text-transform:capitalize}
  .bpMas{text-align:center;padding:14px}
  .bpTot{display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap;background:#fff;border:1px solid var(--bpL);border-radius:14px;padding:20px 22px;margin-bottom:14px}.bpTot div{display:flex;flex-direction:column}.bpTot span{color:var(--bpM);font-weight:600}.bpTot strong{font-size:36px;line-height:1.15;letter-spacing:-.02em;font-variant-numeric:tabular-nums}.bpTot small{color:var(--bpM);font-size:13px}
  .bpRout{margin:0 0 22px;color:#8a5200}.bpMes::first-letter{text-transform:uppercase}.bpDet{flex:1 0 100%}
  #bpModal{position:fixed;inset:0;z-index:2147482500;background:rgba(15,20,28,.5);display:flex;align-items:center;justify-content:center;padding:16px}
  .bpM{background:#fff;border-radius:16px;width:min(460px,100%);max-height:calc(100dvh - 32px);overflow:auto;padding:20px 22px;box-shadow:0 24px 60px rgba(0,0,0,.3)}
  .bpM h3{margin:0 0 6px;font-size:18px}.bpM p{margin:0 0 12px;color:#37404d}
  .bpM.gr{width:min(1080px,100%);display:flex;flex-direction:column;overflow:hidden}.bpMS{overflow:auto;margin:0 -22px;padding:0 22px;flex:1;min-height:0}
  .bpMH{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:12px}.bpMH h3{margin:0}.bpMH label{font-weight:600;font-size:13px}
  #bpModal input,#bpModal select,#bpModal textarea{font:inherit;color:#161b22;background:#fff;border:1px solid #cfd4dc;border-radius:8px;padding:7px 10px;height:auto;min-width:0}#bpModal textarea{width:100%;resize:vertical}#bpModal input:focus,#bpModal select:focus,#bpModal textarea:focus{outline:3px solid #cfe0ff;border-color:var(--bpA)}
  .bpForm{display:grid;gap:10px}.bpForm label{display:grid;gap:4px;font-size:13px;font-weight:600}
  .bpErr{color:var(--bpR);font-weight:600;font-size:13px;padding-top:8px}.bpErr:empty{display:none}
  .bpMB{display:flex;justify-content:flex-end;gap:8px;padding-top:14px}
  .bpPL.mal{background:#fef1f0;box-shadow:inset 4px 0 0 #b42318}.bpMal{grid-column:1/-1;font-size:13px;font-weight:700;color:#8f1c13}
  .bpMalT{background:#b42318;color:#fff;font-weight:700;border-radius:10px;padding:10px 14px;margin-bottom:12px}
  .bpPL{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,340px)}.bpPL.si{background:#f5f9ff}.bpPL.cli{background:#e7f8ec;box-shadow:inset 4px 0 0 #16a34a}.bpPL.cli.si{background:#dff3e6}
  .bpPP{min-width:0;overflow-wrap:anywhere}.bpPP b{font-variant-numeric:tabular-nums;margin-right:8px}.bpPP small{display:block;color:var(--bpM);font-size:12px}.bpPP small.pv{color:#8a5200;font-weight:600}
  .bpPD{display:flex;gap:6px}.bpPD input[type=text]{flex:1}
  #bpAviso{position:fixed;left:50%;bottom:calc(24px + env(safe-area-inset-bottom));transform:translate(-50%,20px);z-index:2147483200;background:#161b22;color:#fff;padding:11px 16px;border-radius:11px;font:600 14px/1.35 system-ui,sans-serif;opacity:0;pointer-events:none;transition:.2s;max-width:calc(100vw - 32px)}#bpAviso.on{opacity:1;transform:translate(-50%,0)}#bpAviso.err{background:#b42318}
  #bpMov{position:fixed;inset:0;z-index:2147482100;background:#f6f7fb;overflow:auto;padding:calc(12px + env(safe-area-inset-top)) 14px 24px;display:none}#bpMov.on{display:block}#bpMov .bpVolver{margin-bottom:12px}
  #bpMovB{position:relative}#bpMovN{position:absolute;top:-6px;right:-6px;min-width:18px;padding:0 4px;border-radius:9px;background:#dc2626;color:#fff;font:800 11px/18px system-ui}
  @media(max-width:760px){
    .bpTop{gap:10px}.bpTop h2{font-size:20px;flex:1 0 100%}.bpTabs{order:3;flex:1 0 100%}.bpTabs button{flex:1;padding:9px 6px}.bpTopR{margin:0;flex:1}.bpTopR .bpB{flex:1}
    .bpB{min-height:42px}.bpFila .bpBts{margin:0;flex:1 0 100%}.bpFila .bpBts .ok{flex:1}.bpFila .bpBts>.bpChip{flex:1 0 100%;box-sizing:border-box;text-align:center}
    .bpPL{grid-template-columns:minmax(0,1fr)}.bpPL .bpSeg{display:flex}.bpPL .bpSeg button{flex:1;min-height:38px}.bpPD input{min-height:40px}
    .bpTab thead{display:none}.bpTab,.bpTab tbody{display:block}.bpTab tr{display:block;padding:9px 12px;border-top:1px solid var(--bpL)}.bpTab tr:first-child{border-top:0}.bpTab td{display:flex;flex-wrap:wrap;gap:2px 10px;border:0;padding:2px 0}.bpTab td:empty{display:none}.bpTab td::before{content:attr(data-t);flex:0 0 82px;color:var(--bpM);font-size:12px;text-transform:none}.bpTab td small{flex:1 0 100%;padding-left:92px}.bpTab .d{text-align:left}
    .bpInfR{grid-template-columns:minmax(0,1fr) auto;row-gap:2px}.bpInfD{grid-column:1}
    .bpTot{flex-direction:column;align-items:stretch}.bpM{padding:18px 16px}.bpMS{margin:0 -16px;padding:0 16px}
  }
  .bpCia{display:inline-block;font-size:11px;font-weight:800;letter-spacing:.3px;border-radius:999px;padding:3px 10px;line-height:1.2;white-space:nowrap}.bpOtraP{color:var(--bpM);font-style:italic;font-size:13px}.bpTipoB{display:grid;gap:6px;justify-items:start;font-size:13px;font-weight:600}.bpTipoB button{min-width:92px;min-height:40px}.bpTipoB small{font-weight:400;color:var(--bpM)}.bpFOtra textarea{width:100%;box-sizing:border-box}
  .bpDer{margin-left:auto;min-width:0;display:flex;flex-direction:column;align-items:flex-end;gap:6px;text-align:right}.bpDerP{display:flex;align-items:center;justify-content:flex-end;gap:6px 10px;flex-wrap:wrap}.bpDer .bpNota{flex:none;max-width:100%;box-sizing:border-box;overflow-wrap:anywhere}
  #bpTip{position:fixed;z-index:2147482400;max-width:min(340px,calc(100vw - 16px));max-height:50vh;overflow:hidden;box-sizing:border-box;padding:9px 12px;border-radius:10px;background:#fef9c3;border:1px solid #e0b400;color:#3d2f00;font:600 13px/1.45 var(--font,system-ui,sans-serif);white-space:pre-wrap;overflow-wrap:anywhere;box-shadow:0 10px 26px rgba(15,20,28,.22);pointer-events:none}.bpApH{white-space:pre-wrap}
  #view-bajas .bpNt.con{background:#fde047;border-color:#e0b400;color:#3d2f00}#view-bajas .bpNt.con:hover{background:#facc15}
  .bpNCab{display:flex;justify-content:space-between;align-items:flex-start;gap:12px}.bpNCab h3{margin:0 0 4px}.bpNCab p{margin:0 0 12px}
  .bpNX{flex:none;width:40px;height:40px;margin:-6px -6px 0 0;border:0;border-radius:10px;background:#f1f2f5;color:#37404d;font-size:17px;cursor:pointer}.bpNX:hover{background:#e3e5ea}
  .bpNotaM textarea{width:100%;box-sizing:border-box;resize:vertical;min-height:150px;font-size:15px;line-height:1.5}
  .bpNEst{min-height:20px;margin-top:8px;font-size:12.5px;font-weight:700;color:var(--bpM)}.bpNEst.ok{color:#0f7a3c}.bpNEst.ok::before{content:'✓ '}.bpNEst.mal{color:#8a5200}
  .bpCliB{display:flex;align-items:center;gap:8px;margin-left:auto}
  @media(min-width:761px){.bpFila>.bpQue>.bpChip:first-child,.bpBts>.bpChip{min-width:112px;box-sizing:border-box;text-align:center}.bpBts>.bpChip{margin-right:6px}}
  @media(prefers-reduced-motion:reduce){#bpAviso{transition:none}}`;

  function crearVista(){
    if(vista()) return vista();
    var f = D.getElementById('view-fichar'); if(!f || !f.parentNode) return null;
    var v = D.createElement('div'); v.id = 'view-bajas'; v.className = 'hidden';
    v.addEventListener('click', clic); v.addEventListener('input', escribir);
    v.addEventListener('toggle', function(e){ var d = e.target; if(d && d.classList && d.classList.contains('bpInf')){ if(d.open) ABIERTOS[d.dataset.k] = 1; else delete ABIERTOS[d.dataset.k]; } }, true);
    f.parentNode.insertBefore(v, f); return v;
  }
  function abrir(){ ABIERTOS = {}; CARGANDO = true; pintar(); cargar(); }
  function montar(){
    if(window.PF_SUB){ clearInterval(tM); return; }
    if(!token()) return;                       // hasta que no hay sesión del panel principal no se pinta nada
    var nav = D.querySelector('.sidebar .nav'); if(!nav || !crearVista() || typeof goView !== 'function') return;
    clearInterval(tM);
    var st = D.createElement('style'); st.id = 'bpCss'; st.textContent = CSS; D.head.appendChild(st);
    var b = D.createElement('div'); b.className = 'navBtn navPro'; b.id = 'navBajas'; b.dataset.view = 'bajas';
    b.innerHTML = '<span>BAJAS Y PAUSAS</span><span class="pill" id="pillBajas"></span>';
    b.addEventListener('click', function(){ goView('bajas'); });
    var ref = nav.querySelector('.navBtn[data-view="contratos"]'); nav.insertBefore(b, ref ? ref.nextSibling : null);
    var antes = goView;
    goView = function(n){ if(n === 'bajas' && window.PF_SUB) return; antes.apply(this, arguments); var v = vista(); if(v) v.classList.toggle('hidden', n !== 'bajas'); if(n === 'bajas') abrir(); };
    D.addEventListener('keydown', function(e){ if(e.key === 'Escape' && D.getElementById('bpModal') && !PEG) cerrar(); });
    // no se descarga nada al entrar en el panel: solo cuando alguien abre la sección (y mientras está abierta)
    setInterval(function(){ if(visible() && !OCUPADO && !D.getElementById('bpModal') && D.visibilityState === 'visible' && TAB !== 'hist') cargar(true); }, 30000);
    var nm = 0, tm = setInterval(function(){ if(montarMovil() || ++nm > 60) clearInterval(tm); }, 1000);
  }
  // formato móvil: botón en la cabecera que abre la sección a pantalla completa
  function montarMovil(){
    var h = D.querySelector('#pfm header .fila1'); if(!h) return false; if(D.getElementById('bpMovB')) return true;
    var b = D.createElement('button'); b.className = 'ib'; b.id = 'bpMovB'; b.title = 'Bajas y pausas'; b.setAttribute('aria-label', 'Bajas y pausas');
    b.innerHTML = '<img alt="" width="24" height="24" src="' + ICO + '"><span id="bpMovN" style="display:none"></span>';
    var o = D.createElement('div'); o.id = 'bpMov'; o.innerHTML = '<button class="bpB bpVolver" style="font:700 14px system-ui">Volver</button>'; D.body.appendChild(o);
    o.firstChild.onclick = function(){ o.classList.remove('on'); };
    b.onclick = function(){ var v = vista(); o.appendChild(v); v.classList.remove('hidden'); o.classList.add('on'); abrir(); };
    h.insertBefore(b, D.getElementById('pfmRef')); pill(); return true;
  }
  var tM = setInterval(montar, 700); montar();
  window.PFBajas = { leerInforme:leerInforme, leerNota:leerNota };
})();
