
const API_URL =
"https://script.google.com/macros/s/AKfycbx-IRP47APCuW_EqVtYIxUjwJ1toJhz_lBLjldxQmpAzdDXH9oetwailI2Si5MJV8LeUg/exec";
/****************************************************
 * MENALMEI DELIVERY - INTERFACE
 ****************************************************/

let TOKEN = localStorage.getItem('menalmei_token') || '';
let USUARIO = null;
let ENTREGADORES = [];
let intervaloAtualizacao = null;
let TODOS_ENTREGADORES = [];
let categoriaEntregaAtiva = 'aguardando';

window.assinaturaMinhaRota = null;
window.verificacaoMinhaRotaEmAndamento = false;
window.ultimaVerificacaoMinhaRota = 0;

const $ = id => document.getElementById(id);



async function chamarServidor(funcao, ...args) {
  let resposta;

  try {
    resposta = await fetch(API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "text/plain;charset=utf-8"
      },
      body: JSON.stringify({
        acao: funcao,
        args: args
      })
    });

  } catch (erro) {
    console.error("Erro na comunicação:", erro);
    throw new Error("Falha de conexão com o servidor. Verifique sua internet.");
  }

  let dados;

  try {
    dados = await resposta.json();

  } catch (erro) {
    console.error("Resposta inválida:", erro);
    throw new Error("O servidor retornou uma resposta inválida.");
  }

  if (!dados.sucesso) {
    throw new Error(dados.erro || "Erro ao executar operação.");
  }

  return dados.resultado;
}



function moeda(valor) {
  return Number(valor || 0).toLocaleString('pt-BR',{
    style:'currency',
    currency:'BRL'
  });
}

function escapar(valor) {
  return String(valor ?? '').replace(/[&<>"']/g,c=>({
    '&':'&amp;',
    '<':'&lt;',
    '>':'&gt;',
    '"':'&quot;',
    "'":'&#39;'
  }[c]));
}

function aviso(mensagem) {
  alert(mensagem);
}

/* ==========================================
   LOGIN
========================================== */

function criarTelaLogin() {
  document.body.insertAdjacentHTML('afterbegin',`
    <div id="loginScreen">
      <div class="login-card">
        <div class="login-logo">
          MENALMEI <span>DELIVERY</span>
        </div>
        <p>Central de logística</p>

        <form id="loginForm">
          <label>Usuário</label>
          <input id="loginUsuario" autocomplete="username"
                 required placeholder="Seu usuário">

          <label>Senha</label>
          <input id="loginSenha" type="password"
                 autocomplete="current-password"
                 required placeholder="Sua senha">

          <button id="loginButton" type="submit">
            Entrar no sistema
          </button>

          <div id="loginErro"></div>
        </form>
      </div>
    </div>
    <style>
      #loginScreen{
        position:fixed;inset:0;z-index:9999;
        background:#302820;display:flex;
        justify-content:center;align-items:center;
        padding:20px;font-family:Arial,sans-serif
      }
      .login-card{
        background:white;border-radius:18px;
        padding:30px;width:100%;max-width:380px;
        box-shadow:0 15px 50px #0003
      }
      .login-logo{font-size:23px;font-weight:900;color:#302820}
      .login-logo span{color:#765087}
      .login-card p{color:#887f78;margin-bottom:25px}
      .login-card label{
        display:block;font-size:12px;
        font-weight:bold;margin:15px 0 7px
      }
      .login-card input{
        width:100%;padding:13px;
        border:1px solid #eae5df;border-radius:9px
      }
      .login-card button{
        width:100%;margin-top:22px;
        padding:14px;background:#765087;
        color:white;border:0;border-radius:9px;
        font-weight:bold;cursor:pointer
      }
      #loginErro{color:#b33;font-size:12px;margin-top:12px}
    </style>
  `);

  $('loginForm').addEventListener('submit',fazerLogin);
  controlarTela(false);
}


function controlarTela(logado) {
  document.querySelectorAll('header,main,footer')
    .forEach(el => {
      el.style.display = logado ? '' : 'none';
    });

  const telaLogin = $('loginScreen');

  if (telaLogin) {
    telaLogin.style.display = logado ? 'none' : 'flex';
  }
}


async function fazerLogin(evento) {
  evento.preventDefault();

  const botao = $('loginButton');
  const erro = $('loginErro');

  botao.disabled = true;
  botao.textContent = 'Verificando...';
  erro.textContent = '';

  try {
    const resultado = await chamarServidor(
      'apiLogin',
      $('loginUsuario').value,
      $('loginSenha').value
    );

    TOKEN = resultado.token;
    USUARIO = resultado.usuario;

    localStorage.setItem('menalmei_token',TOKEN);

    controlarTela(true);
    prepararPainel();
  } catch(e) {
    erro.textContent = e.message;
  } finally {
    botao.disabled = false;
    botao.textContent = 'Entrar no sistema';
  }
}


async function sair() {
  try {
    await chamarServidor('apiSair',TOKEN);
  } catch(e) {}

  TOKEN = '';
  USUARIO = null;

  localStorage.removeItem('menalmei_token');
  location.reload();
}


/* ==========================================
   INICIALIZAÇÃO DA INTERFACE
========================================== */

async function prepararPainel() {

  registrarTokenFCMAndroid();
  iniciarNeveNatal();

    const areaUsuario = $('userArea');

  if (areaUsuario) {
    areaUsuario.innerHTML = `
      <div class="user-info">
        <span class="user-name">${escapar(USUARIO.nome)}</span>
        <span class="user-role">
          ${USUARIO.perfil === 'admin' ? 'Administrador' : 'Entregador'}
        </span>
      </div>

      <button id="logoutButton" class="logout-button" onclick="sair()">
        Sair
      </button>
    `;
  }

  const admin = USUARIO.perfil === 'admin';

  document.querySelectorAll('.navigation button')
  .forEach((botao,i)=>{
    if (!admin && i===2) botao.style.display='none';
  });

document.querySelectorAll('.admin-only')
  .forEach(botao => {
    botao.style.display = admin ? '' : 'none';
  });

document.querySelectorAll('.courier-only')
  .forEach(botao => {
    botao.style.display = admin ? 'none' : '';
  });

  if (!admin) {
    document.querySelectorAll('.navigation button')[1]
      .textContent = 'Minhas entregas';

    document.querySelector('.welcome h1').textContent =
      'Minhas entregas';
  }

  $('currentDate').textContent =
    new Date().toLocaleDateString('pt-BR');

  $('dataSemana').value =
    new Date().toLocaleDateString('en-CA');

  $('deliveryForm').addEventListener('submit',salvarEntrega);

  $('veiculo').addEventListener('change',calcularTaxa);

$('alterarSenhaForm').addEventListener(
  'submit',
  alterarMinhaSenha
);

$('redefinirSenhaForm').addEventListener(
  'submit',
  redefinirSenhaEntregador
);

$('courierForm').addEventListener(
  'submit',
  salvarNovoEntregador
);

  if (!admin) {
    $('entregas').querySelector('.panel').style.display='none';
  }

  await carregarEntregadores();
  await atualizarPainel();

  iniciarAtualizacaoAutomatica();
}

async function carregarEntregadores() {
  try {
    ENTREGADORES = await chamarServidor(
      'apiListarEntregadores',TOKEN
    );

    $('entregador').innerHTML = ENTREGADORES.map(e=>
      `<option value="${escapar(e.id)}">${escapar(e.nome)}</option>`
    ).join('');

  } catch(e) {
    aviso(e.message);
  }
}

function calcularTaxa() {
  $('taxa').value =
    $('veiculo').value === 'Bicicleta' ? '6' : '7';
}

/* ==========================================
   NAVEGAÇÃO
========================================== */


async function abrirAba(nome,botao) {

  document.querySelectorAll('.tab-content')
    .forEach(el=>el.classList.add('hidden'));

  $(nome).classList.remove('hidden');

  document.querySelectorAll('.nav-button')
    .forEach(el=>el.classList.remove('active'));

  document.querySelectorAll('.mobile-nav-button')
    .forEach(el=>el.classList.remove('active'));

  if (botao) {
    botao.classList.add('active');
  }

  const botaoMobile = document.querySelector(
    `.mobile-nav-button[data-aba="${nome}"]`
  );

  if (botaoMobile) {
    botaoMobile.classList.add('active');
  }

  const menuMais = $('menuMaisMobile');

  if (menuMais) {
    menuMais.classList.add('hidden');
  }

  if (nome==='inicio') atualizarPainel();
  if (nome === 'entregas') {
  await carregarEntregadores();
  await carregarEntregas();
  }

if (nome === 'minhaRota') {

  if (USUARIO.perfil !== 'courier') return;

  await carregarMinhaRota();

}

if (nome === 'rastreamento') {

  if (USUARIO.perfil !== 'admin') return;

  setTimeout(async () => {

    inicializarMapaEntregadores();

    if (window.mapaLeaflet) {
      window.mapaLeaflet.invalidateSize();
      await atualizarMapaEntregadores();
    }

  }, 150);
}
  if (nome==='fechamento') carregarFechamento();
  if (nome==='gerenciar') carregarGerenciamento();
  if (nome==='configuracoes') carregarConfiguracoes();
}


/* ==========================================
   CADASTRO DE ENTREGA
========================================== */

async function salvarEntrega(evento) {
  evento.preventDefault();

  if (USUARIO.perfil!=='admin') return;

  const botao = $('deliveryForm').querySelector('button[type=submit]');
  botao.disabled = true;
  botao.textContent = 'Salvando...';

  const dados = {
  cliente:$('cliente').value,
  origem:$('origem').value,
  localizador:$('localizador').value,
  endereco:$('endereco').value,
  referencia:$('referencia').value,
  entregadorID:$('entregador').value,
  veiculo:$('veiculo').value,
  taxa:$('taxa').value,
  observacao:$('observacao').value
};

  try {
    await chamarServidor('apiCriarEntrega',TOKEN,dados);

    mostrarNotificacaoStatus('Entrega cadastrada com sucesso!', true);

setTimeout(() => {
  ocultarNotificacaoStatus();
}, 2500);

fecharNovaEntrega();

$('deliveryForm').reset();
calcularTaxa();

await carregarEntregas();
await atualizarPainel();

  } catch(e) {
    aviso(e.message);
  } finally {
    botao.disabled = false;
    botao.textContent = 'Cadastrar entrega';
  }
}

/* ==========================================
   LISTA DE ENTREGAS
========================================== */

window.menalmeiEntregasExpandidas =
  window.menalmeiEntregasExpandidas || new Set();


function alternarEntregaExpandida(id) {
  const abertas = window.menalmeiEntregasExpandidas;

  const abrir = !abertas.has(id);

  if (abrir) {
    abertas.add(id);
  } else {
    abertas.delete(id);
  }

  const detalhes = document.getElementById(
    `detalhesEntrega-${id}`
  );

  const seta = document.getElementById(
    `setaEntrega-${id}`
  );

  if (detalhes) {
    detalhes.style.display = abrir ? 'block' : 'none';
  }

  if (seta) {
    seta.style.transform = abrir
      ? 'rotate(180deg)'
      : 'rotate(0deg)';
  }
}



async function carregarEntregas() {

  if (window.menalmeiAnimacaoEmAndamento) return;

  try {

    const entregas = await chamarServidor(
      'apiListarEntregas',TOKEN
    );

if (window.menalmeiAnimacaoEmAndamento) return;

    const lista = $('deliveryList');

const quantidadeAguardando = entregas.filter(
  e => e.status === 'Aguardando'
).length;

const quantidadeRota = entregas.filter(
  e => e.status === 'Saiu para entrega'
).length;

const quantidadeConcluidos = entregas.filter(
  e => e.status === 'Entregue'
).length;

$('btnAguardando').textContent =
  `Aguardando (${quantidadeAguardando})`;

$('btnRota').textContent =
  `Em rota (${quantidadeRota})`;

$('btnConcluidos').textContent =
  `Concluídos (${quantidadeConcluidos})`;

const entregasFiltradas = entregas.filter(e => {

  if (categoriaEntregaAtiva === 'aguardando') {
    return e.status === 'Aguardando';
  }

  if (categoriaEntregaAtiva === 'rota') {
    return e.status === 'Saiu para entrega';
  }

  if (categoriaEntregaAtiva === 'concluidos') {
    return e.status === 'Entregue';
  }

  return false;
});

if (!entregasFiltradas.length) {
  const mensagens = {
    aguardando: 'Nenhum pedido aguardando.',
    rota: 'Nenhum pedido em rota.',
    concluidos: 'Nenhum pedido concluído.'
  };

  lista.innerHTML =
    `<div class="loading">${mensagens[categoriaEntregaAtiva]}</div>`;

  return;
}

    lista.innerHTML = entregasFiltradas.map(e=>{


// CARD COMPACTO PARA PEDIDOS CONCLUÍDOS
if (e.status === 'Entregue') {
  const entregadorNome = ENTREGADORES.find(
    x => x.id === e.entregadorID
  )?.nome || 'Entregador';

  return `
    <article
      class="delivery-card"
      onclick="abrirDetalhesEntrega('${escapar(e.id)}')"
      style="
        padding:12px 14px;
        border-left:5px solid #2E7D32;
        margin-bottom:10px;
        cursor:pointer;
      "
    >
      <div style="
        display:flex;
        justify-content:space-between;
        align-items:center;
        gap:10px;
      ">
        <strong>${escapar(e.cliente)}</strong>
        <span class="pill done">Entregue</span>
      </div>

      <div style="
        display:flex;
        justify-content:space-between;
        align-items:center;
        margin-top:8px;
        font-size:13px;
        color:#777;
        gap:8px;
      ">
        <span>
          ${escapar(e.origem || 'Outro')}
          •
          ${escapar(entregadorNome)}
        </span>

        <span>
          <i class="fa-regular fa-clock"></i>
          ${escapar(e.horaAtualizacao || '--:--')}
        </span>
      </div>

      <!-- PROGRESSO VISUAL CONCLUÍDO -->
      <div style="
        display:flex;
        gap:5px;
        margin-top:13px;
      ">
        <div style="
          height:4px;
          flex:1;
          background:#2E7D32;
          border-radius:5px;
        "></div>

        <div style="
          height:4px;
          flex:1;
          background:#2E7D32;
          border-radius:5px;
        "></div>

        <div style="
          height:4px;
          flex:1;
          background:#2E7D32;
          border-radius:5px;
        "></div>
      </div>

    </article>
  `;
}

      const entregador = ENTREGADORES.find(
        x=>x.id===e.entregadorID
      );

      const nome = entregador ? entregador.nome : 'Entregador';
      const telefone = entregador ? entregador.telefone : '';

      const statusClass =
        e.status==='Entregue'?'done':
        e.status==='Saiu para entrega'?'out':'waiting';

      
let botoes = '';

// ADMIN: pode excluir em qualquer status
if (USUARIO.perfil === 'admin') {
  botoes += `
    <button
      onclick="excluirEntrega('${escapar(e.id)}')"
      style="background:#b83232;color:white">
      Excluir pedido
    </button>
  `;
}

// PEDIDO AGUARDANDO
if (e.status === 'Aguardando') {
  botoes += `
    <button
      onclick="alterarStatus('${escapar(e.id)}','Saiu para entrega')"
      style="background:#E67E22;color:white">
      Saiu para entrega
    </button>
  `;
}

// PEDIDO EM ROTA
if (e.status === 'Saiu para entrega') {
  botoes += `
    <button
      onclick="alterarStatus('${escapar(e.id)}','Entregue')"
      style="background:#2e7d32;color:white">
      Marcar entregue
    </button>
  `;
}


      const mapa = 'https://www.google.com/maps/search/?api=1&query='+
        encodeURIComponent(e.endereco);

      const mensagem =
        `MENALMEI DELIVERY\nCliente: ${e.cliente}\nEndereço: ${e.endereco}\nReferência: ${e.referencia || '-'}\nTaxa: ${moeda(e.taxa)}`;

      const botaoLocalizador = e.localizador ? `
  <button
    onclick="copiarLocalizador('${encodeURIComponent(e.localizador)}')"
    style="background:#6A1B9A;color:white">
    Copiar Localizador
  </button>
` : '';


// CARD MODERNO EXPANSÍVEL PARA PEDIDOS AGUARDANDO
if (e.status === 'Aguardando') {

  const expandida =
    window.menalmeiEntregasExpandidas.has(e.id);

  return `
    <article
  id="cardEntrega-${escapar(e.id)}"
  class="delivery-card"
  style="
      background:linear-gradient(135deg,#302820,#493c32);
      border:1px solid rgba(255,255,255,0.08);
      border-left:5px solid #E67E22;
      border-radius:16px;
      margin-bottom:14px;
      overflow:hidden;
      box-shadow:0 5px 16px rgba(0,0,0,0.22);
    ">

      <!-- CABEÇALHO DO CARD -->
      <div
        onclick="alternarEntregaExpandida('${escapar(e.id)}')"
        style="padding:16px;cursor:pointer;"
      >

        <div style="
          display:flex;
          justify-content:space-between;
          align-items:center;
          gap:12px;
        ">

          <div style="
            display:flex;
            align-items:center;
            gap:11px;
            min-width:0;
          ">

            <div style="
              width:42px;
              height:42px;
              min-width:42px;
              border-radius:12px;
              background:#fff0df;
              display:flex;
              align-items:center;
              justify-content:center;
            ">
              <svg viewBox="0 0 24 24"
     width="24"
     height="24"
     fill="none"
     stroke="#E67E22"
     stroke-width="1.8"
     stroke-linecap="round"
     stroke-linejoin="round">
  <path d="M3 7l9-4 9 4-9 4-9-4z"/>
  <path d="M3 7v10l9 4 9-4V7"/>
  <path d="M12 11v10"/>
</svg>
              </i>
            </div>

            <div style="min-width:0;">
              <h3 style="
                margin:0;
                font-size:16px;
                font-weight:700;
                color:#FFFFFF;
                overflow:hidden;
                text-overflow:ellipsis;
                white-space:nowrap;
              ">
                ${escapar(e.cliente)}
              </h3>

              <span style="
                display:block;
                margin-top:4px;
                font-size:12px;
                color:#C6BDB5;
              ">
                Aguardando saída para entrega
              </span>
            </div>

          </div>

          <span style="
            background:#fff0df;
            color:#C66A13;
            padding:7px 10px;
            border-radius:20px;
            font-size:10px;
            font-weight:800;
            letter-spacing:.5px;
            white-space:nowrap;
          ">
            AGUARDANDO
          </span>

        </div>

        <div style="
          height:1px;
          background:#594C42;
          margin:15px 0;
        "></div>

        <!-- ENTREGADOR E TAXA -->
        <div style="
          display:flex;
          justify-content:space-between;
          align-items:center;
          gap:10px;
        ">

          <div style="min-width:0;">
            <span style="
              display:block;
              font-size:10px;
              color:#B9B0A8;
              font-weight:700;
              letter-spacing:.6px;
              margin-bottom:5px;
            ">
              ENTREGADOR
            </span>

            <strong style="
              display:block;
              font-size:14px;
              color:#FFFFFF;
            ">
              ${escapar(nome)}
            </strong>
          </div>

          <div style="text-align:right;flex-shrink:0;">
            <span style="
              display:block;
              font-size:10px;
              color:#B9B0A8;
              font-weight:700;
              letter-spacing:.6px;
              margin-bottom:3px;
            ">
              TAXA DE ENTREGA
            </span>

            <strong style="
              font-size:19px;
              color:#4CAF50;
              font-weight:800;
            ">
              ${moeda(e.taxa)}
            </strong>
          </div>

        </div>

        <!-- ORIGEM E VEÍCULO -->
        <div style="
          display:flex;
          align-items:center;
          flex-wrap:wrap;
          gap:7px;
          margin-top:14px;
          font-size:12px;
          color:#E0D8D0;
        ">
          <span style="
            background:#f7f5f2;
            color:#302820;
            padding:6px 9px;
            border-radius:7px;
          ">
            ${escapar(e.origem || 'Outro')}
          </span>

          <span style="color:#ccc;">•</span>

          <span>
            ${escapar(e.veiculo || 'Veículo não informado')}
          </span>
        </div>

        <!-- PROGRESSO VISUAL -->
        <div style="display:flex;gap:5px;margin-top:16px;">
          <div style="
            height:4px;
            flex:1;
            background:#E67E22;
            border-radius:5px;
          "></div>

          <div class="barra-progresso-segunda" style="
  height:4px;
  flex:1;
  background:#594C42;
  border-radius:5px;
  transform:scaleX(1);
  transform-origin:left center;
  position:relative;
  overflow:hidden;
">
  <div style="
    width:100%;
    height:100%;
    background:#E67E22;
    transform:scaleX(0);
    transform-origin:left center;
    transition:transform 600ms ease-out;
  "></div>
</div>

          <div style="
  height:4px;
  flex:1;
  background:#594C42;
  border-radius:5px;
"></div>
</div>
        </div>

        <!-- EXPANSÃO -->
        <div style="
          display:flex;
          justify-content:center;
          align-items:center;
          gap:6px;
          margin-top:12px;
          color:#B9B0A8;
          font-size:11px;
        ">
          ${expandida ? 'Ocultar detalhes' : 'Ver detalhes do pedido'}

          <i
  	   id="setaEntrega-${escapar(e.id)}"
  	   class="fa-solid fa-chevron-down"
            style="
              color:#E67E22;
              transition:transform .25s;
              transform:rotate(${expandida ? '180deg' : '0deg'});
            ">
          </i>
        </div>

      </div>

      <!-- DETALHES -->
      <div
  id="detalhesEntrega-${escapar(e.id)}"
  style="
    display:${expandida ? 'block' : 'none'};
    padding:16px;
    background:#3b312a;
    border-top:1px solid #594c42;
  "
>

        <div style="
          font-size:13px;
          line-height:1.8;
          color:#FFFFFF;
        ">
          <p style="margin:0 0 10px;">
            <strong style="color:#FFFFFF;">Endereço:</strong><br>
            ${escapar(e.endereco)}<br>
            ${e.referencia
              ? 'Referência: ' + escapar(e.referencia)
              : ''}
          </p>
        </div>

        ${e.observacao ? `
          <div style="
            background:#fff3f1;
            border-radius:9px;
            padding:10px 12px;
            margin:10px 0;
            color:#c62828;
            font-size:13px;
          ">
            <strong>Observação:</strong>
            ${escapar(e.observacao)}
          </div>
        ` : ''}

        <div class="actions">

          ${botoes}

          <button
            onclick="window.open('${mapa}','_blank')"
            style="background:#1976d2;color:white">
            Abrir mapa
          </button>

        </div>

      </div>

    </article>
  `;
}


// CARD EXPANSÍVEL PARA PEDIDOS EM ROTA

// CARD MODERNO EXPANSÍVEL PARA PEDIDOS EM ROTA
if (e.status === 'Saiu para entrega') {

  const expandida =
    window.menalmeiEntregasExpandidas.has(e.id);

  return `
    <article
  id="cardEntrega-${escapar(e.id)}"
  class="delivery-card"
  style="
  background:linear-gradient(135deg,#302820,#493c32);
  border:1px solid rgba(255,255,255,0.08);
  border-left:5px solid #765087;
  border-radius:16px;
  margin-bottom:14px;
  overflow:hidden;
  box-shadow:0 5px 16px rgba(0,0,0,0.22);
">

      <!-- CABEÇALHO DO CARD -->
      <div
        onclick="alternarEntregaExpandida('${escapar(e.id)}')"
        style="
          padding:16px;
          cursor:pointer;
        "
      >

        <!-- CLIENTE E STATUS -->
        <div style="
          display:flex;
          justify-content:space-between;
          align-items:center;
          gap:12px;
        ">

          <div style="
            display:flex;
            align-items:center;
            gap:11px;
            min-width:0;
          ">

            <div style="
              width:42px;
              height:42px;
              min-width:42px;
              border-radius:12px;
              background:#f1eaf5;
              display:flex;
              align-items:center;
              justify-content:center;
            ">
              <svg viewBox="0 0 24 24"
     width="24"
     height="24"
     fill="none"
     stroke="#765087"
     stroke-width="1.8"
     stroke-linecap="round"
     stroke-linejoin="round">
  <path d="M3 7l9-4 9 4-9 4-9-4z"/>
  <path d="M3 7v10l9 4 9-4V7"/>
  <path d="M12 11v10"/>
</svg>
            </div>

            <div style="min-width:0;">
              <h3 style="
                margin:0;
                font-size:16px;
                font-weight:700;
                color:#FFFFFF;
                overflow:hidden;
                text-overflow:ellipsis;
                white-space:nowrap;
              ">
                ${escapar(e.cliente)}
              </h3>

              <span style="
                display:block;
                margin-top:4px;
                font-size:12px;
                color:#C6BDB5;
              ">
                Pedido em andamento
              </span>
            </div>

          </div>

          <span style="
            background:#e8f1fb;
            color:#1565C0;
            padding:7px 10px;
            border-radius:20px;
            font-size:10px;
            font-weight:800;
            letter-spacing:.5px;
            white-space:nowrap;
          ">
            EM ROTA
          </span>

        </div>

        <!-- DIVISÓRIA -->
        <div style="
          height:1px;
          background:#594C42;
          margin:15px 0;
        "></div>

        <!-- ENTREGADOR E TAXA -->
        <div style="
          display:flex;
          justify-content:space-between;
          align-items:center;
          gap:10px;
        ">

          <div style="min-width:0;">
            <span style="
              display:block;
              font-size:10px;
              color:#B9B0A8;
              font-weight:700;
              letter-spacing:.6px;
              margin-bottom:5px;
            ">
              ENTREGADOR
            </span>

            <strong style="
              display:block;
              font-size:14px;
              color:#FFFFFF;
            ">
              ${escapar(nome)}
            </strong>
          </div>

          <div style="
            text-align:right;
            flex-shrink:0;
          ">
            <span style="
              display:block;
              font-size:10px;
              color:#B9B0A8;
              font-weight:700;
              letter-spacing:.6px;
              margin-bottom:3px;
            ">
              TAXA DE ENTREGA
            </span>

            <strong style="
              font-size:19px;
              color:#4CAF50;
              font-weight:800;
            ">
              ${moeda(e.taxa)}
            </strong>
          </div>

        </div>

        <!-- ORIGEM E VEÍCULO -->
        <div style="
          display:flex;
          align-items:center;
          flex-wrap:wrap;
          gap:7px;
          margin-top:14px;
          font-size:12px;
          color:#E0D8D0;
        ">
          <span style="
            background:#f7f5f2;
            color:#302820;
            padding:6px 9px;
            border-radius:7px;
          ">
            ${escapar(e.origem || 'Outro')}
          </span>

          <span style="color:#ccc;">•</span>

          <span>
            ${escapar(e.veiculo || 'Veículo não informado')}
          </span>
        </div>

        

<!-- PROGRESSO VISUAL -->
<div style="
  display:flex;
  gap:5px;
  margin-top:16px;
">
  <!-- PRIMEIRA ETAPA: CONCLUÍDA -->
  <div style="
    height:4px;
    flex:1;
    background:#E67E22;
    border-radius:5px;
  "></div>

  <!-- SEGUNDA ETAPA: CONCLUÍDA -->
  <div style="
    height:4px;
    flex:1;
    background:#E67E22;
    border-radius:5px;
  "></div>

  <!-- TERCEIRA ETAPA: ANIMAÇÃO DE ENTREGA -->
  <div class="barra-progresso-terceira" style="
    height:4px;
    flex:1;
    background:#594C42;
    border-radius:5px;
    overflow:hidden;
  ">
    <div style="
      width:100%;
      height:100%;
      background:#E67E22;
      transform:scaleX(0);
      transform-origin:left center;
    "></div>
  </div>
</div>



        <!-- INDICAÇÃO DE EXPANSÃO -->
        <div style="
          display:flex;
          justify-content:center;
          align-items:center;
          gap:6px;
          margin-top:12px;
          color:#B9B0A8;
          font-size:11px;
        ">
          ${expandida ? 'Ocultar detalhes' : 'Ver detalhes do pedido'}

          <i
            id="setaEntrega-${escapar(e.id)}"
            class="fa-solid fa-chevron-down"
            style="
              color:#765087;
              transition:transform .25s;
              transform:rotate(${expandida ? '180deg' : '0deg'});
            ">
          </i>
        </div>

      </div>

      <!-- DETALHES EXPANSÍVEIS -->
      <div
        id="detalhesEntrega-${escapar(e.id)}"
        style="
          display:${expandida ? 'block' : 'none'};
          padding:16px;
          background:#3b312a;
	  border-top:1px solid #594c42;
        "
      >

        <div style="
          font-size:13px;
          line-height:1.8;
          color:#FFFFFF;
        ">
          <p style="margin:0 0 10px;">
            <strong style="color:#FFFFFF;">Endereço:</strong><br>
            ${escapar(e.endereco)}<br>
            ${e.referencia
              ? 'Referência: ' + escapar(e.referencia)
              : ''}
          </p>
        </div>

        ${e.observacao ? `
          <div style="
            background:#fff3f1;
            border-radius:9px;
            padding:10px 12px;
            margin:10px 0;
            color:#c62828;
            font-size:13px;
          ">
            <strong>Observação:</strong>
            ${escapar(e.observacao)}
          </div>
        ` : ''}

        <div class="actions">

          ${botaoLocalizador}

          ${botaoConfirmacao(e.origem)}

          ${botoes}

          ${USUARIO.perfil === 'admin' ? `
            <button
              onclick="compartilharWhatsApp('${telefone}','${encodeURIComponent(mensagem)}')"
              style="background:#278052;color:white">
              WhatsApp
            </button>
          ` : ''}

          <button
            onclick="window.open('${mapa}','_blank')"
            style="background:#1976d2;color:white">
            Abrir mapa
          </button>

        </div>

      </div>

    </article>
  `;
}


      return `
        <article class="delivery-card" style="
  border-left:5px solid ${
    e.status === 'Aguardando' ? '#E67E22' :
    e.status === 'Saiu para entrega' ? '#1565C0' :
    '#2E7D32'
  };
">
          <div style="display:flex;justify-content:space-between;gap:10px">
            <div>
              <h3>${escapar(e.cliente)}</h3>
              ${e.status !== 'Aguardando' ? `
  <span class="pill ${statusClass}">
    ${escapar(e.status)}
  </span>
` : ''}
            </div>
            <strong>${moeda(e.taxa)}</strong>
          </div>

          <p>
            ${escapar(e.endereco)}<br>
            ${e.referencia?'Referência: '+escapar(e.referencia)+'<br>':''}
            ${escapar(e.origem)} • ${escapar(nome)} • ${escapar(e.veiculo)}
          </p>

${e.observacao ? `
  <p style="color:#c62828;font-weight:bold;">
    <strong>Observação:</strong>
    ${escapar(e.observacao)}
  </p>
` : ''}

                    <div class="actions">

            
${e.status === 'Aguardando' ? `
  ${botoes}
` : e.status === 'Saiu para entrega' ? `
  ${botaoLocalizador}
  ${botaoConfirmacao(e.origem)}
  ${botoes}
  ${USUARIO.perfil === 'admin' ? `
    <button
      onclick="compartilharWhatsApp('${telefone}','${encodeURIComponent(mensagem)}')"
      style="background:#278052;color:white">
      WhatsApp
    </button>
  ` : ''}
` : ''}


            <button
              onclick="window.open('${mapa}','_blank')"
              style="background:#1976d2;color:white">
              Abrir mapa
            </button>

          </div>
        </article>
      `;
    }).join('');

  } catch(e) {
    aviso(e.message);
  }
}


async function abrirDetalhesEntrega(id) {

  const modalAntigo = $('modalDetalhesEntrega');
  if (modalAntigo) modalAntigo.remove();

  document.body.insertAdjacentHTML('beforeend', `
    <div id="modalDetalhesEntrega" style="
      position:fixed;
      inset:0;
      background:rgba(0,0,0,0.65);
      z-index:99999;
      display:flex;
      align-items:center;
      justify-content:center;
      padding:16px;
    ">
      <div style="
        background:white;
        color:#302820;
        padding:30px;
        border-radius:16px;
        text-align:center;
        width:100%;
        max-width:320px;
      ">
        <i class="fa-solid fa-spinner fa-spin"
           style="font-size:30px;color:#765087;"></i>

        <h3>Carregando informações...</h3>

        <p style="color:#888;font-size:13px;">
          Aguarde enquanto buscamos os detalhes da entrega.
        </p>
      </div>
    </div>
  `);

  try {
    const entregas = await chamarServidor(
      'apiListarEntregas',
      TOKEN
    );

    const e = entregas.find(
      item => String(item.id) === String(id)
    );

    if (!e) {
      aviso('Entrega não encontrada.');
      return;
    }

    const entregador = ENTREGADORES.find(
      x => x.id === e.entregadorID
    );

    const nomeEntregador = entregador
      ? entregador.nome
      : 'Entregador';

    const modalAntigo = $('modalDetalhesEntrega');

    if (modalAntigo) modalAntigo.remove();

    document.body.insertAdjacentHTML('beforeend', `
      <div id="modalDetalhesEntrega" style="
        position:fixed;
        inset:0;
        background:rgba(0,0,0,0.65);
        z-index:99999;
        display:flex;
        align-items:center;
        justify-content:center;
        padding:16px;
      ">

        <div style="
          background:white;
          color:#302820;
          width:100%;
          max-width:480px;
          max-height:85vh;
          overflow-y:auto;
          border-radius:16px;
          padding:20px;
          box-shadow:0 10px 35px rgba(0,0,0,0.25);
        ">

          <div style="
            display:flex;
            justify-content:space-between;
            align-items:center;
            margin-bottom:18px;
          ">
            <h2 style="margin:0;font-size:19px;">
              Detalhes da entrega
            </h2>

            <button
              onclick="fecharDetalhesEntrega()"
              style="
                background:#eee;
                color:#333;
                border-radius:50%;
                width:36px;
                height:36px;
                padding:0;
                font-size:20px;
              "
            >×</button>
          </div>

          <div style="margin-bottom:16px;">
            <h3 style="margin:0 0 6px;">
              ${escapar(e.cliente)}
            </h3>
          </div>

          <div style="
            display:grid;
            grid-template-columns:1fr 1fr;
            gap:14px;
          ">

            <div>
              <small style="color:#888;">Origem</small>
              <p><strong>${escapar(e.origem || 'Outro')}</strong></p>
            </div>

            <div>
              <small style="color:#888;">Valor da entrega</small>
              <p><strong>${moeda(e.taxa)}</strong></p>
            </div>

            <div>
              <small style="color:#888;">Data do cadastro</small>
              <p><strong>${escapar(e.data || '--')}</strong></p>
            </div>

            <div>
              <small style="color:#888;">Horário do cadastro</small>
              <p><strong>${escapar(e.hora || '--:--')}</strong></p>
            </div>

            <div>
              <small style="color:#888;">Horário da entrega</small>
              <p><strong>${escapar(e.horaAtualizacao || '--:--')}</strong></p>
            </div>

            <div>
              <small style="color:#888;">Entregador</small>
              <p><strong>${escapar(nomeEntregador)}</strong></p>
            </div>

          </div>

          <hr style="border:0;border-top:1px solid #eee;margin:12px 0;">

          <div style="margin-bottom:14px;">
            <small style="color:#888;">Endereço</small>
            <p><strong>${escapar(e.endereco || 'Não informado')}</strong></p>
          </div>

          <div style="margin-bottom:14px;">
            <small style="color:#888;">Ponto de referência</small>
            <p><strong>${escapar(e.referencia || 'Não informado')}</strong></p>
          </div>

          <div style="margin-bottom:14px;">
            <small style="color:#888;">Veículo</small>
            <p><strong>${escapar(e.veiculo || 'Não informado')}</strong></p>
          </div>

          <div style="margin-bottom:14px;">
            <small style="color:#888;">Localizador</small>
            <p><strong>${escapar(e.localizador || 'Não informado')}</strong></p>
          </div>

          <div style="
            background:#fff5f5;
            padding:12px;
            border-radius:8px;
            margin-bottom:16px;
          ">
            <small style="color:#888;">Observação</small>
            <p style="margin-bottom:0;">
              ${escapar(e.observacao || 'Nenhuma observação.')}
            </p>
          </div>

          <button
            onclick="fecharDetalhesEntrega()"
            style="
              width:100%;
              background:#302820;
              color:white;
              padding:12px;
              border-radius:8px;
            "
          >
            Fechar detalhes
          </button>

        </div>
      </div>
    `);

  } catch (erro) {
    aviso(erro.message);
  }
}

function fecharDetalhesEntrega() {
  const modal = $('modalDetalhesEntrega');

  if (modal) modal.remove();
}

function mostrarNotificacaoStatus(mensagem, sucesso = false) {
  const antiga = $('notificacaoStatus');
  if (antiga) antiga.remove();

  document.body.insertAdjacentHTML('beforeend', `
    <div id="notificacaoStatus" style="
      position:fixed;
      bottom:110px;
      right:20px;
      z-index:999999;
      background:#302820;
      color:white;
      padding:15px 20px;
      border-radius:12px;
      box-shadow:0 5px 20px rgba(0,0,0,0.25);
      display:flex;
      align-items:center;
      gap:12px;
      max-width:calc(100% - 40px);
      opacity:0;
      transform:translateX(120%);
      transition:all 0.35s ease;
      pointer-events:none;
    ">
      <i class="fa-solid ${sucesso ? 'fa-check' : 'fa-spinner fa-spin'}"
   style="font-size:22px;color:${sucesso ? '#70d69a' : '#b58acb'};"></i>

      <span style="font-size:14px;font-weight:600;">
        ${mensagem}
      </span>
    </div>
  `);

  const notificacao = $('notificacaoStatus');

  setTimeout(() => {
    notificacao.style.opacity = '1';
    notificacao.style.transform = 'translateX(0)';
  }, 50);
}

function ocultarNotificacaoStatus() {
  const notificacao = $('notificacaoStatus');
  if (!notificacao) return;

  notificacao.style.opacity = '0';
  notificacao.style.transform = 'translateX(120%)';

  setTimeout(() => notificacao.remove(), 350);
}






async function alterarStatus(id, status) {

  const mensagem = status === 'Saiu para entrega'
    ? 'Atualizando pedido...'
    : 'Confirmando entrega...';

  mostrarNotificacaoStatus(mensagem);

  try {

    // BLOQUEAR ATUALIZAÇÕES AUTOMÁTICAS DURANTE A ANIMAÇÃO
    if (status === 'Saiu para entrega') {

      window.menalmeiAnimacaoEmAndamento = true;

      const card = document.getElementById(
        `cardEntrega-${id}`
      );

      const barra = card?.querySelector(
  	'.barra-progresso-segunda > div'
      );

      if (barra) {
        barra.style.transition = 'transform 600ms ease-out';
        barra.style.transform = 'scaleX(1)';

        await new Promise(resolve =>
          setTimeout(resolve, 700)
        );
      }
    }

    // ATUALIZAR STATUS NO SERVIDOR
    await chamarServidor(
      'apiAtualizarStatus',
      TOKEN,
      id,
      status
    );

    // LIBERAR ATUALIZAÇÕES AUTOMÁTICAS
    window.menalmeiAnimacaoEmAndamento = false;

    await carregarEntregas();
    await atualizarPainel();

  } catch(e) {

    window.menalmeiAnimacaoEmAndamento = false;

    aviso(e.message);

  } finally {

    window.menalmeiAnimacaoEmAndamento = false;

    ocultarNotificacaoStatus();
  }
}







function compartilharWhatsApp(telefone, mensagem) {
  telefone = String(telefone || '').replace(/\D/g, '');

  if (!telefone) {
    aviso('Este entregador ainda não possui telefone cadastrado.');
    return;
  }

  if (telefone.length === 10 || telefone.length === 11) {
    telefone = '55' + telefone;
  }

  if (!/^55\d{10,11}$/.test(telefone)) {
    aviso('O telefone do entregador é inválido.');
    return;
  }

  window.open(
    'https://wa.me/' + telefone + '?text=' + mensagem,
    '_blank'
  );
}


/* ==========================================
   PAINEL PRINCIPAL
========================================== */


async function atualizarPainel() {
  try {

    const [resumo, entregas] = await Promise.all([
      chamarServidor('apiResumo', TOKEN),

      USUARIO.perfil === 'admin'
        ? chamarServidor('apiListarEntregas', TOKEN)
        : Promise.resolve([])
    ]);

    $('totalEntregas').textContent = resumo.total;
    $('aguardando').textContent = resumo.aguardando;
    $('emRota').textContent = resumo.emRota;
    $('totalTaxas').textContent = moeda(resumo.taxas);

    const cards = $('courierGrid');

    const estilo = `
      <style>

        .menalmei-courier-card {
          background: linear-gradient(135deg, #302820, #493c32);
          color: white;
          border-radius: 16px;
          padding: 18px;
          margin-bottom: 12px;
          border: 1px solid rgba(181,138,203,0.35);
          box-shadow: 0 5px 15px rgba(48,40,32,0.14);
          position: relative;
          overflow: hidden;
        }

        .menalmei-courier-card::after {
          content: '';
          position: absolute;
          width: 100px;
          height: 100px;
          border-radius: 50%;
          background: rgba(118,80,135,0.18);
          right: -30px;
          top: -35px;
        }

        .menalmei-courier-icon {
          width: 48px;
          height: 48px;
          border-radius: 13px;
          background: #765087;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 23px;
          color: white;
          flex-shrink: 0;
        }

        .menalmei-courier-stats {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 10px;
          margin-top: 18px;
        }

        .menalmei-courier-stat {
          background: rgba(255,255,255,0.09);
          border-radius: 11px;
          padding: 12px;
        }

        .menalmei-courier-stat small {
          display: block;
          color: #d4c9d9;
          font-size: 11px;
          margin-bottom: 6px;
        }

        .menalmei-courier-stat strong {
          font-size: 19px;
          color: white;
        }
.menalmei-avatar {
  width: 48px;
  height: 48px;
  border-radius: 13px;
  background: #765087;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.menalmei-avatar svg {
  width: 29px;
  height: 29px;
  display: block;
}
      </style>
    `;

    if (USUARIO.perfil === 'admin') {

      cards.innerHTML = estilo + ENTREGADORES.map(
        (entregador, index) => {

          const lista = entregas.filter(
            e => e.entregadorID === entregador.id
          );

          const total = lista.reduce(
            (s, e) => s + Number(e.taxa), 0
          );

          return `
            <div class="menalmei-courier-card"
                 style="animation-delay:${index * 90}ms">

              <div style="
                display:flex;
                align-items:center;
                gap:13px;
                position:relative;
                z-index:1;
              ">
                <div class="menalmei-avatar">
  <svg viewBox="0 0 24 24"
       fill="none"
       xmlns="http://www.w3.org/2000/svg">

    <circle cx="12" cy="8" r="4" fill="white"/>

    <path
      d="M4 21C4 16.8 7.2 13.5 12 13.5C16.8 13.5 20 16.8 20 21"
      fill="white"
    />

  </svg>
</div>

                <div>
                  <h3 style="
                    margin:0;
                    font-size:17px;
                    color:white;
                  ">
                    ${escapar(entregador.nome)}
                  </h3>

                  <small style="color:#d4c9d9;">
                    Entregador Menalmei
                  </small>
                </div>
              </div>

              <div class="menalmei-courier-stats"
                   style="position:relative;z-index:1;">

                <div class="menalmei-courier-stat">
                  <small>
                    <i class="fa-solid fa-box"></i>
                    Entregas cadastradas
                  </small>
                  <strong>${lista.length}</strong>
                </div>

                <div class="menalmei-courier-stat">
                  <small>
                    <i class="fa-solid fa-wallet"></i>
                    Valor realizado
                  </small>
                  <strong>${moeda(total)}</strong>
                </div>

              </div>
            </div>
          `;
        }
      ).join('');

    } else {

      cards.innerHTML = estilo + `
        <div class="menalmei-courier-card">

          <div style="
            display:flex;
            align-items:center;
            gap:13px;
            position:relative;
            z-index:1;
          ">
            <div class="menalmei-avatar">
  <svg viewBox="0 0 24 24"
       fill="none"
       xmlns="http://www.w3.org/2000/svg">

    <circle cx="12" cy="8" r="4" fill="white"/>

    <path
      d="M4 21C4 16.8 7.2 13.5 12 13.5C16.8 13.5 20 16.8 20 21"
      fill="white"
    />

  </svg>
</div>

            <div>
              <h3 style="margin:0;color:white;font-size:17px;">
                ${escapar(USUARIO.nome)}
              </h3>

              <small style="color:#d4c9d9;">
                Seu desempenho semanal
              </small>
            </div>
          </div>

          <div class="menalmei-courier-stats"
               style="position:relative;z-index:1;">

            <div class="menalmei-courier-stat">
              <small>
                <i class="fa-solid fa-box"></i>
                Entregas na semana
              </small>
              <strong>${resumo.total}</strong>
            </div>

            <div class="menalmei-courier-stat">
              <small>
                <i class="fa-solid fa-wallet"></i>
                Valor realizado
              </small>
              <strong>${moeda(resumo.taxas)}</strong>
            </div>

          </div>
        </div>
      `;
    }

  } catch(e) {
    aviso(e.message);
  }
}


/* ==========================================
   FECHAMENTO SEMANAL
========================================== */

async function carregarFechamento() {
  try {
    const data = $('dataSemana').value;

    const resultado = await chamarServidor(
      'apiFechamento',TOKEN,data
    );

    let html = `
      <div style="margin:18px 0;font-weight:bold">
        Período: ${escapar(resultado.inicio)} até
        ${escapar(resultado.fim)}
      </div>
    `;

    resultado.entregadores.forEach(e=>{
      html += `
        <div class="delivery-card" style="margin-top:10px">
          <h3>${escapar(e.nome)}</h3>
          <p>${e.quantidade} entregas realizadas</p>
          <strong>${moeda(e.total)}</strong>

          ${USUARIO.perfil==='admin'?`
            <div style="margin-top:12px">
              <button onclick="marcarPagamento('${escapar(e.entregadorID)}',${!e.pago})">
                ${e.pago?'Pagamento realizado ✓':'Marcar como pago'}
              </button>
            </div>
          `:''}

        </div>
      `;
    });

    $('fechamentoResultado').innerHTML = html;

  } catch(e) {
    aviso(e.message);
  }
}

async function marcarPagamento(id,pago) {
  try {
    await chamarServidor(
      'apiMarcarPagamento',
      TOKEN,
      id,
      $('dataSemana').value,
      pago
    );

    await carregarFechamento();

  } catch(e) {
    aviso(e.message);
  }
}



async function excluirEntrega(id) {
  try {
    await chamarServidor('apiExcluirEntrega', TOKEN, id);

    mostrarNotificacaoStatus('Pedido excluído com sucesso!', true);

setTimeout(() => {
  ocultarNotificacaoStatus();
}, 2500);

await carregarEntregas();
await atualizarPainel();

  } catch (e) {
    aviso(e.message);
  }
}




function iniciarAtualizacaoAutomatica() {

  if (intervaloAtualizacao) {
    clearInterval(intervaloAtualizacao);
  }

  intervaloAtualizacao = setInterval(async () => {

    if (!TOKEN || !USUARIO) return;

    // Impede atualizações simultâneas
    if (window.atualizacaoAutomaticaEmAndamento) return;

    const abaAtiva = document.querySelector(
      '.tab-content:not(.hidden)'
    );

    if (!abaAtiva) return;

    window.atualizacaoAutomaticaEmAndamento = true;

    try {

      if (abaAtiva.id === 'inicio') {
        await atualizarPainel();
      }

      if (abaAtiva.id === 'entregas') {
        await carregarEntregas();
      }

      if (abaAtiva.id === 'fechamento') {
        await carregarFechamento();
      }

      if (abaAtiva.id === 'rastreamento') {
        await atualizarMapaEntregadores();
      }

      if (abaAtiva.id === 'minhaRota') {
        await verificarAtualizacaoMinhaRota();
      }

    } catch (erro) {

      console.error('Atualização automática:', erro);

    } finally {

      window.atualizacaoAutomaticaEmAndamento = false;

    }

  }, 5000);

}



async function carregarGerenciamento() {
  try {
    TODOS_ENTREGADORES = await chamarServidor(
      'apiListarTodosEntregadores',
      TOKEN
    );

    const lista = $('courierManagementList');

    if (!TODOS_ENTREGADORES.length) {
      lista.innerHTML = '<div class="loading">Nenhum entregador cadastrado.</div>';
      return;
    }

    lista.innerHTML = TODOS_ENTREGADORES.map(e => `
      <article class="delivery-card">

        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px">

          <div>
            <h3>${escapar(e.nome)}</h3>
            <p>Usuário: ${escapar(e.usuario)}</p>
            <p>Veículo: ${escapar(e.veiculo)}</p>
	    <p>WhatsApp: ${escapar(e.telefone || 'Não informado')}</p>
	    <p>ID: ${escapar(e.id)}</p>
          </div>

          <strong style="color:${e.ativo ? '#23864b' : '#b83232'}">
            ${e.ativo ? 'ATIVO' : 'INATIVO'}
          </strong>

        </div>

        <div class="actions" style="margin-top:15px">

          <button onclick="editarEntregador('${escapar(e.id)}')">
            Editar
          </button>

          <button
            style="background:${e.ativo ? '#b83232' : '#23864b'};color:white"
            onclick="alterarStatusEntregador('${escapar(e.id)}',${!e.ativo})">

            ${e.ativo ? 'Desativar' : 'Ativar'}

          </button>
<button
  style="background:#8b2525;color:white"
  onclick="excluirEntregador('${escapar(e.id)}')">

  Excluir

</button>

        </div>

      </article>
    `).join('');

  } catch(e) {
    aviso(e.message);
  }
}


// CADASTRAR
async function salvarNovoEntregador(evento) {
  evento.preventDefault();

  const botao = $('courierForm').querySelector(
    'button[type="submit"]'
  );

  botao.disabled = true;
  botao.textContent = 'Cadastrando...';

  const dados = {
    nome: $('novoEntregadorNome').value,
    usuario: $('novoEntregadorUsuario').value,
    senha: $('novoEntregadorSenha').value,
    veiculo: $('novoEntregadorVeiculo').value,
    telefone: $('novoEntregadorTelefone').value
  };

  try {
    await chamarServidor(
      'apiCriarEntregador',
      TOKEN,
      dados
    );

    aviso('Entregador cadastrado com sucesso!');

    $('courierForm').reset();

    await carregarGerenciamento();
    await carregarEntregadores();
    await atualizarPainel();

  } catch(e) {
    aviso(e.message);

  } finally {
    botao.disabled = false;
    botao.textContent = 'Adicionar entregador';
  }
}


// EDITAR

async function editarEntregador(id) {
  const entregador = TODOS_ENTREGADORES.find(
    e => e.id === id
  );

  if (!entregador) return;

  const nome = prompt(
    'Nome do entregador:',
    entregador.nome
  );

  if (nome === null) return;

  const veiculo = prompt(
    'Veículo do entregador:',
    entregador.veiculo
  );

  if (veiculo === null) return;

  const telefone = prompt(
    'Telefone / WhatsApp com DDD:',
    entregador.telefone || ''
  );

  if (telefone === null) return;

  try {
    await chamarServidor(
      'apiEditarEntregador',
      TOKEN,
      id,
      nome,
      veiculo,
      telefone
    );

    aviso('Cadastro atualizado com sucesso!');

    await carregarGerenciamento();
    await carregarEntregadores();
    await atualizarPainel();

  } catch(e) {
    aviso(e.message);
  }
}



// ATIVAR OU DESATIVAR
async function alterarStatusEntregador(id, ativo) {
  const mensagem = ativo
    ? 'Deseja reativar este entregador?'
    : 'Deseja desativar este entregador?';

  if (!confirm(mensagem)) return;

  try {
    await chamarServidor(
      'apiAlterarStatusEntregador',
      TOKEN,
      id,
      ativo
    );

    aviso(
      ativo
        ? 'Entregador ativado!'
        : 'Entregador desativado!'
    );

    await carregarGerenciamento();
    await carregarEntregadores();
    await atualizarPainel();

  } catch(e) {
    aviso(e.message);
  }
}

/* ==========================================
   INÍCIO
========================================== */




window.addEventListener('load', async () => {

  if (!TOKEN) {
    criarTelaLogin();
    controlarTela(false);
    return;
  }

  try {

    USUARIO = await chamarServidor(
      'apiValidarSessao', TOKEN
    );

    controlarTela(true);
    prepararPainel();

  } catch (e) {

    console.error('Erro ao recuperar sessão:', e);

    // Só apagar o token se o servidor confirmar
    // que a sessão realmente não existe ou expirou.
    const erro = String(e.message || '').toLowerCase();

    const sessaoInvalida =
      erro.includes('sessão encerrada') ||
      erro.includes('sessão expirada');

    if (sessaoInvalida) {

      TOKEN = '';
      USUARIO = null;

      localStorage.removeItem('menalmei_token');

      criarTelaLogin();
      controlarTela(false);

    } else {

      // Preserva o token em caso de falha de conexão.
      criarTelaLogin();
      controlarTela(false);

      aviso('Não foi possível conectar ao servidor. Tente novamente sem precisar fazer login novamente.');
    }

  }

});



async function excluirEntregador(id) {

  const entregador = TODOS_ENTREGADORES.find(
    e => e.id === id
  );

  if (!entregador) return;

  const confirmar = confirm(
    'ATENÇÃO!\n\n' +
    'Deseja excluir definitivamente ' +
    entregador.nome + '?\n\n' +
    'Essa ação não poderá ser desfeita.'
  );

  if (!confirmar) return;

  try {
    await chamarServidor(
      'apiExcluirEntregador',
      TOKEN,
      id
    );

    aviso('Entregador excluído com sucesso!');

    await carregarGerenciamento();
    await carregarEntregadores();
    await atualizarPainel();

  } catch(e) {
    aviso(e.message);
  }
}


async function carregarConfiguracoes() {
  try {
    TODOS_ENTREGADORES = await chamarServidor(
      'apiListarTodosEntregadores',
      TOKEN
    );

    const select = $('entregadorSenha');

    select.innerHTML =
      '<option value="">Selecione um entregador</option>';

    TODOS_ENTREGADORES.forEach(e => {
      const option = document.createElement('option');

      option.value = e.id;
      option.textContent =
        e.nome + (e.ativo ? ' (Ativo)' : ' (Inativo)');

      select.appendChild(option);
    });

  } catch(e) {
    aviso(e.message);
  }
}


// ALTERAR MINHA SENHA
async function alterarMinhaSenha(evento) {
  evento.preventDefault();

  const atual = $('senhaAtual').value;
  const nova = $('novaSenha').value;
  const confirmar = $('confirmarNovaSenha').value;

  if (nova !== confirmar) {
    aviso('As novas senhas não coincidem.');
    return;
  }

  if (nova.length < 6) {
    aviso('A nova senha deve ter pelo menos 6 caracteres.');
    return;
  }

  try {
    await chamarServidor(
      'apiAlterarMinhaSenha',
      TOKEN,
      atual,
      nova
    );

    $('alterarSenhaForm').reset();

    aviso('Sua senha foi alterada com sucesso!');

  } catch(e) {
    aviso(e.message);
  }
}


// REDEFINIR SENHA DO ENTREGADOR
async function redefinirSenhaEntregador(evento) {
  evento.preventDefault();

  const id = $('entregadorSenha').value;
  const nova = $('senhaEntregador').value;
  const confirmar = $('confirmarSenhaEntregador').value;

  if (!id) {
    aviso('Selecione um entregador.');
    return;
  }

  if (nova !== confirmar) {
    aviso('As novas senhas não coincidem.');
    return;
  }

  if (nova.length < 6) {
    aviso('A senha deve ter pelo menos 6 caracteres.');
    return;
  }

  if (!confirm(
    'Deseja realmente redefinir a senha deste entregador?'
  )) {
    return;
  }

  try {
    await chamarServidor(
      'apiRedefinirSenhaEntregador',
      TOKEN,
      id,
      nova
    );

    $('redefinirSenhaForm').reset();

    aviso('Senha do entregador redefinida com sucesso!');

  } catch(e) {
    aviso(e.message);
  }
}


async function consultarHistorico() {
  const dataConsulta = $('dataHistorico').value;
  const lista = $('historicoList');

  if (!dataConsulta) {
    aviso('Selecione uma data para consultar.');
    return;
  }

  lista.innerHTML = '<div class="loading">Consultando histórico...</div>';

  try {
    const entregas = await chamarServidor(
      'apiConsultarHistoricoEntregas',
      TOKEN,
      dataConsulta
    );

    if (!entregas.length) {
      lista.innerHTML =
        '<div class="loading">Nenhuma entrega encontrada nesta data.</div>';
      return;
    }

    lista.innerHTML = entregas.map(e => {
      const entregador = ENTREGADORES.find(
        x => x.id === e.entregadorID
      );

      const nomeEntregador = entregador
        ? entregador.nome
        : 'Entregador';

      const statusClass =
        e.status === 'Entregue' ? 'done' :
        e.status === 'Saiu para entrega' ? 'out' :
        'waiting';

      const mapa =
        'https://www.google.com/maps/search/?api=1&query=' +
        encodeURIComponent(e.endereco);

      const mensagem =
        `MENALMEI DELIVERY\n` +
        `Cliente: ${e.cliente}\n` +
        `Endereço: ${e.endereco}\n` +
        `Referência: ${e.referencia || '-'}\n` +
        `Taxa: ${moeda(e.taxa)}`;

      const telefone = entregador
        ? entregador.telefone
        : '';

      const botaoLocalizador = e.localizador ? `
  <button
    onclick="copiarLocalizador('${encodeURIComponent(e.localizador)}')"
    style="background:#6A1B9A;color:white">
    Copiar Localizador
  </button>
` : '';

const botoesStatusHistorico =
  e.status === 'Aguardando' ? `
    <button
      onclick="alterarStatusHistorico('${escapar(e.id)}','Saiu para entrega')"
      style="background:#E67E22;color:white">
      Saiu para entrega
    </button>
  ` :
  e.status === 'Saiu para entrega' ? `
    <button
      onclick="alterarStatusHistorico('${escapar(e.id)}','Entregue')"
      style="background:#2e7d32;color:white">
      Marcar entregue
    </button>
  ` : '';

      return `
        <article class="delivery-card">

          <div class="delivery-header">
            <div>
              <strong>${escapar(e.cliente)}</strong>
              <div>${escapar(e.hora)}</div>
            </div>

            <span class="status ${statusClass}">
              ${escapar(e.status)}
            </span>
          </div>

          <div class="delivery-details">
            <p><strong>Origem:</strong> ${escapar(e.origem)}</p>
            ${e.localizador ? `<p><strong>Localizador:</strong> ${escapar(e.localizador)}</p>` : ''}
            <p><strong>Endereço:</strong> ${escapar(e.endereco)}</p>
            <p><strong>Referência:</strong> ${escapar(e.referencia || '-')}</p>
            <p><strong>Entregador:</strong> ${escapar(nomeEntregador)}</p>
            <p><strong>Veículo:</strong> ${escapar(e.veiculo)}</p>
            <p><strong>Taxa:</strong> ${moeda(e.taxa)}</p>
            <p><strong>Observação:</strong> ${escapar(e.observacao || '-')}</p>
          </div>

          <div class="delivery-actions">

            ${botaoLocalizador}
	    ${botoesStatusHistorico}
            ${botaoConfirmacao(e.origem)}

            <button onclick="window.open('${mapa}','_blank')">
              Abrir mapa
            </button>

            <button onclick="compartilharWhatsApp('${telefone}','${encodeURIComponent(mensagem)}')">
              WhatsApp
            </button>

          </div>

        </article>
      `;
    }).join('');

  } catch (e) {
    lista.innerHTML = '';
    aviso(e.message);
  }
}




async function alterarStatus(id, status) {

  const ehEntregador = USUARIO?.perfil === 'courier';

  const usaAndroidNativo =
    ehEntregador &&
    window.Android &&
    typeof window.Android.iniciarRastreamento === 'function';

  // Solicitar GPS do Safari imediatamente no clique
  let permissaoGPSWeb = null;

  if (
    status === 'Saiu para entrega' &&
    ehEntregador &&
    !usaAndroidNativo
  ) {

    permissaoGPSWeb = solicitarPermissaoGPSWeb()
      .then(position => ({
        sucesso: true,
        position: position
      }))
      .catch(erro => ({
        sucesso: false,
        erro: erro
      }));
  }

  const mensagem = status === 'Saiu para entrega'
    ? 'Atualizando pedido...'
    : 'Confirmando entrega...';

  mostrarNotificacaoStatus(mensagem);

  try {

    if (
      status === 'Saiu para entrega' ||
      status === 'Entregue'
    ) {

      window.menalmeiAnimacaoEmAndamento = true;

      const card = document.getElementById(
        `cardEntrega-${id}`
      );

      let barra = null;

      if (status === 'Saiu para entrega') {
        barra = card?.querySelector(
          '.barra-progresso-segunda > div'
        );
      }

      if (status === 'Entregue') {
        barra = card?.querySelector(
          '.barra-progresso-terceira > div'
        );
      }

      if (barra) {
        barra.style.transition = 'transform 600ms ease-out';
        barra.style.transform = 'scaleX(1)';

        await new Promise(resolve =>
          setTimeout(resolve, 700)
        );
      }
    }

    await chamarServidor(
      'apiAtualizarStatus',
      TOKEN,
      id,
      status
    );

    window.menalmeiAnimacaoEmAndamento = false;

    await carregarEntregas();
    await atualizarPainel();

    // VERIFICAR RASTREAMENTO
    if (ehEntregador) {

      const resultado = await chamarServidor(
        'apiVerificarRastreamentoAtivo',
        TOKEN
      );

      if (resultado.rastreamentoAtivo) {

        if (usaAndroidNativo) {

          window.Android.iniciarRastreamento(TOKEN);

        } else {

          // GPS pelo Safari ou navegador
          if (permissaoGPSWeb) {

            const permissao = await permissaoGPSWeb;

            if (!permissao.sucesso) {
              throw new Error(
                'Não foi possível acessar sua localização. ' +
                'Verifique a permissão de localização do navegador.'
              );
            }
          }

          iniciarRastreamentoWeb();
        }

      } else {

        if (usaAndroidNativo) {
          window.Android.pararRastreamento();
        } else {
          pararRastreamentoWeb();
        }
      }
    }

  } catch(e) {

    window.menalmeiAnimacaoEmAndamento = false;

    aviso(e.message);

  } finally {

    window.menalmeiAnimacaoEmAndamento = false;

    ocultarNotificacaoStatus();
  }
}





async function copiarLocalizador(codigo) {
  try {
    const localizador = decodeURIComponent(codigo);

    await navigator.clipboard.writeText(localizador);

    aviso('Localizador copiado!');
  } catch(e) {
    aviso('Não foi possível copiar o localizador.');
  }
}

function botaoConfirmacao(origem) {
  if (origem === 'iFood') {
    return `
      <button
        onclick="window.open('https://confirmacao-entrega-propria.ifood.com.br/numero-pedido','_blank')"
        style="background:#d32f2f;color:white">
        Confirmar iFood
      </button>
    `;
  }

  if (origem === '99Food') {
    return `
      <button
        onclick="window.open('https://food-b-h5.99app.com/pt-BR/v2/confirmation-entrega','_blank')"
        style="background:#fbc02d;color:#222">
        Confirmar 99Food
      </button>
    `;
  }

  return '';
}

function abrirCategoriaEntrega(categoria) {

  categoriaEntregaAtiva = categoria;

  const botoes = {
    aguardando: $('btnAguardando'),
    rota: $('btnRota'),
    concluidos: $('btnConcluidos')
  };

  const cores = {
    aguardando: '#E67E22',
    rota: '#1565C0',
    concluidos: '#2E7D32'
  };

  Object.keys(botoes).forEach(chave => {
    botoes[chave].style.opacity =
      chave === categoria ? '1' : '0.55';

    botoes[chave].style.transform =
      chave === categoria ? 'scale(1.03)' : 'scale(1)';
  });

  carregarEntregas();
}

function alternarMenuMais() {

  const menu = $('menuMaisMobile');

  if (!menu) return;

  menu.classList.toggle('hidden');

}

// ==========================================
// MENALMEI DELIVERY - TOKEN FCM ANDROID
// ==========================================

function obterTokenDispositivo() {
    try {
        if (window.Android && typeof window.Android.obterTokenFCM === "function") {
            const token = window.Android.obterTokenFCM();

            if (token) {
                console.log("Token FCM recebido do Android");
                return token;
            }
        }
    } catch (erro) {
        console.error("Erro ao obter token FCM:", erro);
    }

    return null;
}

// ==========================================
// MENALMEI DELIVERY - REGISTRO FCM NO SERVIDOR
// ==========================================

async function registrarTokenFCMAndroid() {
console.log('INICIO REGISTRO FCM');

  if (!USUARIO || USUARIO.perfil !== 'courier') {
  return;
}

  // Tenta aguardar o token FCM ficar disponível no Android
  for (let tentativa = 0; tentativa < 15; tentativa++) {

    const tokenFCM = obterTokenDispositivo();

    if (tokenFCM) {

      try {
        await chamarServidor(
          'apiRegistrarTokenFCM',
          TOKEN,
          tokenFCM
        );

        console.log('Dispositivo registrado para notificações.');

        return;

      } catch (erro) {
        console.error('Erro ao registrar token FCM:', erro);
        return;
      }
    }

    await new Promise(resolve => setTimeout(resolve, 1000));
  }

  console.log('Token FCM ainda não disponível.');
}


/* =================================
   MENALMEI DELIVERY - NEVE DE NATAL
================================= */

function iniciarNeveNatal() {
  const areaNeve = document.getElementById('christmasSnow');

  if (!areaNeve || areaNeve.dataset.iniciado === 'sim') {
    return;
  }

  // Respeita a preferência do aparelho por menos animações
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    return;
  }

  areaNeve.dataset.iniciado = 'sim';

  const quantidade = window.innerWidth <= 700 ? 18 : 35;
  const flocos = ['❄', '❅', '❆'];

  for (let i = 0; i < quantidade; i++) {
    const floco = document.createElement('span');

    floco.className = 'snowflake';
    floco.textContent = flocos[Math.floor(Math.random() * flocos.length)];

    floco.style.left = Math.random() * 100 + '%';
    floco.style.fontSize = (8 + Math.random() * 10) + 'px';
    floco.style.opacity = (0.25 + Math.random() * 0.55).toFixed(2);
    floco.style.animationDuration = (9 + Math.random() * 12) + 's';
    floco.style.animationDelay = (-Math.random() * 20) + 's';

    areaNeve.appendChild(floco);
  }
}


// =====================================
// MODAL - NOVA ENTREGA
// =====================================

function abrirNovaEntrega() {
  const modal = document.getElementById('novaEntregaModal');

  if (!modal) return;

  modal.classList.remove('hidden');
  document.body.style.overflow = 'hidden';

  setTimeout(() => {
    document.getElementById('cliente')?.focus();
  }, 200);
}

function fecharNovaEntrega() {
  const modal = document.getElementById('novaEntregaModal');

  if (!modal) return;

  modal.classList.add('hidden');
  document.body.style.overflow = '';
}

// Fechar modal com ESC
document.addEventListener('keydown', function(event) {
  if (event.key === 'Escape') {
    fecharNovaEntrega();
  }
});

function inicializarMapaMinhaRota() {

  const container = document.getElementById('mapaMinhaRota');

  if (!container) return;

  if (window.mapaMinhaRotaLeaflet) {
    window.mapaMinhaRotaLeaflet.invalidateSize();
    return;
  }

  window.mapaMinhaRotaLeaflet = L.map(container).setView(
    [-23.993, -46.256],
    13
  );

  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap contributors',
    maxZoom: 19
  }).addTo(window.mapaMinhaRotaLeaflet);

}

async function carregarMinhaRota() {

  const status = $('minhaRotaStatus');
  const lista = $('listaMinhaRota');

  status.textContent = 'Carregando sua rota...';
  lista.innerHTML = '';

  try {

    const dados = await chamarServidor(
      'apiObterMinhaRota',
      TOKEN
    );

    window.dadosMinhaRota = dados;

    window.assinaturaMinhaRota = (dados.entregasAtivas || [])
  .map(e => String(e.id))
  .sort()
  .join('|');

    inicializarMapaMinhaRota();
    desenharMapaMinhaRota(dados);

    if (!dados.entregasAtivas || dados.entregasAtivas.length === 0) {

      status.textContent =
        dados.mensagem || 'Você não possui entregas em rota.';

      lista.innerHTML = '';
      return;
    }

    if (!dados.rota || !Array.isArray(dados.rota.ordem)) {

      status.textContent =
        dados.mensagem || dados.erroRota ||
        'Aguardando cálculo da melhor rota.';

      lista.innerHTML = dados.entregasAtivas.map(e => `
        <div class="delivery-card" style="padding:14px;margin-bottom:10px;">
          <strong>${escapar(e.cliente)}</strong>
          <div>${escapar(e.endereco)}</div>
        </div>
      `).join('');

      return;
    }

    status.textContent =
      `${dados.rota.ordem.length} entrega(s) na sua rota`;

    lista.innerHTML = dados.rota.ordem.map((entrega, indice) => `
      <div class="delivery-card" style="
        padding:14px;
        margin-bottom:10px;
        border-left:5px solid #E67E22;
      ">
        <div style="display:flex;align-items:center;gap:10px;">
          <div style="
            width:32px;
            height:32px;
            border-radius:50%;
            background:#E67E22;
            color:white;
            display:flex;
            align-items:center;
            justify-content:center;
            font-weight:800;
          ">${indice + 1}</div>

          <strong>${escapar(entrega.cliente)}</strong>
        </div>

        <div style="margin-top:10px;">
          ${escapar(entrega.endereco)}
        </div>
<button
  onclick="abrirEntregaNoMaps('${encodeURIComponent(entrega.endereco).replace(/'/g, '%27')}')"
  style="
    margin-top:12px;
    width:100%;
    padding:11px;
    border:0;
    border-radius:10px;
    background:#765087;
    color:white;
    font-weight:700;
    cursor:pointer;
  ">
  🗺️ Abrir Rota no Maps
</button>

      </div>
    `).join('');

  } catch (erro) {

    console.error('Erro ao carregar minha rota:', erro);

    status.textContent =
      erro.message || 'Não foi possível carregar sua rota.';

    lista.innerHTML = '';

  }

}

async function verificarAtualizacaoMinhaRota() {

  if (!TOKEN || !USUARIO || USUARIO.perfil !== 'courier') return;

  const abaAtiva = document.querySelector('.tab-content:not(.hidden)');
  if (!abaAtiva || abaAtiva.id !== 'minhaRota') return;

  const agora = Date.now();

  if (window.verificacaoMinhaRotaEmAndamento) return;
  if (agora - window.ultimaVerificacaoMinhaRota < 10000) return;

  window.ultimaVerificacaoMinhaRota = agora;
  window.verificacaoMinhaRotaEmAndamento = true;

  try {
    const dados = await chamarServidor('apiVerificarMinhaRota', TOKEN);
    const novaAssinatura = String(dados.assinatura || '');

    if (window.assinaturaMinhaRota === null) {
      window.assinaturaMinhaRota = novaAssinatura;
      return;
    }

    if (novaAssinatura !== window.assinaturaMinhaRota) {
      console.log('[ROTA] Alteração detectada. Atualizando sua rota...');
      await carregarMinhaRota();
    }

  } catch (erro) {
    console.error('[ROTA] Erro ao verificar atualizações:', erro);

  } finally {
    window.verificacaoMinhaRotaEmAndamento = false;
  }
}

function abrirEntregaNoMaps(enderecoCodificado) {
  const url = 'https://www.google.com/maps/dir/?api=1&destination='
    + enderecoCodificado;

  window.open(url, '_blank');
}

function desenharMapaMinhaRota(dados) {

  const mapa = window.mapaMinhaRotaLeaflet;

  if (!mapa) return;

  // Limpar desenho anterior
  if (window.camadasMinhaRota) {
    mapa.removeLayer(window.camadasMinhaRota);
  }

  window.camadasMinhaRota = L.layerGroup().addTo(mapa);

  const pontos = [];

  // Posição atual do entregador
  if (
    Number.isFinite(Number(dados.latitude)) &&
    Number.isFinite(Number(dados.longitude))
  ) {

    const atual = [
      Number(dados.latitude),
      Number(dados.longitude)
    ];

    pontos.push(atual);

    L.circleMarker(atual, {
      radius: 10,
      color: '#ffffff',
      weight: 3,
      fillColor: '#765087',
      fillOpacity: 1
    })
    .bindPopup('Sua localização')
    .addTo(window.camadasMinhaRota);

  }

  // Caminho calculado
  const coordenadas = dados.rota?.coordenadas;

  if (Array.isArray(coordenadas) && coordenadas.length > 1) {

    const caminho = coordenadas
      .filter(p =>
        Array.isArray(p) &&
        Number.isFinite(Number(p[0])) &&
        Number.isFinite(Number(p[1]))
      )
      .map(p => [Number(p[0]), Number(p[1])]);

    if (caminho.length > 1) {

      L.polyline(caminho, {
        color: '#E67E22',
        weight: 6,
        opacity: 0.9,
        lineCap: 'round',
        lineJoin: 'round'
      }).addTo(window.camadasMinhaRota);

      pontos.push(...caminho);

    }

  }

  // Entregas numeradas na ordem otimizada
  const ordem = dados.rota?.ordem || [];

  ordem.forEach((entrega, indice) => {

    const latitude = Number(entrega.latitude);
    const longitude = Number(entrega.longitude);

    if (
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude)
    ) return;

    const posicao = [latitude, longitude];

    pontos.push(posicao);

    const icone = L.divIcon({
      className: '',
      html: `
        <div style="
          width:32px;
          height:32px;
          border-radius:50%;
          background:#E67E22;
          border:3px solid white;
          color:white;
          display:flex;
          align-items:center;
          justify-content:center;
          font-size:15px;
          font-weight:800;
          box-shadow:0 2px 8px rgba(0,0,0,.4);
        ">${indice + 1}</div>
      `,
      iconSize: [38, 38],
      iconAnchor: [19, 19]
    });

    const marcador = L.marker(posicao, {
      icon: icone
    }).addTo(window.camadasMinhaRota);

    const popup = document.createElement('div');

    const titulo = document.createElement('strong');
    titulo.textContent = `Entrega ${indice + 1}`;

    const cliente = document.createElement('div');
    cliente.textContent = entrega.cliente || 'Cliente';

    popup.appendChild(titulo);
    popup.appendChild(cliente);

    marcador.bindPopup(popup);

  });

  // Enquadrar todos os pontos no mapa
  if (pontos.length > 0) {

    mapa.fitBounds(pontos, {
      padding: [30, 30],
      maxZoom: 16
    });

  }

  setTimeout(() => mapa.invalidateSize(), 150);

}

function inicializarMapaEntregadores() {

  const container = document.getElementById('mapaEntregadores');

  if (!container) return;

  if (window.mapaLeaflet) {
    window.mapaLeaflet.invalidateSize();
    return;
  }

  window.mapaLeaflet = L.map(container).setView(
    [-23.993, -46.256],
    13
  );

  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap contributors',
    maxZoom: 19
  }).addTo(window.mapaLeaflet);

  const botao = document.createElement('button');

  botao.type = 'button';
  botao.className = 'botao-expandir-mapa';
  botao.innerHTML = '⛶';
  botao.title = 'Expandir mapa';

  botao.onclick = alternarExpandirMapa;

  container.appendChild(botao);
// Botão para centralizar os entregadores
const botaoCentralizar = document.createElement('button');

botaoCentralizar.type = 'button';
botaoCentralizar.className = 'botao-centralizar-mapa';
botaoCentralizar.innerHTML = '◎';
botaoCentralizar.title = 'Centralizar entregadores';

botaoCentralizar.onclick = centralizarEntregadoresMapa;

container.appendChild(botaoCentralizar);
}


function alternarExpandirMapa() {

  const container = document.getElementById('mapaEntregadores');

  if (!container) return;

  container.classList.toggle('expandido');

  const expandido = container.classList.contains('expandido');

  const botao = container.querySelector('.botao-expandir-mapa');

  if (botao) {
    botao.innerHTML = expandido ? '✕' : '⛶';
    botao.title = expandido
      ? 'Fechar mapa ampliado'
      : 'Expandir mapa';
  }

  setTimeout(() => {
    if (window.mapaLeaflet) {
      window.mapaLeaflet.invalidateSize();
    }
  }, 250);
}

// ==========================================
// MARCADORES DOS ENTREGADORES NO MAPA
// ==========================================

window.marcadoresEntregadores = {};

const coresEntregadoresMapa = [
  '#765087',
  '#E67E22',
  '#1565C0',
  '#2E9D63',
  '#C0392B'
];


function atualizarMarcadorEntregador(entregador) {

  if (!window.mapaLeaflet) return;

  if (
    !entregador ||
    !entregador.id ||
    !Number.isFinite(Number(entregador.latitude)) ||
    !Number.isFinite(Number(entregador.longitude))
  ) {
    return;
  }

  const id = String(entregador.id);

  const latitude = Number(entregador.latitude);
  const longitude = Number(entregador.longitude);

  if (latitude < -90 || latitude > 90 ||
      longitude < -180 || longitude > 180) {
    return;
  }

  let marcador = window.marcadoresEntregadores[id];

  if (!marcador) {

    const quantidade = Object.keys(
      window.marcadoresEntregadores
    ).length;

    const cor = coresEntregadoresMapa[
      quantidade % coresEntregadoresMapa.length
    ];

    marcador = L.circleMarker(
      [latitude, longitude],
      {
        radius: 9,
        color: '#ffffff',
        weight: 3,
        fillColor: cor,
        fillOpacity: 1
      }
    ).addTo(window.mapaLeaflet);

    window.marcadoresEntregadores[id] = marcador;

  } else {

    marcador.setLatLng([latitude, longitude]);

  }

  // Identificação do entregador
  const popup = document.createElement('div');

  const nome = document.createElement('strong');
  nome.textContent = entregador.nome || 'Entregador';

  const veiculo = document.createElement('div');
  veiculo.textContent = entregador.veiculo || 'Veículo não informado';

  popup.appendChild(nome);
  popup.appendChild(veiculo);

  marcador.bindPopup(popup);
}

// ==========================================
// TRAJETOS DOS ENTREGADORES NO MAPA
// ==========================================

window.trajetosEntregadores = {};

// ==========================================
// ROTAS FUTURAS ATÉ OS CLIENTES
// ==========================================

window.rotasFuturasEntregadores = {};

window.ultimaConsultaRotaEntregadores = {};

window.consultasRotaEmAndamento = {};

function atualizarRotaFuturaEntregador(entregadorID, coordenadas) {

  if (!window.mapaLeaflet) return;
  if (!entregadorID || !Array.isArray(coordenadas)) return;

  const pontos = coordenadas
    .filter(p =>
      Array.isArray(p) &&
      Number.isFinite(Number(p[0])) &&
      Number.isFinite(Number(p[1])) &&
      Number(p[0]) >= -90 &&
      Number(p[0]) <= 90 &&
      Number(p[1]) >= -180 &&
      Number(p[1]) <= 180
    )
    .map(p => [
      Number(p[0]),
      Number(p[1])
    ]);

  if (pontos.length < 2) return;

  const id = String(entregadorID);

  let rota = window.rotasFuturasEntregadores[id];

  if (!rota) {

    rota = L.polyline(pontos, {
      color: '#E67E22',
      weight: 5,
      opacity: 0.95,
      lineCap: 'round',
      lineJoin: 'round'
    }).addTo(window.mapaLeaflet);

    window.rotasFuturasEntregadores[id] = rota;

  } else {

    rota.setLatLngs(pontos);

  }

  rota.bringToFront();
}

function atualizarMarcadoresClientesRota(entregadorID, ordem) {

  if (!window.mapaLeaflet) return;
  if (!entregadorID || !Array.isArray(ordem)) return;

  window.marcadoresClientesRotas =
    window.marcadoresClientesRotas || {};

  const id = String(entregadorID);

  // Remover marcadores anteriores deste entregador
  const anteriores = window.marcadoresClientesRotas[id] || [];

  anteriores.forEach(marcador => {
    window.mapaLeaflet.removeLayer(marcador);
  });

  const novos = [];

  ordem.forEach((cliente, indice) => {

    const latitude = Number(cliente.latitude);
    const longitude = Number(cliente.longitude);

    if (
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      latitude < -90 || latitude > 90 ||
      longitude < -180 || longitude > 180
    ) {
      return;
    }

    const numero = indice + 1;

    const icone = L.divIcon({
      className: '',
      html: `
        <div style="
          width:32px;
          height:32px;
          border-radius:50%;
          background:#E67E22;
          border:3px solid #ffffff;
          color:#ffffff;
          display:flex;
          align-items:center;
          justify-content:center;
          font-size:15px;
          font-weight:800;
          box-shadow:0 2px 8px rgba(0,0,0,0.4);
        ">${numero}</div>
      `,
      iconSize: [38, 38],
      iconAnchor: [19, 19],
      popupAnchor: [0, -18]
    });

    const marcador = L.marker(
      [latitude, longitude],
      { icon: icone }
    ).addTo(window.mapaLeaflet);

    const popup = document.createElement('div');

    const titulo = document.createElement('strong');
    titulo.textContent = `Entrega ${numero}`;

    const nome = document.createElement('div');
    nome.textContent = cliente.cliente || 'Cliente';

    popup.appendChild(titulo);
    popup.appendChild(nome);

    marcador.bindPopup(popup);

    novos.push(marcador);
  });

  window.marcadoresClientesRotas[id] = novos;
}

function calcularDistanciaEntrePontos(lat1, lon1, lat2, lon2) {

  const raio = 6371000;
  const rad = valor => valor * Math.PI / 180;

  const dLat = rad(lat2 - lat1);
  const dLon = rad(lon2 - lon1);

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(lat1)) *
    Math.cos(rad(lat2)) *
    Math.sin(dLon / 2) ** 2;

  return raio * 2 * Math.atan2(
    Math.sqrt(a),
    Math.sqrt(1 - a)
  );
}


async function consultarRotasFuturasMapa(entregadores) {

  if (!Array.isArray(entregadores)) return;
  if (entregadores.length === 0) return;

  if (window.consultaRotasFuturasEmAndamento) return;

  const agora = Date.now();

  // Intervalo mínimo entre consultas: 120 segundos
  if (
    agora - (window.ultimaConsultaRotaGeral || 0) < 120000
  ) {
    return;
  }

  let precisaAtualizar = false;

  entregadores.forEach(entregador => {

    if (!entregador.id) return;

    const id = String(entregador.id);

    const assinatura = (entregador.entregasAtivas || [])
      .map(e => String(e.id))
      .sort()
      .join('|');

    const anterior = window.ultimaConsultaRotaEntregadores[id];

    if (!anterior) {
      precisaAtualizar = true;
      return;
    }

    if (anterior.assinatura !== assinatura) {
      precisaAtualizar = true;
      return;
    }

    const distancia = calcularDistanciaEntrePontos(
      anterior.latitude,
      anterior.longitude,
      Number(entregador.latitude),
      Number(entregador.longitude)
    );

    // Recalcular quando o entregador avançar pelo menos 100 metros
    if (distancia >= 100) {
      precisaAtualizar = true;
    }
  });

  if (!precisaAtualizar) return;

  window.consultaRotasFuturasEmAndamento = true;

  try {

    const resultado = await chamarServidor(
      'apiObterRotasFuturas',
      TOKEN
    );

    if (!Array.isArray(resultado)) return;

    resultado.forEach(rota => {

      if (rota.erro || !rota.entregadorID) {
        console.warn(
          '[ROTAS FUTURAS]',
          rota.erro || 'Entregador não identificado'
        );
        return;
      }

      atualizarRotaFuturaEntregador(
        rota.entregadorID,
        rota.coordenadas
      );

atualizarMarcadoresClientesRota(
  rota.entregadorID,
  rota.ordem
);
    });

    // Guardar a posição e os destinos usados no cálculo
    entregadores.forEach(entregador => {

      if (!entregador.id) return;

      const id = String(entregador.id);

      window.ultimaConsultaRotaEntregadores[id] = {
        latitude: Number(entregador.latitude),
        longitude: Number(entregador.longitude),
        assinatura: (entregador.entregasAtivas || [])
          .map(e => String(e.id))
          .sort()
          .join('|')
      };
    });

    window.ultimaConsultaRotaGeral = Date.now();

  } catch (erro) {

    console.error(
      '[ROTAS FUTURAS] Erro ao consultar:',
      erro
    );

  } finally {

    window.consultaRotasFuturasEmAndamento = false;

  }
}


function atualizarTrajetoEntregador(entregadorID, coordenadas) {

  if (!window.mapaLeaflet) return;

  if (!entregadorID || !Array.isArray(coordenadas)) return;

  const id = String(entregadorID);

  const pontosValidos = coordenadas
    .filter(p =>
      Number.isFinite(Number(p.latitude)) &&
      Number.isFinite(Number(p.longitude)) &&
      Number(p.latitude) >= -90 &&
      Number(p.latitude) <= 90 &&
      Number(p.longitude) >= -180 &&
      Number(p.longitude) <= 180
    )
    .map(p => ({
      latitude: Number(p.latitude),
      longitude: Number(p.longitude)
    }));

  // Calcular distância entre dois pontos em metros
  function distanciaMetros(p1, p2) {

    const R = 6371000;

    const rad = valor => valor * Math.PI / 180;

    const dLat = rad(p2.latitude - p1.latitude);
    const dLon = rad(p2.longitude - p1.longitude);

    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(rad(p1.latitude)) *
      Math.cos(rad(p2.latitude)) *
      Math.sin(dLon / 2) ** 2;

    return R * 2 * Math.atan2(
      Math.sqrt(a),
      Math.sqrt(1 - a)
    );
  }

  // Filtrar oscilações menores que 15 metros
  const pontosFiltrados = [];

  if (pontosValidos.length > 0) {

    pontosFiltrados.push(pontosValidos[0]);

    for (let i = 1; i < pontosValidos.length; i++) {

      const ultimoAceito =
        pontosFiltrados[pontosFiltrados.length - 1];

      const distancia = distanciaMetros(
        ultimoAceito,
        pontosValidos[i]
      );

      if (distancia >= 25) {
        pontosFiltrados.push(pontosValidos[i]);
      }
    }
  }

  const pontos = pontosFiltrados.map(p => [
    p.latitude,
    p.longitude
  ]);

  let trajeto = window.trajetosEntregadores[id];

  // Menos de dois pontos: remover qualquer linha anterior
  if (pontos.length < 2) {

    if (trajeto) {
      window.mapaLeaflet.removeLayer(trajeto);
      delete window.trajetosEntregadores[id];
    }

    return;
  }

  const marcador = window.marcadoresEntregadores[id];

  const cor = marcador
    ? marcador.options.fillColor
    : '#765087';

  if (!trajeto) {

    trajeto = L.polyline(pontos, {
      color: cor,
      weight: 5,
      opacity: 0.8,
      lineCap: 'round',
      lineJoin: 'round'
    }).addTo(window.mapaLeaflet);

    window.trajetosEntregadores[id] = trajeto;

  } else {

    trajeto.setLatLngs(pontos);

  }
}


function centralizarEntregadoresMapa() {

  if (!window.mapaLeaflet) return;

  const camadas = [
    ...Object.values(window.marcadoresEntregadores || {}),
    ...Object.values(window.trajetosEntregadores || {})
  ];

  if (camadas.length === 0) {
    window.mapaLeaflet.setView([-23.993, -46.256], 13);
    return;
  }

  const grupo = L.featureGroup(camadas);
  const limites = grupo.getBounds();

  if (limites.isValid()) {
    window.mapaLeaflet.fitBounds(limites, {
      padding: [50, 50],
      maxZoom: 16
    });
  }
}

// ==========================================
// ATUALIZAÇÃO DO RASTREAMENTO EM TEMPO REAL
// ==========================================

// ==========================================
// ATUALIZAÇÃO DO RASTREAMENTO
// ==========================================

let ultimaConsultaMapa = 0;
let consultaMapaEmAndamento = false;

async function atualizarMapaEntregadores() {

  if (!TOKEN || !USUARIO) return;
  if (USUARIO.perfil !== 'admin') return;
  if (!window.mapaLeaflet) return;

  const agora = Date.now();

  if (consultaMapaEmAndamento) return;
  if (agora - ultimaConsultaMapa < 10000) return;

  consultaMapaEmAndamento = true;
  ultimaConsultaMapa = agora;

  try {

    const entregadores = await chamarServidor(
      'apiObterLocalizacoesAtivas',
      TOKEN
    );

    if (!Array.isArray(entregadores)) return;
const lista = document.getElementById('listaEntregadoresMapa');
const status = document.getElementById('rastreamentoStatus');

if (status) {
  status.textContent = entregadores.length === 0
    ? 'Nenhum entregador em rota no momento.'
    : `${entregadores.length} entregador(es) em rota.`;
}

if (lista) {
  lista.innerHTML = '';

  if (entregadores.length === 0) {
    lista.textContent = 'Nenhum entregador localizado.';
  } else {
    entregadores.forEach(entregador => {
      const item = document.createElement('div');

      item.textContent =
        `${entregador.nome} • ${entregador.veiculo}`;

      lista.appendChild(item);
    });
  }
}

    const ativos = new Set();

    entregadores.forEach(entregador => {

      if (!entregador.id) return;

      const id = String(entregador.id);
      ativos.add(id);

      atualizarMarcadorEntregador(entregador);

      atualizarTrajetoEntregador(
        id,
        entregador.trajeto
      );

    });

    // Remover marcadores de quem não está mais em rota
    Object.keys(window.marcadoresEntregadores || {})
      .forEach(id => {

        if (!ativos.has(id)) {

          window.mapaLeaflet.removeLayer(
            window.marcadoresEntregadores[id]
          );

          delete window.marcadoresEntregadores[id];
        }
      });

    // Remover trajetos de quem não está mais em rota
    Object.keys(window.trajetosEntregadores || {})
      .forEach(id => {

        if (!ativos.has(id)) {

          window.mapaLeaflet.removeLayer(
            window.trajetosEntregadores[id]
          );

          delete window.trajetosEntregadores[id];
        }
      });

// Remover rotas futuras de quem não está mais em rota
Object.keys(window.rotasFuturasEntregadores || {})
  .forEach(id => {

    if (!ativos.has(id)) {

      window.mapaLeaflet.removeLayer(
        window.rotasFuturasEntregadores[id]
      );

      delete window.rotasFuturasEntregadores[id];

// Remover marcadores dos clientes
const marcadores =
  window.marcadoresClientesRotas?.[id] || [];

marcadores.forEach(marcador => {
  window.mapaLeaflet.removeLayer(marcador);
});

delete window.marcadoresClientesRotas?.[id];

      delete window.ultimaConsultaRotaEntregadores[id];

      window.ultimaConsultaRotaGeral = 0;
    }
  });

// Consultar rotas futuras sem bloquear a atualização do GPS
consultarRotasFuturasMapa(entregadores);

  } catch (erro) {

    console.error(
      '[RASTREAMENTO] Erro ao atualizar mapa:',
      erro
    );

  } finally {

    consultaMapaEmAndamento = false;

  }
}


// ==========================================
// RASTREAMENTO GPS PELO NAVEGADOR (iOS)
// ==========================================

window.menalmeiWatchGPS = null;


function iniciarRastreamentoWeb() {

  if (!navigator.geolocation) {
    aviso('Este navegador não oferece suporte à localização.');
    return;
  }

  if (!window.isSecureContext) {
    aviso('O rastreamento GPS exige uma conexão segura HTTPS.');
    return;
  }

  if (window.menalmeiWatchGPS !== null) {
    return;
  }

  window.menalmeiUltimoEnvioGPS = 0;
  window.menalmeiEnvioGPSEmAndamento = false;

  window.menalmeiWatchGPS = navigator.geolocation.watchPosition(

    async function(posicao) {

      const agora = Date.now();

      if (window.menalmeiEnvioGPSEmAndamento) return;

      if (agora - window.menalmeiUltimoEnvioGPS < 10000) return;

      window.menalmeiEnvioGPSEmAndamento = true;
      window.menalmeiUltimoEnvioGPS = agora;

      try {

        await chamarServidor(
          'apiRegistrarLocalizacao',
          TOKEN,
          posicao.coords.latitude,
          posicao.coords.longitude,
          posicao.coords.accuracy
        );

      } catch (erro) {

        console.error(
          '[GPS WEB] Erro ao enviar localização:',
          erro
        );

      } finally {

        window.menalmeiEnvioGPSEmAndamento = false;

      }

    },

    function(erro) {

      console.error('[GPS WEB] Erro de localização:', erro);

      if (erro.code === 1) {
        aviso('Permita o acesso à localização nas configurações do Safari.');
      } else if (erro.code === 2) {
        aviso('Não foi possível obter sua localização.');
      } else if (erro.code === 3) {
        console.warn('[GPS WEB] Tempo limite ao obter localização.');
      }

      pararRastreamentoWeb();

    },

    {
      enableHighAccuracy: true,
      maximumAge: 5000,
      timeout: 20000
    }

  );

  console.log('[GPS WEB] Rastreamento iniciado.');
}



function pararRastreamentoWeb() {

  if (window.menalmeiWatchGPS !== null) {

    navigator.geolocation.clearWatch(
      window.menalmeiWatchGPS
    );

    window.menalmeiWatchGPS = null;
  }

  console.log('[GPS WEB] Rastreamento encerrado.');
}


function solicitarPermissaoGPSWeb() {

  return new Promise((resolve, reject) => {

    if (!navigator.geolocation) {
      reject(new Error('Localização não disponível neste navegador.'));
      return;
    }

    navigator.geolocation.getCurrentPosition(

      position => {
        resolve(position);
      },

      erro => {
        reject(erro);
      },

      {
        enableHighAccuracy: true,
        maximumAge: 0,
        timeout: 20000
      }

    );

  });
}
