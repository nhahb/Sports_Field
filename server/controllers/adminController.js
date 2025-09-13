const mysql = require('mysql2');

const pool = mysql.createPool({
        connectionLimit : 100,
        host            : process.env.DB_HOST,
        user            : process.env.DB_USER,
        password        : process.env.DB_PASS,
        database        : process.env.DB_NAME,
        multipleStatements: true
    });

exports.admin = (req, res) => {
    pool.getConnection((err, connection) => {
        if(err) throw err;
        connection.query('SELECT * FROM facilities', (err, rows) => {
            connection.release();
            if(!err){
                res.render('home', {rows, user: req.session.user, message: req.query.msg || null, alert: req.query.alert || null });
            } else{
                console.log(err);
            }
        });
    });
}

exports.storedFacility = (req, res) => { 
    pool.getConnection((err, connection) => {
        if(err) throw err;
        connection.query('SELECT * FROM facilities ', (err, rows) => {
            connection.release();
            if(!err){
                res.render('admin/facilities', {rows, message: req.query.msg || null, alert: req.query.alert || null });
            } else{
                console.log(err);
            }
        });
    });
}

exports.storedField = (req, res) => {
    pool.getConnection((err, connection) => {
        if(err) throw err;
        
        // Sử dụng JOIN để lấy dữ liệu từ cả 2 bảng
        const query = `
            SELECT 
                f.idfield, 
                f.size, 
                f.price_per_hour,
                f.idfacility, 
                fc.name AS facility_name, 
                fc.location, 
                fc.open_time, 
                fc.close_time,
                fc.sport
            FROM 
                fields f
            INNER JOIN 
                facilities fc ON f.idfacility = fc.idfacility
        `;
        
        connection.query(query, (err, rows) => {
            connection.release();
            if(!err){
                res.render('admin/stored', {
                    fields: rows,  
                    user: req.user,
                    message: req.query.msg || null,
                    alert: req.query.alert || null
                });
            } else {
                console.log(err);
                res.status(500).send('Database query error');
            }
        });
    });
}

exports.list = (req, res) => {    
    pool.getConnection((err, connection) => {
        if(err) throw err;
        connection.query('SELECT * FROM users', (err, rows) => {
            connection.release();
            if(!err){
                let removeRoom = req.query.removed;
                res.render('admin/userlist', {rows, removeRoom, message: req.query.msg || null, alert: req.query.alert || null });
            } else{
                console.log(err);
            }
        });
    });
}

exports.formAddFacilities = (req, res) => {
    res.render('admin/addfacility', {user: req.user, message: req.query.msg || null, alert: req.query.alert || null });
}

exports.addFacilities = (req, res) => {
    const { name, location, sport, description, open_time, close_time } = req.body;

    pool.getConnection((err, connection) => {
        if (err) {
            console.error('Lỗi kết nối database:', err);
            return res.status(500).send("Lỗi kết nối database");
        }

        // Bước 1: Tìm ID lớn nhất hiện có
        connection.query('SELECT MAX(idfacility) as maxId FROM facilities', (err, result) => {
            if (err) {
                connection.release();
                console.error('Lỗi truy vấn MAX(id):', err);
                return res.status(500).send("Lỗi truy vấn dữ liệu");
            }

            const newId = (result[0].maxId || 0) + 1; // Tăng ID lên 1

            // Bước 2: Thêm phòng mới với ID tự động
            connection.query(
                'INSERT INTO facilities (idfacility, location, sport, name, description, open_time, close_time) VALUES (?, ?, ?, ?, ?, ?, ?)',
                [newId, location, sport, name, description, open_time, close_time],
                (err, rows) => {
                    connection.release(); // Luôn release connection dù thành công hay thất bại

                    if (err) {
                        console.error('Lỗi thêm cơ sở:', err);
                        return res.redirect('/admin/addfacility?alert=Thêm cơ sở thất bại');
                    }

                    // Thành công: Chuyển hướng về trang danh sách
                    res.redirect('/admin/storedfacility?msg=Thêm cơ sở thành công');
                }
            );
        });
    });
};

exports.delete = (req, res) => {
    pool.getConnection((err, connection) => {
        if (err) {
            console.error('Lỗi kết nối database:', err);
            return res.status(500).send("Lỗi server");
        }

        // Bước 1: Xóa cơ sở
        connection.query('DELETE FROM facilities WHERE idfacility = ?', [req.params.idfacility], (err, deleteResult) => {
            if (err) {
                connection.release();
                console.error('Lỗi khi xóa cơ sở:', err);
                return res.redirect('/admin/storedfacility?alert=Xóa thất bại');
            }

            // Bước 2: Reset lại số thứ tự (ID)
            connection.query(`
                SET @count = 0;
                UPDATE facilities SET idfacility = @count:= @count + 1;
                ALTER TABLE facilities AUTO_INCREMENT = 1;
            `, (err, updateResult) => {
                connection.release();

                if (err) {
                    console.error('Lỗi khi reset STT:', err);
                    return res.redirect('/admin/storedfacility?alert=Reset STT thất bại');
                }

                res.redirect('/admin/storedfacility?msg=Xóa cơ sở thành công');
            });
        });
    });
};

exports.edit = (req, res) => { 
    pool.getConnection((err, connection) => {
        if(err) throw err;
        connection.query('SELECT * FROM facilities WHERE idfacility = ?', [req.params.idfacility], (err, rows) => {
            connection.release();
            if(!err){
                res.render('admin/editfacility', {rows, message: req.query.msg || null, alert: req.query.alert || null });
            } else{
                console.log(err);
            }
        });
    });
}

exports.update = (req, res) => { 
    const {name, location, sport, description, open_time, close_time, image} = req.body;
    pool.getConnection((err, connection) => {
        if(err) throw err;
        connection.query('UPDATE facilities SET name = ?, sport = ?, location = ?, description = ?, open_time = ?, close_time = ?, image = ? WHERE idfacility = ?', [name, sport, location, description, open_time, close_time, image, req.params.idfacility], (err, rows) => {
            connection.release();
            if(!err){
    pool.getConnection((err, connection) => {
        if(err) throw err;
        connection.query('SELECT * FROM facilities WHERE idfacility = ?', [req.params.idfacility], (err, rows) => {
            connection.release();
            if(!err){
                res.redirect('/admin/editfacility/' + req.params.idfacility + '?msg=Cập nhật cơ sở thành công');
            } else{
                console.log(err);
            }
        });
    });
            } else{
                console.log(err);
            }
        });
    });
}

exports.viewfield = async (req, res) => {
    let connection;
    try {
        connection = await pool.promise().getConnection();

        const [fields, facility, services] = await Promise.all([
            connection.query('SELECT * FROM fields WHERE idfacility = ?', [req.params.idfacility]),
            connection.query('SELECT * FROM facilities WHERE idfacility = ?', [req.params.idfacility]),
            connection.query('SELECT * FROM services WHERE idfacility = ?', [req.params.idfacility]),
        ]);

        res.render('admin/view-field', {
            fields: fields[0],
            idfacility: req.params.idfacility,
            user: req.session.user,
            facility: facility[0][0],
            services: services[0],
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

exports.updatePosition = (req, res) => {
    const { idfield, pos_x, pos_y } = req.body;

  pool.getConnection((err, connection) => {
        if(err) throw err;
        connection.query('UPDATE fields SET pos_x = ?, pos_y = ? WHERE idfield = ?', [pos_x, pos_y, idfield], (err, rows) => {
            connection.release();
            if(!err) {
                res.json({ success: true, idfield, pos_x, pos_y , idfacility: req.params.idfacility });
                console.log('Position updated:', { idfield, pos_x, pos_y });
            } else {
                console.log(err);
            }
        });
    });
}

exports.bookinglist = (req, res) => {
    const query = `SELECT 
                        b.idbooking,
                        u.name AS user_name,
                        u.email AS user_email,
                        f.idfield,
                        f.price_per_hour,
                        fa.name AS facility_name,
                        fa.location AS facility_location,
                        b.name AS booking_name,
                        b.date,
                        b.start_time,
                        b.end_time,
                        b.status,
                        GROUP_CONCAT(s.name SEPARATOR ', ') AS services,
                        IFNULL(SUM(s.price), 0) AS service_cost,
                        (TIMESTAMPDIFF(HOUR, b.start_time, b.end_time) * f.price_per_hour) AS field_cost,
                        (TIMESTAMPDIFF(HOUR, b.start_time, b.end_time) * f.price_per_hour + IFNULL(SUM(s.price),0)) AS total_cost
                    FROM bookings b
                    JOIN users u ON b.iduser = u.iduser
                    JOIN fields f ON b.idfield = f.idfield
                    JOIN facilities fa ON f.idfacility = fa.idfacility
                    LEFT JOIN booking_services bs ON b.idbooking = bs.idbooking
                    LEFT JOIN services s ON bs.idservice = s.idservice
                    GROUP BY 
                        b.idbooking, u.name, u.email, f.idfield, f.field_type, 
                        fa.name, b.date, b.start_time, b.end_time, b.status, b.comment
                    ORDER BY b.date DESC, b.start_time ASC`
    pool.getConnection((err, connection) => {
        if(err) throw err;
        connection.query(query , (err, rows) => {
            connection.release();
            if(!err){
                res.render('admin/booking-list', { rows, message: req.query.msg || null, alert: req.query.alert || null });
            } else{
                console.log(err);
            }
        });
    });
};

exports.confirmBooking = (req, res) => {
    const { idbooking } = req.params;
    pool.getConnection((err, connection) => {
        if (err) throw err;
        connection.query('UPDATE bookings SET status = "confirmed" WHERE idbooking = ?', [idbooking], (err, result) => {
            connection.release();
            if (!err) {
                res.redirect('/admin/bookinglist?msg=Booking confirmed successfully');
            } else {
                console.log(err);
            }
        });
    });
};

exports.cancelBooking = (req, res) => {
    const { idbooking } = req.params;
    pool.getConnection((err, connection) => {
        if (err) throw err;
        connection.query('UPDATE bookings SET status = "canceled" WHERE idbooking = ?', [idbooking], (err, result) => {
            connection.release();
            if (!err) {
                res.redirect('/admin/bookinglist?msg=Booking canceled successfully');
            } else {
                console.log(err);
            }
        });
    });
};

exports.formAddField = (req, res) => {
    pool.getConnection((err, connection) => {
        if(err) throw err;
        connection.query('SELECT * FROM facilities WHERE idfacility = ?', [req.params.idfacility], (err, rows) => {
            connection.release();
            if(!err){
                res.render('admin/addfield', {rows, message: req.query.msg || null, alert: req.query.alert || null });
            } else{
                console.log(err);
            }
        });
    });
}

exports.addField = (req, res) => {
    const {price_per_hour, size, field_type } = req.body;

    pool.getConnection((err, connection) => {
        if (err) {
            console.error('Lỗi kết nối database:', err);
            return res.status(500).send("Lỗi kết nối database");
        }
        connection.query(
                'INSERT INTO fields (idfacility, price_per_hour, size, field_type) VALUES (?, ?, ?, ?)',
                [req.params.idfacility, price_per_hour, size, field_type],
                (err, rows) => {
                    connection.release();

                    if (err) {
                        console.error('Lỗi thêm sân:', err);
                        return res.redirect(`/admin/addfield/${req.params.idfacility}?alert=Thêm sân thất bại`);
                    }

                    res.redirect(`/admin/addfield/${req.params.idfacility}?msg=Thêm sân thành công`);
                }
            );
});
}
