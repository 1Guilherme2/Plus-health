const express = require('express');
const Paciente = require('../models/Paciente');
const RegistroMedico = require('../models/RegistroMedico');

const router = express.Router();

let pacientes = [];
let proximoId = 1;

// Rota para cadastrar paciente (simplificado para autodiagnóstico)
router.post('/pacientes', (req, res) => {
  try {
    const { nome, idade, altura, genero, email } = req.body;
    
    if (!nome || !idade || !altura || !genero || !email) {
      return res.status(400).json({ 
        erro: 'Todos os campos são obrigatórios' 
      });
    }
    
    // Verificar se email já existe
    const pacienteExistente = pacientes.find(p => p.email === email);
    if (pacienteExistente) {
      return res.status(400).json({ 
        erro: 'Já existe um cadastro com este email' 
      });
    }
    
    const paciente = new Paciente(nome, idade, altura, genero, email);
    paciente.id = proximoId++;
    pacientes.push(paciente);
    
    res.status(201).json({ 
      mensagem: 'Cadastro realizado com sucesso', 
      paciente: { id: paciente.id, nome: paciente.nome } 
    });
  } catch (error) {
    res.status(500).json({ erro: 'Erro interno do servidor' });
  }
});

// Rota para login simplificado por email
router.post('/login', (req, res) => {
  try {
    const { email } = req.body;
    
    if (!email) {
      return res.status(400).json({ erro: 'Email é obrigatório' });
    }
    
    const paciente = pacientes.find(p => p.email === email);
    if (!paciente) {
      return res.status(404).json({ erro: 'Paciente não encontrado' });
    }
    
    res.json({ 
      mensagem: 'Login realizado com sucesso', 
      paciente: { 
        id: paciente.id, 
        nome: paciente.nome,
        idade: paciente.idade,
        altura: paciente.altura
      } 
    });
  } catch (error) {
    res.status(500).json({ erro: 'Erro interno do servidor' });
  }
});

// Rota para adicionar auto-registro
router.post('/pacientes/:id/auto-registro', (req, res) => {
  try {
    const pacienteId = parseInt(req.params.id);
    const { peso, pressaoSistolica, pressaoDiastolica, glicemia, observacoes } = req.body;
    
    const paciente = pacientes.find(p => p.id === pacienteId);
    if (!paciente) {
      return res.status(404).json({ erro: 'Paciente não encontrado' });
    }
    
    const registro = new RegistroMedico(
      peso, 
      pressaoSistolica, 
      pressaoDiastolica, 
      glicemia, 
      observacoes
    );
    
    // Calcular classificações com informações de risco
    const imc = paciente.calcularIMC(peso);
    const classificacaoIMC = paciente.classificarIMC(imc);
    const classificacaoPressao = paciente.classificarPressaoArterial(
      pressaoSistolica, 
      pressaoDiastolica
    );
    const classificacaoGlicemia = paciente.classificarGlicemia(glicemia);
    
    registro.imc = imc;
    registro.classificacaoIMC = classificacaoIMC;
    registro.classificacaoPressao = classificacaoPressao;
    registro.classificacaoGlicemia = classificacaoGlicemia;
    
    // Obter recomendação geral
    const classificacoes = {
      imc: classificacaoIMC,
      pressao: classificacaoPressao,
      glicemia: classificacaoGlicemia
    };
    
    const recomendacaoGeral = paciente.obterRecomendacaoGeral(classificacoes);
    
    paciente.adicionarRegistro(registro);
    
    res.status(201).json({ 
      mensagem: 'Auto-registro realizado com sucesso', 
      registro,
      classificacoes,
      recomendacaoGeral
    });
  } catch (error) {
    res.status(500).json({ erro: 'Erro interno do servidor' });
  }
});

// Rota para obter histórico de registros
router.get('/pacientes/:id/historico', (req, res) => {
  const pacienteId = parseInt(req.params.id);
  const paciente = pacientes.find(p => p.id === pacienteId);
  
  if (!paciente) {
    return res.status(404).json({ erro: 'Paciente não encontrado' });
  }
  
  // Ordenar registros por data (mais recente primeiro)
  const historico = paciente.registros
    .sort((a, b) => new Date(b.dataRegistro) - new Date(a.dataRegistro))
    .map(registro => ({
      data: registro.dataRegistro,
      peso: registro.peso,
      imc: registro.imc.toFixed(2),
      pressao: `${registro.pressaoSistolica}/${registro.pressaoDiastolica}`,
      glicemia: registro.glicemia,
      classificacoes: {
        imc: registro.classificacaoIMC.classificacao,
        pressao: registro.classificacaoPressao.classificacao,
        glicemia: registro.classificacaoGlicemia.classificacao
      }
    }));
  
  res.json(historico);
});

// Rota para comparar registros
router.get('/pacientes/:id/comparar', (req, res) => {
  const pacienteId = parseInt(req.params.id);
  const paciente = pacientes.find(p => p.id === pacienteId);
  
  if (!paciente) {
    return res.status(404).json({ erro: 'Paciente não encontrado' });
  }
  
  if (paciente.registros.length < 2) {
    return res.status(400).json({ 
      erro: 'É necessário pelo menos 2 registros para comparação' 
    });
  }
  
  // Pegar os dois registros mais recentes
  const registrosOrdenados = paciente.registros
    .sort((a, b) => new Date(b.dataRegistro) - new Date(a.dataRegistro));
  
  const ultimoRegistro = registrosOrdenados[0];
  const penultimoRegistro = registrosOrdenados[1];
  
  const comparacao = {
    atual: {
      data: ultimoRegistro.dataRegistro,
      peso: ultimoRegistro.peso,
      imc: ultimoRegistro.imc.toFixed(2),
      pressao: `${ultimoRegistro.pressaoSistolica}/${ultimoRegistro.pressaoDiastolica}`,
      glicemia: ultimoRegistro.glicemia
    },
    anterior: {
      data: penultimoRegistro.dataRegistro,
      peso: penultimoRegistro.peso,
      imc: penultimoRegistro.imc.toFixed(2),
      pressao: `${penultimoRegistro.pressaoSistolica}/${penultimoRegistro.pressaoDiastolica}`,
      glicemia: penultimoRegistro.glicemia
    },
    variacoes: {
      peso: (ultimoRegistro.peso - penultimoRegistro.peso).toFixed(1),
      imc: (ultimoRegistro.imc - penultimoRegistro.imc).toFixed(2),
      pressaoSistolica: (ultimoRegistro.pressaoSistolica - penultimoRegistro.pressaoSistolica),
      pressaoDiastolica: (ultimoRegistro.pressaoDiastolica - penultimoRegistro.pressaoDiastolica),
      glicemia: (ultimoRegistro.glicemia - penultimoRegistro.glicemia)
    }
  };
  
  res.json(comparacao);
});

module.exports = router;