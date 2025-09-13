const express = require('express');
const session = require('express-session');
const exphbs = require('express-handlebars');
const bodyParser = require('body-parser');
const mysql = require('mysql2');
const hbs = require('handlebars');
const axios = require('axios');

require('dotenv').config();

const app = express();
const port = process.env.PORT || 5000;

app.use(bodyParser.urlencoded({ extended: true }));

//Parse application
app.use(express.json());

//Static file
app.use(express.static('public'));

app.use(session({
  secret: 'secret-key', 
  resave: false,                  
  saveUninitialized: false,      
  cookie: {
    secure: false,               
    maxAge: 1000 * 60 * 60        
  }
}));

const handlebars = exphbs.create({ 
  extname: '.hbs',
  defaultLayout: 'main', 
  layoutsDir: __dirname + '/views/layouts',
  helpers: {
    formatDate: function (date) {
      if (!date) return '';
      const d = new Date(date);
      const day = d.getDate().toString().padStart(2, '0');
      const month = (d.getMonth() + 1).toString().padStart(2, '0');
      const year = d.getFullYear();
      return `${day}/${month}/${year}`;
    },
  }
});

hbs.registerHelper('eq', function (a, b) {
  return a === b;
});

hbs.registerHelper('eq1', function (a, b) {
  return a == b;
});

// helper tách chuỗi dịch vụ
hbs.registerHelper("split", (str, separator) => {
  if (!str) return [];
  return str.split(separator);
});

hbs.registerHelper("ifCond", function (v1, operator, v2, options) {
  switch (operator) {
    case ">":
      return (v1 > v2) ? options.fn(this) : options.inverse(this);
    default:
      return options.inverse(this);
  }
});

app.engine('.hbs', handlebars.engine);
app.set('view engine', '.hbs');

//Connection Pool
const pool = mysql.createPool({
    connectionLimit : 100,
    host            : process.env.DB_HOST,
    user            : process.env.DB_USER,
    password        : process.env.DB_PASS,
    database        : process.env.DB_NAME
});

//Connect to DB
pool.getConnection((err, connection) => {
    if(err) throw err;
    console.log('Connect as ID ' + connection.threadId);
});

const adminRoutes = require('./server/routes/admin');
app.use('/admin', adminRoutes);

const userRoutes = require('./server/routes/user');
app.use('/user', userRoutes);

const authRoutes = require('./server/routes/auth');
app.use('/', authRoutes);

app.listen(port, () => console.log(`Listening on port ${port}`));