const express = require('express');
const router = express.Router();

router.route('/write')
   .get((req, res) => {
      res.render('write');
   })
   .post(async (req, res) => {
      const { userid, title, content } = req.body || {};
      if (![userid, title, content].every(value => typeof value === 'string' && value.trim())) {
         return res.status(400).send('필수값이 입력되지 않았습니다.');
      }

      // mysql 연결 불러오기
      const dbConn = require('../db/dbConnect');

      // 글 등록
      try {
         const sql = {
            sql: "INSERT INTO board (idx, userid, title, content, hit, reg_date, reg_ip) VALUES (NULL, ?, ?, ?, 0, NOW(), '')",
            values: [userid, title, content]
         };
         const [results] = await dbConn.query(sql);
         console.log('글쓰기 성공:', results);
         return res.render('write_res', { error: false });
      } catch (err) {
         console.error('쿼리 실행 오류:', err.code);
         return res.status(400).send('쿼리 실행 오류');
      }
   });

module.exports = router;
