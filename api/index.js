
const express = require("express");
const fs = require("fs");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;
const FRONTEND = path.join(__dirname, "../frontend");
const DB_FILE = path.join(__dirname, "../db.json");

app.use(express.json({ limit: "1mb" }));
app.use(express.static(FRONTEND));

// BANCO INICIAL
function bancoInicial() {
  return {
    usuarios: [
      {
        id: 1,
        usuario: "admin",
        senha: "VidaMais123!",
        tipo: "administrador",
        perfil: "Administrador"
      }
    ],
    pacientes: [],
    triagens: [],
    consultas: [],
    medicacoes: [],
    chamadas: []
  };
}

// SALVAR BANCO
function salvarBanco(db) {
  fs.writeFileSync(
    DB_FILE,
    JSON.stringify(db, null, 2),
    "utf8"
  );
}

// LER BANCO
function lerBanco() {
  if (!fs.existsSync(DB_FILE)) {
    const inicial = bancoInicial();
    salvarBanco(inicial);
    return inicial;
  }

  try {
    const db = JSON.parse(
      fs.readFileSync(DB_FILE, "utf8")
    );

    for (const chave of [
      "usuarios",
      "pacientes",
      "triagens",
      "consultas",
      "medicacoes",
      "chamadas"
    ]) {
      if (!Array.isArray(db[chave])) {
        db[chave] = [];
      }
    }

    return db;
  } catch (e) {
    throw new Error("O db.json está inválido.");
  }
}

// PRÓXIMO ID
function proximoId(lista) {
  return lista.reduce(
    (maior, item) =>
      Math.max(maior, Number(item.id) || 0),
    0
  ) + 1;
}

// RESPOSTA DE ERRO
function erro(res, status, mensagem) {
  return res.status(status).json({
    erro: mensagem
  });
}

// INÍCIO
app.get("/", (req, res) => {
  res.sendFile(path.join(FRONTEND, "index.html"));
});

app.get("/health", (req, res) => {
  res.json({
    ok: true,
    aplicacao: "Vida+"
  });
});

// LOGIN
function fazerLogin(req, res) {
  try {
    const { usuario, senha } = req.body || {};

    if (!usuario || !senha) {
      return erro(
        res,
        400,
        "Informe usuário e senha."
      );
    }

    const db = lerBanco();

    const encontrado = db.usuarios.find(
      u =>
        String(u.usuario).trim().toLowerCase() ===
          String(usuario).trim().toLowerCase() &&
        String(u.senha) === String(senha)
    );

    if (!encontrado) {
      return erro(
        res,
        401,
        "Usuário ou senha inválidos."
      );
    }

    const paginas = {
      admin: "admin.html",
      administrador: "admin.html",
      triagem: "triagem.html",
      medicacoes: "almoxarifado.html",
      medico: "medico.html",
      atendimento: "atendimento.html",
      tv: "tv.html"
    };

    const tipo = String(
      encontrado.tipo || ""
    ).trim().toLowerCase();

    const pagina = paginas[tipo];

    if (!pagina) {
      return erro(
        res,
        403,
        "Perfil sem página de acesso configurada."
      );
    }

    return res.json({
      sucesso: true,
      usuario: encontrado.usuario,
      perfil: encontrado.perfil,
      tipo: tipo,
      pagina: pagina
    });

  } catch (e) {
    console.error("Erro no login:", e);

    return erro(
      res,
      500,
      "Erro interno ao realizar login."
    );
  }
}

app.post("/api/login", fazerLogin);
app.post("/login", fazerLogin);

// USUÁRIOS
app.get("/usuarios", (req, res) => {
  try {
    const db = lerBanco();

    res.json(
      db.usuarios.map(
        ({ senha, ...usuario }) => usuario
      )
    );
  } catch (e) {
    console.error(e);
    return erro(res, 500, "Erro ao buscar usuários.");
  }
});

app.post("/usuarios", (req, res) => {
  try {
    const { usuario, senha, tipo } = req.body || {};

    if (!usuario || !senha || !tipo) {
      return erro(
        res,
        400,
        "Preencha usuário, senha e setor."
      );
    }

    const db = lerBanco();

    if (
      db.usuarios.some(
        u =>
          String(u.usuario).toLowerCase() ===
          String(usuario).trim().toLowerCase()
      )
    ) {
      return erro(
        res,
        409,
        "Esse usuário já existe."
      );
    }

    const novo = {
      id: proximoId(db.usuarios),
      usuario: String(usuario).trim(),
      senha: String(senha),
      tipo: String(tipo).trim().toLowerCase(),
      perfil: String(tipo)
    };

    db.usuarios.push(novo);
    salvarBanco(db);

    const { senha: ignorada, ...publico } = novo;

    res.status(201).json(publico);

  } catch (e) {
    console.error(e);
    return erro(res, 500, "Erro ao cadastrar usuário.");
  }
});

// ATENDIMENTO
app.post("/atendimento", (req, res) => {
  try {
    const { nome, cpf, tipo } = req.body || {};

    if (!nome || !tipo) {
      return erro(
        res,
        400,
        "Informe o nome e o tipo de atendimento."
      );
    }

    const db = lerBanco();

    const paciente = {
      id: proximoId(db.pacientes),
      nome: String(nome).trim(),
      cpf: String(cpf || ""),
      tipo,
      status: "triagem",
      criadoEm: new Date().toISOString()
    };

    db.pacientes.push(paciente);
    salvarBanco(db);

    res.status(201).json({
      mensagem: "Paciente cadastrado.",
      paciente
    });

  } catch (e) {
    console.error(e);
    return erro(res, 500, "Erro ao cadastrar paciente.");
  }
});

app.get("/pacientes", (req, res) => {
  try {
    res.json(lerBanco().pacientes);
  } catch (e) {
    console.error(e);
    return erro(res, 500, "Erro ao buscar pacientes.");
  }
});

// TRIAGEM
app.post("/triagem", (req, res) => {
  try {
    const {
      nome,
      sintoma,
      temperatura,
      alergia,
      observacao,
      risco
    } = req.body || {};

    if (!nome) {
      return erro(res, 400, "Informe o nome.");
    }

    const db = lerBanco();

    const paciente = db.pacientes.find(
      p =>
        String(p.nome).toLowerCase() ===
        String(nome).trim().toLowerCase()
    );

    const triagem = {
      id: proximoId(db.triagens),
      nome: String(nome).trim(),
      sintoma: String(sintoma || ""),
      temperatura: Number(temperatura) || null,
      alergia: String(alergia || ""),
      observacao: String(observacao || ""),
      risco: String(risco || "Não classificado"),
      criadoEm: new Date().toISOString()
    };

    db.triagens.push(triagem);

    if (paciente) {
      paciente.status = "consulta";
    }

    salvarBanco(db);

    res.status(201).json({
      mensagem: "Registro salvo.",
      triagem
    });

  } catch (e) {
    console.error(e);
    return erro(res, 500, "Erro ao registrar triagem.");
  }
});

app.get("/triagens", (req, res) => {
  try {
    res.json(lerBanco().triagens);
  } catch (e) {
    console.error(e);
    return erro(res, 500, "Erro ao buscar triagens.");
  }
});

// LISTA DEMONSTRATIVA
app.get("/lista-medicacoes", (req, res) => {
  res.json([
    "Nenhuma (demonstração)",
    "Registro de exemplo A",
    "Registro de exemplo B"
  ]);
});

// CONSULTA
app.post("/consulta", (req, res) => {
  try {
    const {
      paciente,
      diagnostico,
      medicacao,
      obs
    } = req.body || {};

    if (!paciente || !diagnostico || !medicacao) {
      return erro(
        res,
        400,
        "Preencha os campos obrigatórios."
      );
    }

    const db = lerBanco();

    const consulta = {
      id: proximoId(db.consultas),
      paciente: String(paciente),
      diagnostico: String(diagnostico),
      medicacao: String(medicacao),
      obs: String(obs || ""),
      criadoEm: new Date().toISOString()
    };

    db.consultas.push(consulta);
    db.medicacoes.push(consulta);

    const p = db.pacientes.find(
      x =>
        String(x.nome).toLowerCase() ===
        String(paciente).trim().toLowerCase()
    );

    if (p) {
      p.status = "finalizado";
    }

    salvarBanco(db);

    res.status(201).json({
      mensagem: "Registro salvo.",
      consulta
    });

  } catch (e) {
    console.error(e);
    return erro(res, 500, "Erro ao salvar consulta.");
  }
});

// MEDICAÇÕES
app.get("/medicacoes", (req, res) => {
  try {
    res.json(lerBanco().medicacoes);
  } catch (e) {
    console.error(e);
    return erro(res, 500, "Erro ao buscar medicações.");
  }
});

// CHAMAR NA TV
app.post("/tv/chamar", (req, res) => {
  try {
    const {
      localTipo,
      localNumero,
      paciente
    } = req.body || {};

    if (!paciente) {
      return erro(
        res,
        400,
        "Informe o nome para a chamada."
      );
    }

    const db = lerBanco();

    const chamada = {
      id: proximoId(db.chamadas),
      localTipo: localTipo || "GUICHÊ",
      localNumero: localNumero || "01",
      paciente: String(paciente),
      criadoEm: new Date().toISOString()
    };

    db.chamadas.unshift(chamada);
    db.chamadas = db.chamadas.slice(0, 30);

    salvarBanco(db);

    res.status(201).json({
      mensagem: "Chamada enviada para a TV.",
      chamada
    });

  } catch (e) {
    console.error(e);
    return erro(res, 500, "Erro ao enviar chamada.");
  }
});

// BUSCAR CHAMADA ATUAL E HISTÓRICO
app.get("/tv/chamada", (req, res) => {
  try {
    res.set(
      "Cache-Control",
      "no-store, no-cache, must-revalidate, proxy-revalidate"
    );

    const db = lerBanco();
    const chamadas = db.chamadas || [];

    res.json({
      chamada:
        chamadas.length > 0 ? chamadas[0] : null,
      historico: chamadas.slice(1, 5)
    });

  } catch (e) {
    console.error(e);
    return erro(res, 500, "Erro ao buscar chamadas.");
  }
});

// ROTA NÃO ENCONTRADA
app.use((req, res) => {
  res.status(404).json({
    erro: `Rota não encontrada: ${req.method} ${req.path}`
  });
});

// ERROS
app.use((err, req, res, next) => {
  console.error(err);

  res.status(500).json({
    erro: "Erro interno do servidor."
  });
});

// INICIAR SERVIDOR
app.listen(PORT, () => {
  console.log(
    `Vida+ rodando em http://localhost:${PORT}`
  );
});
