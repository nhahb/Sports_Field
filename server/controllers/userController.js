const mysql = require('mysql2');
const axios = require('axios');

    //Connection Pool
    const pool = mysql.createPool({
        connectionLimit : 100,
        host            : process.env.DB_HOST,
        user            : process.env.DB_USER,
        password        : process.env.DB_PASS,
        database        : process.env.DB_NAME,
        waitForConnections: true,
        connectionLimit: 10,
        queueLimit: 0
    });

exports.user = (req, res) => {    
    pool.getConnection((err, connection) => {
        if (err) throw err;

        // Query cơ sở + thống kê đặt nhiều nhất
        const facilityQuery = `
            SELECT * FROM facilities;
        `;

        const topFacilityQuery = `
            SELECT f.idfacility, f.name, f.sport, COUNT(b.idbooking) AS total_bookings
            FROM bookings b
            JOIN fields fi ON b.idfield = fi.idfield
            JOIN facilities f ON fi.idfacility = f.idfacility
            WHERE b.iduser = ?
            GROUP BY f.idfacility
            ORDER BY total_bookings DESC
            LIMIT 1;
        `;

        connection.query(facilityQuery, (err, facilities) => {
            if (err) {
                connection.release();
                console.log(err);
                return;
            }

            connection.query(topFacilityQuery, [req.session.user.iduser], async (err, topFacilityRows) => {
                connection.release();

                let recommendations = [];
                if (!err && topFacilityRows.length > 0) {
                    const topFacility = topFacilityRows[0];

                    recommendations = facilities.filter(f => 
                        f.sport === topFacility.sport
                    );
                }

                try {
                    const weatherRes = await axios.get('http://api.weatherapi.com/v1/forecast.json?key=496519413d7c4791b2420312251508&q=Ha Noi&days=7&aqi=no&alerts=no');

                    const forecast = weatherRes.data.forecast.forecastday.map(day => ({
                        date: day.date,
                        avgtemp_c: day.day.avgtemp_c,
                        condition: day.day.condition.text,
                        icon: day.day.condition.icon
                    }));

                    res.render('home', { 
                        rows: facilities, 
                        recommendations,
                        forecast,
                        layout: 'main-user',
                        user: req.session.user,
                        message: req.query.msg || null,
                        alert: req.query.alert || null
                    });

                } catch (apiError) {
                    console.error('Lỗi lấy dữ liệu thời tiết:', apiError.message);
                    res.render('home', { 
                        rows: facilities, 
                        recommendations,
                        forecast: null,
                        layout: 'main-user',
                        user: req.session.user,
                        message: req.query.msg || null,
                        alert: req.query.alert || null
                    });
                }
            });
        });
    });
};

exports.findroom = (req, res) => {  
        pool.getConnection((err, connection) => {
        if(err) throw err;
        let searchTerm = req.body.search;
        connection.query('SELECT * FROM facilities WHERE name LIKE ? OR location LIKE ?', ['%' + searchTerm + '%', '%' + searchTerm + '%'], (err, rows) => {
            connection.release();
            if(!err){
                res.render('home', {rows, layout:'main-user', message: req.query.msg || null, alert: req.query.alert || null});
            } else{
                console.log(err);
            }
        });
    });
}

exports.formbooking = async (req, res) => {
    const generateTimeSlots = () => {
        const slots = [];
        for (let hour = 6; hour <= 24; hour++) {
            slots.push(`${hour.toString().padStart(2, '0')}:00`);
        }
        return slots;
    };

    let connection;
    try {
        connection = await pool.promise().getConnection();

        const [fields, facility, services] = await Promise.all([
            connection.query('SELECT * FROM fields WHERE idfacility = ?', [req.params.idfacility]),
            connection.query('SELECT * FROM facilities WHERE idfacility = ?', [req.params.idfacility]),
            connection.query('SELECT * FROM services WHERE idfacility = ?', [req.params.idfacility]),
        ]);

        res.render('user/booking', {
            fields: fields[0],
            idfacility: req.params.idfacility,
            user: req.session.user,
            facility: facility[0][0],
            services: services[0],
            layout: 'main-user',
            timeSlots: generateTimeSlots(),
            message: req.query.msg || null,
            alert: req.query.alert || null
        });

    } catch (err) {
        console.error('Database error:', err);
        res.status(500).send('Server error');
    } finally {
        if (connection) connection.release();
    }
};

exports.booking = async (req, res) => {
    const generateTimeSlots = () => {
        return Array.from({ length: 17 }, (_, i) => `${(i + 6).toString().padStart(2, "0")}:00`);
    };

    try {
        const { name, date, start_time, end_time, comment, services, idfield } = req.body;
        const iduser = req.session.user.iduser;
        const idfacility = req.params.idfacility;
        const status = "Chưa duyệt";

        // Kiểm tra trùng lịch
        const conflictQuery = `
            SELECT * FROM bookings
            WHERE idfield = ? AND date = ?
              AND (start_time < ? AND end_time > ?)
        `;
        const [conflicts] = await pool.promise().query(conflictQuery, [idfield, date, end_time, start_time]);

        if (conflicts.length > 0) {
            return res.redirect(`/user/booking/${idfacility}?alert=Khung giờ này đã có người đặt!`);
        }

        // Thêm booking
        const insertBookingQuery = `
            INSERT INTO bookings 
            (idfield, iduser, name, date, start_time, end_time, comment, status) 
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `;
        const [bookingResult] = await pool.promise().query(insertBookingQuery, [
            idfield, iduser, name, date, start_time, end_time, comment, status
        ]);
        const bookingId = bookingResult.insertId;

        // Thêm nhiều dịch vụ vào bảng booking_service
        if (services && services.length > 0) {
            const insertServiceQuery = `
                INSERT INTO booking_services (idbooking, idservice)
                VALUES ?
            `;
            const values = services.map(id => [bookingId, id]);
            await pool.promise().query(insertServiceQuery, [values]);
        }

        res.redirect(`/user/booking/${idfacility}?msg=Đặt sân thành công`);

    } catch (err) {
        console.error("Lỗi đặt sân:", err);
        res.redirect(`/user/booking/${idfacility}?alert=Đặt sân thất bại!`);
    }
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
            layout: 'main-user',
            message: req.query.msg || null,
            alert: req.query.alert || null
        });

    } catch (err) {
        console.error('Database error:', err);
        res.status(500).send('Server error');
    } finally {
        if (connection) connection.release();
    }
};

exports.bookinglist = (req, res) => {
    pool.getConnection((err, connection) => {
        if (err) throw err;
        const query = `
            SELECT 
            b.idbooking,
            b.idfield,
            b.name AS booking_name, 
            b.date, 
            b.start_time, 
            b.end_time, 
            b.status,

            fa.name AS facility_name, 
            fa.location AS facility_location, 
            fa.idfacility AS idfacility,

            f.price_per_hour AS field_price, 
            f.size AS field_size,

            GROUP_CONCAT(s.name SEPARATOR ', ') AS services,
            IFNULL(SUM(s.price), 0) AS service_cost,
            (TIMESTAMPDIFF(HOUR, b.start_time, b.end_time) * f.price_per_hour) AS field_cost,
            (TIMESTAMPDIFF(HOUR, b.start_time, b.end_time) * f.price_per_hour + IFNULL(SUM(s.price),0)) AS total_cost
            FROM bookings b
            JOIN fields f ON b.idfield = f.idfield
            JOIN facilities fa ON f.idfacility = fa.idfacility
            LEFT JOIN booking_services bs ON b.idbooking = bs.idbooking
            LEFT JOIN services s ON bs.idservice = s.idservice
            WHERE b.iduser = ?
            GROUP BY b.idbooking
            ORDER BY b.date DESC, b.start_time DESC;
        `;
        connection.query(query, [req.session.user.iduser], (err, rows) => {
            connection.release();
            if (!err) {
                res.render('user/bookinglist', { rows, layout: 'main-user', message: req.query.msg || null, alert: req.query.alert || null });
            } else {
                console.log(err);
            }
        });
    });
}

exports.findopponent = (req, res) => {
    pool.getConnection((err, connection) => {
        if(err) throw err;
        const query = `
        SELECT 
            m.idmatch,
            m.iduser AS idmaker,
            m.idopponent,
            m.status AS match_status,

            b.idbooking,
            b.date,
            b.start_time,
            b.end_time,
            b.status AS booking_status,
            b.name AS booking_name,

            f.idfield,
            f.size AS field_size,
            f.price_per_hour,

            fa.idfacility,
            fa.name AS facility_name,
            fa.location AS facility_location,
            (TIMESTAMPDIFF(HOUR, b.start_time, b.end_time) * f.price_per_hour) AS field_cost

        FROM match_makings m
        JOIN bookings b ON m.idbooking = b.idbooking
        JOIN fields f ON b.idfield = f.idfield
        JOIN facilities fa ON f.idfacility = fa.idfacility;
        `;

        connection.query(query, (err, rows) => {
            connection.release();
            if(!err){
                res.render('user/findopponent', { rows, layout: 'main-user', iduser: req.session.user.iduser, message: req.query.msg || null, alert: req.query.alert || null });
            } else{
                console.log(err);
            }
        });
    });
}

exports.postfindopponent = (req, res) => {
    const { idbooking, idfield } = req.body;
    const iduser = req.session.user.iduser;
    const status = 'Đang tìm kiếm';
    pool.getConnection((err, connection) => {
        if (err) throw err;
        connection.query('SELECT * FROM match_makings WHERE idbooking = ?', [idbooking], (err, rows) => {
            connection.release();
            if (err) throw err;
            if (rows.length > 0) {
                return res.redirect(`/user/bookinglist?alert=Đã tìm sân`);
            }
            pool.getConnection((err, connection) => {
                if (err) throw err;
                connection.query('INSERT INTO match_makings (iduser, idfield, idbooking, status) VALUES (?, ?, ?, ?)', [iduser, idfield, idbooking, status], (err, rows) => {
                    connection.release();
                    if (!err) {
                        res.redirect(`/user/bookinglist?msg=Tìm thành công`);
                    } else {
                        console.log(err);
                    }
                });
            });
        });
    });
}

exports.joinmatch = (req, res) => {
    const { idmatch } = req.params;
    const { idmaker, match_status } = req.body;
    const idopponent = req.session.user.iduser;
    if (parseInt(idmaker) === parseInt(idopponent)) {
    return res.redirect('/user/findopponent?alert=Bạn không thể tham gia trận của chính mình');
}
    console.log(idmaker, idopponent, match_status);
    if(match_status !== 'Đang tìm kiếm') {
        return res.redirect('/user/findopponent?alert=Trận đấu không khả dụng');
    }
    pool.getConnection((err, connection) => {
        if (err) throw err;
        connection.query('UPDATE match_makings SET idopponent = ?, status = ? WHERE idmatch = ?', [idopponent, 'Đã ghép sân', idmatch], (err, rows) => {
            connection.release();
            if (!err) {
                res.redirect(`/user/findopponent?msg=Tham gia sân thành công`);
            } else {
                console.log(err);
            }
        });
    });
};

exports.cancelmatch = (req, res) => {
    const idmatch = req.params.idmatch;
    pool.getConnection((err, connection) => {
        if (err) throw err;
        connection.query('UPDATE match_makings SET status = ?, idopponent = NULL WHERE idmatch = ?', ['Đang tìm kiếm', idmatch], (err, rows) => {
            connection.release();
            if (!err) {
                res.redirect('/user/findopponent?msg=Hủy trận thành công');
            } else {
                console.log(err);
            }
        });
    });
};

exports.cancelfindmatch = (req, res) => {
    const idmatch = req.params.idmatch;
    pool.getConnection((err, connection) => {
        if (err) throw err;
        connection.query('DELETE FROM match_makings WHERE idmatch = ?', [idmatch], (err, rows) => {
            connection.release();
            if (!err) {
                res.redirect('/user/findopponent?msg=Hủy trận thành công');
            } else {
                console.log(err);
            }
        });
    });
};

exports.cancelbooking = (req, res) => {
    const idbooking = req.params.idbooking;
    pool.getConnection((err, connection) => {
        if (err) throw err;
        connection.query('UPDATE bookings SET status = ? WHERE idbooking = ?', ['Đã hủy', idbooking], (err, rows) => {
            connection.release();
            if (!err) {
                res.redirect('/user/bookinglist?msg=Hủy đặt sân thành công');
            } else {
                console.log(err);
            }
        });
    });
};
