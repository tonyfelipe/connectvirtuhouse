(function () {
  var API = 'https://script.google.com/macros/s/AKfycbxKTCLCy-Je5csfIuh8M5VBtXwMUfrCBje4qCCC9G_X2Le7lzxINnM5HPgapoJzpV-7/exec';

  var $ = function (id) { return document.getElementById(id); };
  var modal = $('cx-modal');
  var views = { login: $('cx-login'), cad: $('cx-cad'), painel: $('cx-painel') };

  function show(nome) {
    Object.keys(views).forEach(function (k) { views[k].hidden = (k !== nome); });
  }
  function msg(el, texto, tipo) {
    el.textContent = texto;
    el.className = 'cad-feedback' + (tipo ? ' is-' + tipo : '');
  }
  function guardar(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function ler(k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } }
  function apagar() {
    try { ['cx_token', 'cx_nome', 'cx_end'].forEach(function (k) { localStorage.removeItem(k); }); } catch (e) {}
  }
  function digits(s) { return String(s || '').replace(/\D/g, ''); }

  function api(corpo) {
    return fetch(API, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(corpo)
    }).then(function (r) { return r.text(); }).then(function (t) {
      try { return JSON.parse(t); }
      catch (e) { console.error('Resposta inesperada:', t.slice(0, 300)); throw new Error('RESPOSTA_INVALIDA'); }
    });
  }
  function erroDeRede(el, err) {
    if (err && err.message === 'RESPOSTA_INVALIDA')
      msg(el, 'O servidor respondeu algo inesperado. Confira se a URL do script está correta e publicada.', 'error');
    else msg(el, 'Falha de conexão. Tente novamente.', 'error');
  }

  /* ---- CEP: máscara e preenchimento automático ---- */
  function autoCep(p) {
    p.cep.addEventListener('input', function () {
      var n = digits(this.value).slice(0, 8);
      this.value = n.length > 5 ? n.slice(0, 5) + '-' + n.slice(5) : n;
    });
    p.cep.addEventListener('blur', function () {
      var n = digits(p.cep.value);
      if (n.length !== 8) return;
      fetch('https://viacep.com.br/ws/' + n + '/json/').then(function (r) { return r.json(); }).then(function (j) {
        if (!j || j.erro) return;
        if (j.logradouro) p.rua.value = j.logradouro;
        if (j.bairro) p.bairro.value = j.bairro;
        if (j.localidade) p.cidade.value = j.localidade;
        if (j.uf) p.uf.value = j.uf;
      }).catch(function () {});
    });
  }
  autoCep({ cep: $('cx-c-cep'), rua: $('cx-c-rua'), bairro: $('cx-c-bairro'), cidade: $('cx-c-cidade'), uf: $('cx-c-uf') });
  autoCep({ cep: $('cx-p-cep'), rua: $('cx-p-rua'), bairro: $('cx-p-bairro'), cidade: $('cx-p-cidade'), uf: $('cx-p-uf') });

  /* ---- abrir / fechar ---- */
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-role="comercio"]');
    if (!b) return;
    e.stopPropagation();
    e.preventDefault();
    modal.showModal();
    if (ler('cx_token')) entrarPainel(); else show('login');
  }, true);

  $('cx-close').addEventListener('click', function () { modal.close(); });
  $('cx-go-cad').addEventListener('click', function () { show('cad'); });
  $('cx-go-login').addEventListener('click', function () { show('login'); });

  function entrarPainel() {
    $('cx-nome').textContent = ler('cx_nome');
    $('cx-p-coleta').value = ler('cx_end');
    $('cx-pagar').hidden = true;
    msg($('cx-p-msg'), '');
    show('painel');
    carregarPedidos();
  }
  function sessaoExpirou() {
    apagar();
    msg($('cx-l-msg'), 'Sessão expirada. Entre novamente.', 'error');
    show('login');
  }

  /* ---- LOGIN ---- */
  $('cx-login-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var m = $('cx-l-msg');
    var id = $('cx-l-id').value.trim(), senha = $('cx-l-pass').value;
    if (!id || !senha) return msg(m, 'Preencha telefone/e-mail e senha.', 'error');
    msg(m, 'Entrando... pode levar alguns segundos.');
    api({ acao: 'login', identificador: id, senha: senha }).then(function (r) {
      if (!r.ok) return msg(m, r.erro || 'Não foi possível entrar.', 'error');
      if (!r.token) return msg(m, 'Resposta incompleta do servidor. Confira a versão publicada do script.', 'error');
      guardar('cx_token', r.token); guardar('cx_nome', r.nome_loja); guardar('cx_end', r.endereco || '');
      $('cx-l-pass').value = '';
      entrarPainel();
    }).catch(function (err) { erroDeRede(m, err); });
  });

  /* ---- CADASTRO ---- */
  $('cx-cad-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var m = $('cx-c-msg');
    var d = {
      acao: 'cadastro',
      nome_loja: $('cx-c-loja').value.trim(),
      responsavel: $('cx-c-resp').value.trim(),
      telefone: $('cx-c-tel').value.trim(),
      email: $('cx-c-email').value.trim(),
      cpf_cnpj: $('cx-c-doc').value.trim(),
      cep: $('cx-c-cep').value.trim(),
      rua: $('cx-c-rua').value.trim(),
      numero: $('cx-c-num').value.trim(),
      complemento: $('cx-c-compl').value.trim(),
      bairro: $('cx-c-bairro').value.trim(),
      cidade: $('cx-c-cidade').value.trim(),
      uf: $('cx-c-uf').value.trim(),
      senha: $('cx-c-pass').value,
      website: $('cx-c-hp').value,
      aceite_lgpd: $('cx-c-lgpd').checked
    };
    if (!d.nome_loja || !d.responsavel || !d.telefone || !d.email || !d.cep || !d.rua ||
        !d.numero || !d.bairro || !d.cidade || !d.uf || !d.senha)
      return msg(m, 'Preencha todos os campos obrigatórios.', 'error');
    if (digits(d.cep).length !== 8) return msg(m, 'CEP inválido. Use 8 números.', 'error');
    if (d.senha.length < 8) return msg(m, 'A senha precisa ter no mínimo 8 caracteres.', 'error');
    if (!d.aceite_lgpd) return msg(m, 'Marque a caixa de aceite para continuar.', 'error');
    msg(m, 'Enviando... pode levar alguns segundos.');
    api(d).then(function (r) {
      if (!r.ok) return msg(m, r.erro || 'Não foi possível cadastrar.', 'error');
      if (!r.id) return msg(m, 'O cadastro não foi gravado. Atualize a página (Ctrl+F5) e tente de novo.', 'error');
      $('cx-cad-form').reset();
      msg(m, 'Cadastro recebido! Assim que for aprovado, você já pode entrar.', 'ok');
    }).catch(function (err) { erroDeRede(m, err); });
  });

  /* ---- PEDIDO ---- */
  $('cx-ped-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var m = $('cx-p-msg'), btn = $('cx-p-btn');
    var d = {
      acao: 'pedido',
      token: ler('cx_token'),
      coleta: $('cx-p-coleta').value.trim() || ler('cx_end'),
      dest_nome: $('cx-p-nome').value.trim(),
      dest_telefone: $('cx-p-tel').value.trim(),
      dest_cep: $('cx-p-cep').value.trim(),
      dest_rua: $('cx-p-rua').value.trim(),
      dest_numero: $('cx-p-num').value.trim(),
      dest_complemento: $('cx-p-compl').value.trim(),
      dest_bairro: $('cx-p-bairro').value.trim(),
      dest_cidade: $('cx-p-cidade').value.trim(),
      dest_uf: $('cx-p-uf').value.trim(),
      dest_referencia: $('cx-p-ref').value.trim(),
      descricao: $('cx-p-desc').value.trim(),
      observacoes: $('cx-p-obs').value.trim()
    };
    if (!d.dest_nome || !d.dest_cep || !d.dest_rua || !d.dest_numero || !d.dest_bairro || !d.dest_cidade || !d.dest_uf)
      return msg(m, 'Preencha nome, CEP, rua, número, bairro, cidade e UF da entrega.', 'error');
    if (digits(d.dest_cep).length !== 8) return msg(m, 'CEP inválido. Use 8 números.', 'error');

    btn.disabled = true;
    msg(m, 'Registrando pedido...');
    api(d).then(function (r) {
      if (r.sessao === false) return sessaoExpirou();
      if (!r.ok) return msg(m, r.erro || 'Não foi possível registrar.', 'error');
      if (!r.id) return msg(m, 'O pedido não foi gravado. Tente de novo.', 'error');
      if (r.link && /^https:\/\//.test(r.link)) {
        $('cx-pagar').href = r.link;
        $('cx-pagar').hidden = false;
        msg(m, 'Pedido #' + r.id + ' registrado! Toque em "Pagar agora" para liberar a entrega.', 'ok');
      } else {
        msg(m, 'Pedido #' + r.id + ' registrado! Gere o link de pagamento na lista abaixo.', 'ok');
      }
      ['cx-p-nome', 'cx-p-tel', 'cx-p-cep', 'cx-p-rua', 'cx-p-num', 'cx-p-compl', 'cx-p-bairro',
       'cx-p-cidade', 'cx-p-uf', 'cx-p-ref', 'cx-p-desc', 'cx-p-obs'].forEach(function (id) { $(id).value = ''; });
      carregarPedidos();
    }).catch(function (err) { erroDeRede(m, err); })
      .then(function () { btn.disabled = false; });
  });

  /* ---- HISTÓRICO ---- */
  function mini(texto, classe, fn) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'mini-btn' + (classe ? ' ' + classe : '');
    b.textContent = texto; b.addEventListener('click', fn);
    return b;
  }
  function itemPedido(p) {
    var li = document.createElement('li');
    var a = document.createElement('strong');
    a.textContent = '#' + p.id + ' · ' + p.status + (p.data ? ' · ' + p.data : '');
    var b = document.createElement('span');
    b.textContent = p.dest_nome + ' · ' + p.rua + ', ' + p.numero + ' · ' + p.bairro + ', ' + p.cidade + '/' + p.uf;
    li.appendChild(a); li.appendChild(document.createElement('br')); li.appendChild(b);
    li.appendChild(document.createElement('br'));

    if (p.status === 'AGUARDANDO_PAGAMENTO') {
      if (p.link && /^https:\/\//.test(p.link)) {
        var l = document.createElement('a');
        l.className = 'mini-btn ok'; l.href = p.link; l.target = '_blank'; l.rel = 'noopener';
        l.textContent = 'Pagar agora';
        li.appendChild(l);
      } else {
        li.appendChild(mini('Gerar link de pagamento', 'ok', function () {
          api({ acao: 'gerar_link', token: ler('cx_token'), id: p.id }).then(function (r) {
            if (r.sessao === false) return sessaoExpirou();
            if (!r.ok) return msg($('cx-p-msg'), r.erro || 'Não foi possível gerar o link.', 'error');
            carregarPedidos();
          }).catch(function (err) { erroDeRede($('cx-p-msg'), err); });
        }));
      }
      li.appendChild(mini('Já paguei', '', function () {
        msg($('cx-p-msg'), 'Conferindo o pagamento...');
        api({ acao: 'status_pedido', id: p.id }).then(function (r) {
          msg($('cx-p-msg'), r.status === 'PAGO' ? 'Pagamento confirmado!' : 'Ainda não confirmado. O Pix pode levar alguns instantes.', r.status === 'PAGO' ? 'ok' : '');
          carregarPedidos();
        }).catch(function (err) { erroDeRede($('cx-p-msg'), err); });
      }));
    } else {
      li.appendChild(mini('Imprimir etiqueta', '', function () { imprimirEtiqueta(p); }));
    }
    return li;
  }
  function carregarPedidos() {
    var ul = $('cx-lista');
    ul.textContent = '';
    api({ acao: 'meus_pedidos', token: ler('cx_token') }).then(function (r) {
      if (r.sessao === false) return sessaoExpirou();
      var lista = r.pedidos || [];
      if (!lista.length) {
        var li0 = document.createElement('li');
        li0.textContent = 'Nenhum pedido ainda.';
        ul.appendChild(li0);
        return;
      }
      lista.forEach(function (p) { ul.appendChild(itemPedido(p)); });
    }).catch(function () {});
  }

  /* ---- ETIQUETA (10 x 15 cm) ---- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function imprimirEtiqueta(p) {
    var w = window.open('', '_blank', 'width=480,height=680');
    if (!w) { alert('Libere os pop-ups do navegador para imprimir a etiqueta.'); return; }
    var html =
      '<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8"><title>Etiqueta ' + esc(p.id) + '</title>' +
      '<style>@page{size:100mm 150mm;margin:4mm}body{font-family:Arial,sans-serif;margin:0;color:#000}' +
      '.e{border:2px solid #000;padding:10px}.l{font-size:10px;text-transform:uppercase;margin:10px 0 2px;color:#333}' +
      '.g{font-size:20px;font-weight:bold}.m{font-size:15px}.c{font-size:28px;font-weight:bold;letter-spacing:1px}' +
      'hr{border:0;border-top:1px dashed #000;margin:10px 0}.p{font-size:12px}</style></head><body><div class="e">' +
      '<div class="l">Remetente</div><div class="m"><b>' + esc(p.loja) + '</b><br>' + esc(p.coleta) + '</div><hr>' +
      '<div class="l">Destinatário</div><div class="g">' + esc(p.dest_nome) + '</div>' +
      (p.dest_tel ? '<div class="m">Tel: ' + esc(p.dest_tel) + '</div>' : '') +
      '<div class="m" style="margin-top:6px">' + esc(p.rua) + ', ' + esc(p.numero) +
      (p.compl ? ' - ' + esc(p.compl) : '') + '<br>' + esc(p.bairro) + '<br>' + esc(p.cidade) + '/' + esc(p.uf) + '</div>' +
      '<div class="c" style="margin-top:8px">CEP ' + esc(p.cep) + '</div>' +
      (p.ref ? '<div class="l">Referência</div><div class="m">' + esc(p.ref) + '</div>' : '') +
      (p.desc ? '<div class="l">Conteúdo</div><div class="m">' + esc(p.desc) + '</div>' : '') +
      (p.obs ? '<div class="l">Obs.</div><div class="m">' + esc(p.obs) + '</div>' : '') +
      '<hr><div class="p">Pedido <b>#' + esc(p.id) + '</b> · connect&gt;_ virtuhouse</div></div></body></html>';
    w.document.open(); w.document.write(html); w.document.close();
    w.focus();
    setTimeout(function () { w.print(); }, 400);
  }

  /* ---- SAIR ---- */
  $('cx-sair').addEventListener('click', function () {
    var t = ler('cx_token');
    apagar();
    if (t) api({ acao: 'sair', token: t }).catch(function () {});
    show('login');
  });
})();
