function isAdmin(req, res, next) {
    if (req.session.user && req.session.user.role === 'admin') {
        next();
    } else {
        res.status(403).send('Bạn không có quyền admin');
    }
}

function isUser(req, res, next) {
    if (req.session.user && req.session.user.role === 'user') {
        next();
    } else {
        res.status(403).send('Vui lòng đăng nhập để tiếp tục');
    }
}

module.exports = { isAdmin, isUser };
