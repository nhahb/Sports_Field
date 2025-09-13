const mysql = require('mysql2');
const bcrypt = require('bcryptjs');
const { isAdmin } = require('../middlewares/auth');
const { connect } = require('../routes/auth');

const pool = mysql.createPool({
    connectionLimit: 100,
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASS,
    database: process.env.DB_NAME,
    multipleStatements: true
});

exports.index = (req, res) => {
    pool.getConnection((err, connection) => {
        if (err) throw err;
        console.log('Connect as ID ' + connection.threadId);
        connection.query('SELECT * FROM facilities', (err, rows) => {
            connection.release();
            if (!err) {
                res.render('home', { rows, layout: 'main-login' });
            } else {
                console.log(err);
            }
        });
    });
}

exports.register = (req, res) => {
    res.render('login/register', { layout: 'main-login', alert: req.query.alert, msg: req.query.msg });
}

exports.registerPost = async (req, res) => {
    try {
        const { name, email, password, passwordConfirm } = req.body;

        if (!name || !email || !password || !passwordConfirm) {
            return res.render('login/register', {
                layout: 'main-login',
                alert: 'Vui lòng điền đầy đủ thông tin'
            });
        }

        pool.getConnection(async (err, connection) => {
            if (err) throw err;

            // Kiểm tra email tồn tại
            connection.query('SELECT * FROM users WHERE email = ?', [email], async (err, results) => {
                if (err) {
                    connection.release();
                    return res.status(500).send('Lỗi server');
                }

                if (results.length > 0) {
                    connection.release();
                    return res.render('login/register', {
                        layout: 'main-login',
                        alert: 'Email đã được sử dụng'
                    });
                }

                if (password !== passwordConfirm) {
                    connection.release();
                    return res.render('login/register', {
                        layout: 'main-login',
                        alert: 'Mật khẩu không trùng khớp'
                    });
                }

                const hashedPassword = await bcrypt.hash(password, 8);

                connection.query(
                    'INSERT INTO users SET ?',
                    { name, email, password: hashedPassword },
                    (err, result) => {
                        connection.release();

                        if (err) {
                            console.error(err);
                            return res.render('login/register', {
                                layout: 'main-login',
                                alert: 'Đăng ký thất bại'
                            });
                        }

                        req.session.user = {
                            iduser: result.insertId,
                            name: name,
                            email: email,
                            role: 'user' 
                        };

                        res.redirect('/user/?msg=Đăng ký thành công');
                    }
                );
            });
        });
    } catch (err) {
        console.error(err);
        res.status(500).send('Lỗi server');
    }
};

exports.login = (req, res) => {
    res.render('login/login', {
        layout: 'main-login',
        alert: req.query.alert,
        msg: req.query.msg
    });
}

exports.loginPost = (req, res) => {
    const { email, password } = req.body;

    if (!email || !password) {
        return res.render('login/login', {
            layout: 'main-login',
            alert: 'Vui lòng nhập email và mật khẩu'
        });
    }

    pool.getConnection((err, connection) => {
        if (err) {
            console.error('Database connection error:', err);
            return res.render('login/login', {
                layout: 'main-login',
                alert: 'Lỗi kết nối database'
            });
        }

        connection.query('SELECT * FROM users WHERE email = ?', [email], async (err, results) => {
            connection.release(); // Luôn release connection

            if (err) {
                console.error('Database query error:', err);
                return res.render('login/login', {
                    layout: 'main-login',
                    alert: 'Lỗi hệ thống'
                });
            }

            if (results.length === 0 || !(await bcrypt.compare(password, results[0].password))) {
                return res.render('login/login', {
                    layout: 'main-login',
                    alert: 'Email hoặc mật khẩu không đúng'
                });
            }

            const user = results[0];

            // Tạo session
            req.session.user = {
                iduser: user.iduser,
                name: user.name,
                email: user.email,
                role: user.role
            };

            if (user.role === 'admin') {
                return res.redirect('/admin');
            } else {
                return res.redirect('/user');
            }
        });
    });
};

exports.logout = (req, res) => {
    req.session.destroy(err => {
        if (err) {
            return res.redirect('/');
        }
        res.clearCookie('connect.sid');
        res.redirect('/login');
    });
};

exports.viewfield = async (req, res) => {
    let connection;
    try {
        connection = await pool.promise().getConnection();

        const [fields, facility, services] = await Promise.all([
            connection.query('SELECT * FROM fields WHERE idfacility = ?', [req.params.idfacility]),
            connection.query('SELECT * FROM facilities WHERE idfacility = ?', [req.params.idfacility]),
            connection.query('SELECT * FROM services WHERE idfacility = ?', [req.params.idfacility]),
        ]);

        res.render('view-field', {
            fields: fields[0],
            idfacility: req.params.idfacility,
            user: req.session.user,
            facility: facility[0][0],
            services: services[0],
            layout: 'main-login',
            alert: req.query.alert,
            msg: req.query.msg
        });

    } catch (err) {
        console.error('Database error:', err);
        res.status(500).send('Server error');
    } finally {
        if (connection) connection.release();
    }
};

exports.apibookings = async (req, res) => {
    const fieldId = req.query.field; // lấy id sân từ query string
    if (!fieldId) {
        return res.status(400).json({ error: "Thiếu tham số field" });
    }

    const sql = `
      SELECT idbooking, date, start_time, end_time, idfield
      FROM bookings
      WHERE idfield = ?
    `;

    pool.getConnection((err, connection) => {
        if (err) throw err;
        connection.query(sql, [fieldId], (err, results) => {
            connection.release();
            if (err) return res.status(500).send(err);

            const events = results.map(row => {
                const bookingDate =
                    row.date.getFullYear() + "-" +
                    String(row.date.getMonth() + 1).padStart(2, '0') + "-" +
                    String(row.date.getDate()).padStart(2, '0');
                return {
                    id: row.idbooking,
                    title: `Đã được đặt`,
                    start: `${bookingDate}T${row.start_time}`,
                    end: `${bookingDate}T${row.end_time}`
                };
            });
            res.json(events);
        });
    });
};

