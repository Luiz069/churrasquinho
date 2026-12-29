// ================= FIREBASE =================

const firebaseConfig = {
  apiKey: "AIzaSyAcv5sSPj2yUtw0CUJHbZpF0TTfEyshyiQ",

  authDomain: "churrasquinho-7b2d2.firebaseapp.com",

  projectId: "churrasquinho-7b2d2",

  storageBucket: "churrasquinho-7b2d2.firebasestorage.app",

  messagingSenderId: "506815282983",

  appId: "1:506815282983:web:92d14f09bafa15e2d03302",

  measurementId: "G-V0TWG5Y0H8",
};

if (!firebase.apps.length) {
  firebase.initializeApp(firebaseConfig);
}

const auth = firebase.auth();

const db = firebase.firestore();

// 🚪 LOGOUT

function sair() {
  localStorage.removeItem("usuario");

  mostrarToast("Dados removidos deste aparelho!");

  // O site abre direto no cardápio, como visitante.
  window.location.href = "index.html";
}

// ========== TESTE COD Nfrango ==========

// Máscara inteligente

const inputTelefone = document.getElementById("telefone");

if (inputTelefone) {
  inputTelefone.addEventListener("input", (e) => {
    let v = e.target.value.replace(/\D/g, "");

    if (v.length > 11) v = v.slice(0, 11);

    if (v.length > 6) v = v.replace(/(\d{2})(\d{5})(\d+)/, "($1) $2-$3");
    else if (v.length > 2) v = v.replace(/(\d{2})(\d+)/, "($1) $2");
    else if (v.length > 0) v = v.replace(/(\d+)/, "($1");

    e.target.value = v;
  });
}

// LOGIN

function entrar() {
  let nome = document.getElementById("nome").value;

  let telefone = document.getElementById("telefone").value.replace(/\D/g, "");

  if (!nome || !telefone) {
    alert("Preencha tudo!");

    return;
  }

  const user = {
    nome,

    telefone,

    pedidos: JSON.parse(localStorage.getItem("pedidos")) || [],
  };

  mostrarToast("Login realizado com sucesso!");

  // salva usuário

  localStorage.setItem("usuario", JSON.stringify(user));

  // esconde login

  document.getElementById("loginBox").style.display = "none";

  // mostra app

  document.getElementById("app").classList.remove("hidden");

  iniciarApp();
}


// ================= HORÁRIO DE FUNCIONAMENTO =================
// O horário é editável no painel admin (Horários de Funcionamento)
// e fica salvo em config/horarios no Firestore. Se não der para
// carregar, vale o padrão: terça a domingo, das 19h às 23h.
let configHorario = {
  dias: [0, 2, 3, 4, 5, 6], // dom, ter, qua, qui, sex, sáb
  abertura: "19:00",
  fechamento: "23:00",
  datasFechadas: [],
};
const NOMES_DIAS = [
  "domingo",
  "segunda",
  "terça",
  "quarta",
  "quinta",
  "sexta",
  "sábado",
];

function horaParaMinutos(hora) {
  const [h, m] = String(hora || "0:0").split(":").map(Number);
  return h * 60 + (m || 0);
}

function formatarHora(hora) {
  const [h, m] = String(hora).split(":");
  return m && m !== "00" ? `${Number(h)}h${m}` : `${Number(h)}h`;
}

function carregarHorarioFuncionamento() {
  db.collection("config")
    .doc("horarios")
    .get()
    .then((doc) => {
      if (doc.exists) {
        configHorario = { ...configHorario, ...doc.data() };
      }
      atualizarStatusFuncionamento();
    })
    .catch(() => {
      // sem acesso à configuração: mantém o horário padrão
      atualizarStatusFuncionamento();
    });
}

function agoraSaoPaulo() {
  const partes = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Sao_Paulo",
    weekday: "short",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(new Date());

  const mapa = {};

  partes.forEach((parte) => (mapa[parte.type] = parte.value));

  const dias = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

  return {
    dia: dias[mapa.weekday],
    data: `${mapa.year}-${mapa.month}-${mapa.day}`,
    minutos: (Number(mapa.hour) % 24) * 60 + Number(mapa.minute),
  };
}

function dataISOdaquiA(dias) {
  const { data } = agoraSaoPaulo();
  const base = new Date(`${data}T12:00:00Z`);
  base.setUTCDate(base.getUTCDate() + dias);
  return base.toISOString().slice(0, 10);
}

function estaAberto() {
  const { dia, data, minutos } = agoraSaoPaulo();

  return (
    configHorario.dias.includes(dia) &&
    !configHorario.datasFechadas.includes(data) &&
    minutos >= horaParaMinutos(configHorario.abertura) &&
    minutos < horaParaMinutos(configHorario.fechamento)
  );
}

function proximaAbertura() {
  const { dia, minutos } = agoraSaoPaulo();
  const hora = formatarHora(configHorario.abertura);

  for (let i = 0; i < 14; i++) {
    const diaTeste = (dia + i) % 7;

    if (!configHorario.dias.includes(diaTeste)) continue;

    if (configHorario.datasFechadas.includes(dataISOdaquiA(i))) continue;

    if (i === 0 && minutos >= horaParaMinutos(configHorario.abertura)) continue;

    if (i === 0) return `hoje às ${hora}`;

    if (i === 1) return `amanhã às ${hora}`;

    return `${NOMES_DIAS[diaTeste]} às ${hora}`;
  }

  return `às ${hora}`;
}

function atualizarStatusFuncionamento() {
  const caixa = document.getElementById("status-funcionamento");

  if (!caixa) return;

  const texto = caixa.querySelector(".status-texto");

  if (estaAberto()) {
    caixa.classList.add("aberto");

    caixa.classList.remove("fechado");

    if (texto) {
      texto.innerText = `Aberto agora · até às ${formatarHora(configHorario.fechamento)}`;
    }
  } else {
    caixa.classList.add("fechado");

    caixa.classList.remove("aberto");

    if (texto) {
      texto.innerText = `Fechado agora · abrimos ${proximaAbertura()}`;
    }
  }
}

// ================= INICIAR APP =================

function iniciarApp() {
  document.getElementById("loginBox").style.display = "none";

  document.getElementById("app").classList.remove("hidden");

  // pega usuário salvo
  const user = JSON.parse(localStorage.getItem("usuario"));

  // ================= NOME PERFIL =================

  const spanNome = document.getElementById("cliente-nome");

  if (spanNome) {
    spanNome.innerText = user ? user.nome : "Visitante";
  }

  // ================= BANNER NOME =================

  const bannerNome = document.getElementById("banner-nome");

  if (bannerNome) {
    bannerNome.innerText = user ? `${user.nome}! 👋` : "Olá! 👋";
  }

  // ================= INPUTS CARRINHO =================

  const inputNome = document.getElementById("c-nome");

  const inputTelefone = document.getElementById("c-numero");

  if (user) {
    // preenche nome

    if (inputNome) {
      inputNome.value = user.nome;
    }

    // preenche telefone

    if (inputTelefone) {
      inputTelefone.value = user.telefone;
    }
  }

  // ==================================================
  // =========== FECHAR MODAIS AO INICIAR =============
  const modalItem = document.getElementById("modalItem");
  const modalBebida = document.getElementById("modalBebida");
  const modalEditarPerfil = document.getElementById("modalEditarPerfil");

  if (modalItem) {
    modalItem.style.display = "none";
  }

  if (modalBebida) {
    modalBebida.style.display = "none";
  }

  if (modalEditarPerfil) {
    modalEditarPerfil.classList.remove("active");
  }

  // ================= RENDERS =================

  atualizarStatusFuncionamento();

  carregarHorarioFuncionamento();

  setInterval(atualizarStatusFuncionamento, 60000);

  iniciarCardapioFirebase();
  renderCarrinho();
  carregarDadosPerfil();
  carregarHistorico();
}

// ====================================

// ================= CARRINHO (AGORA PERSISTENTE) =================

// 🔥 Carrega do localStorage

let carrinho = JSON.parse(localStorage.getItem("carrinho")) || [];

function salvarCarrinho() {
  localStorage.setItem("carrinho", JSON.stringify(carrinho));
}

// ================= VARIÁVEIS DO MODAL =================

let itemAtual = {};

let qtdModal = 1;

let extras = {
  bacon: false,
  queijo: false,
  frango: false,
  calabresa: false,
  ovo: false,
  carneCaseira: false,
  carneIndustrial: false,
  catupiry: false,
};

const precosExtras = {
  bacon: 4.0,
  queijo: 3.0,
  frango: 4.0,
  calabresa: 3.0,
  ovo: 3.0,
  carneCaseira: 4.0,
  carneIndustrial: 3.0,
  catupiry: 4.0,
};

let valorPagamento = "";

let metodoConsumo = ""; // 👈 Nfrango

// ================= MODAL PRODUTO =================

function abrirModal(nome, preco, desc, imagem) {
  itemAtual = {
    nome,
    preco,
    desc,
    imagem,
  };

  qtdModal = 1;

  extras = {
    bacon: false,
    queijo: false,
    frango: false,
    calabresa: false,
    ovo: false,
    carneCaseira: false,
    carneIndustrial: false,
    catupiry: false,
  };

  setTimeout(() => {
    document
      .querySelectorAll('.adicionais-container input[type="checkbox"]')
      .forEach((checkbox) => {
        checkbox.checked = false;
      });
  }, 50);

  document.getElementById("m-nome").innerText = nome;

  document.getElementById("m-desc").innerText = desc;

  document.getElementById("m-img").src = imagem;

  document.getElementById("m-obs").value = "";

  // atualiza apenas quantidade
  document.getElementById("m-qtd-val").innerText = qtdModal;

  // subtotal inicial
  document.getElementById("m-subtotal").innerText = itemAtual.preco.toFixed(2);

  document.getElementById("modalItem").style.display = "flex";
}

function mudarQtdModal(val) {
  if (qtdModal + val >= 1) {
    qtdModal += val;

    atualizarInterfaceModal();
  }
}

function capturarExtras() {
  extras.bacon = document.getElementById("extra-bacon")?.checked || false;

  extras.queijo = document.getElementById("extra-queijo")?.checked || false;

  extras.frango = document.getElementById("extra-frango")?.checked || false;

  extras.ovo = document.getElementById("extra-ovo")?.checked || false;

  extras.carneCaseira =
    document.getElementById("extra-carneCaseira")?.checked || false;

  extras.carneIndustrial =
    document.getElementById("extra-carneIndustrial")?.checked || false;

  extras.catupiry = document.getElementById("extra-catupiry")?.checked || false;

  extras.calabresa =
    document.getElementById("extra-calabresa")?.checked || false;
}

function atualizarInterfaceModal() {
  capturarExtras();

  let custoExtras = 0;

  Object.keys(extras).forEach((key) => {
    if (extras[key]) {
      custoExtras += precosExtras[key];
    }
  });

  let total = (itemAtual.preco + custoExtras) * qtdModal;

  document.getElementById("m-qtd-val").innerText = qtdModal;

  document.getElementById("m-subtotal").innerText = total.toFixed(2);
}

function fecharModal() {
  document.getElementById("modalItem").style.display = "none";
}

// ================= MODAL BEBIDAS =================

let bebidaSelecionada = null;
let qtdBebida = 1;

function abrirModalBebidas(nome, imagem, opcoes = []) {
  itemAtual = { nome, imagem };
  bebidaSelecionada = null;
  qtdBebida = 1;

  document.getElementById("m-nome-bebida").innerText = nome;
  document.getElementById("m-img-bebida").src = imagem;
  document.getElementById("bebida-qtd").innerText = qtdBebida;

  const container = document.getElementById("bebida-opcoes");
  container.innerHTML = "";

  if (!opcoes.length) {
    const vazio = document.createElement("p");
    vazio.className = "menu-status";
    vazio.textContent = "Nenhuma bebida disponível nesta categoria.";
    container.appendChild(vazio);
  }

  opcoes.forEach((op) => {
    const preco = Number(op.preco || 0);
    const linha = document.createElement("label");
    linha.className = "add-card";

    const esquerda = document.createElement("div");
    esquerda.className = "add-left";

    const seletor = document.createElement("div");
    seletor.className = "checkbox-custom";

    const input = document.createElement("input");
    input.className = "bebida-checkbox";
    input.type = "checkbox";
    input.addEventListener("change", () => selecionarBebida(input, op.nome, preco));

    const marca = document.createElement("span");
    seletor.append(input, marca);

    const texto = document.createElement("span");
    texto.className = "add-texto";
    texto.textContent = op.nome || "Bebida";

    esquerda.append(seletor, texto);

    const valor = document.createElement("span");
    valor.className = "add-preco";
    valor.textContent = `+ R$ ${preco.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

    linha.append(esquerda, valor);
    container.appendChild(linha);
  });

  document.getElementById("m-total-bebida").innerText = "0.00";
  document.getElementById("modalBebida").style.display = "flex";
}

function selecionarBebida(input, nome, preco) {
  document.querySelectorAll(".bebida-checkbox").forEach((cb) => {
    if (cb !== input) {
      cb.checked = false;
      cb.parentElement.classList.remove("ativo");
    }
  });

  if (input.checked) {
    input.parentElement.classList.add("ativo");

    bebidaSelecionada = {
      nome,
      preco,
    };
  } else {
    input.parentElement.classList.remove("ativo");
    bebidaSelecionada = null;
  }

  atualizarTotalBebida();
}

function alterarQtdBebida(valor) {
  if (qtdBebida + valor < 1) return;

  qtdBebida += valor;

  document.getElementById("bebida-qtd").innerText = qtdBebida;

  atualizarTotalBebida();
}

function atualizarTotalBebida() {
  if (!bebidaSelecionada) {
    document.getElementById("m-total-bebida").innerText = "0.00";
    return;
  }

  const total = bebidaSelecionada.preco * qtdBebida;

  document.getElementById("m-total-bebida").innerText = total.toFixed(2);
}

function fecharModalBebida() {
  document.getElementById("modalBebida").style.display = "none";
}

function addBebidaCarrinho() {
  if (!bebidaSelecionada) {
    mostrarToast("Selecione uma bebida!", "warning");
    return;
  }

  carrinho.push({
    nome: `${itemAtual.nome} - ${bebidaSelecionada.nome}`,

    qtd: qtdBebida,

    obs: "",

    adicionais: [],

    precoUn: bebidaSelecionada.preco,

    imagem: itemAtual.imagem,
  });

  salvarCarrinho();

  renderCarrinho();

  mostrarToast("Bebida adicionada!");

  fecharModalBebida();
}

// ================= ADICIONAR AO CARRINHO =================

function addAoCarrinho() {
  capturarExtras();

  let listaExtras = [];
  let custoExtras = 0;

  if (extras.bacon) {
    listaExtras.push("Bacon extra");
    custoExtras += precosExtras.bacon;
  }

  if (extras.queijo) {
    listaExtras.push("Queijo extra");
    custoExtras += precosExtras.queijo;
  }

  if (extras.frango) {
    listaExtras.push("frango frito");
    custoExtras += precosExtras.frango;
  }

  if (extras.ovo) {
    listaExtras.push("ovo ");
    custoExtras += precosExtras.ovo;
  }

  if (extras.carneCaseira) {
    listaExtras.push("carneCaseira");
    custoExtras += precosExtras.carneCaseira;
  }

  if (extras.carneIndustrial) {
    listaExtras.push("carneIndustrial");
    custoExtras += precosExtras.carneIndustrial;
  }

  if (extras.catupiry) {
    listaExtras.push("Catupiry");
    custoExtras += precosExtras.catupiry;
  }

  if (extras.calabresa) {
    listaExtras.push("Calabresa");
    custoExtras += precosExtras.calabresa;
  }

  carrinho.push({
    ...itemAtual,

    qtd: qtdModal,

    obs: document.getElementById("m-obs").value,

    adicionais: listaExtras,

    precoUn: itemAtual.preco + custoExtras,
  });

  salvarCarrinho();

  renderCarrinho();

  mostrarToast("Pedido adicionado à sacola!");

  fecharModal();
}

// ================= RENDER CARRINHO =================

function renderCarrinho() {
  const lista = document.getElementById("lista-carrinho");

  const dadosCliente = document.querySelector(".dados-cliente");

  const finalizarPedido = document.querySelector(".finalizar-pedido");

  if (!lista) return;

  lista.innerHTML = "";

  let totalGeral = 0;

  // ================= SACOLA VAZIA =================

  if (carrinho.length === 0) {
    lista.innerHTML = `

      <div class="sacola-vazia">

        <svg

          xmlns="http://www.w3.org/2000/svg"

          width="40"

          height="40"

          viewBox="0 0 24 24"

          fill="none"

          stroke="currentColor"

          stroke-width="2"

          stroke-linecap="round"

          stroke-linejoin="round"

          class="lucide lucide-shopping-bag"

        >

          <path

            d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"

          ></path>

          <path d="M3 6h18"></path>

          <path d="M16 10a4 4 0 0 1-8 0"></path>

        </svg>



        <p>Sua sacola está vazia.</p>

      </div>

    `;

    // esconder conteúdo

    if (dadosCliente) {
      dadosCliente.style.display = "none";
    }

    if (finalizarPedido) {
      finalizarPedido.style.display = "none";
    }

    const totalFinal = document.getElementById("total-final");

    const cartCount = document.getElementById("cart-count");

    if (totalFinal) {
      totalFinal.innerText = "0,00";
    }

    if (cartCount) {
      cartCount.innerText = "0";

      cartCount.style.display = "none";
    }

    return;
  }

  // ================= MOSTRAR CONTEÚDO =================

  if (dadosCliente) {
    dadosCliente.style.display = "flex";
  }

  if (finalizarPedido) {
    finalizarPedido.style.display = "flex";
  }

  // ================= ITENS =================

  carrinho.forEach((item, i) => {
    let sub = item.precoUn * item.qtd;

    totalGeral += sub;

    lista.innerHTML += `

      <div class="cart-item-card">

        <div class="carrinho-quantidade-produto">

            ${item.qtd}x

        </div>



        <div class="lanche-sacola">

          <p class="carrinho-nome-produto">

            ${item.nome}

          </p>



          ${
            item.adicionais?.length
              ? `

                <p class="carrinho-adicional">

                  ➕ ${item.adicionais.join(", ")}

                </p>

              `
              : ""
          }



          ${
            item.obs
              ? `

                <p class="carrinho-obs">

                  📝 ${item.obs}

                </p>

              `
              : ""
          }



        </div>



        <div class="total-e-excluir">

         <span class="sacola-subtotal-produto">

            R$ ${sub.toFixed(2)}

          </span>



          <button

            class="botao-excluir-sacola"

            onclick="removerItem(${i})"

          >

            <svg

              xmlns="http://www.w3.org/2000/svg"

              width="14"

              height="14"

              viewBox="0 0 24 24"

              fill="none"

              stroke="currentColor"

              stroke-width="2"

              stroke-linecap="round"

              stroke-linejoin="round"

              class="lucide lucide-trash2"

              data-loc="client/src/components/CartModal.tsx:153"

            >

              <path d="M3 6h18"></path>

              <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"></path>

              <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"></path>

              <line x1="10" x2="10" y1="11" y2="17"></line>

              <line x1="14" x2="14" y1="11" y2="17"></line>

            </svg>

          </button>



        </div>



      </div>

    `;
  });

  // ================= TOTAL =================

  const totalFinal = document.getElementById("total-final");

  const cartCount = document.getElementById("cart-count");

  if (totalFinal) {
    totalFinal.innerText = totalGeral.toFixed(2);
  }

  if (cartCount) {
    cartCount.innerText = carrinho.length;

    // mostra apenas se tiver item

    if (carrinho.length > 0) {
      cartCount.style.display = "flex";
    } else {
      cartCount.style.display = "none";
    }
  }
}

function alterarQtdCarrinho(i, v) {
  if (carrinho[i].qtd + v > 0) {
    carrinho[i].qtd += v;
  } else {
    carrinho.splice(i, 1);
  }

  salvarCarrinho();

  renderCarrinho();
}

function removerItem(i) {
  carrinho.splice(i, 1);

  salvarCarrinho();

  renderCarrinho();
}

// ================= FINALIZAR PEDIDO =================

function finalizarPedido() {
  // ================= HORÁRIO =================

  if (!estaAberto()) {
    alert(
      `Estamos fechados agora. Abrimos ${proximaAbertura()}. Seu carrinho fica salvo aqui!`,
    );

    return;
  }

  // ================= CAMPOS =================

  const nome = (document.getElementById("c-nome")?.value || "").trim();

  const numero = (document.getElementById("c-numero")?.value || "").replace(
    /\D/g,
    "",
  );

  // ============ IDENTIFICAÇÃO NO CARRINHO ============
  // Sem tela de login: o pedido só finaliza com nome e
  // telefone preenchidos aqui na sacola. Ao finalizar, os
  // dados ficam salvos e já vêm preenchidos na próxima vez.

  if (!nome) {
    alert("Preencha seu nome para finalizar o pedido!");

    document.getElementById("c-nome")?.focus();

    return;
  }

  if (numero.length < 10 || numero.length > 11) {
    alert("Preencha um telefone válido com DDD para finalizar o pedido!");

    document.getElementById("c-numero")?.focus();

    return;
  }

  const userSalvo = JSON.parse(localStorage.getItem("usuario"));

  const user = {
    nome,

    telefone: numero,

    pedidos: userSalvo?.pedidos || [],
  };

  localStorage.setItem("usuario", JSON.stringify(user));

  // atualiza nome no topo, banner e perfil
  const spanNome = document.getElementById("cliente-nome");

  if (spanNome) {
    spanNome.innerText = user.nome;
  }

  const bannerNome = document.getElementById("banner-nome");

  if (bannerNome) {
    bannerNome.innerText = `${user.nome}! 👋`;
  }

  carregarDadosPerfil();

  carregarHistorico();

  const observacao = document.getElementById("c-obs")?.value || "";

  const troco = document.getElementById("input-troco")?.value || "";

  // ================= VALIDAÇÕES =================

  if (!valorPagamento) {
    alert("Selecione uma forma de pagamento!");

    return;
  }

  if (!metodoConsumo) {
    alert("Selecione o método de consumo!");

    return;
  }

  if (carrinho.length === 0) {
    alert("Carrinho vazio!");

    return;
  }

  // ================= TOTAL =================

  let total = 0;


  carrinho.forEach((item) => {
    const subtotal = item.precoUn * item.qtd;

    total += subtotal;

  });


  // ================= NÚMERO PEDIDO =================

  const numeroPedidoAleatorio = Math.floor(10000 + Math.random() * 90000);

  // ================= FIREBASE =================

  db.collection("pedidos")

    .add({
      uid: user.telefone,

      nome: nome,

      numeroCelular: numero,

      pedidoNumero: numeroPedidoAleatorio,

      observacaoGeral: observacao,

      pagamento: valorPagamento,

      troco: troco || null,

      consumo: metodoConsumo,

      itens: carrinho,

      total: total,

      status: "pendente",

      criadoEm: firebase.firestore.FieldValue.serverTimestamp(),
    })

    .then((docRef) => {
      // guarda o ID do pedido neste aparelho para o histórico
      // buscar só os próprios pedidos, sem ler a coleção toda
      try {
        const meusPedidos =
          JSON.parse(localStorage.getItem("meusPedidos")) || [];

        meusPedidos.unshift({ id: docRef.id, telefone: user.telefone });

        localStorage.setItem(
          "meusPedidos",
          JSON.stringify(meusPedidos.slice(0, 30)),
        );
      } catch (e) {}

      carregarHistorico();


      // ================= RESET CARRINHO =================

      carrinho = [];

      salvarCarrinho();

      renderCarrinho();

      // ================= RESET PAGAMENTO =================

      valorPagamento = "Pix";

      document.querySelectorAll(".btn-pagamento").forEach((btn) => {
        btn.classList.remove("active");
      });

      const btnPix = document.querySelector('.btn-pagamento[data-value="Pix"]');

      if (btnPix) {
        btnPix.classList.add("active");
      }

      // ================= RESET CONSUMO =================

      metodoConsumo = "retirada";

      const btnRetirada = document.getElementById("btn-retirada");

      const btnLocal = document.getElementById("btn-local");

      if (btnRetirada && btnLocal) {
        btnRetirada.classList.add("active");

        btnLocal.classList.remove("active");
      }

      // ================= RESET TROCO =================

      const inputTroco = document.getElementById("input-troco");

      if (inputTroco) {
        inputTroco.value = "";
      }

      // ================= ESCONDER BOXES =================

      const boxTroco = document.getElementById("box-troco");

      const taxaDebito = document.getElementById("taxa-debito");

      const taxaCredito = document.getElementById("taxa-credito");

      if (boxTroco) {
        boxTroco.style.display = "none";
      }

      if (taxaDebito) {
        taxaDebito.style.display = "none";
      }

      if (taxaCredito) {
        taxaCredito.style.display = "none";
      }

      mostrarToast("Pedido enviado! A confirmação chega no seu WhatsApp.");

    })

    .catch((error) => {
      console.error("Erro ao salvar pedido:", error);

      mostrarToast("Erro ao processar pedido. Tente novamente.", "error");
    });
}

function voltarPagina() {
  window.history.back();
}

function selecionarPagamento(botao) {
  const botoes = document.querySelectorAll(".btn-pagamento");

  botoes.forEach((btn) => {
    btn.classList.remove("active");
  });

  botao.classList.add("active");

  valorPagamento = botao.dataset.value;

  // BOXES

  const boxTroco = document.getElementById("box-troco");

  const taxaDebito = document.getElementById("taxa-debito");

  const taxaCredito = document.getElementById("taxa-credito");

  // RESET

  boxTroco.style.display = "none";

  taxaDebito.style.display = "none";

  taxaCredito.style.display = "none";

  // DINHEIRO

  if (valorPagamento === "Dinheiro") {
    boxTroco.style.display = "block";
  }

  // DÉBITO

  if (valorPagamento === "Débito") {
    taxaDebito.style.display = "block";
  }

  // CRÉDITO

  if (valorPagamento === "Crédito") {
    taxaCredito.style.display = "block";
  }
}

// ================= CONSUMO =================

metodoConsumo = "retirada";

function selecionarConsumo(tipo) {
  metodoConsumo = tipo;

  const btnRetirada = document.getElementById("btn-retirada");

  const btnLocal = document.getElementById("btn-local");

  btnRetirada.classList.remove("active");

  btnLocal.classList.remove("active");

  if (tipo === "retirada") {
    btnRetirada.classList.add("active");
  } else {
    btnLocal.classList.add("active");
  }
}

// IDs dos pedidos feitos neste aparelho (salvos ao finalizar).
// O historico busca cada pedido pelo ID, sem assinar a colecao
// inteira — assim as regras do Firestore podem fechar a listagem
// de pedidos para quem nao e admin.
let historicoUnsubscribes = [];

function carregarHistorico() {
  const user = JSON.parse(localStorage.getItem("usuario"));

  const container = document.getElementById("historico");

  if (!container) return;

  // cancela assinaturas anteriores
  historicoUnsubscribes.forEach((unsubscribe) => unsubscribe());

  historicoUnsubscribes = [];

  const meusPedidos = (
    JSON.parse(localStorage.getItem("meusPedidos")) || []
  ).filter(
    (registro) =>
      registro && registro.id && (!user || registro.telefone === user.telefone),
  );

  if (!user || meusPedidos.length === 0) {
    renderizarHistorico(container, []);

    return;
  }

  container.innerHTML = `

    <div class="historico-vazio">

      <p>Carregando pedidos...</p>

    </div>

  `;

  const pedidosPorId = new Map();

  meusPedidos.forEach((registro) => {
    const unsubscribe = db
      .collection("pedidos")
      .doc(registro.id)
      .onSnapshot(
        (doc) => {
          if (doc.exists) {
            pedidosPorId.set(registro.id, doc.data());
          } else {
            pedidosPorId.delete(registro.id);
          }

          const pedidosUsuario = [...pedidosPorId.values()].sort((a, b) => {
            const dataA = a.criadoEm?.toDate ? a.criadoEm.toDate() : 0;

            const dataB = b.criadoEm?.toDate ? b.criadoEm.toDate() : 0;

            return dataB - dataA;
          });

          renderizarHistorico(container, pedidosUsuario);
        },
        () => {
          // sem permissao ou pedido removido: ignora este ID
          pedidosPorId.delete(registro.id);

          renderizarHistorico(container, [...pedidosPorId.values()]);
        },
      );

    historicoUnsubscribes.push(unsubscribe);
  });
}

function renderizarHistorico(container, pedidosUsuario) {
    // limpa antes de redesenhar: sem isso, cada atualizacao em
    // tempo real acrescentava os cards de novo (pedido duplicado)
    container.innerHTML = "";

    // ================= SEM PEDIDOS =================

    if (pedidosUsuario.length === 0) {
      container.innerHTML = `

        <div class="historico-vazio">
          <svg

            xmlns="http://www.w3.org/2000/svg"

            width="46"

            height="46"

            viewBox="0 0 24 24"

            fill="none"

            stroke="currentColor"

            stroke-width="1.8"

            stroke-linecap="round"

            stroke-linejoin="round"

          >

            <circle cx="12" cy="12" r="10"></circle>

            <polyline points="12 6 12 12 16 14"></polyline>

          </svg>



          <p>Nenhum pedido realizado ainda</p>



        </div>

      `;

      return;
    }

    // ================= PEDIDOS =================

    pedidosUsuario.forEach((pedido) => {
      let itensHTML = "";

      pedido.itens.forEach((item) => {
        itensHTML += `

          <div class="item-historico">

            <div class="item-info">

              <p class="item-nome-historico">${item.qtd}x ${item.nome}</p>



              ${
                item.adicionais?.length
                  ? `

              <p class="item-adicional-historico">+ ${item.adicionais.join(", ")}</p>

              `
                  : ""
              } ${
                item.obs
                  ? `

              <p class="observacao-historico-item">Obs: ${item.obs}</p>

              `
                  : ""
              }

            </div>

          </div>

        `;
      });

      const data = pedido.criadoEm
        ? new Date(pedido.criadoEm.toDate()).toLocaleString()
        : "";

      // status real do pedido, atualizado pelo painel em tempo real
      const statusInfo = {
        pendente: { rotulo: "Aguardando confirmação", etapa: 1 },
        preparo: { rotulo: "Em preparo", etapa: 2 },
        pronto: { rotulo: "Pronto!", etapa: 3 },
      }[pedido.status] || { rotulo: pedido.status || "Aguardando", etapa: 1 };

      const numeroPedido = pedido.pedidoNumero
        ? `Pedido Nº ${pedido.pedidoNumero} · `
        : "";

      container.innerHTML += `
        <div class="pedido-card">
          <div class="pedido-container">

            <div class="pedido-topo">
              <h3 class="status-pedido status-pedido-${pedido.status || "pendente"}">${statusInfo.rotulo}</h3>

              <span class="data-historico">
                ${numeroPedido}${data}
              </span>
            </div>

            <div class="status-progresso" aria-label="Etapa ${statusInfo.etapa} de 3">
              <span class="${statusInfo.etapa >= 1 ? "ativo" : ""}"></span>
              <span class="${statusInfo.etapa >= 2 ? "ativo" : ""}"></span>
              <span class="${statusInfo.etapa >= 3 ? "ativo" : ""}"></span>
            </div>

            <div class="total-historico">
              R$ ${pedido.total.toFixed(2)}
            </div>

            <div class="itens-box">
              ${itensHTML}
            </div>

            <button
              class="btn-repetir"
              onclick='repetirPedido(${JSON.stringify(pedido.itens)})'
            >
              Repetir pedido
            </button>

          </div>
        </div>
      `;
    });
}

function repetirPedido(itens) {
  // adiciona itens novamente ao carrinho

  carrinho = [...itens];

  // salva carrinho

  salvarCarrinho();

  // mostra toast na home

  localStorage.setItem("repetirPedido", "true");

  // fecha perfil

  fecharPerfil();

  // redireciona para home

  window.location.href = "index.html";
}

function mostrarToast(msg, tipo = "success") {
  const toast = document.getElementById("toast");
  const texto = document.getElementById("toast-text");
  const icon = document.getElementById("toast-icon");

  if (!toast || !texto || !icon) return;

  // limpa classes
  toast.classList.remove("success", "warning", "error");

  // adiciona tipo
  toast.classList.add(tipo);

  // texto
  texto.textContent = msg;

  // ícones
  if (tipo === "success") {
    icon.innerHTML = "✓";
  }

  if (tipo === "warning") {
    icon.innerHTML = "!";
  }

  if (tipo === "error") {
    icon.innerHTML = "✕";
  }

  toast.classList.add("show");

  clearTimeout(window.toastTimeout);

  window.toastTimeout = setTimeout(() => {
    toast.classList.remove("show");
  }, 3000);
}

// ============== BOTÃO DE RODAR OS CARROCEL ===================

function scrollCarrossel(id, direction) {
  const el = document.getElementById(id);

  el.scrollBy({
    left: direction * 200,

    behavior: "smooth",
  });
}

// ============== BOTÃO DE MUDA DE COR A NAVBAR ===================

const botoes = document.querySelectorAll(".botao-nav");

const botaoHome = document.querySelector(".button-home");

// ================= BOTÕES NAV =================

botoes.forEach((botao) => {
  botao.addEventListener("click", () => {
    // ================= HOME =================

    if (botao.classList.contains("button-home")) {
      fecharCart();

      fecharPerfil();

      botoes.forEach((b) => b.classList.remove("ativo"));

      botao.classList.add("ativo");
    }

    // ================= SACOLA =================
    else if (botao.classList.contains("button-sacola")) {
      fecharPerfil();

      abrirCart();

      botoes.forEach((b) => b.classList.remove("ativo"));

      botao.classList.add("ativo");
    }

    // ================= PERFIL =================
    else if (botao.classList.contains("button-perfil")) {
      fecharCart();

      abrirPerfil();

      botoes.forEach((b) => b.classList.remove("ativo"));

      botao.classList.add("ativo");
    }
  });
});

// ================= CART =================

function abrirCart() {
  const cartSidebar = document.getElementById("cartSidebar");

  if (cartSidebar) {
    cartSidebar.classList.add("active");
  }
}

function fecharCart() {
  const cartSidebar = document.getElementById("cartSidebar");

  if (cartSidebar) {
    cartSidebar.classList.remove("active");
  }

  // REMOVE TODOS

  botoes.forEach((b) => b.classList.remove("ativo"));

  // ATIVA HOME

  if (botaoHome) {
    botaoHome.classList.add("ativo");
  }
}

// ====================================================================================

// ================= ABRIR PERFIL =================

function abrirPerfil() {
  const perfilSidebar = document.getElementById("perfilSidebar");

  if (perfilSidebar) {
    perfilSidebar.classList.add("active");
  }

  carregarDadosPerfil();
}

// ================= FECHAR PERFIL =================

function fecharPerfil() {
  const perfilSidebar = document.getElementById("perfilSidebar");

  if (perfilSidebar) {
    perfilSidebar.classList.remove("active");
  }

  botoes.forEach((b) => b.classList.remove("ativo"));

  if (botaoHome) {
    botaoHome.classList.add("ativo");
  }
}

// ================= DADOS PERFIL =================

function carregarDadosPerfil() {
  const user = JSON.parse(localStorage.getItem("usuario"));

  // Sem identificação salva: mostra o login, não o perfil vazio.
  const blocoLogin = document.getElementById("perfil-login");
  const cardUsuario = document.querySelector(".perfil-user-card");
  const historico = document.querySelector(".historico-container");
  const rodape = document.querySelector(".perfil-footer");
  if (blocoLogin) blocoLogin.style.display = user ? "none" : "block";
  if (cardUsuario) cardUsuario.style.display = user ? "" : "none";
  if (historico) historico.style.display = user ? "" : "none";
  if (rodape) rodape.style.display = user ? "" : "none";
  if (!user) return;

  const nome = document.getElementById("perfil-nome");
  const telefone = document.getElementById("perfil-telefone");

  const avatarPerfil = document.getElementById("avatar-letra-perfil");
  const avatarInicio = document.getElementById("avatar-letra-inicio");

  const inicial = user.nome.charAt(0).toUpperCase();

  // nome
  if (nome) {
    nome.innerText = user.nome;
  }

  // telefone
  if (telefone) {
    telefone.innerText = formatarTelefone(user.telefone);
  }

  // avatar perfil
  if (avatarPerfil) {
    avatarPerfil.innerText = inicial;
  }

  // avatar início
  if (avatarInicio) {
    avatarInicio.innerText = inicial;
  }
}


function entrarPeloPerfil() {
  const nome = document.getElementById("perfil-login-nome").value.trim();
  const telefone = document
    .getElementById("perfil-login-telefone")
    .value.replace(/\D/g, "");
  if (!nome) return alert("Digite seu nome.");
  if (telefone.length < 10 || telefone.length > 11)
    return alert("Digite um telefone válido com DDD.");
  localStorage.setItem("usuario", JSON.stringify({ nome, telefone, pedidos: [] }));
  mostrarToast("Login realizado com sucesso!");
  carregarDadosPerfil();
  carregarHistorico();
  const cNome = document.getElementById("c-nome");
  const cNumero = document.getElementById("c-numero");
  if (cNome) cNome.value = nome;
  if (cNumero) cNumero.value = telefone;
}

// ================= EDITAR PERFIL =================

function editarPerfil() {
  const user = JSON.parse(localStorage.getItem("usuario"));

  if (!user) return;

  const nfrangoNome = prompt("Digite seu nfrango nome:", user.nome);

  if (!nfrangoNome || nfrangoNome.trim() === "") {
    return;
  }

  // atualiza objeto

  user.nome = nfrangoNome.trim();

  // salva

  localStorage.setItem("usuario", JSON.stringify(user));

  // atualiza modal

  document.getElementById("perfil-nome").innerText = user.nome;

  // atualiza home

  const clienteNome = document.getElementById("cliente-nome");

  if (clienteNome) {
    clienteNome.innerText = user.nome;
  }

  // atualiza avatar

  const avatar = document.getElementById("avatar-letra");

  if (avatar) {
    avatar.innerText = user.nome.charAt(0).toUpperCase();
  }
}

// ================= FORMATAR TELEFONE =================

function formatarTelefone(numero) {
  numero = numero.replace(/\D/g, "");

  return numero.replace(/(\d{2})(\d{5})(\d{4})/, "($1) $2-$3");
}

// ================= AUTO LOGIN =================

document.addEventListener("DOMContentLoaded", () => {
  // Abre direto no cardápio, sem tela de login.
  // Nome e telefone só são pedidos ao finalizar, na sacola.
  iniciarApp();

  // render carrinho
  renderCarrinho();

  // toast repetir pedido
  if (localStorage.getItem("repetirPedido")) {
    mostrarToast("🔁 Pedido carregado novamente!");
    localStorage.removeItem("repetirPedido");
  }
});

// ========================================================

// ================= ABRIR MODAL =================

function abrirModalPerfil() {
  const user = JSON.parse(localStorage.getItem("usuario"));

  if (!user) return;

  document.getElementById("editar-nome").value = user.nome || "";

  document.getElementById("modalEditarPerfil").classList.add("active");
}

// ================= FECHAR MODAL =================

function fecharModalPerfil() {
  document.getElementById("modalEditarPerfil").classList.remove("active");
}

// ================= SALVAR NOME =================

function salvarPerfilEditado() {
  const nfrangoNome = document.getElementById("editar-nome").value;

  if (!nfrangoNome) {
    alert("Digite um nome!");

    return;
  }

  const user = JSON.parse(localStorage.getItem("usuario"));

  user.nome = nfrangoNome;

  localStorage.setItem("usuario", JSON.stringify(user));

  // atualiza perfil

  const perfilNome = document.getElementById("perfil-nome");

  if (perfilNome) {
    perfilNome.innerText = nfrangoNome;
  }

  // atualiza input carrinho

  const inputNome = document.getElementById("c-nome");

  if (inputNome) {
    inputNome.value = nfrangoNome;
  }

  fecharModalPerfil();

  // atualiza banner
  const bannerNome = document.getElementById("banner-nome");

  if (bannerNome) {
    bannerNome.innerText = `${nfrangoNome}! 👋`;
  }

  mostrarToast("✅ Nome atualizado!");
}

// ================= FECHAR AO CLICAR FORA =================

window.addEventListener("click", (e) => {
  const modal = document.getElementById("modalEditarPerfil");

  if (e.target === modal) {
    fecharModalPerfil();
  }
});

// ========================================================
function mostrarNome() {
  const telefone = document.getElementById("telefone").value;
  const nomeArea = document.getElementById("nomeArea");

  // remove tudo que não for número
  const numeros = telefone.replace(/\D/g, "");

  // mostra o nome após começar digitar
  if (numeros.length > 0) {
    nomeArea.style.display = "block";
  } else {
    nomeArea.style.display = "none";
  }

  // máscara telefone
  let valor = numeros;

  if (valor.length > 11) valor = valor.slice(0, 11);

  valor = valor.replace(/^(\d{2})(\d)/g, "($1) $2");
  valor = valor.replace(/(\d{5})(\d)/, "$1-$2");

  document.getElementById("telefone").value = valor;
}

// atualizar subtotal automaticamente ao marcar extras
document.addEventListener("change", (e) => {
  if (e.target.matches('.adicionais-container input[type="checkbox"]')) {
    atualizarInterfaceModal();
  }
});

// ====================================================
// =====================================
// VARIÁVEIS
// =====================================

let qtdEspetinho = 1;
let qtdChurrasco = 1;

let itemEspetinho = null;
let itemChurrasco = null;

// =====================================
// ESPETINHO
// =====================================

function abrirModalEspetinho() {
  document.getElementById("modalEspetinho").style.display = "flex";

  qtdEspetinho = 1;

  document.getElementById("qtdEspetinho").textContent = 1;

  carregarEspetinhos();
}

function fecharModalEspetinho() {
  document.getElementById("modalEspetinho").style.display = "none";
}

// =====================================
// CHURRASCO COMPLETO
// =====================================

function abrirModalChurrasco() {
  document.getElementById("modalChurrasco").style.display = "flex";

  qtdChurrasco = 1;

  document.getElementById("qtdChurrasco").textContent = 1;

  carregarDescricao();

  carregarChurrasco();
}

function fecharModalChurrasco() {
  document.getElementById("modalChurrasco").style.display = "none";
}

// =====================================
// DESCRIÇÃO
// =====================================

function carregarDescricao() {
  db.collection("descricoes")

    .doc("churrascoCompleto")

    .get()

    .then((doc) => {
      if (doc.exists) {
        document.getElementById("descricaoChurrasco").textContent =
          doc.data().descricao;
      }
    })

    .catch(console.error);
}

// =====================================
// ESPETINHOS
// =====================================

function carregarEspetinhos() {
  const lista = document.getElementById("listaEspetinhos");

  lista.innerHTML = "";

  db.collection("produtos")

    .where("categoria", "==", "espetinho")

    .where("ativo", "==", true)

    .get()

    .then((snapshot) => {
      if (snapshot.empty) {
        lista.innerHTML = `
                <div class="sem-itens" style="color: #888; font-size: 14px;">
                    Nenhum espetinho disponível.
                </div>
            `;

        return;
      }

      snapshot.forEach((doc) => {
        const item = doc.data();

        lista.innerHTML += `

                <label class="add-card">

                    <div class="add-left">

                        <div class="checkbox-custom">

                            <input
                                type="radio"
                                name="espetinho"

                                onchange="
                                selecionarEspetinho(
                                    '${item.nome}',
                                    ${item.preco}
                                )
                                "

                            >

                            <span></span>

                        </div>

                        <span class="add-texto">

                            ${item.nome}

                        </span>

                    </div>

                    <span class="add-preco">

                        R$
                        ${item.preco.toFixed(2)}

                    </span>

                </label>

                `;
      });
    });
}

// =====================================
// CHURRASCO
// =====================================

function carregarChurrasco() {
  const lista = document.getElementById("listaChurrasco");

  lista.innerHTML = "";

  db.collection("produtos")

    .where("categoria", "==", "churrascoCompleto")

    .where("ativo", "==", true)

    .get()

    .then((snapshot) => {
      if (snapshot.empty) {
        lista.innerHTML = `
                <div class="sem-itens" style="color: #888; font-size: 14px;">
                    Nenhuma opção disponível.
                </div>
            `;

        return;
      }

      snapshot.forEach((doc) => {
        const item = doc.data();

        lista.innerHTML += `

                <label class="add-card">

                    <div class="add-left">

                        <div class="checkbox-custom">

                            <input
                                type="radio"
                                name="churrasco"

                                onchange="
                                selecionarChurrasco(
                                    '${item.nome}',
                                    ${item.preco}
                                )
                                "

                            >

                            <span></span>

                        </div>

                        <span class="add-texto">

                            ${item.nome}

                        </span>

                    </div>

                    <span class="add-preco">

                        R$
                        ${item.preco.toFixed(2)}

                    </span>

                </label>

                `;
      });
    });
}

// =====================================
// SELEÇÃO
// =====================================

function selecionarEspetinho(nome, preco) {
  itemEspetinho = {
    nome,
    preco,
  };

  atualizarTotalEspetinho();
}

function selecionarChurrasco(nome, preco) {
  itemChurrasco = {
    nome,
    preco,
  };

  atualizarTotalChurrasco();
}

// =====================================
// QUANTIDADE
// =====================================

function mudarQtdEspetinho(valor) {
  qtdEspetinho += valor;

  if (qtdEspetinho < 1) {
    qtdEspetinho = 1;
  }

  document.getElementById("qtdEspetinho").textContent = qtdEspetinho;

  atualizarTotalEspetinho();
}

function mudarQtdChurrasco(valor) {
  qtdChurrasco += valor;

  if (qtdChurrasco < 1) {
    qtdChurrasco = 1;
  }

  document.getElementById("qtdChurrasco").textContent = qtdChurrasco;

  atualizarTotalChurrasco();
}

// =====================================
// TOTAIS
// =====================================

function atualizarTotalEspetinho() {
  let total = 0;

  if (itemEspetinho) {
    total = itemEspetinho.preco * qtdEspetinho;
  }

  document.getElementById("subtotalEspetinho").textContent = total.toFixed(2);
}

function atualizarTotalChurrasco() {
  let total = 0;

  if (itemChurrasco) {
    total = itemChurrasco.preco * qtdChurrasco;
  }

  document.getElementById("subtotalChurrasco").textContent = total.toFixed(2);
}

// =====================================
// CARRINHO
// =====================================

function addCarrinhoEspetinho() {
  if (!itemEspetinho) {
    mostrarToast("Selecione um espetinho!", "warning");

    return;
  }

  carrinho.push({
    nome: "Espetinho - " + itemEspetinho.nome,

    qtd: qtdEspetinho,

    obs: "",

    adicionais: [],

    precoUn: itemEspetinho.preco,

    imagem: "img/churrasco/espetinho.webp",
  });

  salvarCarrinho();

  renderCarrinho();

  mostrarToast("Pedido adicionado à sacola!");

  fecharModalEspetinho();
}

function addCarrinhoChurrasco() {
  if (!itemChurrasco) {
    mostrarToast("Selecione uma carne!", "warning");

    return;
  }

  carrinho.push({
    nome: "Churrasco Completo - " + itemChurrasco.nome,

    qtd: qtdChurrasco,

    obs: "",

    adicionais: [],

    precoUn: itemChurrasco.preco,

    imagem: "img/churrasco/completo.webp",
  });

  salvarCarrinho();

  renderCarrinho();

  mostrarToast("Pedido adicionado à sacola!");

  fecharModalChurrasco();
}

// =====================================================
// CARDÁPIO DINÂMICO - FIRESTORE
// Produtos cadastrados no painel administrativo são exibidos em tempo real.
// =====================================================
let produtosCardapio = [];
let pararDeOuvirCardapio = null;
const CHAVE_CACHE_CARDAPIO = "cardapioProdutosCache";

function ordenarProdutosCardapio(produtos) {
  return produtos
    .filter((produto) => produto && produto.ativo !== false)
    .sort((a, b) => {
      const diferenca = Number(a.preco || 0) - Number(b.preco || 0);
      return diferenca || String(a.nome || "").localeCompare(String(b.nome || ""), "pt-BR");
    });
}

const CATEGORIAS_BEBIDAS = {
  agua: { titulo: "Água", imagem: "img/bebidas/agua-mineral.webp" },
  suco: { titulo: "Suco", imagem: "img/bebidas/suco-natural.webp" },
  "350ml": { titulo: "Refrigerante de 350 ml", imagem: "img/bebidas/refrigerante-lata.webp" },
  "1l": { titulo: "Refrigerante de 1 L", imagem: "img/bebidas/refrigerante-1L.webp" },
  "2l": { titulo: "Refrigerante de 2 L", imagem: "img/bebidas/refrigerante-2L.webp" }
};

const ALIASES_CATEGORIAS_BEBIDAS = {
  "Refrigerante 350ml": "350ml",
  "Refrigerante 1L": "1l",
  "Refrigerante 2L": "2l",
  "350 ml": "350ml",
  "1 L": "1l",
  "2 L": "2l"
};

function normalizarCategoriaBebida(valor) {
  return ALIASES_CATEGORIAS_BEBIDAS[valor] || valor || "";
}

function iniciarCardapioFirebase() {
  if (pararDeOuvirCardapio) return;

  const containers = ["industrial", "artesanal", "misto", "hot-dog", "batata", "bebidas"];
  let cacheExibido = false;

  // Exibe imediatamente a última versão salva no navegador, sem esperar o Firebase.
  try {
    const cache = JSON.parse(localStorage.getItem(CHAVE_CACHE_CARDAPIO) || "null");
    if (Array.isArray(cache)) {
      produtosCardapio = ordenarProdutosCardapio(cache);
      renderizarCardapioFirebase();
      cacheExibido = true;
    }
  } catch (erroCache) {
    console.warn("Não foi possível ler o cache do cardápio:", erroCache);
  }

  if (!cacheExibido) {
    containers.forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.innerHTML = '<p class="menu-status" aria-live="polite">Carregando produtos...</p>';
    });
  }

  pararDeOuvirCardapio = db.collection("produtos").onSnapshot((snapshot) => {
    produtosCardapio = ordenarProdutosCardapio(
      snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }))
    );

    // Mantém o cache atualizado para a próxima abertura do cardápio.
    try {
      localStorage.setItem(CHAVE_CACHE_CARDAPIO, JSON.stringify(produtosCardapio));
    } catch (erroCache) {
      console.warn("Não foi possível salvar o cache do cardápio:", erroCache);
    }

    renderizarCardapioFirebase();
  }, (erro) => {
    console.error("Erro ao carregar cardápio do Firebase:", erro);

    // Se já existem produtos em cache, mantém os cards visíveis.
    if (cacheExibido) return;

    containers.forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.innerHTML = '<p class="menu-status" role="status">Não foi possível carregar o cardápio. Verifique a conexão com o Firebase.</p>';
    });
  });
}

function criarCardVisual({ titulo, descricao, imagem, aoClicar, desativado = false, mostrarPreco = true }) {
  const card = document.createElement("button");
  card.type = "button";
  card.className = "carrocel-item";
  card.setAttribute("aria-label", titulo);
  if (desativado) {
    card.disabled = true;
    card.style.opacity = "0.55";
    card.style.cursor = "not-allowed";
  }

  const blocoImagem = document.createElement("div");
  blocoImagem.className = "img-lanche";
  const img = document.createElement("img");
  img.src = imagem || "img/lanches/x-burguer.webp";
  img.alt = titulo;
  img.loading = "lazy";
  img.onerror = () => { img.onerror = null; img.src = "img/lanches/x-burguer.webp"; };
  const camada = document.createElement("div");
  camada.className = "booton-img";
  blocoImagem.append(img, camada);

  const info = document.createElement("div");
  info.className = "lanche-info";
  const nome = document.createElement("p");
  nome.className = "titulo-lanche";
  nome.textContent = titulo;
  const desc = document.createElement("p");
  desc.className = "lanche-desc";
  desc.textContent = descricao || "Preparado com muito sabor";
  const rodape = document.createElement("div");
  rodape.className = "preco-add";
  const preco = document.createElement("span");
  preco.className = "lanche-preco";
  preco.textContent = mostrarPreco ? "" : "";
  const botao = document.createElement("div");
  botao.className = "btn-add";
  botao.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 12h14"></path><path d="M12 5v14"></path></svg>';
  rodape.append(preco, botao);
  info.append(nome, desc, rodape);
  card.append(blocoImagem, info);
  if (!desativado && typeof aoClicar === "function") card.addEventListener("click", aoClicar);
  return card;
}

function imagemPadraoProduto(produto) {
  const imagens = {
    industrial: "img/lanches/x-burguer.webp",
    artesanal: "img/lanches/x-burguer.webp",
    misto: "img/lanches/misto-quente.webp",
    "hot-dog": "img/lanches/cachorro-quente.webp",
    batata: "img/lanches/batata-frita.webp",
    bebidas: "img/bebidas/agua-mineral.webp",
    espetinho: "img/churrasco/espetinho.webp",
    churrascoCompleto: "img/churrasco/churrasco-completo.webp"
  };
  return imagens[produto.categoria] || "img/lanches/x-burguer.webp";
}

function renderizarCardapioFirebase() {
  const categoriasLanches = ["industrial", "artesanal", "misto", "hot-dog", "batata"];

  categoriasLanches.forEach((categoria) => {
    const container = document.getElementById(categoria);
    if (!container) return;
    container.innerHTML = "";

    const produtos = produtosCardapio.filter((produto) => produto.categoria === categoria);
    if (!produtos.length) {
      container.innerHTML = '<p class="menu-status">Nenhum produto disponível nesta categoria.</p>';
      return;
    }

    produtos.forEach((produto) => {
      const card = criarCardVisual({
        titulo: produto.nome || "Produto",
        descricao: produto.descricao || "Preparado com muito sabor",
        imagem: produto.imagem || imagemPadraoProduto(produto),
        mostrarPreco: false,
        aoClicar: () => abrirModal(
          produto.nome || "Produto",
          Number(produto.preco || 0),
          produto.descricao || "",
          produto.imagem || imagemPadraoProduto(produto)
        )
      });
      const precoEl = card.querySelector(".lanche-preco");
      precoEl.textContent = `R$ ${Number(produto.preco || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
      container.appendChild(card);
    });
  });

  const bebidasContainer = document.getElementById("bebidas");
  if (!bebidasContainer) return;
  bebidasContainer.innerHTML = "";

  Object.entries(CATEGORIAS_BEBIDAS).forEach(([chave, config]) => {
    const opcoes = produtosCardapio
      .filter((produto) =>
        produto.categoria === "bebidas" && normalizarCategoriaBebida(produto.categoriaBebida) === chave
      )
      .sort((a, b) => Number(a.preco || 0) - Number(b.preco || 0));
    const nomes = opcoes.slice(0, 5).map((produto) => produto.nome).filter(Boolean);
    const descricao = nomes.length ? nomes.join(", ") : "Nenhuma bebida cadastrada";
    const imagem = config.imagem;

    const card = criarCardVisual({
      titulo: config.titulo,
      descricao,
      imagem,
      desativado: opcoes.length === 0,
      mostrarPreco: false,
      aoClicar: () => abrirModalBebidas(config.titulo, imagem, opcoes.map((produto) => ({
        nome: produto.nome,
        preco: Number(produto.preco || 0),
        imagem: produto.imagem || config.imagem
      })))
    });
    bebidasContainer.appendChild(card);
  });
}

function escapeHtmlPreview(valor) {
  return String(valor ?? "").replace(/[&<>"']/g, (caractere) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[caractere]);
}
