 // express module 불러오기
 const express = require('express');
 // 라우터 생성
 const router = express.Router();

 // 라우팅 설정
 router.route('/reg')
 .get((req,res) => {
    res.render('register');

 })
 .post(async(req,res) => {
   // post data 가져오기
   const { userid: userId, password: passwd, name, email } = req.body || {};
   if (![userId, passwd, name, email].every(value => typeof value === 'string' && value.length > 0)) {
      return res.status(400).send('필수값이 입력되지 않았습니다.');
   }
   // mysql 연결 불려오기
   const dbconn = require('../db/dbConnect');
   // 사용자 존재 여부 조회
   try {
      const sql = 'SELECT 1 FROM user WHERE userId = ? LIMIT 1';
      const [rows] = await dbconn.execute(sql, [userId]);
      if(rows.length > 0) {
         console.log(' 중복 아이디 존재');
         return res.render('register_res', {error:  true, msg: '이미 사용중인 아이디 입니다.'});
      }
   } catch (err) {
      console.error('select 쿼리 실행 오류 발생:', err.code);
      return res.status(500).send('쿼리 실행 오류가 발생했습니다.');

   }
   // 사용자 추가
   try {
      const sql = {
         sql: 'INSERT INTO user VALUES (?, PASSWORD(?), ?, ?, NOW())',
         values: [userId, passwd, name, email]
      };
      const [results] = await dbconn.query(sql);
      console.log('사용자 등록 성공:', results);
      return res.render('register_res', {error: false, name});
   } catch (err) {
      if (err.code === 'ER_DUP_ENTRY') {
         return res.render('register_res', {error: true, msg: '이미 사용중인 아이디 입니다.'});
      }
      console.error('insert 쿼리 실행 오류 발생:', err.code);
      return res.status(500).send('쿼리 실행 오류가 발생했습니다.');

   }


 });

 router.route('/login')
 .get((req,res) => {
    res.render('login');
   })
   .post(async(req,res) => {
      // post data 가져오기
   const { userid: userId, password: passwd } = req.body || {};
   if (![userId, passwd].every(value => typeof value === 'string' && value.length > 0)) {
      return res.status(400).send('필수값이 입력되지 않았습니다.');
   }
   // mysql 연결 불려오기
   const dbconn = require('../db/dbConnect');
   // 사용자 존재 여부 조회
   try {
      const sql = 'SELECT name FROM user WHERE userId = ? AND passwd = PASSWORD(?)';
      const [rows] = await dbconn.execute(sql, [userId, passwd]);
   
      if(rows.length == 0) {
         console.log(' 로그인 실패');
         return res.render('login_res', {error:  true, msg: '아이디 또는 비밀번호가 잘못되었습니다.'});
      }
      // 로그인 성공
      let userName = rows[0].name;
      //세션에 사용자 정보 저장
      req.session.userId = userId;
      req.session.userName = userName;
      return res.render('login_res', {error:  false, name: rows[0].name});
   } catch (err) {
      console.error('select 쿼리 실행 오류 발생:', err.code);
      return res.status(500).send('쿼리 실행 오류가 발생했습니다.');

   }
 });

 router.route('/info')
   .get((req,res) => {
      // 세션에서 사용자 정보 가져오기
      const userId = req.session.userId;
      const userName = req.session.userName;
      if (!userId) {
         return res.status(401).send('로그인이 필요합니다.');
      }
      return res.status(200).send(`사용자 정보: ${userId}, ${userName}`);
      
   });
 module.exports = router;
