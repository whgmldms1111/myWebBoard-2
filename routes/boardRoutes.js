const express = require('express');
const db = require('../db/dbConnect');
const router = express.Router();
const pageSize = 5;

function pageNumber(value) {
    const n = Number(value);
    return Number.isSafeInteger(n) && n >= 0 ? n : 0;
}

// 주소에 검색어와 페이지를 담아 여러 탭에서도 원래 목록으로 돌아간다.
function listUrl(page, q) {
    return '/board/list' + (page ? '/' + page : '') + (q ? '?q=' + encodeURIComponent(q) : '');
}

router.use((req, res, next) => {
    if (!req.session.userId) return res.redirect('/users/login');
    const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 100) : '';
    const page = pageNumber(req.query.page);
    res.locals.userId = req.session.userId;
    res.locals.q = q;
    res.locals.context = '?' + new URLSearchParams({ page: String(page), q }).toString();
    res.locals.back = listUrl(page, q);
    next();
});

router.get(['/list', '/list/:page'], async (req, res) => {
    const { q } = res.locals;
    const where = q ? ' WHERE LOCATE(?, title) > 0' : '';
    const values = q ? [q] : [];
    const [[count]] = await db.query('SELECT COUNT(*) AS total FROM board' + where, values);
    const pages = Math.max(1, Math.ceil(count.total / pageSize));
    const page = Math.min(pageNumber(req.params.page), pages - 1);
    const [rows] = await db.query('SELECT idx, userid, title, reg_date, hit FROM board' + where +
        ' ORDER BY idx DESC LIMIT ? OFFSET ?', [...values, pageSize, page * pageSize]);
    const context = '?' + new URLSearchParams({ page: String(page), q }).toString();
    res.render('list', { rows, page, pages, context, prev: listUrl(page - 1, q), next: listUrl(page + 1, q) });
});

function postFields(req) {
    const { title, content } = req.body || {};
    if (typeof title !== 'string' || !title.trim() || title.trim().length > 256 ||
        typeof content !== 'string' || !content.trim() || Buffer.byteLength(content) > 65535) return null;
    return [title.trim(), content];
}

router.get('/write', (req, res) => res.render('write'));

router.post('/write', async (req, res) => {
    const fields = postFields(req);
    if (!fields) return res.status(400).render('notice', { title: '글 등록', message: '제목과 본문의 내용·길이를 확인해 주세요.' });
    await db.execute("INSERT INTO board (userid, title, content, hit, reg_date, reg_ip) VALUES (?, ?, ?, 0, NOW(), '')",
        [req.session.userId, ...fields]);
    res.redirect('/board/list');
});

router.param('idx', async (req, res, next, idx) => {
    if (/^[1-9]\d*$/.test(idx)) {
        const [[row]] = await db.execute('SELECT * FROM board WHERE idx = ?', [idx]);
        if (row) {
            res.locals.row = row;
            return next();
        }
    }
    res.status(404).render('notice', { title: '글을 찾을 수 없습니다', message: '목록에서 다른 글을 선택해 주세요.' });
});

router.get('/view/:idx', async (req, res) => {
    const row = res.locals.row;
    if (row.userid !== req.session.userId) {
        await db.execute('UPDATE board SET hit = COALESCE(hit, 0) + 1 WHERE idx = ?', [row.idx]);
        const [[updated]] = await db.execute('SELECT hit FROM board WHERE idx = ?', [row.idx]);
        if (!updated) return res.redirect(res.locals.back);
        row.hit = updated.hit;
    }
    res.render('view');
});

function authorOnly(req, res, next) {
    if (res.locals.row.userid === req.session.userId) return next();
    res.status(403).render('notice', { title: '작성자만 가능합니다', message: '본인이 작성한 글만 수정하거나 삭제할 수 있습니다.' });
}

router.route('/edit/:idx').all(authorOnly)
    .get((req, res) => res.render('edit'))
    .post(async (req, res) => {
        const fields = postFields(req);
        if (!fields) return res.status(400).render('notice', { title: '글 수정', message: '제목과 본문의 내용·길이를 확인해 주세요.' });
        await db.execute('UPDATE board SET title = ?, content = ? WHERE idx = ? AND userid = ?',
            [...fields, req.params.idx, req.session.userId]);
        res.redirect(res.locals.back);
    });

router.route('/delete/:idx').all(authorOnly)
    .get((req, res) => res.render('dele'))
    .post(async (req, res) => {
        await db.execute('DELETE FROM board WHERE idx = ? AND userid = ?', [req.params.idx, req.session.userId]);
        res.redirect(res.locals.back);
    });

module.exports = router;
