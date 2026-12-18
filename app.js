// app.js - 서버 진입 파일: 모듈 불러오기, 미들웨어 설정, 라우터 연결, 서버 실행
var express = require('express');
var bodyParser = require('body-parser');
var path = require('path');
var dotenv = require('dotenv');
var ejs = require('ejs');

// .env 파일의 환경변수(DB 정보, 포트)를 읽어온다
dotenv.config();

var bookRouter = require('./routes/book');

var app = express();

// 뷰(템플릿) 설정: views 폴더의 ejs 파일을 사용한다
app.set('views', path.join(__dirname, 'views'));
app.set('view engine', 'ejs');
// book_insert.html 도 ejs 문법(공통 header/footer include)을 쓰므로 .html 을 ejs 로 렌더링하게 등록
app.engine('html', ejs.renderFile);

// body-parser: POST 로 넘어온 폼 데이터를 req.body 로 꺼내 준다.
// 도서 사진을 base64 문자열로 받기 때문에 요청 크기 제한(limit)을 10mb 로 늘린다.
app.use(bodyParser.urlencoded({ extended: false, limit: '10mb' }));

// static 미들웨어: public 폴더(저장된 도서 사진 등)를 웹에서 바로 접근하게 한다
app.use(express.static(path.join(__dirname, 'public')));

// 모든 주소('/')를 book 라우터가 처리한다
app.use('/', bookRouter);

// 위에서 처리되지 않은 요청은 404 (전체 선택자는 항상 라우터 맨 뒤에 둔다)
app.all('*', function (req, res) {
    res.status(404).send('<h1>Error - Page Not Found</h1><a href="/">도서 목록</a>');
});

// 서버 실행
var port = process.env.PORT || 52273;
app.listen(port, function () {
    console.log('Express Server Start..... http://localhost:' + port);
});
