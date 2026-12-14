const express = require('express');
const crypto = require('crypto');
const { promisify } = require('util');
const db = require('../db/dbConnect');
const router = express.Router();
const scrypt = promisify(crypto.scrypt);

router.get('/reg', (req, res) => res.render('register', { error: '' }));

router.post('/reg', async (req, res) => {
    const { userid, password, name, email } = req.body || {};
    if (![userid, password, name, email].every(v => typeof v === 'string' && v.trim())
        || userid.trim().length > 20 || name.trim().length > 20 || email.trim().length > 50) {
        return res.status(400).render('register', { error: '입력값과 길이를 확인해 주세요.' });
    }
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = await scrypt(password, salt, 32);
    try {
        await db.execute('INSERT INTO user (userid, passwd, name, email, reg_date) VALUES (?, ?, ?, ?, NOW())',
            [userid.trim(), salt + ':' + hash.toString('hex'), name.trim(), email.trim()]);
    } catch (err) {
        if (err.code === 'ER_DUP_ENTRY') {
            return res.status(409).render('register', { error: '이미 사용 중인 아이디입니다.' });
        }
        throw err;
    }
    res.render('notice', { title: '회원가입 완료', message: name.trim() + '님, 가입되었습니다.', back: '/users/login' });
});

router.get('/login', (req, res) => {
    if (req.session.userId) return res.redirect('/board/list');
    res.render('login', { error: '' });
});

router.post('/login', async (req, res, next) => {
    const { userid, password } = req.body || {};
    if (typeof userid !== 'string' || typeof password !== 'string' || !userid.trim() || !password) {
        return res.status(400).render('login', { error: '아이디와 비밀번호를 입력해 주세요.' });
    }
    const [rows] = await db.execute('SELECT userid, name, passwd FROM user WHERE userid = ?', [userid.trim()]);
    const user = rows[0];
    let valid = false;
    if (user && /^[a-f0-9]{32}:[a-f0-9]{64}$/.test(user.passwd)) {
        const [salt, stored] = user.passwd.split(':');
        const hash = await scrypt(password, salt, 32);
        valid = crypto.timingSafeEqual(hash, Buffer.from(stored, 'hex'));
    } else if (user) {
        // 이전 수업에서 PASSWORD()로 만든 계정도 로그인할 수 있다.
        const [old] = await db.execute('SELECT 1 FROM user WHERE userid = ? AND passwd = PASSWORD(?)', [user.userid, password]);
        valid = old.length > 0;
    }
    if (!valid) return res.status(401).render('login', { error: '아이디 또는 비밀번호를 확인해 주세요.' });

    req.session.regenerate(err => {
        if (err) return next(err);
        req.session.userId = user.userid;
        req.session.userName = user.name;
        req.session.save(err => err ? next(err) : res.redirect('/board/list'));
    });
});

router.post('/logout', (req, res, next) => {
    req.session.destroy(err => {
        if (err) return next(err);
        res.clearCookie('connect.sid');
        res.redirect('/users/login');
    });
});

router.get('/info', (req, res) => {
    if (!req.session.userId) return res.redirect('/users/login');
    res.render('notice', { title: '회원 정보', message: req.session.userName + ' (' + req.session.userId + ')', back: '/board/list' });
});

module.exports = router;
