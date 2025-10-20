const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const apiRoutes = require('./routes/api');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

// Rotas da API
app.use('/api', apiRoutes);

// Servir arquivos estáticos do frontend (se estiver na mesma pasta)
app.use(express.static('../frontend'));

app.listen(PORT, () => {
  console.log(`Servidor rodando na porta ${PORT}`);
});